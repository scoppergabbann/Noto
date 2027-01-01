/// <reference types="node" />
import { copyRows, spendingHistory, suggestedLimit, dailyBudget, budgetPercent } from "../src/data/smartBudget";
import { DatabaseSync } from "node:sqlite";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Entry, summarize, monthlyInsights } from "../../shared/finance";
import { demoBook, demoOwner } from "../src/data/demo";
import { Ledger, prepareDemo } from "../src/data/ledger";
import { migrations, type Database } from "../src/data/schema";
import { LocalAccess } from "../src/data/access";
import { initialMapping } from "../src/data/exchange";
import { workbook, table, printable } from "../src/data/workbook";
import { strToU8, strFromU8, unzipSync } from "fflate";
import { activityMonth } from "../src/data/activity";
import { randomBytes, randomUUID } from "node:crypto";

let dir: string;
let file: DatabaseSync;
let db: Database;
let ledger: Ledger;
function open() {
  file = new DatabaseSync(join(dir, "test.db"));
  db = {
    isInTransactionSync: () => file.isTransaction,
    execSync: (sql) => file.exec(sql),
    runSync: (sql, ...params) => file.prepare(sql).run(...params),
    getAllSync: <T>(sql: string, ...params: (string | number | null)[]) =>
      file.prepare(sql).all(...params) as T[],
  };
}
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "noto-test-"));
  open();
  ledger = new Ledger(db, "alice");
});
afterEach(() => {
  file.close();
  rmSync(dir, { recursive: true, force: true });
});
it("previews monthly limits and carries positive amounts once without posting cash", () => {
  const day = "2028-01-01";
  const currency = "IDR" as const;
  const month = "2028-01";
  ledger.createAccount({id:"cash", name:"Cash", currency});
  for (const category of ["food","coffee","transport"]) {
    ledger.setBudget({category,currency,month:"2027-12",limit:100000});
  }
  ledger.setBudget({category:"transport",currency,month,limit:10});
  ledger.setBudget({category:"other",currency:"USD",month:"2027-12",limit:1200});
  ledger.post({kind:"income",account:"cash",date:"2027-10-01",currency,amount:500000,id:"salary"});
  ledger.post({kind:"expense",account:"cash",date:"2027-12-31",currency,amount:150000,id:"buy",
    splits:[{category:"food",amount:30000},{category:"coffee",amount:120000}]});
  const before=ledger.read();
  const prior=summarize(before,day,currency);
  const partial={...before,events:before.events.map(e=>e.id==="salary"?{...e,date:"2027-10-02"}:e)};
  expect(spendingHistory(partial,currency,month,day)).toHaveLength(2);
  const history=spendingHistory(before,currency,month,day);
  expect(history).toHaveLength(3);
  expect(suggestedLimit(history,"food")).toBe(10000);
  expect(spendingHistory(before,"USD",month,day)).toEqual([]);
  expect(copyRows(before,month,currency,day,false).map(r=>r.carry)).toEqual([0,0]);
  expect(()=>copyRows(before,month,currency,"2027-12-31",true)).toThrow();
  const rows=copyRows(before,month,currency,day,true);
  expect(rows).toHaveLength(2);
  expect(rows.find(r=>r.category==="food")?.carry).toBe(70000);
  expect(rows.find(r=>r.category==="coffee")?.carry).toBe(0);
  const plan={action:"copyBudgets" as const,currency,month,rollover:true,rows};
  expect(()=>ledger.wallet({...plan,rows:[rows[0],{...rows[1],carry:99}]},day)).toThrow();
  expect(ledger.read()).toEqual(before);
  ledger.wallet(plan,day);
  expect(()=>ledger.wallet(plan,day)).toThrow();
  const after=ledger.read();
  expect(after.events).toEqual(before.events);
  const summary=summarize(after,day,currency);
  expect(summary.remainingBudget).toEqual(new Map([["coffee",100000],["food",170000],["transport",10]]));
  for(const key of ["cash","netWorth","debt","cashFlow","reserveRequired","actualSpending","monthlyExpense"] as const)
    expect(summary[key]).toEqual(prior[key]);
});
it("counts today, floors minor units and avoids rounding into a threshold",()=>{
  expect(dailyBudget(1000,99,"2028-02-28")).toBe(450);
  expect(dailyBudget(1000,99,"2027-02-28")).toBe(901);
  expect(dailyBudget(1000,1100,"2027-01-01")).toBe(0);
  expect([7999,8000,9999,10000].map(n=>budgetPercent(n,10000))).toEqual([79,80,99,100]);
});
it("persists one card obligation across retries, releases only linked reserves and rolls back invalid payments", () => {
  const clock = device();
  clock.setDay("2027-01-01");
  const app = clock.load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("guided", app.challenge(pin), pin, { name: "Bank", amount: 20000000 });
  clock.setDay("2027-02-28");
  const bank = app.accounts("IDR")[0].id;
  const e = {
    kind: "purchase",
    id: "new-card",
    merchant: "Phone",
    amount: 12000000,
    date: "2027-01-28",
    currency: "IDR",
    category: "other",
    plan: { first: "2027-02-01", count: 12 },
    credit: { type: "card", last4: "0199", closing: 10, due: 25, limit: 12000000, manual: true },
  } as const;
  app.credit(e);
  app.credit(e);
  expect(app.summary().wallet.debt).toBe(12000000);
  app.wallet({
    action: "allocate",
    currency: "IDR",
    date: "2027-02-01",
    id: "a",
    amount: 300000,
    toFund: { goal: e.id, bucket: "reserve", account: bank },
  });
  app.wallet({
    action: "allocate",
    currency: "IDR",
    date: "2027-02-01",
    id: "b",
    amount: 700000,
    toFund: { goal: e.id, bucket: "reserve", account: null },
  });
  const p = {
    kind: "payment",
    id: "partial",
    date: "2027-02-05",
    currency: "IDR",
    account: bank,
    amount: 400000,
    releaseReserve: true,
    reference: e.id,
  } as const;
  app.credit(p);
  app.credit(p);
  expect(app.summary().wallet).toMatchObject({ cash: 19600000, debt: 11600000, reserve: 600000 });
  expect(() => app.credit({ ...p, amount: 700000 })).toThrow();
  expect(() => app.credit({ ...p, id: "over", amount: 12000000 })).toThrow();
  const rest = { ...p, id: "rest", amount: 600000, date: "2027-02-08" };
  app.credit(rest);
  expect(app.summary().wallet).toMatchObject({
    cash: 19000000,
    debt: 11000000,
    reserve: 0,
    netWorth: 8000000,
  });
  expect(app.summary().activity.rows).toHaveLength(3);
  clock.setDay("2027-03-01");
  const snapshot = (month: string) => JSON.parse(app.saveMonth(month, "IDR"));
  expect(snapshot("2027-01")).toMatchObject({
    actualSpending: 12000000,
    monthlyExpense: 0,
    cashOut: 0,
  });
  expect(snapshot("2027-02")).toMatchObject({
    actualSpending: 0,
    monthlyExpense: 1000000,
    cashOut: 1000000,
    netWorth: 8000000,
  });
  const march = snapshot("2027-03");
  expect(march).toMatchObject({
    actualSpending: 0,
    monthlyExpense: 1000000,
    cashOut: 0,
    asOf: "2027-03-01",
  });
  expect(march.lines).toEqual([
    expect.objectContaining({ id: e.id, date: "2027-03-01", metric: "monthlyExpense" }),
  ]);
  expect(app.summary().activity.rows.find((row) => row.id === march.lines[0].id)?.event.date).toBe(
    "2027-01-28",
  );
  app.lock();
  expect(() => app.credit({ ...p, id: "x" })).toThrow();
  expect(app.unlock(pin)).toBe(true);
  expect(app.summary().debt).toBe(11000000);
});

it("reverses a settlement once, keeps the statement intact and prevents orphan payments", () => {
  ledger.createAccount(account);
  const date = "2027-01-12";
  ledger.post({
    kind: "opening",
    id: "initial",
    account: "bank",
    currency: "IDR",
    amount: 1000000,
    date,
  });
  const purchase = {
    kind: "purchase",
    id: "bag",
    category: "other",
    amount: 500000,
    currency: "IDR",
    date,
    merchant: "Bag",
    credit: { type: "card", last4: "1234", limit: 1000000, closing: 10, due: 28 },
  } as const;
  ledger.credit(purchase, date);
  const pay = {
    kind: "payment",
    id: "pay",
    date,
    reference: "bag",
    account: "bank",
    currency: "IDR",
    amount: 500000,
    releaseReserve: true,
  } as const;
  ledger.credit(pay, date);
  expect(() => ledger.reverse("bag", 1)).toThrow();
  expect(summarize(ledger.read(), date, "IDR")).toMatchObject({
    debt: 0,
    reserve: 0,
    cash: 500000,
    available: 500000,
  });
  ledger.reverse("pay", 1);
  ledger.reverse("pay", 1);
  ledger.credit(pay, date);
  expect(summarize(ledger.read(), date, "IDR")).toMatchObject({
    debt: 500000,
    reserve: 500000,
    cash: 1000000,
    available: 500000,
  });
});

