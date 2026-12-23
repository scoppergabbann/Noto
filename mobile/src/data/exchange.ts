import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import { sha256 } from "@noble/hashes/sha2.js";
import {
  calendarDay,
  check,
  money,
  monthlyInsights,
  type Book,
  type Currency,
  type Entry,
} from "../../../shared/finance";
import { categories } from "./activity";
import { readBook, writeRevision, validateBook } from "./ledger";
import { atomic, type Database } from "./schema";
import { type table } from "./workbook";

export const fields = [
  "date",
  "kind",
  "currency",
  "amount",
  "account",
  "category",
  "merchant",
] as const;
export type Mapping = Record<(typeof fields)[number], number>;
export type Grid = ReturnType<typeof table>;
export function initialMapping(headers: string[]): Mapping {
  return Object.fromEntries(
    fields.map((k) => [k, headers.findIndex((h) => h.trim().toLowerCase() === k)]),
  ) as Mapping;
}
function units(text: string, currency: Currency) {
  check((currency === "IDR" ? /^\d+$/ : /^\d+(\.\d{1,2})?$/).test(text), "invalidAmount");
  const [whole, part = ""] = text.split(".");
  const n = money(Number(currency === "USD" ? whole + part.padEnd(2, "0") : whole));
  check(n > 0, "invalidAmount");
  return n;
}
export function previewImport(
  grid: Grid,
  map: Mapping,
  book: Book,
  today: string,
  known = new Set<string>(),
) {
  const selected = fields.map((k) => map[k]).filter((n) => n >= 0);
  check(
    selected.length === new Set(selected).size &&
      fields.slice(0, 6).every((k) => map[k] >= 0 && map[k] < grid.headers.length),
    "Mapping required",
  );
  const accounts = book.accounts.filter((a) => !a.archived && a.type !== "asset");
  const entries: Entry[] = [];
  const errors: { row: number; reason: string }[] = [];
  const duplicates: number[] = [];
  const seen = new Set<string>(known);
  for (const [index, row] of grid.rows.entries()) {
    try {
      check(!row.some((s) => s.includes("\u0000")) && row.length <= grid.headers.length, "badRow");
      const get = (k: (typeof fields)[number]) => (row[map[k]] ?? "").trim();
      const raw = get("date");
      const date = /^\d{5}$/.test(raw)
        ? new Date((Number(raw) - 25569) * 86400000).toISOString().slice(0, 10)
        : raw;
      check(calendarDay(date) <= today, "badDate");
      const kind = get("kind").toLowerCase(),
        currency = get("currency").toUpperCase();
      check(kind === "income" || kind === "expense", "badKind");
      check(currency === "IDR" || currency === "USD", "badCurrency");
      const matches = accounts.filter(
        (a) => a.currency === currency && [a.name, a.id].includes(get("account")),
      );
      check(matches.length === 1, "badAccount");
      const account = matches[0].id;
      check(
        !book.events.some((e) => e.kind === "opening" && e.account === account && e.date > date),
        "badDate",
      );
      const amount = units(get("amount"), currency);
      const category = get("category").toLowerCase(),
        merchant = get("merchant");
      check(
        categories[kind].some((c) => c === category),
        "badCategory",
      );
      check(merchant.length <= 60, "badRow");
      const signature = JSON.stringify([
        date,
        kind,
        currency,
        amount,
        account,
        category,
        merchant.toLowerCase(),
      ]);
      const id = "import." + bytesToHex(sha256(utf8ToBytes(signature)));
      const prior = book.events.some(
        (e) =>
          e.id === id ||
          ((e.kind === "income" || e.kind === "expense") &&
            e.kind === kind &&
            e.date === date &&
            e.currency === currency &&
            e.amount === amount &&
            e.account === account &&
            (e.merchant ?? "").trim().toLowerCase() === merchant.toLowerCase() &&
            (e.kind === "income"
              ? e.category === category
              : e.splits.some((s) => s.category === category))),
      );
      if (seen.has(id) || prior) {
        duplicates.push(index + 2);
        continue;
      }
      seen.add(id);
      const common = {
        id,
        date,
        currency: currency as Currency,
        amount,
        account,
        merchant: merchant || undefined,
      };
      entries.push(
        kind === "income"
          ? { ...common, kind, category }
          : { ...common, kind, splits: [{ amount, category }] },
      );
    } catch (e) {
      errors.push({ row: index + 2, reason: e instanceof Error ? e.message : "badRow" });
    }
  }
  return { entries, errors, duplicates };
}
export function importRows(
  db: Database,
  owner: string,
  grid: Grid,
  map: Mapping,
  today: string,
  expected: string,
) {
  return atomic(db, () => {
    const book = readBook(db, owner);
    const result = previewImport(grid, map, book, today, imported(db, owner));
    check(!result.errors.length && fingerprint(result) === expected, "Review required");
    for (const e of result.entries) writeRevision(db, owner, e, 1, "posted");
    validateBook(readBook(db, owner));
    return result.entries.length;
  });
}
export function imported(db: Database, owner: string) {
  return new Set(
    db
      .getAllSync<{
        event_id: string;
      }>("SELECT DISTINCT event_id FROM journal WHERE owner=? AND event_id LIKE 'import.%'", owner)
      .map((r) => r.event_id),
  );
}
export function fingerprint(result: ReturnType<typeof previewImport>) {
  return bytesToHex(sha256(utf8ToBytes(JSON.stringify(result))));
}
export function exportRows(book: Book, day: string, currency: Currency) {
  const data = monthlyInsights(book, day.slice(0, 7), day, currency);
  const display = (n: number) =>
    currency === "IDR"
      ? String(n)
      : (n < 0 ? "-" : "") +
        Math.trunc(Math.abs(n) / 100) +
        "." +
        String(Math.abs(n) % 100).padStart(2, "0");
  const events = new Map(book.events.map((e) => [e.id, e]));
  const accounts = new Map(book.accounts.map((a) => [a.id, a.name]));
  return [
    ["Noto Demo", data.month, currency, day],
    ["Actual Spending", display(data.actualSpending)],
    ["Monthly Expense", display(data.monthlyExpense)],
    ["Cash in", display(data.cashIn)],
    ["Cash out", display(data.cashOut)],
    ["Net cash flow", display(data.cashFlow)],
    ["Net worth", display(data.netWorth), data.partialValuation ? "Partial" : ""],
    ["Date", "Metric", "Amount", "Category", "Account", "Merchant", "Reference"],
    ...data.lines.map((l) => {
      const source = events.get(l.id)!;
      return [
        l.date,
        l.metric,
        display(l.amount),
        l.category,
        "account" in source ? (accounts.get(source.account) ?? "") : "",
        source.merchant ?? "",
        l.id,
      ];
    }),
  ];
}
