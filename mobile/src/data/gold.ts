import {
  calendarDay,
  check,
  goldSettlement,
  summarize,
  type Book,
  type GoldEntry,
  type GoldProduct,
} from "../../../shared/finance";
import { decimal } from "./decimal";

export function previewGold(book: Book, e: GoldEntry, today: string) {
  check(
    e.kind === "gold" && e.currency === "IDR" && calendarDay(e.date) <= today,
    "Invalid recording date",
  );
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
  const next = summarize({ ...book, events: [...book.events, e] }, today, "IDR");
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
  const price = decimal(d.price, 0);
  if (action === "quote")
    return { ...base, action, brand, weightMg: decimal(d.grams, 3), price, basis };
  const fee = decimal(d.fee || "0", 0);
  const cash = { ...base, account, price, fee, amount: goldSettlement(action, price, fee) };
  if (action === "sell") return { ...cash, action, reference };
  return { ...cash, action, brand, weightMg: decimal(d.grams, 3) };
}
