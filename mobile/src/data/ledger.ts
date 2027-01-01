import {
  calendarDay,
  budgetCategories, customKey, budgetParent, type CustomCategories,
  type AccountType,
  check,
  key,
  money,
  summarize,
  monthlyInsights,
  type Account,
  type Book,
  type Budget,
  type Currency,
  type CreditEntry,
  type StockEntry,
  type GoldEntry,
  type Entry,
  type Fund,
} from "../../../shared/finance";
import { copyRows, type BudgetCopy } from "./smartBudget";
import { demoBook, demoActivity, demoOwner as demoPrefix } from "./demo";
import { atomic, migrate, type Database } from "./schema";
import { previewGold } from "./gold";
import { previewStock } from "./stocks";
import { applyRoutine, readReminders, type RoutineAction } from "./routines";
import { similar } from "../../../shared/finance/recurrence";
import { previewCredit } from "./credit";

type State = "posted" | "reversed";
type Revision = {
  event_id: string;
  version: number;
  state: State;
  day: string;
  currency: Entry["currency"];
  account: string | null;
  destination: string | null;
  reference: string | null;
  details: string;
};
type Leg = Fund & { event_id: string; version: number; side: "toFund" | "fromFund" };

function canonical(event: Entry) {
  return JSON.stringify(event, (_, value) => {
    if (typeof value === "number") money(value);
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return Object.fromEntries(
        Object.keys(value)
          .sort()
          .map((k) => [k, value[k]]),
      );
    }
    return value;
  });
}

function writeAccount(db: Database, owner: string, { id, name, currency, type }: Account) {
  db.runSync(
    "INSERT INTO accounts(owner,id,name,currency,type) VALUES(?,?,?,?,?)",
    owner,
    key(id),
    key(name),
    currency,
    type ?? (id === "cash" || id === "usd" ? "cashAccount" : "bank"),
  );
}

function writeBudget(db: Database, owner: string, { category, currency, month, limit }: Budget) {
  calendarDay(month + "-01");
  db.runSync(
    `INSERT INTO budgets(owner,month,category,currency,amount) VALUES(?,?,?,?,?)
 ON CONFLICT(owner,month,category,currency) DO UPDATE SET amount=excluded.amount`,
    owner,
    month,
    key(category),
    currency,
    money(limit),
  );
}

export function writeRevision(
  db: Database,
  owner: string,
  event: Entry,
  version: number,
  state: State,
  recordedAt = new Date().toISOString(),
) {
  const { id, date, currency, account, destination, reference, fromFund, toFund, ...details } =
    event as Entry & {
      account?: string;
      destination?: string;
      reference?: string;
      fromFund?: Fund;
      toFund?: Fund;
    };
  check(
    !fromFund || ["transfer", "payment", "expense", "allocation"].includes(event.kind),
    "Unexpected source",
  );
  check(!toFund || event.kind === "allocation", "Unexpected allocation");
  db.runSync(
    `INSERT INTO journal(owner,event_id,version,state,source,recorded_at,day,currency,account,destination,reference,details)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`,
    owner,
    key(id),
    version,
    state,
    owner === demoPrefix || owner.startsWith(demoPrefix + ".") ? "demo" : "local",
    recordedAt,
    calendarDay(date),
    currency,
    account ?? null,
    destination ?? null,
    reference ?? null,
    JSON.stringify(details),
  );
  for (const [side, leg] of Object.entries({ fromFund, toFund })) {
    if (leg)
      db.runSync(
        `INSERT INTO allocations(owner,event_id,version,side,goal,bucket,account)
     VALUES(?,?,?,?,?,?,?)`,
        owner,
        id,
        version,
        side,
        leg.goal,
        leg.bucket,
        leg.account,
      );
  }
}

