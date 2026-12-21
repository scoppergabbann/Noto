import {
  bookingDay,
  calendarDay,
  check,
  goldProductKey,
  summarize,
  type Book,
  type Entry,
  type RateEntry,
} from "../../../shared/finance";
import type { Price } from "./market";

export function eligiblePrice(book: Book, day: string, p: Price) {
  if (p.stale) return false;
  const sourceDay = bookingDay(new Date(p.sourceAt).toISOString());
  if (sourceDay > day) return false;
  // USD/IDR is quoted in rupiah, but the valuation rate belongs to the USD book.
  const report = summarize(book, day, p.feed === "fx" ? "USD" : p.currency);
  if (p.feed === "fx") {
    const fx = report.stocks.fx;
    return (
      !fx ||
      (fx.source !== "quote" &&
        fx.date <= sourceDay &&
        !(fx.source === "demo" && fx.date === sourceDay && fx.rate === p.value))
    );
  }
  if (p.feed === "gold") {
    const mark = report.gold.marks.get(p.symbol)?.at(-1);
    return (
      report.gold.held.some((i) => goldProductKey(i.buy) === p.symbol && i.buy.date <= sourceDay) &&
      (!mark || (!!mark.demoAt && mark.demoAt < p.sourceAt))
    );
  }
  const item = report.stocks.instruments.find(
    (i) => i.ticker === p.symbol && i.exchange === p.feed,
  );
  if (!item) return false;
  const last = item.prices.at(-1);
  if (item.history.some((e) => e.action === "split" && e.date >= sourceDay)) return false;
  return (
    !last ||
    (last.date <= sourceDay &&
      last.source !== "quote" &&
      !(last.source === "demo" && last.date === sourceDay && last.price === p.value))
  );
}

export function acceptedPrice(book: Book, day: string, p: Price, id: string): Entry {
  check(eligiblePrice(book, day, p), "Price is not applicable");
  const base = {
    id,
    date: bookingDay(new Date(p.sourceAt).toISOString()),
    amount: 0,
    demoAt: p.sourceAt,
    fetchedAt: p.fetchedAt,
  };
  if (p.feed === "fx") return { ...base, kind: "rate", currency: "USD", rate: p.value };
  if (p.feed === "gold") {
    const { brand, weightMg } = summarize(book, day, "IDR").gold.held.find(
      (i) => goldProductKey(i.buy) === p.symbol,
    )!.buy;
    return {
      ...base,
      kind: "gold",
      action: "quote",
      currency: "IDR",
      brand,
      weightMg,
      basis: "piece",
      price: p.value,
    };
  }
  return {
    ...base,
    kind: "stock",
    action: "quote",
    exchange: p.feed,
    ticker: p.symbol,
    price: p.value,
    currency: p.currency,
  };
}

export function manualRate(day: string, date: string, rate: number, id: string): RateEntry {
  check(calendarDay(date) <= day && Number.isSafeInteger(rate) && rate > 0, "Invalid manual rate");
  return { id, kind: "rate", currency: "USD", date, rate, amount: 0 };
}
