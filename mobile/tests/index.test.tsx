import * as portfolio from "../src/data/portfolio";
import { act, fireEvent, renderRouter, screen, testRouter } from "expo-router/testing-library";
import {
  AccessibilityInfo,
  Alert,
  AppState,
  BackHandler,
  Keyboard,
  useWindowDimensions,
} from "react-native";
import { localDevice } from "../src/data/native";
import { activityMonth } from "../src/data/activity";
import { LocalAccess } from "../src/data/access";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID } from "node:crypto";
import { formatMoney } from "../src/ui/copy";
import { allowScreenCaptureAsync, preventScreenCaptureAsync } from "expo-screen-capture";

it("starts IDX alone on consent and clears the five-minute timer on exit", async () => {
  const idx = jest.fn(async () => []),
    gold = jest.fn(async () => []);
  device.onlineSources = { IDX: idx, gold };
  device.enroll("fresh", device.challenge(pin), pin);
  device.preferences({ language: "en" });
  await renderRouter("./app");
  await switchToEnglishFromHome();
  await press("Unlock balances");
  await typePin();
  await press("Wallet");
  await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
  await fireEvent.press(screen.getByText("Stocks"));
  expect(idx).not.toHaveBeenCalled();
  const timers = jest.spyOn(global, "setInterval");
  const clear = jest.spyOn(global, "clearInterval");
  await fireEvent(screen.getByLabelText("Harga online IDX"), "valueChange", true);
  expect(idx).toHaveBeenCalledTimes(1);
  const timer = timers.mock.calls.findIndex(([, ms]) => ms === 300000);
  expect(timer).toBeGreaterThanOrEqual(0);
  await press("Close");
  expect(clear).toHaveBeenCalledWith(timers.mock.results[timer].value);
  expect(gold).not.toHaveBeenCalled();
}, 30000);

it("posts an initial purchase to the chosen bank with the automatic fee", async () => {
  await unlocked();
  const before = device.summary().wallet.cash;
  const tap = async (t: string) => fireEvent.press(screen.getByText(t));
  await press("Wallet");
  await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
  await tap("Stocks");
  await press("Tambah saham");
  await tap("Beli baru");
  await tap("BBCA");
  await tap("+ Sekuritas baru");
  await fireEvent.changeText(screen.getByLabelText("Nama sekuritas"), "Test Broker");
  await fireEvent.changeText(screen.getByLabelText("Jumlah lot"), "10");
  await fireEvent.changeText(screen.getByLabelText("Harga beli (Rp)"), "9000");
  await tap("Tanpa rekening");
  await tap("Bank A");
  expect(screen.getByText("Rp13.500")).toBeVisible();
  await tap("Catat pembelian");
  expect(device.summary().wallet.cash).toBe(before - 9013500);
  expect(screen.getByText("Test Broker")).toBeVisible();
  await tap("Edit");
  await fireEvent.changeText(screen.getByLabelText("AVG per lembar (Rp)"), "9200");
  await tap("Simpan perubahan");
  expect(device.summary().wallet).toMatchObject({
    cash: before - 9013500,
    stocks: { cost: 9200000 },
  });
}, 30000);
it("requires a source before recording a BCA Virtual Account payment", async () => {
  await unlocked();
  const before = device.summary().wallet;
  await press("Add transaction");
  await press("Scan receipt");
  await fireEvent.press(screen.getByText("Try a BCA Virtual Account payment"));
  expect(screen.getByDisplayValue("BIZNET HOME")).toBeVisible();
  expect(screen.getByDisplayValue("09:12")).toBeVisible();
  expect(screen.getByDisplayValue("166.500")).toBeVisible();
  await fireEvent.press(screen.getByText("Confirm expense"));
  expect(device.summary().wallet).toEqual(before);
  await fireEvent.press(screen.getByText("Bank A"));
  await fireEvent.press(screen.getByText("Confirm expense"));
  expect(device.summary().wallet.cash).toBe(before.cash - 166500);
  expect(device.summary().activity.book.events).toContainEqual(
    expect.objectContaining({
      merchant: "BIZNET HOME",
      time: "09:12",
      currency: "IDR",
      amount: 166500,
      kind: "expense",
    }),
  );
});

jest.mock("expo-screen-capture", () => ({
  allowScreenCaptureAsync: jest.fn(async () => {}),
  preventScreenCaptureAsync: jest.fn(async () => {}),
}));

jest.mock("../src/data/native", () => ({ localDevice: jest.fn() }));
jest.mock("../src/features/Splash", () => ({
  Splash: ({ onFinish }: { onFinish: () => void }) => {
    const { useEffect } = jest.requireActual<typeof import("react")>("react");
    useEffect(() => {
      onFinish();
    }, [onFinish]);
    return null;
  },
}));
jest.mock("expo-font", () => ({ useFonts: () => [true, null] }));
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  useSafeAreaInsets: () => ({ top: 24, bottom: 36, left: 0, right: 0 }),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

let device: LocalAccess;
let db: DatabaseSync;
const pin = "0" + randomUUID().replace(/\D/g, "").padEnd(5, "0").slice(0, 5);
async function typePin(code = pin) {
  for (const n of code) await press(n);
}
async function switchToEnglish() {
  await fireEvent.press(await screen.findByLabelText("English"));
}
async function switchToEnglishFromHome() {
  await fireEvent.press(await screen.findByLabelText("Profil"));
  await fireEvent.press(screen.getByText("English"));
  await press("Close");
}
async function start() {
  device.enroll("demo", device.challenge(pin), pin);
  device.preferences({ language: "en" });
  await renderRouter("./app");
  await switchToEnglishFromHome();
  await screen.findByLabelText("Unlock balances");
}
async function unlocked() {
  await start();
  await press("Unlock balances");
  await typePin();
}
beforeEach(() => {
  db = new DatabaseSync(":memory:");
  const values = new Map<string, string>();
  device = new LocalAccess(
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
  jest.mocked(localDevice).mockResolvedValue(device);
  jest
    .mocked(useWindowDimensions)
    .mockReturnValue({ width: 360, height: 800, scale: 2, fontScale: 1 });
});

afterEach(() => {
  db.close();
  jest.restoreAllMocks();
});

it("requires a local PIN and confirmation after returning from the Google picker", async () => {
  const events = jest.spyOn(AppState, "addEventListener");
  const user = {
    id: "test-id",
    email: "test@example.invalid",
    access: "synthetic-access",
    refresh: "fixture",
    expires: Date.now() + 3600000,
  };
  let finish!: (result: typeof user) => void;
  const login = jest.fn(
    () =>
      new Promise<typeof user>((resolve) => {
        finish = resolve;
      }),
  );
  const exchange = jest.fn(async () => ({ status: "ok" as const, revision: 0 }));
  device.provider = { login, exchange, renew: async () => null, revoke: jest.fn(async () => {}) };
  await renderRouter("./app");
  await switchToEnglish();
  await fireEvent.press(await screen.findByText("Continue with Google"));
  expect(login).not.toHaveBeenCalled();
  await typePin();
  await typePin();
  expect(login).toHaveBeenCalledTimes(1);
  const before = device.summary().activity.book;
  const handlers = events.mock.calls.filter(([event]) => event === "change");
  const change = (s: string) => handlers.forEach(([, notify]) => notify(s as never));
  await act(() => change("background"));
  await act(() => finish(user));
  expect(device.google()).toBeUndefined();
  await act(() => change("active"));
  expect(screen.queryByText(user.email)).toBeNull();
  await typePin();
  expect(await screen.findByText(user.email)).toBeVisible();
  expect(device.google()?.view()?.linked).toBe(false);
  await fireEvent.press(screen.getByText("Link this account"));
  expect(device.google()?.view()?.linked).toBe(true);
  const consent = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await fireEvent.press(screen.getByText("Enable sync"));
  expect(exchange).not.toHaveBeenCalled();
  await act(async () => { consent.mock.calls[0][2]?.[1].onPress?.(); });
  consent.mockRestore();
  expect(exchange).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByText("Disable sync"));
  expect(device.sync()?.view().enabled).toBe(false);
  await fireEvent.press(screen.getByText("Sign out of Google on this device"));
  expect(screen.queryByText(user.email)).toBeNull();
  expect(device.summary().activity.book).toEqual(before);
});

it("keeps guest and demo profiles local even with a staging provider", async () => {
  const login = jest.fn(async () => null);
  device.provider = { login, renew: async () => null, revoke: async () => {} };
  await renderRouter("./app");
  await switchToEnglish();
  await fireEvent.press(await screen.findByText("Use without an account"));
  await typePin();
  await typePin();
  expect(device.active()).toBe("fresh");
  await press("Profile");
  await fireEvent.press(screen.getByText("Sign out"));
  await fireEvent.press(screen.getByText("Explore Demo"));
  await typePin();
  await typePin();
  await press("Profile");
  expect(screen.queryByText("Continue with Google")).toBeNull();
  expect(device.google()).toBeUndefined();
  expect(login).not.toHaveBeenCalled();
});

