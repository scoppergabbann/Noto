import { check } from "../../../shared/finance";
import {
  stable,
  validateSyncBook,
  type SyncBook,
  type Packet,
  type Reply,
} from "../../../shared/finance/sync";
import { atomic, type Database } from "./schema";
import { syncBook, writeRevision } from "./ledger";

type Queue = {
  subject: string;
  device: string;
  enabled: number;
  dirty: number;
  base: number;
  baseline: string | null;
  op: string | null;
  sent: string | null;
  checked: number | null;
};
export type Status =
  | "off"
  | "pending"
  | "working"
  | "synced"
  | "offline"
  | "invalid"
  | "unauthorized"
  | "revoked"
  | "conflict";
type Send = (subject: string, packet: Packet, signal: AbortSignal) => Promise<Reply>;
const same = (a: unknown, b: unknown) => stable(a) === stable(b);
function emptyProfile(local: SyncBook) {
  return (
    !local.history.length &&
    !local.budgets.length &&
    local.accounts.length === 2 &&
    local.accounts.every(
      (a) =>
        !a.archived &&
        a.type === "cashAccount" &&
        ((a.id === "cash" && a.name === "Cash") || (a.id === "usd" && a.name === "USD")),
    )
  );
}
function extendsHistory(book: SyncBook, base: SyncBook) {
  return (
    book.history.length >= base.history.length &&
    same(book.history.slice(0, base.history.length), base.history)
  );
}

// Only disjoint additions are eligible for an explicit merge. Never guess between edits.
function combine(base: SyncBook, local: SyncBook, remote: SyncBook) {
  if (
    !extendsHistory(local, base) ||
    !extendsHistory(remote, base) ||
    !same(local.accounts, remote.accounts) ||
    !same(local.budgets, remote.budgets)
  )
    return;
  const additions = local.history.slice(base.history.length);
  const ids = new Set(remote.history.map((r) => r.event.id));
  if (!additions.length || additions.some((r) => ids.has(r.event.id) || r.version !== 1)) return;
  const merged = { ...remote, history: [...remote.history, ...additions] };
  validateSyncBook(merged);
  return merged;
}

