import { summarize, type GoldEntry, type Book } from "../../shared/finance";
const day = "2027-01-01";
const base = { kind: "gold", date: day, currency: "IDR" } as const;
const product = { brand: "Antam", weightMg: 1000 } as const;
const first: GoldEntry = {
  ...base,
  ...product,
  id: "first",
  action: "buy",
  account: "bank",
  price: 990000,
  fee: 10000,
  amount: 1000000,
};
const second: GoldEntry = { ...first, id: "second", price: 1090000, amount: 1100000 };
const quote: GoldEntry = {
  ...base,
  ...product,
  id: "mark",
  action: "quote",
  basis: "piece",
  price: 950000,
  amount: 0,
};
const sale: GoldEntry = {
  ...base,
  id: "sale",
  action: "sell",
  account: "bank",
  reference: "second",
  price: 1200000,
  fee: 5000,
  amount: 1195000,
};
function report(...events: GoldEntry[]) {
  const book: Book = {
    accounts: [{ id: "bank", name: "Bank", type: "bank", currency: "IDR" }],
    events: [
      { kind: "opening", account: "bank", id: "open", date: day, currency: "IDR", amount: 5000000 },
      ...events,
    ],
    budgets: [],
  };
  return summarize(book, "2027-01-31", "IDR");
}
it("values a physical bar at its buyback price without recognizing consumption", () => {
  expect(report()).toMatchObject({
    cash: 5000000,
    netWorth: 5000000,
    actualSpending: 0,
    cashFlow: 0,
  });
  expect(report(first, quote)).toMatchObject({
    cash: 4000000,
    netWorth: 4950000,
    gold: { value: 950000, unrealized: -50000 },
    monthlyExpense: 0,
    actualSpending: 0,
    cashFlow: -1000000,
    investmentOut: 1000000,
    debt: 0,
    reserve: 0,
  });
});
it("sells the selected piece, including its own purchase fees, exactly once", () => {
  const s = report(first, second, quote, sale);
  expect(s.gold).toMatchObject({ realized: 95000, cost: 1000000, weightMg: 1000, value: 950000 });
  expect(s.gold.held.map((p) => p.buy.id)).toEqual(["first"]);
  expect(s.cash).toBe(4095000);
  expect(s.netWorth).toBe(5045000);
  expect(() => report(first, second, sale, { ...sale, id: "again" })).toThrow();
});

it("keeps unpriced inventory and only marks exact brand and denomination matches", () => {
  const half = { ...first, id: "half", weightMg: 500 };
  const other = { ...first, id: "other", brand: "UBS" as const };
  const s = report(first, half, other, quote);
  expect(s.partialValuation).toBe(true);
  expect(s.gold).toMatchObject({
    missing: 2,
    value: null,
    unrealized: null,
    pricedValue: 950000,
    weightMg: 2500,
    cost: 3000000,
  });
  expect(s.gold.held.map((p) => p.value)).toEqual([950000, null, null]);
  expect(s.gold.brands).toMatchObject([
    { brand: "Antam", weightMg: 1500, count: 2, value: null },
    { brand: "UBS", weightMg: 1000, count: 1, value: null },
  ]);
  expect(report(first)).toMatchObject({
    partialValuation: true,
    gold: { value: null, weightMg: 1000 },
  });
});
it("applies dated per-gram rates with half-up rounding, explicit bar prices and gram targets", () => {
  const bar = { ...first, weightMg: 500 };
  const mark = { ...quote, weightMg: 500, basis: "gram" as const, price: 1900001 };
  const update = { ...quote, id: "later", weightMg: 500, price: 1000000, date: "2027-01-15" };
  const goal: GoldEntry = { ...base, id: "target", amount: 0, action: "goal", targetMg: 2500 };
  const future = { ...mark, id: "feb", date: "2027-02-01", price: 3000000 };
  expect(report(bar, mark, future).gold.value).toBe(950001);
  const s = report(bar, update, mark, future, goal);
  expect(s.gold).toMatchObject({ value: 1000000, weightMg: 500, targetMg: 2500 });
  expect(s.gold.marks.get("Antam.500")?.map((q) => q.price)).toEqual([1900001, 1000000]);
  expect(report(bar, update, { ...update, id: "revision", price: 1000100 }).gold.value).toBe(
    1000100,
  );
  expect(s.cashFlow).toBe(-1000000);
});
it("prevents phantom sales, overspending, invalid charges and unencrypted private fields", () => {
  expect(() => report(sale)).toThrow();
  expect(() => report(second, { ...sale, date: "2026-12-31" })).toThrow();
  expect(() => report({ ...first, price: 5000000, amount: 5010000 })).toThrow(
    "Insufficient gold funds",
  );
  expect(() => report({ ...first, weightMg: 0 })).toThrow();
  expect(() => report({ ...first, price: 0 })).toThrow();
  expect(() => report({ ...first, fee: -1 })).toThrow();
  expect(() => report({ ...first, amount: first.amount - 1 })).toThrow();
  expect(() =>
    report({ ...first, location: "synthetic", certificate: "demo" } as GoldEntry),
  ).toThrow("Unsupported gold fields");
  expect(() => report({ ...first, note: "demo" })).toThrow();
});
it("uses the sold piece's cost even if it never had a quote", () => {
  const s = report(second, sale);
  expect(s).toMatchObject({
    cash: 5095000,
    netWorth: 5095000,
    actualSpending: 0,
    monthlyExpense: 0,
    partialValuation: false,
    investmentIn: 1195000,
    investmentOut: 1100000,
  });
  expect(s.gold).toMatchObject({ realized: 95000, weightMg: 0, missing: 0 });
  expect(s.gold.held).toHaveLength(0);
});
