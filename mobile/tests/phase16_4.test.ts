import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID } from "node:crypto";
import { LocalAccess } from "../src/data/access";
import { parseIdx, parseGold, onlineAdapters, symbols } from "../src/data/online";
import { idxEntry } from "../src/data/idx";
import { eligiblePrice } from "../src/data/valuation";

const day = "2027-01-22";
const now = Date.parse(day + "T16:00:00+07:00");
const meta = {
  symbol: "BBCA.JK",
  currency: "IDR",
  exchangeName: "JKT",
  instrumentType: "EQUITY",
  regularMarketTime: now / 1000 - 60,
  regularMarketPrice: 1500,
};
const stocks = (m = meta) => ({
  spark: { result: [{ symbol: m.symbol, response: [{ meta: m }] }] },
});
const bar = {
  source: "galeri24",
  material: "gold",
  materialType: "ANTAM",
  weight: 1,
  weightUnit: "gr",
  sellPrice: 1600000,
  buybackPrice: 1300000,
  currency: "IDR",
  recordedDate: day,
};
const bars = { success: true, data: [bar] };
it("accepts only exact rupiah equities and standard bars with dated per-bar buyback", () => {
  expect(parseIdx(stocks())[0]).toMatchObject({
    symbol: "BBCA",
    value: 1500,
    sourceAt: now - 60000,
  });
  for (const change of [
    { currency: "USD" },
    { exchangeName: "NYQ" },
    { regularMarketPrice: -1 },
    { symbol: "FAKE.JK" },
    { regularMarketTime: 0 },
  ])
    expect(parseIdx(stocks({ ...meta, ...change }))).toEqual([]);
  expect(
    parseGold({
      success: true,
      data: [
        bar,
        { ...bar, materialType: "UBS", weight: 0.5 },
        { ...bar, materialType: "ANTAM MULIA RETRO" },
        { ...bar, materialType: "UBS", buybackPrice: null },
        { ...bar, recordedDate: "2027-02-31" },
        { ...bar, weightUnit: "kg" },
      ],
    }).map((p) => [p.symbol, p.value]),
  ).toEqual([
    ["Antam.1000", 1300000],
    ["UBS.500", 1300000],
  ]);
  expect(parseGold({ success: true, data: [bar, { ...bar, buybackPrice: 1 }] })).toEqual([]);
});
function setup(clock = () => now) {
  const file = new DatabaseSync(":memory:");
  const store = new Map<string, string>();
  const app = new LocalAccess(
    {
      execSync: (q) => file.exec(q),
      runSync: (q, ...args) => file.prepare(q).run(...args),
      getAllSync: <T>(q: string, ...args: (string | number | null)[]) =>
        file.prepare(q).all(...args) as T[],
      isInTransactionSync: () => file.isTransaction,
    },
    {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
    },
    () => new Uint8Array(randomBytes(32)),
    randomUUID,
    clock,
  );
  const get = jest.fn(async (url: string) => (url.includes("galeri24") ? bars : stocks()));
  app.onlineSources = onlineAdapters(get);
  const pin = "123456";
  app.enroll("fresh", app.challenge(pin), pin);
  return { file, app, pin, get };
}
it("values a Sunday holding at Friday's close without duplicating cash or quotes", async () => {
  let time = now + 2 * 86400000;
  const { app, file } = setup(() => time);
  try {
    app.stock(idxEntry({
      action: "add",
      id: "weekend",
      date: "2027-01-24",
      ticker: "BBCA",
      broker: "idx:Sample",
      price: 1200,
      lots: 2,
      account: "",
    }));
    const before = app.summary();
    app.setOnlinePrices(true);
    await app.refreshPrices(true, "IDX");
    time += 3600001;
    await app.refreshPrices(true, "IDX");
    const after = app.summary();
    expect(after.cash).toBe(before.cash);
    expect(after.netWorth).toBe(before.netWorth + 60000);
    expect(after.wallet.stocks).toMatchObject({ value: 300000, cost: 240000 });
    expect(after.activity.book.events).toHaveLength(before.activity.book.events.length + 1);
  } finally {
    file.close();
  }
});
it("applies a cached IDX close to a new broker and retains it after relocking offline", async () => {
  const { app, file, pin, get } = setup();
  try {
    get.mockImplementation(async () =>
      stocks({ ...meta, regularMarketTime: meta.regularMarketTime - 86400 }),
    );
    app.setOnlinePrices(true);
    await app.refreshPrices(true, "IDX");
    const calls = get.mock.calls.length;
    const order = idxEntry({
      action: "add",
      id: "existing",
      date: day,
      ticker: "BBCA",
      broker: "idx:Sample",
      price: 1200,
      lots: 2,
      account: "",
    });
    app.stock(order);
    app.stock(order);
    expect(get).toHaveBeenCalledTimes(calls);
    expect(app.summary().wallet.stocks).toMatchObject({ value: 300000, cost: 240000 });
    app.setOnlinePrices(false);
    app.lock();
    app.unlock(pin);
    expect(app.summary().wallet.stocks).toMatchObject({ value: 300000, cost: 240000 });
  } finally {
    file.close();
  }
});
it("uses a fixed public catalog, requires opt-in, updates noncash valuations and protects manual prices", async () => {
  const { app, file, get } = setup();
  app.wallet({
    action: "open",
    id: "broker-private",
    name: "My Broker",
    currency: "IDR",
    type: "rdn",
    amount: 0,
    date: day,
  });
  app.stock({
    kind: "stock",
    id: "holding",
    action: "holding",
    lots: 2,
    averageHundredths: 100000,
    amount: 0,
    exchange: "IDX",
    currency: "IDR",
    date: day,
    ticker: "BBCA",
    broker: "broker-private",
  });
  app.gold({
    kind: "gold",
    id: "old",
    action: "opening",
    amount: 0,
    currency: "IDR",
    date: day,
    brand: "Antam",
    weightMg: 1000,
  });
  await app.refreshPrices();
  expect(get).not.toHaveBeenCalled();
  app.setOnlinePrices(true);
  await app.refreshPrices();
  expect(get.mock.calls.map(([url]) => url).join(" ")).not.toMatch(/broker-private|My Broker/);
  expect(get.mock.calls[0][0]).toContain(symbols[1] + ".JK");
  const s = app.summary();
  expect(s.cash).toBe(0);
  expect(s.netWorth).toBe(1600000);
  expect(s.wallet.gold.held[0].quote?.provider).toBe("galeri24");
  expect(s.wallet.stocks.positions[0].unrealized).toBe(100000);
  await app.refreshPrices();
  expect(app.summary().activity.book.events).toHaveLength(s.activity.book.events.length);
  app.stock({
    id: "manual",
    kind: "stock",
    ticker: "BBCA",
    currency: "IDR",
    exchange: "IDX",
    action: "quote",
    price: 1900,
    fx: 10000,
    date: day,
    amount: 0,
  });
  expect(eligiblePrice(app.summary().activity.book, day, app.marketState().IDX.prices[0])).toBe(
    false,
  );
  app.setOnlinePrices(false);
  expect(app.marketState().IDX.prices.some((p) => p.symbol === "BBCA")).toBe(false);
  app.lock();
  expect(() => app.setOnlinePrices(true)).toThrow();
  file.close();
});
