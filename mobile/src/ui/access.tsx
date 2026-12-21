import { createContext, useContext } from "react";
import type { Input, LocalAccess, Profile } from "../data/access";
import type { Target } from "../data/activity";

export type Access = {
  capture: Omit<ReturnType<typeof import("./capture").useCapture>, "reset">;
  profile: Profile;
  totals: ReturnType<LocalAccess["summary"]> | null;
  lock: () => void;
  refresh: () => void;
  refreshPrices: LocalAccess["refreshPrices"];
  marketState: LocalAccess["marketState"];
  applyPrice: LocalAccess["applyPrice"];
  setRate: LocalAccess["setRate"];
  exit: (switching: boolean) => void;
  reset: () => void;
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
