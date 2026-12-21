import { decimal } from "./decimal";
import {
  calendarDay,
  check,
  market,
  money,
  settlement,
  shareValue,
  shareScale,
  summarize,
  lotSize,
  type Book,
  type StockEntry,
  type Currency,
} from "../../../shared/finance";

export function previewStock(book: Book, e: StockEntry, today: string) {
  check(e.kind === "stock" && calendarDay(e.date) <= today, "Invalid recording date");
  if ("account" in e) {
    check(
      book.accounts.some(
        (a) => a.id === e.account && !a.archived && a.type === "rdn" && a.currency === e.currency,
      ),
      "Inactive broker",
    );
    check(
      !book.events.some((x) => x.kind === "opening" && x.account === e.account && x.date > e.date),
      "Before opening",
    );
  }
  return summarize({ ...book, events: [...book.events, e] }, today, e.currency);
}

export type StockDraft = {
  id: string;
  date: string;
  currency: Currency;
  ticker: string;
  action: StockEntry["action"];
  account: string;
  fee: string;
  tax: string;
  fx: string;
  quantity: string;
  lots: boolean;
  price: string;
  index: string;
  note: string;
  target: string;
  sector: string;
  watched: boolean;
};
export function stockEntry(d: StockDraft): StockEntry {
  const { action, currency, account } = d;
  const exchange = market(currency);
  const cash = (s: string) => decimal(s, currency === "USD" ? 2 : 0);
  const base = {
    id: d.id,
    kind: "stock",
    date: d.date,
    exchange,
    currency,
    ticker: d.ticker.trim().toUpperCase(),
    amount: 0,
  } as const;
  switch (action) {
    case "journal":
      return { ...base, action, note: d.note.trim() };
    case "watch":
      return {
        ...base,
        action,
        sector: d.sector.trim(),
        target: d.target ? cash(d.target) : undefined,
        watched: d.watched,
      };
    case "split":
      return { ...base, action, factor: decimal(d.quantity, 0) };
  }
  const fx = currency === "USD" ? decimal(d.fx, 2) : 10000;
  const price = cash(d.price);
  if (action === "quote")
    return { ...base, action, price, fx, indexPoints: d.index ? decimal(d.index, 2) : undefined };
  const fee = cash(d.fee || "0"),
    tax = cash(d.tax || "0");
  const common = { ...base, account, fx, fee, tax };
  if (action === "dividend")
    return { ...common, action, gross: price, amount: settlement(action, price, fee, tax) };
  const units =
    currency === "USD"
      ? decimal(d.quantity, 6)
      : money(decimal(d.quantity, 0) * (d.lots ? lotSize(exchange) : 1) * shareScale);
  return {
    ...common,
    action,
    price,
    units,
    amount: settlement(action, shareValue(units, price), fee, tax),
  };
}
