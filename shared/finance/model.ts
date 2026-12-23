export type Currency = "IDR" | "USD";
export const accountTypes = ["bank", "cashAccount", "ewallet", "rdn", "asset"] as const;
export type AccountType = (typeof accountTypes)[number];
export type Account = {
  id: string;
  name: string;
  currency: Currency;
  type?: AccountType;
  archived?: boolean;
};
export const subcategories = {
  coffee: ["cafe", "beans"],
  food: ["groceries", "dining"],
  transport: ["fuel", "transit"],
  other: ["health", "leisure"],
} as const;
export type ExpenseCategory = keyof typeof subcategories;
export const expenseCategories = Object.keys(subcategories) as ExpenseCategory[];
export const budgetCategories = [
  ...expenseCategories.flatMap((c) => [c, ...subcategories[c]]),
  "fees",
  "interest",
] as const;
export function parentCategory(category: string) {
  return expenseCategories.find(
    (c) => c === category || subcategories[c].some((child) => child === category),
  );
}
export type Budget = { month: string; category: string; currency: Currency; limit: number };
export type Fund = {
  goal: string;
  bucket: "protected" | "reserve" | "spendable";
  // A null source draws from the remaining capacity of all accounts.
  account: string | null;
};
export type Plan = { first: string; count: number };
export type Credit = {
  manual?: boolean;
} & (
  | { type: "card"; last4: string; limit: number; closing: number; due: number }
  | { type: "mortgage" | "vehicle" | "payLater" | "otherLoan" }
);
export type Split = { category: string; amount: number };

export type Exchange = "IDX" | "US";
type Settlement = ({ account: string; broker?: string } | { broker: string }) & {
  fee: number;
  tax: number;
  fx: number;
};
// demoAt is the source timestamp in existing v8 journals. No provider means a simulation.
export type DemoPrice = { demoAt: number; fetchedAt: number; provider?: "yahoo" | "galeri24" };
type StockOperation = { kind: "stock"; exchange: Exchange; ticker: string } & (
  | {
      action: "holding";
      mode?: "add" | "edit" | "remove";
      broker: string;
      lots: number;
      averageHundredths: number;
    }
  | (Settlement & { action: "buy" | "sell"; units: number; price: number })
  | (Settlement & { action: "dividend"; gross: number })
  | { action: "quote"; price: number; fx: number; indexPoints?: number }
  | ({ action: "quote"; price: number; indexPoints?: never } & DemoPrice)
  | { action: "split"; factor: number }
  | { action: "watch"; watched: boolean; sector: string; target?: number }
  | { action: "journal"; note: string }
);

export const goldBrands = [
  "Antam",
  "UBS",
  "Pegadaian",
  "Toko Emas Gadjah",
  "Galeri24",
  "Hartadinata",
] as const;
export type GoldProduct = {
  brand: (typeof goldBrands)[number] | `custom:${string}`;
  weightMg: number;
};
type Batch = GoldProduct & { count?: number; purchased?: string };
type GoldOperation = { kind: "gold"; currency: "IDR" } & (
  | ({ action: "buy"; account: string; price: number; fee: number } & Batch)
  | ({ action: "opening"; cost?: number; independent?: true } & Batch)
  | ({ action: "sell"; reference: string; price: number; fee: number } & (
      | { account: string; count?: number }
      | { count: number }
    ))
  | ({ action: "correct"; reference: string; cost: number; count: number } & Batch)
  | { action: "remove"; reference: string }
  | { action: "rate"; brand: GoldProduct["brand"]; price: number }
  | ({ action: "quote"; basis: "gram" | "piece"; price: number } & GoldProduct & Partial<DemoPrice>)
  | { action: "goal"; targetMg: number }
);