const account = { id: "bank", name: "Bank", currency: "IDR" } as const;
function device() {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
  let now = Date.parse("2027-03-01T00:00:00Z");
  const load = () =>
    new LocalAccess(
      db,
      storage,
      () => new Uint8Array(randomBytes(32)),
      randomUUID,
      () => now,
    );
  return {
    load,
    values,
    setDay: (day: string) => {
      now = Date.parse(day + "T00:00:00Z");
    },
    advance: () => {
      now += 61_000;
    },
    elapse: (ms:number) => { now+=ms; },
  };
}

it("requires a new PIN grant to recover a local draft after restart and purges it on logout", () => {
  const {load} = device();
  const app = load(), pin="163829";
  app.enroll("fresh",app.challenge(pin),pin);
  const before=app.summary().activity.book;
  app.saveResume("synthetic-only");
  app.suspend();
  const restarted=load();
  expect(()=>restarted.takeResume()).toThrow("Locked");
  expect(restarted.unlock(pin)).toBe(true);
  expect(restarted.takeResume()).toBe("synthetic-only");
  expect(restarted.takeResume()).toBeNull();
  expect(restarted.summary().activity.book).toEqual(before);
  restarted.saveResume("discard-on-logout");
  restarted.logout();
  restarted.select("fresh");
  expect(restarted.unlock(pin)).toBe(true);
  expect(restarted.takeResume()).toBeNull();
});

it("resumes only the same in-memory profile for 15 minutes from PIN, without sliding the deadline",()=>{
  const {load,elapse}=device();
  const app=load(),pin="163829";
  app.enroll("fresh",app.challenge(pin),pin);
  app.suspend();
  expect(()=>app.summary()).toThrow("Locked");
  expect(load().resumeSession()).toBe(false);
  elapse(14*60_000);
  expect(app.resumeSession()).toBe(true);
  app.suspend();app.suspend();
  elapse(59_999);
  expect(app.resumeSession()).toBe(true);
  app.suspend();elapse(1);
  expect(app.resumeSession()).toBe(false);
  expect(()=>app.summary()).toThrow("Locked");
  expect(app.unlock(pin)).toBe(true);
  elapse(1000);app.suspend();elapse(-500);
  expect(app.resumeSession()).toBe(false);
  expect(app.unlock(pin)).toBe(true);
  app.lock();app.suspend();
  expect(app.resumeSession()).toBe(false);
  expect(app.unlock(pin)).toBe(true);
  app.suspend();app.logout();app.select("fresh");
  expect(app.resumeSession()).toBe(false);
});

it("keeps RDN cash, non-cash assets, dated reconciliation and archives separate", () => {
  const { load } = device();
  let app = load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("fresh", app.challenge(pin), pin);
  const rdn = {
    action: "open",
    id: randomUUID(),
    name: "Broker",
    type: "rdn",
    currency: "IDR",
    amount: 100000,
    date: "2027-03-01",
  } as const;
  app.wallet(rdn);
  app.wallet(rdn);
  app.wallet({ ...rdn, id: randomUUID(), type: "asset", name: "Bike", amount: 750000 });
  const account = rdn.id;
  const fix = {
    action: "adjust",
    id: randomUUID(),
    account,
    date: rdn.date,
    currency: "IDR",
    amount: 50000,
    reason: "Count",
    expected: 100000,
  } as const;
  expect(() => app.wallet({ ...fix, reason: " " })).toThrow();
  app.wallet(fix);
  app.wallet(fix);
  expect(() => app.wallet({ ...fix, id: randomUUID() })).toThrow();
  expect(app.summary()).toMatchObject({ cash: 150000, netWorth: 900000, cashIn: 0 });
  app.wallet({ action: "archive", account, archived: true });
  expect(app.accounts("IDR")).toEqual([{ id: "cash", name: "Cash" }]);
  const input = {
    id: randomUUID(),
    kind: "income",
    account,
    category: "gift",
    amount: 1000,
    currency: "IDR",
  } as const;
  expect(() => app.save(input)).toThrow();
  file.close();
  open();
  app = load();
  expect(() => app.wallet(rdn)).toThrow();
  expect(app.unlock(pin)).toBe(true);
  const { activity, cash } = app.summary();
  expect(cash).toBe(150000);
  expect(activity.book.events.filter((e) => "account" in e && e.account === account)).toHaveLength(
    2,
  );
  expect(activityMonth(activity, "2027-03", "IDR").totals).toMatchObject({
    income: 0,
    monthlyExpense: 0,
    cashFlow: 0,
  });
});

it("reopens an offline PIN session after edits, Undo, a funded transfer, allocation and subcategory budgeting", () => {
  const { load } = device();
  let app = load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("demo", app.challenge(pin), pin);
  const base = { currency: "IDR", date: "2027-01-31" } as const;
  const fromFund = { bucket: "spendable", account: null, goal: "daily" } as const;
  const input = {
    ...base,
    id: randomUUID(),
    kind: "expense",
    amount: 28000,
    category: "cafe",
    account: "cash",
    fromFund,
  } as const;
  const id = "input." + input.id;
  app.save(input);
  app.save({ ...input, amount: 30000 }, { id, version: 1 });
  app.remove({ id, version: 2 });
  app.undo({ id, version: 3 });
  const bank = { bucket: "protected", account: "bank-a", goal: "emergency" } as const;
  const transfer = {
    ...base,
    id: randomUUID(),
    kind: "transfer",
    category: "other",
    amount: 1000000,
    account: "bank-a",
    destination: "bank-b",
    fromFund: bank,
  } as const;
  app.save(transfer);
  app.save(transfer);
  const allocate = {
    ...base,
    action: "allocate",
    amount: 1000000,
    id: randomUUID(),
    toFund: { ...bank, account: null },
  } as const;
  app.wallet(allocate);
  app.wallet(allocate);
  expect(() => app.wallet({ ...allocate, id: randomUUID(), amount: 3000000 })).toThrow();
  const changeSource = {
    ...allocate,
    id: randomUUID(),
    fromFund: bank,
    toFund: { ...bank, account: "bank-b" },
  };
  app.wallet(changeSource);
  app.wallet({
    ...allocate,
    id: randomUUID(),
    fromFund: bank,
    toFund: { ...bank, goal: "travel" },
  });
  const budget = {
    action: "budget",
    month: "2027-01",
    currency: "IDR",
    category: "coffee",
    limit: 100000,
  } as const;
  app.wallet(budget);
  app.wallet({ ...budget, category: "cafe", limit: 20000 });
  app.lock();
  expect(() => app.wallet(budget)).toThrow();
  expect(() => app.wallet(allocate)).toThrow();
  expect(() => app.save(input)).toThrow();
  file.close();
  open();
  app = load();
  expect(() => app.summary()).toThrow();
  expect(app.unlock(pin)).toBe(true);
  const home = app.summary();
  const jan = activityMonth(home.activity, "2027-01", "IDR");
  expect(jan.totals).toEqual(home.wallet);
  expect(home).toMatchObject({
    cash: 27970000,
    netWorth: 25970000,
    free: 2000000,
    available: 6970000,
    budget: { used: 335000, limit: 1100000 },
  });
  expect(home.wallet).toMatchObject({
    monthlyExpense: 380000,
    actualSpending: 380000,
    cashFlow: -30000,
    reserve: 2000000,
    debt: 2000000,
  });
  expect(home.wallet.balances.get("bank-a")).toBe(14000000);
  expect(home.wallet.balances.get("bank-b")).toBe(11000000);
  expect(
    home.wallet.allocations.filter((x) => x.fund.goal === "emergency").map((x) => x.amount),
  ).toEqual([1000000, 8000000, 1000000]);
  expect(home.wallet.goals.get("travel")).toBe(4000000);
  expect(home.wallet.goals.get("daily")).toBe(4970000);
  expect(jan.days.get(base.date)).toHaveLength(2);
  expect(home.wallet.remainingBudget.get("coffee")).toBe(45000);
  expect(home.wallet.remainingBudget.get("cafe")).toBe(-10000);
  expect(summarize(home.activity.book, "2027-02-01", "IDR").remainingBudget.size).toBe(0);
  app.wallet({ ...budget, limit: 0 });
  expect(app.summary().budget).toMatchObject({ used: 310000, limit: 1020000 });
});

