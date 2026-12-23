import { act, render, screen } from "@testing-library/react-native";
import * as N from "expo-notifications";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID } from "node:crypto";
import {
  getCalendarDayKind,
  getIndonesianHoliday,
  getMonthHolidays,
  indonesianHolidays,
} from "../src/data/holidays";
import { jumatPlan } from "../src/data/alerts";
import { createAlerts } from "../src/data/localAlerts";
import { LocalAccess } from "../src/data/access";
import { dictionary, formatMoney } from "../src/ui/copy";
import { applyIdrEdit, formatIdrInput, parseIdrDigits, parseIdrInt } from "../src/ui/moneyInput";
import { Splash, SPLASH_TIMINGS } from "../src/features/Splash";

jest.mock("expo-notifications", () => ({
  AndroidImportance: { NONE: 0, DEFAULT: 3 },
  AndroidNotificationVisibility: { SECRET: 3 },
  SchedulableTriggerInputTypes: { DATE: "date" },
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  setNotificationChannelAsync: jest.fn(async () => ({ importance: 3 })),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  scheduleNotificationAsync: jest.fn(),
  cancelScheduledNotificationAsync: jest.fn(),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponse: jest.fn(),
  clearLastNotificationResponse: jest.fn(),
}));

beforeEach(() => jest.clearAllMocks());

describe("Indonesian calendar holidays and day classification", () => {
  it("classifies Friday, weekend, national holiday and regular days accurately", () => {
    expect(getCalendarDayKind("2027-01-01")).toBe("holiday"); // Tahun Baru (Jumat)
    expect(getIndonesianHoliday("2027-01-01")).toBe("Tahun Baru 2027 Masehi");
    expect(getCalendarDayKind("2027-01-08")).toBe("friday");
    expect(getCalendarDayKind("2027-01-09")).toBe("weekend");
    expect(getCalendarDayKind("2027-01-10")).toBe("weekend");
    expect(getCalendarDayKind("2027-01-11")).toBe("regular");
    expect(getIndonesianHoliday("2026-08-17")).toBe("Proklamasi Kemerdekaan RI");
    expect(getIndonesianHoliday("2025-12-25")).toBe("Kelahiran Yesus Kristus (Natal)");
  });

  it("includes official SKB 3 Menteri holiday counts for 2025, 2026 and 2027", () => {
    const count = (year: string) =>
      Object.keys(indonesianHolidays).filter((d) => d.startsWith(year + "-")).length;
    expect(count("2025")).toBe(17);
    expect(count("2026")).toBe(17);
    expect(count("2027")).toBe(18);
    expect(getMonthHolidays("2027-01")).toHaveLength(2);
    expect(getMonthHolidays("2027-03").map((h) => h.date)).toEqual([
      "2027-03-08",
      "2027-03-10",
      "2027-03-11",
      "2027-03-26",
      "2027-03-28",
    ]);
  });
});