it("fails closed on startup, retries, and waits for explicit reset confirmation", async () => {
  jest.mocked(localDevice).mockRejectedValueOnce(new Error("unavailable"));
  device.enroll("demo", device.challenge(pin), pin);
  device.preferences({ language: "en" });
  await renderRouter("./app");
  await fireEvent.press(await screen.findByText("Coba lagi"));
  await press("Profil");
  await fireEvent.press(screen.getByText("English"));
  await press("Close");
  await press("Profile");
  await fireEvent.press(screen.getByText("Erase demo and PIN"));
  expect(device.active()).toBe("demo");
  await fireEvent.press(screen.getByText("Cancel"));
  expect(device.active()).toBe("demo");
  await fireEvent.press(screen.getByText("Erase demo and PIN"));
  await fireEvent.press(screen.getByRole("button", { name: "Erase demo and PIN" }));
  expect(device.active()).toBe("demo");
  await typePin();

  expect(await screen.findByText("Welcome to Noto")).toBeVisible();
  expect(device.active()).toBeNull();
}, 30000);

it("supports the accessibility chooser and keeps the panel above the system inset", async () => {
  await unlocked();
  await fireEvent(screen.getByLabelText("Add transaction"), "accessibilityAction", {
    nativeEvent: { actionName: "longpress" },
  });
  expect(screen.getByTestId("sheet-body")).toHaveStyle({ paddingBottom: 36 });
  expect(screen.queryByRole("tab", { name: "Home" })).toBeNull();
  await fireEvent.press(screen.getByText("Allocation"));
  expect(screen.getByText("Allocate funds")).toBeVisible();
  await press("Close");
  await press("Profile");
  await fireEvent.press(screen.getByText("Component preview"));
  expect(screen.getByLabelText("Amount hidden")).toBeVisible();
  await press("Back");
  expect(screen.getByText("Language")).toBeVisible();
});

async function press(name: string) {
  await fireEvent.press(screen.getByLabelText(name));
}

async function setScreenshots(value: boolean) {
  await fireEvent(screen.getByRole("switch"), "change", { nativeEvent: { value } });
}

it("accepts native switch changes in both directions and keeps the choice when reopening Profile", async () => {
  await unlocked();
  await press("Profile");
  const body = screen.getByTestId("sheet-body");
  jest.mocked(allowScreenCaptureAsync).mockClear();
  await setScreenshots(true);
  expect(allowScreenCaptureAsync).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("switch", { checked: true })).toBeVisible();
  expect(screen.getByTestId("sheet-body")).toBe(body);
  await press("Close");
  await press("Profile");
  expect(screen.getByRole("switch", { checked: true })).toBeVisible();
  jest.mocked(preventScreenCaptureAsync).mockClear();
  await setScreenshots(false);
  expect(preventScreenCaptureAsync).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("switch", { checked: false })).toBeVisible();
  await press("Close");
  await press("Profile");
  expect(screen.getByRole("switch", { checked: false })).toBeVisible();
});

it("keeps the switch steady while Android is busy and ignores a late grant after locking", async () => {
  const back = jest.spyOn(BackHandler, "addEventListener");
  await unlocked();
  await press("Profile");
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  jest.mocked(allowScreenCaptureAsync).mockReturnValueOnce(pending);
  jest.mocked(preventScreenCaptureAsync).mockClear();
  await setScreenshots(true);
  expect(screen.getByRole("switch", { checked: true, busy: true })).toBeDisabled();
  await act(() => {
    const handler = back.mock.calls.findLast(([type]) => type === "hardwareBackPress")![1];
    expect(handler({ type: "hardwareBackPress", timeStamp: Date.now() })).toBe(true);
  });
  expect(screen.queryByRole("switch")).toBeNull();
  await press("Lock balances");
  await act(async () => {
    finish();
    await pending;
  });
  expect(preventScreenCaptureAsync).toHaveBeenCalledWith("noto");
  await press("Unlock balances");
  await typePin();
  await press("Profile");
  expect(screen.getByRole("switch", { checked: false })).toBeVisible();
}, 15000);

it("keeps capture disabled on native failure and allows a retry in Indonesian", async () => {
  await unlocked();
  await press("Profile");
  await fireEvent.press(screen.getByText("Bahasa Indonesia"));
  jest.mocked(allowScreenCaptureAsync).mockRejectedValueOnce(new Error("Unavailable"));
  await setScreenshots(true);
  expect(screen.getByText("Screenshot masih diblokir. Coba lagi.")).toBeVisible();
  expect(screen.getByRole("switch", { checked: false })).toBeVisible();
  await setScreenshots(true);
  expect(screen.getByText("Aktif")).toBeVisible();
  jest.mocked(preventScreenCaptureAsync).mockClear();
  await fireEvent.press(screen.getByText("Ganti profil"));
  expect(preventScreenCaptureAsync).toHaveBeenCalledWith("noto");
});

it("permits captures only during an unlocked session and revokes permission on lock", async () => {
  await unlocked();
  await press("Profile");
  await fireEvent.press(screen.getByText("Allow screenshots"));
  expect(allowScreenCaptureAsync).toHaveBeenCalledWith("noto");
  expect(screen.getByRole("switch", { checked: true })).toBeVisible();
  await fireEvent.press(screen.getByText("Allow screenshots"));
  expect(screen.getByRole("switch", { checked: false })).toBeVisible();
  await setScreenshots(true);
  jest.mocked(preventScreenCaptureAsync).mockClear();
  await press("Close");
  await press("Lock balances");
  expect(preventScreenCaptureAsync).toHaveBeenCalledWith("noto");
  await press("Profile");
  expect(screen.queryByRole("switch")).toBeNull();
});

it("creates a PIN with leading zero, rejects a mismatch and signs out without exposing history", async () => {
  await renderRouter("./app");
  await switchToEnglish();
  await fireEvent.press(await screen.findByText("Explore Demo"));
  expect(screen.getByText("Create a 6-digit PIN")).toBeVisible();
  await typePin();
  expect(screen.getByText("Confirm your PIN")).toBeVisible();
  await typePin("9" + pin.slice(1));
  expect(screen.getByText(/don’t match/)).toBeVisible();
  expect(device.active()).toBeNull();
  await typePin();
  await typePin();
  const balance = formatMoney(28_000_000, "IDR", "en");
  expect(screen.getByText(balance)).toBeVisible();
  await press("Lock balances");
  expect(screen.queryByText(balance)).toBeNull();
  await press("Wallet");
  expect(screen.getByText("Enter your PIN")).toBeVisible();
  await typePin("9" + pin.slice(1));
  expect(screen.getByText(/Incorrect PIN/)).toBeVisible();
  expect(screen.queryByText(balance)).toBeNull();
  await fireEvent(screen.getByTestId("bottom-sheet"), "requestClose");
  expect(screen.queryByText(balance)).toBeNull();
  await press("Profile");
  await fireEvent.press(screen.getByText("Sign out"));
  expect(screen.getByText("Welcome to Noto")).toBeVisible();
  expect(device.active()).toBeNull();
  await fireEvent.press(screen.getByText("Explore Demo"));
  expect(screen.getByText("Enter your PIN")).toBeVisible();
  expect(screen.queryByText(balance)).toBeNull();
}, 20000);

it("blocks cold links to private tabs and clears the grant when leaving a protected screen", async () => {
  const listener = jest.spyOn(AppState, "addEventListener");
  device.enroll("demo", device.challenge(pin), pin);
  device.preferences({ language: "en" });
  await renderRouter("./app", { initialUrl: "/wallet" });
  await switchToEnglishFromHome();
  await screen.findByLabelText("Unlock balances");
  expect(screen.queryByText("Overview")).toBeNull();
  await press("Unlock balances");
  await typePin();
  await press("Wallet");
  expect(screen.getByText("Overview")).toBeVisible();
  const handlers = listener.mock.calls.filter(([name]) => name === "change");
  const change = (state: string) => handlers.forEach(([, notify]) => notify(state as never));
  await act(() => change("background" as never));
  expect(() => device.summary()).toThrow();
  expect(screen.queryByText("Overview")).toBeNull();
  await act(() => change("active" as never));
  expect(screen.getByLabelText("Unlock balances")).toBeVisible();
  expect(screen.queryByText(formatMoney(28_000_000, "IDR", "en"))).toBeNull();
}, 15000);

it("allows only new expense and income while locked, then removes amount and note", async () => {
  await start();
  await fireEvent(screen.getByLabelText("Add transaction"), "longPress");
  expect(screen.queryByText("Allocation")).toBeNull();
  await fireEvent.press(screen.getByText("Expense"));
  await press("8");
  await press("000");
  await fireEvent.changeText(screen.getByLabelText("Note"), "synthetic");
  await fireEvent.press(screen.getByText("Save expense"));
  expect(screen.getByText("Transaction saved")).toBeVisible();
  expect(screen.queryByText(formatMoney(8000, "IDR", "en"))).toBeNull();
  expect(screen.queryByDisplayValue("synthetic")).toBeNull();
  expect(() => device.summary()).toThrow();
  await press("Close");
  await press("Unlock balances");
  await typePin();
  expect(screen.getByText(formatMoney(27_992_000, "IDR", "en"))).toBeVisible();
}, 15000);

