import { calendarDay, summarize, type Currency, type Entry } from "../../../shared/finance";
import type { Ledger } from "./ledger";

export type Target = { id: string; version: number };
export type Transaction = Extract<
  Entry,
  { kind: "expense" | "income" | "transfer" | "refund" | "reimbursement" }
>;
export function isTransaction(entry: Entry): entry is Transaction {
  return ["expense", "income", "transfer", "refund", "reimbursement"].includes(entry.kind);
}
export const categories = {
  expense: ["coffee", "food", "transport", "other"],
  income: ["salary", "gift", "bonus", "other"],
} as const;
export function projectActivity(snapshot: ReturnType<Ledger["snapshot"]>, day: string) {
  const { book, history } = snapshot;
  const names = new Map(book.accounts.map((a) => [a.id, a.name]));
  const purchases = new Map(book.events.filter((e) => e.kind === "purchase").map((e) => [e.id, e]));
  const rows = book.events
    .filter(
      (e) =>
        isTransaction(e) ||
        e.kind === "payment" ||
        e.kind === "purchase" ||
        ((e.kind === "stock" || e.kind === "gold") && "account" in e),
    )
    .filter((e) => e.date <= day)
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? "").localeCompare(a.time ?? ""))
    .map((event) => ({
      event,
      id: event.id,
      version: history.get(event.id)!.at(-1)!.version,
      account:
        event.kind === "purchase"
          ? event.credit?.type === "card"
            ? "•••• " + event.credit.last4
            : ""
          : names.get(event.account)!,
      destination:
        event.kind === "transfer"
          ? names.get(event.destination)
          : event.kind === "payment"
            ? purchases.get(event.reference)?.merchant
            : undefined,
    }));
  return { ...snapshot, templates: snapshot.templates.filter(isTransaction), rows, day };
}
export type ActivityData = ReturnType<typeof projectActivity>;
export type Row = ActivityData["rows"][number];
export function activityMonth(
  data: ActivityData,
  month: string,
  currency: Currency,
  include: (row: Row) => boolean = () => true,
) {
  const first = calendarDay(month + "-01");
  const end = new Date(Date.UTC(Number(first.slice(0, 4)), Number(first.slice(5, 7)), 0))
    .toISOString()
    .slice(0, 10);
  const totals = summarize(data.book, end < data.day ? end : data.day, currency);
  const rows = data.rows.filter(
    (row) => row.event.currency === currency && row.event.date.startsWith(month) && include(row),
  );
  const days = new Map<string, Row[]>();
  for (const row of rows) {
    const list = days.get(row.event.date) ?? [];
    list.push(row);
    days.set(row.event.date, list);
  }
  return { rows, days, totals, end };
}