describe("IDR thousand-separator input formatter", () => {
  it("formats integers with dot separators and preserves internal integers", () => {
    expect(formatIdrInput("")).toBe("");
    expect(formatIdrInput("1000")).toBe("1.000");
    expect(formatIdrInput("150000")).toBe("150.000");
    expect(formatIdrInput("12500000")).toBe("12.500.000");
    expect(formatIdrInput("Rp 1.500.000")).toBe("1.500.000");
    expect(parseIdrDigits("12.500.000")).toBe("12500000");
    expect(parseIdrInt("12.500.000")).toBe(12500000);
    expect(formatIdrInput("0001500")).toBe("1.500");
    expect(formatIdrInput("0")).toBe("0");
  });

  it("accepts whole rupiah pastes without multiplying amounts by 100", () => {
    for (const input of ["Rp1.500,00", "IDR 1,500.00", "1.500", "1500"]) {
      expect(applyIdrEdit("", input, 0, input.length)).toEqual({
        digits: "1500",
        formatted: "1.500",
        cursor: 5,
      });
    }
    expect(parseIdrInt("IDR 166,500.00")).toBe(166500);
  });

  it("rejects invalid or oversized pastes without truncating or replacing a valid amount", () => {
    for (const input of ["-500", "1.20", "1,99", "10e3", "1234567890123456", "12.34.567"]) {
      expect(parseIdrDigits(input)).toBe("");
      expect(applyIdrEdit("1.000", input, 0, input.length)).toMatchObject({
        digits: "1000",
        formatted: "1.000",
        rejected: true,
      });
    }
    expect(applyIdrEdit("12.345", "129.345", 2, 3, 5)).toMatchObject({
      digits: "12345",
      rejected: true,
    });
  });

  it("preserves cursor position on middle edit, paste and backspace across separator", () => {
    // Insert "2" in middle of "1.000" -> cursor after "12." = "12.000" (index 2)
    const middle = applyIdrEdit("1.000", "12.000", 1, 2);
    expect(middle).toEqual({ digits: "12000", formatted: "12.000", cursor: 2 });

    // Replace a selection that crosses a separator and keep the trailing digits.
    expect(applyIdrEdit("12.345", "1945", 1, null, 15, 4)).toEqual({
      digits: "1945",
      formatted: "1.945",
      cursor: 3,
    });
    expect(applyIdrEdit("1.234", "1.2345", 5, null)).toEqual({
      digits: "12345",
      formatted: "12.345",
      cursor: 6,
    });

    // Paste formatted value "12.500.000"
    const pasted = applyIdrEdit("", "12.500.000", 0, 10);
    expect(pasted).toEqual({ digits: "12500000", formatted: "12.500.000", cursor: 10 });

    // Backspace right after dot in "12.345" (cursor at 3) deletes "2" -> "1.345", cursor at 1
    const bs = applyIdrEdit("12.345", "12345", 3, 2);
    expect(bs).toEqual({ digits: "1345", formatted: "1.345", cursor: 1 });
  });
});