it("sets up a starting balance and switches to an isolated empty profile", async () => {
  await renderRouter("./app");
  await switchToEnglish();
  await fireEvent.press(await screen.findByText("Guided Setup"));
  await fireEvent.changeText(screen.getByLabelText("Test account name"), "Demo account");
  await press("5");
  await press("000");
  await fireEvent.press(screen.getByText("Continue to PIN"));
  await typePin();
  await typePin();
  expect(device.summary()).toMatchObject({ cash: 5000, cashIn: 0 });
  await press("Profile");
  await fireEvent.press(screen.getByText("Switch profile"));
  expect(() => device.summary()).toThrow();
  await fireEvent.press(screen.getByText("Start Fresh"));
  await typePin();
  await typePin();
  expect(device.summary().cash).toBe(0);
  expect(screen.getByText("No budget set for this month.")).toBeVisible();
  expect(screen.getByText("No upcoming bills.")).toBeVisible();
  expect(screen.getByText("No transactions yet.")).toBeVisible();
  expect(screen.queryByTestId("budget-chart")).toBeNull();
  expect(screen.queryByText(formatMoney(5000, "IDR", "en"))).toBeNull();
}, 15000);

it("pages through the three balances and removes details, activity and progress on lock", async () => {
  await unlocked();
  expect(screen.getByTestId("budget-chart").props.accessibilityValue).toEqual({ text: "28%" });
  expect(screen.getAllByTestId("recent-row")).toHaveLength(3);
  const deck = screen.getByTestId("balances");
  await fireEvent(deck, "momentumScrollEnd", { nativeEvent: { contentOffset: { x: 328 } } });
  expect(screen.getByLabelText("Show Net Worth card").props.accessibilityState.selected).toBe(true);
  expect(screen.getByText(formatMoney(26_000_000, "IDR", "en"))).toBeVisible();
  await press("Show Available to Spend card");
  expect(screen.getByText(formatMoney(3_000_000, "IDR", "en"))).toBeVisible();
  await press("How this is calculated");
  expect(screen.getByText(/Demo estimate\./)).toBeVisible();
  expect(screen.getByText(formatMoney(18_000_000, "IDR", "en"))).toBeVisible();
  await press("Close");
  await press("Lock balances");
  expect(screen.queryByTestId("budget-chart")).toBeNull();
  expect(screen.queryByTestId("recent-row")).toBeNull();
  expect(screen.queryByLabelText("How this is calculated")).toBeNull();
  expect(
    screen.queryByText(/IDR|Rp\d|Bank A|28%|Coffee/, { includeHiddenElements: true }),
  ).toBeNull();
  await press("Show Cash Balance card");
  expect(screen.getByLabelText("Unlock balances")).toBeVisible();
}, 15000);

it("refreshes changes locally and hides all data if a read fails", async () => {
  await unlocked();
  device.save({
    kind: "expense",
    account: "bank-a",
    id: randomUUID(),
    amount: 40_000,
    currency: "IDR",
    category: "food",
  });
  await press("Refresh local data");
  expect(await screen.findByText("32%")).toBeVisible();
  expect(screen.getByText(formatMoney(27_960_000, "IDR", "en"))).toBeVisible();
  jest.spyOn(device, "summary").mockImplementationOnce(() => {
    throw new Error("read failed");
  });
  await press("Refresh local data");
  expect(await screen.findByText(/Couldn’t refresh/)).toBeVisible();
  expect(screen.queryByTestId("recent-row")).toBeNull();
  expect(() => device.summary()).toThrow();
  await fireEvent.press(screen.getByText("Try again"));
  expect(await screen.findByLabelText("Unlock balances")).toBeVisible();
}, 15000);

it("edits coffee from its receipt, recalculates the calendar and restores a confirmed deletion", async () => {
  device.enroll("guided", device.challenge(pin), pin, { name: "Cash", amount: 10_000_000 });
  device.preferences({ language: "en" });
  await renderRouter("./app");
  await switchToEnglishFromHome();
  await press("Unlock balances");
  await typePin();
  await press("Add transaction");
  await press("2");
  await press("8");
  await press("000");
  await fireEvent.changeText(screen.getByLabelText("Merchant"), "Kopi Tuku");
  await fireEvent.press(screen.getByText("Save expense"));
  await press("Close");
  expect(screen.getAllByText(formatMoney(9_972_000, "IDR", "en"))).toHaveLength(2);
  await press("Activity");
  await fireEvent.press(screen.getByText("Kopi Tuku"));
  await fireEvent.press(screen.getByText("Edit transaction"));
  await press("Clear");
  await press("3");
  await press("0");
  await press("000");
  await fireEvent.press(screen.getByText("Save changes"));
  await press("Close");
  await fireEvent.press(screen.getByText("Calendar"));
  expect(screen.getByText("−" + formatMoney(30_000, "IDR", "en"))).toBeVisible();
  await fireEvent.press(screen.getByText("Kopi Tuku"));
  await press("More details");
  await fireEvent.press(screen.getByText("Delete transaction"));
  expect(device.summary().cash).toBe(9_970_000);
  await fireEvent.press(screen.getByRole("button", { name: "Delete transaction" }));
  expect(device.summary().cash).toBe(10_000_000);
  await fireEvent.press(screen.getByText("Undo"));
  expect(screen.getByText("Kopi Tuku")).toBeVisible();
  await press("Home");
  expect(screen.getAllByText(formatMoney(9_970_000, "IDR", "en"))).toHaveLength(2);
}, 30000);

it("validates a split and settles an advance from the original receipt", async () => {
  await unlocked();
  const before = device.summary();
  await press("Add transaction");
  await press("5");
  await press("0");
  await press("000");
  await fireEvent.changeText(screen.getByLabelText("Merchant"), "Shared lunch");
  await fireEvent.press(screen.getByText("More details"));
  await fireEvent.press(screen.getByText("Add to favorites"));
  expect(device.summary().activity.favorites).toContain("coffee");
  await fireEvent.press(screen.getByText("Split expense"));
  await fireEvent.changeText(screen.getByLabelText("Coffee"), "10000");
  await fireEvent.changeText(screen.getByLabelText("Food"), "20000");
  await fireEvent.press(screen.getByText("Save expense"));
  expect(screen.getByText("Check the category amounts and the advance.")).toBeVisible();
  expect(device.summary().cash).toBe(before.cash);
  await fireEvent.changeText(screen.getByLabelText("Paid for others"), "20000");
  await fireEvent.press(screen.getByText("Save expense"));
  await press("Close");
  expect(device.summary().receivable).toBe(20_000);
  await fireEvent.press(screen.getByText("Shared lunch"));
  await press("More details");
  await fireEvent.press(screen.getByText("Record repayment"));
  await press("2");
  await press("0");
  await press("000");
  await fireEvent.press(screen.getByRole("button", { name: "Record repayment" }));
  const result = device.summary();
  expect(result).toMatchObject({ cash: before.cash - 30_000, receivable: 0 });
  expect(activityMonth(result.activity, "2027-01", "IDR").totals.income).toBe(
    activityMonth(before.activity, "2027-01", "IDR").totals.income,
  );
}, 30000);

it("calculates a transfer and applies only its fee to the monthly cash flow", async () => {
  await unlocked();
  await fireEvent.press(screen.getByText("Transfer"));
  await press("2");
  await press("×");
  await press("5");
  await press("000");
  await press("Calculate");
  await fireEvent.changeText(screen.getByLabelText("Transfer fee"), "2500");
  await fireEvent.press(screen.getByText("Save transfer"));
  await press("Close");
  expect(device.summary().cash).toBe(27_997_500);
  await press("Activity");
  await fireEvent.press(screen.getByLabelText("Filter"));
  await fireEvent.press(screen.getByRole("button", { name: "Transfer" }));
  expect(screen.getAllByTestId("activity-row")).toHaveLength(1);
  await fireEvent.changeText(screen.getByLabelText("Search transactions"), "Bank B");
  expect(screen.getAllByTestId("activity-row")).toHaveLength(1);
  await fireEvent.press(screen.getByTestId("activity-row"));
  expect(screen.getByText(formatMoney(10_000, "IDR", "en"))).toBeVisible();
  expect(screen.getByText(formatMoney(2500, "IDR", "en"))).toBeVisible();
}, 20000);

it("keeps templates and merchant suggestions behind the PIN and duplicates only as a draft", async () => {
  await unlocked();
  await press("Add transaction");
  await press("5");
  await press("000");
  await fireEvent.changeText(screen.getByLabelText("Merchant"), "Private café");
  await fireEvent.press(screen.getByText("Save expense"));
  await press("Close");
  await fireEvent.press(screen.getByText("Private café"));
  await press("More details");
  await fireEvent.press(screen.getByText("Save as template"));
  expect(device.summary().activity.templates).toHaveLength(1);
  await fireEvent.press(screen.getByText("Duplicate as draft"));
  expect(screen.getByDisplayValue("Private café")).toBeVisible();
  await press("Close");
  expect(device.summary().cash).toBe(27_995_000);
  await press("Add transaction");
  expect(screen.getByLabelText("Templates")).toBeVisible();
  expect(screen.getByText("Private café")).toBeVisible();
  await press("Close");
  await press("Lock balances");
  await press("Add transaction");
  expect(screen.queryByLabelText("Templates")).toBeNull();
  expect(screen.queryByText("Private café", { includeHiddenElements: true })).toBeNull();
}, 20000);

