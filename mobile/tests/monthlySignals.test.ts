import { type Book, type Entry, monthlyInsights } from "../../shared/finance";
import { monthlySignals } from "../src/data/monthlySignals";
import { periodReport } from "../src/data/period";
import { idxEntry } from "../src/data/idx";

const base = { currency: "IDR", account: "bank" } as const;
const open: Entry = { ...base, kind: "opening", id: "open", date: "2026-11-01", amount: 10000000 };
function expense(id: string, date: string, amount: number, category = "food"): Entry {
  return { ...base, id, date, amount, kind: "expense", splits: [{ category, amount }] };
}
function data(...events: Entry[]): Book {
  return {
    accounts: [{ id: "bank", name: "Private bank", currency: "IDR", type: "bank" }],
    budgets: [],
    events,
  };
}
function read(b: Book, date = "2026-12-26", portfolio = false) {
  return monthlySignals(b, monthlyInsights(b, date.slice(0, 7), date, "IDR"), portfolio);
}
it("compares matched days, separates flows and clips the visible list without leaking free text", () => {
  const b = data(
    open,
    expense("prev", "2026-11-26", 100000),
    expense("late", "2026-11-27", 850000),
    { ...base, id: "salary", kind: "income", amount: 500000, date: "2026-12-01" },
    { ...expense("lunch", "2026-12-11", 120000), merchant: "PRIVATE SHOP", note: "SECRET" },
    expense("snack", "2026-12-26", 14000),
    expense("future", "2026-12-27", 80000),
  );
  const result = read(b);
  expect(result.comparison).toEqual({ through: "2026-12-26", previousThrough: "2026-11-26" });
  expect(result.all).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "expenseChange",
        amount: 34000,
        ratio: 0.34,
        ids: ["lunch", "snack", "prev"],
      }),
      expect.objectContaining({ kind: "categoryChange", category: "food", amount: 34000 }),
      expect.objectContaining({ kind: "savingRate", amount: 366000, ratio: 0.732 }),
    ]),
  );
  expect(result.top).toHaveLength(5);
  expect(result.top).toEqual(result.all.slice(0, 5));
  expect(JSON.stringify(result)).not.toMatch(/PRIVATE SHOP|SECRET|Private bank|future/);
  expect(periodReport(b, "2026-12", "2026-12-26", "IDR", 3).readSignals()).toEqual(result);
});
it("keeps one parental budget, offsets refunds, and counts a split purchase once", () => {
  const b = data(
    open,
    {
      ...base,
      id: "bill",
      date: "2026-12-04",
      kind: "expense",
      amount: 24000,
      splits: [
        { category: "dining", amount: 20000 },
        { category: "other", amount: 4000 },
      ],
    },
    {
      ...base,
      id: "refund",
      date: "2026-12-05",
      kind: "refund",
      category: "dining",
      reference: "bill",
      amount: 5000,
    },
  );
  b.budgets = [{ month: "2026-12", currency: "IDR", limit: 10000, category: "food" }];
  const { top, all } = read(b);
  expect(top[0]).toMatchObject({ kind: "cashFlow", amount: -19000 });
  expect(top[1]).toMatchObject({ kind: "overBudget", amount: 5000, ids: ["bill", "refund"] });
  expect(all.find((i) => i.kind === "unbudgeted")).toMatchObject({
    amount: 4000,
    categories: ["other"],
  });
  expect(all.find((i) => i.kind === "weekday")).toMatchObject({
    amount: 19000,
    weekday: 5,
    count: 1,
  });
  expect(all.some((i) => i.kind === "savingRate" || i.kind === "smallPurchases")).toBe(false);
});
it("uses only explicit giving tags and counts unique Fridays", () => {
  const b = data(
    open,
    ...["04", "04", "11", "18"].map((d, i) => ({
      ...expense("e" + i, "2026-12-" + d, 10000),
      merchant: "Infak",
      tags: ["#infak", "INFAQ", "food,infak", ""][i],
    })),
  );
  const { all } = read(b);
  expect(all.find((i) => i.kind === "fridayGiving")).toMatchObject({
    count: 2,
    total: 4,
    amount: 30000,
  });
  expect(all.find((i) => i.kind === "merchant")).toMatchObject({ count: 4 });
  expect(all.find((i) => i.kind === "smallPurchases")).toMatchObject({ count: 4, amount: 40000 });
});
it("recognizes only this month's installment and ranks late debt first", () => {
  const b = data(open, {
    currency: "IDR",
    id: "phone",
    kind: "purchase",
    category: "other",
    amount: 1200000,
    date: "2026-11-11",
    credit: { type: "payLater" },
    plan: { first: "2026-11-11", count: 3 },
  });
  const { top, all } = read(b);
  expect(top[0]).toMatchObject({ kind: "overdue", ids: ["phone"] });
  expect(all.find((i) => i.kind === "unbudgeted")?.amount).toBe(400000);
  expect(all.some((i) => i.kind === "weekday")).toBe(false);
});
it("does not compare incomplete history, empty books or currencies without activity", () => {
  expect(read(data()).all).toEqual([]);
  const b = data(expense("first", "2026-12-25", 14000));
  expect(read(b).comparison).toBeNull();
  expect(read(b).all.some((i) => i.kind === "projection")).toBe(false);
  expect(monthlySignals(b, monthlyInsights(b, "2026-12", "2026-12-26", "USD")).all).toEqual([]);
});
it("uses the shorter comparison window in a leap year, full months once closed", () => {
  const b = data(
    open,
    expense("feb", "2028-02-28", 5000),
    expense("mar", "2028-03-29", 6000),
    expense("extra", "2028-03-30", 10000),
  );
  expect(read(b, "2028-03-30").all.find((x) => x.kind === "expenseChange")?.amount).toBe(1000);
  expect(read(b, "2028-03-31").all.find((x) => x.kind === "expenseChange")?.amount).toBe(11000);
});
it("reports realized stock gains separately from changes in value and respects the portfolio gate", () => {
  const order = (action: "buy" | "sell", date: string, price: number) =>
    idxEntry({
      action,
      date,
      id: action,
      price,
      broker: "idx:Stockbit",
      lots: 1,
      ticker: "BBCA",
      account: "",
    });
  const buy = order("buy", "2026-11-10", 9000),
    sell = order("sell", "2026-12-10", 9500);
  const b = data(open, buy, sell);
  expect(read(b).all.some((x) => x.kind === "stockResult")).toBe(false);
  expect(read(b, undefined, true).all.find((x) => x.kind === "stockResult")).toMatchObject({
    amount: sell.amount - buy.amount,
    ids: ["sell"],
  });
});
it("distinguishes realized gold results from a deposit and suppresses incomplete valuations", () => {
  const b = data(
    open,
    {
      kind: "gold",
      id: "gold",
      currency: "IDR",
      date: "2026-12-05",
      action: "buy",
      account: "bank",
      brand: "Antam",
      weightMg: 1000,
      count: 2,
      price: 2000000,
      amount: 2000000,
      fee: 0,
    },
    {
      kind: "gold",
      action: "sell",
      id: "sale",
      currency: "IDR",
      date: "2026-12-15",
      account: "bank",
      count: 1,
      reference: "gold",
      price: 1200000,
      amount: 1195000,
      fee: 5000,
    },
  );
  const { all } = read(b, undefined, true);
  expect(all.find((s) => s.kind === "goldResult")).toMatchObject({ amount: 195000, ids: ["sale"] });
  expect(
    all.some((s) => s.kind === "netWorth" || s.kind === "gold" || s.kind === "unbudgeted"),
  ).toBe(false);
});
it("uses paid amounts for debt burden and keeps unassigned cash out of emergency savings", () => {
  const b = data(
    open,
    { ...base, kind: "income", date: "2026-12-01", amount: 2000000, id: "income" },
    {
      kind: "purchase",
      amount: 1000000,
      date: "2026-12-01",
      category: "other",
      currency: "IDR",
      id: "loan",
      credit: { type: "payLater" },
      plan: { first: "2026-12-15", count: 2 },
    },
    { ...base, kind: "payment", id: "paid", date: "2026-12-12", reference: "loan", amount: 500000 },
    {
      kind: "allocation",
      amount: 100000,
      date: "2026-12-14",
      currency: "IDR",
      id: "saving",
      toFund: { bucket: "protected", goal: "emergency", account: "bank" },
    },
  );
  const { all } = read(b);
  expect(all.find((x) => x.kind === "debtPayments")).toMatchObject({
    amount: 500000,
    ratio: 0.25,
    ids: ["paid"],
  });
  expect(all.find((x) => x.kind === "emergency")?.amount).toBe(100000);
  expect(all.some((x) => x.kind === "overdue")).toBe(false);
});
