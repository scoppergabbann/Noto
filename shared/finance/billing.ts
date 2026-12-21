import { calendarDay, check, installmentPlan, money, type Credit, type Entry } from "./model";

export function monthDay(date: string, offset: number, day: number) {
  const [y, m] = date.split("-").map(Number);
  const end = new Date(Date.UTC(y, m + offset, 0)).getUTCDate();
  return calendarDay(
    new Date(Date.UTC(y, m - 1 + offset, Math.min(day, end))).toISOString().slice(0, 10),
  );
}

export type Bill = { date: string; amount: number; printed?: string; due?: string };
export function billing(event: Extract<Entry, { kind: "purchase" }>): Bill[] {
  const { credit: c, plan, date, amount } = event;
  const schedule = plan ? installmentPlan(amount, plan) : [{ date, amount }];
  check(schedule[0].date >= date, "Installment precedes purchase");
  if (!c) return schedule;
  check(c.manual === undefined || typeof c.manual === "boolean", "Invalid reserve");
  if (c.type !== "card") {
    check(
      ["mortgage", "vehicle", "payLater", "otherLoan"].includes(c.type) && plan,
      "Missing repayment schedule",
    );
    return schedule.map((row) => ({ ...row, due: row.date }));
  }
  check(/^\d{4}$/.test(c.last4) && money(c.limit) > 0, "Invalid card");
  for (const n of [c.due, c.closing])
    check(Number.isInteger(n) && n >= 1 && n <= 31, "Invalid cycle");
  // Close on the configured day (inclusive). A shorter month ends on its last day.
  return schedule.map((row) => {
    const printed = monthDay(
      row.date,
      monthDay(row.date, 0, c.closing) < row.date ? 1 : 0,
      c.closing,
    );
    const due = monthDay(printed, monthDay(printed, 0, c.due) <= printed ? 1 : 0, c.due);
    return { ...row, printed, due };
  });
}

export type Debt = {
  remaining: number;
  paid: number;
  dueDate?: string;
  schedule: Bill[];
  credit?: Credit;
  manual?: boolean;
  funded?: number;
  required?: number;
};

export function outstanding(d: Debt) {
  let credit = d.paid;
  return d.schedule.map((row) => {
    const applied = Math.min(credit, row.amount);
    credit -= applied;
    return { ...row, left: row.amount - applied };
  });
}

export function validateCard(
  debts: Map<string, Debt>,
  card: Extract<Credit, { type: "card" }>,
  amount: number,
) {
  let used = amount;
  for (const d of debts.values()) {
    const c = d.credit;
    if (c?.type !== "card" || c.last4 !== card.last4) continue;
    check(
      c.limit === card.limit && c.closing === card.closing && c.due === card.due,
      "Conflicting card settings",
    );
    used = money(used + d.remaining);
  }
  check(used <= card.limit, "Credit limit exceeded");
}