it("pays the opening card once after preview and revokes screenshots on background", async () => {
  const events = jest.spyOn(AppState, "addEventListener");
  await unlocked();
  await press("Profile");
  await setScreenshots(true);
  await press("Close");
  await fireEvent(screen.getByLabelText("Add transaction"), "longPress");
  await fireEvent.press(screen.getByText("Card payment"));
  await fireEvent.changeText(screen.getByLabelText("Principal"), "400000");
  await fireEvent.press(screen.getByText("Review impact"));
  expect(device.summary().debt).toBe(2000000);
  await fireEvent.press(screen.getByText("Confirm payment"));
  expect(device.summary()).toMatchObject({
    debt: 1600000,
    cash: 27600000,
    reserve: 1600000,
    available: 8000000,
  });
  expect(screen.getByText("Payment history")).toBeVisible();
  jest.mocked(preventScreenCaptureAsync).mockClear();
  await act(() =>
    events.mock.calls
      .filter(([type]) => type === "change")
      .forEach(([, fn]) => fn("background" as never)),
  );
  expect(preventScreenCaptureAsync).toHaveBeenCalledWith("noto");
  expect(screen.queryByText("Payment history", { includeHiddenElements: true })).toBeNull();
  expect(() => device.summary()).toThrow();
}, 20000);

it("links the Home bill to the same credit detail in Indonesian with large text", async () => {
  jest
    .mocked(useWindowDimensions)
    .mockReturnValue({ width: 360, height: 800, scale: 2, fontScale: 2 });
  await unlocked();
  await press("Profile");
  await fireEvent.press(screen.getByText("Bahasa Indonesia"));
  await press("Tutup");
  await fireEvent.press(screen.getByText("Jatuh tempo 5 Feb 2027"));
  expect(screen.getByText("Riwayat pembayaran")).toBeVisible();
  await press("Tutup");
  await press("Dompet");
  await fireEvent.press(screen.getByRole("tab", { name: "Kewajiban" }));
  expect(screen.getByText("5 Feb 2027")).toBeVisible();
  await fireEvent.press(screen.getByText("Lunas"));
  expect(screen.queryByText("Saldo awal kartu")).toBeNull();
  await fireEvent.press(screen.getByText("Aktif"));
  await fireEvent.press(screen.getByText("Saldo awal kartu"));
  expect(screen.getByText("Riwayat pembayaran")).toBeVisible();
}, 20000);

it("keeps the compact Wallet readable and links the original demo card to its next payment", async () => {
  jest
    .mocked(useWindowDimensions)
    .mockReturnValue({ width: 384, height: 832, scale: 2, fontScale: 1.18 });
  await unlocked();
  await press("Show Available to Spend card");
  expect(screen.queryByText("Demo estimate")).toBeNull();
  await press("Wallet");
  expect(screen.getByText("Rp26.000.000")).toBeVisible();
  await fireEvent.press(screen.getByText("30D"));
  expect(screen.getByRole("radio", { name: "30 days", checked: true })).toBeVisible();
  await fireEvent.press(screen.getByText("6M"));
  expect(screen.getByText("Jan 2027")).toBeVisible();
  await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
  expect(screen.getAllByText("E-wallet")).toHaveLength(1);
  expect(screen.getByText("Rp15.000.000")).toBeVisible();
  await fireEvent.press(screen.getByRole("tab", { name: "Liabilities" }));
  expect(screen.getByText("Upcoming payments")).toBeVisible();
  expect(screen.queryByText(/2027-02-05/)).toBeNull();
  await fireEvent.press(screen.getByText("Feb 5, 2027"));
  expect(screen.getByText("Payment history")).toBeVisible();
  expect(device.summary().debt).toBe(2000000);
}, 20000);

it("adds an installment in Wallet and navigates to card, forecast and Activity", async () => {
  await unlocked();
  await press("Wallet");
  await fireEvent.press(screen.getByRole("tab", { name: "Liabilities" }));
  await fireEvent.press(screen.getByText("Add purchase or installment"));
  await fireEvent.press(screen.getByText("Installments"));
  for (const [label, val] of [
    ["Last 4 digits only", "0578"],
    ["Credit limit", "15000000"],
    ["Statement day (1–31)", "10"],
    ["Payment day (1–31)", "25"],
    ["Purchase name", "Demo phone"],
    ["Amount", "12000000"],
    ["First expense date (YYYY-MM-DD)", "2027-02-01"],
  ]) {
    await fireEvent.changeText(screen.getByLabelText(label), val);
  }
  await fireEvent.press(screen.getByText("Review impact"));
  await fireEvent.press(screen.getByText("Confirm purchase"));
  expect(screen.getByText("0 of 12 paid")).toBeVisible();
  expect(device.summary()).toMatchObject({ cash: 28000000, debt: 14000000, reserve: 2000000 });
  await fireEvent.press(screen.getByText("Credit card •••• 0578"));
  expect(screen.getByText(/Available credit/)).toBeVisible();
  await press("Close");
  await fireEvent.press(screen.getByText("12-month forecast"));
  expect(screen.getByText("Select a month for details")).toBeVisible();
  await press("Close");
  await press("Activity");
  await fireEvent.press(screen.getByText("Demo phone"));
  expect(screen.getByText("Payment schedule")).toBeVisible();
}, 20000);

it("adds, reconciles and archives an RDN through Wallet and preserves its audit trail", async () => {
  await unlocked();
  await press("Wallet");
  await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
  await fireEvent.press(screen.getByText("Add account"));
  await fireEvent.press(screen.getByText("RDN"));
  await fireEvent.changeText(screen.getByLabelText("Name"), "Test RDN");
  await fireEvent.changeText(screen.getByLabelText("Opening balance · IDR"), "500000");
  expect(screen.getByText(formatMoney(28500000, "IDR", "en"))).toBeVisible();
  await fireEvent.press(screen.getByRole("button", { name: "Add account" }));
  await fireEvent.press(screen.getByText("Test RDN"));
  await fireEvent.press(screen.getByText("Reconcile balance"));
  await fireEvent.press(screen.getByText("Decrease"));
  await fireEvent.changeText(screen.getByLabelText("Adjustment · IDR"), "50000");
  await fireEvent.changeText(screen.getByLabelText("Reason"), "Counted");
  await fireEvent.press(screen.getByText("Save adjustment"));
  expect(device.summary().cash).toBe(28450000);
  await fireEvent.press(screen.getByText("Test RDN"));
  expect(screen.getByText(/Counted/)).toBeVisible();
  await fireEvent.press(screen.getByText("Archive account"));
  await fireEvent.press(screen.getByText("Archive account"));
  expect(screen.queryByText("Test RDN")).toBeNull();
  await fireEvent.press(screen.getByText("Archived (1)"));
  await fireEvent.press(screen.getByText("Test RDN"));
  expect(screen.getByText(/Counted/)).toBeVisible();
  await press("Close");
  await press("Lock balances");
  expect(screen.queryByText("Test RDN", { includeHiddenElements: true })).toBeNull();
}, 30000);

it("uses Quick Add for a global goal and follows a subcategory limit through the month boundary", async () => {
  await unlocked();
  await fireEvent(screen.getByLabelText("Add transaction"), "longPress");
  await fireEvent.press(screen.getByText("Allocation"));
  await fireEvent.changeText(screen.getByLabelText("Name"), "New bike");
  await fireEvent.changeText(screen.getByLabelText("Amount · IDR"), "1000000");
  await fireEvent.press(screen.getByText("Save changes"));
  expect(device.summary()).toMatchObject({ cash: 28000000, available: 7000000, free: 2000000 });
  await fireEvent.press(screen.getByText("Monthly budget"));
  await fireEvent.press(screen.getByText("Set budget"));
  await fireEvent.press(screen.getByText("Dining out"));
  await fireEvent.changeText(screen.getByLabelText("Monthly limit · IDR"), "50000");
  await fireEvent.press(screen.getByText("Save limit"));
  await press("Add transaction");
  await fireEvent.press(screen.getByText("Food"));
  await press("2");
  await press("000");
  await fireEvent.press(screen.getByText("More details"));
  await fireEvent.press(screen.getByText("Dining out"));
  await fireEvent.press(screen.getByText(/Daily needs · Global/));
  await fireEvent.press(screen.getByText("Save expense"));
  await press("Close");
  expect(device.summary()).toMatchObject({
    cash: 27998000,
    free: 2000000,
    budget: { used: 282000, limit: 1000000 },
  });
  await fireEvent.press(screen.getByText("Monthly budget"));
  expect(screen.getByText("4%")).toBeVisible();
  await press("Next month");
  expect(screen.getByText("No entries yet.")).toBeVisible();
}, 30000);