function decode(db: Database, owner: string, rows: Revision[]): Entry[] {
  const byVersion = new Map<string, Entry>();
  const events = rows.map(row => {
    const event = JSON.parse(row.details);
    event.id = row.event_id;
    event.date = row.day;
    event.currency = row.currency;
    if (row.account !== null) event.account = row.account;
    if (row.destination !== null) event.destination = row.destination;
    if (row.reference !== null) event.reference = row.reference;
    byVersion.set(row.version + ":" + row.event_id, event);
    return event;
  });
  if (rows.length) {
    for (const { event_id, version, side, ...leg } of db.getAllSync<Leg>(
      "SELECT event_id,version,side,goal,bucket,account FROM allocations WHERE owner=?",
      owner,
    )) {
      const target = byVersion.get(version + ":" + event_id);
      if (target) Object.assign(target, { [side]: leg });
    }
  }
  return events;
}

function customLabels(db:Database,owner:string):CustomCategories|undefined{
 const row=db.getAllSync<{data:string}>("SELECT data FROM profile_options WHERE owner=?",owner)[0];
 return row?JSON.parse(row.data).custom:undefined;
}
export function syncBook(db: Database, owner: string) {
  check(owner.startsWith("fresh.") || owner.startsWith("guided."), "Local profile only");
  const rows = db.getAllSync<Revision & {recorded_at:string; source:string}>(
    "SELECT * FROM journal WHERE owner=? ORDER BY sequence",owner);
  check(rows.every(r=>r.source==="local"), "Demo cannot sync");
  const {accounts,budgets}=readBook(db,owner);
  const events=decode(db,owner,rows);
  const custom=customLabels(db,owner);
  return {accounts,budgets,...(custom?{custom}:{}),history:rows.map((r,i)=>({
    event:events[i], state:r.state, version:r.version, at:r.recorded_at
  }))};
}

export function readBook(db: Database, owner: string): Book {
  const revisions = db.getAllSync<Revision>(
    `SELECT j.* FROM journal j JOIN (
   SELECT owner,event_id,MAX(version) AS latest,MIN(sequence) AS original
   FROM journal WHERE owner=? GROUP BY owner,event_id
 ) history ON j.owner=history.owner AND j.event_id=history.event_id AND j.version=history.latest
 WHERE j.state='posted' ORDER BY history.original`,
    owner,
  );
  return {
    accounts: db
      .getAllSync<Account>(
        "SELECT id,name,currency,type,archived FROM accounts WHERE owner=? ORDER BY rowid",
        owner,
      )
      .map((a) => ({ ...a, archived: !!a.archived })),
    events: decode(db, owner, revisions),
    budgets: db.getAllSync<Budget>(
      'SELECT category,month,currency,amount AS "limit" FROM budgets WHERE owner=? ORDER BY rowid',
      owner,
    ),
  };
}

export function validateBook(book: Book) {
  // An edit can invalidate a later payment, refund or allocation in either currency.
  for (const currency of ["IDR", "USD"] as const) summarize(book, "9999-12-31", currency);
}

export type WalletCommand =
  | BudgetCopy
  | { action: "archive"; account: string; archived: boolean }
  | ({ action: "budget" } & Budget)
  | ({ id: string; date: string; amount: number; currency: Currency } & (
      | { action: "open"; name: string; type: AccountType }
      | { action: "adjust"; account: string; reason: string; expected: number }
      | { action: "allocate"; fromFund?: Fund; toFund?: Fund }
    ));

