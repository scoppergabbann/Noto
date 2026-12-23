import { calendarDay } from "../../../shared/finance";
import type { Adapters, Row } from "./market";

// Both batches are identical for every profile. Never derive a URL from holdings.
export const symbols = (
  "BBCA BBRI BMRI BBNI BRIS TLKM ASII AMRT ADRO ANTM BREN BYAN GOTO ICBP INDF UNVR BUMI PTBA MDKA PGAS " +
  "EXCL ISAT KLBF CPIN UNTR SMGR TPIA INCO AKRA BRPT ITMG MAPI MEDC PANI CUAN DSSA BBTN BMTR JPFA JSMR"
).split(" ");
const brands = new Map([
  ["ANTAM", "Antam"],
  ["UBS", "UBS"],
  ["GALERI 24", "Galeri24"],
]);
const weights = [500, 1000, 2000, 3000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];
export const products = Array.from(brands.values()).flatMap((b) => weights.map((w) => b + "." + w));
export class QuotaError extends Error {}
type Json = Record<string, unknown>;
function object(v: unknown): Json {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : {};
}
function positive(v: unknown): v is number {
  return typeof v === "number" && Number.isSafeInteger(v) && v > 0 && v <= 1e12;
}
function unique(rows: Row[]) {
  const found = new Map<string, Row | null>();
  for (const row of rows) found.set(row.symbol, found.has(row.symbol) ? null : row);
  return [...found.values()].filter((r): r is Row => !!r);
}
export function parseIdx(body: unknown): Row[] {
  const spark = object(object(body).spark);
  if (spark.error || !Array.isArray(spark.result) || spark.result.length > 100) return [];
  const rows: Row[] = [];
  for (const entry of spark.result) {
    const item = object(entry);
    if (!Array.isArray(item.response) || item.response.length !== 1) continue;
    const m = object(object(item.response[0]).meta);
    if (
      typeof item.symbol !== "string" ||
      !item.symbol.endsWith(".JK") ||
      item.symbol !== m.symbol ||
      m.currency !== "IDR" ||
      m.exchangeName !== "JKT" ||
      m.instrumentType !== "EQUITY" ||
      !positive(m.regularMarketPrice) ||
      !positive(m.regularMarketTime)
    )
      continue;
    const symbol = item.symbol.slice(0, -3);
    if (symbols.includes(symbol))
      rows.push({
        feed: "IDX",
        symbol,
        currency: "IDR",
        value: m.regularMarketPrice,
        sourceAt: m.regularMarketTime * 1000,
      });
  }
  return unique(rows);
}
export function parseGold(body: unknown): Row[] {
  const data = object(body).data;
  if (object(body).success !== true || !Array.isArray(data) || data.length > 1000) return [];
  const rows: Row[] = [];
  for (const entry of data) {
    const r = object(entry);
    const brand = typeof r.materialType === "string" ? brands.get(r.materialType) : undefined;
    if (
      !brand ||
      r.source !== "galeri24" ||
      r.material !== "gold" ||
      r.weightUnit !== "gr" ||
      typeof r.weight !== "number" ||
      !weights.includes(r.weight * 1000) ||
      r.currency !== "IDR" ||
      !positive(r.buybackPrice) ||
      typeof r.recordedDate !== "string"
    )
      continue;
    try {
      const sourceAt = Date.parse(calendarDay(r.recordedDate) + "T00:00:00+07:00");
      rows.push({
        feed: "gold",
        symbol: brand + "." + r.weight * 1000,
        currency: "IDR",
        value: r.buybackPrice,
        sourceAt,
      });
    } catch {
      continue;
    }
  }
  return unique(rows);
}
async function request(url: string, signal: AbortSignal): Promise<unknown> {
  const res = await fetch(url, {
    signal,
    credentials: "omit",
    headers: { Accept: "application/json" },
  });
  if (res.status === 429) throw new QuotaError();
  if (!res.ok || Number(res.headers.get("content-length")) > 1000000)
    throw new Error("Unavailable");
  const raw = await res.text();
  if (raw.length > 1000000) throw new Error("Oversize price response");
  return JSON.parse(raw);
}
export function onlineAdapters(get = request): Pick<Adapters, "IDX" | "gold"> {
  return {
    IDX: async (_, signal) => {
      const batches = [symbols.slice(0, 20), symbols.slice(20)];
      const results = await Promise.allSettled(
        batches.map(async (batch) => {
          const tickers = batch.map((s) => s + ".JK").join(",");
          const json = await get(
            "https://query1.finance.yahoo.com/v7/finance/spark?symbols=" +
              tickers +
              "&range=5d&interval=1d",
            signal,
          );
          return parseIdx(json).filter((r) => batch.includes(r.symbol));
        }),
      );
      const rows = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      const failure = results.find((r) => r.status === "rejected");
      if (!rows.length && failure?.status === "rejected") throw failure.reason;
      return rows;
    },
    gold: async (_, signal) =>
      parseGold(
        await get("https://logam-mulia-api.iamutaki.workers.dev/api/prices/galeri24", signal),
      ),
  };
}