it("changes an allocation source without transferring cash, then moves tagged cash once", async () => {
  await unlocked();
  await press("Wallet");
  await fireEvent.press(screen.getByText("Goals & allocations"));
  await fireEvent.press(screen.getAllByText("Bank A")[0]);
  expect(screen.getByRole("radio", { name: "Change source", checked: true })).toBeVisible();
  await fireEvent.press(screen.getByText("Bank B"));
  await fireEvent.changeText(screen.getByLabelText("Amount · IDR"), "1000000");
  await fireEvent.press(screen.getByText("Save changes"));
  const initial = device.summary().wallet;
  expect(initial.balances.get("bank-a")).toBe(15000000);
  expect(
    initial.allocations.filter((p) => p.fund.goal === "emergency").map((p) => p.amount),
  ).toEqual([3000000, 7000000]);
  await press("Home");
  await fireEvent.press(screen.getByText("Transfer"));
  await press("1");
  await press("000");
  await press("000");
  await fireEvent.press(screen.getByText("More details"));
  await fireEvent.press(screen.getByText(/Emergency fund · Bank A/));
  await fireEvent.press(screen.getByText("Save transfer"));
  const after = device.summary().wallet;
  expect(after.balances.get("bank-a")).toBe(14000000);
  expect(after.balances.get("bank-b")).toBe(11000000);
  expect(after.allocations.filter((p) => p.fund.goal === "emergency").map((p) => p.amount)).toEqual(
    [2000000, 8000000],
  );
  expect(after).toMatchObject({
    cash: 28000000,
    monthlyExpense: 350000,
    cashFlow: 0,
    free: 3000000,
    available: 8000000,
  });
}, 30000);

it("opens the real home, switches tabs and returns in Android history order", async () => {
  await unlocked();
  expect(screen.getByRole("header", { name: "Noto" })).toBeVisible();
  expect(screen.getAllByRole("tab")).toHaveLength(4);
  await press("Activity");
  expect(screen.getByText("Calendar")).toBeVisible();
  await press("Wallet");
  expect(screen.getByText("Overview")).toBeVisible();
  await press("Insights");
  expect(screen.getByText("Daily cash flow")).toBeVisible();
  await testRouter.back("/wallet");
  await testRouter.back("/activity");
  await testRouter.back("/");
});

it("opens an expense on tap, switches to the six choices and clears temporary input", async () => {
  await unlocked();
  await press("Add transaction");
  expect(screen.getByText("Expense")).toBeVisible();
  await press("8");
  await press("000");
  expect(screen.getByText(formatMoney(8000, "IDR", "en"))).toBeVisible();
  await press("Delete last digit");
  expect(screen.getByText(formatMoney(800, "IDR", "en"))).toBeVisible();
  await press("Choose transaction type");
  await fireEvent.press(screen.getByText("Card payment"));
  expect(screen.getByText("Select a purchase or debt")).toBeVisible();
  await press("Close");
  await fireEvent(screen.getByLabelText("Add transaction"), "longPress");
  for (const label of ["Expense", "Income", "Transfer", "Card payment", "Allocation"]) {
    expect(screen.getByText(label)).toBeVisible();
  }
  await fireEvent.press(screen.getByText("Income"));
  expect(screen.getByText(formatMoney(0, "IDR", "en"))).toBeVisible();
  await fireEvent(screen.getByTestId("bottom-sheet"), "requestClose");
  expect(screen.queryByLabelText("Close")).toBeNull();
});

it.each([
  [360, 1],
  [412, 1],
  [360, 2],
  [412, 2],
])("renders EN and ID controls at %i dp and font scale %i", async (width, fontScale) => {
  jest.mocked(useWindowDimensions).mockReturnValue({ width, height: 800, scale: 2, fontScale });
  await start();
  expect(screen.getAllByLabelText("Amount hidden")).toHaveLength(5);
  await press("Profile");
  await fireEvent.press(screen.getByText("USD"));
  await fireEvent.press(screen.getByText("Bahasa Indonesia"));
  await press("Tutup");
  expect(screen.getByText("Saldo Kas")).toBeVisible();
  expect(screen.getByRole("tab", { name: "Beranda", selected: true })).toBeVisible();
  await press("Tambah transaksi");
  await press("1");
  expect(screen.getByText(formatMoney(1, "USD", "id"))).toBeVisible();
  await press("Tutup");
  await press("Buka saldo");
  expect(screen.getByText("Masukkan PIN")).toBeVisible();
});

it("responds to reduced motion, the keyboard and app backgrounding", async () => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  const keyboard = jest.spyOn(Keyboard, "addListener");
  const appState = jest.spyOn(AppState, "addEventListener");
  await start();
  await press("Add transaction");
  expect(screen.getByTestId("bottom-sheet").props.animationType).toBe("none");
  await fireEvent.changeText(screen.getByLabelText("Note"), "Demo");
  await act(() =>
    keyboard.mock.calls.findLast(([name]) => name === "keyboardDidShow")![1]({} as never),
  );
  expect(screen.queryByLabelText("000")).toBeNull();
  await act(() =>
    keyboard.mock.calls.findLast(([name]) => name === "keyboardDidHide")![1]({} as never),
  );
  expect(screen.getByLabelText("000")).toBeVisible();
  await act(() =>
    appState.mock.calls.findLast(([name]) => name === "change")![1]("background" as never),
  );
  expect(screen.queryByLabelText("Note")).toBeNull();
});

it("tracks a gold batch from assets through manual pricing, sale, and removal", async () => {
  await unlocked();
  const before = device.summary().wallet;
  const tap = async (t: string) => fireEvent.press(screen.getByText(t));
  const fill = async (k: string, v: string) => fireEvent.changeText(screen.getByLabelText(k), v);
  await press("Wallet");
  await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
  await tap("Gold");
  await press("Tambah emas");
  expect(screen.getByLabelText("Jumlah keping").props.keyboardType).toBe("number-pad");
  await fill("Jumlah keping", "10000");
  expect(screen.getByLabelText("Jumlah keping").props.value).toBe("10.000");
  await fill("Tanggal beli (opsional)", "20270101");
  expect(screen.getByLabelText("Tanggal beli (opsional)").props.value).toBe("2027-01-01");
  await fill("Tanggal beli (opsional)", "");
  await tap("2");
  await fill("Jumlah keping", "2");
  await fill("Harga beli per gram (Rp)", "2050000");
  await tap("Total pembelian");
  expect(screen.getByDisplayValue("8.200.000")).toBeVisible();
  await fill("Nomor sertifikat (opsional)", "SYNTHETIC");
  await tap("Simpan emas");
  expect(screen.getByDisplayValue("SYNTHETIC")).toBeVisible();
  expect(device.summary().wallet.gold.missing).toBe(1);
  await tap("Atur harga ›");
  await fill("Buyback per gram (Rp)", "2500000");
  await tap("Simpan harga");
  expect(device.summary().wallet.netWorth).toBe(before.netWorth + 10000000);
  await tap("Jual emas");
  await fill("Harga jual aktual per gram (Rp)", "2440000");
  expect(screen.getByText("+Rp780.000")).toBeVisible();
  await tap("Catat penjualan");
  expect(device.summary().wallet.gold.cost).toBe(4100000);
  await tap("Hapus kepemilikan");
  await tap("Batal");
  expect(device.summary().wallet.gold.weightMg).toBe(2000);
  await tap("Hapus kepemilikan");
  await tap("Hapus kepemilikan");
  expect(device.summary().wallet).toMatchObject({
    netWorth: before.netWorth,
    cash: before.cash,
    gold: { realized: 780000, held: [] },
  });
  expect(device.summary().attachments).toHaveLength(0);
}, 30000);

it("opens IDX and gold only from Wallet assets", async () => {
  await unlocked();
  const before = device.summary().wallet;
  const hidden = () =>
    expect(
      screen.queryByText(/^(Investment|Investments|Market prices|Physical gold|Stocks)$/),
    ).toBeNull();
  hidden();
  await fireEvent(screen.getByLabelText("Add transaction"), "longPress");
  hidden();
  await press("Close");
  await press("Wallet");
  await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
  expect(screen.getByText("Gold")).toBeVisible();
  expect(screen.getByText("Stocks")).toBeVisible();
  expect(device.summary().wallet).toEqual(before);
});

it.each([
  ["Stocks", "Tambah saham"],
  ["Gold", "Tambah emas"],
])("keeps %s and its add form in the Android activity", async (asset, add) => {
  await unlocked();
  await press("Wallet");
  await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
  const back = jest.spyOn(BackHandler, "addEventListener");
  await fireEvent.press(screen.getByText(asset));
  expect(screen.getByTestId("bottom-sheet").props.animationType).toBeUndefined();
  await press(add);
  expect(screen.getByTestId("bottom-sheet").props.animationType).toBeUndefined();
  await act(() => {
    const handler = back.mock.calls.findLast(([type]) => type === "hardwareBackPress")![1];
    expect(handler({ type: "hardwareBackPress", timeStamp: Date.now() })).toBe(true);
  });
  expect(screen.getByLabelText(add)).toBeVisible();
  back.mockRestore();
});