it("shows a reserve shortfall and corrects an underfunded source without moving cash", () => {
  const app = device().load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("demo", app.challenge(pin), pin);
  const base = { currency: "IDR", date: "2027-01-31" } as const;
  app.wallet({
    ...base,
    action: "adjust",
    id: randomUUID(),
    amount: -5000000,
    expected: 15000000,
    account: "bank-a",
    reason: "Recount",
  });
  expect(app.summary().wallet.shortages.get("bank-a")).toBe(1000000);
  const fromFund = { bucket: "protected", account: "bank-a", goal: "emergency" } as const;
  app.wallet({
    ...base,
    action: "allocate",
    id: randomUUID(),
    amount: 2000000,
    fromFund: { goal: "card", account: "bank-b", bucket: "reserve" },
  });
  expect(app.summary().wallet).toMatchObject({
    reserveShortfall: 2000000,
    reserve: 0,
    debt: 2000000,
  });
  app.wallet({
    ...base,
    action: "allocate",
    id: randomUUID(),
    amount: 1000000,
    fromFund,
    toFund: { ...fromFund, account: "bank-b" },
  });
  expect(app.summary().wallet.shortages.size).toBe(0);
  expect(app.summary().cash).toBe(23000000);
});

it("migrates a locked v3 demo before quick input without losing shortcuts or changing prior balances", () => {
  const { load } = device();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  const first = load();
  first.enroll("demo", first.challenge(pin), pin);
  first.shortcut("favorite", "food", true);
  const before = first.summary().wallet;
  first.lock();
  db.execSync(
    "DROP TABLE attachments; DROP TABLE profile_options; DROP TABLE occurrences; DROP TABLE reminder_state; DROP TABLE monthly_snapshots; DROP TABLE market_price; DROP TABLE market_feed; ALTER TABLE accounts DROP COLUMN archived; ALTER TABLE accounts DROP COLUMN type; PRAGMA user_version=3",
  );
  file.close();
  open();
  const app = load();
  expect(app.accounts("IDR")).toHaveLength(4);
  expect(() => app.summary()).toThrow();
  expect(app.unlock(pin)).toBe(true);
  expect(app.summary().activity.favorites).toEqual(["food"]);
  expect(app.summary().wallet).toEqual(before);
  expect(app.summary().activity.book.accounts.map((a) => a.type)).toEqual([
    "bank",
    "bank",
    "ewallet",
    "cashAccount",
    "cashAccount",
  ]);
});

it("reopens each coffee revision with consistent Home, List and Calendar data", () => {
  const { load } = device();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  let app = load();
  app.enroll("guided", app.challenge(pin), pin, { name: "Cash", amount: 10_000_000 });
  const input = {
    id: randomUUID(),
    kind: "expense",
    currency: "IDR",
    amount: 28_000,
    account: "cash",
    category: "coffee",
    merchant: "Test café",
  } as const;
  const id = "input." + input.id;
  function reopen(cash: number, amount?: number) {
    file.close();
    open();
    app = load();
    expect(() => app.summary()).toThrow();
    expect(app.unlock(pin)).toBe(true);
    const { activity, recent, cash: actual } = app.summary();
    expect(actual).toBe(cash);
    const month = activityMonth(activity, "2027-03", "IDR");
    expect(month.rows.map((r) => r.event.amount)).toEqual(amount ? [amount] : []);
    expect(month.days.get("2027-03-01") ?? []).toEqual(month.rows);
    expect(recent.map((r) => r.event.amount)).toEqual(amount ? [amount] : []);
  }
  app.save(input);
  app.save(input);
  reopen(9_972_000, 28_000);
  app.save({ ...input, amount: 30_000 }, { id, version: 1 });
  reopen(9_970_000, 30_000);
  expect(() => app.remove({ id, version: 1 })).toThrow();
  app.remove({ id, version: 2 });
  reopen(10_000_000);
  app.undo({ id, version: 3 });
  reopen(9_970_000, 30_000);
  expect(
    app
      .summary()
      .activity.history.get(id)
      ?.map((r) => r.state),
  ).toEqual(["posted", "posted", "reversed", "posted"]);
});

it("separates a linked refund, a reimbursable advance and transfer fee", () => {
  const app = device().load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("demo", app.challenge(pin), pin);
  const expense = {
    id: randomUUID(),
    kind: "expense",
    account: "bank-a",
    currency: "IDR",
    amount: 120_000,
    category: "food",
    advance: 20_000,
    splits: [
      { category: "food", amount: 60_000 },
      { category: "coffee", amount: 40_000 },
    ],
  } as const;
  const before = app.summary();
  app.save({ ...expense, splits: [...expense.splits] });
  expect(app.summary()).toMatchObject({
    cash: before.cash - 120_000,
    netWorth: before.netWorth - 100_000,
    receivable: 20_000,
  });
  const refund = {
    id: randomUUID(),
    kind: "refund",
    account: "bank-a",
    currency: "IDR",
    amount: 20_000,
    category: "food",
    reference: "input." + expense.id,
  } as const;
  app.save(refund);
  app.save(refund);
  const repayment = { ...refund, id: randomUUID(), kind: "reimbursement" } as const;
  app.save(repayment);
  expect(() => app.save({ ...repayment, id: randomUUID() })).toThrow();
  expect(() => app.save({ ...refund, id: randomUUID(), amount: 40_001 })).toThrow();
  expect(app.summary()).toMatchObject({
    cash: before.cash - 80_000,
    netWorth: before.netWorth - 80_000,
    receivable: 0,
  });
  const transfer = {
    ...refund,
    kind: "transfer",
    id: randomUUID(),
    destination: "bank-b",
    amount: 1_000_000,
    fee: 2500,
  } as const;
  app.lock();
  expect(() => app.save(transfer)).toThrow();
  expect(() => app.save(refund)).toThrow();
  app.unlock(pin);
  app.save(transfer);
  app.save(transfer);
  expect(app.summary().cash).toBe(before.cash - 82_500);
});

it("rebuilds the dashboard from local entries without mixing currencies or projected holdings", () => {
  const app = device().load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("demo", app.challenge(pin), pin);
  expect(app.summary()).toMatchObject({
    cash: 28_000_000,
    netWorth: 26_000_000,
    available: 8_000_000,
    free: 3_000_000,
    investmentAllocation: 5_000_000,
    bill: { date: "2027-02-05", amount: 2_000_000 },
    budget: { limit: 1_000_000, used: 280_000 },
  });
  const expense = {
    kind: "expense",
    amount: 20_000,
    category: "food",
    currency: "IDR",
    account: "bank-a",
    id: randomUUID(),
  } as const;
  app.save(expense);
  app.save(expense);
  app.save({ ...expense, currency: "USD", account: "usd", id: randomUUID(), amount: 100 });
  const after = app.summary();
  expect(after).toMatchObject({
    cash: 27_980_000,
    netWorth: 25_980_000,
    available: 7_980_000,
    free: 2_980_000,
    budget: { used: 300_000 },
    debt: 2_000_000,
    reserve: 2_000_000,
  });
  expect(after.recent).toHaveLength(3);
  expect(after.recent[0].event).toMatchObject({ amount: 100, currency: "USD" });
  expect(after.recent[1]).toMatchObject({
    event: { amount: 20_000, currency: "IDR" },
    account: "Bank A",
  });
  app.lock();
  expect(() => app.summary()).toThrow();
});

it("enrolls only matching PINs and keeps cooldown across restarts", () => {
  const { load, values, advance } = device();
  const auth = load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  const wrong = String((Number(pin) + 1) % 1_000_000).padStart(6, "0");
  const proof = auth.challenge(pin);
  expect(() => auth.enroll("demo", proof, wrong)).toThrow();
  expect(load().active()).toBeNull();
  auth.enroll("demo", proof, pin);
  expect([...values.values()].some((value) => value.includes('"' + pin + '"'))).toBe(false);
  expect(load().active()).toBe("demo");
  expect(() => load().summary()).toThrow();
  for (let i = 0; i < 5; i++) expect(load().unlock(wrong)).toBe(false);
  expect(load().unlock(pin)).toBe(false);
  advance();
  const again = load();
  expect(again.unlock(pin)).toBe(true);
  expect(again.summary().cash).toBe(28_000_000);
  again.lock();
  expect(() => again.summary()).toThrow();
});

