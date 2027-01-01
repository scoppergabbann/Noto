import * as N from "expo-notifications";
import { advance, type Rule } from "../../shared/finance/recurrence";
import { demoBook } from "../src/data/demo";
import { inactivityPlan, lastRecording, alertFacts, reminderPlan } from "../src/data/alerts";
import { createAlerts } from "../src/data/localAlerts";
import type { Topic } from "../src/data/routines";
import type { Book } from "../../shared/finance";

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
it("counts five full days since entry, ignores transfers and combines evening alerts", () => {
  const now = Date.parse("2027-01-29T19:01:00+07:00");
  const row = { state: "posted", kind: "expense", recordedAt: new Date(now).toISOString() };
  const last = lastRecording(
    new Map([
      ["1", [row]],
      ["2", [{ ...row, kind: "transfer", recordedAt: "2027-02-01" }]],
      ["3", [{ ...row, state: "reversed", recordedAt: "2027-02-01" }]],
    ]),
  );
  expect(last).toBe(now);
  const plan = inactivityPlan(now, last, now + 86400000);
  expect(plan[0]).toEqual({ date: Date.parse("2027-02-04T19:00:00+07:00"), kind: "recording" });
  expect(plan[1]).toEqual({ date: plan[0].date + 86400000, kind: "both" });
  expect(inactivityPlan(now)).toEqual([]);
  expect(inactivityPlan(now, undefined, now)[0].kind).toBe("syncing");
});

it("routes inactivity alerts and removes the old plan after new activity", async () => {
  const service = createAlerts();
  jest
    .mocked(N.getPermissionsAsync)
    .mockResolvedValue({ granted: true } as N.NotificationPermissionsStatus);
  const date = Date.now() + 86400000;
  await service.sync(null, "id", false, null, [
    { date, kind: "both" },
    { date: date + 86400000, kind: "syncing" },
  ]);
  const requests = jest.mocked(N.scheduleNotificationAsync).mock.calls.map(([r]) => r);
  expect(requests).toHaveLength(2);
  const open = jest.fn();
  const stop = service.listen(open);
  for (const request of requests)
    jest
      .mocked(N.addNotificationResponseReceivedListener)
      .mock.calls[0][0]({ notification: { request } } as N.NotificationResponse);
  expect(open.mock.calls).toEqual([["chooser"], ["profile"]]);
  jest
    .mocked(N.getAllScheduledNotificationsAsync)
    .mockResolvedValueOnce(requests as N.NotificationRequest[]);
  await service.sync(null, "id");
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(2);
  stop();
});

it("resets only the recording timer on locked quick add", async () => {
  const service = createAlerts();
  const date = Date.now() + 3600000;
  const id = "noto.local.both.id." + date;
  jest
    .mocked(N.getAllScheduledNotificationsAsync)
    .mockResolvedValueOnce([
      { identifier: id },
      { identifier: "noto.local.jumat.id." + date },
    ] as N.NotificationRequest[]);
  jest
    .mocked(N.getPermissionsAsync)
    .mockResolvedValue({ granted: true } as N.NotificationPermissionsStatus);
  expect(await service.recordedWhileLocked!()).toBe("alertsReady");
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(id);
  const ids = jest.mocked(N.scheduleNotificationAsync).mock.calls.map(([r]) => r.identifier);
  expect(ids).toContain("noto.local.syncing.id." + date);
  expect(ids).not.toContain(id);
  expect(ids.some((i) => i?.startsWith("noto.local.recording.id."))).toBe(true);
});