it("groups IDX lots while keeping the full quantity in the portfolio", async () => {
  await unlocked();
  await press("Wallet");
  await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
  await fireEvent.press(screen.getByText("Stocks"));
  await press("Tambah saham");
  await fireEvent.changeText(screen.getByLabelText("Kode saham"), "bbca");
  await fireEvent.press(screen.getByText("Stockbit"));
  const qty = () => screen.getByLabelText("Jumlah lot");
  expect(qty().props.keyboardType).toBe("number-pad");
  await fireEvent.changeText(qty(), "1000");
  expect(qty().props.value).toBe("1.000");
  await fireEvent.changeText(qty(), "1.0000");
  expect(qty().props.value).toBe("10.000");
  await fireEvent.changeText(screen.getByLabelText("AVG per lembar (Rp)"), "1000");
  await fireEvent.press(screen.getByText("Simpan saham"));
  expect(device.summary().wallet.stocks.cost).toBe(1000000000);
});

it("records two brokers, sells partially, cancels and confirms a single correction", async () => {
  await unlocked();
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  const fill = async (label: string, v: string) =>
    fireEvent.changeText(screen.getByLabelText(label), v);
  const before = device.summary().wallet;
  await press("Wallet");
  await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
  await tap("Stocks");
  const add = async (broker: string, qty: string, price: string) => {
    await press("Tambah saham");
    await fill("Kode saham", "bbca");
    await tap(broker);
    await fill("Jumlah lot", qty);
    await fill("AVG per lembar (Rp)", price);
    await tap("Simpan saham");
  };
  await add("Stockbit", "6", "8800");
  expect(device.summary().wallet.stocks.cost).toBe(5280000);
  await press("Back");
  await add("Ajaib", "4", "9300");
  expect(screen.getByText("Rp9.000")).toBeVisible();
  await tap("Jual");
  await fill("Jumlah lot", "2");
  await fill("Harga jual (Rp)", "9750");
  expect(screen.getByText("+Rp185.125")).toBeVisible();
  await tap("Catat penjualan");
  await tap("Dividen");
  await fill("Dividen bersih (Rp)", "85000");
  await tap("Simpan dividen");
  await fireEvent.press(screen.getAllByText("Edit")[0]);
  await tap("Hapus kepemilikan");
  await tap("Batal");
  expect(device.summary().wallet.stocks.cost).toBe(7240000);
  await tap("Hapus kepemilikan");
  await tap("Hapus 4 lot");
  expect(device.summary().wallet).toMatchObject({
    cash: before.cash,
    stocks: { cost: 3720000, realized: 185125, dividends: 85000 },
  });
  expect(screen.queryByText("Stockbit")).toBeNull();
  await press("Close");
  await press("Lock balances");
  expect(screen.queryByText("BBCA", { includeHiddenElements: true })).toBeNull();
});

