import {
  validateObservation,
  type RateEntry,
  check,
  money,
  type Account,
  type Currency,
  type Exchange,
  type StockEntry,
} from "./model";

// Millionths of a share. Prices and cash are in whole rupiah or US cents.
// FX is hundredths of a rupiah per USD. Round halves up only at posting boundaries.
export const shareScale = 1_000_000;
export function market(currency: Currency): Exchange {
  return currency === "IDR" ? "IDX" : "US";
}
export function lotSize(exchange: Exchange) {
  return exchange === "IDX" ? 100 : 1;
}
function ratio(n: number, multiplier: number, divisor: number) {
  const product = BigInt(money(n)) * BigInt(money(multiplier));
  const d = BigInt(money(divisor));
  check(product >= BigInt(0) && d > BigInt(0), "Invalid ratio");
  return money(Number((product + d / BigInt(2)) / d));
}
export function shareValue(units: number, price: number, divisor = 1) {
  return ratio(units, price, money(shareScale * divisor));
}
function rupiah(amount: number, fx: number) {
  return ratio(amount, fx, 10000);
}
type CashEvent = Extract<StockEntry, { fee: number }>;
export function idxFee(action: "buy" | "sell", gross: number) {
  return ratio(gross, action === "buy" ? 15 : 25, 10000);
}
function emptyParcel(account: string): Parcel {
  return {
    account,
    units: 0,
    cost: 0,
    costIdr: 0,
    realized: 0,
    realizedFx: 0,
    dividends: 0,
    fees: 0,
    taxes: 0,
  };
}

export function settlement(action: CashEvent["action"], gross: number, fee: number, tax: number) {
  check(money(fee) >= 0 && money(tax) >= 0 && money(gross) > 0, "Invalid charges");
  const charges = money(fee + tax);
  const result = money(action === "buy" ? gross + charges : gross - charges);
  check(result > 0, "Invalid proceeds");
  return result;
}

type Parcel = {
  account: string;
  units: number;
  cost: number;
  costIdr: number;
  realized: number;
  realizedFx: number;
  dividends: number;
  fees: number;
  taxes: number;
};
type Mark = {
  date: string;
  price: number;
  divisor: number;
  source: "trade" | "quote" | "demo" | "yahoo";
  sourceAt?: number;
  indexPoints?: number;
};
type Instrument = {
  ticker: string;
  exchange: Exchange;
  sector: string;
  watched: boolean;
  target?: number;
  history: StockEntry[];
  prices: Mark[];
  parcels: Map<string, Parcel>;
};

function postCash(p: Parcel, e: CashEvent) {
  const gross = e.action === "dividend" ? e.gross : shareValue(e.units, e.price);
  check(e.amount === settlement(e.action, gross, e.fee, e.tax), "Inconsistent settlement");
  p.fees = money(p.fees + e.fee);
  p.taxes = money(p.taxes + e.tax);
  if (e.action === "dividend") {
    check(p.units > 0, "No holding for dividend");
    p.dividends = money(p.dividends + e.amount);
    return;
  }
  check(
    money(e.units) > 0 && (e.exchange === "US" || e.units % shareScale === 0),
    "Invalid share quantity",
  );
  if (e.action === "buy") {
    p.units = money(p.units + e.units);
    p.cost = money(p.cost + e.amount);
    p.costIdr = money(p.costIdr + rupiah(e.amount, e.fx));
  } else {
    check(e.action === "sell" && e.units <= p.units, "Insufficient shares");
    const sold = ratio(p.cost, e.units, p.units);
    const historic = ratio(p.costIdr, e.units, p.units);
    p.realized = money(p.realized + money(e.amount - sold));
    p.realizedFx = money(p.realizedFx + money(rupiah(sold, e.fx) - historic));
    p.cost -= sold;
    p.costIdr -= historic;
    p.units -= e.units;
  }
}

