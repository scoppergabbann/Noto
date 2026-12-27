import {
  budgetParent,
  money,
  summarize,
  type Book,
  type Contribution,
  type MonthlyReport,
} from "../../../shared/finance";
import { monthDay } from "../../../shared/finance/billing";
import { portfolioEnabled } from "./portfolio";

// Amounts are signed minor units. Ratios are fractions, never pre-rounded percentages.
export type SignalKind =
  | "overdue"
  | "shortfall"
  | "overBudget"
  | "unbudgeted"
  | "expenseChange"
  | "incomeChange"
  | "categoryChange"
  | "savingRate"
  | "cashFlow"
  | "debtPayments"
  | "dueSoon"
  | "emergency"
  | "weekday"
  | "weekend"
  | "merchant"
  | "smallPurchases"
  | "projection"
  | "fridayGiving"
  | "netWorth"
  | "stocks"
  | "gold"
  | "stockResult"
  | "goldResult"
  | "dividends";
export type Signal = {
  kind: SignalKind;
  amount: number;
  ids: string[];
  category?: string;
  categories?: string[];
  previous?: number;
  ratio?: number | null;
  count?: number;
  total?: number;
  weekday?: number;
  date?: string;
};
const sum = (rows: Contribution[]) => rows.reduce((a, r) => money(a + r.amount), 0);
const ids = (rows: { id: string }[]) => Array.from(new Set(rows.map((r) => r.id)));
function grouped(rows: Contribution[], rollup = false) {
  const groups = new Map<string, Contribution[]>();
  function put(key: string, line: Contribution) {
    const list = groups.get(key) ?? [];
    list.push(line);
    groups.set(key, list);
  }
  for (const line of rows) {
    put(line.category, line);
    const parent = rollup && budgetParent(line.category);
    if (parent && parent !== line.category) put(parent, line);
  }
  return groups;
}
const weekday = (date: string) => new Date(date).getUTCDay();
const delta = (value: number, previous: number) => ({
  amount: money(value - previous),
  previous,
  ratio: previous > 0 ? (value - previous) / previous : null,
});

