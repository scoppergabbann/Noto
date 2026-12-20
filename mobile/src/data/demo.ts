import type { Book, Entry, Fund } from "../../../shared/finance";

export const demoOwner = "noto-demo";
const date = "2027-01-01";
const sources = [
  ["bank-a", "Bank A", 15],
  ["bank-b", "Bank B", 10],
  ["wallet", "E-wallet", 2],
  ["cash", "Cash", 1],
] as const;
const funding: [string, Fund["bucket"], string | null, number][] = [
  ["emergency", "protected", "bank-a", 4],
  ["emergency", "protected", "bank-b", 6],
  ["travel", "protected", "bank-a", 2],
  ["travel", "protected", "wallet", 1],
  ["invest", "protected", "bank-a", 5],
  ["card", "reserve", "bank-b", 2],
  ["daily", "spendable", null, 5],
];

export const demoBook: Book = {
  accounts: sources.map(([id, name]) => ({
    id,
    name,
    currency: "IDR",
    type: id === "cash" ? "cashAccount" : id === "wallet" ? "ewallet" : "bank",
    archived: false,
  })),
  events: [
    ...sources.map(
      ([account, , millions]): Entry => ({
        id: "open-" + account,
        date,
        currency: "IDR",
        kind: "opening",
        account,
        amount: millions * 1_000_000,
      }),
    ),
    { id: "card", kind: "debt", date, currency: "IDR", amount: 2_000_000, dueDate: "2027-02-05" },
    ...funding.map(
      ([goal, bucket, account, millions]): Entry => ({
        id: `fund-${goal}-${account ?? "global"}`,
        date,
        currency: "IDR",
        kind: "allocation",
        toFund: { goal, bucket, account },
        amount: millions * 1_000_000,
      }),
    ),
  ],
  budgets: [{ month: "2027-01", currency: "IDR", category: "food", limit: 1_000_000 }],
};

// Only seed a newly enrolled Explore Demo. Keep the canonical finance fixture independent.
const sample = { currency: "IDR", account: "bank-a" } as const;
export const demoActivity: Entry[] = [
  {
    ...sample,
    id: "extra-pay",
    kind: "income",
    category: "bonus",
    date: "2027-01-26",
    amount: 350_000,
  },
  {
    ...sample,
    id: "market",
    kind: "expense",
    date: "2027-01-28",
    amount: 280_000,
    splits: [{ category: "food", amount: 280_000 }],
  },
  {
    ...sample,
    id: "ride",
    kind: "expense",
    date: "2027-01-29",
    amount: 45_000,
    splits: [{ category: "transport", amount: 45_000 }],
  },
  {
    ...sample,
    id: "cafe",
    kind: "expense",
    date: "2027-01-30",
    amount: 25_000,
    splits: [{ category: "coffee", amount: 25_000 }],
  },
];