export class StockBook {
  private instruments = new Map<string, Instrument>();
  private fx?: { rate: number; date: string; source: "trade" | "quote" | "demo" };
  applyRate(e: RateEntry) {
    check(e.amount === 0 && e.currency === "USD" && money(e.rate) > 0, "Invalid rate");
    validateObservation(e);
    this.fx = { rate: e.rate, date: e.date, source: e.demoAt ? "demo" : "quote" };
  }
  constructor(
    private accounts: Account[],
    private currency: Currency,
  ) {}
  apply(e: StockEntry) {
    const { exchange, ticker, action, date } = e;
    check(
      exchange === market(this.currency) &&
        typeof ticker === "string" &&
        (exchange === "IDX" ? /^[A-Z][A-Z0-9]{2,5}$/ : /^[A-Z][A-Z0-9]{0,5}([.-][A-Z])?$/).test(
          ticker,
        ),
      "Invalid market or ticker",
    );
    const instrument: Instrument = this.instruments.get(ticker) ?? {
      exchange,
      ticker,
      watched: false,
      sector: "",
      parcels: new Map(),
      history: [],
      prices: [],
    };
    const { parcels, history, prices } = instrument;
    this.instruments.set(ticker, instrument);
    history.push(e);
    if (action === "quote" && "demoAt" in e) {
      validateObservation(e);
      check(e.demoAt && !("fx" in e) && !e.indexPoints, "Invalid market price");
    } else if (
      action === "buy" ||
      action === "sell" ||
      action === "dividend" ||
      action === "quote"
    ) {
      check(money(e.fx) > 0 && (exchange === "US" || e.fx === 10000), "Invalid FX");
      // Settlement FX still determines cost and proceeds. A trade cannot replace a manual valuation rate.
      if (action === "quote" || this.fx?.source !== "quote")
        this.fx = { rate: e.fx, date, source: action === "quote" ? "quote" : "trade" };
    }
    const simple = action === "holding" ? e.mode !== undefined : "broker" in e;
    if (simple) {
      check(
        exchange === "IDX" &&
          e.currency === "IDR" &&
          "broker" in e &&
          typeof e.broker === "string" &&
          ((/^idx:[^\r\n]{1,50}$/.test(e.broker) && !!e.broker.slice(4).trim()) ||
            this.accounts.some(
              (a) => a.id === e.broker && a.type === "rdn" && a.currency === "IDR",
            )),
        "Invalid broker",
      );
      if (action === "buy" || action === "sell" || action === "dividend") {
        check(
          e.tax === 0 &&
            (action === "dividend"
              ? e.fee === 0
              : e.units % (100 * shareScale) === 0 &&
                e.fee === idxFee(action, shareValue(e.units, e.price))),
          "Invalid IDX settlement",
        );
        if ("account" in e)
          check(
            this.accounts.some(
              (a) => a.id === e.account && a.currency === "IDR" && a.type !== "asset",
            ),
            "Invalid cash account",
          );
      }
    }
    if (action === "quote" || (!simple && (action === "buy" || action === "sell"))) {
      check(money(e.price) > 0, "Invalid price");
      const indexPoints = action === "quote" ? e.indexPoints : undefined;
      if (indexPoints !== undefined) check(money(indexPoints) > 0, "Invalid benchmark");
      // Keep the last observed price each day. An index observation must be paired explicitly.
      if (prices.at(-1)?.date === date) prices.pop();
      prices.push({
        date,
        price: e.price,
        divisor: 1,
        source:
          action === "quote"
            ? "demoAt" in e
              ? e.provider === "yahoo"
                ? "yahoo"
                : "demo"
              : "quote"
            : "trade",
        ...("demoAt" in e ? { sourceAt: e.demoAt } : {}),
        indexPoints,
      });
    }
    if (action === "holding" && e.mode !== undefined) {
      const p = parcels.get(e.broker) ?? emptyParcel(e.broker);
      check(
        e.amount === 0 &&
          !("account" in e) &&
          !("price" in e) &&
          !("fee" in e) &&
          !("tax" in e) &&
          ["add", "edit", "remove"].includes(e.mode),
        "Invalid correction",
      );
      check(e.mode === "add" ? !p.units : !!p.units, "Position changed");
      check(
        e.mode === "remove"
          ? e.lots === 0 && e.averageHundredths === 0
          : money(e.lots) > 0 && money(e.averageHundredths) > 0,
        "Invalid position",
      );
      p.units = money(e.lots * 100 * shareScale);
      p.cost = p.costIdr = money(e.lots * e.averageHundredths);
      parcels.set(e.broker, p);
      return 0;
    }
    if (action === "holding") {
      check(
        exchange === "IDX" &&
          e.currency === "IDR" &&
          e.amount === 0 &&
          !("account" in e) &&
          !("price" in e) &&
          !("fee" in e) &&
          !("tax" in e) &&
          money(e.lots) > 0 &&
          money(e.averageHundredths) > 0,
        "Invalid opening position",
      );
      check(
        this.accounts.some((a) => a.id === e.broker && a.type === "rdn" && a.currency === "IDR"),
        "Invalid brokerage account",
      );
      check(!parcels.has(e.broker), "Position already recorded");
      const units = money(e.lots * lotSize(exchange) * shareScale);
      // Each IDX lot contains 100 shares, cancelling the hundredths in the average.
      const cost = money(e.lots * e.averageHundredths);
      parcels.set(e.broker, {
        account: e.broker,
        units,
        cost,
        costIdr: cost,
        realized: 0,
        realizedFx: 0,
        dividends: 0,
        fees: 0,
        taxes: 0,
      });
      return 0;
    }
    if (action === "buy" || action === "sell" || action === "dividend") {
      const broker = e.broker ?? ("account" in e ? e.account : undefined);
      check(
        broker &&
          (simple ||
            this.accounts.some(
              (a) => a.id === broker && a.type === "rdn" && a.currency === e.currency,
            )),
        "Invalid brokerage account",
      );
      const parcel = parcels.get(broker) ?? emptyParcel(broker);
      postCash(parcel, e);
      parcels.set(broker, parcel);
      return action === "buy" ? -e.amount : e.amount;
    }
    check(e.amount === 0 && !("account" in e), "Unexpected cash");
    switch (action) {
      case "split":
        check(
          money(e.factor) > 1 && e.factor <= 1000 && (prices.length > 0 || parcels.size > 0),
          "Invalid split",
        );
        for (const p of parcels.values()) p.units = money(p.units * e.factor);
        for (const mark of prices) {
          mark.divisor = money(mark.divisor * e.factor);
          money(mark.divisor * shareScale);
        }
        if (instrument.target)
          instrument.target = ratio(instrument.target, 1, e.factor) || undefined;
        break;
      case "watch":
        check(
          typeof e.watched === "boolean" &&
            typeof e.sector === "string" &&
            e.sector.length <= 60 &&
            (e.target === undefined || money(e.target) > 0),
          "Invalid watchlist",
        );
        instrument.watched = e.watched;
        instrument.target = e.target;
        instrument.sector = e.sector;
        break;
      case "journal":
        check(e.note?.trim() && e.note.length <= 500, "Missing note");
        break;
      case "quote":
        break;
      default:
        throw new Error("Unknown stock action");
    }
    return 0;
  }
  report() {
    const rate =
      this.fx?.rate ??
      (this.currency === "IDR" && [...this.instruments.values()].some((i) => i.parcels.size)
        ? 10000
        : undefined);
    const instruments = [...this.instruments.values()];
    const positions = instruments.flatMap(({ ticker, exchange, prices, parcels }) =>
      [...parcels.values()].map((p) => {
        const mark = prices.at(-1);
        check(rate && (mark || exchange === "IDX"), "Missing valuation");
        const value = mark ? shareValue(p.units, mark.price, mark.divisor) : p.cost;
        return {
          ...p,
          ticker,
          exchange,
          value,
          priced: !!mark,
          average: p.units ? ratio(p.cost, shareScale, p.units) : null,
          unrealized: money(value - p.cost),
          unrealizedFx: money(rupiah(p.cost, rate) - p.costIdr),
        };
      }),
    );
    const sum = (
      field:
        | "value"
        | "realized"
        | "unrealized"
        | "cost"
        | "dividends"
        | "realizedFx"
        | "unrealizedFx",
    ) => positions.reduce((n, p) => money(n + p[field]), 0);
    const value = sum("value");
    return {
      instruments,
      positions,
      fx: this.fx,
      value,
      valueIdr: rate ? rupiah(value, rate) : null,
      cost: sum("cost"),
      unrealized: sum("unrealized"),
      realized: sum("realized"),
      dividends: sum("dividends"),
      realizedFx: sum("realizedFx"),
      unrealizedFx: sum("unrealizedFx"),
    };
  }
}

// Price return in the listing currency, excluding dividends and trading costs.
// Never interpolate an index across dates or compare different intervals.
export function comparePrices(prices: Mark[], from: string, to: string) {
  const start = prices.find((p) => p.date === from),
    end = prices.find((p) => p.date === to);
  if (from >= to || !start?.indexPoints || !end?.indexPoints) return null;
  return {
    stock: end.price / end.divisor / (start.price / start.divisor) - 1,
    index: end.indexPoints / start.indexPoints - 1,
  };
}
