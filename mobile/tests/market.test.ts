/// <reference types="node" />
import { DatabaseSync } from "node:sqlite";
import { migrate, type Database } from "../src/data/schema";
import { MarketService, type Adapter, fixtures, QuotaError, dailyLimit } from "../src/data/market";

let file: DatabaseSync;
let db: Database;
let now: number;
const today = "2027-01-31";
const clock = () => now;
beforeEach(() => {
  now = Date.parse(today + "T09:00:00Z");
  file = new DatabaseSync(":memory:");
  db = {
    execSync: (q) => file.exec(q),
    runSync: (q, ...a) => file.prepare(q).run(...a),
    getAllSync: <T>(q: string, ...a: (string | number | null)[]) =>
      file.prepare(q).all(...a) as T[],
    isInTransactionSync: () => file.isTransaction,
  };
  migrate(db);
});
afterEach(() => file.close());

it("keeps Friday's IDX quote through Monday, retaining its original date and expiring on Tuesday", async () => {
  let day = today; // Sunday in Jakarta
  const sourceAt = Date.parse("2027-01-29T16:00:00+07:00");
  const IDX: Adapter = async () => [
    { feed: "IDX", symbol: "BBCA", currency: "IDR", value: 8500, sourceAt },
    { feed: "IDX", symbol: "BBRI", currency: "IDR", value: 4000, sourceAt: sourceAt - 86400000 },
  ];
  const remote = new MarketService(db, "test", clock, () => day, { ...fixtures, IDX }, 4000, true);
  const first = await remote.refresh(true, "IDX");
  expect(first.IDX.prices).toEqual([expect.objectContaining({ symbol: "BBCA", sourceAt, stale: false })]);
  day = "2027-02-01";
  now = Date.parse(day + "T08:30:00+07:00");
  expect((await remote.refresh(true, "IDX")).IDX.prices[0].stale).toBe(false);
  day = "2027-02-02";
  now += 86400000;
  expect((await remote.refresh(true, "IDX")).IDX.prices[0].stale).toBe(true);
});

it("marks a missing gold product as stored even within six hours of its last fetch", async () => {
  const bar = { feed: "gold" as const, symbol: "Antam.1000", value: 1500000, currency: "IDR" as const, sourceAt: now };
  const gold = jest.fn<ReturnType<Adapter>, Parameters<Adapter>>()
    .mockResolvedValueOnce([bar]).mockResolvedValueOnce([{ ...bar, symbol: "UBS.1000" }]);
  const remote = new MarketService(db, "test", clock, () => today, { ...fixtures, gold }, 4000, true);
  await remote.refresh(true, "gold");
  now += 61000;
  const state = await remote.refresh(true, "gold");
  expect(state.gold.prices.map(p => [p.symbol, p.stale])).toEqual([["Antam.1000", true], ["UBS.1000", false]]);
  now += 15 * 60000;
  await remote.refresh(false, "gold");
  expect(gold).toHaveBeenCalledTimes(2);
});
it("deduplicates each feed, persists price time independently of fetch time and never sends holdings", async () => {
  const load = jest.fn(fixtures.US);
  const service = new MarketService(db, "alice", clock, () => today, { ...fixtures, US: load });
  await Promise.all([service.refresh(true), service.refresh(true)]);
  expect(load).toHaveBeenCalledTimes(1);
  expect(load.mock.calls[0][0]).toBe(today);
  const next = new MarketService(db, "alice", clock, () => today);
  await next.refresh(false);
  const us = next.read().US;
  expect(us.calls).toBe(1);
  expect(us.prices[0].sourceAt).toBeLessThan(us.prices[0].fetchedAt);
  expect(new MarketService(db, "bob", clock, () => today).read().US.prices).toEqual([]);
});

