import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import {
  summarize,
  bookingDay,
  customKey,
  calendarDay,
  check,
  key,
  type Currency,
  type CreditEntry,
  type StockEntry,
  type GoldEntry,
  type Fund,
  type Split,
} from "../../../shared/finance";
import { projectActivity, isTransaction, type Target, type Transaction } from "./activity";
import { ReceiptInbox, type Tools, duplicateReceipt } from "./receipts";
import { MarketService, fixtures, type Adapters, type Feed, type Price } from "./market";
import { manualRate, acceptedPrice, eligiblePrice } from "./valuation";
import { projectHome } from "./home";
import { demoOwner } from "./demo";
import { Ledger, prepareDemo, eraseDemo, type WalletCommand } from "./ledger";
import * as exchange from "./exchange";
import * as vault from "./vault";
import { migrate } from "./schema";
import type { Database } from "./schema";
import { CloudAccount, GoogleSetup, type Provider } from "./cloudAccount";
import { BookSync } from "./sync";
import { CloudVault } from "./cloudVault";

export const profiles = ["demo", "fresh", "guided"] as const;
export type Selection = {
  kind: "backup" | "csv" | "xlsx" | "attachment";
  goldId?: string;
  bytes: Uint8Array;
};
export type Profile = (typeof profiles)[number];
export type Opening = { name: string; amount: number };
export type Input = {
  scanned?: boolean;
  fromFund?: Fund | null;
  kind: Transaction["kind"];
  splits?: Split[];
  merchant?: string;
  date?: string;
  time?: string;
  tags?: string;
  destination?: string;
  fee?: number;
  advance?: number;
  reference?: string;
  id: string;
  currency: Currency;
  amount: number;
  category: string;
  account: string;
  note?: string;
};
type Proof = { secret: string; tag: string };
type RecordData = Proof & { instance: string; failures: number; until: number };
type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };
const current = "noto.local.active";
const slot = (profile: Profile) => "noto.local.pin." + profile;

function verifier(pin: string, secret: string) {
  check(/^\d{6}$/.test(pin) && /^[0-9a-f]{64}$/.test(secret), "Invalid code");
  return bytesToHex(hmac(sha256, hexToBytes(secret), utf8ToBytes(pin)));
}
function matches(proof: Proof, pin: string) {
  const tag = verifier(pin, proof.secret);
  check(/^[0-9a-f]{64}$/.test(proof.tag), "Invalid profile");
  let diff = 0;
  for (let i = 0; i < tag.length; i++) diff |= tag.charCodeAt(i) ^ proof.tag.charCodeAt(i);
  return diff === 0;
}