const rule: Rule = {
  id: "rent",
  kind: "expense",
  first: "2028-01-31",
  frequency: "monthly",
  mode: "confirm",
  name: "Rent",
  amount: 1000000,
  category: "other",
  currency: "IDR",
  account: "bank-a",
};
it.each([29, 30, 31])("returns to anchor %i after February including leap years", (n) => {
  const r = { ...rule, first: "2028-01-" + n };
  expect(advance(r, r.first)).toBe("2028-02-29");
  expect(advance(r, "2028-02-29")).toBe("2028-03-" + n);
  expect(advance(r, "2027-01-" + n)).toBe("2027-02-28");
});
it("coalesces Jakarta recap dates independent of travel and suppresses cancelled alarms", () => {
  const plan = (instant: string, enabled: Topic[], cancelled = false) =>
    reminderPlan(
      demoBook,
      "2027-01-31",
      {
        enabled,
        schedules: [
          { rule: { ...rule, first: "2027-01-31" }, next: "2027-01-31", version: 1, cancelled },
        ],
      },
      Date.parse(instant),
    );
  const start = "2027-01-31T08:00:00+07:00";
  const times = plan(start, ["monthlyRecap", "weeklyRecap", "dailyRecap"]);
  expect(times).toHaveLength(31);
  expect(times[0]).toBe(Date.parse("2027-01-31T13:00:00Z"));
  expect(plan("2027-01-30T17:00:00-08:00", ["dailyRecap"])).toEqual(times);
  expect(plan(start, ["billAlerts"])).toEqual([Date.parse("2027-02-05T09:00:00+07:00")]);
  expect(plan(start, ["subscriptionAlerts"])).toEqual(
    ["2027-01-31", "2027-02-28"].map((d) => Date.parse(d + "T02:00:00Z")),
  );
  expect(plan(start, ["subscriptionAlerts"], true)).toEqual([]);
});
it("uses booked budget and stock observations without exposing a symbol to the device", () => {
  const stock = {
    kind: "stock",
    exchange: "IDX",
    ticker: "TEST",
    currency: "IDR",
    amount: 0,
    date: "2027-01-31",
  } as const;
  const book: Book = {
    ...demoBook,
    events: [
      ...demoBook.events,
      { ...stock, id: "a", action: "watch", watched: true, sector: "", target: 1300 },
    ],
  };
  const run = (enabled: Topic[]) =>
    reminderPlan(book, stock.date, { enabled, schedules: [] }, Date.parse("2027-01-31T00:00:00Z"));
  expect(run(["targetAlerts", "budgetAlerts"])).toEqual([]);
  book.events.push({ ...stock, id: "b", action: "quote", price: 1300, fx: 10000 });
  expect(run(["targetAlerts"])).toEqual([]);
  book.events.push({
    id: "c",
    kind: "expense",
    account: "bank-a",
    amount: 1000000,
    currency: "IDR",
    date: stock.date,
    splits: [{ category: "food", amount: 1000000 }],
  });
  expect(run(["budgetAlerts"])).toEqual(run(["targetAlerts", "budgetAlerts"]));
  expect(run(["budgetAlerts"])).toHaveLength(1);
  const expense = book.events.pop()!;
  if (expense.kind !== "expense") throw Error();
  for (const amount of [799999, 800000, 999999, 1000000]) {
    book.events.push({...expense, amount, splits:[{category:"food",amount}]});
    expect(run(["budgetAlerts"])).toHaveLength(amount < 800000 ? 0 : 1);
    book.events.pop();
  }
});
it("asks only on demand, survives denial, rebuilds a missing queue and cancels only its own alarms", async () => {
  const service = createAlerts();
  const date = Date.now() + 3600000;
  const permission = jest.mocked(N.getPermissionsAsync);
  permission.mockResolvedValue({
    granted: false,
    canAskAgain: true,
    status: "undetermined",
  } as N.NotificationPermissionsStatus);
  expect(await service.sync([date], "id")).toBe("permissionNeeded");
  expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  jest.mocked(N.requestPermissionsAsync).mockResolvedValue({
    granted: false,
    canAskAgain: false,
    status: "denied",
  } as N.NotificationPermissionsStatus);
  expect(await service.sync([date], "id", true)).toBe("alertsDenied");
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  permission.mockResolvedValue({ granted: true } as N.NotificationPermissionsStatus);
  expect(await service.sync([date, date], "id")).toBe("alertsReady");
  const request = jest.mocked(N.scheduleNotificationAsync).mock.calls[0][0];
  expect(request.content).toEqual({
    title: "Noto",
    body: "Buka Noto dan masukkan PIN untuk melihat pengingat.",
    data: { screen: "reminders" },
  });
  const pending = jest.mocked(N.getAllScheduledNotificationsAsync);
  pending.mockResolvedValue([
    { identifier: request.identifier },
    { identifier: "other" },
  ] as N.NotificationRequest[]);
  await service.sync([date], "id");
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  pending.mockResolvedValueOnce([]);
  await createAlerts().sync([date], "id");
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  await service.sync(null, "id");
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(request.identifier);
  pending.mockRejectedValueOnce(new Error("offline"));
  expect(await service.sync([date], "id")).toBe("alertsUnavailable");
});
it("routes a repeated notification tap once, ignoring arbitrary deep-link data", () => {
  const response = {
    notification: {
      request: { identifier: "noto.local.en.10", content: { data: { screen: "wallet" } } },
    },
  } as unknown as N.NotificationResponse;
  jest.mocked(N.getLastNotificationResponse).mockReturnValue(response);
  const open = jest.fn();
  const close = createAlerts().listen(open);
  jest.mocked(N.addNotificationResponseReceivedListener).mock.calls[0][0](response);
  expect(open).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledWith();
  close();
});

it("keeps a seven-day recap across the month boundary separate from month to date", () => {
  const book: Book = {
    ...demoBook,
    events: [
      ...demoBook.events,
      {
        id: "purchase",
        kind: "expense",
        currency: "IDR",
        account: "bank-a",
        amount: 35000,
        splits: [{ category: "food", amount: 35000 }],
        date: "2027-01-31",
      },
      {
        id: "income",
        kind: "income",
        currency: "IDR",
        account: "bank-a",
        amount: 100000,
        date: "2027-02-01",
      },
    ],
  };
  const { periods } = alertFacts(book, "2027-02-02", "IDR", [
    "dailyRecap",
    "weeklyRecap",
    "monthlyRecap",
  ]);
  expect(periods.map((p) => [p.cashIn, p.cashOut])).toEqual([
    [0, 0],
    [100000, 35000],
    [100000, 0],
  ]);
});
