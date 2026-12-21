import {
  validateObservation,
  check,
  goldBrands,
  money,
  type GoldEntry,
  type GoldProduct,
} from "./model";

type Buy = Extract<GoldEntry, { action: "buy" }>;
type Sale = Extract<GoldEntry, { action: "sell" }>;
type Quote = Extract<GoldEntry, { action: "quote" }>;
type Piece = { buy: Buy; sale?: Sale };
export function goldProductKey(p: GoldProduct) {
  return p.brand + "." + p.weightMg;
}

function validateProduct(p: GoldProduct) {
  check(goldBrands.includes(p.brand) && money(p.weightMg) > 0, "Invalid gold product");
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
  buy: ["account", "price", "fee", "brand", "weightMg"],
  sell: ["account", "price", "fee", "reference"],
  quote: ["price", "brand", "weightMg", "basis", "demoAt", "fetchedAt"],
  goal: ["targetMg"],
};
export class GoldBook {
  private pieces = new Map<string, Piece>();
  private marks = new Map<string, Quote[]>();
  private history: GoldEntry[] = [];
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
    check(
      e.amount === goldSettlement(e.action, e.price, e.fee) &&
        typeof e.account === "string" &&
        e.account.length,
      "Invalid gold settlement",
    );
    if (e.action === "buy") {
      validateProduct(e);
      check(!this.pieces.has(e.id), "Duplicate piece");
      this.pieces.set(e.id, { buy: e });
      return -e.amount;
    }
    const piece = this.pieces.get(e.reference);
    check(piece && !piece.sale, "Unknown or sold piece");
    piece.sale = e;
    return e.amount;
  }
  report() {
    let realized = 0;
    const pieces = [...this.pieces.values()].map(({ buy, sale }) => {
      const quotes = this.marks.get(goldProductKey(buy)) ?? [];
      const quote = quotes.at(-1);
      const value = quote && !sale ? buybackValue(quote) : null;
      const gain = sale ? sale.amount - buy.amount : value === null ? null : value - buy.amount;
      if (sale) realized = money(realized + (sale.amount - buy.amount));
      return { buy, sale, quote, value, gain };
    });
    const held = pieces.filter((p) => !p.sale);
    function aggregate(list: typeof held) {
      const weightMg = list.reduce((n, p) => money(n + p.buy.weightMg), 0);
      const cost = list.reduce((n, p) => money(n + p.buy.amount), 0);
      const missing = list.filter((p) => p.value === null).length;
      const pricedValue = list.reduce((n, p) => (p.value === null ? n : money(n + p.value)), 0);
      const value = missing ? null : pricedValue;
      return {
        weightMg,
        cost,
        missing,
        pricedValue,
        value,
        unrealized: value === null ? null : value - cost,
      };
    }
    const brands = goldBrands.flatMap((brand) => {
      const rows = held.filter((p) => p.buy.brand === brand);
      return rows.length ? [{ brand, count: rows.length, ...aggregate(rows) }] : [];
    });
    return {
      pieces,
      held,
      brands,
      history: this.history,
      marks: this.marks,
      targetMg: this.targetMg,
      realized,
      ...aggregate(held),
    };
  }
}