const pinWindowMs = 15 * 60_000;
// No unlock flag or PIN session timestamp is persisted.
export class LocalAccess {
  readonly googleSetup = new GoogleSetup();
  provider?: Provider;
  private account?: CloudAccount;
  private synchronizer?: BookSync;
  private archives?: CloudVault;
  archive() {
    const account = this.google();
    if (!account || !this.provider?.vault || !this.sandbox) return;
    const owner = this.context().owner;
    if (!this.archives)
      this.archives = new CloudVault(
        this.db,
        owner,
        this.store,
        account,
        this.random,
        this.now,
        () => this.today(),
        () => this.fileKey(owner),
        (pin) => {
          check(this.authorizePin(pin) === owner, "Wrong profile");
        },
        this.sandbox,
        () => {
          this.synchronizer?.stop();
          this.pendingRestore = undefined;
          this.market?.stop();
          this.market = undefined;
          this.receipts.clear();
          this.discard();
          void this.alerts?.sync(null, "id", false, null);
        },
      );
    return this.archives;
  }
  sync() {
    const account = this.google();
    if (!account || !this.provider?.exchange) return;
    if (!this.synchronizer) {
      const instance: BookSync = new BookSync(
        this.db,
        this.context().owner,
        () => (this.synchronizer === instance ? account.subject() : undefined),
        (subject, packet, signal) => account.exchange(subject, packet, signal),
        this.uuid,
        this.now,
        () => this.today(),
      );
      this.synchronizer = instance;
    }
    return this.synchronizer;
  }
  private accountOwner?: string;
  google() {
    if (!this.provider || !this.granted || this.active() === "demo") return;
    const owner = this.context().owner;
    if (this.granted !== owner) return;
    if (!this.account || this.accountOwner !== owner) {
      this.accountOwner = owner;
      const account: CloudAccount = new CloudAccount(
        this.store,
        "noto.staging." + owner,
        () => this.account === account && this.granted === owner && this.accountOwner === owner,
        this.provider,
        this.now,
      );
      this.account = account;
    }
    return this.account;
  }
  get choosingGoogle() {
    return this.account?.choosing ?? false;
  }
  readonly receipts = new ReceiptInbox();
  tools?: Tools;
  alerts?: import("./alerts").LocalAlerts;
  cipherVersion?: string;
  sandbox?: vault.Sandbox;
  private selection?: { owner: string; until: number; file: Selection };
  fileReceiver() {
    this.authorized();
    const owner = this.context().owner;
    return (file: Selection) => {
      check(this.context().owner === owner, "Profile changed");
      this.selection = { owner, until: this.now() + 120000, file };
    };
  }
  selected() {
    this.authorized();
    if (
      this.selection &&
      this.selection.owner === this.context().owner &&
      this.now() < this.selection.until
    )
      return this.selection.file;
    this.selection = undefined;
    return null;
  }
  discard() {
    this.selection = undefined;
    this.pendingRestore = undefined;
  }
  private pendingRestore?: { token: string; created: number; commit: () => void };
  private granted: string | null = null;
  // RAM only. Suspending revokes live access, while an explicit lock also
  // invalidates the original PIN grant. Resuming never extends its lifetime.
  private recentPin?: { owner: string; verifiedAt: number; awayAt?: number };
  get sessionOpen() {
    return this.granted !== null;
  }
  suspend() {
    const session = this.recentPin;
    if (session && this.granted === session.owner) {
      const now = this.now();
      if (now < session.verifiedAt || now - session.verifiedAt >= pinWindowMs)
        this.recentPin = undefined;
      else session.awayAt = now;
    }
    this.revokeAccess();
  }
  resumeSession() {
    const session = this.recentPin;
    if (!session || session.awayAt === undefined || this.granted !== null) return false;
    this.recentPin = undefined;
    const now = this.now();
    if (
      now < session.awayAt ||
      now - session.verifiedAt >= pinWindowMs ||
      !this.active() ||
      this.context().owner !== session.owner ||
      this.waitSeconds() > 0
    )
      return false;
    this.granted = session.owner;
    this.recentPin = { owner: session.owner, verifiedAt: session.verifiedAt };
    void this.google()?.resume();
    return true;
  }
  private market?: MarketService;
  constructor(
    private db: Database,
    private store: Storage,
    private random: () => Uint8Array,
    private uuid: () => string,
    private now: () => number = Date.now,
  ) {}
  active() {
    const role = this.store.getItem(current);
    if (!role) return null;
    const profile = profiles.find((p) => p === role);
    check(profile && this.record(profile), "Missing profile");
    return profile;
  }
  private record(profile: Profile): RecordData | null {
    const value = this.store.getItem(slot(profile));
    if (!value) return null;
    const record: RecordData = JSON.parse(value);
    key(record.instance);
    check(
      Number.isSafeInteger(record.failures) &&
        record.failures >= 0 &&
        Number.isSafeInteger(record.until) &&
        record.until >= 0,
      "Invalid state",
    );
    return record;
  }
  private context() {
    const profile = this.active();
    check(profile, "Signed out");
    const record = this.record(profile)!;
    const owner = (profile === "demo" ? demoOwner : profile) + "." + record.instance;
    return { profile, record, owner };
  }
  lock() {
    this.recentPin = undefined;
    this.revokeAccess();
  }
  private revokeAccess() {
    this.granted = null;
    this.account?.suspend();
    this.archives?.dispose();
    this.archives = undefined;
    this.synchronizer?.stop();
    this.synchronizer = undefined;
    this.pendingRestore = undefined;
    this.market?.stop();
    this.market = undefined;
  }
  existing() {
    return profiles.filter((profile) => !!this.record(profile));
  }
  logout() {
    if(this.active()) this.db.runSync("DELETE FROM ui_resume WHERE owner=?",this.context().owner);
    if (this.provider && this.active() && this.active() !== "demo") {
      const owner = this.context().owner;
      const account =
        this.account ??
        new CloudAccount(this.store, "noto.staging." + owner, () => false, this.provider, this.now);
      check(account.signOut(), "Session storage unavailable");
    }
    this.account = undefined;
    this.accountOwner = undefined;
    this.receipts.clear();
    this.discard();
    void this.alerts?.sync(null, "id", false, null);
    this.lock();
    this.store.setItem(current, "");
  }
  select(profile: Profile) {
    this.logout();
    if (!this.record(profile)) return false;
    this.store.setItem(current, profile);
    return true;
  }
  challenge(pin: string) {
    const secret = bytesToHex(this.random());
    return { secret, tag: verifier(pin, secret) };
  }
  confirm(proof: Proof, pin: string) {
    return matches(proof, pin);
  }
  enroll(profile: Profile, proof: Proof, pin: string, opening?: Opening) {
    this.lock();
    check(!this.active() && !this.record(profile), "Profile already exists");
    check(matches(proof, pin), "Mismatch");
    const instance = this.uuid();
    if (profile === "demo") prepareDemo(this.db, false, instance);
    else {
      const book = new Ledger(this.db, profile + "." + instance);
      check(profile === "fresh" || opening, "Missing opening");
      book.createAccount({ id: "cash", name: opening?.name.trim() ?? "Cash", currency: "IDR" });
      if (opening)
        book.post({
          kind: "opening",
          id: "initial",
          date: this.day(profile),
          amount: opening.amount,
          currency: "IDR",
          account: "cash",
        });
    }
    const owner = (profile === "demo" ? demoOwner : profile) + "." + instance;
    const book = new Ledger(this.db, owner);
    book.createAccount({ id: "usd", name: "USD", currency: "USD" });
    this.store.setItem(
      slot(profile),
      JSON.stringify({ secret: proof.secret, tag: proof.tag, instance, failures: 0, until: 0 }),
    );
    this.store.setItem(current, profile);
    this.granted = owner;
    this.recentPin = { owner, verifiedAt: this.now() };
  }
  waitSeconds() {
    return Math.max(0, Math.ceil((this.context().record.until - this.now()) / 1000));
  }
  unlock(pin: string) {
    this.lock();
    if (!this.verify(pin)) return false;
    this.granted = this.context().owner;
    this.recentPin = { owner: this.granted, verifiedAt: this.now() };
    void this.google()?.resume();
    return true;
  }
  private verify(pin: string) {
    const { profile, record } = this.context();
    const now = this.now();
    if (record.until > now) return false;
    const failures = record.failures + 1;
    const until = failures >= 5 ? now + 60_000 : 0;
    // Reserve the attempt before verification, including if the process exits early.
    this.store.setItem(
      slot(profile),
      JSON.stringify({ ...record, failures: until ? 0 : failures, until }),
    );
    if (!matches(record, pin)) return false;
    this.store.setItem(slot(profile), JSON.stringify({ ...record, failures: 0, until: 0 }));
    return true;
  }
  private authorizePin(pin: string) {
    this.authorized();
    check(this.verify(pin), "Invalid PIN");
    const owner = this.context().owner;
    this.recentPin = { owner, verifiedAt: this.now() };
    return owner;
  }
  saveResume(state:string) {
    const {owner}=this.context();
    check(this.granted===owner,"Locked");
    vault.saveResume(this.db,owner,this.fileKey(owner),state,this.random);
  }
  takeResume() {
    const {owner}=this.context();
    check(this.granted===owner,"Locked");
    return vault.takeResume(this.db,owner,()=>this.fileKey(owner));
  }
  private fileKey(owner: string) {
    const slot = "noto.files." + owner;
    let value = this.store.getItem(slot);
    if (!value) {
      value = bytesToHex(this.random());
      this.store.setItem(slot, value);
    }
    return value;
  }
  preferences(update: Partial<Omit<vault.Options, "floor">>) {
    this.authorized();
    const { owner } = this.context();
    const before = vault.options(this.db, owner);
    vault.saveOptions(this.db, owner, { ...before, ...update, floor: before.floor });
  }
  attach(pin: string, id: string, bytes: Uint8Array) {
    const owner = this.authorizePin(pin);
    vault.attach(this.db, owner, this.fileKey(owner), id, bytes, this.random);
  }
  attachment(id: string) {
    this.authorized();
    const owner = this.context().owner;
    return vault.attachment(this.db, owner, this.fileKey(owner), id);
  }
  previewImport(grid: exchange.Grid, map: exchange.Mapping) {
    const book = this.authorized().read();
    const result = exchange.previewImport(
      grid,
      map,
      book,
      this.today(),
      exchange.imported(this.db, this.context().owner),
    );
    return { ...result, token: exchange.fingerprint(result) };
  }
  importRows(pin: string, grid: exchange.Grid, map: exchange.Mapping, token: string) {
    const owner = this.authorizePin(pin);
    return exchange.importRows(this.db, owner, grid, map, this.today(), token);
  }
  report(pin: string, currency: Currency) {
    this.authorizePin(pin);
    return exchange.exportRows(this.authorized().read(), this.today(), currency);
  }
  backup(pin: string) {
    const owner = this.authorizePin(pin);
    return vault.backup(this.db, owner, this.today(), this.fileKey(owner), this.random);
  }
  backupStatus() {
    this.authorized();
    const { owner } = this.context();
    const saved = this.store.getItem("noto.verified." + owner);
    if (!saved || !/^\d{1,15}:[a-f0-9]{64}$/.test(saved)) return null;
    const [at, fingerprint] = saved.split(":");
    return { checkedAt: Number(at), current: fingerprint === vault.localDigest(this.db, owner) };
  }
  previewRestore(bytes: Uint8Array, recovery: string) {
    this.pendingRestore = undefined;
    this.authorized();
    const owner = this.context().owner;
    check(this.sandbox, "Sandbox unavailable");
    const { report, commit, matches, before } = vault.prepareRestore(
      this.db,
      owner,
      this.fileKey(owner),
      this.random,
      this.sandbox,
      bytes,
      recovery,
      this.day(this.context().profile),
    );
    const token = this.newId();
    if (matches) {
      this.store.setItem("noto.verified." + owner, this.now() + ":" + before);
    } else {
      this.pendingRestore = { token, commit, created: this.now() };
    }
    return { ...report, token, matches };
  }
  restore(pin: string, token: string) {
    this.authorizePin(pin);
    check(this.pendingRestore && this.pendingRestore.token === token, "Invalid preview");
    const age = this.now() - this.pendingRestore.created;
    if (age < 0 || age >= 120000) {
      this.pendingRestore = undefined;
      throw Error("Expired preview");
    }
    this.market?.stop();
    this.market = undefined;
    const plan = this.pendingRestore;
    this.pendingRestore = undefined;
    this.synchronizer?.stop();
    this.archives?.stop();
    plan.commit();
    // Clear the previous profile's scheduled notifications even if the UI cannot reload.
    void this.alerts?.sync(null, "id", false, null);
  }
  resetDemo(pin: string) {
    this.receipts.clear();
    const { profile, record, owner } = this.context();
    check(profile === "demo" && this.verify(pin), "Demo only");
    this.lock();
    void this.alerts?.sync(null, "id", false, null);
    this.discard();
    eraseDemo(this.db, record.instance);
    this.store.setItem("noto.files." + owner, "");
    this.store.setItem("noto.verified." + owner, "");
    this.store.setItem(current, "");
    this.store.setItem(slot(profile), "");
  }
  private day(profile: Profile) {
    return profile === "demo" ? "2027-01-31" : bookingDay(new Date(this.now()).toISOString());
  }
  routine(command: import("./routines").RoutineAction) {
    this.authorized().routine(command, this.today(), this.now());
  }
  reconcile() {
    this.routine({ action: "check" });
    return this.summary();
  }
  inactivityStart(kind: "recording" | "syncing", reset = false) {
    const { owner } = this.context();
    check(this.granted === owner, "Locked");
    const key = "noto.idle." + kind + "." + owner;
    const start = Number(this.store.getItem(key));
    const now = this.now();
    if (reset) {
      if (start) this.store.setItem(key, "");
      return now;
    }
    if (start > 0 && start <= now) return start;
    this.store.setItem(key, String(now));
    return now;
  }
  summary() {
    const { owner } = this.context();
    check(owner === this.granted, "Locked");
    const snap = new Ledger(this.db, owner).snapshot();
    check(snap.book.accounts.length, "Missing data");
    const day = this.today();
    const activity = projectActivity(snap, day);
    return {
      ...projectHome(snap.book, day),
      activity,
      reviewedAt: this.now(),
      settings: vault.options(this.db, owner),
      cipherVersion: this.cipherVersion,
      attachments: this.db
        .getAllSync<{ event_id: string }>("SELECT event_id FROM attachments WHERE owner=?", owner)
        .map((x) => x.event_id),
      recent: activity.rows.slice(0, 3),
    };
  }
  accounts(currency: Currency) {
    const { owner } = this.context();
    migrate(this.db);
    return this.db.getAllSync<{ id: string; name: string }>(
      "SELECT id,name FROM accounts WHERE owner=? AND currency=? AND archived=0 AND type!='asset' ORDER BY rowid",
      owner,
      currency,
    );
  }
  savedMonth(month: string, currency: Currency) {
    return this.authorized().savedMonth(month, currency);
  }
  saveMonth(month: string, currency: Currency) {
    return this.authorized().saveMonth(month, currency, this.today());
  }
  wallet(command: WalletCommand) {
    this.authorized().wallet(command, this.today());
  }
  onlineSources?: Pick<Adapters, "IDX" | "gold">;
  private onPricesChanged?: () => void;
  listenPrices(changed: () => void) {
    this.onPricesChanged = changed;
    return () => {
      if (this.onPricesChanged === changed) this.onPricesChanged = undefined;
    };
  }
  onlinePrices() {
    const { owner, profile } = this.context();
    check(this.granted === owner, "Locked");
    return !this.onlineSources || profile === "demo"
      ? null
      : this.store.getItem("noto.prices." + owner) === "on";
  }
  stopPrices() {
    this.market?.stop();
    this.market = undefined;
  }
  setOnlinePrices(enabled: boolean) {
    check(this.onlinePrices() !== null, "Online prices unavailable");
    this.store.setItem("noto.prices." + this.context().owner, enabled ? "on" : "off");
    this.stopPrices();
  }
  private prices() {
    const { owner } = this.context();
    check(this.granted === owner, "Locked");
    if (!this.market) {
      const online = this.onlinePrices() === true;
      this.market = new MarketService(
        this.db,
        owner,
        this.now,
        () => this.today(),
        online ? { ...fixtures, ...this.onlineSources } : fixtures,
        online ? 10000 : 4000,
        online,
      );
    }
    return this.market;
  }
  async refreshPrices(force = false, feed?: Feed) {
    const service = this.prices();
    const state = await service.refresh(force, feed);
    check(service === this.market, "Market session changed");
    if (this.onlinePrices() === true) {
      const changed = this.applyCachedPrices(state, feed);
      if (changed || feed === "IDX" || feed === "gold") this.onPricesChanged?.();
    }
    return state;
  }
  private applyCachedPrices(state: ReturnType<MarketService["read"]>, feed?: Feed) {
    const ledger = this.authorized();
    const day = this.today();
    const book = ledger.read();
    let changed = false;
    for (const key of ["IDX", "gold"] as const) {
      if (feed && feed !== key) continue;
      for (const p of state[key].prices) {
        if (
          !p.provider ||
          p.stale ||
          !book.events.some((e) =>
            key === "IDX"
              ? e.kind === "stock" && e.ticker === p.symbol
              : e.kind === "gold" && "weightMg" in e && e.brand + "." + e.weightMg === p.symbol,
          )
        )
          continue;
        try {
          if (!eligiblePrice(book, day, p)) continue;
          const quote = acceptedPrice(book, day, p, this.newId());
          ledger.post(quote);
          book.events.push(quote);
          changed = true;
        } catch {
          state[key].status = "partial";
        }
      }
    }
    return changed;
  }
  private useExistingPrices(feed: "IDX" | "gold") {
    // A new holding can use fresh quotes already downloaded without making another request.
    try {
      if (this.onlinePrices()) this.applyCachedPrices(this.marketState(), feed);
    } catch {
      // The position has already been saved. Price lookup is optional.
    }
  }
  marketState() {
    return this.prices().read();
  }
  applyPrice(p: Price) {
    const ledger = this.authorized();
    const verified = this.marketState()[p.feed].prices.find(
      (q) =>
        q.provider === p.provider &&
        q.symbol === p.symbol &&
        p.sourceAt === q.sourceAt &&
        p.fetchedAt === q.fetchedAt &&
        p.value === q.value,
    );
    check(verified, "Outdated price");
    const entry = acceptedPrice(ledger.read(), this.today(), verified, this.newId());
    ledger.post(entry);
  }
  setRate(date: string, rate: number) {
    this.authorized().post(manualRate(this.today(), date, rate, this.newId()));
  }
  goldRecord(id: string, doc: vault.BullionRecord) {
    const ledger = this.authorized();
    check(
      summarize(ledger.read(), this.today(), "IDR").gold.held.some((x) => x.buy.id === id),
      "Missing purchase",
    );
    const owner = this.context().owner;
    vault.saveRecord(this.db, owner, this.fileKey(owner), id, doc, this.random);
  }
  gold(event: GoldEntry, certificate?: string) {
    const ledger = this.authorized();
    const owner = this.context().owner;
    const remove = event.action === "remove";
    const id = event.action === "correct" || event.action === "remove" ? event.reference : event.id;
    const record = remove
      ? { certificate: "" }
      : certificate !== undefined && (event.action === "opening" || event.action === "buy")
        ? { certificate }
        : null;
    ledger.gold(
      event,
      this.today(),
      record
        ? () => vault.saveRecord(this.db, owner, this.fileKey(owner), id, record, this.random)
        : undefined,
    );
    if (
      event.action === "opening" ||
      event.action === "buy" ||
      event.action === "correct" ||
      event.action === "rate"
    )
      this.useExistingPrices("gold");
  }
  stock(event: StockEntry) {
    this.authorized().stock(event, this.today());
    if (
      event.exchange === "IDX" &&
      (event.action === "holding" || event.action === "watch" || event.action === "buy")
    )
      this.useExistingPrices("IDX");
  }
  credit(event: CreditEntry) {
    this.authorized().credit(event, this.today());
  }
  newId() {
    return this.uuid();
  }

