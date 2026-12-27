import { healthScore } from "./healthScore";
import { monthlySignals } from "./monthlySignals";
import {
  monthlyInsights,
  type Book,
  type Currency,
  type MonthlyReport,
} from "../../../shared/finance";

// Only flows and their contributions are additive. Snapshot values stay in the final month.
export function periodReport(
  book: Book,
  end: string,
  day: string,
  currency: Currency,
  months: 1 | 3 | 6,
) {
  const series: MonthlyReport[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const date = new Date(end + "-01");
    date.setUTCMonth(date.getUTCMonth() - i);
    if (date.getUTCFullYear() >= 1000)
      series.push(monthlyInsights(book, date.toISOString().slice(0, 7), day, currency));
  }
  const last = series[series.length - 1];
  // The insight panel describes the selected month even on the 3/6-month chart.
  // Defer the extra ledger reads until the panel needs them.
  const readHealth = () => healthScore(book, last);
  const readSignals = () => monthlySignals(book, last);
  if (series.length === 1) return { report: last, series, readSignals, readHealth };
  const sum = (
    key:
      | "cashIn"
      | "cashOut"
      | "cashFlow"
      | "actualSpending"
      | "monthlyExpense"
      | "income"
      | "investmentIn"
      | "investmentOut"
      | "debtOut"
      | "operatingOut",
  ) => series.reduce((n, m) => n + m[key], 0);
  function categories(key: "monthlyExpense" | "actualSpending") {
    const byCategory = new Map<string, number>();
    for (const m of series)
      for (const { category, amount } of m.categories[key])
        byCategory.set(category, (byCategory.get(category) ?? 0) + amount);
    return Array.from(byCategory, ([category, amount]) => ({ category, amount })).sort(
      (a, b) => b.amount - a.amount,
    );
  }
  return {
    series,
    readSignals,
    readHealth,
    report: {
      ...last,
      from: series.find((m) => m.from)?.from ?? null,
      partial: series.some((m) => m.partial),
      cashIn: sum("cashIn"),
      cashOut: sum("cashOut"),
      cashFlow: sum("cashFlow"),
      income: sum("income"),
      investmentIn: sum("investmentIn"),
      investmentOut: sum("investmentOut"),
      debtOut: sum("debtOut"),
      operatingOut: sum("operatingOut"),
      actualSpending: sum("actualSpending"),
      monthlyExpense: sum("monthlyExpense"),
      categories: {
        actualSpending: categories("actualSpending"),
        monthlyExpense: categories("monthlyExpense"),
      },
      lines: series.flatMap((m) => m.lines),
    },
  };
}