export class BookSync {
  private signal?: AbortController;
  private listeners = new Set<() => void>();
  private state: Status = "off";
  private revision = 0;
  private failures = 0;
  private retryAt = 0;
  private mergePlan?: { before: string; remote: SyncBook; merged: SyncBook; revision: number };
  constructor(
    private db: Database,
    private owner: string,
    private identity: () => string | undefined,
    private send: Send,
    private uuid: () => string,
    private now: () => number,
    private day: () => string,
  ) {}
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  snapshot = () => this.revision;
  private update(s: Status) {
    this.state = s;
    this.revision++;
    this.listeners.forEach((f) => f());
  }
  private queue(full = false) {
    const id = this.identity();
    if (!id) return;
    return this.db.getAllSync<Queue>(
      (full ? "SELECT *" : "SELECT owner,subject,device,enabled,dirty,base,op,checked") +
        " FROM sync_queue WHERE owner=? AND subject=?",
      this.owner,
      id,
    )[0];
  }
  view() {
    const q = this.queue();
    const status = !q?.enabled
      ? "off"
      : this.state === "off" || (this.state === "synced" && (q.dirty || q.op))
        ? "pending"
        : this.state;
    return {
      status: this.state === "invalid" ? "invalid" : status,
      enabled: !!q?.enabled,
      checked: q?.checked,
      canMerge: !!q?.enabled && !!this.mergePlan,
    };
  }
  stop() {
    this.signal?.abort();
    this.signal = undefined;
    this.mergePlan = undefined;
    this.retryAt = this.failures = 0;
    this.update("off");
  }
  enable(value: boolean) {
    this.stop();
    const subject = this.identity();
    if (!subject) return;
    try {
      atomic(this.db, () => {
        if (value) {
          syncBook(this.db, this.owner);
          this.db.runSync(
            "INSERT OR IGNORE INTO sync_queue(owner,subject,device) VALUES(?,?,?)",
            this.owner,
            subject,
            this.uuid(),
          );
        }
        this.db.runSync(
          "UPDATE sync_queue SET enabled=? WHERE owner=? AND subject=?",
          value ? 1 : 0,
          this.owner,
          subject,
        );
        if (value) check(this.queue()?.enabled, "Different owner");
      });
      this.update(value ? "pending" : "off");
    } catch {
      this.update("invalid");
    }
  }
  private apply(local: SyncBook, remote: SyncBook, replaceTail = false) {
    const db = this.db,
      owner = this.owner;
    validateSyncBook(remote);
    check(
      remote.history.every((r) => r.event.date <= this.day()),
      "Future entry",
    );
    check(
      local.accounts.every((a) =>
        remote.accounts.some((b) => a.id === b.id && b.currency === a.currency),
      ),
      "Account removed",
    );
    for (const a of remote.accounts)
      db.runSync(
        `INSERT INTO accounts(owner,id,name,currency,type,archived) VALUES(?,?,?,?,?,?)
       ON CONFLICT(owner,id) DO UPDATE SET name=excluded.name,type=excluded.type,archived=excluded.archived`,
        owner,
        a.id,
        a.name,
        a.currency,
        a.type!,
        a.archived ? 1 : 0,
      );
    db.runSync("DELETE FROM budgets WHERE owner=?", owner);
    for (const b of remote.budgets)
      db.runSync(
        "INSERT INTO budgets(owner,month,category,currency,amount) VALUES(?,?,?,?,?)",
        owner,
        b.month,
        b.category,
        b.currency,
        b.limit,
      );
    if (replaceTail) {
      // Reorder concurrent additions to put the confirmed server prefix first.
      const preserved = new Set(remote.history.map(stable));
      check(
        local.history.every((r) => preserved.has(stable(r))),
        "Would lose a revision",
      );
      db.runSync("DELETE FROM journal WHERE owner=?", owner);
    } else check(extendsHistory(remote, local), "Divergent history");
    for (const r of remote.history.slice(replaceTail ? 0 : local.history.length))
      writeRevision(db, owner, r.event, r.version, r.state, r.at);
    check(same(syncBook(db, owner), remote), "Round trip failed");
  }
  private ack(book: SyncBook, revision: number) {
    const baseline = stable(book);
    this.db.runSync(
      `UPDATE sync_queue SET base=?,baseline=?,dirty=?,op=NULL,sent=NULL,checked=? WHERE owner=?`,
      revision,
      baseline,
      stable(syncBook(this.db, this.owner)) === baseline ? 0 : 1,
      this.now(),
      this.owner,
    );
  }
  merge() {
    const p = this.mergePlan;
    if (!p || !this.queue()?.enabled) return false;
    this.mergePlan = undefined;
    try {
      atomic(this.db, () => {
        const local = syncBook(this.db, this.owner);
        check(stable(local) === p.before, "Local change");
        this.apply(local, p.merged, true);
        this.ack(p.remote, p.revision);
      });
      this.update("pending");
      return true;
    } catch {
      this.update("conflict");
      return false;
    }
  }
  async run(manual = false): Promise<boolean> {
    const q = this.queue(true);
    if (
      !q?.enabled ||
      this.signal ||
      (!manual &&
        (this.now() < this.retryAt ||
          ["conflict", "invalid", "revoked", "unauthorized"].includes(this.state)))
    )
      return false;
    const controller = (this.signal = new AbortController());
    const { signal } = controller;
    const active = () =>
      !signal.aborted && this.queue()?.device === q.device && !!this.queue()?.enabled;
    this.mergePlan = undefined;
    this.update("working");
    let network = false;
    const request = async (packet: Packet) => {
      network = true;
      const result = await this.send(q.subject, packet, signal);
      network = false;
      check(active(), "Session changed");
      if (result.status !== "ok") {
        if (
          (result.status === "conflict" || result.status === "invalid") &&
          packet.action === "push"
        ) {
          this.db.runSync(
            "UPDATE sync_queue SET op=NULL,sent=NULL,dirty=1 WHERE owner=?",
            this.owner,
          );
          this.update(result.status === "invalid" ? "invalid" : "pending");
        } else this.update(result.status);
        return;
      }
      check(Number.isSafeInteger(result.revision) && result.revision >= q.base, "Invalid revision");
      this.retryAt = this.failures = 0;
      return result;
    };
    try {
      if (!q.op) {
        const head = await request({ action: "pull", base: q.base, device: q.device });
        if (!head) return false;
        if (head.revision > q.base) {
          const remote = head.book!;
          validateSyncBook(remote);
          const applied = atomic(this.db, () => {
            const local = syncBook(this.db, this.owner);
            const pristine = !q.base && emptyProfile(local);
            if (!same(local, remote)) {
              if (!pristine && stable(local) !== q.baseline) {
                if (q.baseline) {
                  const merged = combine(JSON.parse(q.baseline), local, remote);
                  if (merged)
                    this.mergePlan = {
                      before: stable(local),
                      remote,
                      merged,
                      revision: head.revision,
                    };
                }
                return false;
              }
              this.apply(local, remote);
            }
            this.ack(remote, head.revision);
            return true;
          });
          this.update(applied ? "synced" : "conflict");
          return applied;
        }
        const pending = atomic(this.db, () => {
          const latest = this.queue()!;
          if (!latest.dirty && latest.base > 0) {
            this.db.runSync(
              "UPDATE sync_queue SET checked=? WHERE owner=?",
              this.now(),
              this.owner,
            );
            return;
          }
          const local = syncBook(this.db, this.owner);
          validateSyncBook(local);
          if ((!q.base && emptyProfile(local)) || stable(local) === q.baseline) {
            this.ack(local, q.base);
            return;
          }
          if (q.baseline && !extendsHistory(local, JSON.parse(q.baseline)))
            throw Error("History changed");
          const op = this.uuid(),
            sent = stable(local);
          this.db.runSync("UPDATE sync_queue SET op=?,sent=? WHERE owner=?", op, sent, this.owner);
          return { op, sent };
        });
        if (!pending) {
          this.update("synced");
          return false;
        }
        Object.assign(q, pending);
      }
      const book: SyncBook = JSON.parse(q.sent!);
      const reply = await request({
        action: "push",
        base: q.base,
        device: q.device,
        op: q.op!,
        book,
      });
      if (!reply) return false;
      check(reply.revision === q.base + 1, "Unexpected version");
      atomic(this.db, () => this.ack(book, reply.revision));
      this.update(this.queue()?.dirty ? "pending" : "synced");
      return false;
    } catch {
      if (active()) {
        if (network)
          this.retryAt = this.now() + Math.min(300000, 5000 * 2 ** Math.min(this.failures++, 6));
        this.update(network ? "offline" : "invalid");
      }
      return false;
    } finally {
      if (this.signal === controller) this.signal = undefined;
    }
  }
}