it("limits locked writes to new input and separates fresh, guided and demo data", () => {
  const { load } = device();
  const app = load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("guided", app.challenge(pin), pin, { name: "Savings", amount: 500_000 });
  expect(app.summary()).toMatchObject({ cash: 500_000, cashIn: 0 });
  app.lock();
  expect(app.accounts("IDR")).toEqual([{ id: "cash", name: "Savings" }]);
  const input = {
    kind: "expense",
    id: randomUUID(),
    account: "cash",
    amount: 20_000,
    currency: "IDR",
    category: "food",
  } as const;
  app.save(input);
  app.save(input);
  expect(() => app.save({ ...input, kind: "transfer" as never })).toThrow();
  expect(() => app.summary()).toThrow();
  app.logout();
  expect(() => app.save(input)).toThrow();
  app.enroll("fresh", app.challenge(pin), pin);
  expect(app.summary().cash).toBe(0);
  expect(() => app.resetDemo(pin)).toThrow();
  app.logout();
  app.enroll("demo", app.challenge(pin), pin);
  // Simulate an existing Phase 05 database before the first unlock after upgrading.
  app.lock();
  db.execSync(
    "DROP TABLE attachments; DROP TABLE profile_options; DROP TABLE occurrences; DROP TABLE reminder_state; DROP TABLE monthly_snapshots; DROP TABLE market_price; DROP TABLE market_feed; DROP TABLE shortcuts; ALTER TABLE accounts DROP COLUMN archived; ALTER TABLE accounts DROP COLUMN type; PRAGMA user_version=2",
  );
  app.resetDemo(pin);
  expect(db.getAllSync("PRAGMA user_version")).toEqual([{ user_version: migrations.length }]);
  expect(app.active()).toBeNull();
  expect(app.select("guided")).toBe(true);
  expect(() => app.summary()).toThrow();
  expect(app.unlock(pin)).toBe(true);
  expect(app.summary().cash).toBe(480_000);
  expect(app.select("demo")).toBe(false);
});
const base = { currency: "IDR", date: "2027-01-01", account: "bank" } as const;
const opening: Entry = { ...base, id: "start", kind: "opening", amount: 10_000_000 };
function expense(amount: number): Entry {
  return { ...base, id: "food", kind: "expense", amount, splits: [{ category: "food", amount }] };
}
function snapshot(day = "2027-01-31") {
  return summarize(ledger.read(), day, "IDR");
}
function start() {
  ledger.createAccount(account);
  ledger.post(opening);
}

it("retries the same command once, edits, reverses and restores across a real reopen", () => {
  start();
  expect(snapshot()).toMatchObject({ cash: 10_000_000, cashIn: 0 });
  expect(ledger.post(expense(28_000))).toBe(1);
  expect(ledger.post(expense(28_000))).toBe(1);
  expect(ledger.post(expense(30_000), 1)).toBe(2);
  expect(ledger.post(expense(28_000))).toBe(1);
  expect(() => ledger.post(expense(29_000), 1)).toThrow();
  expect(snapshot().cash).toBe(9_970_000);
  expect(ledger.reverse("food", 2)).toBe(3);
  expect(ledger.reverse("food", 2)).toBe(3);
  expect(snapshot().cash).toBe(10_000_000);
  ledger.post(expense(30_000), 3);
  file.close();
  open();
  ledger = new Ledger(db, "alice");
  expect(ledger.version("food")).toBe(4);
  expect(snapshot().cash).toBe(9_970_000);
  expect(ledger.read().events).toHaveLength(2);
});

it("rolls back a write failure after the journal and first funding leg, then retries", () => {
  ledger = prepareDemo(db);
  const event: Entry = {
    kind: "allocation",
    id: "switch",
    date: "2027-01-03",
    currency: "IDR",
    amount: 1_000_000,
    fromFund: { goal: "emergency", bucket: "protected", account: "bank-a" },
    toFund: { goal: "travel", bucket: "protected", account: "bank-a" },
  };
  db.execSync(`CREATE TRIGGER fail_leg BEFORE INSERT ON allocations WHEN NEW.side='toFund'
 BEGIN SELECT RAISE(ABORT,'simulated failure'); END;`);
  expect(() => ledger.post(event)).toThrow(/simulated failure/);
  expect(ledger.version(event.id)).toBe(0);
  expect(snapshot().goals.get("emergency")).toBe(10_000_000);
  db.execSync("DROP TRIGGER fail_leg");
  ledger.post(event);
  ledger.post(event);
  expect(snapshot().goals.get("emergency")).toBe(9_000_000);
  expect(snapshot().goals.get("travel")).toBe(4_000_000);
  expect(snapshot().cash).toBe(28_000_000);
});

it("keeps the demo on reopen and scopes reset to the synthetic owner", () => {
  start();
  const demo = prepareDemo(db);
  demo.post({ ...base, id: "income", kind: "income", amount: 500, account: "cash" });
  file.close();
  open();
  ledger = prepareDemo(db);
  expect(snapshot().cash).toBe(28_000_500);
  ledger = prepareDemo(db, true);
  expect(ledger.read()).toEqual(demoBook);
  expect(snapshot()).toMatchObject({
    cash: 28_000_000,
    available: 8_000_000,
    free: 3_000_000,
    protected: 18_000_000,
    reserve: 2_000_000,
  });
  ledger = new Ledger(db, "alice");
  expect(snapshot().cash).toBe(10_000_000);
  expect(() =>
    ledger.post({ ...base, id: "x", kind: "transfer", amount: 10, destination: "cash" }),
  ).toThrow();
  expect(snapshot().cash).toBe(10_000_000);
  expect(new Ledger(db, demoOwner).version("income")).toBe(0);
});

it("rolls back an upgrade with broken references and retains the original rows", () => {
  start();
  db.execSync("PRAGMA foreign_keys=OFF; DELETE FROM accounts WHERE owner='alice'; DROP TABLE attachments; DROP TABLE profile_options; PRAGMA user_version=7");
  expect(() => new Ledger(db, "alice")).toThrow("Database integrity failed");
  expect(db.getAllSync("PRAGMA user_version")).toEqual([{ user_version: 7 }]);
  expect(db.getAllSync("SELECT event_id FROM journal")).toEqual([{ event_id: opening.id }]);
  expect(db.getAllSync("SELECT name FROM sqlite_master WHERE name='attachments'")).toEqual([]);
});

it("upgrades an older file, preserves its rows on migration failure and rejects future schemas", () => {
  file.close();
  file = new DatabaseSync(join(dir, "old.db"));
  db.execSync(migrations[0]);
  db.execSync(
    "PRAGMA user_version=1; INSERT INTO accounts(owner,id,name,currency) VALUES('alice','bank','Bank','IDR'); CREATE TABLE budgets(dummy TEXT)",
  );
  expect(() => new Ledger(db, "alice")).toThrow();
  expect(db.getAllSync("PRAGMA user_version")).toEqual([{ user_version: 1 }]);
  db.execSync("DROP TABLE budgets");
  ledger = new Ledger(db, "alice");
  expect(ledger.read().accounts).toEqual([{ ...account, type: "bank", archived: false }]);
  db.execSync("PRAGMA user_version=999");
  expect(() => new Ledger(db, "alice")).toThrow();
  expect(db.getAllSync("SELECT id FROM accounts")).toEqual([{ id: "bank" }]);
});

it("validates all dependent entries on correction and keeps monthly budgets separate", () => {
  start();
  ledger.setBudget({ category: "food", month: "2027-01", limit: 90_000, currency: "IDR" });
  const split: Entry = {
    ...base,
    id: "bill",
    kind: "expense",
    amount: 100_000,
    splits: [
      { category: "food", amount: 60_000 },
      { category: "coffee", amount: 40_000 },
    ],
  };
  expect(() => ledger.post({ ...split, amount: 110_000 })).toThrow();
  ledger.post(split);
  const refund: Entry = {
    ...base,
    id: "return",
    kind: "refund",
    reference: "bill",
    amount: 20_000,
    category: "food",
  };
  ledger.post(refund);
  ledger.post(refund);
  expect(() => ledger.post({ ...refund, id: "too-much", amount: 41_000 })).toThrow();
  expect(() => ledger.reverse("bill", 1)).toThrow();
  expect(() => ledger.post({ ...split, date: "2027-02-01" }, 1)).toThrow();
  expect(snapshot()).toMatchObject({
    actualSpending: 80_000,
    monthlyExpense: 80_000,
    cash: 9_920_000,
  });
  expect(snapshot().remainingBudget.get("food")).toBe(50_000);
  ledger.post({
    ...base,
    id: "adjust",
    kind: "adjustment",
    date: "2027-02-01",
    amount: 50_000,
    reason: "Reconcile",
  });
  expect(snapshot("2027-02-01")).toMatchObject({ cash: 9_970_000, monthlyExpense: 0, cashIn: 0 });
  expect(snapshot("2027-02-01").remainingBudget.size).toBe(0);
});

it("reschedules a purchase only once, even if the payment is retried", () => {
  start();
  const purchase: Entry = {
    id: "item",
    date: base.date,
    currency: "IDR",
    kind: "purchase",
    amount: 1_000_000,
    category: "electronics",
  };
  ledger.post(purchase);
  expect(snapshot().monthlyExpense).toBe(1_000_000);
  ledger.post({ ...purchase, plan: { first: "2027-02-01", count: 3 } }, 1);
  expect(snapshot()).toMatchObject({
    monthlyExpense: 0,
    actualSpending: 1_000_000,
    debt: 1_000_000,
  });
  const payment: Entry = {
    ...base,
    id: "partial",
    kind: "payment",
    reference: "item",
    date: "2027-02-02",
    amount: 200_000,
    interest: 1_000,
    fee: 500,
  };
  ledger.post(payment);
  ledger.post(payment);
  expect(snapshot("2027-02-28")).toMatchObject({
    reserve: 133_333,
    monthlyExpense: 334_833,
    debt: 800_000,
    cashOut: 201_500,
    actualSpending: 0,
  });
  expect(() => ledger.reverse("item", 2)).toThrow();
});

