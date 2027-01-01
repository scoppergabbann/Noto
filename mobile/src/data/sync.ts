import {options,saveOptions} from "./vault";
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
    !local.custom && !local.budgets.length &&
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

type Row = SyncBook["history"][number];
type Review = {
  kind: "income" | "expense";
  date: string;
  account: string;
  currency: "IDR" | "USD";
  original: number;
  local: number;
  cloud: number;
};
type Plan = {
  before: string;
  remote: SyncBook;
  revision: number;
  prefix: number;
  localCount: number;
  cloudCount: number;
  merged: SyncBook;
} & ({ review?: never } | { review: Review; theirs: Row });
// Only expose a choice when the amounts are the entire difference.
function comparable(r: Row) {
  const e = r.event;
  if (r.state !== "posted") return;
  if (e.kind === "income") return { ...e, amount: 0 };
  if (e.kind === "expense" && e.splits.length === 1 && e.splits[0].amount === e.amount)
    return { ...e, amount: 0, splits: [{ ...e.splits[0], amount: 0 }] };
}
function combine(
  base: SyncBook,
  local: SyncBook,
  remote: SyncBook,
  revision: number,
): Plan | undefined {
  if (
    !extendsHistory(local, base) ||
    !extendsHistory(remote, base) ||
    !same(local.accounts, remote.accounts) ||
    !same(local.custom??{},remote.custom??{}) || !same(local.budgets, remote.budgets)
  )
    return;
  const prefix = base.history.length;
  const additions = local.history.slice(prefix),
    incoming = remote.history.slice(prefix);
  if (!additions.length || !incoming.length) return;
  const plan = {
    before: stable(local),
    remote,
    revision,
    prefix,
    localCount: additions.length,
    cloudCount: incoming.length,
  };
  const ids = new Set(incoming.map((r) => r.event.id));
  const overlap = new Set(additions.filter((r) => ids.has(r.event.id)).map((r) => r.event.id));
  if (!overlap.size) {
    const merged = { ...remote, history: [...remote.history, ...additions] };
    try {
      validateSyncBook(merged);
    } catch {
      return;
    }
    return { ...plan, merged };
  }
  if (overlap.size !== 1) return;
  const [id] = overlap;
  const left = additions.filter((r) => r.event.id === id),
    right = incoming.filter((r) => r.event.id === id);
  if (left.length !== 1 || right.length !== 1) return;
  const ours = left[0],
    theirs = right[0],
    original = base.history
      .slice()
      .reverse()
      .find((r) => r.event.id === id);
  const e = ours.event;
  if (
    !original ||
    (e.kind !== "income" && e.kind !== "expense") ||
    !comparable(ours) ||
    !same(comparable(ours), comparable(theirs)) ||
    !same(comparable(ours), comparable(original))
  )
    return;
  const account = local.accounts.find((a) => a.id === e.account);
  if (!account) return;
  const tail = additions.map((r) => (r === ours ? { ...r, version: theirs.version + 1 } : r));
  const merged = { ...remote, history: [...remote.history, ...tail] };
  try {
    validateSyncBook(merged);
  } catch {
    return;
  }
  if (e.amount === theirs.event.amount) return { ...plan, merged };
  return {
    ...plan,
    merged,
    theirs,
    review: {
      kind: e.kind,
      account: account.name,
      date: e.date,
      currency: e.currency,
      local: e.amount,
      cloud: theirs.event.amount,
      original: original.event.amount,
    },
  };
}

