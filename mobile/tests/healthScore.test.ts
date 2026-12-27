import { type Book, type Entry } from "../../shared/finance";
import { periodReport } from "../src/data/period";

const base = { currency: "IDR", account: "cash" } as const;
const months = ["2026-11", "2026-12", "2027-01"];
function ledger(): Book {
  const events: Entry[] = [
    { ...base, kind: "opening", date: "2026-11-01", id: "open", amount: 10000000 },
    {
      kind: "allocation",
      date: "2026-11-01",
      id: "fund",
      currency: "IDR",
      amount: 2400000,
      toFund: { goal: "emergency", account: "cash", bucket: "protected" },
    },
  ];
  for (const month of months)
    events.push(
      { ...base, kind: "income", date: month + "-02", id: month + "in", amount: 1000000 },
      {
        ...base,
        kind: "expense",
        date: month + "-05",
        id: month + "out",
        amount: 800000,
        splits: [{ category: "dining", amount: 800000 }],
      },
    );
  return {
    accounts: [{ id: "cash", name: "Cash", currency: "IDR", type: "cashAccount" }],
    events,
    budgets: months.map((month) => ({ month, currency: "IDR", limit: 800000, category: "food" })),
  };
}
const read = (book: Book, day = "2027-01-31", span: 1 | 3 | 6 = 1) =>
  periodReport(book, "2027-01", day, "IDR", span).readHealth();

it("scores the selected month on five bounded components without changing the ledger", () => {
  const b = ledger(),
    before = JSON.stringify(b);
  const result = read(b);
  expect(result).toMatchObject({
    score: 100,
    previousScore: 100,
    change: 0,
    level: "healthy",
    provisional: false,
  });
  expect(result.components?.map((c) => c.points)).toEqual([25, 20, 20, 20, 15]);
  expect(read(b, undefined, 6)).toEqual(result);
  expect(JSON.stringify(b)).toBe(before);
});
it("requires usable income, expenses, history and a budget rather than assigning zero", () => {
  const b = ledger();
  b.budgets = [];
  expect(read(b)).toMatchObject({ score: null, missing: ["budget"], change: null });
  b.events = [];
  expect(read(b)).toMatchObject({
    score: null,
    components: null,
    missing: ["history", "income", "expenses", "budget"],
  });
  expect(periodReport(ledger(), "2027-01", "2027-01-31", "USD", 1).readHealth().score).toBeNull();
});
it("compares an open month at the same cutoff without looking ahead", () => {
  const b = ledger();
  b.events.push({
    ...base,
    kind: "expense",
    date: "2026-12-26",
    id: "extra",
    amount: 800000,
    splits: [{ category: "other", amount: 800000 }],
  });
  expect(read(b, "2027-01-06").score).toBeNull();
  expect(read(b, "2027-01-15")).toMatchObject({
    score: 90,
    provisional: true,
    baselineMonth: "2026-12",
    previousScore: 100,
    previousAsOf: "2026-12-15",
    change: -10,
  });
  b.events = b.events.filter((e) => e.date >= "2027-01-01");
  expect(read(b, "2027-01-15").missing).toContain("expenseBaseline");
});
it("caps child budgets, avoids counting the same spending twice and includes unbudgeted expenses", () => {
  const b = ledger();
  b.budgets.push({ category: "dining", currency: "IDR", month: "2027-01", limit: 400000 });
  expect(read(b).score).toBe(90);
  b.budgets = b.budgets.filter((b) => b.category !== "food");
  expect(read(b).score).toBe(90);
  b.events.push({
    ...base,
    kind: "expense",
    date: "2027-01-25",
    id: "taxi",
    amount: 800000,
    splits: [{ category: "transport", amount: 800000 }],
  });
  expect(read(b).components?.map((c) => c.points)).toEqual([0, 5, 20, 10, 6]);
});
it("uses only emergency allocations and suppresses changes against missing scores", () => {
  const b = ledger();
  b.events = b.events.filter((e) => e.kind !== "allocation");
  b.budgets = b.budgets.filter((b) => b.month === "2027-01");
  expect(read(b)).toMatchObject({ score: 80, change: null, previousScore: null });
});
it("counts payments and outstanding dues once, and flags overdue commitments", () => {
  const b = ledger();
  b.events.push({
    kind: "purchase",
    id: "loan",
    amount: 200000,
    date: "2027-01-04",
    currency: "IDR",
    category: "other",
    plan: { first: "2027-01-25", count: 2 },
    credit: { type: "payLater" },
  });
  const debt = () => read(b, "2027-01-15").components?.find((c) => c.key === "debt");
  expect(debt()).toMatchObject({ value: 0.1, points: 16 });
  b.events.push({
    ...base,
    id: "payment",
    kind: "payment",
    reference: "loan",
    date: "2027-01-10",
    amount: 40000,
  });
  expect(debt()).toMatchObject({ value: 0.1, points: 16 });
  expect(read(b)).toMatchObject({ overdue: true, level: "attention" });
  expect(read(b).components?.find((c) => c.key === "debt")?.points).toBe(0);
});
