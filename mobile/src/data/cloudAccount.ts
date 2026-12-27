// Only this module stores the refresh credential.
import type { VaultTransport, VaultRequest } from "./cloudVault";
import type { Packet, Reply } from "../../../shared/finance/sync";
export type Identity = {
  id: string;
  email: string;
  refresh: string;
  expires: number;
  access?: string;
};
export type Provider = {
  vault?: VaultTransport;
  exchange?: (token: string, packet: Packet, signal: AbortSignal) => Promise<Reply>;
  login: () => Promise<Identity | null>;
  renew: (refresh: string) => Promise<Identity | null>;
  revoke: (refresh: string) => Promise<void>;
};
// Lives across Android picker background/foreground events. No persistent session before PIN.
export class GoogleSetup {
  private identity?: Identity;
  private provider?: Provider;
  private deadline = 0;
  private generation = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private state: "idle" | "busy" | "ready" | "failed" = "idle";
  private listeners = new Set<() => void>();
  snapshot = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private change(state: typeof this.state) {
    this.state = state;
    this.listeners.forEach((fn) => fn());
  }
  cancel() {
    this.generation++;
    clearTimeout(this.timer);
    if (this.identity) void this.provider?.revoke(this.identity.refresh).catch(() => {});
    this.identity = undefined;
    this.change("idle");
  }
  async start(provider: Provider) {
    if (this.state === "busy" || this.identity) return;
    this.provider = provider;
    const attempt = ++this.generation;
    this.change("busy");
    try {
      const result = await provider.login();
      if (attempt !== this.generation) {
        if (result) void provider.revoke(result.refresh).catch(() => {});
        return;
      }
      if (!result) return this.change("idle");
      this.identity = result;
      this.deadline = Date.now() + 120000;
      this.timer = setTimeout(() => this.cancel(), 120000);
      this.change("ready");
    } catch {
      if (attempt === this.generation) this.change("failed");
    }
  }
  valid() {
    return !!this.identity && Date.now() < this.deadline;
  }
  take(provider: Provider) {
    const result = this.identity;
    if (!this.valid() || provider !== this.provider) {
      this.cancel();
      return null;
    }
    this.identity = undefined;
    this.cancel();
    return result ?? null;
  }
}
type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void };
type Status = "idle" | "busy" | "failed" | "mismatch" | "expired" | "offline";
type RecordData = { id: string; session?: Identity };

