import { check } from "../../../shared/finance";

type Value = string | number | null;
export interface Database {
  isInTransactionSync(): boolean;
  execSync(sql: string): void;
  runSync(sql: string, ...args: Value[]): unknown;
  getAllSync<T>(sql: string, ...args: Value[]): T[];
}

// All work on this connection is synchronous, including validation before commit.
export function atomic<T>(db: Database, work: () => T): T {
  db.execSync("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.execSync("COMMIT");
    return result;
  } catch (error) {
    // Some failures end the transaction inside SQLite.
    if (db.isInTransactionSync()) db.execSync("ROLLBACK");
    throw error;
  }
}

export const migrations = [
  `CREATE TABLE accounts (
   owner TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL,
   currency TEXT NOT NULL CHECK(currency IN ('IDR','USD')),
   PRIMARY KEY(owner,id)
 );`,
  `CREATE TABLE journal (
   sequence INTEGER PRIMARY KEY,
   owner TEXT NOT NULL, event_id TEXT NOT NULL,
   version INTEGER NOT NULL CHECK(version>0),
   state TEXT NOT NULL CHECK(state IN ('posted','reversed')),
   source TEXT NOT NULL CHECK(source IN ('demo','local')),
   recorded_at TEXT NOT NULL, day TEXT NOT NULL,
   currency TEXT NOT NULL CHECK(currency IN ('IDR','USD')),
   account TEXT, destination TEXT, reference TEXT,
   details TEXT NOT NULL,
   UNIQUE(owner,event_id,version),
   FOREIGN KEY(owner,account) REFERENCES accounts(owner,id),
   FOREIGN KEY(owner,destination) REFERENCES accounts(owner,id)
 );
 CREATE INDEX journal_by_day ON journal(owner,day);
 CREATE TABLE allocations (
   owner TEXT NOT NULL, event_id TEXT NOT NULL, version INTEGER NOT NULL,
   side TEXT NOT NULL CHECK(side IN ('fromFund','toFund')),
   goal TEXT NOT NULL, bucket TEXT NOT NULL CHECK(bucket IN ('protected','spendable','reserve')),
   account TEXT,
   PRIMARY KEY(owner,event_id,version,side),
   FOREIGN KEY(owner,event_id,version) REFERENCES journal(owner,event_id,version) ON DELETE CASCADE,
   FOREIGN KEY(owner,account) REFERENCES accounts(owner,id)
 );
 CREATE TABLE budgets (
   owner TEXT NOT NULL, month TEXT NOT NULL, category TEXT NOT NULL,
   currency TEXT NOT NULL CHECK(currency IN ('IDR','USD')),
   amount INTEGER NOT NULL CHECK(amount>=0),
   PRIMARY KEY(owner,month,category,currency)
 );`,
  `CREATE TABLE shortcuts (
    owner TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('favorite','template')),
    id TEXT NOT NULL, data TEXT NOT NULL,
    PRIMARY KEY(owner,kind,id)
  );`,
  `ALTER TABLE accounts ADD COLUMN type TEXT CHECK(type IN ('bank','cashAccount','ewallet','rdn','asset'));
   ALTER TABLE accounts ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1));
   UPDATE accounts SET type=CASE id WHEN 'cash' THEN 'cashAccount' WHEN 'wallet' THEN 'ewallet' WHEN 'usd' THEN 'cashAccount' ELSE 'bank' END;`,
  `CREATE TABLE market_feed (
    owner TEXT NOT NULL, feed TEXT NOT NULL, budget_day TEXT NOT NULL,
    calls INTEGER NOT NULL, failures INTEGER NOT NULL, next_try INTEGER NOT NULL,
    status TEXT NOT NULL, PRIMARY KEY(owner,feed)
   );
   CREATE TABLE market_price (
    owner TEXT NOT NULL, feed TEXT NOT NULL, symbol TEXT NOT NULL,
    source_at INTEGER NOT NULL, fetched_at INTEGER NOT NULL, price INTEGER NOT NULL CHECK(price>0),
    PRIMARY KEY(owner,feed,symbol),
    FOREIGN KEY(owner,feed) REFERENCES market_feed(owner,feed) ON DELETE CASCADE
   );`,
  `CREATE TABLE monthly_snapshots (
     owner TEXT NOT NULL, month TEXT NOT NULL, currency TEXT NOT NULL CHECK(currency IN ('IDR','USD')),
     report TEXT NOT NULL, PRIMARY KEY(owner,month,currency)
   );`,
  `CREATE TABLE reminder_state (
      owner TEXT PRIMARY KEY, data TEXT NOT NULL
    );
    CREATE TABLE occurrences (
      owner TEXT NOT NULL, rule TEXT NOT NULL, due TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('posted','skipped','manual')), event_id TEXT,
      PRIMARY KEY(owner,rule,due), UNIQUE(owner,event_id)
    );`,
  `CREATE TABLE profile_options(owner TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE attachments(owner TEXT NOT NULL,event_id TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(owner,event_id));`,
  // The queue is coalesced per owner. Dirty and the underlying write commit together.
  `CREATE TABLE IF NOT EXISTS sync_queue(
      owner TEXT PRIMARY KEY, subject TEXT NOT NULL, device TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 0, dirty INTEGER NOT NULL DEFAULT 1,
      base INTEGER NOT NULL DEFAULT 0, baseline TEXT, op TEXT, sent TEXT, checked INTEGER,
      CHECK((op IS NULL)=(sent IS NULL))
    );` + ["journal","accounts","allocations","budgets"].flatMap(table =>
      ["INSERT","UPDATE","DELETE"].map(action =>
        `CREATE TRIGGER IF NOT EXISTS sync_${table}_${action} AFTER ${action} ON ${table}
         BEGIN UPDATE sync_queue SET dirty=1 WHERE owner=${action==="DELETE"?"OLD":"NEW"}.owner; END;`
      )).join("\n"),
  // Local UI only. Never queued for sync or included in portable archives.
  `CREATE TABLE IF NOT EXISTS ui_resume(owner TEXT PRIMARY KEY, body TEXT NOT NULL);`,
] as const;

export function migrate(db: Database) {
  db.execSync("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;");
  atomic(db, () => {
    const [{ user_version: version }] = db.getAllSync<{ user_version: number }>(
      "PRAGMA user_version",
    );
    check(version >= 0 && version <= migrations.length, "Unsupported database version");
    for (let i = version; i < migrations.length; i++) {
      db.execSync(migrations[i]);
      db.execSync("PRAGMA user_version=" + (i + 1));
    }
    if (version < migrations.length) {
      check(
        db.getAllSync<{ quick_check: string }>("PRAGMA quick_check")[0]?.quick_check === "ok" &&
          !db.getAllSync("PRAGMA foreign_key_check").length,
        "Database integrity failed",
      );
    }
  });
}
