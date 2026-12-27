import {
  budgetParent,
  monthlyInsights,
  summarize,
  type Book,
  type MonthlyReport,
} from "../../../shared/finance";
import { monthDay } from "../../../shared/finance/billing";

// Product heuristics, not a credit rating. Keep weights and thresholds versioned together.
export const scoringPolicy = {
  version: 1,
  weights: { savings: 25, budget: 20, debt: 20, emergency: 20, flow: 15 },
  savingsTarget: 0.2,
  debtCeiling: 0.5,
  emergencyMonths: 3,
  minimumDays: 7,
  healthy: 80,
  fair: 60,
} as const;
type Missing = "history" | "income" | "expenses" | "budget" | "expenseBaseline";
type Component = keyof typeof scoringPolicy.weights;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

// Apply child limits before the parent cap. Unbudgeted expenses stay in the denominator.
function compliance(report: MonthlyReport) {
  const limits = new Map(report.budgets.map((b) => [b.category, b.limit]));
  const groups = new Map<string, number>();
  let spent = 0,
    covered = 0;
  for (const { category, amount } of report.categories.monthlyExpense) {
    if (amount <= 0) continue;
    spent += amount;
    const parent = budgetParent(category) ?? category;
    if (category !== parent && limits.has(category)) {
      const capped = Math.min(amount, limits.get(category)!);
      if (!limits.has(parent)) {
        covered += capped;
        continue;
      }
      groups.set(parent, (groups.get(parent) ?? 0) + capped);
    } else groups.set(parent, (groups.get(parent) ?? 0) + amount);
  }
  for (const [key, amount] of groups) covered += Math.min(amount, limits.get(key) ?? 0);
  return spent > 0 ? clamp(covered / spent) : 0;
}

function assess(book: Book, r: MonthlyReport) {
  const { month, asOf, currency } = r;
  const start = month + "-01";
  const provisional = asOf !== monthDay(start, 0, 31);
  const missing: Missing[] = [];
  if (r.from !== start || Number(asOf.slice(-2)) < scoringPolicy.minimumDays)
    missing.push("history");
  if (r.income <= 0) missing.push("income");
  if (r.monthlyExpense <= 0) missing.push("expenses");
  if (!r.budgets.some((b) => b.limit > 0)) missing.push("budget");
  // Never use a partial month's outflow as a full month of emergency coverage.
  const baseline = provisional
    ? month > "1000-01"
      ? monthlyInsights(book, monthDay(start, -1, 1).slice(0, 7), asOf, currency)
      : null
    : r;
  if (provisional && (!baseline || baseline.partial || baseline.monthlyExpense <= 0))
    missing.push("expenseBaseline");
  const meta = { month, asOf, currency, provisional, missing, version: scoringPolicy.version };
  if (missing.length || !baseline) return { ...meta, score: null, level: null, components: null };
  const emergency = summarize(book, asOf, currency).goals.get("emergency") ?? 0;
  const overdue = r.commitments.some((c) => c.overdue > 0);
  const due = r.forecast.find((f) => f.month === month)?.amount ?? 0;
  const debtRatio = (r.debtOut + due) / r.income;
  const ratios = {
    savings: r.savingRate!,
    budget: compliance(r),
    debt: debtRatio,
    emergency: emergency / baseline.monthlyExpense,
    flow: r.cashFlow / r.income,
  };
  const factors: Record<Component, number> = {
    savings: ratios.savings / scoringPolicy.savingsTarget,
    budget: ratios.budget,
    debt: overdue ? 0 : 1 - debtRatio / scoringPolicy.debtCeiling,
    emergency: ratios.emergency / scoringPolicy.emergencyMonths,
    flow: 1 + ratios.flow,
  };
  const components = (Object.keys(factors) as Component[]).map((key) => {
    const weight = scoringPolicy.weights[key];
    return { key, weight, value: ratios[key], points: Math.round(weight * clamp(factors[key])) };
  });
  const score = components.reduce((n, c) => n + c.points, 0);
  const level: "healthy" | "fair" | "attention" = overdue
    ? "attention"
    : score >= scoringPolicy.healthy
      ? "healthy"
      : score >= scoringPolicy.fair
        ? "fair"
        : "attention";
  return { ...meta, score, level, components, overdue, baselineMonth: baseline.month };
}

export function healthScore(book: Book, report: MonthlyReport) {
  const current = assess(book, report);
  const { month, currency, asOf } = report;
  const last = month > "1000-01" ? monthDay(month + "-01", -1, 31) : null;
  let previousScore: number | null = null;
  let previousAsOf: string | null = null;
  if (current.score !== null && last) {
    const day = Number(asOf.slice(-2));
    const cutoff = current.provisional ? monthDay(last, 0, day) : last;
    // Do not compare an open month with a shorter or already closed period.
    if (!current.provisional || cutoff < last) {
      const previous = assess(book, monthlyInsights(book, last.slice(0, 7), cutoff, currency));
      if (previous.score !== null) {
        previousScore = previous.score;
        previousAsOf = cutoff;
      }
    }
  }
  return {
    ...current,
    previousScore,
    previousAsOf,
    change: current.score !== null && previousScore !== null ? current.score - previousScore : null,
  };
}
