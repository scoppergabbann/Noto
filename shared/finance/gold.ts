import {
  calendarDay,
  validateObservation,
  check,
  goldBrands,
  money,
  type GoldEntry,
  type GoldProduct,
} from "./model";

type Buy = Extract<GoldEntry, { action: "buy" }>;
type Opening = Extract<GoldEntry, { action: "opening" }>;
type Acquisition = Buy | Opening;
type Sale = Extract<GoldEntry, { action: "sell" }>;
type Quote = Extract<GoldEntry, { action: "quote" }>;
type Piece = {
  buy: Acquisition;
  count: number;
  cost: number | null;
  sale?: Sale;
  sold: number;
  removed?: boolean;
};
export function goldRatio(price: number, n: number, d: number) {
  check(money(price) >= 0 && money(n) > 0 && money(d) > 0, "Invalid ratio");
  return money(Number((BigInt(price) * BigInt(n) + BigInt(d) / BigInt(2)) / BigInt(d)));
}
export function goldAcquisitionCost(entry: Acquisition): number | null {
  return entry.action === "buy" ? entry.amount : (entry.cost ?? null);
}
export function goldProductKey(p: GoldProduct) {
  return p.brand + "." + p.weightMg;
}

function validateProduct(p: GoldProduct) {
  check(
    (goldBrands.some((b) => b === p.brand) ||
      (typeof p.brand === "string" &&
        /^custom:[^\r\n]{1,50}$/.test(p.brand) &&
        !!p.brand.slice(7).trim())) &&
      money(p.weightMg) > 0,
    "Invalid gold product",
  );
}

// One dated observation applies only to this brand and denomination.
// Convert IDR per gram to whole IDR per piece once, rounding halves up.
export function buybackValue(q: Quote) {
  validateProduct(q);
  check(money(q.price) > 0 && (q.basis === "gram" || q.basis === "piece"), "Invalid buyback");
  const value =
    q.basis === "piece"
      ? q.price
      : money(Number((BigInt(q.price) * BigInt(q.weightMg) + BigInt(500)) / BigInt(1000)));
  check(value > 0, "Invalid buyback value");
  return value;
}

export function goldSettlement(action: "buy" | "sell", price: number, fee: number) {
  check(money(price) > 0 && money(fee) >= 0, "Invalid gold price");
  const amount = money(action === "buy" ? price + fee : price - fee);
  check(amount > 0, "Invalid settlement");
  return amount;
}

