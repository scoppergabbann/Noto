import { portfolioEnabled } from "./portfolio";
import {
  bookingDay,
  creditReport,
  summarize,
  money,
  type Currency,
  type Book,
} from "../../../shared/finance";
import { advance, shiftDay } from "../../../shared/finance/recurrence";
import { validJumatTime, type Reminders, type Topic } from "./routines";

export type Delivery =
  | "alertsOff"
  | "permissionNeeded"
  | "alertsDenied"
  | "alertsReady"
  | "alertsUnavailable"
  | "alertsEmpty";
export interface LocalAlerts {
  sync: (
    times: number[] | null,
    language: "id" | "en",
    ask?: boolean,
    jumatTimes?: number[] | null,
  ) => Promise<Delivery>;
  listen: (open: () => void) => () => void;
}
export function alertFacts(book: Book, day: string, currency: Currency, enabled: Topic[]) {
  const periods = (
    [
      ["dailyRecap", day],
      ["weeklyRecap", shiftDay(day, -6)],
      ["monthlyRecap", day.slice(0, 7) + "-01"],
    ] as const
  )
    .filter(([topic]) => enabled.includes(topic))
    .map(([topic, start]) => ({ topic, start, cashIn: 0, cashOut: 0 }));
  function trace(asOf: string) {
    return summarize(book, asOf, currency, undefined, undefined, (line) => {
      if (line.metric !== "cashFlow") return;
      for (const period of periods)
        if (line.date >= period.start) {
          if (line.amount > 0) period.cashIn = money(period.cashIn + line.amount);
          else period.cashOut = money(period.cashOut - line.amount);
        }
    });
  }
  const s = trace(day);
  if (periods.some((p) => p.start.slice(0, 7) !== day.slice(0, 7)))
    trace(shiftDay(day.slice(0, 7) + "-01", -1));
  const from = book.events
    .filter((e) => e.currency === currency && e.date <= day && e.kind !== "rate")
    .map((e) => e.date)
    .sort()[0];
  const targets =
    portfolioEnabled() && enabled.includes("targetAlerts")
      ? s.stocks.instruments.filter((i) => {
          const quote = i.prices.at(-1);
          return i.watched && i.target && quote && quote.price / quote.divisor >= i.target;
        })
      : [];
  const bills = enabled.includes("billAlerts")
    ? creditReport(book, day, currency, s)
        .items.flatMap((i) =>
          i.rows
            .filter((r) => r.left > 0 && r.due && r.due <= shiftDay(day, 30))
            .map((r) => ({ id: i.id, date: r.due!, amount: r.left })),
        )
        .sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const limits = enabled.includes("budgetAlerts")
    ? [...s.remainingBudget].filter(([, n]) => n <= 0)
    : [];
  return { periods: from ? periods : [], targets, bills, limits, from };
}
export function reminderPlan(book: Book, day: string, preferences: Reminders, now: number) {
  const enabled = (key: Topic) => preferences.enabled.includes(key);
  if (!preferences.enabled.length) return [];
  const today = bookingDay(new Date(now).toISOString());
  const times = new Set<number>();
  // The synthetic Explore Demo book has a fixed day. Use calendar offsets for events,
  // but actual Jakarta dates for OS alarms and recap weekdays.
  function at(date: string, hour: number) {
    const offset = (Date.parse(date) - Date.parse(day)) / 86400000;
    if (offset >= 31) return;
    let time = Date.parse(today + "T00:00:00+07:00") + (Math.max(0, offset) * 24 + hour) * 3600000;
    if (time <= now) time += 86400000;
    times.add(time);
  }
  for (let i = 0; i < 31; i++) {
    const real = shiftDay(today, i);
    if (
      enabled("dailyRecap") ||
      (enabled("weeklyRecap") && new Date(real).getUTCDay() === 0) ||
      (enabled("monthlyRecap") && shiftDay(real, 1).endsWith("-01"))
    ) {
      const time = Date.parse(real + "T20:00:00+07:00");
      if (time > now) times.add(time);
    }
  }
  if (enabled("subscriptionAlerts")) {
    for (const s of preferences.schedules) {
      if (s.cancelled) continue;
      if (s.until && s.until > now) times.add(s.until);
      else at(s.next, 9);
      let due = s.next;
      // Recompute from the anchored date, including shorter Februarys.
      if (s.next < day) continue;
      for (let i = 0; i < 30 && due < shiftDay(day, 30); i++) {
        due = advance(s.rule, due);
        at(due, 9);
      }
    }
  }
  if (enabled("budgetAlerts") || enabled("targetAlerts") || enabled("billAlerts")) {
    for (const currency of ["IDR", "USD"] as const) {
      const facts = alertFacts(book, day, currency, preferences.enabled);
      if (facts.limits.length || facts.targets.length) at(day, 9);
      for (const bill of facts.bills) at(bill.date, 9);
    }
  }
  return [...times].sort((a, b) => a - b);
}

/**
 * Jadwalkan pengingat lokal Jumat Berkah (infak mingguan) pada hari Jumat dalam 31 hari ke depan
 * sesuai waktu WIB yang dipilih. Tidak membuat transaksi otomatis dan tanpa nominal.
 */
export function jumatPlan(preferences: Reminders, now: number): number[] {
  const setting = preferences.jumatBerkah;
  if (setting?.enabled !== true || !validJumatTime(setting.time)) return [];
  const today = bookingDay(new Date(now).toISOString());
  const times = new Set<number>();
  for (let i = 0; i < 31; i++) {
    const real = shiftDay(today, i);
    if (new Date(real + "T00:00:00Z").getUTCDay() !== 5) continue;
    const time = Date.parse(real + "T" + setting.time + ":00+07:00");
    if (time > now) times.add(time);
  }
  return [...times].sort((a, b) => a - b);
}