export class Ledger {
  constructor(
    private db: Database,
    private owner: string,
  ) {
    key(owner);
    migrate(db);
  }
  read() {
    return atomic(this.db, () => readBook(this.db, this.owner));
  }
  routine(command: RoutineAction, day: string, now: number) {
    const { db, owner } = this;
    atomic(db, () => {
      if (command.action === "check" && !readReminders(db, owner).schedules.length) return;
      const book = readBook(db, owner);
      applyRoutine(db, owner, book, day, now, command, (e) =>
        writeRevision(db, owner, e, 1, "posted"),
      );
    });
  }
  savedMonth(month: string, currency: Currency) {
    return (
      this.db.getAllSync<{ report: string }>(
        "SELECT report FROM monthly_snapshots WHERE owner=? AND month=? AND currency=?",
        this.owner,
        month,
        currency,
      )[0]?.report ?? null
    );
  }
  saveMonth(month: string, currency: Currency, today: string) {
    return atomic(this.db, () => {
      const report = monthlyInsights(readBook(this.db, this.owner), month, today, currency);
      check(report.from, "No history");
      const data = JSON.stringify(report);
      this.db.runSync(
        "INSERT INTO monthly_snapshots(owner,month,currency,report) VALUES(?,?,?,?) ON CONFLICT(owner,month,currency) DO UPDATE SET report=excluded.report",
        this.owner,
        month,
        currency,
        data,
      );
      return data;
    });
  }
  snapshot() {
    const { db, owner } = this;
    return atomic(db, () => {
      const history = new Map<
        string,
        {
          version: number;
          state: State;
          recordedAt: string;
          amount: number;
          currency: Currency;
          day: string;
          kind: Entry["kind"];
        }[]
      >();
      for (const r of db.getAllSync<Revision & { recorded_at: string }>(
        "SELECT * FROM journal WHERE owner=? ORDER BY sequence",
        owner,
      )) {
        const changes = history.get(r.event_id) ?? [];
        const { amount, kind } = JSON.parse(r.details);
        changes.push({
          version: r.version,
          state: r.state,
          day: r.day,
          recordedAt: r.recorded_at,
          currency: r.currency,
          amount,
          kind,
        });
        history.set(r.event_id, changes);
      }
      const favorites: string[] = [],
        templates: Entry[] = [];
      for (const row of db.getAllSync<{ id: string; kind: string; data: string }>(
        "SELECT id,kind,data FROM shortcuts WHERE owner=? ORDER BY rowid DESC",
        owner,
      )) {
        if (row.kind === "template") templates.push(JSON.parse(row.data));
        else favorites.push(row.id);
      }
      return {
        book: readBook(db, owner),
        history,
        templates,
        favorites,
        reminders: readReminders(db, owner),
      };
    });
  }
  shortcut(kind: "favorite" | "template", id: string, value: Entry | boolean) {
    if (value === false)
      this.db.runSync(
        "DELETE FROM shortcuts WHERE owner=? AND kind=? AND id=?",
        this.owner,
        kind,
        key(id),
      );
    else
      this.db.runSync(
        "INSERT OR REPLACE INTO shortcuts(owner,kind,id,data) VALUES(?,?,?,?)",
        this.owner,
        kind,
        key(id),
        JSON.stringify(value),
      );
  }
  restore(id: string, version: number) {
    const [prior] = this.db.getAllSync<Revision>(
      "SELECT * FROM journal WHERE owner=? AND event_id=? AND version=?",
      this.owner,
      id,
      version,
    );
    check(prior?.state === "reversed", "Invalid reversal");
    return this.post(decode(this.db, this.owner, [prior])[0], version);
  }
  createAccount(account: Account) {
    writeAccount(this.db, this.owner, account);
  }
  wallet(command: WalletCommand, today: string) {
    const { db, owner } = this;
    atomic(db, () => {
      const book = readBook(db, owner);
      const c = command;
      if (c.action === "archive") {
        check(
          book.accounts.some((a) => a.id === c.account),
          "Unknown account",
        );
        db.runSync(
          "UPDATE accounts SET archived=? WHERE owner=? AND id=?",
          Number(c.archived),
          owner,
          c.account,
        );
        return;
      }
      if (c.action === "copyBudgets") {
        const available = new Map(copyRows(book, c.month, c.currency, today, c.rollover)
          .map(row => [row.category, row]));
        check(c.rows.length > 0, "Empty copy");
        const custom = customLabels(db, owner);
        let sum = book.budgets.filter(b => b.month === c.month && b.currency === c.currency)
          .reduce((n, b) => money(n + b.limit), 0);
        for (const { category, base, carry } of c.rows) {
          const row = available.get(category);
          check(row && row.base === base && row.carry === carry, "Stale budget preview");
          available.delete(category);
          check(budgetCategories.some(k => k === category) ||
            (customKey(category) && budgetParent(category) && custom?.[category] && !custom[category].archived),
            "Invalid category");
          const limit = money(base + carry);
          check(limit <= 999999999999999, "Budget exceeds input precision");
          sum = money(sum + limit);
          writeBudget(db, owner, { month: c.month, currency: c.currency, category, limit });
        }
        return;
      }
      if (c.action === "budget") {
        check(
          (budgetCategories.some((k) => k === c.category) || (customKey(c.category)&&budgetParent(c.category)&&customLabels(db,owner)?.[c.category])) && money(c.limit) >= 0,
          "Invalid limit",
        );
        calendarDay(c.month + "-01");
        if (c.limit === 0)
          db.runSync(
            "DELETE FROM budgets WHERE owner=? AND month=? AND category=? AND currency=?",
            owner,
            c.month,
            c.category,
            c.currency,
          );
        else writeBudget(db, owner, c);
        const updated = readBook(db, owner);
        updated.budgets
          .filter((b) => b.month === c.month && b.currency === c.currency)
          .reduce((sum, b) => money(sum + b.limit), 0);
        return;
      }
      const common = {
        id: "wallet." + key(c.id),
        date: calendarDay(c.date),
        currency: c.currency,
        amount: money(c.amount),
      };
      check(common.date <= today, "Future date");
      const prior = book.events.find((e) => e.id === common.id);
      let entry: Entry;
      if (c.action === "open") {
        const name = key(c.name.trim());
        const account = book.accounts.find((a) => a.id === c.id);
        if (account)
          check(prior && account.type === c.type && account.name === name, "Account conflict");
        else {
          check(
            !book.accounts.some(
              (a) => a.name.toLowerCase() === name.toLowerCase() && a.currency === c.currency,
            ),
            "Duplicate account name",
          );
          writeAccount(db, owner, { id: c.id, currency: c.currency, type: c.type, name });
        }
        entry = { ...common, kind: "opening", account: c.id };
      } else if (c.action === "adjust") {
        if (!prior) {
          check(
            book.accounts.some((a) => a.id === c.account && !a.archived),
            "Inactive account",
          );
          check(
            !book.events.some(
              (e) => e.kind === "opening" && e.account === c.account && e.date > c.date,
            ),
            "Date before opening",
          );
          check(
            summarize(book, c.date, c.currency).balances.get(c.account) === c.expected,
            "Stale balance",
          );
        }
        entry = { ...common, kind: "adjustment", account: c.account, reason: key(c.reason.trim()) };
      } else {
        const { fromFund, toFund } = c;
        if (toFund?.account)
          check(
            book.accounts.some((a) => a.id === toFund.account && !a.archived),
            "Inactive source",
          );
        check(
          !fromFund ||
            !toFund ||
            fromFund.goal !== toFund.goal ||
            fromFund.account !== toFund.account,
          "Same position",
        );
        entry = { ...common, kind: "allocation", fromFund, toFund };
      }
      if (prior) {
        check(canonical(entry) === canonical(prior), "Conflicting retry");
        return;
      }
      writeRevision(db, owner, entry, 1, "posted");
      validateBook(readBook(db, owner));
    });
  }
  setBudget(budget: Budget) {
    writeBudget(this.db, this.owner, budget);
  }
  version(id: string) {
    return this.db.getAllSync<{ version: number }>(
      "SELECT COALESCE(MAX(version),0) AS version FROM journal WHERE owner=? AND event_id=?",
      this.owner,
      key(id),
    )[0].version;
  }
  post(event: Entry, expectedVersion = 0) {
    canonical(event);
    return this.append(event.id, expectedVersion, "posted", event);
  }
  gold(event: GoldEntry, today: string, document?: () => void) {
    canonical(event);
    return this.append(
      event.id,
      0,
      "posted",
      event,
      (book) => previewGold(book, event, today),
      document,
    );
  }
  stock(event: StockEntry, today: string) {
    canonical(event);
    return this.append(event.id, 0, "posted", event, (book) => previewStock(book, event, today));
  }
  credit(event: CreditEntry, today: string) {
    canonical(event);
    return this.append(event.id, 0, "posted", event, (book) => previewCredit(book, event, today));
  }
  reverse(id: string, expectedVersion: number) {
    return this.append(id, expectedVersion, "reversed");
  }
  private append(
    id: string,
    expected: number,
    state: State,
    event?: Entry,
    validate?: (book: Book) => void,
    document?: () => void,
  ) {
    const { db, owner } = this;
    const next = money(expected + 1);
    return atomic(db, () => {
      const current = this.version(id);
      check(expected >= 0 && current >= expected, "Version conflict");
      const [prior] = db.getAllSync<Revision>(
        "SELECT * FROM journal WHERE owner=? AND event_id=? AND version=?",
        owner,
        id,
        current > expected ? next : current,
      );
      if (current > expected) {
        // A late retry acknowledges the original revision without reviving it.
        check(
          prior?.state === state &&
            (!event || canonical(decode(db, owner, [prior])[0]) === canonical(event)),
          "Version conflict",
        );
        return next;
      }
      if (!event) {
        check(prior?.state === "posted", "No active entry");
        event = decode(db, owner, [prior])[0];
      }
      if (
        expected === 0 &&
        id.startsWith("input.") &&
        (event.kind === "expense" || event.kind === "income")
      ) {
        const manual = event;
        check(
          !readBook(db, owner).events.some(
            (e) =>
              e.id.startsWith("repeat.") &&
              e.date === manual.date &&
              similar(e, manual) &&
              (!manual.merchant ||
                manual.merchant.trim().toLowerCase() === e.merchant?.toLowerCase()),
          ),
          "Check scheduled entry",
        );
      }
      if (validate) validate(readBook(db, owner));
      writeRevision(db, owner, event, next, state);
      document?.();
      validateBook(readBook(db, owner));
      return next;
    });
  }
}