type Operation =
  | ({ kind: "rate"; currency: "USD"; rate: number } & Partial<DemoPrice>)
  | GoldOperation
  | StockOperation
  | { kind: "opening"; account: string }
  | { kind: "income"; account: string; category?: string }
  | { kind: "adjustment"; account: string; reason: string }
  | { kind: "expense"; account: string; splits: Split[]; fromFund?: Fund; advance?: number }
  | { kind: "reimbursement"; account: string; reference: string }
  | { kind: "refund"; account: string; reference: string; category: string }
  | { kind: "transfer"; account: string; destination: string; fee?: number; fromFund?: Fund }
  | { kind: "allocation"; fromFund?: Fund; toFund?: Fund }
  | { kind: "debt"; dueDate?: string }
  | { kind: "purchase"; category: string; plan?: Plan; credit?: Credit }
  | {
      kind: "payment";
      account: string;
      reference: string;
      interest?: number;
      releaseReserve?: boolean;
      fee?: number;
      fromFund?: Fund;
    };

// Dates are calendar days in the owner's book. Amounts are whole IDR or USD cents.
export type Entry = {
  id: string;
  date: string;
  currency: Currency;
  amount: number;
  note?: string;
  merchant?: string;
  tags?: string;
  time?: string;
} & Operation;

export type RateEntry = Extract<Entry, { kind: "rate" }>;
export function validateObservation(e: Partial<DemoPrice> & { date: string }) {
  if (e.provider !== undefined) {
    check(
      "kind" in e &&
        ((e.kind === "stock" &&
          e.provider === "yahoo" &&
          "exchange" in e &&
          e.exchange === "IDX") ||
          (e.kind === "gold" && e.provider === "galeri24")) &&
        e.demoAt !== undefined &&
        e.fetchedAt !== undefined &&
        e.demoAt <= e.fetchedAt,
      "Invalid price provider",
    );
  }
  if (e.demoAt === undefined && e.fetchedAt === undefined) return;
  check(
    money(e.demoAt!) > 0 &&
      money(e.fetchedAt!) > 0 &&
      bookingDay(new Date(e.demoAt!).toISOString()) === e.date,
    "Invalid price timestamp",
  );
}
export type GoldEntry = Extract<Entry, { kind: "gold" }>;
export type StockEntry = Extract<Entry, { kind: "stock" }>;
export type CreditEntry = Extract<Entry, { kind: "payment" | "purchase" }>;

export type Book = { accounts: Account[]; events: Entry[]; budgets: Budget[] };

export function check(valid: unknown, message: string): asserts valid {
  if (!valid) throw new Error(message);
}

export function key(value: string) {
  check(
    typeof value === "string" && value.trim().length > 0 && !value.includes("\0"),
    "Invalid identifier",
  );
  return value;
}

export function money(value: number) {
  check(Number.isSafeInteger(value), "Expected safe integer minor units");
  return value;
}

export function increase(map: Map<string, number>, id: string, amount: number) {
  map.set(key(id), money((map.get(id) ?? 0) + amount));
}

export function calendarDay(day: string) {
  check(
    /^\d{4}-\d\d-\d\d$/.test(day) &&
      day >= "1000-01-01" &&
      Number.isFinite(Date.parse(day)) &&
      new Date(day).toISOString().slice(0, 10) === day,
    "Invalid calendar day",
  );
  return day;
}

export function bookingDay(instant: string) {
  check(
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(instant),
    "An instant with an explicit offset is required",
  );
  calendarDay(instant.slice(0, 10));
  const date = new Date(instant);
  check(Number.isFinite(date.valueOf()), "Invalid instant");
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (name: string) => parts.find((p) => p.type === name)!.value;
  return calendarDay([part("year"), part("month"), part("day")].join("-"));
}

export function installmentPlan(amount: number, { first, count }: Plan) {
  calendarDay(first);
  check(
    Number.isInteger(count) && count > 0 && count <= 1200 && money(amount) >= count,
    "Invalid installment plan",
  );
  const [year, month, day] = first.split("-").map(Number);
  const remainder = amount % count;
  const regular = (amount - remainder) / count;
  return Array.from({ length: count }, (_, i) => {
    const lastDay = new Date(Date.UTC(year, month + i, 0)).getUTCDate();
    const due = new Date(Date.UTC(year, month - 1 + i, Math.min(day, lastDay))).toISOString();
    return {
      date: calendarDay(due.slice(0, 10)),
      amount: i === count - 1 ? regular + remainder : regular,
    };
  });
}
