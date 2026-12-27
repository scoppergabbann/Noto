import { check, summarize, type Book, type Entry } from "../../../shared/finance";
import {
  advance,
  candidate,
  occurrence,
  validateRule,
  type Rule,
} from "../../../shared/finance/recurrence";
import type { Database } from "./schema";

export const topics = [
  "billAlerts",
  "budgetAlerts",
  "subscriptionAlerts",
  "targetAlerts",
  "dailyRecap",
  "weeklyRecap",
  "monthlyRecap",
] as const;
export type Topic = (typeof topics)[number];
export type Schedule = {
  rule: Rule;
  next: string;
  version: number;
  cancelled?: boolean;
  until?: number;
  last?: { date: string; status: "posted" | "skipped" | "manual"; eventId?: string };
};
export type JumatBerkah = { enabled: boolean; time: string };
export const defaultJumatBerkah: JumatBerkah = { enabled: false, time: "09:00" };
export function validJumatTime(time: unknown): time is string {
  return typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
}
export const inactivityDefaults = { recording: true, syncing: true };
export type Reminders = {
  inactivity?: typeof inactivityDefaults;
  enabled: Topic[];
  schedules: Schedule[];
  checked?: number;
  jumatBerkah?: JumatBerkah;
};
export type RoutineAction =
  | { action: "inactivity"; key: keyof typeof inactivityDefaults; enabled: boolean }
  | { action: "check" }
  | { action: "toggle"; topic: Topic; enabled: boolean }
  | { action: "jumatBerkah"; enabled: boolean; time: string }
  | { action: "save"; rule: Rule; version?: number }
  | {
      action: "post" | "skip" | "snooze" | "cancel" | "manual";
      id: string;
      version: number;
      eventId?: string;
    };

export function readReminders(db: Database, owner: string): Reminders {
  const row = db.getAllSync<{ data: string }>(
    "SELECT data FROM reminder_state WHERE owner=?",
    owner,
  )[0];
  return row ? JSON.parse(row.data) : { enabled: [], schedules: [] };
}
export function inspect(s: Schedule, book: Book, today: string, now: number) {
  if (s.cancelled) return { state: "stopped" } as const;
  if (s.next > today) return { state: "upcoming" } as const;
  if (s.until && s.until > now) return { state: "snoozed" } as const;
  const match = candidate(book, s.rule, s.next);
  if (match) return { state: "possibleMatch", match } as const;
  try {
    validateRule(book, s.rule);
    const entry = occurrence(s.rule, s.next);
    const test = { ...book, events: [...book.events, entry] };
    const balance = summarize(test, s.next, entry.currency).balances.get(s.rule.account)!;
    if (s.rule.kind === "expense" && balance < 0) return { state: "needsReview" } as const;
    summarize(test, "9999-12-31", entry.currency);
    return { state: "readyToPost", entry } as const;
  } catch {
    return { state: "needsReview" } as const;
  }
}

// Called inside the same BEGIN IMMEDIATE as the journal writes and cursor update.
export function applyRoutine(
  db: Database,
  owner: string,
  book: Book,
  today: string,
  now: number,
  c: RoutineAction,
  post: (e: Entry) => void,
) {
  const data = readReminders(db, owner);
  const find = (id: string) => data.schedules.find((s) => s.rule.id === id);
  function finish(s: Schedule, status: NonNullable<Schedule["last"]>["status"], eventId?: string) {
    db.runSync(
      "INSERT INTO occurrences(owner,rule,due,status,event_id) VALUES(?,?,?,?,?)",
      owner,
      s.rule.id,
      s.next,
      status,
      eventId ?? null,
    );
    s.last = { status, date: s.next, eventId };
    s.next = advance(s.rule, s.next);
    delete s.until;
    s.version++;
  }
  function record(s: Schedule, entry: Entry) {
    post(entry);
    book.events.push(entry);
    finish(s, "posted", entry.id);
  }
  if (c.action === "inactivity") {
    check((c.key === "recording" || c.key === "syncing") && typeof c.enabled === "boolean", "Invalid reminder");
    data.inactivity = { ...inactivityDefaults, ...data.inactivity, [c.key]: c.enabled };
  } else if (c.action === "toggle") {
    check(topics.includes(c.topic), "Unknown reminder");
    data.enabled = data.enabled.filter((t) => t !== c.topic);
    if (c.enabled) data.enabled.push(c.topic);
  } else if (c.action === "jumatBerkah") {
    check(typeof c.enabled === "boolean" && validJumatTime(c.time), "Invalid Friday reminder");
    data.jumatBerkah = { enabled: c.enabled, time: c.time };
  } else if (c.action === "save") {
    validateRule(book, c.rule);
    const old = find(c.rule.id);
    check(!old?.cancelled && old?.version === c.version, "Stale schedule");
    if (old) {
      const unchanged = old.rule.first === c.rule.first && old.rule.frequency === c.rule.frequency;
      if (!unchanged) {
        check(!old.last || c.rule.first > old.last.date, "Already processed");
        old.next = c.rule.first;
      }
      old.rule = c.rule;
      delete old.until;
      old.version++;
    } else data.schedules.push({ rule: c.rule, next: c.rule.first, version: 1 });
  } else if (c.action !== "check") {
    const s = find(c.id);
    check(s && !s.cancelled && c.version === s.version, "Stale occurrence");
    if (c.action === "cancel") {
      s.cancelled = true;
      s.version++;
    } else {
      check(s.next <= today, "Future date");
      if (c.action === "skip") finish(s, "skipped");
      else if (c.action === "snooze") {
        s.until = now + 3600000;
        s.version++;
      } else {
        const review = inspect(s, book, today, now);
        if (c.action === "manual") {
          check(review.match && review.match.id === c.eventId, "Missing manual entry");
          finish(s, "manual", review.match.id);
        } else {
          check(c.action === "post" && review.entry, "Review required");
          record(s, review.entry);
        }
      }
    }
  }
  if (c.action === "check" || c.action === "save") {
    // Bound work per pass on long offline histories, oldest occurrences first.
    const blocked = new Set<Schedule>();
    for (let n = 0; n < 60; n++) {
      const s = data.schedules
        .filter((x) => !x.cancelled && x.rule.mode === "auto" && x.next <= today && !blocked.has(x))
        .sort((a, b) => a.next.localeCompare(b.next))[0];
      if (!s) break;
      const review = inspect(s, book, today, now);
      if (review.entry) record(s, review.entry);
      else blocked.add(s);
    }
    data.checked = now;
  }
  if (data.schedules.length || c.action === "inactivity" || c.action === "toggle" || c.action === "jumatBerkah")
    db.runSync(
      "INSERT INTO reminder_state(owner,data) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data",
      owner,
      JSON.stringify(data),
    );
}