describe("legacy portfolio when explicitly enabled in tests", () => {
  beforeEach(() => {
    jest.spyOn(portfolio, "portfolioEnabled").mockReturnValue(true);
  });
  it("tracks an existing IDX position with zero RDN cash and compares a manual price", async () => {
    await unlocked();
    const tap = async (label: string) => fireEvent.press(screen.getByText(label));
    const fill = async (label: string, value: string) =>
      fireEvent.changeText(screen.getByLabelText(label), value);
    const before = device.summary();
    await fireEvent(screen.getByLabelText("Add transaction"), "longPress");
    await tap("Investment");
    await tap("Add broker account");
    await fill("Name", "Synthetic broker");
    await fireEvent.press(screen.getByRole("button", { name: "Add account" }));
    await tap("Add existing shares");
    await fill("Ticker", "synt");
    await fill("Lots", "2");
    await fill("Average price per share · IDR", "1.250,50");
    await tap("Review impact");
    expect(screen.getByText("Rp250.100")).toBeVisible();
    await tap("Save entry");
    expect(screen.getByText("No price yet. Valued at cost.")).toBeVisible();
    const after = device.summary();
    expect(after.cash).toBe(before.cash);
    expect(after.activity.rows).toHaveLength(before.activity.rows.length);
    expect(after.netWorth).toBe(before.netWorth + 250100);
    await tap("Manual price");
    await fill("Price per share · IDR", "1400");
    await tap("Review impact");
    await tap("Save entry");
    expect(screen.getByText(/Rp29.900 · .*11.96%/)).toBeVisible();
    expect(device.summary().netWorth).toBe(before.netWorth + 280000);
    await press("Back");
    expect(screen.getByText("SYNT · Synthetic broker")).toBeVisible();
    await press("Close");
    await press("Lock balances");
    expect(
      screen.queryByText(/SYNT|Synthetic broker|Rp29.900/, { includeHiddenElements: true }),
    ).toBeNull();
  }, 30000);

  it("records an IDX lot from Quick Add, shows it in Wallet and hides stocks after locking", async () => {
    await unlocked();
    const tap = async (label: string) => fireEvent.press(screen.getByText(label));
    const fill = async (label: string, value: string) =>
      fireEvent.changeText(screen.getByLabelText(label), value);
    await fireEvent(screen.getByLabelText("Add transaction"), "longPress");
    await tap("Investment");
    await tap("Add broker account");
    await fill("Name", "Demo broker");
    await fill("Opening balance · IDR", "500000");
    await fireEvent.press(screen.getByRole("button", { name: "Add account" }));
    await tap("Record entry");
    await fill("Ticker", "synt");
    await fill("Lots", "1");
    await fill("Price per share · IDR", "1000");
    await tap("Review impact");
    expect(screen.getByText("Rp400.000")).toBeVisible();
    await tap("Save entry");
    expect(screen.getByText("SYNT · IDX")).toBeVisible();
    expect(device.summary().wallet.stocks.value).toBe(100000);
    expect(device.summary().wallet.cash).toBe(28400000);
    expect(device.summary().wallet.netWorth).toBe(26500000);
    await press("Close");
    expect(screen.getByText("Buy · SYNT")).toBeVisible();
    await tap("Buy · SYNT");
    await tap("Track ticker");
    await fill("Sector", "Synthetic");
    await fill("Target price · IDR", "1200");
    await tap("Review impact");
    await tap("Save entry");
    await press("Close");
    await press("Wallet");
    await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
    await tap("Stocks");
    await tap("Watchlist");
    expect(screen.getByText("SYNT")).toBeVisible();
    await tap("SYNT");
    await tap("Record entry");
    await tap("Sell");
    await fill("Lots", "2");
    await fill("Price per share · IDR", "1300");
    await tap("Review impact");
    expect(screen.getByText(/Not enough shares/)).toBeVisible();
    await press("Close");
    await press("Lock balances");
    expect(
      screen.queryByText(/SYNT|Demo broker|Synthetic/, { includeHiddenElements: true }),
    ).toBeNull();
    expect(() =>
      device.stock({
        kind: "stock",
        id: "bad",
        ticker: "LOCK",
        currency: "IDR",
        exchange: "IDX",
        date: "2027-01-31",
        amount: 0,
        action: "journal",
        note: "hidden",
      }),
    ).toThrow("Locked");
  }, 30000);

  it("uses dollars for US broker setup, fractional buys, dated quotes and separate FX valuation", async () => {
    await unlocked();
    const tap = async (label: string) => fireEvent.press(screen.getByText(label));
    const fill = async (label: string, value: string) =>
      fireEvent.changeText(screen.getByLabelText(label), value);
    await tap("Stocks");
    await tap("US · USD");
    await tap("Add broker account");
    await fill("Name", "Example US");
    await fill("Opening balance · USD", "100.50");
    await fireEvent.press(screen.getByRole("button", { name: "Add account" }));
    expect(screen.getByText("$100.50")).toBeVisible();
    await tap("Record entry");
    await fill("Ticker", "xyz");
    await fill("Shares", "0,5");
    await fill("Price per share · USD", "20.00");
    await fill("Exchange rate · IDR per USD", "15000");
    await tap("Review impact");
    expect(screen.getByText("$90.50")).toBeVisible();
    await tap("Save entry");
    await tap("Manual price");
    await fill("Price per share · USD", "24");
    await fill("Exchange rate · IDR per USD", "16000");
    await tap("Review impact");
    await tap("Save entry");
    expect(screen.getByText("$12.00")).toBeVisible();
    expect(screen.getByText("Rp10.000")).toBeVisible();
    expect(device.summary().wallet.netWorth).toBe(26000000);
  }, 30000);

  it("adds a bar in Indonesian with a large font and returns to the filtered collection", async () => {
    jest
      .mocked(useWindowDimensions)
      .mockReturnValue({ width: 360, height: 720, scale: 2, fontScale: 1.8 });
    await unlocked();
    await press("Profile");
    await fireEvent.press(screen.getByText("Bahasa Indonesia"));
    await press("Tutup");
    await press("Dompet");
    await fireEvent.press(screen.getByRole("tab", { name: "Aset" }));
    const tap = async (label: string) => fireEvent.press(screen.getByText(label));
    await tap("Emas fisik");
    await tap("Tambah emas");
    await tap("Sudah saya miliki");
    await tap("Pegadaian");
    await fireEvent.changeText(screen.getByLabelText("Berat per keping (g)"), "1");
    await fireEvent.changeText(
      screen.getByLabelText("Modal per keping (opsional) · IDR"),
      "Rp1.000.000,00",
    );
    await tap("Tinjau dampak");
    expect(screen.getByText("Saldo rekening tidak berubah")).toBeVisible();
    await tap("Simpan catatan emas");
    expect(device.summary().wallet.gold.cost).toBe(1000000);
    await press("Kembali");
    await tap("Pegadaian");
    await tap("Riwayat");
    await tap("Koleksi");
    expect(screen.getByRole("radio", { name: "Pegadaian", checked: true })).toBeVisible();
  }, 30000);

  it("records an existing bar without a debit and keeps one sheet while switching gold tabs", async () => {
    await unlocked();
    const before = device.summary();
    const tap = async (label: string) => fireEvent.press(screen.getByText(label));
    await press("Wallet");
    await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
    await tap("Physical gold");
    const sheet = screen.getByTestId("sheet-body");
    await tap("Inventory");
    expect(screen.getByTestId("sheet-body")).toBe(sheet);
    await tap("History");
    expect(screen.getByTestId("sheet-body")).toBe(sheet);
    await tap("Inventory");
    await tap("Add a gold bar");
    await tap("Buy now");
    await fireEvent.changeText(screen.getByLabelText("Fees · IDR"), "20000");
    await press("Back");
    await tap("I already own it");
    expect(screen.queryByLabelText("Fees · IDR")).toBeNull();
    await tap("Toko Emas Gadjah");
    await fireEvent.changeText(screen.getByLabelText("Weight per bar (g)"), "1,25");
    await tap("Review impact");
    expect(screen.getByText("Account balances stay the same")).toBeVisible();
    await tap("Save gold entry");
    expect(screen.getByText("Toko Emas Gadjah 1.25 g")).toBeVisible();
    expect(screen.getByText("Unknown")).toBeVisible();
    expect(device.summary().cash).toBe(before.cash);
    expect(device.summary().activity.rows).toHaveLength(before.activity.rows.length);
    await press("Back");
    await tap("History");
    await tap("Already owned · Toko Emas Gadjah 1.25 g");
    await tap("Sell this bar");
    await fireEvent.changeText(screen.getByLabelText("Actual sale price · IDR"), "1400000");
    await tap("Review impact");
    expect(screen.getAllByText("Unknown")).toHaveLength(2);
    await tap("Save gold entry");
    expect(device.summary().wallet.gold.realized).toBeNull();
    expect(device.summary().cash).toBe(before.cash + 1400000);
  }, 30000);

  it("tracks a specific gold bar from Quick Add to Wallet and hides all detail on lock", async () => {
    await unlocked();
    const tap = async (label: string) => fireEvent.press(screen.getByText(label));
    const fill = async (label: string, v: string) =>
      fireEvent.changeText(screen.getByLabelText(label), v);
    await fireEvent(screen.getByLabelText("Add transaction"), "longPress");
    await tap("Investment");
    await tap("Gold · IDR");
    await tap("Buy now");
    await fill("Weight per bar (g)", "0.5");
    await fill("Purchase price per bar · IDR", "990000");
    await fill("Fees · IDR", "10000");
    await tap("Review impact");
    await tap("Save gold entry");
    expect(screen.getByText("Antam 0.5 g")).toBeVisible();
    expect(screen.getByText("Buyback price missing")).toBeVisible();
    expect(screen.getByText(/Storage location and certificates/)).toBeVisible();
    const id = device.summary().wallet.gold.held[0].buy.id;
    await press("Close");
    await press("Wallet");
    expect(screen.getByText(/Partial value/)).toBeVisible();
    await fireEvent.press(screen.getByRole("tab", { name: "Assets" }));
    await tap("Physical gold");
    await tap("Inventory");
    await tap("Antam 0.5 g");
    await tap("Record buyback price");
    await tap("Per gram");
    await fill("Per gram · IDR", "1900000");
    await tap("Review impact");
    expect(screen.getByText("Rp950.000")).toBeVisible();
    await tap("Save gold entry");
    expect(device.summary().netWorth).toBe(25950000);
    await tap("Weight goal");
    await fill("Target in grams", "2,5");
    await tap("Review impact");
    await tap("Save gold entry");
    expect(screen.getByText("20%")).toBeVisible();
    await tap("Inventory");
    await tap("Antam 0.5 g");
    await tap("Sell this bar");
    await fill("Actual sale price · IDR", "1200000");
    await fill("Fees · IDR", "5000");
    await tap("Review impact");
    expect(screen.getByText("Rp195.000")).toBeVisible();
    await tap("Save gold entry");
    expect(screen.queryByText("Sell this bar")).toBeNull();
    expect(device.summary().wallet.gold.realized).toBe(195000);
    await press("Close");
    await press("Lock balances");
    expect(
      screen.queryByText(/Antam|Storage location|certificates|Physical gold/, {
        includeHiddenElements: true,
      }),
    ).toBeNull();
    expect(screen.queryByText(new RegExp(id), { includeHiddenElements: true })).toBeNull();
    expect(() =>
      device.gold({
        id: "denied",
        date: "2027-01-31",
        kind: "gold",
        action: "goal",
        targetMg: 2000,
        currency: "IDR",
        amount: 0,
      }),
    ).toThrow("Locked");
  }, 30000);

  it("requires an explicit switch before accessing online prices and allows turning them off", async () => {
    const idx = jest.fn(async () => []);
    const gold = jest.fn(async () => []);
    device.onlineSources = { IDX: idx, gold };
    device.enroll("fresh", device.challenge(pin), pin);
    device.preferences({ language: "en" });
    await renderRouter("./app");
    await switchToEnglishFromHome();
    await press("Unlock balances");
    await typePin();
    await fireEvent.press(screen.getByText("Market prices"));
    const toggle = () => screen.getByLabelText("Online IDX and gold prices");
    expect(idx).not.toHaveBeenCalled();
    await fireEvent(toggle(), "valueChange", true);
    expect(idx).toHaveBeenCalledTimes(1);
    expect(gold).toHaveBeenCalledTimes(1);
    expect(device.onlinePrices()).toBe(true);
    await fireEvent(toggle(), "valueChange", false);
    expect(device.onlinePrices()).toBe(false);
    expect(idx).toHaveBeenCalledTimes(1);
  }, 30000);

  it("reviews simulated FX, applies a manual rate and hides the price panel when locked", async () => {
    await unlocked();
    const tap = async (label: string) => fireEvent.press(screen.getByText(label));
    await tap("Market prices");
    await tap("USD/IDR");
    const price = await screen.findByText(/Review demo price/);
    await fireEvent.press(price);
    expect(screen.getByText(/Price time/)).toBeVisible();
    expect(screen.getByText(/Fetched/)).toBeVisible();
    await tap("Use demo price");
    await tap("Manual exchange rate");
    await fireEvent.changeText(screen.getByLabelText("Exchange rate · IDR per USD"), "16000.50");
    await tap("Save exchange rate");
    expect(screen.getByText("Manual price retained")).toBeVisible();
    expect(screen.queryByText(/Review demo price/)).toBeNull();
    await press("Close");
    await press("Lock balances");
    expect(
      screen.queryByText(/Market prices|16,000.5|USD\/IDR/, { includeHiddenElements: true }),
    ).toBeNull();
  }, 30000);
});

it("keeps Insights views aligned and hides charts, saved reports and drill-downs on lock", async () => {
  await unlocked();
  await press("Insights");
  for (const [label, text] of [
    ["Actual Spending", "Rp350.000"],
    ["Monthly Expense", "Rp350.000"],
    ["Cash Flow", "Rp0"],
  ]) {
    expect(screen.getByLabelText(label).props.accessibilityValue).toEqual({ text });
  }
  await press("Actual Spending");
  expect(screen.getByText("Actual Spending · By category")).toBeVisible();
  await press("Monthly Expense");
  expect(screen.getByText("Monthly Expense · By category")).toBeVisible();
  await fireEvent.press(screen.getByText("Calendar"));
  await fireEvent.press(screen.getByTestId("day-2027-01-29"));
  expect(screen.getByText(/Jan 29, 2027 · See all/)).toBeVisible();
  await fireEvent.press(screen.getByText(/Jan 29, 2027 · Transport/));
  expect(screen.getByTestId("sheet-body")).toBeVisible();
  await press("Close");
  await fireEvent.press(screen.getByText("Health"));
  expect(screen.getByText("Net worth trend")).toBeVisible();
  await fireEvent.press(screen.getByText("Show 12-month forecast"));
  expect(screen.getByText("2027-02")).toBeVisible();
  await fireEvent.press(screen.getByText("Monthly recap"));
  await fireEvent.press(screen.getByText("Save snapshot"));
  expect(screen.getByText("Snapshot is up to date.")).toBeVisible();
  await fireEvent.press(screen.getByText("Noto Wrapped 2027"));
  expect(screen.getByText(/Partial history/)).toBeVisible();
  await press("Previous month");
  expect(screen.getByText("No records for this period and currency.")).toBeVisible();
  await press("Next month");
  await press("Currency, IDR");
  expect(screen.queryByText("Rp350.000")).toBeNull();
  await press("Currency, USD");
  await press("Lock balances");
  expect(screen.queryByLabelText("Actual Spending")).toBeNull();
  expect(screen.queryByText("Net worth trend")).toBeNull();
  expect(screen.queryAllByText(/Rp/)).toHaveLength(0);
}, 30000);

