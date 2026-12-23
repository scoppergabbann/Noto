import { gcm } from "@noble/ciphers/aes.js";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { strFromU8 } from "fflate";
import { calendarDay, check, key, summarize, type Currency } from "../../../shared/finance";
import { atomic, migrate, type Database } from "./schema";
import { clearDemo, readBook, validateBook, Ledger } from "./ledger";
import { categories, projectActivity } from "./activity";
import { projectHome } from "./home";
import { defaultJumatBerkah, readReminders, topics, validJumatTime } from "./routines";
import { validateRule } from "../../../shared/finance/recurrence";

export const icons = [
  "food",
  "coffee",
  "transport",
  "other",
  "salary",
  "gift",
  "bonus",
  "home",
  "investment",
  "wallet",
] as const;
export type Category = (typeof categories)[keyof typeof categories][number];
export type Options = {
  name: string;
  language: "en" | "id";
  currency: Currency;
  labels: Partial<
    Record<Category, { label: string; icon: (typeof icons)[number]; archived: boolean }>
  >;
  floor?: string;
};
export function options(db: Database, owner: string): Options {
  const raw = db.getAllSync<{ data: string }>(
    "SELECT data FROM profile_options WHERE owner=?",
    owner,
  )[0];
  return raw ? JSON.parse(raw.data) : { name: "", currency: "IDR", language: "id", labels: {} };
}
export function saveOptions(db: Database, owner: string, p: Options) {
  check(
    typeof p.name === "string" &&
      p.name.length <= 40 &&
      ["en", "id"].includes(p.language) &&
      ["USD", "IDR"].includes(p.currency),
    "Invalid preferences",
  );
  if (p.floor) calendarDay(p.floor);
  for (const [k, v] of Object.entries(p.labels)) {
    check(
      [...categories.expense, ...categories.income].some((c) => k === c) &&
        v &&
        typeof v.label === "string" &&
        v.label.length <= 32 &&
        icons.includes(v.icon) &&
        typeof v.archived === "boolean",
      "Invalid category",
    );
  }
  check(!p.labels.other?.archived, "Other is required");
  db.runSync(
    "INSERT INTO profile_options(owner,data) VALUES(?,?) ON CONFLICT(owner) DO UPDATE SET data=excluded.data",
    owner,
    JSON.stringify(p),
  );
}
type Value = string | number | null;
const tables = {
  accounts: "id,name,currency,type,archived",
  journal:
    "event_id,version,state,source,recorded_at,day,currency,account,destination,reference,details",
  allocations: "event_id,version,side,goal,bucket,account",
  budgets: "month,category,currency,amount",
  shortcuts: "kind,id,data",
  monthly_snapshots: "month,currency,report",
  reminder_state: "data",
  occurrences: "rule,due,status,event_id",
  profile_options: "data",
  attachments: "event_id,body",
} as const;
type Tables = Record<keyof typeof tables, Value[][]>;
const names = Object.keys(tables) as (keyof Tables)[];
function rows(db: Database, owner: string) {
  const data = {} as Tables;
  for (const table of names) {
    const columns = tables[table];
    const result = db.getAllSync<Record<string, Value>>(
      "SELECT " + columns + " FROM " + table + " WHERE owner=? ORDER BY rowid",
      owner,
    );
    data[table] = result.map((r) => columns.split(",").map((k) => r[k]));
  }
  return data;
}
const header = "NotoDemo/v1";
type Random = () => Uint8Array;
function seal(data: Uint8Array, secret: string, context: string, random: Random) {
  const iv = random().slice(0, 12);
  const encrypted = gcm(hexToBytes(secret), iv, utf8ToBytes(header + "/" + context)).encrypt(data);
  return bytesToHex(iv) + bytesToHex(encrypted);
}
function unseal(encoded: string, secret: string, context: string) {
  check(/^[a-f0-9]{64}$/i.test(secret) && encoded.length >= 56, "Invalid key or envelope");
  return gcm(
    hexToBytes(secret),
    hexToBytes(encoded.slice(0, 24)),
    utf8ToBytes(header + "/" + context),
  ).decrypt(hexToBytes(encoded.slice(24)));
}
export type BullionRecord = { certificate: string; photo?: Uint8Array };
function checkRecord(doc: BullionRecord) {
  check(
    typeof doc.certificate === "string" && doc.certificate.length <= 100,
    "Invalid certificate",
  );
  const p = doc.photo;
  if (p)
    check(
      p.length <= 512000 &&
        ((p[0] === 255 && p[1] === 216 && p[2] === 255) ||
          (p[0] === 137 && p[1] === 80 && p[2] === 78 && p[3] === 71)),
      "Invalid photo",
    );
}
// Versioned payload inside the existing per-owner authenticated attachment envelope.
export function decodeRecord(data: Uint8Array): BullionRecord {
  const n = data[1] * 256 + data[2];
  check(data[0] === 1 && data.length >= 3 + n, "Invalid document");
  const doc = {
    certificate: strFromU8(data.slice(3, n + 3)),
    photo: data.length > n + 3 ? data.slice(n + 3) : undefined,
  };
  checkRecord(doc);
  return doc;
}
export function saveRecord(
  db: Database,
  owner: string,
  secret: string,
  id: string,
  doc: BullionRecord,
  random: Random,
) {
  checkRecord(doc);
  if (!doc.certificate && !doc.photo) {
    db.runSync("DELETE FROM attachments WHERE owner=? AND event_id=?", owner, id);
    return;
  }
  const cert = utf8ToBytes(doc.certificate);
  const payload = new Uint8Array(3 + cert.length + (doc.photo?.length ?? 0));
  payload.set([1, cert.length >> 8, cert.length & 255]);
  payload.set(cert, 3);
  if (doc.photo) payload.set(doc.photo, 3 + cert.length);
  const body = seal(payload, secret, owner + "/" + id, random);
  db.runSync(
    "INSERT OR REPLACE INTO attachments(owner,event_id,body) VALUES(?,?,?)",
    owner,
    id,
    body,
  );
}
export function attach(
  db: Database,
  owner: string,
  secret: string,
  eventId: string,
  data: Uint8Array,
  random: Random,
) {
  check(data.length > 0 && data.length <= 512000, "Attachment size");
  check(
    readBook(db, owner).events.some((e) => e.id === eventId && e.kind !== "gold"),
    "Missing entry",
  );
  const body = seal(data, secret, owner + "/" + eventId, random);
  db.runSync("INSERT INTO attachments(owner,event_id,body) VALUES(?,?,?)", owner, eventId, body);
}
export function attachment(db: Database, owner: string, secret: string, eventId: string) {
  const row = db.getAllSync<{ body: string }>(
    "SELECT body FROM attachments WHERE owner=? AND event_id=?",
    owner,
    eventId,
  )[0];
  check(row, "Missing attachment");
  return unseal(row.body, secret, owner + "/" + eventId);
}
function digest(data: Tables) {
  return bytesToHex(sha256(utf8ToBytes(JSON.stringify(data))));
}
export function localDigest(db: Database, owner: string) {
  return digest(atomic(db, () => rows(db, owner)));
}
function unpackAttachments(data: Tables, owner: string, secret: string) {
  for (const row of data.attachments)
    row[1] = bytesToHex(unseal(String(row[1]), secret, owner + "/" + row[0]));
}
export function backup(db: Database, owner: string, day: string, secret: string, random: Random) {
  const data = atomic(db, () => rows(db, owner));
  unpackAttachments(data, owner, secret);
  const recovery = bytesToHex(random());
  const body = utf8ToBytes(JSON.stringify({ day, data }));
  check(body.length <= 6000000, "Demo backup limit");
  return {
    key: recovery,
    bytes: utf8ToBytes(header + "\n" + seal(body, recovery, "backup", random)),
  };
}
function load(
  db: Database,
  owner: string,
  data: Tables,
  secret: string,
  random: Random,
  day: string,
) {
  clearDemo(db, owner);
  for (const table of names) {
    const columns = tables[table].split(",");
    check(Array.isArray(data[table]), "Missing section");
    for (const values of data[table]) {
      check(
        Array.isArray(values) &&
          values.length === columns.length &&
          values.every((v) => v === null || typeof v === "string" || Number.isSafeInteger(v)),
        "Bad fields",
      );
      const args = [...values];
      if (table === "attachments") {
        const id = key(String(args[0]));
        const bytes = hexToBytes(String(args[1]));
        check(bytes.length > 0 && bytes.length <= 512403, "Attachment size");
        args[1] = seal(bytes, secret, owner + "/" + id, random);
      }
      db.runSync(
        "INSERT INTO " +
          table +
          "(owner," +
          tables[table] +
          ") VALUES(?" +
          ",?".repeat(columns.length) +
          ")",
        owner,
        ...args,
      );
    }
  }
  const book = readBook(db, owner);
  check(
    book.accounts.length && book.events.every((e) => e.date <= day),
    "Missing accounts or invalid date",
  );
  validateBook(book);
  // Notification permission and automatic posting require a new decision on this device.
  if (data.reminder_state.length) {
    const reminders = readReminders(db, owner);
    check(
      Array.isArray(reminders.enabled) &&
        reminders.enabled.every((t) => topics.includes(t)) &&
        Array.isArray(reminders.schedules),
      "Invalid schedules",
    );
    const ids = new Set<string>();
    const accounts = book.accounts.map((a) => ({ ...a, archived: false }));
    for (const schedule of reminders.schedules) {
      validateRule({ ...book, accounts }, schedule.rule);
      check(
        calendarDay(schedule.next) >= schedule.rule.first &&
          Number.isSafeInteger(schedule.version) &&
          schedule.version > 0 &&
          !ids.has(schedule.rule.id),
        "Invalid schedule",
      );
      ids.add(schedule.rule.id);
      schedule.rule.mode = "confirm";
    }
    db.runSync(
      "UPDATE reminder_state SET data=? WHERE owner=?",
      JSON.stringify({
        enabled: [],
        schedules: reminders.schedules,
        jumatBerkah: {
          enabled: false,
          time: validJumatTime(reminders.jumatBerkah?.time)
            ? reminders.jumatBerkah.time
            : defaultJumatBerkah.time,
        },
      }),
      owner,
    );
  }
  for (const [month, currency, json] of data.monthly_snapshots) {
    const snapshot = JSON.parse(String(json));
    check(
      snapshot.month === month && snapshot.currency === currency && Array.isArray(snapshot.lines),
      "Invalid snapshot",
    );
  }
  for (const [id, content] of data.attachments) {
    const entry = book.events.find((e) => e.id === id);
    if (entry?.kind === "gold") {
      check(entry.action === "opening" || entry.action === "buy", "Invalid gold attachment");
      decodeRecord(hexToBytes(String(content)));
    }
    check(
      data.journal.some(
        (row) =>
          row[0] === id && (entry?.kind === "gold" || JSON.parse(String(row[10])).kind !== "gold"),
      ) && bytesToHex(attachment(db, owner, secret, String(id))) === content,
      "Attachment mismatch",
    );
  }
  saveOptions(db, owner, { ...options(db, owner), floor: day });
  return {
    count: book.events.length,
    attachments: data.attachments.length,
    day,
    cash: summarize(book, day, "IDR").cash,
    usd: summarize(book, day, "USD").cash,
  };
}
export type Sandbox = () => Database & { closeSync(): void };
export function prepareRestore(
  db: Database,
  owner: string,
  secret: string,
  random: Random,
  open: Sandbox,
  bytes: Uint8Array,
  recovery: string,
  targetDay: string,
) {
  check(bytes.length <= 12000100, "Backup too large");
  const [tag, body, extra] = strFromU8(bytes).split("\n");
  check(tag === header && extra === undefined, "Unsupported backup");
  const { day, data } = JSON.parse(strFromU8(unseal(body, recovery.trim(), "backup"))) as {
    day: string;
    data: Tables;
  };
  calendarDay(day);
  const test = open();
  let report;
  try {
    migrate(test);
    report = atomic(test, () => load(test, "sandbox", data, secret, random, day));
    const snap = new Ledger(test, "sandbox").snapshot();
    const asOf = day > targetDay ? day : targetDay;
    projectHome(snap.book, asOf);
    projectActivity(snap, asOf);
    check(
      test.getAllSync<{ integrity_check: string }>("PRAGMA integrity_check")[0]?.integrity_check ===
        "ok" && !test.getAllSync("PRAGMA foreign_key_check").length,
      "Database integrity failed",
    );
  } finally {
    test.closeSync();
  }
  const current = atomic(db, () => rows(db, owner));
  const before = digest(current);
  // Compare portable contents, not random attachment ciphertext or recovery keys.
  let matches = false;
  try {
    unpackAttachments(current, owner, secret);
    matches = digest(current) === digest(data);
  } catch {
    // A damaged local attachment must not block recovery from a valid archive.
  }
  return {
    report,
    matches,
    before,
    commit: () =>
      atomic(db, () => {
        check(before === digest(rows(db, owner)), "Target has changed");
        const result = load(db, owner, data, secret, random, day);
        check(JSON.stringify(result) === JSON.stringify(report), "Restore mismatch");
      }),
  };
}
