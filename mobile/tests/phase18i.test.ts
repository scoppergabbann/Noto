import { type Book, type GoldEntry } from "../../shared/finance";
import { terbilang } from "../src/data/terbilang";
import { idxEntry } from "../src/data/idx";
import { previewStock } from "../src/data/stocks";
import { previewGold } from "../src/data/gold";

it.each([
  [0, "Nol rupiah"],
  [11, "Sebelas rupiah"],
  [101, "Seratus satu rupiah"],
  [1000, "Seribu rupiah"],
  [166500, "Seratus enam puluh enam ribu lima ratus rupiah"],
  [1000000010012, "Satu triliun sepuluh ribu dua belas rupiah"],
  [1001000000, "Satu miliar satu juta rupiah"],
  [1.2, ""],
  [Number.MAX_SAFE_INTEGER + 1, ""],
] as const)("spells %d in Indonesian", (n, expected) => expect(terbilang(n)).toBe(expected));

const date = "2027-01-03",
  today = "2027-01-10";
const book: Book = {
  accounts: [{ id: "bank", type: "bank", currency: "IDR", name: "Bank" }],
  budgets: [],
  events: [
    {
      id: "open",
      kind: "opening",
      currency: "IDR",
      amount: 5000000,
      date: "2027-01-02",
      account: "bank",
    },
  ],
};
const trade = (action: "buy" | "sell" | "dividend" | "add", day: string) =>
  idxEntry({
    action,
    id: action + day,
    date: day,
    broker: "idx:Stockbit",
    ticker: "BBCA",
    lots: 1,
    price: 9000,
    account: action === "add" ? "" : "bank",
  });
it("validates historical IDX settlement dates on the selected broker", () => {
  const buy = trade("buy", date);
  expect(previewStock(book, buy, today).cash).toBe(5000000 - buy.amount);
  const held = { ...book, events: [...book.events, buy] };
  const sell = trade("sell", "2027-01-06");
  expect(previewStock(held, sell, today).stocks.realized).toBe(sell.amount - buy.amount);
  expect(previewStock(held, trade("dividend", "2027-01-05"), today).cash).toBe(
    5009000 - buy.amount,
  );
  for (const invalid of ["2027-01-01", "2027-01-11", "2027-01-32"])
    expect(() => previewStock(book, trade("buy", invalid), today)).toThrow();
  expect(() => previewStock(book, trade("add", date), today)).toThrow();
  expect(() =>
    previewStock({ ...book, events: [...held.events, sell] }, trade("buy", "2027-01-04"), today),
  ).toThrow(/Later position/);
});
it("keeps a gold sale after acquisition and protects recorded cost allocations", () => {
  const buy: GoldEntry = {
    kind: "gold",
    currency: "IDR",
    action: "buy",
    id: "gold",
    brand: "Antam",
    weightMg: 1000,
    price: 2000000,
    amount: 2000000,
    fee: 0,
    account: "bank",
    date,
    count: 2,
  };
  const held = { ...book, events: [...book.events, buy] };
  const sale: GoldEntry = {
    kind: "gold",
    currency: "IDR",
    action: "sell",
    id: "sold",
    reference: "gold",
    date: "2027-01-06",
    price: 1200000,
    amount: 1195000,
    fee: 5000,
    count: 1,
    account: "bank",
  };
  expect(previewGold(held, sale, today)).toMatchObject({
    cash: 4195000,
    gold: { realized: 195000 },
  });
  for (const invalid of ["2027-01-02", "2027-01-11"])
    expect(() => previewGold(held, { ...sale, date: invalid }, today)).toThrow();
  expect(() =>
    previewGold(
      { ...book, events: [...held.events, sale] },
      { ...sale, id: "earlier", date: "2027-01-04" },
      today,
    ),
  ).toThrow(/Later inventory/);
});
