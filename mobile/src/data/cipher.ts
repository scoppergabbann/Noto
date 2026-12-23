import { bytesToHex } from "@noble/hashes/utils.js";
import { check } from "../../../shared/finance";
import type { Database } from "./schema";

type Connection = Database & { closeSync(): void };
export function openCipher(open: () => Connection, secret: string, random: () => Uint8Array) {
  check(/^[0-9a-f]{64}$/.test(secret), "Invalid device key");
  function connect(key: string) {
    const db = open();
    try {
      db.execSync(`PRAGMA key = "x'${key}'";`);
      const version = db.getAllSync<{ cipher_version: string }>("PRAGMA cipher_version")[0]
        ?.cipher_version;
      check(version, "SQLCipher unavailable");
      return { db, version };
    } catch {
      db.closeSync();
      throw new Error("Cipher initialization failed");
    }
  }
  const first = connect(secret);
  try {
    first.db.getAllSync("SELECT count(*) FROM sqlite_master");
    first.db.execSync("CREATE TABLE IF NOT EXISTS cipher_probe(id INTEGER PRIMARY KEY)");
  } finally {
    first.db.closeSync();
  }
  const wrong = connect(bytesToHex(random()));
  let rejected = false;
  try {
    wrong.db.getAllSync("SELECT count(*) FROM sqlite_master");
  } catch (error) {
    rejected = /not a database|SQLITE_NOTADB|file is encrypted/i.test(String(error));
  } finally {
    wrong.db.closeSync();
  }
  check(rejected, "Wrong key probe failed");
  const ready = connect(secret);
  try {
    ready.db.execSync("PRAGMA synchronous=FULL");
    check(
      ready.db.getAllSync<{ integrity_check: string }>("PRAGMA integrity_check")[0]
        ?.integrity_check === "ok",
      "Integrity failed",
    );
    return ready;
  } catch {
    ready.db.closeSync();
    throw new Error("Cipher read failed");
  }
}