it("posts both transfer legs once, charges just the fee and isolates USD cents", () => {
  start();
  ledger.createAccount({ ...account, id: "cash" });
  ledger.createAccount({ ...account, id: "dollar", currency: "USD" });
  ledger.post({
    ...base,
    id: "cents",
    kind: "opening",
    account: "dollar",
    currency: "USD",
    amount: 125,
  });
  const transfer: Entry = {
    ...base,
    kind: "transfer",
    id: "transfer",
    destination: "cash",
    amount: 1_000_000,
    fee: 2_500,
  };
  ledger.post(transfer);
  ledger.post(transfer);
  expect(() => ledger.post({ ...transfer, id: "exchange", destination: "dollar" })).toThrow();
  expect(snapshot()).toMatchObject({
    cash: 9_997_500,
    monthlyExpense: 2_500,
    actualSpending: 0,
    cashFlow: -2_500,
  });
  expect(snapshot().balances.get("bank")).toBe(8_997_500);
  expect(snapshot().balances.get("cash")).toBe(1_000_000);
  expect(summarize(ledger.read(), "2027-01-31", "USD").cash).toBe(125);
  ledger.reverse("transfer", 1);
  expect(snapshot().cash).toBe(10_000_000);
});

it("preserves existing demo data when resetting fails", () => {
  ledger = prepareDemo(db);
  ledger.post({ ...base, id: "extra", kind: "income", amount: 100, account: "cash" });
  db.execSync(
    "CREATE TRIGGER reject_seed BEFORE INSERT ON budgets BEGIN SELECT RAISE(ABORT,'seed failed'); END;",
  );
  expect(() => prepareDemo(db, true)).toThrow(/seed failed/);
  expect(snapshot().cash).toBe(28_000_100);
  expect(snapshot().reserve).toBe(2_000_000);
});

it("keeps the original write error when SQLite has already rolled back", () => {
  start();
  db.execSync(
    "CREATE TRIGGER rollback_post BEFORE INSERT ON journal BEGIN SELECT RAISE(ROLLBACK,'posting interrupted'); END;",
  );
  expect(() => ledger.post(expense(15_000))).toThrow(/posting interrupted/);
  expect(snapshot().cash).toBe(10_000_000);
});

it("recovers the previous state after a separate process exits before commit", () => {
  start();
  file.close();
  const interrupted = spawnSync(
    process.execPath,
    [
      "-e",
      `
   const db = new (require('node:sqlite').DatabaseSync)(process.argv[1]);
   db.exec("BEGIN IMMEDIATE; UPDATE journal SET state='reversed';");
   process.exit(23);
 `,
      join(dir, "test.db"),
    ],
    { windowsHide: true },
  );
  open();
  expect(interrupted.status).toBe(23);
  ledger = new Ledger(db, "alice");
  expect(snapshot().cash).toBe(10_000_000);
  expect(db.getAllSync("PRAGMA integrity_check")).toEqual([{ integrity_check: "ok" }]);
});

it("replays the February installment example from the journal after reopen", () => {
  ledger.createAccount(account);
  ledger.post({ ...opening, amount: 20_000_000 });
  ledger.post({
    kind: "purchase",
    date: "2027-01-28",
    id: "phone",
    currency: "IDR",
    amount: 12_000_000,
    category: "electronics",
    plan: { count: 12, first: "2027-02-01" },
  });
  const partial = {
    ...base,
    id: "first",
    kind: "payment",
    date: "2027-02-05",
    reference: "phone",
    amount: 400_000,
  } as const;
  ledger.post(partial);
  ledger.post({ ...partial, id: "second", amount: 600_000, date: "2027-02-08" });
  file.close();
  open();
  ledger = new Ledger(db, "alice");
  ledger.post(partial);
  expect(snapshot()).toMatchObject({ actualSpending: 12_000_000, monthlyExpense: 0, cashOut: 0 });
  expect(snapshot("2027-02-05")).toMatchObject({
    debt: 11_600_000,
    reserve: 600_000,
    cashOut: 400_000,
  });
  expect(snapshot("2027-02-28")).toMatchObject({
    cash: 19_000_000,
    debt: 11_000_000,
    reserve: 0,
    actualSpending: 0,
    monthlyExpense: 1_000_000,
    cashOut: 1_000_000,
  });
  expect(snapshot("2027-03-01")).toMatchObject({
    reserve: 1_000_000,
    cashOut: 0,
    monthlyExpense: 1_000_000,
  });
});

it("records one RDN settlement per request and protects owners, reversals and later sales", () => {
  const date = "2027-01-31",
    today = "2027-02-01";
  ledger.wallet(
    { action: "open", id: "a", type: "rdn", amount: 5000, name: "Broker", currency: "USD", date },
    today,
  );
  const buy = {
    kind: "stock",
    action: "buy",
    account: "a",
    id: "trade",
    currency: "USD",
    exchange: "US",
    ticker: "SYN",
    amount: 2000,
    units: 2000000,
    price: 1000,
    fx: 1500000,
    fee: 0,
    tax: 0,
    date,
  } as const;
  expect(() => new Ledger(db, "bob").stock(buy, today)).toThrow();
  expect(() => ledger.stock({ ...buy, date: "2027-01-30" }, today)).toThrow();
  expect(() => ledger.stock({ ...buy, date: "2027-02-02" }, today)).toThrow();
  ledger.stock(buy, today);
  ledger.stock(buy, today);
  expect(() => ledger.stock({ ...buy, ticker: "TWO" }, today)).toThrow();
  const sell = {
    ...buy,
    id: "sale",
    action: "sell",
    date: today,
    amount: 1200,
    price: 1200,
    units: 1000000,
  } as const;
  ledger.stock(sell, today);
  expect(() => ledger.reverse(buy.id, 1)).toThrow();
  expect(() =>
    ledger.stock({ ...sell, id: "oversell", units: 2000000, amount: 2400 }, today),
  ).toThrow();
  expect(ledger.version("oversell")).toBe(0);
  file.close();
  open();
  ledger = new Ledger(db, "alice");
  expect(summarize(ledger.read(), date, "USD")).toMatchObject({
    cash: 3000,
    cashFlow: -2000,
    netWorth: 5000,
  });
  expect(summarize(ledger.read(), today, "USD")).toMatchObject({
    cash: 4200,
    cashFlow: 1200,
    netWorth: 5400,
    actualSpending: 0,
  });
  ledger.wallet({ action: "archive", account: "a", archived: true }, today);
  expect(() => ledger.stock({ ...sell, id: "archived" }, today)).toThrow();
  ledger.reverse(sell.id, 1);
  ledger.reverse(buy.id, 1);
  ledger.stock(buy, today);
  expect(summarize(ledger.read(), today, "USD")).toMatchObject({
    cash: 5000,
    netWorth: 5000,
    cashFlow: 0,
  });
});

it("persists distinct gold bars with one sale, one cash settlement and an owner-scoped reversal", () => {
  const date = "2027-01-31",
    today = "2027-02-01";
  const other = new Ledger(db, "bob");
  for (const book of [ledger, other])
    book.wallet(
      { action: "open", id: "a", type: "bank", amount: 5000000, name: "A", currency: "IDR", date },
      today,
    );
  const buy = {
    id: "gold.A",
    kind: "gold",
    action: "buy",
    currency: "IDR",
    date,
    account: "a",
    brand: "Antam",
    weightMg: 1000,
    price: 990000,
    fee: 10000,
    amount: 1000000,
  } as const;
  const second = { ...buy, id: "gold.B", price: 1090000, amount: 1100000 };
  const sale = {
    id: "sale",
    kind: "gold",
    action: "sell",
    currency: "IDR",
    date: today,
    account: "a",
    reference: second.id,
    price: 1200000,
    fee: 5000,
    amount: 1195000,
  } as const;
  expect(() => ledger.gold({ ...buy, date: "2027-02-03" }, today)).toThrow();
  expect(() => ledger.gold({ ...buy, date: "2027-01-30" }, today)).toThrow();
  ledger.gold(buy, today);
  ledger.gold(buy, today);
  ledger.gold(second, today);
  expect(() => other.gold(sale, today)).toThrow();
  ledger.gold(sale, today);
  ledger.gold(sale, today);
  expect(() => ledger.gold({ ...sale, id: "soldTwice" }, today)).toThrow();
  expect(() => ledger.reverse(second.id, 1)).toThrow();
  expect(ledger.version("soldTwice")).toBe(0);
  expect(() => ledger.gold({ ...buy, weightMg: 500 }, today)).toThrow();
  file.close();
  open();
  ledger = new Ledger(db, "alice");
  const jan = summarize(ledger.read(), date, "IDR");
  expect(jan.gold.held).toHaveLength(2);
  expect(jan.cashFlow).toBe(-2100000);
  const feb = summarize(ledger.read(), today, "IDR");
  expect(feb.gold.held.map((p) => p.buy.id)).toEqual(["gold.A"]);
  expect(feb).toMatchObject({
    cashFlow: 1195000,
    cash: 4095000,
    actualSpending: 0,
    monthlyExpense: 0,
    gold: { realized: 95000, cost: 1000000 },
  });
  ledger.reverse("sale", 1);
  ledger.gold(sale, today);
  expect(summarize(ledger.read(), today, "IDR").gold.held).toHaveLength(2);
  ledger.restore("sale", 2);
  expect(summarize(ledger.read(), today, "IDR").gold.realized).toBe(95000);
  ledger.wallet({ action: "archive", account: "a", archived: true }, today);
  expect(() => ledger.gold({ ...buy, id: "inactive" }, today)).toThrow();
});