// Keep the journal closed to attachments, private notes and location metadata.
const fields = {
  buy: ["account", "price", "fee", "brand", "weightMg", "count", "purchased"],
  opening: ["brand", "weightMg", "cost", "count", "purchased", "independent"],
  sell: ["account", "price", "fee", "reference", "count"],
  correct: ["reference", "brand", "weightMg", "count", "cost", "purchased"],
  remove: ["reference"],
  rate: ["brand", "price"],
  quote: ["price", "brand", "weightMg", "basis", "demoAt", "fetchedAt", "provider"],
  goal: ["targetMg"],
};
export class GoldBook {
  private pieces = new Map<string, Piece>();
  private marks = new Map<string, Quote[]>();
  private history: GoldEntry[] = [];
  private manual = new Map<GoldProduct["brand"], Extract<GoldEntry, { action: "rate" }>>();
  private sales: {
    event: Sale;
    product: GoldProduct;
    count: number;
    cost: number | null;
    gain: number | null;
  }[] = [];
  private targetMg: number | null = null;
  apply(e: GoldEntry) {
    check(
      e.currency === "IDR" && Object.prototype.hasOwnProperty.call(fields, e.action),
      "Invalid gold entry",
    );
    const allowed = ["id", "date", "currency", "kind", "amount", "action", ...fields[e.action]];
    check(
      Object.keys(e).every((k) => allowed.includes(k)),
      "Unsupported gold fields",
    );
    this.history.push(e);
    if (e.action === "goal") {
      check(e.amount === 0 && money(e.targetMg) > 0, "Invalid gold goal");
      this.targetMg = e.targetMg;
      return 0;
    }
    if (e.action === "quote") {
      validateObservation(e);
      check(e.amount === 0, "Unexpected quote cash");
      buybackValue(e);
      const key = goldProductKey(e);
      const series = this.marks.get(key) ?? [];
      if (series.at(-1)?.date === e.date) series.pop();
      series.push(e);
      this.marks.set(key, series);
      return 0;
    }
    if (e.action === "rate") {
      validateProduct({ brand: e.brand, weightMg: 1000 });
      check(!e.amount && money(e.price) >= 0, "Invalid manual price");
      this.manual.set(e.brand, e);
      return 0;
    }
    if (e.action === "buy" || e.action === "opening" || e.action === "correct") {
      validateProduct(e);
      const count = e.count === undefined ? 1 : e.count;
      check(
        money(count) > 0 &&
          money(count * e.weightMg) > 0 &&
          (!e.purchased || calendarDay(e.purchased) <= e.date),
        "Invalid batch",
      );
      if (e.action === "correct") {
        const p = this.pieces.get(e.reference);
        check(!e.amount && p?.count && money(e.cost) > 0, "Invalid correction");
        // Adjust only unsold inventory. Original settlements and sold basis remain immutable.
        p.count = count;
        p.cost = e.cost;
        p.buy = { ...p.buy, brand: e.brand, weightMg: e.weightMg, count, purchased: e.purchased };
        return 0;
      }
      if (e.action === "opening") {
        check(
          e.amount === 0 && (e.independent === undefined || e.independent === true),
          "Unexpected opening cash",
        );
        if (e.cost !== undefined) check(money(e.cost) > 0, "Invalid gold cost");
      } else
        check(
          e.amount === goldSettlement("buy", e.price, e.fee) &&
            typeof e.account === "string" &&
            e.account.length,
          "Invalid settlement",
        );
      check(!this.pieces.has(e.id), "Duplicate piece");
      this.pieces.set(e.id, { buy: e, count, cost: goldAcquisitionCost(e), sold: 0 });
      return e.action === "buy" ? -e.amount : 0;
    }
    const piece = this.pieces.get(e.reference);
    check(piece && piece.count > 0, "Unknown or sold piece");
    if (e.action === "remove") {
      check(e.amount === 0, "Unexpected cash");
      piece.removed = true;
      piece.count = 0;
      piece.cost = 0;
      return 0;
    }
    const count = e.count === undefined ? 1 : e.count;
    check(
      e.amount === goldSettlement("sell", e.price, e.fee) &&
        money(count) > 0 &&
        count <= piece.count &&
        ("account" in e
          ? typeof e.account === "string" && e.account.length
          : e.count !== undefined),
      "Invalid settlement",
    );
    const cost = piece.cost === null ? null : goldRatio(piece.cost, count, piece.count);
    this.sales.push({
      event: e,
      product: { brand: piece.buy.brand, weightMg: piece.buy.weightMg },
      count,
      cost,
      gain: cost === null ? null : money(e.amount - cost),
    });
    piece.count -= count;
    piece.sold += count;
    if (!piece.count) piece.sale = e;
    else if (piece.cost !== null && cost !== null) piece.cost -= cost;
    return e.amount;
  }
  report() {
    const realizedMissing = this.sales.filter((s) => s.cost === null).length;
    const knownRealized = this.sales.reduce((v, s) => money(v + (s.gain ?? 0)), 0);
    const pieces = [...this.pieces.values()]
      .filter((p) => !p.removed)
      .map(({ buy, sale, count, cost, sold }) => {
        const rate = this.manual.get(buy.brand);
        const quote: Quote | undefined = rate?.price
          ? {
              kind: "gold",
              currency: "IDR",
              id: rate.id,
              amount: 0,
              date: rate.date,
              action: "quote",
              basis: "gram",
              brand: buy.brand,
              weightMg: buy.weightMg,
              price: rate.price,
            }
          : this.marks.get(goldProductKey(buy))?.at(-1);
        const value =
          quote && !sale
            ? quote.basis === "gram"
              ? goldRatio(quote.price, buy.weightMg * count, 1000)
              : money(buybackValue(quote) * count)
            : null;
        const gain =
          cost === null ? null : sale ? sale.amount - cost : value === null ? null : value - cost;
        return { buy, sale, count, sold, quote, cost, value, gain };
      });
    const held = pieces.filter((p) => p.count > 0);
    function aggregate(list: typeof held) {
      const weightMg = list.reduce((n, p) => money(n + p.buy.weightMg * p.count), 0);
      const costMissing = list.filter((p) => p.cost === null).length;
      const knownCost = list.reduce((n, p) => (p.cost === null ? n : money(n + p.cost)), 0);
      const cost = costMissing ? null : knownCost;
      const missing = list.filter((p) => p.value === null).length;
      const pricedValue = list.reduce((n, p) => (p.value === null ? n : money(n + p.value)), 0);
      const value = missing ? null : pricedValue;
      return {
        weightMg,
        knownCost,
        costMissing,
        cost,
        missing,
        pricedValue,
        value,
        unrealized: value === null || cost === null ? null : value - cost,
      };
    }
    const brands = [...new Set([...goldBrands, ...held.map((p) => p.buy.brand)])].flatMap(
      (brand) => {
        const rows = held.filter((p) => p.buy.brand === brand);
        return rows.length
          ? [{ brand, count: rows.reduce((n, p) => n + p.count, 0), ...aggregate(rows) }]
          : [];
      },
    );
    return {
      pieces,
      held,
      brands,
      history: this.history,
      marks: this.marks,
      targetMg: this.targetMg,
      manual: this.manual,
      sales: this.sales,
      knownRealized,
      realizedMissing,
      realized: realizedMissing ? null : knownRealized,
      ...aggregate(held),
    };
  }
}