it("preserves the last good data when offline or slow and retries with backoff", async () => {
  const base = new MarketService(db, "a", clock, () => today);
  const old = await base.refresh();
  now += 3_600_000;
  const offline: Adapter = async () => {
    throw new Error("no connection");
  };
  const slow: Adapter = () => new Promise(() => {});
  const svc = new MarketService(
    db,
    "a",
    clock,
    () => today,
    { ...fixtures, US: offline, IDX: slow },
    15,
  );
  const result = await svc.refresh(true);
  expect(result.US.status).toBe("offline");
  expect(result.IDX.status).toBe("slow");
  expect(result.IDX.prices[0]).toEqual({ ...old.IDX.prices[0], stale: true });
  expect(result.US.prices[0].value).toBe(old.US.prices[0].value);
  expect(result.US.retryAt - now).toBe(120000);
  now += 61000;
  expect((await svc.refresh(true, "US")).US.calls).toBe(2);
  now += 60000;
  expect((await svc.refresh(true, "US")).US.retryAt - now).toBe(240000);
});
it("ignores wrong symbol, currency, stale and zero quotes, merges partial results by key", async () => {
  const svc = new MarketService(db, "a", clock, () => today);
  const initial = await svc.refresh();
  now += 61000;
  const rows = await fixtures.US(today, new AbortController().signal);
  const [first, second] = rows;
  const mock = new MarketService(db, "a", clock, () => today, {
    ...fixtures,
    US: async () => [
      { ...first, sourceAt: first.sourceAt + 1000, value: 9876 },
      { ...second, symbol: "XYZ.JK" },
      { ...second, currency: "IDR" },
      { ...second, value: 0 },
    ],
    IDX: async () => [
      { ...first, feed: "IDX", currency: "IDR", sourceAt: first.sourceAt - 3 * 86400000 },
    ],
    gold: async () => [{ ...first, feed: "gold", currency: "IDR", symbol: "Antam.123" }],
    fx: async () => [
      {
        ...first,
        feed: "fx",
        currency: "IDR",
        symbol: "USD/IDR",
        sourceAt: first.sourceAt + 86400000,
      },
    ],
  });
  const r = await mock.refresh(true);
  expect(r.US.status).toBe("partial");
  expect(r.US.prices.find((p) => p.symbol === first.symbol)?.value).toBe(9876);
  expect(r.US.prices.find((p) => p.symbol === second.symbol)).toEqual(
    initial.US.prices.find((p) => p.symbol === second.symbol),
  );
  expect(r.IDX.status).toBe("old");
  expect(r.IDX.prices).toEqual(initial.IDX.prices);
  expect(r.fx.status).toBe("invalid");
  expect(r.gold.status).toBe("invalid");
  expect(r.gold.prices).toEqual(initial.gold.prices);
});
it("honors server quota and a persistent daily cap, scoped per feed", async () => {
  const mock = new MarketService(db, "a", clock, () => today, {
    ...fixtures,
    US: async () => {
      throw new QuotaError();
    },
  });
  const initial = await mock.refresh(true);
  expect(initial.US.status).toBe("quota");
  expect(initial.US.retryAt - now).toBe(3600000);
  const svc = new MarketService(db, "a", clock, () => today);
  for (let n = 0; n < dailyLimit + 2; n++) {
    now += 61000;
    await svc.refresh(true, "fx");
  }
  const s = await svc.refresh(true, "US");
  expect(s.US.calls).toBe(1);
  expect(s.IDX.calls).toBe(1);
  expect(s.fx.calls).toBe(dailyLimit);
  expect(s.fx.status).toBe("quota");
  now += 86400000;
  expect((await svc.refresh(true, "fx")).fx.calls).toBe(1);
});
it("revokes late responses on lock", async () => {
  const svc = new MarketService(db, "session", clock, () => today);
  const inFlight = svc.refresh(true);
  svc.stop();
  await expect(inFlight).rejects.toThrow("Locked");
  expect(new MarketService(db, "session", clock, () => today).read().fx.prices).toEqual([]);
});

it("expires on cache age and rejects a source older than the saved observation", async () => {
  const first = new MarketService(db, "a", clock, () => today);
  const prices = await first.refresh();
  now += 3600000;
  expect(first.read().US.prices[0].stale).toBe(true);
  expect(first.read().fx.prices[0].stale).toBe(false);
  const us = await fixtures.US(today, new AbortController().signal);
  const svc = new MarketService(db, "a", clock, () => today, {
    ...fixtures,
    US: async () => us.map((p) => ({ ...p, sourceAt: p.sourceAt - 1000 })),
  });
  const data = await svc.refresh(false);
  expect(data.US.status).toBe("old");
  expect(data.US.prices[0].sourceAt).toBe(prices.US.prices[0].sourceAt);
  expect(data.US.prices[0].stale).toBe(true);
  expect(data.fx.calls).toBe(1);
});

it("keeps online prices isolated, rejects future data, and backs off on provider failure", async () => {
  const source = jest.fn<ReturnType<Adapter>, Parameters<Adapter>>();
  const service = new MarketService(
    db,
    "test",
    clock,
    () => today,
    { ...fixtures, IDX: source },
    4000,
    true,
  );
  const row = {
    feed: "IDX" as const,
    currency: "IDR" as const,
    symbol: "BBCA",
    value: 1250,
    sourceAt: now,
  };
  source.mockResolvedValueOnce([row, { ...row, symbol: "BBRI", sourceAt: now + 1 }]);
  const first = await service.refresh(true, "IDX");
  expect(first.IDX.prices).toHaveLength(1);
  expect(first.IDX.prices[0].provider).toBe("yahoo");
  now += 3600001;
  source.mockRejectedValueOnce(new QuotaError());
  const limited = await service.refresh(true, "IDX");
  expect(limited.IDX.status).toBe("quota");
  expect(limited.IDX.prices[0]).toMatchObject({ value: 1250, stale: true });
  await service.refresh(true, "IDX");
  expect(source).toHaveBeenCalledTimes(2);
  now += 3600001;
  source.mockRejectedValueOnce(new Error("offline"));
  expect((await service.refresh(true, "IDX")).IDX.prices[0].fetchedAt).toBe(row.sourceAt);
  expect(new MarketService(db, "test", clock, () => today).read().IDX.prices).toEqual([]);
});
