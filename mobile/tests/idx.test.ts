import { summarize, type Book, type StockEntry } from "../../shared/finance";
import { idxEntry } from "../src/data/idx";
const date = "2027-01-01";
const initial: Book = {
  accounts: [{ id: "bank", name: "Bank", type: "bank", currency: "IDR" }],
  budgets: [],
  events: [
    { id: "open", date, kind: "opening", account: "bank", currency: "IDR", amount: 15000000 },
  ],
};
function order(
  action: "add" | "edit" | "remove" | "buy" | "sell" | "dividend",
  lots: number,
  price: number,
  broker = "idx:Stockbit",
  account = "",
) {
  return idxEntry({
    action,
    id: action + broker,
    date,
    ticker: "BBCA",
    broker,
    lots,
    price,
    account,
  });
}
it("rounds fees half up and leaves no residual cost after partial sales", () => {
  const a = order("buy", 3, 9001);
  const b = order("sell", 1, 9751);
  const c = { ...order("sell", 2, 9751), id: "last" };
  expect(order("buy", 1, 9010).amount).toBe(902352);
  expect(report(a, b, c).stocks).toMatchObject({
    cost: 0,
    realized: b.amount + c.amount - a.amount,
  });
  expect(() => report(a, order("add", 1, 8000))).toThrow();
  expect(() => report(order("buy", 50, 9000, "idx:Stockbit", "bank"))).toThrow();
  expect(() => report({ ...a, amount: a.amount + 1 })).toThrow();
});
const report = (...entries: StockEntry[]) =>
  summarize({ ...initial, events: [...initial.events, ...entries] }, date, "IDR");
it("settles an independent round trip exactly once without moving money", () => {
  const buy = order("buy", 10, 9000),
    sell = order("sell", 10, 9750);
  expect([buy.amount, sell.amount]).toEqual([9013500, 9725625]);
  expect(report(buy, sell)).toMatchObject({
    cash: 15000000,
    debt: 0,
    reserve: 0,
    netWorth: 15000000,
    actualSpending: 0,
    monthlyExpense: 0,
    cashFlow: 0,
    stocks: { cost: 0, realized: 712125 },
  });
  expect(() => report(buy, buy)).toThrow();
  expect(() => report(buy, order("sell", 11, 9750))).toThrow();
});
it("keeps broker basis separate and corrections preserve realized gains and dividends", () => {
  const a = order("add", 6, 8800),
    b = order("add", 4, 9300, "idx:Ajaib");
  const quote: StockEntry = {
    id: "q",
    kind: "stock",
    action: "quote",
    date,
    ticker: "BBCA",
    exchange: "IDX",
    currency: "IDR",
    amount: 0,
    price: 9750,
    fx: 10000,
  };
  const div = order("dividend", 0, 85000);
  const drop = order("remove", 0, 0);
  expect(report(a, b, quote).stocks).toMatchObject({ cost: 9000000, value: 9750000 });
  expect(report(a, b, quote, div, drop)).toMatchObject({
    cash: 15000000,
    stocks: { value: 3900000, cost: 3720000, dividends: 85000 },
  });
  expect(report(a, order("sell", 2, 9750), div, order("edit", 3, 8900), drop).stocks).toMatchObject(
    { cost: 0, realized: 185125, dividends: 85000 },
  );
});
it("posts only the linked settlements", () => {
  const linked = (a: "buy" | "sell" | "dividend", p: number) =>
    order(a, 10, p, "idx:Ajaib", "bank");
  expect(
    report(linked("buy", 9000), linked("dividend", 10000), linked("sell", 9750)),
  ).toMatchObject({ cash: 15722125, cashFlow: 722125, actualSpending: 0, monthlyExpense: 0 });
});
