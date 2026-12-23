import { bookingDay, check, calendarDay } from "../../../shared/finance";
import { symbols, products, QuotaError } from "./online";
import { atomic, type Database } from "./schema";
export { QuotaError };

export const feeds = ["IDX", "US", "gold", "fx"] as const;
export type Feed = (typeof feeds)[number];
export const dailyLimit = 12;
const minute = 60_000;
const hour = 60 * minute;
const ttl = { IDX: hour, US: hour, gold: 6 * hour, fx: 12 * hour };
export const denomination = { IDX: "IDR", US: "USD", gold: "IDR", fx: "IDR" } as const;

// The allowlist is independent of the user's ledger. No request contains portfolio data.
export const catalog: Record<Feed, Record<string, number>> = {
  IDX: { SYNT: 1250, DEMO: 3200 },
  US: { SYNT: 12000, XYZ: 2400, DEMO: 1300 },
  gold: {
    "Antam.500": 585000,
    "Antam.1000": 1180000,
    "Antam.5000": 5750000,
    "Antam.10000": 11400000,
    "UBS.1000": 1130000,
    "UBS.2000": 2300000,
    "Galeri24.500": 570000,
    "Galeri24.1000": 1140000,
  },
  fx: { "USD/IDR": 1610000 },
};
export type Row = {
  feed: Feed;
  symbol: string;
  currency: "IDR" | "USD";
  value: number;
  sourceAt: number;
};
export type Price = Row & { fetchedAt: number; stale: boolean; provider?: "yahoo" | "galeri24" };
export type Adapter = (day: string, signal: AbortSignal) => Promise<Row[]>;
export type Adapters = Record<Feed, Adapter>;
type Status = "empty" | "ok" | "offline" | "slow" | "quota" | "partial" | "invalid" | "old";
type Budget = {
  calls: number;
  failures: number;
  next_try: number;
  budget_day: string;
  status: Status;
};
type State = {
  prices: Price[];
  calls: number;
  status: Status;
  retryAt: number;
  limit: number;
  cooling: boolean;
};
export type MarketState = Record<Feed, State>;

// Each adapter describes a dated synthetic snapshot, never an HTTP endpoint.
function fixture(feed: Feed): Adapter {
  return async (day) =>
    Object.entries(catalog[feed]).map(([symbol, value]) => ({
      feed,
      symbol,
      currency: denomination[feed],
      value,
      sourceAt: Date.parse(day + "T00:00:00+07:00"),
    }));
}
export const fixtures: Adapters = {
  IDX: fixture("IDX"),
  US: fixture("US"),
  gold: fixture("gold"),
  fx: fixture("fx"),
};

export function aged(sourceDay: string, today: string) {
  return Date.parse(today) - Date.parse(sourceDay) >= 2 * 86400000;
}
// A Friday quote can be the latest trading session over the weekend.
// Keep its original timestamp and the UI's stored-price label.
function expired(sourceAt: number, today: string, onlineIdx: boolean) {
  const day = bookingDay(new Date(sourceAt).toISOString());
  if (onlineIdx && new Date(day).getUTCDay() === 5)
    return Date.parse(today) - Date.parse(day) > 3 * 86400000;
  return aged(day, today);
}
function valid(row: Row, feed: Feed, today: string, online: boolean) {
  return (
    row &&
    row.feed === feed &&
    row.currency === denomination[feed] &&
    typeof row.symbol === "string" &&
    (online
      ? (feed === "IDX" ? symbols : products).includes(row.symbol)
      : Object.prototype.hasOwnProperty.call(catalog[feed], row.symbol)) &&
    Number.isSafeInteger(row.value) &&
    row.value > 0 &&
    row.value <= 1e12 &&
    Number.isSafeInteger(row.sourceAt) &&
    row.sourceAt > 0 &&
    row.sourceAt < Date.parse(today + "T00:00:00+07:00") + 86400000
  );
}

