import { summarize, shareScale, type Book, type StockEntry } from "../../shared/finance";
import { previewStock, stockEntry, type StockDraft } from "../src/data/stocks";

const date = "2027-01-31";
const book: Book = {
  accounts: ["a", "b"].map((id) => ({ id, name: id, currency: "IDR", type: "rdn" })),
  events: [],
  budgets: [],
};
const draft: StockDraft = {
  id: "first",
  date,
  action: "holding",
  ticker: "synt",
  currency: "IDR",
  account: "a",
  quantity: "2",
  lots: true,
  price: "1250,50",
  tax: "",
  fee: "",
  index: "",
  fx: "",
  target: "",
  sector: "",
  watched: false,
  note: "",
};
const record = (changes: Partial<StockDraft> = {}) => stockEntry({ ...draft, ...changes });
const report = (...events: StockEntry[]) => summarize({ ...book, events }, date, "IDR");
it("books existing IDX lots at cost without fabricating a quote or moving RDN cash", () => {
  const s = report(record());
  expect(s).toMatchObject({
    cash: 0,
    netWorth: 250100,
    investmentIn: 0,
    investmentOut: 0,
    cashFlow: 0,
    actualSpending: 0,
    monthlyExpense: 0,
  });
  expect(s.stocks.positions[0]).toMatchObject({
    units: 200 * shareScale,
    cost: 250100,
    priced: false,
  });
  expect(s.stocks.instruments[0].prices).toEqual([]);
});
it("keeps costs separate across brokers, uses one quote and settles a partial sale once", () => {
  const first = record();
  const second = record({ id: "second", account: "b", price: "1500", quantity: "1" });
  const quote = record({ action: "quote", id: "quote", price: "1400" });
  const s = report(first, second, quote);
  expect(s.stocks.positions.map((p) => p.unrealized)).toEqual([29900, -10000]);
  expect(s.netWorth).toBe(420000);
  const sold = report(
    first,
    second,
    quote,
    record({ id: "sale", action: "sell", quantity: "1", price: "1400", fee: "100" }),
  );
  expect(sold.cash).toBe(139900);
  expect(sold.stocks.positions[0]).toMatchObject({ cost: 125050, realized: 14850 });
  expect(sold.stocks.positions[1].cost).toBe(150000);
});
it("rejects duplicate initial positions, inactive brokers, invalid lots and invalid averages", () => {
  expect(() => report(record(), record({ id: "again" }))).toThrow();
  const trade = record({ action: "buy", price: "1200" });
  expect(() =>
    previewStock(
      { ...book, events: [trade] },
      record({ id: "backdated", date: "2027-01-01" }),
      date,
    ),
  ).toThrow("Position already recorded");
  for (const change of [
    { quantity: "0" },
    { quantity: "1.5" },
    { price: "0" },
    { price: "1,234" },
    { currency: "USD" as const },
    { account: "missing" },
  ])
    expect(() => report(record(change))).toThrow();
  expect(() =>
    previewStock(
      { ...book, accounts: book.accounts.map((a) => ({ ...a, archived: true })) },
      record(),
      date,
    ),
  ).toThrow();
  expect(() => report({ ...record(), amount: 1 })).toThrow();
});
