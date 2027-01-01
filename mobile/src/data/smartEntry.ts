import type { Book, Currency } from "../../../shared/finance";

type History = Book["events"];
type Draft = {
  kind: string;
  currency: Currency;
  merchant: string;
  account?: string;
  destination?: string;
  amount: number;
  date: string;
};
const normalize = (s = "") => s.trim().toLowerCase().replace(/\s+/g, " ");

function winner(counts: Map<string, number>) {
  let max = 0,
    best: string | undefined;
  for (const [key, n] of counts) {
    if (n > max) {
      max = n;
      best = key;
    } else if (n === max) best = undefined;
  }
  return best;
}

export function suggestEntry(
  events: History,
  draft: Pick<Draft, "kind" | "currency" | "merchant">,
  categories: readonly string[],
  accounts: readonly string[],
) {
  const merchant = normalize(draft.merchant);
  const cats = new Map<string, number>(),
    banks = new Map<string, number>();
  if (!merchant || merchant.length >= 2)
    for (const e of events) {
      if (
        (e.kind !== "income" && e.kind !== "expense") ||
        e.kind !== draft.kind ||
        e.currency !== draft.currency ||
        (merchant && normalize(e.merchant) !== merchant)
      )
        continue;
      const key =
        e.kind === "income" ? e.category : e.splits.length === 1 ? e.splits[0].category : undefined;
      if (merchant && key && categories.includes(key)) cats.set(key, (cats.get(key) ?? 0) + 1);
      if (accounts.includes(e.account)) banks.set(e.account, (banks.get(e.account) ?? 0) + 1);
    }
  const account = winner(banks);
  return {
    category: winner(cats),
    account: account && (merchant || banks.get(account)! >= 2) ? account : undefined,
  };
}

export function possibleDuplicate(events: History, draft: Draft) {
  return events.some((e) => {
    if (
      e.kind !== draft.kind ||
      e.currency !== draft.currency ||
      e.date !== draft.date ||
      e.amount !== draft.amount
    )
      return false;
    if (e.kind === "transfer")
      return e.account === draft.account && e.destination === draft.destination;
    return (
      (e.kind === "income" || e.kind === "expense") &&
      e.account === draft.account &&
      normalize(e.merchant) === normalize(draft.merchant)
    );
  });
}
