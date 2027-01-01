import {
  calendarDay,
  check,
  money,
  summarize,
  type Book,
  type Currency,
} from "../../../shared/finance";

export function dailyBudget(limit: number, used: number, day: string) {
  const date = new Date(calendarDay(day));
  const today = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  const days = date.getUTCDate() - today + 1;
  return Math.floor(Math.max(0, limit - Math.max(0, used)) / days);
}

export function budgetPercent(used: number, limit: number) {
  if (limit <= 0) return 0;
  const rounded = Math.round((used / limit) * 100);
  if (used >= limit) return Math.max(100, rounded);
  return Math.min(used < limit - Math.floor(limit / 5) ? 79 : 99, rounded);
}

function previousEnd(month: string, offset = 1) {
  const d = new Date(calendarDay(month + "-01"));
  d.setUTCMonth(d.getUTCMonth() + 1 - offset, 0);
  return d.toISOString().slice(0, 10);
}

export function spendingHistory(book: Book, currency: Currency, month: string, day: string) {
  const start = month < day.slice(0, 7) ? month : day.slice(0, 7);
  const months: Map<string, number>[] = [];
  for (let i = 1; i <= 3; i++) {
    const end = previousEnd(start, i);
    if (
      !book.events.some(
        (e) => e.currency === currency && e.kind !== "rate" && e.date <= end.slice(0, 7) + "-01",
      )
    )
      break;
    months.push(summarize(book, end, currency).budgetSpent);
  }
  return months;
}

export function suggestedLimit(history: Map<string, number>[], category: string) {
  if (!history.length) return 0;
  const values = history.map((m) => Math.max(0, m.get(category) ?? 0));
  const n = values.length;
  return money(
    values.reduce((sum, v) => sum + Math.floor(v / n), 0) +
      Math.round(values.reduce((sum, v) => sum + (v % n), 0) / n),
  );
}

export type CopyRow = { category: string; base: number; carry: number };
export type BudgetCopy = {
  action: "copyBudgets";
  month: string;
  currency: Currency;
  rollover: boolean;
  rows: CopyRow[];
};

export function copyRows(
  book: Book,
  month: string,
  currency: Currency,
  day: string,
  rollover: boolean,
) {
  const end = previousEnd(month);
  check(!rollover || end < day, "Month still open");
  const prior = book.budgets.filter(
    (b) => b.currency === currency && b.month === end.slice(0, 7) && b.limit > 0,
  );
  const existing = new Set(
    book.budgets.filter((b) => b.currency === currency && b.month === month).map((b) => b.category),
  );
  const spent = rollover && prior.length ? summarize(book, end, currency).budgetSpent : undefined;
  return prior
    .filter((b) => !existing.has(b.category))
    .map(({ category, limit }) => ({
      category,
      base: limit,
      carry: spent ? Math.max(0, limit - Math.max(0, spent.get(category) ?? 0)) : 0,
    }));
}
