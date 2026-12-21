import { decimal } from "../src/data/decimal";
import { stockEntry, type StockDraft } from "../src/data/stocks";
import {
  comparePrices,
  summarize,
  type Book,
  type Entry,
  type StockEntry,
} from "../../shared/finance";
const date = "2027-01-01";
const base = {
  date,
  kind: "stock",
  exchange: "US",
  currency: "USD",
  ticker: "DEMO",
  account: "broker",
  fx: 1500000,
} as const;
const buy: StockEntry = {
  ...base,
  id: "buy",
  action: "buy",
  units: 2000000,
  price: 1000,
  amount: 2000,
  fee: 0,
  tax: 0,
};
const sell: StockEntry = {
  ...buy,
  id: "sell",
  action: "sell",
  units: 1000000,
  price: 1200,
  amount: 1200,
};
const book: Book = {
  accounts: [{ id: "broker", name: "A", type: "rdn", currency: "USD" }],
  budgets: [],
  events: [{ kind: "opening", id: "open", account: "broker", currency: "USD", date, amount: 5000 }],
};
function report(...events: Entry[]) {
  return summarize({ ...book, events: [...book.events, ...events] }, "2027-01-31", "USD");
}
it("moves RDN cash into equity once without charging consumption or debt", () => {
  expect(report()).toMatchObject({ cash: 5000, netWorth: 5000, cashFlow: 0 });
  expect(report(buy)).toMatchObject({
    cash: 3000,
    netWorth: 5000,
    investmentOut: 2000,
    cashFlow: -2000,
    monthlyExpense: 0,
    actualSpending: 0,
    debt: 0,
    reserve: 0,
  });
  const result = report(buy, sell);
  expect(result).toMatchObject({ cash: 4200, investmentIn: 1200, netWorth: 5400, cashFlow: -800 });
  expect(result.stocks.positions[0]).toMatchObject({
    units: 1000000,
    average: 1000,
    cost: 1000,
    realized: 200,
    unrealized: 200,
    realizedFx: 0,
    unrealizedFx: 0,
  });
});