describe("Jumat Berkah weekly local reminder", () => {
  it("defaults off and only schedules future Fridays in WIB without duplicates", () => {
    const now = Date.parse("2027-01-01T08:00:00+07:00"); // Jumat 08:00 WIB
    expect(jumatPlan({ enabled: [], schedules: [] }, now)).toEqual([]);
    expect(
      jumatPlan(
        { enabled: [], schedules: [], jumatBerkah: { enabled: false, time: "09:00" } },
        now,
      ),
    ).toEqual([]);

    const times = jumatPlan(
      { enabled: [], schedules: [], jumatBerkah: { enabled: true, time: "09:00" } },
      now,
    );
    expect(times.length).toBeGreaterThanOrEqual(4);
    expect(times.length).toBe(new Set(times).size);
    expect(times[0]).toBe(Date.parse("2027-01-01T09:00:00+07:00"));
    for (const ms of times) {
      expect(new Date(ms + 7 * 3600000).getUTCDay()).toBe(5);
    }

    // Setelah jam 09:00 WIB lewat, Jumat berikutnya baru dijadwalkan
    const later = Date.parse("2027-01-01T10:00:00+07:00");
    const nextTimes = jumatPlan(
      { enabled: [], schedules: [], jumatBerkah: { enabled: true, time: "09:00" } },
      later,
    );
    expect(nextTimes[0]).toBe(Date.parse("2027-01-08T09:00:00+07:00"));
  });

  it("schedules distinct privacy-safe notifications and cancels them when disabled", async () => {
    const service = createAlerts();
    const friday = Date.now() + 86400000;
    jest
      .mocked(N.getPermissionsAsync)
      .mockResolvedValue({ granted: true } as N.NotificationPermissionsStatus);

    const status = await service.sync(null, "id", false, [friday, friday]);
    expect(status).toBe("alertsReady");
    expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    const req = jest.mocked(N.scheduleNotificationAsync).mock.calls[0][0];
    expect(req.identifier).toBe(`noto.local.jumat.id.${friday}`);
    expect(req.content.body).toMatch(/Jumat Berkah/);
    expect(req.content.body).not.toMatch(/Rp|\$/);

    jest
      .mocked(N.getAllScheduledNotificationsAsync)
      .mockResolvedValue([{ identifier: req.identifier }] as N.NotificationRequest[]);
    await service.sync(null, "id", false, null);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(req.identifier);
  });

  it("clears Friday alarms when permission is revoked without requesting access again", async () => {
    const service = createAlerts();
    const date = Date.now() + 3600000;
    const id = "noto.local.jumat.id." + date;
    jest
      .mocked(N.getAllScheduledNotificationsAsync)
      .mockResolvedValueOnce([
        { identifier: id },
        { identifier: "other" },
      ] as N.NotificationRequest[]);
    jest.mocked(N.getPermissionsAsync).mockResolvedValueOnce({
      granted: false,
      status: "denied",
      canAskAgain: false,
    } as N.NotificationPermissionsStatus);
    expect(await service.sync(null, "id", false, [date])).toBe("alertsDenied");
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(id);
    expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it("persists Jumat Berkah without creating any transaction", () => {
    const db = new DatabaseSync(":memory:");
    const values = new Map<string, string>();
    const device = new LocalAccess(
      {
        execSync: (sql) => db.exec(sql),
        isInTransactionSync: () => db.isTransaction,
        runSync: (sql, ...args) => db.prepare(sql).run(...args),
        getAllSync: <T,>(sql: string, ...args: (string | number | null)[]) =>
          db.prepare(sql).all(...args) as T[],
      },
      {
        getItem: (k) => values.get(k) ?? null,
        setItem: (k, v) => {
          values.set(k, v);
        },
      },
      () => new Uint8Array(randomBytes(32)),
      randomUUID,
    );
    const pin = "123456";
    device.enroll("demo", device.challenge(pin), pin);
    const before = device.summary();
    expect(before.activity.reminders.jumatBerkah).toBeUndefined();
    expect(before.settings.language).toBe("id");

    device.routine({ action: "jumatBerkah", enabled: true, time: "10:30" });
    const after = device.summary();
    expect(after.activity.reminders.jumatBerkah).toEqual({ enabled: true, time: "10:30" });
    expect(after.cash).toBe(before.cash);
    expect(after.activity.rows).toHaveLength(before.activity.rows.length);

    // Preferensi bahasa tersimpan dipertahankan
    device.preferences({ language: "en" });
    expect(device.summary().settings.language).toBe("en");
    db.close();
  });
});

describe("Indonesian localization defaults and required terminology", () => {
  it("uses required Indonesian navigation, terminology and Rupiah formatting", () => {
    expect(dictionary.id.home).toBe("Beranda");
    expect(dictionary.id.activity).toBe("Aktivitas");
    expect(dictionary.id.wallet).toBe("Dompet");
    expect(dictionary.id.insights).toBe("Analisis");
    expect(dictionary.id.netWorth).toBe("Kekayaan Bersih");
    expect(dictionary.id.assets).toBe("Aset");
    expect(dictionary.id.liabilities).toBe("Kewajiban");
    expect(dictionary.id.goldInventory).toBe("Koleksi");
    expect(dictionary.id.goldHistory).toBe("Riwayat");
    expect(dictionary.id.available).toBe("Dana Tersedia");
    expect(dictionary.id.budget).toBe("Anggaran Bulanan");
    expect(formatMoney(1500000, "IDR", "id")).toBe("Rp1.500.000");
  });
});

describe("5-second cold-start Splash screen", () => {
  it("reveals wallet, Noto., tagline, and finishes at 5 seconds with reduced motion", async () => {
    jest.useFakeTimers();
    const onFinish = jest.fn();
    await render(<Splash reducedMotion onFinish={onFinish} />);

    expect(screen.getByTestId("splash-wallet").props.style.opacity).toBe(0);
    expect(screen.getByTestId("splash-wordmark").props.style.opacity).toBe(0);
    expect(screen.getByTestId("splash-tagline").props.style.opacity).toBe(0);
    expect(onFinish).not.toHaveBeenCalled();

    await act(() => jest.advanceTimersByTime(SPLASH_TIMINGS.wallet));
    expect(screen.getByTestId("splash-wallet").props.style.opacity).toBe(1);
    expect(screen.getByTestId("splash-wordmark").props.style.opacity).toBe(0);

    await act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByTestId("splash-wordmark").props.style.opacity).toBe(1);
    expect(screen.getByTestId("splash-tagline").props.style.opacity).toBe(0);

    await act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByTestId("splash-tagline").props.style.opacity).toBe(1);
    expect(screen.getByText("Noto urip, noto finansial.")).toBeVisible();

    await act(() => jest.advanceTimersByTime(1999));
    expect(onFinish).not.toHaveBeenCalled();

    await act(() => jest.advanceTimersByTime(1));
    expect(onFinish).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
});