export function clearDemo(db: Database, owner: string) {
  db.runSync("DELETE FROM ui_resume WHERE owner=?", owner);
  db.runSync("DELETE FROM sync_queue WHERE owner=?",owner);
  db.runSync("DELETE FROM profile_options WHERE owner=?", owner);
  db.runSync("DELETE FROM attachments WHERE owner=?", owner);
  db.runSync("DELETE FROM occurrences WHERE owner=?", owner);
  db.runSync("DELETE FROM reminder_state WHERE owner=?", owner);
  db.runSync("DELETE FROM monthly_snapshots WHERE owner=?", owner);
  db.runSync("DELETE FROM market_feed WHERE owner=?", owner);
  db.runSync("DELETE FROM shortcuts WHERE owner=?", owner);
  db.runSync("DELETE FROM journal WHERE owner=?", owner);
  db.runSync("DELETE FROM budgets WHERE owner=?", owner);
  db.runSync("DELETE FROM accounts WHERE owner=?", owner);
}

// Removing a PIN never gives a new enrollment access to old demo data.
export function eraseDemo(db: Database, instance: string) {
  const owner = demoPrefix + "." + key(instance);
  migrate(db);
  atomic(db, () => clearDemo(db, owner));
}

// Reset cannot accept an arbitrary owner or drop a schema.
export function prepareDemo(db: Database, reset = false, instance?: string) {
  const demoOwner = instance ? demoPrefix + "." + key(instance) : demoPrefix;
  const ledger = new Ledger(db, demoOwner);
  atomic(db, () => {
    if (reset) clearDemo(db, demoOwner);
    if (!db.getAllSync("SELECT 1 FROM accounts WHERE owner=? LIMIT 1", demoOwner).length) {
      for (const account of demoBook.accounts) writeAccount(db, demoOwner, account);
      for (const entry of demoBook.events) writeRevision(db, demoOwner, entry, 1, "posted");
      if (instance)
        for (const entry of demoActivity) writeRevision(db, demoOwner, entry, 1, "posted");
      for (const budget of demoBook.budgets) writeBudget(db, demoOwner, budget);
    }
    validateBook(readBook(db, demoOwner));
  });
  return ledger;
}