export class BookSync {
  private signal?: AbortController;
  private listeners = new Set<() => void>();
  private state: Status = "off";
  private revision = 0;
  private failures = 0;
  private retryAt = 0;
  private mergePlan?: Plan;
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
    if (s === "synced" || s === "pending") this.retryAt = this.failures = 0;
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
  // Reading queue metadata avoids loading the journal snapshot on every idle wake.
  autoDelay() {
    const q = this.queue();
    if (!q?.enabled || this.signal || ["conflict","invalid","unauthorized","revoked"].includes(this.state))
      return Infinity;
    const now = this.now();
    const wait = this.retryAt - now;
    if (wait > 0 && wait <= 300000) return wait;
    if (this.state !== "synced" || q.dirty || q.op || !q.checked || now < q.checked) return 0;
    return Math.max(0, q.checked + 300000 - now);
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
      queued: !!q?.enabled && !!(q.dirty || q.op),
      canMerge: !!q?.enabled && !!this.mergePlan && !this.mergePlan.review,
      review: q?.enabled ? this.mergePlan?.review : undefined,
      counts:
        q?.enabled && this.mergePlan
          ? { local: this.mergePlan.localCount, cloud: this.mergePlan.cloudCount }
          : undefined,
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
  private apply(local: SyncBook, remote: SyncBook, prefix = local.history.length) {
    const db = this.db,
      owner = this.owner;
    validateSyncBook(remote);
    check(Object.keys(local.custom??{}).every(k=>Object.hasOwn(remote.custom??{},k)),"Category removed");
    if(remote.custom)saveOptions(db,owner,{...options(db,owner),custom:remote.custom});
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
    check(
      same(remote.history.slice(0, prefix), local.history.slice(0, prefix)),
      "Divergent history",
    );
    if (prefix < local.history.length) {
      // Retain every local edit, allowing renumbering after a simultaneous correction.
      const identity = (r: Row) => stable({ event: r.event, state: r.state, at: r.at });
      const preserved = new Set(remote.history.slice(prefix).map(identity));
      check(
        local.history.slice(prefix).every((r) => preserved.has(identity(r))),
        "Would lose a revision",
      );
      db.runSync(
        "DELETE FROM journal WHERE owner=? AND sequence IN (SELECT sequence FROM journal WHERE owner=? ORDER BY sequence LIMIT -1 OFFSET ?)",
        owner,
        owner,
        prefix,
      );
    }
    for (const r of remote.history.slice(prefix))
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
    if (!p || p.review) return false;
    return this.commitPlan(p);
  }
  resolve(review: Review, choice: "local" | "cloud") {
    const p = this.mergePlan;
    if (!p?.review || p.review !== review || !["local", "cloud"].includes(choice)) return false;
    return this.commitPlan(p, choice);
  }
  private commitPlan(p: Plan, choice?: "local" | "cloud") {
    const q = this.queue();
    if (!q?.enabled || this.signal || q.op || this.state !== "conflict") return false;
    this.mergePlan = undefined;
    try {
      atomic(this.db, () => {
        const local = syncBook(this.db, this.owner);
        check(stable(local) === p.before, "Local change");
        let result = p.merged;
        if (p.review && choice === "cloud") {
          // A cloud choice is a new explicit correction after preserving the local one.
          result = {
            ...result,
            history: [
              ...result.history,
              {
                ...p.theirs,
                version: p.theirs.version + 2,
                at: new Date(this.now()).toISOString(),
              },
            ],
          };
        }
        this.apply(local, result, p.prefix);
        this.ack(p.remote, p.revision);
      });
      this.update("pending");
      return true;
    } catch {
      this.update("conflict");
      return false;
    }
  }
  run(manual = false): Promise<boolean> {
    return this.exchange(manual, true);
  }
  private async exchange(manual: boolean, recheck: boolean): Promise<boolean> {
    const q = this.queue(true);
    if (
      !q?.enabled ||
      this.signal ||
      (!manual &&
        ((this.now() < this.retryAt && this.retryAt - this.now() <= 300000) ||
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
                  this.mergePlan = combine(JSON.parse(q.baseline), local, remote, head.revision);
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
      if (!reply) {
        // A competing writer won after our pull. Read the new head once.
        if (recheck && this.state === "pending" && active()) {
          this.signal = undefined;
          return this.exchange(false, false);
        }
        return false;
      }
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