export class MarketService {
  private inFlight = new Map<Feed, Promise<void>>();
  private stopped = false;
  private controllers = new Set<AbortController>();
  constructor(
    private db: Database,
    private owner: string,
    private clock: () => number,
    private day: () => string,
    private sources: Adapters = fixtures,
    private timeout = 4000,
    private online = false,
  ) {}
  private remote(feed: Feed) {
    return this.online && (feed === "IDX" || feed === "gold");
  }
  private key(feed: Feed) {
    return this.remote(feed) ? "online." + feed : feed;
  }
  stop() {
    this.stopped = true;
    for (const controller of this.controllers) controller.abort();
  }
  private limit(feed: Feed) {
    return this.remote(feed) && feed === "IDX" ? 24 * 12 : dailyLimit;
  }
  private budget(feed: Feed, now: number) {
    const row = this.db.getAllSync<Budget>(
      "SELECT * FROM market_feed WHERE owner=? AND feed=?",
      this.owner,
      this.key(feed),
    )[0];
    const current = bookingDay(new Date(now).toISOString());
    return {
      budget_day: current,
      calls: row?.budget_day === current ? row.calls : 0,
      failures: row?.failures ?? 0,
      next_try: row?.next_try ?? 0,
      status: row?.status ?? "empty",
    };
  }
  private prices(feed: Feed, now: number, day: string) {
    const remote = this.remote(feed);
    const rows = this.db
      .getAllSync<{ symbol: string; value: number; sourceAt: number; fetchedAt: number }>(
        "SELECT symbol, price AS value, source_at AS sourceAt, fetched_at AS fetchedAt FROM market_price WHERE owner=? AND feed=? ORDER BY symbol",
        this.owner,
        this.key(feed),
      )
      .map((p) => ({ ...p, feed, currency: denomination[feed] }))
      .filter(
        (p) =>
          valid(p, feed, day, this.remote(feed)) &&
          (!this.remote(feed) || p.sourceAt <= p.fetchedAt),
      );
    const latest = remote ? rows.reduce((n, p) => Math.max(n, p.fetchedAt), 0) : 0;
    return rows.map((p) => ({
      ...p,
      ...(remote
        ? { provider: feed === "IDX" ? ("yahoo" as const) : ("galeri24" as const) }
        : {}),
      stale:
        now - p.fetchedAt >= ttl[feed] ||
        now < p.fetchedAt ||
        p.fetchedAt < latest ||
        expired(p.sourceAt, day, remote && feed === "IDX"),
    }));
  }
  read(): MarketState {
    check(!this.stopped, "Locked");
    const now = this.clock(),
      day = calendarDay(this.day());
    const out = {} as MarketState;
    for (const feed of feeds) {
      const b = this.budget(feed, now);
      out[feed] = {
        prices: this.prices(feed, now, day),
        calls: b.calls,
        status: b.calls >= this.limit(feed) ? "quota" : b.status,
        retryAt: b.next_try,
        limit: this.limit(feed),
        cooling: b.next_try > now,
      };
    }
    return out;
  }
  async refresh(force = false, only?: Feed) {
    const selected = only ? [only] : feeds;
    await Promise.all(
      selected.map((feed) => {
        const pending = this.inFlight.get(feed);
        if (pending) return pending;
        const task = this.update(feed, force).finally(() => this.inFlight.delete(feed));
        this.inFlight.set(feed, task);
        return task;
      }),
    );
    return this.read();
  }
  private async update(feed: Feed, force: boolean) {
    check(!this.stopped, "Locked");
    const { db, owner } = this;
    const now = this.clock(),
      day = calendarDay(this.day());
    const allowed = atomic(db, () => {
      const b = this.budget(feed, now);
      if (b.calls >= this.limit(feed) || b.next_try > now) return false;
      const cached = this.prices(feed, now, day);
      // A discontinued bar should not consume the daily request budget.
      const latest = cached.reduce((n, p) => Math.max(n, p.fetchedAt), 0);
      if (
        !force &&
        b.status === "ok" &&
        (this.remote(feed)
          ? cached.length > 0
          : cached.length === Object.keys(catalog[feed]).length) &&
        cached.every((p) => !p.stale || (this.remote(feed) && p.fetchedAt < latest))
      )
        return false;
      // Reserve before awaiting. Process restarts cannot erase the attempt.
      db.runSync(
        `INSERT INTO market_feed(owner,feed,budget_day,calls,failures,next_try,status) VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(owner,feed) DO UPDATE SET budget_day=excluded.budget_day,calls=excluded.calls,next_try=excluded.next_try`,
        owner,
        this.key(feed),
        b.budget_day,
        b.calls + 1,
        b.failures,
        now + minute,
        b.status,
      );
      return true;
    });
    if (!allowed) return;
    const controller = new AbortController();
    this.controllers.add(controller);
    const timer = setTimeout(() => controller.abort(), this.timeout);
    let result: Row[] = [];
    let status: Status = "ok";
    try {
      const aborted = new Promise<never>((_, reject) =>
        controller.signal.addEventListener("abort", () => reject(new Error("Stopped")), {
          once: true,
        }),
      );
      result = await Promise.race([this.sources[feed](day, controller.signal), aborted]);
      if (!Array.isArray(result)) {
        result = [];
        status = "invalid";
      }
    } catch (e) {
      status = controller.signal.aborted ? "slow" : e instanceof QuotaError ? "quota" : "offline";
    } finally {
      clearTimeout(timer);
      this.controllers.delete(controller);
    }
    if (this.stopped || this.day() !== day) return;
    const fetched = this.clock();
    atomic(db, () => {
      const previous = this.prices(feed, fetched, day);
      const seen = new Set<string>();
      let old = false;
      for (const row of result) {
        if (
          !valid(row, feed, day, this.remote(feed)) ||
          (this.remote(feed) && row.sourceAt > fetched) ||
          seen.has(row.symbol)
        )
          continue;
        const prior = previous.find((p) => p.symbol === row.symbol);
        if (
          expired(row.sourceAt, day, this.remote(feed) && feed === "IDX") ||
          (prior && row.sourceAt < prior.sourceAt)
        ) {
          old = true;
          continue;
        }
        if (prior && row.sourceAt === prior.sourceAt && row.value !== prior.value) continue;
        seen.add(row.symbol);
        db.runSync(
          `INSERT INTO market_price(owner,feed,symbol,source_at,fetched_at,price) VALUES(?,?,?,?,?,?)
       ON CONFLICT(owner,feed,symbol) DO UPDATE SET source_at=excluded.source_at,fetched_at=excluded.fetched_at,price=excluded.price`,
          owner,
          this.key(feed),
          row.symbol,
          row.sourceAt,
          fetched,
          row.value,
        );
      }
      if (
        status === "ok" &&
        (seen.size === 0 ||
          seen.size !== result.length ||
          (this.remote(feed)
            ? feed === "IDX" && seen.size !== symbols.length
            : seen.size !== Object.keys(catalog[feed]).length))
      )
        status = seen.size ? "partial" : old ? "old" : "invalid";
      const failures = status === "ok" ? 0 : Math.min(this.budget(feed, fetched).failures + 1, 8);
      const delay =
        status === "quota" || (this.remote(feed) && status === "partial")
          ? hour
          : Math.min(hour, minute * 2 ** failures);
      db.runSync(
        "UPDATE market_feed SET status=?,failures=?,next_try=? WHERE owner=? AND feed=?",
        status,
        failures,
        fetched + delay,
        owner,
        this.key(feed),
      );
    });
  }
}
