import { StatusRow } from "../src/ui/components";
import { render, within, waitFor } from "@testing-library/react-native";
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
  await press("Tanggal transaksi");
  await fireEvent.press(screen.getByTestId("day-2027-01-30"));
  await tap("Tanpa rekening");
  await tap("Bank A");
  expect(screen.getByText("Rp13.500")).toBeVisible();
  await tap("Catat pembelian");
  expect(device.summary().activity.book.events).toContainEqual(expect.objectContaining({kind:"stock", action:"buy",date:"2027-01-30"}));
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
  await fireEvent.press(screen.getByText("Scan"));
  await press("Back");
  expect(screen.getByText("Available to Spend")).toBeVisible();
  await fireEvent.press(screen.getByText("Scan"));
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

it("keeps the recent PIN session but requires confirmation after returning from the Google picker", async () => {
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
  const vault=jest.fn(async()=>[]);
  device.sandbox=()=>{throw Error("Setup should not open a restore database");};
  device.provider = { login, exchange,vault, renew: async () => null, revoke: jest.fn(async () => {}) };
  await renderRouter("./app");
  await switchToEnglish();
  await fireEvent.press(await screen.findByText("Continue with Google"));
  expect(login).toHaveBeenCalledTimes(1);
  expect(device.active()).toBeFalsy();
  const handlers = events.mock.calls.filter(([event]) => event === "change");
  const change = (s: string) => handlers.forEach(([, notify]) => notify(s as never));
  await act(() => change("background"));
  await act(() => finish(user));
  expect(device.google()).toBeUndefined();
  await act(() => change("active"));
  expect(screen.queryByText("Enter your PIN")).toBeNull();
  await typePin();
  await typePin();
  const before = device.summary().activity.book;
  expect(login).toHaveBeenCalledTimes(1);
  expect(await screen.findByText(user.email)).toBeVisible();
  expect(device.google()?.view()?.linked).toBe(false);
  await fireEvent.press(screen.getByText("Link this account"));
  expect(device.google()?.view()?.linked).toBe(true);
  await press("Back");
  expect(screen.queryByText(user.email)).toBeNull();
  expect(screen.getByText("Google · t•••••@example.invalid")).toBeVisible();
  let renewed!: (value: typeof user) => void;
  device.provider.renew = () => new Promise<typeof user>(resolve => { renewed = resolve; });
  let renewal!: Promise<void>;
  await act(() => { renewal = device.google()!.resume(true); });
  expect(screen.getByText("Google · t•••••@example.invalid")).toBeVisible();
  expect(device.choosingGoogle).toBe(false);
  await act(async () => { renewed(user); await renewal; });
  await fireEvent.press(screen.getByText("Sync"));
  const consent = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await fireEvent.press(screen.getByText("Enable sync"));
  expect(exchange).not.toHaveBeenCalled();
  await act(async () => { consent.mock.calls[0][2]?.[1].onPress?.(); });
  consent.mockRestore();
  expect(exchange).toHaveBeenCalledTimes(1);
  const sync=device.sync()!;
  const review={kind:"income" as const,date:"2027-01-10",account:"Cash",currency:"IDR" as const,original:100,local:200,cloud:300};
  const view=jest.spyOn(sync,"view").mockReturnValue({...sync.view(),status:"conflict",review,counts:{local:1,cloud:1}});
  const resolve=jest.spyOn(sync,"resolve").mockReturnValue(false);
  const choose=jest.spyOn(Alert,"alert").mockImplementation(()=>{});
  await fireEvent.press(screen.getByText("Sync now"));
  expect(screen.getByText("Choose transaction amount")).toBeVisible();
  await fireEvent.press(screen.getByText("Use cloud amount"));
  expect(resolve).not.toHaveBeenCalled();
  await act(async()=>{choose.mock.calls[0][2]?.[1].onPress?.();});
  expect(resolve).toHaveBeenCalledWith(review,"cloud");
  view.mockRestore();resolve.mockRestore();choose.mockRestore();
  await fireEvent.press(screen.getByText("Disable sync"));
  expect(device.sync()?.view().enabled).toBe(false);
  expect(vault).not.toHaveBeenCalled();
  await setScreenshots(true);
  expect(screen.queryByText(user.email)).toBeNull();
  expect(screen.queryByText("Open cloud backups")).toBeNull();
  await setScreenshots(false);
  expect(screen.queryByText("Open cloud backups")).toBeNull();
  await fireEvent.press(screen.getByRole("tab",{name:"Backups"}));
  await fireEvent.press(screen.getByText("Open cloud backups"));
  await fireEvent.press(await screen.findByText("Create recovery key"));
  await typePin();
  expect(await screen.findByText("I saved my key")).toBeVisible();
  expect(screen.queryByRole("switch")).toBeNull();
  await fireEvent.press(screen.getByText("I saved my key"));
  await typePin();
  expect(await screen.findByText("Enable auto backup")).toBeVisible();
  expect(device.archive()?.view()).toMatchObject({ready:true,auto:false});
  const cloud = device.archive()!;
  const list = jest.spyOn(cloud, "list").mockResolvedValue(
    Array.from({length:6}, (_, i) => ({
      name: "test-"+i, kind: "manual" as const, size: 1024, at: Date.UTC(2027,0,i+1),
    })),
  );
  const preview = jest.spyOn(cloud, "preview").mockResolvedValue({
    day:"2027-01-06", missing:1, attachments:2, count:3, cash:12000, usd:0, matches:false,
  });
  const restore = jest.spyOn(cloud, "restore");
  await fireEvent.press(screen.getByText("Refresh history"));
  expect(await screen.findAllByText(/^Manual(?: · Latest profile)?$/)).toHaveLength(5);
  await fireEvent.press(screen.getByText("Show more"));
  expect(screen.getAllByText(/^Manual(?: · Latest profile)?$/)).toHaveLength(6);
  await fireEvent.press(screen.getByText("Manual · Latest profile"));
  expect(preview).toHaveBeenCalledWith(expect.objectContaining({name:"test-5"}));
  expect(await screen.findByText("Records on this device")).toBeVisible();
  expect(screen.getByText("Records in backup")).toBeVisible();
  await fireEvent.press(await screen.findByText("Replace local profile"));
  expect(screen.getByText(/Local data will be replaced/)).toBeVisible();
  await fireEvent.press(screen.getByText("Cancel"));
  await fireEvent.press(screen.getByText("Restore missing attachments only"));
  expect(screen.queryByText(/Local data will be replaced/)).toBeNull();
  await fireEvent.press(screen.getByText("Cancel"));
  expect(restore).not.toHaveBeenCalled();
  list.mockRestore();
  preview.mockRestore();
  restore.mockRestore();
  await fireEvent.press(screen.getByText("Close backups"));
  expect(screen.getByRole("switch", { name:/Allow screenshots|Izinkan screenshot/, checked:false})).toBeVisible();
  await fireEvent.press(screen.getByText("Sign out of Google on this device"));
  expect(screen.queryByText(user.email)).toBeNull();
  expect(device.summary().activity.book).toEqual(before);
});

it("keeps cancelled Google sign-in and demo isolated", async () => {
  const login = jest.fn(async () => null);
  device.provider = { login, renew: async () => null, revoke: async () => {} };
  await renderRouter("./app");
  await switchToEnglish();
  expect(screen.queryByText("Use without an account")).toBeNull();
  await fireEvent.press(await screen.findByText("Continue with Google"));
  expect(device.active()).toBeFalsy();
  expect(login).toHaveBeenCalledTimes(1);
  login.mockClear();
  expect(screen.queryByText("Guided Setup")).toBeNull();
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
  expect(screen.getByText("Language & currency")).toBeVisible();
});

