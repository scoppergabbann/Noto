import { monthDay, outstanding } from "./billing";
import { money, type Book, type Currency, type Entry } from "./model";
import { summarize } from "./summary";

export function creditReport(
  book: Book,
  day: string,
  currency: Currency,
  summary = summarize(book, day, currency),
) {
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: monthDay(day, i, 1).slice(0, 7),
    amount: 0,
  }));
  const items = Array.from(summary.debts, ([id, d]) => {
    const source = book.events.find((e) => e.id === id)!;
    const history = book.events
      .filter(
        (e): e is Extract<Entry, { kind: "payment" }> =>
          e.kind === "payment" && e.reference === id && e.currency === currency && e.date <= day,
      )
      .sort((a, b) => b.date.localeCompare(a.date));
    const rows = d.schedule.length
      ? outstanding(d)
      : [
          {
            date: source.date,
            due: d.dueDate,
            printed: source.date,
            amount: source.amount,
            left: d.remaining,
          },
        ];
    let statement = 0,
      overdue = 0;
    for (const r of rows) {
      if (r.printed && r.printed <= day) statement = money(statement + r.left);
      if (r.due && r.due < day) overdue = money(overdue + r.left);
      else if (r.due) {
        const m = months.find((x) => r.due!.startsWith(x.month));
        if (m) m.amount = money(m.amount + r.left);
      }
    }
    const card = d.credit?.type === "card" ? d.credit : undefined;
    return {
      ...d,
      id,
      source,
      history,
      rows,
      statement,
      overdue,
      card,
      unbilled: d.remaining - statement,
      end: rows.at(-1)?.due,
      installment: source.kind === "purchase" && !!source.plan,
    };
  });
  const cards = new Map<
    string,
    {
      settings: NonNullable<(typeof items)[number]["card"]>;
      balance: number;
      statement: number;
      unbilled: number;
      ids: string[];
    }
  >();
  for (const item of items) {
    if (!item.card) continue;
    const c = cards.get(item.card.last4) ?? {
      settings: item.card,
      balance: 0,
      statement: 0,
      unbilled: 0,
      ids: [] as string[],
    };
    c.balance += item.remaining;
    c.statement += item.statement;
    c.unbilled += item.unbilled;
    c.ids.push(item.id);
    cards.set(item.card.last4, c);
  }
  return { items, months, cards };
}