const symbol = {
  kind: "stock",
  exchange: "US",
  ticker: "DEMO",
  currency: "USD",
  date,
  amount: 0,
} as const;
const quote: StockEntry = { ...symbol, action: "quote", price: 1300, fx: 1650000, id: "mark" };
it("separates FX at disposal and valuation from local price gain and credits net dividends", () => {
  const dividend: StockEntry = {
    ...base,
    action: "dividend",
    id: "div",
    gross: 100,
    tax: 10,
    fee: 2,
    amount: 88,
  };
  const s = report(buy, dividend, { ...sell, fx: 1600000 }, quote);
  expect(s.stocks).toMatchObject({
    realized: 200,
    unrealized: 300,
    realizedFx: 10000,
    unrealizedFx: 15000,
    dividends: 88,
    valueIdr: 214500,
  });
  expect(s).toMatchObject({
    cash: 4288,
    cashIn: 1288,
    cashOut: 2000,
    operatingOut: 0,
    monthlyExpense: 0,
    actualSpending: 0,
    netWorth: 5588,
  });
});
it("pools fractional acquisition costs and releases the residual cent on final sale", () => {
  const half: StockEntry = {
    ...buy,
    id: "half",
    price: 1200,
    units: 500000,
    fee: 4,
    tax: 1,
    amount: 605,
  };
  const sale: StockEntry = { ...sell, price: 1400, fee: 3, tax: 2, amount: 1395 };
  const split: StockEntry = { ...symbol, id: "split", action: "split", factor: 2 };
  const s = report(buy, half, sale, split);
  expect(s.stocks.positions[0]).toMatchObject({
    units: 3000000,
    cost: 1563,
    average: 521,
    realized: 353,
    value: 2100,
    fees: 7,
    taxes: 3,
  });
  const closed = report(buy, half, sale, split, {
    ...sell,
    id: "close",
    units: 3000000,
    amount: 2100,
    price: 700,
  });
  expect(closed.stocks.positions[0]).toMatchObject({
    units: 0,
    cost: 0,
    costIdr: 0,
    average: null,
    realized: 890,
  });
  expect(closed.netWorth).toBe(5890);
});
it("keeps each broker isolated, applies one split to both and rejects overselling", () => {
  const second = { ...buy, account: "second", id: "other", price: 1100, amount: 2200 };
  const both: Book = {
    ...book,
    accounts: [...book.accounts, { id: "second", name: "B", currency: "USD", type: "rdn" }],
    events: [
      ...book.events,
      { kind: "opening", account: "second", currency: "USD", date, id: "b", amount: 2500 },
      buy,
      second,
      { ...symbol, id: "split", action: "split", factor: 2 },
    ],
  };
  const s = summarize(both, date, "USD");
  expect(s.stocks.positions.map((p) => [p.average, p.units])).toEqual([
    [500, 4000000],
    [550, 4000000],
  ]);
  expect(s.netWorth).toBe(7700);
  expect(() =>
    summarize(
      { ...both, events: [...both.events, { ...sell, units: 5000000, amount: 6000 }] },
      date,
      "USD",
    ),
  ).toThrow("Insufficient shares");
  expect(() => report({ ...buy, ticker: "DEMO.JK" })).toThrow();
  expect(() => report({ ...buy, fx: 0 })).toThrow();
  expect(() => report({ ...buy, amount: 2001 })).toThrow();
  expect(() => report({ ...buy, exchange: "IDX" })).toThrow();
  expect(() => report({ ...buy, price: 3000, amount: 6000 })).toThrow("Insufficient RDN");
});
it("tracks targets and journal without cash or fake quotes, compares only paired split-adjusted prices", () => {
  const watch: StockEntry = {
    ...symbol,
    action: "watch",
    sector: "Demo",
    target: 3000,
    watched: true,
    id: "w",
  };
  const journal: StockEntry = { ...symbol, action: "journal", note: "Review", id: "j" };
  expect(report(watch, journal).stocks.instruments[0]).toMatchObject({
    prices: [],
    watched: true,
    target: 3000,
  });
  const end = "2027-01-08";
  const s = report(
    watch,
    journal,
    { ...quote, indexPoints: 10000, price: 1000 },
    { ...symbol, action: "split", id: "sp", factor: 2, date: end },
    { ...quote, indexPoints: 10500, price: 600, date: end, id: "q2" },
  );
  const item = s.stocks.instruments[0];
  expect(item.target).toBe(1500);
  expect(item.history.map((e) => e.action)).toEqual([
    "watch",
    "journal",
    "quote",
    "split",
    "quote",
  ]);
  expect(comparePrices(item.prices, date, end)?.stock).toBeCloseTo(0.2);
  expect(comparePrices(item.prices, date, end)?.index).toBeCloseTo(0.05);
  expect(comparePrices(item.prices, "2027-01-02", end)).toBeNull();
  expect(
    comparePrices(
      report(buy, { ...quote, date: end, indexPoints: 123 }).stocks.instruments[0].prices,
      date,
      end,
    ),
  ).toBeNull();
  expect(s.netWorth).toBe(5000);
});
it("converts IDX lots and US fractional units exactly and refuses ambiguous precision", () => {
  const d: StockDraft = {
    id: "stock",
    currency: "IDR",
    date,
    ticker: "synt",
    account: "rdn",
    action: "buy",
    price: "1250",
    quantity: "2",
    lots: true,
    fee: "500",
    tax: "0",
    fx: "",
    note: "",
    target: "",
    watched: false,
    sector: "",
    index: "",
  };
  const e = stockEntry(d);
  expect(e).toMatchObject({ exchange: "IDX", ticker: "SYNT", units: 200000000, amount: 250500 });
  expect(stockEntry({ ...d, lots: false })).toMatchObject({ units: 2000000, amount: 3000 });
  expect(
    stockEntry({
      ...d,
      currency: "USD",
      price: "10.50",
      quantity: "0,125",
      fee: "",
      fx: "15500.25",
    }),
  ).toMatchObject({ exchange: "US", units: 125000, amount: 131, fx: 1550025 });
  expect(() => stockEntry({ ...d, quantity: "0.2" })).toThrow();
  expect(() => decimal("1.2345", 2)).toThrow();
  expect(() => decimal("0.0000001", 6)).toThrow();
  expect(() => decimal("1e5", 6)).toThrow();
});
