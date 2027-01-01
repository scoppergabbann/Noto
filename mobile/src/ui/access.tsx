import { createContext, useContext } from "react";
import type { Input, LocalAccess, Profile } from "../data/access";
import type { Target } from "../data/activity";

export type Access = {
  balancesHidden: boolean;
  setBalancesHidden: (hidden: boolean) => void;
  capture: Omit<ReturnType<typeof import("./capture").useCapture>, "reset">;
  profile: Profile;
  google?: ReturnType<LocalAccess["google"]>;
  sync?: ReturnType<LocalAccess["sync"]>;
  archive?: ReturnType<LocalAccess["archive"]>;
  scan?: (source: "camera" | "gallery") => void;
  totals: ReturnType<LocalAccess["summary"]> | null;
  routine: LocalAccess["routine"];
  delivery: import("../data/alerts").Delivery;
  enableDelivery: () => void;
  lock: () => void;
  refresh: () => void;
  refreshPrices: LocalAccess["refreshPrices"];
  marketState: LocalAccess["marketState"];
  onlinePrices: LocalAccess["onlinePrices"];
  setOnlinePrices: LocalAccess["setOnlinePrices"];
  applyPrice: LocalAccess["applyPrice"];
  setRate: LocalAccess["setRate"];
  exit: (switching: boolean) => void;
  reset: (pin: string) => boolean;
  preferences: LocalAccess["preferences"];
  files: Pick<
    LocalAccess,
    | "backup"
    | "backupStatus"
    | "previewRestore"
    | "restore"
    | "report"
    | "previewImport"
    | "importRows"
    | "attach"
    | "attachment"
    | "fileReceiver"
    | "selected"
    | "discard"
  >;
  reloadData: () => void;
  unlock: (pin: string) => boolean;
  wait: () => number;
  accounts: LocalAccess["accounts"];
  newId: () => string;
  save: (entry: Input, edit?: Target) => void;
  today: () => string;
  remove: (target: Target) => void;
  undo: (target: Target) => void;
  shortcut: LocalAccess["shortcut"];
  savedMonth: LocalAccess["savedMonth"];
  saveMonth: LocalAccess["saveMonth"];
  wallet: LocalAccess["wallet"];
  goldRecord: LocalAccess["goldRecord"];
  gold: LocalAccess["gold"];
  stock: LocalAccess["stock"];
  credit: LocalAccess["credit"];
};
export const AccessContext = createContext<Access | null>(null);
export function useAccess() {
  const access = useContext(AccessContext);
  if (!access) throw new Error("Missing profile");
  return access;
}
