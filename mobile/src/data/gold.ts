import {
  calendarDay,
  check,
  goldSettlement,
  goldProductKey,
  summarize,
  type Book,
  type GoldEntry,
  type GoldProduct,
} from "../../../shared/finance";
import { eligiblePrice, acceptedPrice } from "./valuation";
import type { Price } from "./market";
import { decimal } from "./decimal";

export function previewGold(book: Book, e: GoldEntry, today: string, cache: Price[] = []) {
  check(
    e.kind === "gold" && e.currency === "IDR" && calendarDay(e.date) <= today,
    "Invalid recording date",
  );
  if (e.action === "sell") {
    // Preserve the cost allocation of every recorded partial sale.
    check(
      !book.events.some(
        (x) =>
          x.kind === "gold" && "reference" in x && x.reference === e.reference && x.date > e.date,
      ),
      "Later inventory entry",
    );
  }
  if ("account" in e) {
    check(
      book.accounts.some(
        (a) => a.id === e.account && !a.archived && a.type !== "asset" && a.currency === "IDR",
      ),
      "Invalid account",
    );
    check(
      !book.events.some((x) => x.kind === "opening" && x.account === e.account && x.date > e.date),
      "Before opening",
    );
  }
  const projected = { ...book, events: [...book.events, e] };
  // Preview only validated quotes that the journal will accept after saving.
  if (cache.length && "brand" in e) {
    const keys = new Set(
      summarize(projected, today, "IDR")
        .gold.held.filter((p) => p.buy.brand === e.brand)
        .map((p) => goldProductKey(p.buy)),
    );
    for (const price of cache) {
      if (
        price.feed === "gold" &&
        price.provider === "galeri24" &&
        keys.has(price.symbol) &&
        eligiblePrice(projected, today, price)
      ) {
        projected.events.push(
          acceptedPrice(projected, today, price, e.id + ".preview." + price.symbol),
        );
      }
    }
  }
  const next = summarize(projected, today, "IDR");
  if (e.action === "buy") check(next.balances.get(e.account)! >= 0, "Insufficient gold funds");
  return next;
}

export type GoldDraft = {
  id: string;
  date: string;
  action: GoldEntry["action"];
  brand: GoldProduct["brand"];
  grams: string;
  account: string;
  reference: string;
  price: string;
  fee: string;
  basis: "gram" | "piece";
};

export function goldEntry(d: GoldDraft): GoldEntry {
  const { id, date, action, account, brand, basis, reference } = d;
  const base = { kind: "gold", id, date, currency: "IDR", amount: 0 } as const;
  if (action === "goal") return { ...base, action, targetMg: decimal(d.grams, 3) };
  if (action === "opening") {
    const rawCost = d.price.trim();
    const cost = rawCost ? decimal(rawCost, 0) : undefined;
    if (cost !== undefined) check(cost > 0, "Invalid gold cost");
    return {
      ...base,
      action,
      brand,
      weightMg: decimal(d.grams, 3),
      ...(cost !== undefined ? { cost } : {}),
    };
  }
  const price = decimal(d.price, 0);
  if (action === "quote")
    return { ...base, action, brand, weightMg: decimal(d.grams, 3), price, basis };
  check(action === "buy" || action === "sell", "Unsupported legacy form");
  const fee = decimal(d.fee || "0", 0);
  const cash = { ...base, account, price, fee, amount: goldSettlement(action, price, fee) };
  if (action === "sell") return { ...cash, action, reference };
  return { ...cash, action, brand, weightMg: decimal(d.grams, 3) };
}