async function press(name: string) {
  await fireEvent.press(screen.getByLabelText(name));
}

async function openExpense() {
  await press("Add transaction");
  await fireEvent.press(screen.getByText("Expense"));
}

async function setScreenshots(value: boolean) {
  await fireEvent(screen.getByTestId("screen-capture"), "change", { nativeEvent: { value } });
}

it("updates the profile preview and locks from Security without changing the ledger", async () => {
  await unlocked();
  const before = device.summary().activity.book;
  await press("Profile");
  await fireEvent.press(screen.getByText("Language & currency"));
  expect(screen.getByText("Amount preview")).toBeVisible();
  await fireEvent.press(screen.getByText("USD"));
  expect(screen.getByText(formatMoney(12500, "USD", "en"))).toBeVisible();
  expect(device.summary().activity.book).toEqual(before);
  await press("Back");
  await fireEvent.press(screen.getByText("Security & PIN"));
  await fireEvent.press(screen.getByText("Hide balances"));
  expect(device.summary().settings.maskBalances).toBe(true);
  await fireEvent.press(screen.getByText("Lock balances"));
  expect(() => device.summary()).toThrow();
});

it("keeps amounts, portfolios and charts hidden across tabs until explicitly shown", async () => {
  await unlocked();
  await press("Hide balances");
  for (const tab of ["Wallet", "Activity", "Insights", "Home"]) {
    await press(tab);
    expect(screen.getByLabelText("Show balances")).toBeVisible();
    expect(screen.queryAllByText(/Rp[0-9]|Bank A|28%/)).toHaveLength(0);
    expect(screen.queryAllByLabelText(/Rp[0-9]|Bank A|28%/)).toHaveLength(0);
    expect(screen.queryByTestId("budget-chart")).toBeNull();
  }
  await press("Add transaction");
  await fireEvent.press(screen.getByText("Investment"));
  expect(screen.getByText("Amount hidden")).toBeVisible();
  expect(screen.queryByText("Gold")).toBeNull();
  await press("Close");
  await openExpense();
  expect(screen.queryByLabelText("Templates")).toBeNull();
  expect(screen.queryAllByText(/Rp[1-9]/)).toHaveLength(0);
  await press("Close");
  await press("Wallet");
  await press("Show balances");
  await fireEvent.press(screen.getByRole("tab", {name:"Assets"}));
  expect(screen.getByText("Bank A")).toBeVisible();
  await press("Hide balances");
  expect(screen.queryByText("Bank A")).toBeNull();
  await press("Home");
  await press("Show balances");
  expect(screen.getByTestId("budget-chart")).toBeVisible();
}, 20000);

it("keeps PIN protection and masks both home balances until revealed", async () => {
  await unlocked();
  await press("Profile");
  await press("Edit profile");
  await fireEvent.changeText(screen.getByLabelText("Display name"), "Demo Test");
  await fireEvent.press(screen.getByText("Save changes"));
  expect(screen.getByText("Demo Test")).toBeVisible();
  await fireEvent.press(screen.getByText("Security & PIN"));
  expect(screen.getByText("PIN session · 15 minutes")).toBeVisible();
  await press("Back");
  await fireEvent.press(screen.getByText("Hide balances"));
  expect(device.summary().settings.maskBalances).toBe(true);
  await press("Close");
  expect(screen.getByLabelText("Amount hidden")).toBeVisible();
  await fireEvent.press(screen.getByText("View net worth"));
  expect(screen.getByLabelText("Amount hidden")).toBeVisible();
  expect(screen.queryByText(formatMoney(26_000_000,"IDR","en"))).toBeNull();
  await press("Show balances");
  await press("Lock balances");
  expect(()=>device.summary()).toThrow();
  await press("Unlock balances");
  await typePin();
  expect(screen.getByLabelText("Show balances")).toBeVisible();
});

it("accepts native switch changes in both directions and keeps the choice when reopening Profile", async () => {
  await unlocked();
  await press("Profile");
  const body = screen.getByTestId("sheet-body");
  jest.mocked(allowScreenCaptureAsync).mockClear();
  await setScreenshots(true);
  expect(allowScreenCaptureAsync).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("switch", { name:/Allow screenshots|Izinkan screenshot/, checked: true })).toBeVisible();
  expect(screen.getByTestId("sheet-body")).toBe(body);
  await press("Close");
  await press("Profile");
  expect(screen.getByRole("switch", { name:/Allow screenshots|Izinkan screenshot/, checked: true })).toBeVisible();
  jest.mocked(preventScreenCaptureAsync).mockClear();
  await setScreenshots(false);
  expect(preventScreenCaptureAsync).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("switch", { name:/Allow screenshots|Izinkan screenshot/, checked: false })).toBeVisible();
  await press("Close");
  await press("Profile");
  expect(screen.getByRole("switch", { name:/Allow screenshots|Izinkan screenshot/, checked: false })).toBeVisible();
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
  expect(screen.getByRole("switch", { name:/Allow screenshots|Izinkan screenshot/, checked: true, busy: true })).toBeDisabled();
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
  expect(screen.getByRole("switch", { name:/Allow screenshots|Izinkan screenshot/, checked: false })).toBeVisible();
}, 15000);