  private authorized() {
    const { owner } = this.context();
    check(owner === this.granted, "Locked");
    return new Ledger(this.db, owner);
  }
  private transaction(ledger: Ledger, id: string) {
    const event = ledger.read().events.find((e) => e.id === id);
    check(event && isTransaction(event), "Missing transaction");
    return event;
  }
  remove({ id, version }: Target) {
    const ledger = this.authorized();
    this.transaction(ledger, id);
    return ledger.reverse(id, version);
  }
  undo({ id, version }: Target) {
    return this.authorized().restore(id, version);
  }
  shortcut(kind: "favorite" | "template", id: string, enabled: boolean) {
    const ledger = this.authorized();
    if (!enabled) return ledger.shortcut(kind, id, false);
    if (kind === "favorite") return ledger.shortcut(kind, id, true);
    const event = this.transaction(ledger, id);
    check(event.kind !== "refund" && event.kind !== "reimbursement", "Unsupported template");
    ledger.shortcut(kind, id, event);
  }
  today() {
    const { profile, owner } = this.context();
    const normal = this.day(profile);
    if (!this.db.getAllSync("SELECT name FROM sqlite_master WHERE name='profile_options'").length)
      return normal;
    const floor = vault.options(this.db, owner).floor;
    return floor && floor > normal ? floor : normal;
  }
  save(input: Input, edit?: Target) {
    const { owner } = this.context();
    const { id, kind, amount, currency, account, note, category, merchant, tags, time } = input;
    const today = this.today();
    const date = calendarDay(input.date ?? today);
    check(
      date <= today && (!time || /^([01]\d|2[0-3]):[0-5]\d$/.test(time)),
      "Invalid date or time",
    );
    if (owner !== this.granted)
      check(!edit && (kind === "income" || kind === "expense") && !input.advance, "Locked");
    const ledger = new Ledger(this.db, owner);
    if (input.scanned) {
      check(
        owner === this.granted && !edit && kind === "expense" && !!merchant?.trim(),
        "Receipt requires review",
      );
      check(
        !duplicateReceipt(ledger.read(), {
          date,
          amount,
          currency,
          merchant: merchant!,
          category: "other",
        }),
        "Duplicate receipt",
      );
    }
    const before = edit ? this.transaction(ledger, edit.id) : null;
    if (owner !== this.granted) check(!input.fromFund, "Locked");
    const accounts = this.accounts(currency);
    check(
      accounts.some((a) => a.id === account),
      "Inactive account",
    );
    if (kind === "transfer")
      check(
        accounts.some((a) => a.id === input.destination),
        "Inactive destination",
      );
    const fromFund =
      input.fromFund === undefined && before && "fromFund" in before
        ? before.fromFund
        : (input.fromFund ?? undefined);
    check(!before || before.kind === kind, "Different transaction");
    const validateCategory = (code: string) => {
      if (!code.startsWith("cat:")) return;
      const prefix = kind === "income" ? "cat:income:" : "cat:expense:";
      check(owner === this.granted && code.startsWith(prefix) && customKey(code) &&
        vault.options(this.db, owner).custom?.[code], "Invalid custom category");
    };
    if (kind === "expense" && input.splits) input.splits.forEach(s => validateCategory(s.category));
    else if (kind === "income" || kind === "expense" || kind === "refund") validateCategory(category);
    const common = {
      id: edit?.id ?? "input." + key(id),
      amount,
      currency,
      account,
      note,
      date,
      merchant,
      tags,
      time,
    };
    let entry: Transaction;
    switch (kind) {
      case "expense": {
        const advance = input.advance ?? 0;
        if (before && before.date.slice(0, 7) !== date.slice(0, 7)) {
          check(
            !ledger.read().events.some((e) => e.kind === "refund" && e.reference === before.id),
            "Linked refund month",
          );
        }
        const splits =
          input.splits ??
          (amount === advance ? [] : [{ category: key(category), amount: amount - advance }]);
        entry = {
          ...common,
          kind,
          splits,
          advance,
          fromFund,
        };
        break;
      }
      case "income":
        entry = { ...common, kind, category: key(category) };
        break;
      case "transfer":
        entry = {
          ...common,
          kind,
          destination: key(input.destination ?? ""),
          fee: input.fee ?? 0,
          fromFund,
        };
        break;
      case "refund":
      case "reimbursement": {
        const reference = key(input.reference ?? "");
        check(
          !before || ("reference" in before && before.reference === reference),
          "Different source",
        );
        const parent = this.transaction(ledger, reference);
        check(
          parent.kind === "expense" && parent.currency === currency && parent.date <= date,
          "Invalid source",
        );
        if (kind === "refund") {
          check(parent.date.slice(0, 7) === date.slice(0, 7), "Cross-month policy pending");
          entry = { ...common, kind, reference, category: key(category) };
        } else entry = { ...common, kind, reference };
        break;
      }
      default:
        throw new Error("Unsupported action");
    }
    return ledger.post(entry, edit?.version);
  }
}
