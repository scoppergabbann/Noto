import { monthDay } from "./billing";
import { calendarDay, check, key, money, type Book, type Currency, type Entry } from "./model";

export type Rule = {
  id: string;
  name: string;
  first: string;
  frequency: "daily" | "weekly" | "monthly";
  mode: "confirm" | "auto";
  kind: "income" | "expense";
  currency: Currency;
  account: string;
  amount: number;
  category: string;
};
export function shiftDay(date: string, days: number) {
  return calendarDay(
    new Date(Date.parse(calendarDay(date)) + days * 86400000).toISOString().slice(0, 10),
  );
}
export function advance(rule: Rule, date: string) {
  return rule.frequency === "monthly"
    ? monthDay(date, 1, Number(rule.first.slice(-2)))
    : shiftDay(date, rule.frequency === "weekly" ? 7 : 1);
}
export function validateRule(book: Book, r: Rule) {
  check(
    /^[\w-]{1,64}$/.test(key(r.id)) && key(r.name.trim()).length <= 60 && r.name === r.name.trim(),
    "Invalid schedule",
  );
  check(
    calendarDay(r.first) < "9999-01-01" &&
      ["daily", "weekly", "monthly"].includes(r.frequency) &&
      ["auto", "confirm"].includes(r.mode),
    "Invalid timing",
  );
  check(
    (r.kind === "income" || r.kind === "expense") && key(r.category) && money(r.amount) > 0,
    "Invalid scheduled amount",
  );
  check(
    book.accounts.some(
      (a) => a.id === r.account && a.currency === r.currency && !a.archived && a.type !== "asset",
    ),
    "Inactive account",
  );
  check(
    !book.events.some((e) => e.kind === "opening" && e.account === r.account && e.date > r.first),
    "Before opening",
  );
}
export function occurrence(r: Rule, date: string): Entry {
  const common = {
    id: "repeat." + r.id + "." + calendarDay(date),
    account: r.account,
    date,
    amount: r.amount,
    currency: r.currency,
    merchant: r.name,
  };
  return r.kind === "income"
    ? { ...common, kind: "income", category: r.category }
    : { ...common, kind: "expense", splits: [{ category: r.category, amount: r.amount }] };
}
export function similar(a: Entry, b: Entry) {
  return (
    (a.kind === "income" || a.kind === "expense") &&
    a.kind === b.kind &&
    a.account === b.account &&
    a.currency === b.currency &&
    a.amount === b.amount
  );
}
// A plausible manual match needs a decision. Never infer a second purchase from a timer.
export function candidate(book: Book, r: Rule, date: string) {
  const planned = occurrence(r, date);
  return book.events.find((e) => {
    if (!similar(planned, e)) return false;
    const sameName = e.merchant?.trim().toLowerCase() === r.name.toLowerCase();
    if (e.id.startsWith("repeat.")) return e.date === date && sameName;
    if (date === e.date) return true;
    if (r.frequency === "monthly")
      return (
        e.date.slice(0, 7) === date.slice(0, 7) ||
        (sameName && Math.abs(Date.parse(e.date) - Date.parse(date)) <= 3 * 86400000)
      );
    return (
      r.frequency === "weekly" && Math.abs(Date.parse(e.date) - Date.parse(date)) <= 3 * 86400000
    );
  });
}
