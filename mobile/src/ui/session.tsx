import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { AccessContext } from "./access";
import { AccessibilityInfo } from "react-native";
import { dictionary, type Currency, type Language } from "./copy";

export const kinds = [
  "expense",
  "income",
  "transfer",
  "investment",
  "payment",
  "allocation",
] as const;
export type Kind = (typeof kinds)[number];
export type Metric = "cash" | "netWorth" | "available";
export type TransactionPanel = {
  action:
    | "receipt"
    | "edit"
    | "duplicate"
    | "refund"
    | "reimbursement"
    | "confirm"
    | "deleted"
    | "audit"
    | "template";
  id: string;
  version: number;
};
export type WalletPanel = {
  wallet: "open" | "account" | "archive" | "adjust" | "allocate" | "budget" | "goals" | "budgets";
  currency: Currency;
  id?: string;
  month?: string;
  reserveFor?: string;
  broker?: boolean;
};
export type CreditPanel = {
  credit: "detail" | "purchase" | "pay" | "card" | "forecast";
  currency: Currency;
  id?: string;
};
export type StockPanel = {
  stock: "overview" | "holdings" | "watchlist" | "detail" | "record";
  currency: Currency;
  ticker?: string;
  action?: import("../../../shared/finance").StockEntry["action"];
  from?: "overview" | "holdings" | "watchlist";
};
export type GoldPanel = {
  gold:
    | "overview"
    | "inventory"
    | "history"
    | "detail"
    | "choose"
    | "opening"
    | "buy"
    | "sell"
    | "quote"
    | "goal";
  id?: string;
  from?: "inventory" | "history" | "overview";
};
export type Panel =
  | { bullion: string }
  | "idx"
  | { scan: import("../data/receipts").Result | null; fromHome?: boolean }
  | { market: import("../data/market").Feed }
  | GoldPanel
  | StockPanel
  | CreditPanel
  | WalletPanel
  | TransactionPanel
  | "settings"
  | "files"
  | "reminders"
  | "profile"
  | "privacy"
  | "saved"
  | "reset"
  | "examples"
  | "chooser"
  | Kind
  | Metric;
type Session = {
  language: Language;
  setLanguage: (value: Language) => void;
  currency: Currency;
  setCurrency: (value: Currency) => void;
  panel: Panel | null;
  reducedMotion: boolean;
  show: (panel: Panel | null) => void;
};

const SessionContext = createContext<Session | null>(null);

export function DemoSession({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("id");
  const [currency, setCurrency] = useState<Currency>("IDR");
  const [panel, show] = useState<Panel | null>(null);
  const [reducedMotion, setReducedMotion] = useState(true);
  useEffect(() => {
    let pending = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (pending) setReducedMotion(value);
    });
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => {
      pending = false;
      setReducedMotion(value);
    });
    return () => {
      pending = false;
      motion.remove();
    };
  }, []);
  return (
    <SessionContext.Provider
      value={{ language, setLanguage, currency, setCurrency, panel, show, reducedMotion }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useDemo() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("Missing DemoSession");
  const access = useContext(AccessContext);
  const labels = access?.totals?.settings?.labels;
  const base = dictionary[session.language];
  const custom=access?.totals?.settings.custom;
  const t = labels
    ? {
        ...base,
        ...Object.fromEntries(Object.entries(custom??{}).map(([k,v])=>[k,v.label])),
        ...Object.fromEntries(
          Object.entries(labels)
            .filter(([, v]) => v.label)
            .map(([k, v]) => [k, v.label]),
        ),
      }
    : base;
  return { ...session, t:t as typeof base & Record<`cat:${string}`,string> };
}
