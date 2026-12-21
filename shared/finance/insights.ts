import { monthDay } from "./billing";
import { creditReport } from "./credit";
import { calendarDay, check, increase, money, type Book, type Currency } from "./model";
import { summarize, type Contribution, type Metric } from "./summary";

function categories(lines: Contribution[], metric: Metric) {
  const totals = new Map<string, number>();
  for (const line of lines)
    if (line.metric === metric) increase(totals, line.category, line.amount);
  return Array.from(totals, ([category, amount]) => ({ category, amount })).sort(
    (a, b) => b.amount - a.amount,
  );
}

function coverage(book: Book, currency: Currency, start: string, asOf: string) {
  let first: string | null = null;
  for (const e of book.events) {
    if (e.currency !== currency || e.date > asOf || e.kind === "rate") continue;
    if (!first || first > e.date) first = e.date;
  }
  return first && first < start ? start : first;
}

function rate(income: number, expense: number) {
  return income > 0 ? (income - expense) / income : null;
}

// Plain data only. No notes, account names, raw card details or inferred FX conversions.
export function monthlyInsights(book: Book, month: string, today: string, currency: Currency) {
  const start = calendarDay(month + "-01");
  check(
    start <= calendarDay(today) && (currency === "IDR" || currency === "USD"),
    "Invalid report period",
  );
  const end = monthDay(start, 0, 31);
  const asOf = end < today ? end : today;
  const from = coverage(book, currency, start, asOf);
  const lines: Contribution[] = [];
  const s = summarize(book, asOf, currency, undefined, undefined, (line) => lines.push(line));
  lines.sort((a, b) => a.date.localeCompare(b.date));
  const credit = creditReport(book, asOf, currency, s);
  const commitments = credit.items
    .filter((i) => i.remaining > 0)
    .map((i) => ({
      id: i.id,
      balance: i.remaining,
      overdue: i.overdue,
      due: i.dueDate ?? null,
    }));
  const budgets = Array.from(s.remainingBudget, ([category, left]) => {
    const used = s.budgetSpent.get(category) ?? 0;
    return { category, used, limit: money(left + used) };
  });
  const alerts: ("negativeFlow" | "limitExceeded" | "lateDebt" | "underfunded")[] = [];
  if (s.cashFlow < 0) alerts.push("negativeFlow");
  if (budgets.some((b) => b.used > b.limit)) alerts.push("limitExceeded");
  if (commitments.some((i) => i.overdue > 0)) alerts.push("lateDebt");
  if (s.reserveShortfall > 0) alerts.push("underfunded");
  return {
    month,
    currency,
    from,
    asOf,
    partial: from !== start || end !== asOf,
    actualSpending: s.actualSpending,
    monthlyExpense: s.monthlyExpense,
    cashIn: s.cashIn,
    cashOut: s.cashOut,
    cashFlow: s.cashFlow,
    income: s.income,
    investmentIn: s.investmentIn,
    investmentOut: s.investmentOut,
    debtOut: s.debtOut,
    operatingOut: s.operatingOut,
    savingRate: rate(s.income, s.monthlyExpense),
    assets: s.assets,
    debt: s.debt,
    netWorth: s.netWorth,
    partialValuation: s.partialValuation,
    debtRatio: s.assets > 0 && !s.partialValuation ? s.debt / s.assets : null,
    stocks: s.stocks.value,
    gold: s.gold.value,
    reserveShortfall: s.reserveShortfall,
    budgets,
    commitments,
    forecast: credit.months,
    cards: Array.from(credit.cards, ([last4, c]) => ({
      last4,
      balance: c.balance,
      statement: c.statement,
      unbilled: c.unbilled,
    })),
    categories: {
      actualSpending: categories(lines, "actualSpending"),
      monthlyExpense: categories(lines, "monthlyExpense"),
    },
    alerts,
    lines,
  };
}
export type MonthlyReport = ReturnType<typeof monthlyInsights>;

export function annualInsights(book: Book, year: string, today: string, currency: Currency) {
  const start = calendarDay(year + "-01-01");
  check(start <= calendarDay(today), "Invalid year");
  const end = year + "-12-31";
  const asOf = end < today ? end : today;
  const from = coverage(book, currency, start, asOf);
  const months = [];
  const lines: Contribution[] = [];
  let income = 0,
    actualSpending = 0,
    monthlyExpense = 0,
    cashIn = 0,
    cashOut = 0;
  for (let i = 0; from && i < 12; i++) {
    const date = monthDay(start, i, 31);
    if (date < from || date.slice(0, 7) > asOf.slice(0, 7)) continue;
    const s = summarize(book, date < asOf ? date : asOf, currency, undefined, undefined, (line) =>
      lines.push(line),
    );
    months.push({
      month: date.slice(0, 7),
      actualSpending: s.actualSpending,
      monthlyExpense: s.monthlyExpense,
      cashFlow: s.cashFlow,
    });
    income = money(income + s.income);
    actualSpending = money(actualSpending + s.actualSpending);
    monthlyExpense = money(monthlyExpense + s.monthlyExpense);
    cashIn = money(cashIn + s.cashIn);
    cashOut = money(cashOut + s.cashOut);
  }
  return {
    year,
    currency,
    from,
    asOf,
    partial: from !== start || asOf !== end,
    months,
    actualSpending,
    monthlyExpense,
    cashIn,
    cashOut,
    cashFlow: money(cashIn - cashOut),
    income,
    savingRate: rate(income, monthlyExpense),
    categories: categories(lines, "monthlyExpense"),
  };
}