it("can disable Friday reminders even with an unfinished time edit", async () => {
  const sync = jest.fn(async () => "alertsOff" as const);
  device.alerts = { listen: () => () => {}, sync };
  await unlocked();
  await press("Profile");
  await fireEvent.press(screen.getByText("Reminders"));
  await fireEvent.press(screen.getByText("Notifications"));
  await fireEvent.press(screen.getByText("Blessed Friday"));
  expect(sync).toHaveBeenLastCalledWith(null, "en", false, expect.any(Array));
  const clock = () => screen.getByLabelText("Custom time (HH:mm WIB)");
  expect(clock().props.keyboardType).toBe("number-pad");
  await fireEvent.changeText(clock(), "1130");
  expect(clock().props.value).toBe("11:30");
  await fireEvent.changeText(clock(), "1");
  await fireEvent.press(screen.getByText("Blessed Friday"));
  expect(device.summary().activity.reminders.jumatBerkah).toEqual({
    enabled: false,
    time: "09:00",
  });
  expect(sync).toHaveBeenLastCalledWith(null, "en", false, null);
}, 30000);

it("gates private reminder responses and records only after explicit confirmation", async () => {
  let tap: () => void = () => {};
  device.alerts = {
    listen: (open) => {
      tap = open;
      return () => {};
    },
    sync: async (times, _language, ask) =>
      times ? (ask ? "alertsDenied" : "permissionNeeded") : "alertsOff",
  };
  await unlocked();
  await press("Profile");
  await fireEvent.press(screen.getByText("Reminders"));
  await fireEvent.press(screen.getByText("Notifications"));
  await fireEvent.press(screen.getByText("Scheduled transactions"));
  await fireEvent.press(await screen.findByText("Enable device notifications"));
  expect(await screen.findByText(/Notifications blocked/)).toBeVisible();
  await fireEvent.press(screen.getByText("Schedules"));
  await fireEvent.press(screen.getByText("New schedule"));
  await fireEvent.changeText(screen.getByLabelText("Schedule name"), "Music test");
  await fireEvent.changeText(screen.getByLabelText("Amount · IDR"), "Rp55.000,00");
  await fireEvent.changeText(screen.getByLabelText("Amount · IDR"), "1234567890123456");
  expect(screen.getByText("Invalid amount")).toBeVisible();
  expect(screen.getByDisplayValue("55.000")).toBeVisible();
  await fireEvent.changeText(screen.getByLabelText("Amount · IDR"), "IDR 55,000.00");
  expect(screen.queryByText("Invalid amount")).toBeNull();
  await fireEvent.press(screen.getByText("Save schedule"));
  expect(screen.getByText("Music test")).toBeVisible();
  expect(device.summary().cash).toBe(28000000);
  await act(() => tap());
  expect(screen.queryByText("Music test", { includeHiddenElements: true })).toBeNull();
  expect(() => device.summary()).toThrow();
  await typePin();
  await fireEvent.press(screen.getByText("Record now"));
  expect(device.summary().cash).toBe(27945000);
  await fireEvent.press(screen.getByText("Check now"));
  expect(device.summary().cash).toBe(27945000);
  expect(screen.getByText("Recorded")).toBeVisible();
}, 30000);

it("checks a matching backup without offering to replace the active profile", async () => {
  await unlocked();
  device.sandbox = () => {
    const temp = new DatabaseSync(":memory:");
    return {
      execSync: (sql) => temp.exec(sql),
      isInTransactionSync: () => temp.isTransaction,
      runSync: (sql, ...args) => temp.prepare(sql).run(...args),
      getAllSync: <T,>(sql: string, ...args: (string | number | null)[]) =>
        temp.prepare(sql).all(...args) as T[],
      closeSync: () => temp.close(),
    };
  };
  await press("Profile");
  const archive = device.backup(pin);
  device.fileReceiver()({ kind: "backup", bytes: archive.bytes });
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  await tap("Backup, import & export");
  await tap("Check or restore a backup");
  await fireEvent.changeText(screen.getByLabelText("Recovery key"), archive.key);
  await tap("Check in temporary database");
  expect(screen.queryByText("Replace profile data")).toBeNull();
  expect(screen.getByText("The verified backup matches your local data.")).toBeVisible();
  await press("Back");
  expect(screen.getByText(/Last matching backup verified/)).toBeVisible();
});

it("updates the private profile and asks again for a PIN before revealing a backup key", async () => {
  await unlocked();
  await press("Profile");
  await fireEvent.press(screen.getByText("Profile & categories"));
  await fireEvent.changeText(screen.getByLabelText("Test profile name"), "Example profile");
  await fireEvent.press(screen.getByText("Save changes"));
  expect(device.summary().settings.name).toBe("Example profile");
  await press("Back");
  await fireEvent.press(screen.getByText("Backup, import & export"));
  expect(screen.getByText("No matching backup verified yet")).toBeVisible();
  expect(screen.getByText("Check or restore a backup")).toBeVisible();
  await fireEvent.press(screen.getByText("Create encrypted backup"));
  await fireEvent.press(screen.getByText("Continue to PIN"));
  expect(screen.queryByText("Recovery key")).toBeNull();
  await typePin();
  expect(screen.getByText("Recovery key")).toBeVisible();
  await press("Close");
  expect(screen.queryByText("Recovery key", { includeHiddenElements: true })).toBeNull();
}, 30000);

it("reviews and edits a scanned expense, saves it once, and hides the draft when locked", async () => {
  await unlocked();
  const before = device.summary().wallet;
  const sample = async () => {
    await press("Add transaction");
    await press("Scan receipt");
    await fireEvent.press(screen.getByText("Try a sample receipt"));
  };
  await sample();
  expect(screen.getByDisplayValue("Kopi Senja")).toBeVisible();
  expect(device.summary().wallet).toEqual(before);
  await fireEvent.changeText(screen.getByLabelText("Merchant"), "Kopi Senja Uji");
  await fireEvent.press(screen.getByText("Confirm expense"));
  expect(device.summary().wallet).toMatchObject({
    cash: before.cash - 28000,
    netWorth: before.netWorth - 28000,
    debt: before.debt,
    reserve: before.reserve,
    actualSpending: before.actualSpending + 28000,
    monthlyExpense: before.monthlyExpense + 28000,
    cashFlow: before.cashFlow - 28000,
  });
  await press("Close");
  await sample();
  await fireEvent.changeText(screen.getByLabelText("Merchant"), "Kopi Senja Uji");
  expect(
    screen.getByText(
      "This receipt matches a recorded expense. Check Activity before adding it again.",
    ),
  ).toBeVisible();
  await press("Close");
  await press("Lock balances");
  await press("Add transaction");
  expect(screen.queryByDisplayValue("Kopi Senja")).toBeNull();
  expect(screen.queryByLabelText("Scan receipt")).toBeNull();
  expect(screen.getByText("Save expense")).toBeVisible();
}, 30000);

it("consumes only an empty Quick Add on cold launch and resume and drops intents after logout", async () => {
  const appState = jest.spyOn(AppState, "addEventListener");
  let next: string | null = "expense";
  let wake: () => void = () => {};
  device.tools = {
    takeQuick: () => {
      const value = next;
      next = null;
      return value;
    },
    listen(cb) {
      wake = cb;
      return () => {};
    },
    scan: jest.fn(),
  };
  device.enroll("demo", device.challenge(pin), pin);
  await renderRouter("./app");
  expect(await screen.findByText("Simpan pengeluaran")).toBeVisible();
  expect(() => device.summary()).toThrow();
  await fireEvent.changeText(screen.getByLabelText("Catatan"), "Old draft");
  const change = appState.mock.calls.find(([name]) => name === "change")![1];
  await act(() => change("background" as never));
  next = "income";
  await act(() => wake());
  await act(() => change("active" as never));
  expect(screen.getByText("Simpan pemasukan")).toBeVisible();
  expect(screen.queryByDisplayValue("Old draft")).toBeNull();
  await press("Tutup");
  await press("Profil");
  await fireEvent.press(screen.getByText("Keluar"));
  next = "expense";
  await act(() => wake());
  expect(next).toBeNull();
  expect(screen.queryByText("Simpan pengeluaran")).toBeNull();
  expect(screen.getByText("Selamat datang di Noto")).toBeVisible();
}, 30000);

it("requires PIN on camera return and offers manual entry on permission denial", async () => {
  device.tools = {
    takeQuick: () => null,
    listen: () => () => {},
    scan: async () => ({ status: "denied" }),
  };
  await unlocked();
  await press("Add transaction");
  await press("Scan receipt");
  await fireEvent.press(screen.getByText("Take a photo"));
  expect(await screen.findByText("Enter your PIN")).toBeVisible();
  expect(() => device.summary()).toThrow();
  await typePin();
  await fireEvent.press(screen.getByText("Enter manually"));
  expect(screen.getByText("Save expense")).toBeVisible();
}, 30000);
