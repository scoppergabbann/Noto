// Only this module stores the refresh credential. No finance data enters the adapter.
import type {Packet,Reply} from "../../../shared/finance/sync";
export type Identity = { id: string; email: string; refresh: string; expires: number; access?:string };
export type Provider = {
  exchange?: (token:string,packet:Packet,signal:AbortSignal)=>Promise<Reply>;
  login: () => Promise<Identity | null>;
  renew: (refresh: string) => Promise<Identity | null>;
  revoke: (refresh: string) => Promise<void>;
};
type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void };
type Status = "idle" | "busy" | "failed" | "mismatch" | "expired" | "offline";
type RecordData = { id: string; session?: Identity };

export class CloudAccount {
  private access?:string;
  subject(){
    if(!this.allowed())return;
    try{return this.read()?.session?.id;}catch{return;}
  }
  private persist(identity:Identity){
    const {access,...session}=identity;
    this.store.setItem(this.key,JSON.stringify({id:session.id,session}));
    this.access=access;
  }
  async exchange(subject:string, packet:Packet,signal:AbortSignal):Promise<Reply>{
    if(!this.provider.exchange || this.subject()!==subject || signal.aborted)throw Error("Unavailable");
    const session=this.read()?.session;
    if(!this.access || !session || session.expires<=this.now()+60000)await this.resume(true);
    if(signal.aborted || this.subject()!==subject)return {status:"unauthorized"};
    if(!this.access || this.status==="offline" || this.requesting)throw Error("Offline");
    const reply=await this.provider.exchange(this.access,packet,signal);
    if(reply.status==="unauthorized")this.access=undefined;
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
  get requesting() {
    return this.status === "busy" || !!this.pending;
  }
  view() {
    if (!this.allowed()) return null;
    try {
      const record = this.read();
      return {
        status: this.status,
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
  async login() {
    if (!this.allowed() || this.requesting) return;
    const attempt = ++this.generation;
    try {
      const record = this.read();
      if (record?.session) return;
      this.change("busy");
      const identity = await this.provider.login();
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
  async resume(force=false) {
    if (!this.allowed() || this.requesting) return;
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
        this.access=undefined;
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
    this.access=undefined;
    this.cancel();
    try {
      const record = this.read();
      if (!record?.session) return true;
      // Keep the binding even when offline so another Google user cannot take it over.
      this.store.setItem(this.key, JSON.stringify({ id: record.id }));
      this.change("idle");
      void this.provider.revoke(record.session.refresh).catch(() => {});
      return true;
    } catch {
      this.change("failed");
      return false;
    }
  }
}
