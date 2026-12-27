import { createContext, useContext, useLayoutEffect, useState } from "react";
import type { Panel } from "./session";

// Opt in individual, non-secret controls only. Never serialize the navigation tree.
export class Resume {
  readers = new Map<string, () => unknown>();
  initial = new Map<string, unknown>();
  panel: Panel | null = null;
  snapshot(p: Panel | null) {
    const entries = new Map(this.initial);
    for (const [name, read] of this.readers) entries.set(name, read());
    const panel =
      typeof p === "string" &&
      [
        "income",
        "expense",
        "transfer",
        "chooser",
        "idx",
        "payment",
        "reminders",
        "profile",
      ].includes(p)
        ? p
        : p &&
            typeof p === "object" &&
            ("bullion" in p ||
              "credit" in p ||
              ("wallet" in p &&
                ["budget", "budgets", "goals", "allocate", "open", "adjust", "account"].includes(
                  p.wallet,
                )) ||
              ("action" in p &&
                p.action &&
                ["edit", "duplicate", "receipt", "refund", "reimbursement"].includes(p.action)))
          ? p
          : null;
    // Only restore passive profile pages, never account linking, archives or identity edits.
    const section = entries.get("Profile.section");
    if (panel !== "profile" || (section !== "formatLocal" && section !== "pinSecurity"))
      entries.delete("Profile.section");
    // Never resume a removal confirmation or a portfolio correction based on stale positions.
    if (entries.get("Bullion.op") === "remove" || entries.get("Bullion.op") === "edit") {
      entries.delete("Bullion.op");
      for (const key of entries.keys()) if (key.startsWith("BullionForm.")) entries.delete(key);
    }
    if ((entries.get("Idx.form") as { mode?: string } | undefined)?.mode === "edit") {
      entries.delete("Idx.form");
      for (const key of entries.keys()) if (key.startsWith("IdxForm.")) entries.delete(key);
    }
    return JSON.stringify({ panel, entries: [...entries] });
  }
  load(raw: string) {
    const value = JSON.parse(raw);
    this.initial = new Map(value.entries);
    this.panel = value.panel;
  }
}
export const ResumeContext = createContext<Resume | null>(null);
export function useRestoredState<T>(key: string, fallback: T) {
  const session = useContext(ResumeContext);
  const state = useState<T>(() =>
    session?.initial.has(key) ? (session.initial.get(key) as T) : fallback,
  );
  useResume(key, () => state[0]);
  return state;
}
export function useResume<T>(key: string, read: () => T) {
  const session = useContext(ResumeContext);
  const [initial] = useState(() => session?.initial.get(key) as T | undefined);
  useLayoutEffect(() => {
    if (!session) return;
    session.initial.delete(key);
    session.readers.set(key, read);
    return () => {
      session.readers.delete(key);
    };
  }, [session, key, read]);
  return initial;
}
