import { money, summarize, budgetParent, type Book } from "../../../shared/finance";

export function monthlyBudget(current: Book["budgets"], spent: ReadonlyMap<string, number>) {
  const limits = current.filter(
    (b) => !current.some((p) => p !== b && p.category === budgetParent(b.category)),
  );
  return limits.length
    ? {
        limit: limits.reduce((sum, b) => money(sum + b.limit), 0),
        used: limits.reduce((sum, b) => money(sum + (spent.get(b.category) ?? 0)), 0),
        categories: limits.map((b) => b.category),
      }
    : null;
}

// Project only after the session has authorized access to this owner's book.
export function projectHome(book: Book, day: string) {
  const summary = summarize(book, day, "IDR");
  const {
    cash,
    cashIn,
    available,
    netWorth,
    debt,
    free,
    reserve,
    spendable,
    protected: protectedFunds,
  } = summary;
  const budget = monthlyBudget(
    book.budgets.filter((b) => b.currency === "IDR" && b.month === day.slice(0, 7)),
    summary.budgetSpent,
  );
  const names = new Map(book.accounts.map((a) => [a.id, a.name]));
  const accounts = [...summary.balances]
    .filter(([id]) => book.accounts.find((a) => a.id === id)?.type !== "asset")
    .map(([id, balance]) => ({
      id,
      balance,
      name: names.get(id)!,
    }));
  return {
    day,
    cash,
    cashIn,
    available,
    netWorth,
    otherAssets: summary.otherAssets,
    stock: summary.stocks.value,
    wallet: summary,
    receivable: summary.receivable,
    debt,
    free,
    reserve,
    spendable,
    protectedFunds,
    accounts,
    budget,
    bill: summary.nextBill,
    investmentAllocation: summary.goals.get("invest") ?? null,
  };
}