it("upgrades a v4 portfolio and applies only confirmed, matching demo prices without changing units", async () => {
  const { load } = device();
  const app = load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("fresh", app.challenge(pin), pin);
  const date = app.today();
  app.wallet({
    id: "br",
    action: "open",
    type: "rdn",
    currency: "USD",
    date,
    amount: 10000,
    name: "Broker",
  });
  app.wallet({
    id: "bank",
    action: "open",
    type: "bank",
    currency: "IDR",
    date,
    amount: 4000000,
    name: "Bank",
  });
  app.stock({
    kind: "stock",
    id: "stock",
    action: "buy",
    exchange: "US",
    ticker: "XYZ",
    currency: "USD",
    date,
    price: 1000,
    units: 2000000,
    amount: 2000,
    fee: 0,
    tax: 0,
    account: "br",
    fx: 1500000,
  });
  app.gold({
    kind: "gold",
    id: "bar",
    action: "buy",
    date,
    weightMg: 1000,
    brand: "Antam",
    currency: "IDR",
    account: "bank",
    price: 1000000,
    amount: 1000000,
    fee: 0,
  });
  db.execSync(
    "DROP TABLE attachments; DROP TABLE profile_options; DROP TABLE occurrences; DROP TABLE reminder_state; DROP TABLE monthly_snapshots; DROP TABLE market_price; DROP TABLE market_feed; PRAGMA user_version=4",
  );
  expect(app.summary().wallet.gold.missing).toBe(1);
  const data = await app.refreshPrices();
  const getUsd = () => summarize(app.summary().activity.book, date, "USD");
  const us = data.US.prices.find((p) => p.symbol === "XYZ")!;
  const gold = data.gold.prices.find((p) => p.symbol === "Antam.1000")!;
  expect(getUsd().stocks.value).toBe(2000);
  expect(() => app.applyPrice({ ...us, value: 1 })).toThrow();
  expect(() => app.applyPrice(data.IDX.prices[0])).toThrow();
  app.applyPrice(us);
  expect(getUsd()).toMatchObject({
    cash: 8000,
    stocks: { value: 4800, positions: [{ units: 2000000, cost: 2000 }], fx: { rate: 1500000 } },
  });
  expect(() => app.applyPrice(us)).toThrow();
  app.applyPrice(data.fx.prices[0]);
  expect(getUsd().stocks.valueIdr).toBe(772800);
  app.setRate(date, 1600000);
  expect(getUsd().stocks.valueIdr).toBe(768000);
  expect(() => app.applyPrice(data.fx.prices[0])).toThrow();
  app.stock({
    kind: "stock",
    id: "another",
    action: "watch",
    ticker: "DEMO",
    currency: "USD",
    exchange: "US",
    sector: "Demo",
    watched: true,
    amount: 0,
    date,
  });
  app.stock({
    kind: "stock",
    id: "payout",
    action: "dividend",
    ticker: "XYZ",
    currency: "USD",
    exchange: "US",
    gross: 100,
    fee: 0,
    tax: 0,
    account: "br",
    fx: 1500000,
    date,
    amount: 100,
  });
  expect(getUsd().stocks.fx?.rate).toBe(1600000);
  app.applyPrice(gold);
  expect(app.summary().wallet.gold).toMatchObject({ weightMg: 1000, value: 1180000 });
  app.gold({
    kind: "gold",
    action: "quote",
    id: "manual",
    date,
    weightMg: 1000,
    brand: "Antam",
    currency: "IDR",
    amount: 0,
    price: 1100000,
    basis: "piece",
  });
  app.stock({
    kind: "stock",
    id: "manualstock",
    action: "quote",
    exchange: "US",
    ticker: "XYZ",
    date,
    currency: "USD",
    price: 2700,
    fx: 1600000,
    amount: 0,
  });
  await app.refreshPrices(true);
  expect(() => app.applyPrice(gold)).toThrow();
  expect(() => app.applyPrice(us)).toThrow();
  expect(getUsd().stocks.value).toBe(5400);
  expect(app.summary().wallet.gold.value).toBe(1100000);
  expect(app.summary().activity.rows).toHaveLength(3);
  app.lock();
  expect(() => app.setRate(date, 1600000)).toThrow("Locked");
  expect(() => app.marketState()).toThrow("Locked");
  expect(() => app.applyPrice(gold)).toThrow("Locked");
});
it("erases demo price caches on reset and never exposes a previous profile's data", async () => {
  const { load } = device();
  const app = load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("demo", app.challenge(pin), pin);
  await app.refreshPrices();
  expect(db.getAllSync("SELECT * FROM market_price").length).toBeGreaterThan(0);
  app.resetDemo(pin);
  expect(db.getAllSync("SELECT * FROM market_price")).toEqual([]);
  expect(db.getAllSync("SELECT * FROM market_feed")).toEqual([]);
});

it("only revalues matching IDX symbols and keeps the original lots and cash flow", async () => {
  const { load } = device();
  const app = load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("fresh", app.challenge(pin), pin);
  const date = app.today();
  app.wallet({
    id: "br",
    action: "open",
    type: "rdn",
    currency: "IDR",
    date,
    amount: 500000,
    name: "Broker",
  });
  app.stock({
    kind: "stock",
    id: "stock",
    action: "buy",
    exchange: "IDX",
    ticker: "SYNT",
    currency: "IDR",
    date,
    price: 1000,
    units: 100000000,
    amount: 100000,
    fee: 0,
    tax: 0,
    account: "br",
    fx: 10000,
  });
  const data = await app.refreshPrices();
  expect(() => app.applyPrice(data.US.prices.find((p) => p.symbol === "SYNT")!)).toThrow();
  app.applyPrice(data.IDX.prices.find((p) => p.symbol === "SYNT")!);
  expect(app.summary().wallet).toMatchObject({
    cash: 400000,
    netWorth: 525000,
    cashFlow: -100000,
    stocks: { value: 125000, positions: [{ units: 100000000, cost: 100000 }] },
  });
});

it("migrates v5 and refreshes private snapshots after corrections and refunds", () => {
  const app = device().load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("demo", app.challenge(pin), pin);
  db.execSync(
    "DROP TABLE attachments; DROP TABLE profile_options; DROP TABLE occurrences; DROP TABLE reminder_state; DROP TABLE monthly_snapshots; PRAGMA user_version=5",
  );
  const month = "2027-01";
  const expense = {
    kind: "expense",
    currency: "IDR",
    account: "bank-a",
    category: "food",
    id: randomUUID(),
    amount: 100000,
    date: "2027-01-11",
  } as const;
  app.save(expense);
  const original = app.saveMonth(month, "IDR");
  expect(app.savedMonth(month, "USD")).toBeNull();
  expect(ledger.savedMonth(month, "IDR")).toBeNull();
  expect(() => app.saveMonth("2027-02", "IDR")).toThrow();
  const reference = "input." + expense.id;
  app.save({ ...expense, amount: 120000 }, { id: reference, version: 1 });
  app.save({
    ...expense,
    id: randomUUID(),
    reference,
    kind: "refund",
    amount: 50000,
    date: "2027-01-17",
  });
  const { activity, wallet, day } = app.summary();
  const live = monthlyInsights(activity.book, month, day, "IDR");
  expect(live).toMatchObject({
    actualSpending: 420000,
    monthlyExpense: 420000,
    cashFlow: -70000,
    cashIn: 400000,
    cashOut: 470000,
    netWorth: wallet.netWorth,
  });
  const journal = activityMonth(activity, month, "IDR");
  expect(live.monthlyExpense).toBe(journal.totals.monthlyExpense);
  expect(live.budgets[0].used).toBe(wallet.budgetSpent.get("food"));
  expect(live.lines.every((l) => journal.rows.some((r) => r.id === l.id))).toBe(true);
  expect(app.savedMonth(month, "IDR")).toBe(original);
  expect(JSON.stringify(live)).not.toBe(original);
  expect(app.saveMonth(month, "IDR")).toBe(JSON.stringify(live));
  expect(db.getAllSync("SELECT month FROM monthly_snapshots")).toHaveLength(1);
  app.lock();
  expect(() => app.saveMonth(month, "IDR")).toThrow();
  expect(() => app.savedMonth(month, "IDR")).toThrow();
  app.unlock(pin);
  expect(app.savedMonth(month, "IDR")).toBe(JSON.stringify(live));
  app.resetDemo(pin);
  expect(db.getAllSync("SELECT * FROM monthly_snapshots")).toHaveLength(0);
});