it("keeps capture disabled on native failure and allows a retry in Indonesian", async () => {
  await unlocked();
  await press("Profile");
  await fireEvent.press(screen.getByText("Language & currency"));
  await fireEvent.press(screen.getByText("Bahasa Indonesia"));
  await press("Kembali");
  jest.mocked(allowScreenCaptureAsync).mockRejectedValueOnce(new Error("Unavailable"));
  await setScreenshots(true);
  expect(screen.getByText("Screenshot masih diblokir. Coba lagi.")).toBeVisible();
  expect(screen.getByRole("switch", { name:/Allow screenshots|Izinkan screenshot/, checked: false })).toBeVisible();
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
  expect(screen.getByRole("switch", { name:/Allow screenshots|Izinkan screenshot/, checked: true })).toBeVisible();
  await fireEvent.press(screen.getByText("Allow screenshots"));
  expect(screen.getByRole("switch", { name:/Allow screenshots|Izinkan screenshot/, checked: false })).toBeVisible();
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
  const balance = formatMoney(8_000_000, "IDR", "en");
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

it("restores an encrypted unfinished expense after switching apps and posts it only once", async () => {
  const listener = jest.spyOn(AppState, "addEventListener");
  await unlocked();
  const before = device.summary().cash;
  await openExpense();
  await press("7");
  await press("000");
  await fireEvent.changeText(screen.getByLabelText("Merchant"), "Synthetic draft");
  await fireEvent.press(screen.getByText("More details"));
  await fireEvent.changeText(screen.getByLabelText("Note"), "Draft only");
  const handlers = listener.mock.calls.filter(([name]) => name === "change");
  const change = (state:string)=>handlers.forEach(([,notify])=>notify(state as never));
  await act(() => change("background" as never));
  expect(screen.queryByDisplayValue("Draft only")).toBeNull();
  expect(device.takeResume.bind(device)).toThrow();
  const row = db.prepare("SELECT body FROM ui_resume").get();
  expect(row?.body).toMatch(/^[0-9a-f]+$/);
  await act(() => change("active" as never));
  expect(screen.getByDisplayValue("Draft only")).toBeVisible();
  expect(device.summary().cash).toBe(before);
  await fireEvent.press(screen.getByText("Review transaction"));
  await fireEvent.press(screen.getByText("Save expense"));
  expect(device.summary().cash).toBe(before - 7000);
  expect(device.takeResume()).toBeNull();
  await press("Close");
  await openExpense();
  expect(screen.queryByDisplayValue("Synthetic draft")).toBeNull();
});

it("blocks cold links, hides private screens while away and honors a manual lock on return", async () => {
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
  expect(screen.queryByLabelText("Unlock balances")).toBeNull();
  expect(device.summary().wallet).toBeDefined();
  expect(screen.getByText("Overview")).toBeVisible();
  await press("Profile");
  await fireEvent.press(screen.getByText("Language & currency"));
  const cycle = (state: string) => listener.mock.calls.filter(([name]) => name === "change")
    .forEach(([, notify]) => notify(state as never));
  await act(() => cycle("background"));
  expect(screen.queryByText("Bahasa Indonesia")).toBeNull();
  await act(() => cycle("active"));
  expect(screen.getByText("Bahasa Indonesia")).toBeVisible();
  await press("Back");
  await fireEvent.press(screen.getByText("Lock balances"));
  await act(()=>change("background"));
  await act(()=>change("active"));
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
  await fireEvent.press(screen.getByText("Review transaction"));
  await fireEvent.press(screen.getByText("Save expense"));
  expect(screen.getByText("Transaction saved")).toBeVisible();
  expect(screen.queryByText(formatMoney(8000, "IDR", "en"))).toBeNull();
  expect(screen.queryByDisplayValue("synthetic")).toBeNull();
  expect(() => device.summary()).toThrow();
  await press("Close");
  await press("Unlock balances");
  await typePin();
  await press("How this is calculated");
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

it("switches the single balance card and removes details, activity and progress on lock", async () => {
  await unlocked();
  expect(screen.getByTestId("budget-chart").props.accessibilityValue).toEqual({ text: "28%" });
  expect(screen.getAllByTestId("recent-row")).toHaveLength(3);
  expect(screen.getByText("Available to Spend")).toBeVisible();
  await fireEvent.press(screen.getByText("View net worth"));
  expect(screen.getByText(formatMoney(26_000_000, "IDR", "en"))).toBeVisible();
  await fireEvent.press(screen.getByText("View available balance"));
  await press("How this is calculated");
  expect(screen.getByText(formatMoney(3_000_000, "IDR", "en"))).toBeVisible();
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
  expect(screen.queryByText("Cash Balance")).toBeNull();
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
  expect(await screen.findByText("32% Used")).toBeVisible();
  await press("How this is calculated");
  expect(screen.getByText(formatMoney(27_960_000, "IDR", "en"))).toBeVisible();
  await press("Close");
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

it("excludes the current month from averages when planning ahead", async () => {
  await unlocked();
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  await tap("Monthly budget");
  await press("Next month");
  await tap("Set budget");
  expect(screen.queryByText("Use average")).toBeNull();
});
it("carries prior unused limits only after opting in and confirming", async () => {
  device.enroll("demo", device.challenge(pin), pin);
  device.preferences({language:"en"});
  device.wallet({action:"budget",category:"transport",month:"2026-12",currency:"IDR",limit:50000});
  await renderRouter("./app");
  await switchToEnglishFromHome();
  await press("Unlock balances");
  await typePin();
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  await tap("Monthly budget");
  await tap("Copy last month's limits");
  const option=screen.getByRole("switch",{name:"Include unused amounts"});
  expect(option.props.accessibilityState.checked).toBe(false);
  await fireEvent.press(option);
  await tap("Save copied limits");
  expect(device.summary().activity.book.budgets).toContainEqual({
    month:"2027-01",category:"transport",currency:"IDR",limit:100000,
  });
});
it("previews next month without carrying an unfinished month or changing cash", async () => {
  await unlocked();
  const cash = device.summary().cash;
  await fireEvent.press(screen.getByText("Monthly budget"));
  await press("Next month");
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  await tap("Copy last month's limits");
  expect(screen.queryByText("Include unused amounts")).toBeNull();
  expect(device.summary().activity.book.budgets.some(b=>b.month==="2027-02")).toBe(false);
  await tap("Save copied limits");
  expect(device.summary().activity.book.budgets).toContainEqual({
    month:"2027-02",category:"food",currency:"IDR",limit:1000000,
  });
  expect(device.summary().cash).toBe(cash);
});
it("keeps all seven columns and the sixth week selectable in a narrow budget calendar", async () => {
  jest.mocked(useWindowDimensions).mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 2 });
  await unlocked();
  await fireEvent.press(screen.getByText("Monthly budget"));
  await fireEvent.press(screen.getByRole("tab", { name: "Calendar" }));
  for (let i = 0; i < 4; i++) await press("Next month");
  for (let i = 0; i < 6; i++) {
    expect(screen.getByTestId("calendar-week-" + i).children).toHaveLength(7);
  }
  await fireEvent.press(screen.getByTestId("day-2027-05-30"));
  expect(screen.getByTestId("day-2027-05-30").props.accessibilityState.selected).toBe(true);
  await fireEvent.press(screen.getByTestId("day-2027-05-31"));
  expect(screen.getByTestId("day-2027-05-31").props.accessibilityState.selected).toBe(true);
}, 15000);

it("edits coffee from its receipt, recalculates the calendar and restores a confirmed deletion", async () => {
  device.enroll("guided", device.challenge(pin), pin, { name: "Cash", amount: 10_000_000 });
  device.preferences({ language: "en" });
  await renderRouter("./app");
  await switchToEnglishFromHome();
  await press("Unlock balances");
  await typePin();
  await openExpense();
  await press("2");
  await press("8");
  await press("000");
  await fireEvent.changeText(screen.getByLabelText("Merchant"), "Kopi Tuku");
  await fireEvent.press(screen.getByText("Review transaction"));
  await fireEvent.press(screen.getByText("Save expense"));
  await press("Close");
  expect(screen.getByText(formatMoney(9_972_000, "IDR", "en"))).toBeVisible();
  await press("Activity");
  await fireEvent.press(screen.getByText("Kopi Tuku"));
  await fireEvent.press(screen.getByText("Edit transaction"));
  await press("Clear");
  await press("3");
  await press("0");
  await press("000");
  await fireEvent.press(screen.getByText("Save changes"));
  await press("Close");
  await press("Calendar");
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
  expect(screen.getByText(formatMoney(9_970_000, "IDR", "en"))).toBeVisible();
}, 30000);

it("validates a split and settles an advance from the original receipt", async () => {
  await unlocked();
  const before = device.summary();
  await openExpense();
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
  await fireEvent.press(screen.getByText("Review transaction"));
  expect(screen.getByText("Check the category amounts and the advance.")).toBeVisible();
  expect(device.summary().cash).toBe(before.cash);
  await fireEvent.changeText(screen.getByLabelText("Paid for others"), "20000");
  await fireEvent.press(screen.getByText("Review transaction"));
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

it("reviews a transfer with a numeric keypad and applies only its fee to cash flow", async () => {
  await unlocked();
  await fireEvent.press(screen.getByText("Transfer"));
  for (const op of ["×", "÷", "+", "−", "Calculate"]) expect(screen.queryByLabelText(op)).toBeNull();
  await press("1");
  await press("0");
  await press("000");
  await fireEvent.changeText(screen.getByLabelText("Transfer fee"), "2500");
  await fireEvent.press(screen.getByText("Review transaction"));
  expect(screen.getByText(formatMoney(12_500, "IDR", "en"))).toBeVisible();
  expect(device.summary().cash).toBe(28_000_000);
  await fireEvent.press(screen.getByText("Save transfer"));
  await press("Close");
  expect(device.summary().cash).toBe(27_997_500);
  await press("Activity");
  await press("Search transactions");
  await fireEvent.press(screen.getByLabelText("Filter"));
  await fireEvent.press(screen.getByRole("button", { name: "Transfer" }));
  expect(screen.getAllByTestId("activity-row")).toHaveLength(1);
  await fireEvent.changeText(screen.getByLabelText("Search transactions"), "Bank B");
  expect(screen.getAllByTestId("activity-row")).toHaveLength(1);
  await fireEvent.press(screen.getByTestId("activity-row"));
  expect(screen.getByText(formatMoney(10_000, "IDR", "en"))).toBeVisible();
  expect(screen.getByText(formatMoney(2500, "IDR", "en"))).toBeVisible();
}, 20000);

it("toggles a favorite with a long press without posting the draft", async () => {
  await unlocked();
  const before = device.summary().cash;
  await openExpense();
  await fireEvent(screen.getByText("Transport"), "longPress");
  expect(device.summary().activity.favorites).toContain("transport");
  await fireEvent(screen.getByText("★ Transport"), "longPress");
  expect(device.summary().activity.favorites).not.toContain("transport");
  expect(device.summary().cash).toBe(before);
});

it("offers merchant suggestions without applying them and warns before repeating a payment", async () => {
  device.enroll("demo", device.challenge(pin), pin);
  device.preferences({ language: "en" });
  for (const [account, merchant] of [["bank-b", "Demo Kiosk"], ["bank-a", "Other Kiosk"]]) {
    device.save({kind:"expense",account,id:randomUUID(),amount:15000,currency:"IDR",category:"food",merchant});
  }
  const before = device.summary().cash;
  await renderRouter("./app");
  await switchToEnglishFromHome();
  await press("Unlock balances");
  await typePin();
  await openExpense();
  await press("1");
  await press("5");
  await press("000");
  await fireEvent.changeText(screen.getByLabelText("Merchant"), "demo kiosk");
  await fireEvent.press(screen.getByText("Suggested category"));
  await fireEvent.press(screen.getByText("Suggested account"));
  await fireEvent.press(screen.getByText("Review transaction"));
  expect(screen.getByText(/A similar transaction/)).toBeVisible();
  expect(device.summary().cash).toBe(before);
  await fireEvent.press(screen.getByText("Save as another transaction"));
  expect(device.summary().cash).toBe(before-15000);
}, 20000);

it("keeps templates and merchant suggestions behind the PIN and duplicates only as a draft", async () => {
  await unlocked();
  await openExpense();
  await press("5");
  await press("000");
  await fireEvent.changeText(screen.getByLabelText("Merchant"), "Private café");
  await fireEvent.press(screen.getByText("Review transaction"));
  await fireEvent.press(screen.getByText("Save expense"));
  await press("Close");
  await fireEvent.press(screen.getByText("Private café"));
  await press("More details");
  await fireEvent.press(screen.getByText("Save as template"));
  expect(device.summary().activity.templates).toHaveLength(1);
  await fireEvent.press(screen.getByText("Duplicate as draft"));
  expect(screen.getByDisplayValue("Private café")).toBeVisible();
  await fireEvent.press(screen.getByText("Review transaction"));
  expect(screen.getByText(/A similar transaction/)).toBeVisible();
  await press("Close");
  expect(device.summary().cash).toBe(27_995_000);
  await openExpense();
  expect(screen.getByLabelText("Templates")).toBeVisible();
  expect(screen.getByText("Private café")).toBeVisible();
  await press("Close");
  await press("Lock balances");
  await openExpense();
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
  await fireEvent.press(screen.getByText("Language & currency"));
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
  expect(screen.getByText("Available to Spend")).toBeVisible();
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

it("separates principal from interest and fees in the payment preview", async () => {
  await unlocked();
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  await press("Add transaction");
  await tap("Card payment");
  await fireEvent.changeText(screen.getByLabelText("Principal"), "400000");
  await fireEvent.changeText(screen.getByLabelText("Interest"), "15000");
  await fireEvent.changeText(screen.getByLabelText("Fees"), "2000");
  await tap("Review impact");
  expect(screen.getByText("Rp417.000")).toBeVisible();
  expect(screen.getByText("Outstanding debt · Rp1.600.000")).toBeVisible();
  await tap("Show all balances and totals");
  expect(device.summary()).toMatchObject({cash:28000000,debt:2000000});
  await tap("Confirm payment");
  expect(device.summary()).toMatchObject({cash:27583000,debt:1600000});
});

it("restores the selected forecast month without changing debt", async () => {
  const events = jest.spyOn(AppState, "addEventListener");
  await unlocked();
  await press("Wallet");
  await fireEvent.press(screen.getByRole("tab", {name:"Liabilities"}));
  await fireEvent.press(screen.getByText("12-month forecast"));
  await press("March 2027 Rp0");
  expect(screen.getByText("No principal due this month.")).toBeVisible();
  const change = (state:string) => events.mock.calls.filter(([event])=>event==="change")
    .forEach(([,notify])=>notify(state as never));
  await act(()=>change("background"));
  await act(()=>change("active"));
  expect(screen.getByRole("button",{name:"March 2027 Rp0",selected:true})).toBeVisible();
  expect(device.summary().debt).toBe(2000000);
});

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
  ]) {
    await fireEvent.changeText(screen.getByLabelText(label), val);
  }
  await press("First expense date");
  await press("Next month");
  await fireEvent.press(screen.getByTestId("day-2027-02-01"));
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
  expect(screen.getByText("Remaining budget")).toBeVisible();
  await fireEvent.press(screen.getByRole("tab",{name:"Calendar"}));
  await fireEvent.press(screen.getByText("Blessed Friday"));
  expect(device.summary().activity.reminders.jumatBerkah?.enabled).toBe(true);
  await fireEvent.press(screen.getByRole("tab",{name:"Budget"}));
  await fireEvent.press(screen.getByText("Set budget"));
  await fireEvent.press(screen.getByText("Dining out"));
  await fireEvent.changeText(screen.getByLabelText("Monthly limit · IDR"), "50000");
  await fireEvent.press(screen.getByText("Save limit"));
  await openExpense();
  await fireEvent.press(screen.getByText("Food"));
  await press("2");
  await press("000");
  await fireEvent.press(screen.getByText("More details"));
  await fireEvent.press(screen.getByText("Dining out"));
  await fireEvent.press(screen.getByText(/Daily needs · Global/));
  await fireEvent.press(screen.getByText("Review transaction"));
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

it("restores wallet drafts across app switches without saving any balance changes", async () => {
  const events = jest.spyOn(AppState, "addEventListener");
  await unlocked();
  const before = device.summary().wallet;
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  const cycle = async (field: string) => {
    await fireEvent.changeText(screen.getByLabelText("Name"), "Trip draft");
    await fireEvent.changeText(screen.getByLabelText(field), "250000");
    const change = (s: string) => events.mock.calls.filter(([event])=>event==="change")
      .forEach(([,notify])=>notify(s as never));
    await act(()=>change("background"));
    expect(screen.queryByDisplayValue("Trip draft")).toBeNull();
    await act(()=>change("active"));
    expect(screen.getByDisplayValue("Trip draft")).toBeVisible();
    expect(screen.getByDisplayValue("250.000")).toBeVisible();
    await press("Close");
  };
  await press("Wallet");
  await fireEvent.press(screen.getByRole("tab",{name:"Assets"}));
  await tap("Add account");
  await cycle("Opening balance · IDR");
  await fireEvent.press(screen.getByRole("tab",{name:"Overview"}));
  await tap("Goals & allocations");
  await tap("New goal");
  await cycle("Savings target · IDR");
  await tap("Goals & allocations");
  await tap("Allocate funds");
  await cycle("Amount · IDR");
  expect(device.summary().wallet).toEqual(before);
}, 20000);

it("keeps an unfunded savings target separate from cash and offers it for allocation", async () => {
  await unlocked();
  const before = device.summary().wallet;
  await press("Wallet");
  await fireEvent.press(screen.getByText("Goals & allocations"));
  await fireEvent.press(screen.getByText("New goal"));
  await fireEvent.changeText(screen.getByLabelText("Name"), "Holiday trip");
  await fireEvent.changeText(screen.getByLabelText("Savings target · IDR"), "3000000");
  await fireEvent.press(screen.getByText("Save changes"));
  expect(screen.getByText("Holiday trip")).toBeVisible();
  expect(device.summary().wallet).toEqual(before);
  await press("Close");
  await fireEvent.press(screen.getByText("Goals & allocations"));
  await fireEvent.press(screen.getByText("Allocate funds"));
  await fireEvent.press(screen.getByText("Holiday trip"));
  await fireEvent.changeText(screen.getByLabelText("Amount · IDR"), "750000");
  await fireEvent.press(screen.getByText("Save changes"));
  await fireEvent.press(screen.getByText("Goals & allocations"));
  expect(screen.getByText("25%")).toBeVisible();
  expect(screen.getByText(/Still needed.*2\.250\.000/)).toBeVisible();
  expect(device.summary().wallet.balances).toEqual(before.balances);
  const funded = device.summary().wallet;
  await fireEvent.press(screen.getAllByText("Set target").at(-1)!);
  await fireEvent.press(screen.getByText("Remove target only"));
  await fireEvent.press(screen.getByText("Cancel"));
  expect(device.summary().settings.savingTargets).toHaveLength(1);
  await fireEvent.press(screen.getByText("Remove target only"));
  await fireEvent.press(screen.getByText("Remove target only"));
  expect(device.summary().settings.savingTargets).toHaveLength(0);
  expect(device.summary().wallet).toEqual(funded);
});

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
  await fireEvent.press(screen.getByText("Review transaction"));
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
  expect(screen.getByLabelText("Calendar")).toBeVisible();
  await fireEvent.press(screen.getByText("Out"));
  expect(screen.getByRole("button",{name:"Out",selected:true})).toBeVisible();
  await fireEvent.press(screen.getByText("All"));
  await press("Wallet");
  expect(screen.getByText("Overview")).toBeVisible();
  await press("Insights");
  expect(screen.getByText("Cash flow trend")).toBeVisible();
  await testRouter.back("/wallet");
  await testRouter.back("/activity");
  await testRouter.back("/");
});

it("preserves each transaction draft until the quick entry sheet is closed", async () => {
  await unlocked();
  await openExpense();
  await press("2");
  await press("000");
  await fireEvent.changeText(screen.getByLabelText("Note"), "Draft A");
  await press("Choose transaction type");
  await fireEvent.press(screen.getByText("Income"));
  expect(screen.queryByDisplayValue("Draft A")).toBeNull();
  await press("Choose transaction type");
  await fireEvent.press(screen.getByText("Expense"));
  expect(screen.getByDisplayValue("Draft A")).toBeVisible();
  expect(screen.getByText(formatMoney(2000, "IDR", "en"))).toBeVisible();
  await press("Close");
  await openExpense();
  expect(screen.queryByDisplayValue("Draft A")).toBeNull();
});

it("opens the chooser on tap and long press without preselecting a transaction", async () => {
  await unlocked();
  const choices = ["Expense", "Income", "Transfer", "Investment", "Card payment", "Allocation"];
  await press("Add transaction");
  for (const label of choices) expect(screen.getByText(label)).toBeVisible();
  expect(screen.queryByLabelText("Delete last digit")).toBeNull();
  await fireEvent.press(screen.getByText("Expense"));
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
  for (const label of choices) {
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
  expect(screen.getAllByLabelText("Amount hidden")).toHaveLength(4);
  await press("Profile");
  await fireEvent.press(screen.getByText("USD"));
  await fireEvent.press(screen.getByText("Bahasa Indonesia"));
  await press("Tutup");
  expect(screen.getByText("Saldo tersedia")).toBeVisible();
  expect(screen.getByRole("tab", { name: "Beranda", selected: true })).toBeVisible();
  await press("Tambah transaksi");
  expect(screen.getByText("Pemasukan")).toBeVisible();
  expect(screen.queryByText("Transfer")).toBeNull();
  expect(screen.queryByText("Investasi")).toBeNull();
  await fireEvent.press(screen.getByText("Pengeluaran"));
  await press("1");
  expect(screen.getByText(formatMoney(1, "USD", "id"))).toBeVisible();
  await press("Tutup");
  await press("Buka saldo");
  expect(screen.getByText("Masukkan PIN")).toBeVisible();
});

it("shows only the selected navigation label while keeping all four tab names accessible", async () => {
  jest.mocked(useWindowDimensions).mockReturnValue({ width: 360, height: 800, scale: 3, fontScale: 1.1 });
  await unlocked();
  const home = screen.getByRole("tab", { name: "Home", selected: true });
  expect(within(home).getByText("Home")).toBeVisible();
  const wallet = screen.getByRole("tab", { name: "Wallet", selected: false });
  expect(within(wallet).queryByText("Wallet")).toBeNull();
  await fireEvent.press(wallet);
  await waitFor(() => {
    const selected = screen.getByRole("tab", { name: "Wallet", selected: true });
    expect(within(selected).getByText("Wallet")).toBeVisible();
  });
  for (const name of ["Insights", "Activity", "Home"]) {
    await fireEvent.press(screen.getByRole("tab", { name }));
    const current = screen.getByRole("tab", { name, selected: true });
    expect(current).toBeVisible();
    expect(within(current).getByText(name)).toBeVisible();
    expect(current.parent).toHaveStyle({ width: 124 });
    if (name === "Insights") {
      expect(screen.getByTestId("cash-summary")).toHaveStyle({ flexDirection: "row" });
    }
  }
});

it("responds to reduced motion, the keyboard and app backgrounding", async () => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
  const keyboard = jest.spyOn(Keyboard, "addListener");
  const appState = jest.spyOn(AppState, "addEventListener");
  await start();
  await openExpense();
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
  const listener = jest.spyOn(AppState,"addEventListener");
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
  await press("Tanggal beli (opsional)");
  await fireEvent.press(screen.getByTestId("day-2027-01-01"));
  expect(screen.getByLabelText("Tanggal beli (opsional)").props.accessibilityValue.text).toContain("2027");
  await press("Tanggal beli (opsional)");
  await tap("Clear date");
  expect(screen.getByLabelText("Tanggal beli (opsional)").props.accessibilityValue.text).toBe("Choose date");
  await tap("2");
  await fill("Jumlah keping", "2");
  await fill("Harga beli per gram (Rp)", "2050000");
  await tap("Total pembelian");
  expect(screen.getByDisplayValue("8.200.000")).toBeVisible();
  const handlers=listener.mock.calls.filter(([name])=>name==="change");
  await act(()=>handlers.forEach(([,notify])=>notify("background" as never)));
  await act(()=>handlers.forEach(([,notify])=>notify("active" as never)));
  expect(screen.getByDisplayValue("8.200.000")).toBeVisible();
  expect(device.summary().wallet.netWorth).toBe(before.netWorth);
  await fill("Nomor sertifikat (opsional)", "SYNTHETIC");
  await tap("Simpan emas");
  expect(screen.getByDisplayValue("SYNTHETIC")).toBeVisible();
  expect(device.summary().wallet.gold.missing).toBe(1);
  await tap("Atur harga ›");
  await fill("Buyback per gram (Rp)", "2500000");
  await tap("Simpan harga");
  expect(device.summary().wallet.netWorth).toBe(before.netWorth + 10000000);
  await press("Back");
  await tap("Buyback");
  expect(screen.getByText("Harga per gram")).toBeVisible();
  await tap("Riwayat");
  expect(screen.getByText("Riwayat kepemilikan awal dan pembelian")).toBeVisible();
  await tap("Koleksi");
  await tap("Hapus");
  expect(screen.getByText("Hapus kepemilikan?")).toBeVisible();
  await tap("Batal");
  expect(device.summary().wallet.gold.weightMg).toBe(4000);
  await tap("Nilai buyback");
  await tap("Jual emas");
  await fill("Harga jual aktual per gram (Rp)", "2440000");
  await press("Tanggal penjualan");
  await press("Next month");
  await fireEvent.press(screen.getByTestId("day-2027-02-01"));
  expect(screen.queryByText("+Rp780.000")).toBeNull();
  await press("Tanggal penjualan");
  await tap("Today");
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

it("keeps IDX and gold behind the investment shortcut and Wallet assets", async () => {
  await unlocked();
  const before = device.summary().wallet;
  const hidden = () =>
    expect(
      screen.queryByText(/^(Investment|Investments|Market prices|Physical gold|Stocks)$/),
    ).toBeNull();
  hidden();
  await fireEvent(screen.getByLabelText("Add transaction"), "longPress");
  await fireEvent.press(screen.getByText("Investment"));
  expect(screen.getByText("Stocks")).toBeVisible();
  expect(screen.getByText("Gold")).toBeVisible();
  await press("Back");
  expect(screen.getByText("Transfer")).toBeVisible();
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
])("opens %s from the plus menu and keeps the selected tab on close", async (asset, add) => {
  await unlocked();
  await press("Activity");
  await press("Add transaction");
  await fireEvent.press(screen.getByText("Investment"));
  await fireEvent.press(screen.getByText(asset));
  expect(screen.getByLabelText(add)).toBeVisible();
  await press("Close");
  expect(screen.getByRole("tab", { name: "Activity", selected: true })).toBeVisible();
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
  await press("Back");
  await tap("Stockbit");
  expect(screen.getByText(/Stockbit 6 lot/)).toBeVisible();
  expect(screen.queryByText(/Ajaib 4 lot/)).toBeNull();
  await tap("Semua");
  await tap("BBCA");
  await tap("Jual");
  await fill("Jumlah lot", "2");
  await fill("Harga jual (Rp)", "9750");
  expect(screen.getByText("+Rp185.125")).toBeVisible();
  await tap("Catat penjualan");
  await tap("Dividen");
  await fill("Dividen bersih (Rp)", "85000");
  await tap("Simpan dividen");
  await press("Back");
  await fireEvent.press(screen.getByRole("tab", { name: "Dividen" }));
  expect(screen.getByText("BBCA · Dividen")).toBeVisible();
  await tap("Portofolio");
  await tap("BBCA");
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
    await fireEvent.press(screen.getByText("Language & currency"));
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

it("keeps Indonesian insight amounts and source records private on currency change and lock", async () => {
  jest.mocked(useWindowDimensions).mockReturnValue({ width: 320, height: 640, scale: 2, fontScale: 2 });
  device.enroll("demo", device.challenge(pin), pin);
  device.preferences({ language: "id" });
  await renderRouter("./app");
  await fireEvent.press(await screen.findByLabelText("Buka saldo"));
  await typePin();
  await press("Analisis");
  expect(screen.getByText("Kesehatan keuangan")).toBeVisible();
  await fireEvent.press(screen.getByText("Lihat semua insight"));
  await fireEvent.press(screen.getByTestId("signal-weekday"));
  expect(screen.getByTestId("signal-detail")).toBeVisible();
  await press("Mata uang, IDR");
  expect(screen.queryByTestId("signal-detail")).toBeNull();
  expect(screen.getByText("Data belum cukup")).toBeVisible();
  expect(screen.queryByText("Yang diperlukan untuk skor")).toBeNull();
  await fireEvent.press(screen.getByText("Data belum cukup"));
  expect(screen.getByText("Yang diperlukan untuk skor")).toBeVisible();
  await press("Mata uang, USD");
  await fireEvent.press(screen.getByTestId("signal-unbudgeted"));
  await press("Kunci saldo");
  expect(screen.queryByTestId("financial-score")).toBeNull();
  expect(screen.queryByTestId("signal-detail")).toBeNull();
}, 20000);

it("shows five monthly insights, explains the score and opens related records securely", async () => {
  await unlocked();
  await press("Insights");
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  expect(screen.getByTestId("financial-score")).toHaveTextContent("71 / 100");
  await tap("Score breakdown");
  expect(screen.getByText("Budget adherence")).toBeVisible();
  expect(screen.getByText("16 / 20")).toBeVisible();
  expect(screen.getAllByTestId(/^signal-/)).toHaveLength(5);
  await tap("View all insights");
  expect(screen.getAllByTestId(/^signal-/).length).toBeGreaterThan(5);
  await tap("Show fewer insights");
  await fireEvent.press(screen.getByTestId("signal-unbudgeted"));
  expect(screen.getByTestId("signal-detail")).toBeVisible();
  await tap("Open budgets");
  expect(screen.getByText("Remaining budget")).toBeVisible();
  await press("Close");
  await tap("Jan 29, 2027");
  expect(screen.getByTestId("sheet-body")).toBeVisible();
  await press("Close");
  await press("Hide balances");
  expect(screen.queryByTestId("financial-score")).toBeNull();
  expect(screen.queryByTestId("signal-detail")).toBeNull();
  await press("Show balances");
  expect(screen.queryByTestId("signal-detail")).toBeNull();
  await fireEvent.press(screen.getByTestId("insights-period"));
  await press("Previous month");
  expect(screen.getByText("Not enough data")).toBeVisible();
  expect(screen.queryByTestId("financial-score")).toBeNull();
}, 20000);

it("keeps a selected fourth category visible in the compact spending legend", async () => {
  await unlocked();
  device.save({ kind: "expense", account: "bank-a", id: randomUUID(), amount: 10000, currency: "IDR", category: "other" });
  await press("Refresh local data");
  await screen.findByText(/10\.000/);
  await press("Insights");
  await fireEvent.press(screen.getByText("See all (4)"));
  await fireEvent.press(screen.getByRole("button", { name: /Other.*%/ }));
  await fireEvent.press(screen.getByText("Fewer details"));
  expect(screen.getByRole("button", { name: /Other.*%/, selected: true })).toBeVisible();
  expect(screen.getByText(/Other · See all/)).toBeVisible();
}, 15000);

it("keeps Insights views aligned and hides charts, saved reports and drill-downs on lock", async () => {
  await unlocked();
  await press("Insights");
  await press("Hide balances");
  expect(screen.queryAllByText(/Rp/)).toHaveLength(0);
  await press("Show balances");
  await fireEvent.press(screen.getByText("3 months"));
  expect(screen.getByText("Cash flow trend")).toBeVisible();
  await press("Expense");
  expect(screen.getByText("Spending trend")).toBeVisible();
  expect(screen.getByLabelText("Jan 2027").props.accessibilityValue.text).toBe("Expense Rp350.000");
  await press("Jan 2027");
  await fireEvent.press(screen.getByTestId("inspect-month"));
  expect(screen.getByRole("radio", {name:"This month", checked:true})).toBeVisible();
  expect(screen.queryByLabelText("Actual Spending")).toBeNull();
  await fireEvent.press(screen.getByText("Cash flow and transactions"));
  expect(screen.queryByText("Investment purchases")).toBeNull();
  await press("How it works");
  for (const [label, text] of [
    ["Actual Spending", "Rp350.000"],
    ["Monthly Expense", "Rp350.000"],
    ["Cash Flow", "Rp0"],
  ]) {
    expect(screen.getByLabelText(label).props.accessibilityValue).toEqual({ text });
  }
  await fireEvent.press(screen.getByRole("button",{name:/Transport.*%/}));
  expect(screen.getByText(/Transport · See all/)).toBeVisible();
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
  await fireEvent.press(screen.getByText("Assets and liabilities"));
  expect(screen.getByText("Net worth trend")).toBeVisible();
  await fireEvent.press(screen.getByText("Show 12-month forecast"));
  expect(screen.getByText("2027-02")).toBeVisible();
  await fireEvent.press(screen.getByText("Monthly recap"));
  await fireEvent.press(screen.getByText("Save snapshot"));
  expect(screen.getByText("Snapshot is up to date.")).toBeVisible();
  await fireEvent.press(screen.getByText("Noto Wrapped 2027"));
  expect(screen.getByText(/Partial history/)).toBeVisible();
  await fireEvent.press(screen.getByTestId("insights-period"));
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

it("defaults to recording reminders for a real local profile and persists opt-out", async () => {
  const sync = jest.fn(async () => "alertsReady" as const);
  device.alerts = { sync, listen: () => () => {} };
  device.enroll("fresh", device.challenge(pin), pin);
  device.preferences({ language: "en" });
  await renderRouter("./app");
  await switchToEnglishFromHome();
  await press("Unlock balances");
  await typePin();
  expect(sync).toHaveBeenLastCalledWith(null, "en", false, null,
    expect.arrayContaining([expect.objectContaining({ kind: "recording" })]));
  await press("Profile");
  await fireEvent.press(screen.getByText("Reminders"));
  await fireEvent.press(screen.getByText("Notifications"));
  await fireEvent.press(screen.getByText("No new income or expense"));
  expect(device.summary().activity.reminders.inactivity).toEqual({recording:false,syncing:true});
  expect(sync).toHaveBeenLastCalledWith(null, "en", false, null);
});

it("restores a schedule draft after switching apps but requires fresh automatic approval", async () => {
  const listener = jest.spyOn(AppState, "addEventListener");
  await unlocked();
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  await press("Profile");
  await tap("Reminders");
  await tap("New schedule");
  await fireEvent.changeText(screen.getByLabelText("Schedule name"), "Internet");
  await fireEvent.changeText(screen.getByLabelText("Amount · IDR"), "150000");
  await tap("Automatic");
  await tap("Save schedule");
  expect(screen.getByText("Confirm automatic recording")).toBeVisible();
  const change = (state: string) => listener.mock.calls.filter(([event]) => event === "change")
    .forEach(([, notify]) => notify(state as never));
  await act(() => change("background"));
  expect(screen.queryByDisplayValue("Internet")).toBeNull();
  await act(() => change("active"));
  expect(screen.getByDisplayValue("Internet")).toBeVisible();
  expect(screen.getByDisplayValue("150.000")).toBeVisible();
  expect(screen.queryByText("Confirm automatic recording")).toBeNull();
  expect(screen.getByText("Save schedule")).toBeVisible();
  expect(device.summary().activity.reminders.schedules).toHaveLength(0);
});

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
  await press("Close");
  await act(() => tap());
  expect(screen.getByText("Music test")).toBeVisible();
  expect(device.summary().cash).toBe(28000000);
  await press("Close");
  await press("Profile");
  await fireEvent.press(screen.getByText("Lock balances"));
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

it("searches attachment targets and does not save a preview without PIN", async () => {
  await unlocked();
  device.save({kind:"expense",account:"bank-a",id:randomUUID(),amount:15000,currency:"IDR",category:"coffee",merchant:"Sample kiosk"});
  await press("Lock balances");
  await press("Unlock balances");
  await typePin();
  device.fileReceiver()({kind:"attachment", bytes:Uint8Array.from([137,80,78,71,13,10,26,10])});
  await press("Profile");
  await fireEvent.press(screen.getByText("Backup, import & export"));
  const search = screen.getByLabelText("Search transactions");
  await fireEvent.changeText(search, "no such kiosk");
  expect(screen.getByText("No transactions match.")).toBeVisible();
  await fireEvent.changeText(search, "KIOSK");
  await fireEvent.press(screen.getByText("Sample kiosk"));
  expect(screen.getByText("Sample kiosk")).toBeVisible();
  await press("Back");
  expect(device.summary().attachments).toHaveLength(0);
  expect(device.selected()).toBeNull();
});

it("requires distinct CSV mappings, previews duplicates and leaves the journal unchanged before PIN", async () => {
  await unlocked();
  const before = device.summary().activity.book;
  const row = "2027-01-31,expense,IDR,18201,bank-a,coffee,Test receipt";
  const csv = ["date,kind,currency,total,account,category,merchant",row,row].join("\n");
  device.fileReceiver()({kind:"csv",bytes:Uint8Array.from(csv, c=>c.charCodeAt(0))});
  const tap = async (label:string)=>fireEvent.press(screen.getByText(label));
  await press("Profile");
  await tap("Backup, import & export");
  await tap("Match columns");
  await tap("Amount");
  await tap("1 · date");
  await tap("Preview rows");
  expect(screen.getByText(/Choose a different column/)).toBeVisible();
  await tap("Amount");
  await tap("4 · total");
  await tap("Preview rows");
  expect(screen.getByText("Duplicates skipped")).toBeVisible();
  expect(screen.getAllByText("1")).toHaveLength(2);
  await tap("Import valid rows");
  expect(screen.getByText("Enter your PIN")).toBeVisible();
  expect(device.summary().activity.book).toEqual(before);
  await press("Back");
  await tap("Change column mapping");
  expect(screen.getByText("total")).toBeVisible();
});

it.each(["Export Excel","Export PDF"])("requires a PIN before generating %s", async (format) => {
  await unlocked();
  const report = jest.spyOn(device,"report");
  const tap = async (label:string)=>fireEvent.press(screen.getByText(label));
  await press("Profile");
  await tap("Backup, import & export");
  await tap(format);
  expect(screen.getByText(/January 2027 · IDR/)).toBeVisible();
  await tap("Share readable report");
  expect(screen.getByText("Enter your PIN")).toBeVisible();
  expect(report).not.toHaveBeenCalled();
});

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
  await press("Edit profile");
  await fireEvent.changeText(screen.getByLabelText("Display name"), "Example profile");
  await fireEvent.press(screen.getByText("Save changes"));
  expect(device.summary().settings.name).toBe("Example profile");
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

it("announces loading and clears the busy state when the result is empty", async () => {
  const view = await render(<StatusRow busy text="Memuat" />);
  expect(screen.getByRole("progressbar", { name: "Memuat", busy: true })).toBeVisible();
  await view.rerender(<StatusRow icon="calendar" text="Belum ada transaksi." />);
  expect(screen.queryByRole("progressbar")).toBeNull();
  expect(screen.getByLabelText("Belum ada transaksi.")).toBeVisible();
});

it("blocks a rejected scan amount until corrected", async () => {
  await unlocked();
  await openExpense();
  await press("Scan receipt");
  await fireEvent.press(screen.getByText("Try a sample receipt"));
  const amount = screen.getByLabelText("Amount · IDR");
  await fireEvent.changeText(amount, "1234567890123456");
  expect(screen.getByText("Invalid amount")).toBeVisible();
  expect(screen.getByRole("button", { name: "Confirm expense" })).toBeDisabled();
  await fireEvent.changeText(amount, "55000");
  expect(screen.getByRole("button", { name: "Confirm expense" })).toBeEnabled();
});

it("reviews and edits a scanned expense, saves it once, and hides the draft when locked", async () => {
  await unlocked();
  const before = device.summary().wallet;
  const sample = async () => {
    await openExpense();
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
  await openExpense();
  expect(screen.queryByDisplayValue("Kopi Senja")).toBeNull();
  expect(screen.queryByLabelText("Scan receipt")).toBeNull();
  expect(screen.getByText("Review transaction")).toBeVisible();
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
  expect(await screen.findByText("Tinjau transaksi")).toBeVisible();
  expect(() => device.summary()).toThrow();
  await fireEvent.changeText(screen.getByLabelText("Catatan"), "Old draft");
  const change = appState.mock.calls.find(([name]) => name === "change")![1];
  await act(() => change("background" as never));
  next = "income";
  await act(() => wake());
  await act(() => change("active" as never));
  expect(screen.getByText("Pemasukan")).toBeVisible();
  expect(screen.queryByDisplayValue("Old draft")).toBeNull();
  await press("Tutup");
  await press("Profil");
  await fireEvent.press(screen.getByText("Keluar"));
  next = "expense";
  await act(() => wake());
  expect(next).toBeNull();
  expect(screen.queryByText("Tinjau transaksi")).toBeNull();
  expect(screen.getByText("Selamat datang di Noto")).toBeVisible();
}, 30000);

it("requires an explicit paying account on a QRIS scan before posting", async () => {
  device.tools = {
    takeQuick: () => null,
    listen: () => () => {},
    scan: async () => ({
      status: "ok",
      text: "Pembayaran QRIS Berhasil\n2027-01-29 08:15\nNama Merchant: Kios Demo\nTotal Pembayaran Rp25.000",
    }),
  };
  await unlocked();
  const before = device.summary().cash;
  await openExpense();
  await press("Scan receipt");
  await fireEvent.press(screen.getByText("Take a photo"));
  expect(await screen.findByDisplayValue("Kios Demo")).toBeVisible();
  expect(screen.getByDisplayValue("08:15")).toBeVisible();
  expect(screen.getByRole("button", {name:"Confirm expense"})).toBeDisabled();
  expect(device.summary().cash).toBe(before);
  await fireEvent.press(screen.getByText("Bank B"));
  await fireEvent.press(screen.getByText("Confirm expense"));
  expect(device.summary().cash).toBe(before - 25000);
  expect(device.summary().activity.book.events).toContainEqual(expect.objectContaining({
    account: "bank-b", merchant: "Kios Demo", time: "08:15", amount: 25000,
  }));
}, 20000);

it("offers manual entry after camera denial without asking again for a recent PIN", async () => {
  const events=jest.spyOn(AppState,"addEventListener");
  let finish!:()=>void;
  device.tools = {
    takeQuick: () => null,
    listen: () => () => {},
    scan: () => new Promise(resolve=>{finish=()=>resolve({status:"denied"});}),
  };
  await unlocked();
  await openExpense();
  await press("Scan receipt");
  await fireEvent.press(screen.getByText("Take a photo"));
  const change=(state:string)=>events.mock.calls.filter(([name])=>name==="change").forEach(([,fn])=>fn(state as never));
  await act(()=>change("background"));
  expect(()=>device.summary()).toThrow("Locked");
  await act(()=>change("active"));
  await act(()=>finish());
  expect(screen.queryByText("Enter your PIN")).toBeNull();
  await fireEvent.press(await screen.findByText("Enter manually"));
  expect(screen.getByText("Review transaction")).toBeVisible();
}, 30000);
it("adds a category from an expense, renames it and budgets against its stable id",async()=>{
 await unlocked();
 const tap=async(label:string)=>fireEvent.press(screen.getByText(label));
 await openExpense();
 await press("5");await press("000");
 await tap("Add category");
 await fireEvent.changeText(screen.getByLabelText("Category label"),"Internet");
 await tap("Save category");
 await tap("Review transaction");
 await tap("Save expense");
 await press("Close");
 const key=Object.keys(device.summary().settings.custom!)[0];
 expect(device.summary().wallet.budgetSpent.get(key)).toBe(5000);
 await press("Profile");await tap("Categories & templates");
 await tap("Internet");
 await fireEvent.changeText(screen.getByLabelText("Category label"),"WiFi");
 await tap("Save category");
 await press("Close");await tap("Monthly budget");await tap("Set budget");
 await tap("WiFi");
 await fireEvent.changeText(screen.getByLabelText("Monthly limit · IDR"),"10000");
 await tap("Save limit");
 expect(device.summary().wallet.remainingBudget.get(key)).toBe(5000);
},20000);
it("creates a colored category from Profile and keeps its icon when editing", async () => {
  await unlocked();
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  await press("Profile");
  await tap("Categories & templates");
  await tap("Add category");
  await fireEvent.changeText(screen.getByLabelText("Category label"), "Books");
  await press("Icon Coffee");
  await press("Color 2");
  await tap("Save category");
  await tap("Books");
  expect(screen.getByLabelText("Icon Coffee").props.accessibilityState.selected).toBe(true);
  expect(screen.getByLabelText("Color 2").props.accessibilityState.selected).toBe(true);
  await tap("Cancel");
  expect(Object.values(device.summary().settings.custom!)).toHaveLength(1);
});

it("confirms template removal separately from the original transaction", async () => {
  device.enroll("demo", device.challenge(pin), pin);
  device.preferences({ language: "en" });
  const before = device.summary().activity;
  const id = before.rows.find(row => row.event.kind === "expense")!.id;
  device.shortcut("template", id, true);
  await renderRouter("./app");
  await switchToEnglishFromHome();
  await press("Unlock balances");
  await typePin();
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  await press("Profile");
  await tap("Categories & templates");
  await tap("Templates");
  await tap("Remove template");
  await tap("Cancel");
  expect(device.summary().activity.templates).toHaveLength(1);
  await tap("Remove template");
  await tap("Remove template");
  expect(device.summary().activity.templates).toHaveLength(0);
  expect(device.summary().activity.book).toEqual(before.book);
});

it("adds a subcategory under Food and restores it from the archive", async () => {
  await unlocked();
  const tap = async (label: string) => fireEvent.press(screen.getByText(label));
  await tap("Monthly budget");
  await tap("Set budget");
  await tap("Add category");
  await fireEvent.press(screen.getAllByText("Food").at(-1)!);
  await fireEvent.changeText(screen.getByLabelText("Category label"), "Lunch");
  await tap("Save category");
  const key = Object.keys(device.summary().settings.custom!)[0];
  expect(key).toMatch(/^cat:expense:food:/);
  await fireEvent.changeText(screen.getByLabelText("Monthly limit · IDR"), "75000");
  await tap("Save limit");
  expect(device.summary().budget?.limit).toBe(1000000);
  await press("Profile");
  await tap("Categories & templates");
  await tap("Lunch");
  await tap("Archive category");
  await tap("Archived");
  await tap("Lunch");
  await tap("Restore category");
  expect(Object.values(device.summary().settings.custom!)[0].archived).toBe(false);
},20000);
