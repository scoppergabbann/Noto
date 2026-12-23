import { previewGold } from "../src/data/gold";
import { summarize, type Book, type GoldEntry } from "../../shared/finance";
const date = "2027-01-05",
  base = { kind: "gold", currency: "IDR", date, amount: 0 } as const;
const book: Book = {
  accounts: [{ id: "bank", name: "Bank", type: "bank", currency: "IDR" }],
  budgets: [],
  events: [
    { kind: "opening", id: "open", account: "bank", currency: "IDR", amount: 15000000, date },
  ],
};
const report = (...entries: GoldEntry[]) =>
  summarize({ ...book, events: [...book.events, ...entries] }, date, "IDR");
const a = {
  ...base,
  action: "opening",
  id: "a",
  brand: "Antam",
  weightMg: 5000,
  cost: 10000000,
  count: 1,
} as const;
const b = { ...a, id: "b", count: 2, weightMg: 2000, cost: 8200000 };
const q = { ...base, id: "price", action: "rate", brand: "Antam", price: 2500000 } as const;
const sale = {
  ...base,
  id: "sale",
  reference: "b",
  action: "sell",
  count: 1,
  price: 4880000,
  fee: 0,
  amount: 4880000,
} as const;
it("previews cached per-piece quotes, honors brand overrides and restores the automatic value", () => {
  const now = Date.parse(date + "T00:00:00+07:00");
  const cache = {
    currency: "IDR",
    feed: "gold",
    value: 12345678,
    provider: "galeri24",
    symbol: "Antam.5000",
    stale: false,
    sourceAt: now,
    fetchedAt: now,
  } as const;
  expect(previewGold(book, a, date, [cache]).gold.value).toBe(cache.value);
  expect(previewGold(book, a, date, [{ ...cache, stale: true }]).gold.value).toBeNull();
  expect(previewGold(book, b, date, [cache]).gold.value).toBeNull();
  const quote = {
    ...base,
    action: "quote",
    brand: "Antam",
    basis: "piece",
    price: cache.value,
    id: "auto",
    weightMg: 5000,
    provider: "galeri24",
    demoAt: now,
    fetchedAt: now,
  } as const;
  expect(report(a, b, q, quote).gold.value).toBe(22500000);
  const reset = { ...q, id: "reset", price: 0 };
  expect(report(a, q, quote, reset).gold.value).toBe(cache.value);
  expect(report(a, b, q, quote, reset).gold.missing).toBe(1);
});
it("rounds fractional gold once and exhausts remaining basis at the last sale", () => {
  const bar = { ...b, weightMg: 500, cost: 3300001 };
  const edit = {
    ...base,
    id: "fix",
    action: "correct",
    reference: "b",
    brand: "custom:Example",
    weightMg: 250,
    count: 2,
    cost: 1300001,
  } as const;
  expect(report(bar, q).gold.value).toBe(2500000);
  expect(report(bar, q, edit).gold).toMatchObject({ value: null, weightMg: 500, cost: 1300001 });
  const final = { ...sale, id: "last", fee: 10000, amount: sale.amount - 10000 };
  expect(report(bar, sale, final).gold).toMatchObject({ cost: 0, realized: 6449999, held: [] });
  expect(() => report(bar, sale, final, { ...sale, id: "too-many" })).toThrow();
});
it("values existing and linked gold without double counting", () => {
  expect(report(a, q)).toMatchObject({
    cash: 15000000,
    netWorth: 27500000,
    actualSpending: 0,
    monthlyExpense: 0,
    reserve: 0,
    debt: 0,
    cashFlow: 0,
    gold: { unrealized: 2500000 },
  });
  expect(
    report(
      {
        ...base,
        id: "paid",
        action: "buy",
        brand: "Antam",
        weightMg: 5000,
        count: 1,
        price: 10000000,
        amount: 10000000,
        fee: 0,
        account: "bank",
      },
      q,
    ),
  ).toMatchObject({
    cash: 5000000,
    netWorth: 17500000,
    cashFlow: -10000000,
    actualSpending: 0,
    monthlyExpense: 0,
  });
});
it("keeps independent purchase cards and handles partial sales and corrections", () => {
  const r = report(a, b, q, sale);
  expect(r.gold.held).toHaveLength(2);
  expect(r).toMatchObject({
    cash: 15000000,
    gold: { weightMg: 7000, realized: 780000, cost: 14100000 },
  });
  expect(report(b, { ...sale, account: "bank" }).cash).toBe(19880000);
  expect(() => report(b, sale, { ...sale, id: "x", count: 2 })).toThrow();
  expect(
    report(b, sale, { ...base, id: "del", action: "remove", reference: "b" }).gold,
  ).toMatchObject({ realized: 780000, cost: 0, held: [] });
});