it("posts missed subscriptions once after offline restart and preserves the monthly anchor", () => {
  const clock = device();
  clock.setDay("2027-01-01");
  const app = clock.load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("guided", app.challenge(pin), pin, { name: "Bank", amount: 1000000 });
  const rule = {
    id: "music",
    name: "Music",
    kind: "expense",
    category: "other",
    currency: "IDR",
    account: "cash",
    amount: 50000,
    mode: "auto",
    first: "2027-01-31",
    frequency: "monthly",
  } as const;
  app.routine({ action: "save", rule });
  expect(app.summary().wallet).toMatchObject({
    cash: 1000000,
    debt: 0,
    reserve: 0,
    netWorth: 1000000,
    actualSpending: 0,
    monthlyExpense: 0,
    cashFlow: 0,
  });
  app.lock();
  clock.setDay("2027-03-31");
  const restart = clock.load();
  expect(() => restart.routine({ action: "check" })).toThrow();
  restart.unlock(pin);
  restart.routine({ action: "check" });
  restart.routine({ action: "check" });
  const { wallet, activity } = restart.summary();
  expect(wallet).toMatchObject({
    cash: 850000,
    debt: 0,
    reserve: 0,
    netWorth: 850000,
    actualSpending: 50000,
    monthlyExpense: 50000,
    cashFlow: -50000,
  });
  expect(activity.rows.map((r) => r.event.date)).toEqual([
    "2027-03-31",
    "2027-02-28",
    "2027-01-31",
  ]);
});

const routineRule = {
  id: "stream",
  name: "Stream",
  kind: "expense",
  category: "other",
  currency: "IDR",
  account: "bank-a",
  amount: 75000,
  mode: "confirm",
  first: "2027-01-31",
  frequency: "monthly",
} as const;
function scheduleProfile() {
  const clock = device();
  const app = clock.load();
  const pin = randomUUID().replace(/\D/g, "").padEnd(6, "0").slice(0, 6);
  app.enroll("demo", app.challenge(pin), pin);
  return { app, clock, pin };
}
it("keeps manual and scheduled entries separate from a reminder, even on duplicate taps", () => {
  const { app, pin } = scheduleProfile();
  db.execSync(
    "DROP TABLE reminder_state; DROP TABLE attachments; DROP TABLE profile_options; DROP TABLE occurrences; PRAGMA user_version=6",
  );
  app.routine({ action: "toggle", topic: "subscriptionAlerts", enabled: true });
  app.routine({ action: "save", rule: routineRule });
  const before = app.summary().wallet;
  app.routine({ action: "check" });
  expect(app.summary().wallet).toEqual(before);
  const input = { ...routineRule, id: "typed", merchant: "Stream" };
  app.save(input);
  app.routine({ action: "save", rule: { ...routineRule, mode: "auto" }, version: 1 });
  const target = { id: "stream", version: 2 };
  expect(() => app.routine({ action: "post", ...target })).toThrow();
  const match = { action: "manual", ...target, eventId: "input.typed" } as const;
  app.routine(match);
  expect(() => app.routine(match)).toThrow();
  expect(app.reconcile().cash).toBe(before.cash - 75000);
  expect(app.summary().activity.reminders.schedules[0].last?.status).toBe("manual");
  expect(db.getAllSync("SELECT * FROM occurrences")).toHaveLength(1);
  app.resetDemo(pin);
  expect(db.getAllSync("SELECT * FROM occurrences")).toHaveLength(0);
  expect(db.getAllSync("SELECT * FROM reminder_state")).toHaveLength(0);
});
it("snoozes, edits, skips and cancels without moving prior entries or repeating a reversal", () => {
  const { app, clock } = scheduleProfile();
  const id = routineRule.id;
  app.routine({ action: "save", rule: routineRule });
  app.routine({ action: "snooze", id, version: 1 });
  expect(() => app.routine({ action: "post", id, version: 2 })).toThrow();
  clock.setDay("2027-03-02");
  app.routine({ action: "post", id, version: 2 });
  expect(() => app.routine({ action: "post", id, version: 2 })).toThrow();
  expect(() => app.save({ ...routineRule, id: "retry", merchant: "Stream" })).toThrow();
  const row = app.summary().activity.rows.find((r) => r.event.merchant === "Stream")!;
  app.remove(row);
  expect(app.reconcile().cash).toBe(28000000);
  expect(app.summary().activity.reminders.schedules[0].next).toBe("2027-02-28");
  app.routine({ action: "save", rule: { ...routineRule, amount: 18000 }, version: 3 });
  app.routine({ action: "cancel", id, version: 4 });
  expect(() => app.routine({ action: "save", rule: routineRule, version: 5 })).toThrow();
  app.routine({ action: "save", rule: { ...routineRule, id: "second", frequency: "weekly" } });
  app.routine({ action: "skip", id: "second", version: 1 });
  const state = app.reconcile().activity.reminders;
  expect(state.schedules[0].cancelled).toBe(true);
  expect(state.schedules[1]).toMatchObject({ next: "2027-02-07", last: { status: "skipped" } });
});
it("rolls back the cursor and journal together and pauses unfunded schedules", () => {
  const { app } = scheduleProfile();
  const before = app.summary().wallet;
  db.execSync(
    "CREATE TRIGGER stop_occurrence BEFORE INSERT ON occurrences BEGIN SELECT RAISE(ABORT,'test'); END",
  );
  expect(() => app.routine({ action: "save", rule: { ...routineRule, mode: "auto" } })).toThrow();
  expect(app.summary().wallet).toEqual(before);
  expect(app.summary().activity.reminders.schedules).toEqual([]);
  db.execSync("DROP TRIGGER stop_occurrence");
  app.routine({ action: "save", rule: { ...routineRule, mode: "auto", amount: 90000000 } });
  expect(app.reconcile().wallet).toEqual(before);
  app.routine({
    action: "save",
    rule: { ...routineRule, mode: "auto", kind: "income", amount: 25000 },
    version: 1,
  });
  expect(app.reconcile().cash).toBe(before.cash + 25000);
});

it("tracks verified files separately from local saves across reopen, lock and profile switch", () => {
  const { app, clock, pin } = scheduleProfile();
  app.sandbox = memoryDb;
  app.preferences({ name: "Test" });
  const archive = app.backup(pin);
  expect(app.backupStatus()).toBeNull();
  expect(() => app.previewRestore(archive.bytes, "0".repeat(64))).toThrow();
  expect(app.backupStatus()).toBeNull();
  const same = app.previewRestore(archive.bytes, archive.key);
  expect(same.matches).toBe(true);
  expect(() => app.restore(pin, same.token)).toThrow();
  const status = app.backupStatus();
  expect(status).toEqual({ checkedAt: Date.parse("2027-03-01T00:00:00Z"), current: true });
  expect([...clock.values.values()].join("")).not.toContain(archive.key);
  app.lock();
  expect(() => app.backupStatus()).toThrow();
  file.close();
  open();
  const next = clock.load();
  next.sandbox = memoryDb;
  next.unlock(pin);
  expect(next.summary().settings.name).toBe("Test");
  expect(next.backupStatus()).toEqual(status);
  next.preferences({ name: "Changed" });
  expect(next.backupStatus()?.current).toBe(false);
  expect(next.previewRestore(archive.bytes, archive.key).matches).toBe(false);
  expect(next.summary().settings.name).toBe("Changed");
  next.logout();
  next.enroll("fresh", next.challenge(pin), pin);
  expect(next.backupStatus()).toBeNull();
});

