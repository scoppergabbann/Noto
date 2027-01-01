import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { check } from "../../../shared/finance";
import type { Database } from "./schema";
import { attachmentDigest, localDigest, cloudPack, cloudPreview, type Sandbox } from "./vault";
import type { CloudAccount } from "./cloudAccount";

type Kind = "manual" | "daily" | "safety" | "files";
export type VaultItem = { name: string; at: number; size: number; kind: Kind };
export type VaultRequest =
  | { action: "list" }
  | { action: "read" | "trim"; name: string }
  | { action: "write"; name: string; data: Uint8Array };
export type VaultTransport = (
  token: string,
  request: VaultRequest,
  signal: AbortSignal,
) => Promise<void | Uint8Array | VaultItem[]>;
type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void };
type Preview = {
  missing: number;
  attachments: number;
  day: string;
  cash?: number;
  usd?: number;
  count?: number;
  matches?: boolean;
};
type State = {
  key: string;
  auto: boolean;
  daily?: string;
  day?: string;
  files?: string;
  at?: number;
};
const hash = (data: Uint8Array) => bytesToHex(sha256(data));
const prefix = (key: string) => hash(hexToBytes(key)) + "-";
const pattern = /^[a-f0-9]{64}-(daily|manual|safety|files)-[a-f0-9]{64}\.bin$/;
export class CloudVault {
  private disposed = false;
  dispose() {
    this.disposed = true;
    this.stop();
  }
  private pending?: { preview: Preview; plan: ReturnType<typeof cloudPreview>; created: number };
  private current() {
    if (this.pending) {
      const age = this.now() - this.pending.created;
      if (age < 0 || age >= 120000) this.pending = undefined;
    }
    return this.pending;
  }
  private controller?: AbortController;
  private failed = false;
  private automaticRetry = 0;
  private automaticFailures = 0;
  private epoch = 0;
  private listeners = new Set<() => void>();
  private revision = 0;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  snapshot = () => this.revision;
  private emit() {
    this.revision++;
    this.listeners.forEach((f) => f());
  }
  constructor(
    private db: Database,
    private owner: string,
    private store: Store,
    private account: CloudAccount,
    private random: () => Uint8Array,
    private now: () => number,
    private day: () => string,
    private localKey: () => string,
    private pin: (code: string) => void,
    private sandbox: Sandbox,
    private restored: () => void,
  ) {}
  private subject() {
    const user = this.account.subject();
    check(!this.disposed && user && /^(fresh|guided)\./.test(this.owner), "Locked");
    return user;
  }
  private slot() {
    return "noto.archive." + this.owner + "." + this.subject();
  }
  private state(): State | undefined {
    const raw = this.store.getItem(this.slot());
    if (raw) return JSON.parse(raw);
  }
  private put(state: State) {
    this.store.setItem(this.slot(), JSON.stringify(state));
  }
  view() {
    const s = !this.disposed && this.account.subject() ? this.state() : undefined;
    return {
      ready: !!s,
      auto: s?.auto ?? false,
      at: s?.at,
      busy: !!this.controller,
      failed: this.failed,
    };
  }
  stop() {
    this.epoch++;
    this.automaticRetry = this.automaticFailures = 0;
    this.controller?.abort();
    this.controller = undefined;
    this.pending = undefined;
    this.failed = false;
    this.emit();
  }
  discard() {
    this.pending = undefined;
  }
  private async task<T>(
    work: (send: (r: VaultRequest) => ReturnType<VaultTransport>) => Promise<T>,
  ) {
    const uid = this.subject();
    check(!this.controller, "Busy");
    const c = (this.controller = new AbortController());
    this.failed = false;
    this.emit();
    const active = () =>
      check(
        !c.signal.aborted && this.controller === c && this.subject() === uid,
        "Session changed",
      );
    try {
      const result = await work(async (req) => {
        active();
        const response = await this.account.files(uid, req, c.signal);
        active();
        return response;
      });
      active();
      return result;
    } catch (e) {
      if (this.controller === c) this.failed = true;
      throw e;
    } finally {
      if (this.controller === c) {
        this.controller = undefined;
        this.emit();
      }
    }
  }
  key(code: string) {
    this.subject();
    this.pin(code);
    return this.state()?.key ?? bytesToHex(this.random());
  }
  async list() {
    return this.task(async (send) => {
      const rows = await send({ action: "list" });
      check(
        Array.isArray(rows) &&
          rows.length <= 100 &&
          rows.every(
            (r) =>
              pattern.test(r.name) &&
              r.name.split("-")[1] === r.kind &&
              Number.isSafeInteger(r.at) &&
              Number.isSafeInteger(r.size) &&
              r.size > 28 &&
              r.size <= 6000028,
          ),
        "Invalid history",
      );
      return rows;
    });
  }
  async connect(code: string, value: string) {
    this.subject();
    this.pin(code);
    const key = value.trim().toLowerCase(),
      subject = this.subject();
    check(/^[a-f0-9]{64}$/.test(key), "Invalid key");
    const items = await this.list();
    check(
      this.subject() === subject && items.every((r) => r.name.startsWith(prefix(key))),
      "Wrong recovery key",
    );
    const current = this.state();
    check(!current || current.key === key, "Already linked");
    if (!current) this.put({ key, auto: false });
    this.emit();
  }
  setAuto(value: boolean) {
    const s = this.state();
    check(s, "Not set up");
    if (!value) this.stop();
    this.put({ ...s, auto: value });
    this.emit();
  }
  private context(kind: Kind) {
    return "cloud/v1/" + this.subject() + "/" + kind;
  }
  private open(data: Uint8Array, key: string, kind: Kind) {
    return cloudPreview(
      this.db,
      this.owner,
      this.localKey(),
      this.random,
      this.sandbox,
      this.day(),
      key,
      this.context(kind),
      data,
      kind === "files",
    );
  }
  private async upload(
    kind: Kind,
    s: State,
    send: (r: VaultRequest) => ReturnType<VaultTransport>,
  ) {
    const data = cloudPack(
      this.db,
      this.owner,
      this.day(),
      this.localKey(),
      this.random,
      s.key,
      this.context(kind),
      kind === "files",
    );
    const name = prefix(s.key) + kind + "-" + hash(data) + ".bin";
    this.open(data, s.key, kind);
    await send({ action: "write", name, data });
    const copy = await send({ action: "read", name });
    check(copy instanceof Uint8Array && hash(copy) === hash(data), "Upload not verified");
    await send({ action: "trim", name });
    return name;
  }
  private async saveKind(kind: Kind) {
    const s = this.state();
    check(s, "No key");
    return this.task(async (send) => {
      const day = this.day(),
        files = attachmentDigest(this.db, this.owner);
      const daily = kind === "daily" ? localDigest(this.db, this.owner) : s.daily;
      const name = await this.upload(kind, s, send);
      this.put({ ...s, at: this.now(), files, daily, day: kind === "daily" ? day : s.day });
      this.automaticRetry = this.automaticFailures = 0;
      return name;
    });
  }
  async save(code: string) {
    this.subject();
    this.pin(code);
    return this.saveKind("manual");
  }
  autoDelay() {
    const wait = this.automaticRetry - this.now();
    return wait > 0 && wait <= 300000 ? wait : 0;
  }
  async auto() {
    const subject = this.account.subject();
    const generation = this.epoch;
    if (this.disposed || !subject || this.controller || this.current()) return;
    if (this.autoDelay()) return;
    try {
      const s = this.state();
      if (!s?.auto) return;
      // A newly enrolled second device must not rotate out a populated daily copy.
      if (
        !this.db.getAllSync("SELECT 1 FROM journal WHERE owner=? LIMIT 1", this.owner).length &&
        !this.db.getAllSync("SELECT 1 FROM budgets WHERE owner=? LIMIT 1", this.owner).length &&
        !this.db.getAllSync(
          "SELECT 1 FROM accounts WHERE owner=? AND id NOT IN ('cash','usd') LIMIT 1",
          this.owner,
        ).length
      )
        return;
      if (s.day !== this.day() && s.daily !== localDigest(this.db, this.owner)) {
        await this.saveKind("daily");
        return;
      }
      const files = attachmentDigest(this.db, this.owner);
      if (files && files !== s.files) await this.saveKind("files");
    } catch {
      if (generation === this.epoch && !this.disposed && this.account.subject() === subject) {
        this.automaticRetry = this.now() + Math.min(300000, 30000 * 2 ** Math.min(this.automaticFailures++, 4));
        this.failed = true;
        this.emit();
      }
    }
  }
  async preview(item: VaultItem) {
    this.pending = undefined;
    const s = this.state();
    check(
      s &&
        pattern.test(item.name) &&
        item.name.startsWith(prefix(s.key)) &&
        item.kind === item.name.split("-")[1],
      "Wrong key",
    );
    return this.task(async (send) => {
      const bytes = await send({ action: "read", name: item.name });
      check(
        bytes instanceof Uint8Array && item.name.endsWith("-" + hash(bytes) + ".bin"),
        "Damaged download",
      );
      const plan = this.open(bytes, s.key, item.kind);
      const preview: Preview = {
        ...plan.full?.report,
        matches: plan.full?.matches,
        missing: plan.missing,
        attachments: plan.count,
        day: plan.day,
      };
      this.pending = { preview, plan, created: this.now() };
      return preview;
    });
  }
  async restore(code: string, preview: Preview, filesOnly: boolean) {
    const s = this.state(),
      pending = this.current();
    check(s && pending?.preview === preview, "Expired");
    this.pin(code);
    const { plan } = pending;
    check(filesOnly ? plan.missing : plan.full && !plan.full.matches, "No changes");
    check(localDigest(this.db, this.owner) === plan.before, "Changed");
    await this.task(async (send) => {
      await this.upload("safety", s, send);
      check(this.current() === pending, "Expired");
      if (filesOnly) plan.restoreFiles();
      else {
        this.put({ ...s, auto: false });
        plan.full!.commit();
        this.restored();
      }
      this.pending = undefined;
    });
  }
}