export class CloudAccount {
  private access?: string;
  private signOutPending = false;
  suspend() {
    // The Google picker may temporarily background Android. Keep its pending
    // confirmation, but never reuse a bearer from the previous unlocked session.
    this.access = undefined;
  }
  async files(subject: string, request: VaultRequest, signal: AbortSignal) {
    if (!this.provider.vault || this.subject() !== subject || signal.aborted)
      throw Error("Unavailable");
    const session = this.read()?.session;
    if (!this.access || !session || session.expires <= this.now() + 60000) await this.resume(true);
    if (
      signal.aborted ||
      this.subject() !== subject ||
      !this.access ||
      this.status === "offline" ||
      this.requesting
    )
      throw Error("Offline");
    try {
      return await this.provider.vault(this.access, request, signal);
    } catch (error) {
      if (error instanceof Error && error.message === "Unauthorized") this.access = undefined;
      throw error;
    }
  }
  subject() {
    if (!this.allowed() || this.signOutPending) return;
    try {
      return this.read()?.session?.id;
    } catch {
      return;
    }
  }
  private persist(identity: Identity) {
    const { id, email, refresh, expires } = identity;
    const session = { id, email, refresh, expires };
    this.store.setItem(this.key, JSON.stringify({ id: session.id, session }));
    this.access = this.allowed() ? identity.access : undefined;
  }
  async exchange(subject: string, packet: Packet, signal: AbortSignal): Promise<Reply> {
    if (!this.provider.exchange || this.subject() !== subject || signal.aborted)
      throw Error("Unavailable");
    const session = this.read()?.session;
    if (!this.access || !session || session.expires <= this.now() + 60000) await this.resume(true);
    if (signal.aborted || this.subject() !== subject) return { status: "unauthorized" };
    if (!this.access || this.status === "offline" || this.requesting) throw Error("Offline");
    const reply = await this.provider.exchange(this.access, packet, signal);
    if (reply.status === "unauthorized") this.access = undefined;
    return reply;
  }
  private status: Status = "idle";
  private pending?: Identity;
  private pendingUntil = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private generation = 0;
  private listeners = new Set<() => void>();
  private revision = 0;
  constructor(
    private store: Store,
    private key: string,
    private allowed: () => boolean,
    private provider: Provider,
    private now: () => number,
  ) {}
  private change(status: Status) {
    this.status = status;
    if (status !== "busy") this.picking = false;
    this.revision++;
    this.listeners.forEach((fn) => fn());
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  snapshot = () => this.revision;
  private read(): RecordData | null {
    const raw = this.store.getItem(this.key);
    if (!raw) return null;
    const record = JSON.parse(raw);
    if (!record.id || (record.session && record.session.id !== record.id))
      throw Error("Invalid link");
    return record;
  }
  private picking = false;
  get choosing() {
    return this.picking || !!this.pending;
  }
  get requesting() {
    return this.status === "busy" || !!this.pending;
  }
  view() {
    if (!this.allowed()) return null;
    try {
      const record = this.read();
      return {
        status: this.status,
        signOutPending: this.signOutPending,
        linked: !!record,
        email: record?.session?.email,
        pending: this.now() < this.pendingUntil ? this.pending?.email : undefined,
      };
    } catch {
      return null;
    }
  }
  private forgetPending() {
    clearTimeout(this.timer);
    const pending = this.pending;
    this.pending = undefined;
    if (pending) void this.provider.revoke(pending.refresh).catch(() => {});
  }
  cancel() {
    this.generation++;
    this.forgetPending();
    this.change("idle");
  }
  async login(setup?: GoogleSetup) {
    if (!this.allowed() || this.requesting || this.signOutPending) return;
    const attempt = ++this.generation;
    try {
      const record = this.read();
      if (record?.session) return;
      this.picking = true;
      this.change("busy");
      const identity = setup ? setup.take(this.provider) : await this.provider.login();
      if (attempt !== this.generation) {
        if (identity) void this.provider.revoke(identity.refresh).catch(() => {});
        return;
      }
      if (!identity) return this.change("idle");
      if (record && record.id !== identity.id) {
        void this.provider.revoke(identity.refresh).catch(() => {});
        return this.change("mismatch");
      }
      // Android may lock while the credential picker is open. Never attach on return.
      this.pending = identity;
      this.pendingUntil = this.now() + 120000;
      this.timer = setTimeout(() => this.cancel(), 120000);
      this.change("idle");
    } catch {
      if (attempt === this.generation) this.change("failed");
    }
  }
  confirm() {
    if (!this.allowed() || !this.pending) return;
    if (this.now() >= this.pendingUntil) return this.cancel();
    try {
      const record = this.read();
      if (record && record.id !== this.pending.id) return this.cancel();
      this.persist(this.pending);
      clearTimeout(this.timer);
      this.pending = undefined;
      this.change("idle");
    } catch {
      this.forgetPending();
      this.change("failed");
    }
  }
  async resume(force = false) {
    if (!this.allowed() || this.requesting || this.signOutPending) return;
    const attempt = ++this.generation;
    try {
      const record = this.read();
      if (!record?.session || (!force && record.session.expires > this.now() + 60000)) return;
      this.change("busy");
      const next = await this.provider.renew(record.session.refresh);
      if (attempt !== this.generation) {
        if (next) void this.provider.revoke(next.refresh).catch(() => {});
        return;
      }
      if (!next || next.id !== record.id) {
        this.access = undefined;
        this.store.setItem(this.key, JSON.stringify({ id: record.id }));
        if (next) void this.provider.revoke(next.refresh).catch(() => {});
        return this.change("expired");
      }
      this.persist(next);
      this.change("idle");
    } catch {
      if (attempt === this.generation) this.change("offline");
    }
  }
  signOut() {
    this.signOutPending = true;
    this.access = undefined;
    this.cancel();
    try {
      const record = this.read();
      if (!record?.session) {
        this.signOutPending = false;
        this.change("idle");
        return true;
      }
      // Keep the binding even when offline so another Google user cannot take it over.
      this.store.setItem(this.key, JSON.stringify({ id: record.id }));
      this.signOutPending = false;
      this.change("idle");
      void this.provider.revoke(record.session.refresh).catch(() => {});
      return true;
    } catch {
      this.change("failed");
      return false;
    }
  }
}
