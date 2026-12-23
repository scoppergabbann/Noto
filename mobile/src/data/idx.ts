import {
  check,
  idxFee,
  money,
  shareScale,
  settlement,
  type StockEntry,
} from "../../../shared/finance";
export type Mode = "add" | "edit" | "remove" | "buy" | "sell" | "dividend";
type Draft = {
  id: string;
  date: string;
  ticker: string;
  broker: string;
  lots: number;
  price: number;
  action: Mode;
  account: string;
};
export const lot = 100 * shareScale;
export function idxEntry({
  id,
  date,
  ticker,
  broker,
  lots,
  price,
  action,
  account,
}: Draft): StockEntry {
  const base = {
    kind: "stock",
    exchange: "IDX",
    currency: "IDR",
    id,
    date,
    ticker,
    broker,
  } as const;
  if (action === "remove")
    return { ...base, action: "holding", mode: action, lots: 0, averageHundredths: 0, amount: 0 };
  check(price > 0 && (action === "dividend" || money(lots) > 0), "Invalid quantity");
  if (action === "add" || action === "edit")
    return {
      ...base,
      action: "holding",
      mode: action,
      lots,
      averageHundredths: money(Math.round(price * 100)),
      amount: 0,
    };
  const cash = { ...base, ...(account ? { account } : {}), tax: 0, fx: 10000 };
  if (action === "dividend") return { ...cash, action, gross: money(price), amount: price, fee: 0 };
  const gross = money(lots * 100 * money(price)),
    fee = idxFee(action, gross);
  return {
    ...cash,
    action,
    units: money(lots * lot),
    price,
    fee,
    amount: settlement(action, gross, fee, 0),
  };
}