it("restores a private demo in a new sandbox without changing the original on failure", () => {
  const { app, pin } = scheduleProfile();
  app.sandbox = memoryDb;
  const date = app.today();
  app.wallet({
    id: "br",
    action: "open",
    type: "rdn",
    currency: "IDR",
    date,
    amount: 500000,
    name: "Broker",
  });
  app.stock({
    kind: "stock",
    id: "stock",
    action: "buy",
    exchange: "IDX",
    ticker: "SYNT",
    currency: "IDR",
    date,
    price: 1000,
    units: 100000000,
    amount: 100000,
    fee: 0,
    tax: 0,
    account: "br",
    fx: 10000,
  });
  const opening = {
    kind: "stock",
    action: "holding",
    exchange: "IDX",
    currency: "IDR",
    id: "initial-idx",
    broker: "br",
    ticker: "DEMO",
    date,
    lots: 2,
    averageHundredths: 125050,
    amount: 0,
  } as const;
  const cashBefore = app.summary().cash;
  app.stock(opening);
  app.stock(opening);
  expect(app.summary().cash).toBe(cashBefore);
  const picture = strToU8("synthetic attachment");
  app.attach(pin, "stock", picture);
  app.preferences({
    name: "Sample",
    language: "id",
    labels: { food: { label: "Meals", icon: "food", archived: false } },
  });
  app.saveMonth("2027-01", "IDR");
  const snapshot = app.savedMonth("2027-01", "IDR");
  app.routine({ action: "toggle", topic: "dailyRecap", enabled: true });
  app.routine({ action: "save", rule: { ...routineRule, first: "2027-02-02", mode: "auto" } });
  app.routine({ action: "jumatBerkah", enabled: true, time: "11:30" });
  const source = app.summary();
  const archive = app.backup(pin);
  const wrapped = db.getAllSync<{ body: string }>("SELECT body FROM attachments")[0].body;
  expect(app.previewRestore(archive.bytes, archive.key).matches).toBe(true);
  expect(app.backupStatus()?.current).toBe(true);
  expect(wrapped).not.toContain("synthetic attachment");
  expect(strFromU8(archive.bytes)).not.toContain("SYNT");
  app.logout();
  app.enroll("fresh", app.challenge(pin), pin);
  const sync = jest.fn(async () => "alertsOff" as const);
  app.alerts = { listen: () => () => {}, sync };
  app.routine({ action: "jumatBerkah", enabled: true, time: "09:00" });
  const before = app.summary().wallet;
  expect(() => app.previewRestore(archive.bytes, "0".repeat(64))).toThrow();
  expect(app.summary().wallet).toEqual(before);
  const corrupt = archive.bytes.slice();
  corrupt[corrupt.length - 1] = corrupt.at(-1) === 48 ? 49 : 48;
  expect(() => app.previewRestore(corrupt, archive.key)).toThrow();
  const stale = app.previewRestore(archive.bytes, archive.key);
  app.preferences({ name: "Changed" });
  expect(() => app.restore(pin, stale.token)).toThrow("Target has changed");
  expect(app.summary().settings.name).toBe("Changed");
  const interrupted = app.previewRestore(archive.bytes, archive.key);
  db.execSync(
    "CREATE TRIGGER halt_restore BEFORE INSERT ON journal BEGIN SELECT RAISE(ABORT,'interrupted'); END",
  );
  expect(() => app.restore(pin, interrupted.token)).toThrow();
  expect(app.summary().wallet).toEqual(before);
  db.execSync("DROP TRIGGER halt_restore");
  const preview = app.previewRestore(archive.bytes, archive.key);
  expect(preview.count).toBe(source.activity.book.events.length);
  expect(sync).not.toHaveBeenCalled();
  app.restore(pin, preview.token);
  expect(sync).toHaveBeenCalledWith(null, "id", false, null);
  expect(app.summary().activity.book.events).toEqual(source.activity.book.events);
  expect(summarize(app.summary().activity.book, source.day, "IDR")).toEqual(source.wallet);
  expect(app.summary().cash).toBe(source.cash);
  expect(app.summary().wallet.stocks.positions[0].units).toBe(100000000);
  expect(app.summary().wallet.stocks.positions.find((p) => p.ticker === "DEMO")).toMatchObject({
    cost: 250100,
    value: 250100,
    priced: false,
    units: 200000000,
    account: "br",
  });
  expect(app.summary().wallet.reserve).toBe(source.wallet.reserve);
  expect(app.summary().settings.labels.food?.label).toBe("Meals");
  expect(app.savedMonth("2027-01", "IDR")).toBe(snapshot);
  expect(app.summary().activity.reminders).toMatchObject({
    enabled: [],
    jumatBerkah: { enabled: false, time: "11:30" },
    schedules: [{ rule: { mode: "confirm" } }],
  });
  expect(app.attachment("stock")).toEqual(picture);
  expect(
    db.getAllSync<{ body: string }>("SELECT body FROM attachments ORDER BY rowid")[1].body,
  ).not.toBe(wrapped);
  expect(() => app.restore(pin, preview.token)).toThrow();
  app.logout();
  app.select("demo");
  app.unlock(pin);
  expect(app.summary().wallet).toEqual(source.wallet);
  app.lock();
  expect(() => app.previewRestore(archive.bytes, archive.key)).toThrow();
  expect(() => app.attachment("stock")).toThrow();
  expect(() => app.backup(pin)).toThrow();
  expect(() => app.report(pin, "IDR")).toThrow();
});

function memoryDb() {
  const conn = new DatabaseSync(":memory:");
  return {
    isInTransactionSync: () => conn.isTransaction,
    execSync: (sql: string) => conn.exec(sql),
    runSync: (sql: string, ...args: (string | number | null)[]) => conn.prepare(sql).run(...args),
    getAllSync: <T>(sql: string, ...args: (string | number | null)[]) =>
      conn.prepare(sql).all(...args) as T[],
    closeSync: () => conn.close(),
  };
}

it("deduplicates mapped CSV and XLSX rows across retries and aborts partial batches", () => {
  const { app, pin } = scheduleProfile();
  const headers = ["when", "kind", "amount", "currency", "account", "category", "merchant"];
  const a = ["2027-01-18", "expense", "71000", "IDR", "Bank A", "food", "Juice"];
  const b = ["2027-01-18", "income", "1.25", "USD", "USD", "salary", "Demo"];
  const csv = table(strToU8([headers, a, b, a].map((r) => r.join(",")).join("\n")), "csv");
  const map = { ...initialMapping(headers), date: 0 };
  const preview = app.previewImport(csv, map);
  expect(preview.errors).toEqual([]);
  expect(preview.entries).toHaveLength(2);
  expect(preview.duplicates).toEqual([4]);
  const before = app.summary().wallet;
  const bad = { ...csv, rows: [a, [...b.slice(0, 3), "EUR", ...b.slice(4)]] };
  const invalid = app.previewImport(bad, map);
  expect(invalid.errors).toEqual([{ row: 3, reason: "badCurrency" }]);
  expect(() => app.importRows(pin, bad, map, invalid.token)).toThrow();
  db.execSync(
    "CREATE TRIGGER halt_csv BEFORE INSERT ON journal WHEN NEW.currency='USD' BEGIN SELECT RAISE(ABORT,'bad'); END",
  );
  expect(() => app.importRows(pin, csv, map, preview.token)).toThrow();
  expect(app.summary().wallet).toEqual(before);
  db.execSync("DROP TRIGGER halt_csv");
  expect(app.importRows(pin, csv, map, preview.token)).toBe(2);
  const sheet = table(workbook([headers, a, b]), "xlsx");
  const again = app.previewImport(sheet, map);
  expect(again.errors).toEqual([]);
  expect(again.duplicates).toEqual([2, 3]);
  expect(app.importRows(pin, sheet, map, again.token)).toBe(0);
  expect(app.summary().wallet).toMatchObject({
    cash: before.cash - 71000,
    actualSpending: before.actualSpending + 71000,
    monthlyExpense: before.monthlyExpense + 71000,
    cashFlow: before.cashFlow - 71000,
    netWorth: before.netWorth - 71000,
    debt: before.debt,
    reserve: before.reserve,
  });
  expect(summarize(app.summary().activity.book, app.today(), "USD").cash).toBe(125);
  expect(app.report(pin, "IDR")).toContainEqual(["Net worth", String(before.netWorth - 71000), ""]);
  expect(app.report(pin, "USD")).toContainEqual(["Cash in", "1.25"]);
  const report = workbook(app.report(pin, "IDR"), true);
  expect(strFromU8(unzipSync(report)["xl/worksheets/sheet1.xml"])).toContain(
    '<c r="B6" t="n"><v>-71000</v></c>',
  );
  app.lock();
  expect(() => app.previewImport(csv, map)).toThrow();
});
it("encodes spreadsheet formulas as literal text and escapes report HTML", () => {
  const rows = [["Name"], [" =1+2"], ["@Example"], ["<script>alert(1)</script>"]];
  const book = workbook(rows);
  const xml = strFromU8(unzipSync(book)["xl/worksheets/sheet1.xml"]);
  expect(xml).not.toContain("<f>");
  expect(table(book, "xlsx").rows[0][0]).toBe("' =1+2");
  expect(printable(rows)).not.toContain("<script>");
});
