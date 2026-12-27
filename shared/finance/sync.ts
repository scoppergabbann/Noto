import {
  accountTypes,
  budgetCategories,
  customKey,
  budgetParent,
  validateCategories,
  type CustomCategories,
  calendarDay,
  check,
  key,
  money,
  type Book,
  type Entry,
} from "./model";
import { summarize } from "./summary";

export type Revision = { event: Entry; version: number; state: "posted" | "reversed"; at: string };
export type SyncBook = Omit<Book, "events"> & { history: Revision[]; custom?: CustomCategories };
export type Packet = { device: string; base: number } & (
  | { action: "pull" }
  | { action: "push"; op: string; book: SyncBook }
);
export type Reply =
  | { status: "ok"; revision: number; book?: SyncBook }
  | { status: "conflict" | "revoked" | "invalid" | "unauthorized" };

export function stable(value: unknown): string {
  return JSON.stringify(value, (_, item) => {
    if (typeof item === "number") money(item);
    if (!item || typeof item !== "object" || Array.isArray(item)) return item;
    return Object.fromEntries(
      Object.keys(item)
        .sort()
        .map((k) => [k, item[k]]),
    );
  });
}

function shape(value: object, fields: string[]) {
  check(
    value && !Array.isArray(value) && Object.keys(value).every((k) => fields.includes(k)),
    "Invalid fields",
  );
}
const kinds = [
  "opening",
  "adjustment",
  "income",
  "expense",
  "reimbursement",
  "refund",
  "transfer",
  "allocation",
  "debt",
  "purchase",
  "payment",
  "stock",
  "gold",
  "rate",
];
const currency = (v: string) => v === "IDR" || v === "USD";

// Explicit wire fields keep unrelated local metadata out of the journal.
const eventFields = (
  "id date currency amount note merchant tags time kind account destination reference " +
  "category reason splits fromFund toFund advance fee dueDate plan credit interest releaseReserve " +
  "action exchange ticker mode broker lots averageHundredths units price gross fx tax indexPoints " +
  "factor watched sector target brand weightMg count purchased cost independent basis targetMg " +
  "rate demoAt fetchedAt provider"
).split(" ");
export function validateSyncBook(book: SyncBook) {
  shape(book, ["accounts", "budgets", "history", "custom"]);
  if (book.custom !== undefined) validateCategories(book.custom);
  check(
    Array.isArray(book.accounts) &&
      book.accounts.length &&
      Array.isArray(book.history) &&
      Array.isArray(book.budgets) &&
      book.history.length <= 5000,
    "Invalid book",
  );
  const accounts = new Set<string>();
  for (const a of book.accounts) {
    shape(a, ["id", "name", "currency", "type", "archived"]);
    check(
      !accounts.has(key(a.id)) &&
        currency(a.currency) &&
        key(a.name) &&
        a.type &&
        accountTypes.includes(a.type) &&
        typeof a.archived === "boolean",
      "Invalid account",
    );
    accounts.add(a.id);
  }
  const budgets = new Set<string>();
  for (const b of book.budgets) {
    shape(b, ["category", "currency", "month", "limit"]);
    calendarDay(b.month + "-01");
    const id = [b.category, b.currency, b.month].join("/");
    check(
      !budgets.has(id) &&
        currency(b.currency) &&
        (budgetCategories.some((c) => c === b.category) ||
          (customKey(b.category) && book.custom?.[b.category] && budgetParent(b.category))) &&
        money(b.limit) >= 0,
      "Invalid budget",
    );
    budgets.add(id);
  }
  const latest = new Map<string, Revision>();
  for (const r of book.history) {
    shape(r, ["version", "state", "at", "event"]);
    const e = r.event;
    shape(e, eventFields);
    for (const field of ["note", "merchant", "tags", "time"] as const)
      check(e[field] === undefined || typeof e[field] === "string", "Invalid metadata");
    const validateKey = (category: string | undefined) => {
      if (category?.startsWith("cat:")) {
        const prefix = e.kind === "income" ? "cat:income:" : "cat:expense:";
        check(
          category.startsWith(prefix) && customKey(category) && book.custom?.[category],
          "Unknown category",
        );
      }
    };
    if ("category" in e) validateKey(e.category);
    if ("splits" in e)
      for (const split of e.splits) {
        shape(split, ["category", "amount"]);
        validateKey(split.category);
      }
    if ("credit" in e && e.credit)
      shape(e.credit, ["manual", "type", "last4", "limit", "closing", "due"]);
    if ("plan" in e && e.plan) shape(e.plan, ["first", "count"]);
    if ("fromFund" in e && e.fromFund) shape(e.fromFund, ["goal", "bucket", "account"]);
    if ("toFund" in e && e.toFund) shape(e.toFund, ["goal", "bucket", "account"]);
    const prev = latest.get(key(e.id));
    calendarDay(e.date);
    money(e.amount);
    check(
      typeof r.at === "string" &&
        Number.isFinite(Date.parse(r.at)) &&
        kinds.includes(e.kind) &&
        currency(e.currency) &&
        r.version === (prev?.version ?? 0) + 1 &&
        (r.state === "posted" ||
          (r.state === "reversed" &&
            prev?.state === "posted" &&
            stable(prev.event) === stable(e))) &&
        (!("account" in e) || accounts.has(e.account)) &&
        (!("destination" in e) || accounts.has(e.destination)),
      "Invalid event",
    );
    latest.set(e.id, r);
  }
  const snapshot = {
    accounts: book.accounts,
    budgets: book.budgets,
    events: Array.from(latest.values())
      .filter((r) => r.state === "posted")
      .map((r) => r.event),
  };
  for (const c of ["IDR", "USD"] as const) summarize(snapshot, "9999-12-31", c);
  return snapshot;
}