export function monthlySignals(book: Book, r: MonthlyReport, portfolio = portfolioEnabled()) {
  const { month, asOf, currency } = r;
  const start = month + "-01",
    end = monthDay(start, 0, 31);
  const ranked: { priority: number; item: Signal }[] = [];
  function add(priority: number, item: Signal) {
    ranked.push({ priority, item });
  }
  const current = book.events.filter(
    (e) => e.currency === currency && e.date >= start && e.date <= asOf,
  );
  const now = summarize(book, asOf, currency);
  const charges = r.lines.filter((l) => l.metric === "monthlyExpense");
  const purchases = r.lines.filter((l) => l.metric === "actualSpending");
  const cash = r.lines.filter((l) => l.metric === "cashFlow");
  const previousLines: Contribution[] = [];
  const last = month > "1000-01" ? monthDay(start, -1, 31) : null;
  const previous =
    last && book.events.some((e) => e.currency === currency && e.date <= last)
      ? summarize(book, last, currency, undefined, undefined, (line) => previousLines.push(line))
      : null;
  const day = Number(asOf.slice(-2));
  let comparison: { through: string; previousThrough: string } | null = null;
  if (previous && last) {
    const previousStart = last.slice(0, 7) + "-01";
    // Compare complete calendar months, or the same number of elapsed days while open.
    const cutoff = asOf === end ? last : monthDay(start, -1, day);
    const through = asOf === end ? asOf : monthDay(start, 0, Number(cutoff.slice(-2)));
    if (
      book.events.some(
        (e) => e.currency === currency && e.kind !== "rate" && e.date <= previousStart,
      )
    ) {
      comparison = { through, previousThrough: cutoff };
      const a = charges.filter((l) => l.date <= through);
      const b = previousLines.filter((l) => l.metric === "monthlyExpense" && l.date <= cutoff);
      if (a.length && b.length && sum(b) > 0 && sum(a) >= 0) {
        add(3, { kind: "expenseChange", ...delta(sum(a), sum(b)), ids: ids([...a, ...b]) });
        const changes: Signal[] = [];
        const priorCategories = grouped(b);
        for (const [category, after] of grouped(a)) {
          const before = priorCategories.get(category) ?? [];
          const diff = delta(sum(after), sum(before));
          if (diff.amount > 0 && diff.previous > 0)
            changes.push({
              kind: "categoryChange",
              category,
              ...diff,
              ids: ids([...after, ...before]),
            });
        }
        changes.sort((x, y) => y.amount - x.amount);
        if (changes.length) add(3, changes[0]);
      }
      const income = book.events.filter((e) => e.currency === currency && e.kind === "income");
      const before = income.filter((e) => e.date >= previousStart && e.date <= cutoff);
      const after = income.filter((e) => e.date >= start && e.date <= through);
      const total = (rows: typeof income) => rows.reduce((n, e) => money(n + e.amount), 0);
      if (before.length && after.length)
        add(4, {
          kind: "incomeChange",
          ...delta(total(after), total(before)),
          ids: ids([...before, ...after]),
        });
    }
    if (!previous.partialValuation && !r.partialValuation && previous.netWorth !== r.netWorth)
      add(4, { kind: "netWorth", ...delta(r.netWorth, previous.netWorth), ids: ids(current) });
    if (portfolio) {
      const stock = current.filter((e) => e.kind === "stock"),
        gold = current.filter((e) => e.kind === "gold");
      for (const [kind, value, base] of [
        ["stocks", r.stocks, previous.stocks.value],
        ["gold", r.gold, previous.gold.value],
      ] as const) {
        if (value !== null && base !== null && value !== base)
          add(4, { kind, ...delta(value, base), ids: ids(kind === "stocks" ? stock : gold) });
      }
    }
  }
  if (!r.from)
    return { month, asOf, currency, comparison, top: [] as Signal[], all: [] as Signal[] };
  if (portfolio) {
    const sales = now.gold.sales.filter((s) => s.event.date >= start);
    if (sales.length && sales.every((s) => s.gain !== null))
      add(4, {
        kind: "goldResult",
        amount: sales.reduce((a, s) => money(a + s.gain!), 0),
        ids: sales.map((s) => s.event.id),
      });
    const sold = current.filter((e) => e.kind === "stock" && e.action === "sell");
    if (sold.length)
      add(4, {
        kind: "stockResult",
        amount: money(now.stocks.realized - (previous?.stocks.realized ?? 0)),
        ids: ids(sold),
      });
    const dividends = current.filter((e) => e.kind === "stock" && e.action === "dividend");
    if (dividends.length)
      add(4, {
        kind: "dividends",
        amount: money(now.stocks.dividends - (previous?.stocks.dividends ?? 0)),
        ids: ids(dividends),
      });
  }
  const late = r.commitments.filter((c) => c.overdue > 0);
  if (late.length)
    add(0, {
      kind: "overdue",
      amount: late.reduce((n, c) => money(n + c.overdue), 0),
      ids: ids(late),
    });
  if (r.reserveShortfall > 0)
    add(1, { kind: "shortfall", amount: r.reserveShortfall, ids: ids(r.commitments) });
  const bill = now.nextBill;
  if (bill && bill.date >= asOf && Date.parse(bill.date) - Date.parse(asOf) <= 7 * 86400000)
    add(1, {
      kind: "dueSoon",
      date: bill.date,
      amount: bill.amount,
      ids: ids(r.commitments.filter((c) => c.due === bill.date)),
    });
  const limits = new Set(r.budgets.map((b) => b.category));
  const byBudget = grouped(charges, true);
  for (const b of r.budgets) {
    if (b.used <= b.limit) continue;
    const rows = byBudget.get(b.category) ?? [];
    add(2, { kind: "overBudget", category: b.category, amount: b.used - b.limit, ids: ids(rows) });
  }
  const uncovered = r.categories.monthlyExpense.filter(
    (c) => c.amount > 0 && !limits.has(c.category) && !limits.has(budgetParent(c.category) ?? ""),
  );
  if (uncovered.length) {
    const categories = uncovered.map((c) => c.category);
    const keys = new Set(categories);
    add(3, {
      kind: "unbudgeted",
      amount: uncovered.reduce((a, c) => money(a + c.amount), 0),
      categories,
      ids: ids(charges.filter((l) => keys.has(l.category))),
    });
  }
  if (r.savingRate !== null)
    add(4, {
      kind: "savingRate",
      amount: money(r.income - r.monthlyExpense),
      ratio: r.savingRate,
      ids: ids([...charges, ...current.filter((e) => e.kind === "income")]),
    });
  if (cash.length)
    add(r.cashFlow < 0 ? 2 : 5, { kind: "cashFlow", amount: r.cashFlow, ids: ids(cash) });
  if (r.debtOut)
    add(3, {
      kind: "debtPayments",
      amount: r.debtOut,
      ratio: r.income > 0 ? r.debtOut / r.income : null,
      ids: ids(current.filter((e) => e.kind === "payment")),
    });
  const emergency = now.goals.get("emergency");
  if (emergency)
    add(5, {
      kind: "emergency",
      amount: emergency,
      ids: ids(
        book.events.filter(
          (e) =>
            e.currency === currency &&
            e.date <= asOf &&
            (("toFund" in e && e.toFund?.goal === "emergency") ||
              ("fromFund" in e && e.fromFund?.goal === "emergency")),
        ),
      ),
    });
  if (asOf < end && day >= 7 && r.from === start && r.monthlyExpense > 0) {
    const estimate = Math.round((r.monthlyExpense / day) * Number(end.slice(-2)));
    if (Number.isSafeInteger(estimate))
      add(5, { kind: "projection", amount: estimate, ids: ids(charges) });
  }
  // Net refunds against the original purchase, not the weekday of reimbursement.
  const amounts = new Map<string, number>();
  const refunds = new Map<string, string[]>();
  const byId = new Map(current.map((e) => [e.id, e]));
  for (const row of purchases) {
    const e = byId.get(row.id);
    const key = e?.kind === "refund" ? e.reference : row.id;
    if (key !== row.id) refunds.set(key, [...(refunds.get(key) ?? []), row.id]);
    amounts.set(key, money((amounts.get(key) ?? 0) + row.amount));
  }
  const buys = current.filter((e) => (amounts.get(e.id) ?? 0) > 0);
  const details = (rows: typeof buys) => ({
    amount: rows.reduce((n, e) => money(n + amounts.get(e.id)!), 0),
    ids: rows.flatMap((e) => [e.id, ...(refunds.get(e.id) ?? [])]),
    count: rows.length,
  });
  const weekdays = Array.from({ length: 7 }, (_, i) => ({
    weekday: i,
    ...details(buys.filter((e) => weekday(e.date) === i)),
  })).sort((a, b) => b.amount - a.amount);
  if (weekdays[0].amount > weekdays[1].amount) add(5, { kind: "weekday", ...weekdays[0] });
  const days = Array.from(
    { length: day },
    (_, i) => month + "-" + String(i + 1).padStart(2, "0"),
  ).filter((d) => d >= r.from!);
  const weekends = days.filter((d) => weekday(d) % 6 === 0).length;
  const weekend = weekdays
    .filter((w) => w.weekday % 6 === 0)
    .reduce((a, w) => money(a + w.amount), 0);
  const work = weekdays.filter((w) => w.weekday % 6 !== 0).reduce((a, w) => money(a + w.amount), 0);
  if (weekends >= 2 && days.length - weekends >= 5 && work && weekend)
    add(6, {
      kind: "weekend",
      amount: weekend,
      count: weekends,
      total: days.length,
      ratio: weekend / weekends / (work / (days.length - weekends)) - 1,
      ids: details(buys).ids,
    });
  const merchants = new Map<string, typeof buys>();
  for (const e of buys) {
    const name = e.merchant?.trim().toLowerCase();
    if (name) {
      const group = merchants.get(name) ?? [];
      group.push(e);
      merchants.set(name, group);
    }
  }
  const frequent = [...merchants.values()].sort((a, b) => b.length - a.length)[0];
  if (frequent?.length >= 2) add(6, { kind: "merchant", ...details(frequent) });
  const small = buys.filter((e) => amounts.get(e.id)! < 25000);
  if (currency === "IDR" && small.length >= 2)
    add(6, { kind: "smallPurchases", ...details(small) });
  const giving = buys.filter(
    (e) => weekday(e.date) === 5 && /(^|[\s,#;])(infak|infaq)(?=$|[\s,;])/i.test(e.tags ?? ""),
  );
  if (giving.length)
    add(5, {
      kind: "fridayGiving",
      ...details(giving),
      count: new Set(giving.map((e) => e.date)).size,
      total: days.filter((d) => weekday(d) === 5).length,
    });
  const all = ranked
    .sort(
      (a, b) =>
        a.priority - b.priority ||
        Math.abs(b.item.amount) - Math.abs(a.item.amount) ||
        a.item.kind.localeCompare(b.item.kind),
    )
    .map((r) => r.item);
  return { month, asOf, currency, comparison, top: all.slice(0, 5), all };
}
