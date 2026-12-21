import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import {
  bookingDay,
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
import { MarketService, type Feed, type Price } from "./market";
import { manualRate, acceptedPrice } from "./valuation";
import { projectHome } from "./home";
import { demoOwner } from "./demo";
import { Ledger, prepareDemo, eraseDemo, type WalletCommand } from "./ledger";
import { migrate } from "./schema";
import type { Database } from "./schema";

export const profiles = ["demo", "fresh", "guided"] as const;
export type Profile = (typeof profiles)[number];
export type Opening = { name: string; amount: number };
export type Input = {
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

// Only the synthetic development adapter uses this class. No unlock flag is persisted.
export class LocalAccess {
  private granted: string | null = null;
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
    this.market?.stop();
    this.market = undefined;
    this.granted = null;
  }
  existing() {
    return profiles.filter((profile) => !!this.record(profile));
  }
  logout() {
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
  }
  waitSeconds() {
    return Math.max(0, Math.ceil((this.context().record.until - this.now()) / 1000));
  }
  unlock(pin: string) {
    this.lock();
    const { profile, owner, record } = this.context();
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
    this.granted = owner;
    return true;
  }
  resetDemo() {
    const { profile, record } = this.context();
    check(profile === "demo", "Demo only");
    this.lock();
    eraseDemo(this.db, record.instance);
    this.store.setItem(current, "");
    this.store.setItem(slot(profile), "");
  }
  private day(profile: Profile) {
    return profile === "demo" ? "2027-01-31" : bookingDay(new Date(this.now()).toISOString());
  }
  summary() {
    const { profile, owner } = this.context();
    check(owner === this.granted, "Locked");
    const snap = new Ledger(this.db, owner).snapshot();
    check(snap.book.accounts.length, "Missing data");
    const day = this.day(profile);
    const activity = projectActivity(snap, day);
    return { ...projectHome(snap.book, day), activity, recent: activity.rows.slice(0, 3) };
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
  private prices() {
    const { owner } = this.context();
    check(this.granted === owner, "Locked");
    return (this.market ??= new MarketService(this.db, owner, this.now, () => this.today()));
  }
  refreshPrices(force = false, feed?: Feed) {
    return this.prices().refresh(force, feed);
  }
  marketState() {
    return this.prices().read();
  }
  applyPrice(p: Price) {
    const ledger = this.authorized();
    const verified = this.marketState()[p.feed].prices.find(
      (q) =>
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
  gold(event: GoldEntry) {
    this.authorized().gold(event, this.today());
  }
  stock(event: StockEntry) {
    this.authorized().stock(event, this.today());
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
    return this.day(this.context().profile);
  }
  save(input: Input, edit?: Target) {
    const { profile, owner } = this.context();
    const { id, kind, amount, currency, account, note, category, merchant, tags, time } = input;
    const today = this.day(profile);
    const date = calendarDay(input.date ?? today);
    check(
      date <= today && (!time || /^([01]\d|2[0-3]):[0-5]\d$/.test(time)),
      "Invalid date or time",
    );
    if (owner !== this.granted)
      check(!edit && (kind === "income" || kind === "expense") && !input.advance, "Locked");
    const ledger = new Ledger(this.db, owner);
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
