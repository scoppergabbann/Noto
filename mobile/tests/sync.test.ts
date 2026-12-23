/// <reference types="node" />
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import type { Packet, Reply, SyncBook } from "../../shared/finance/sync";
import { Ledger, syncBook } from "../src/data/ledger";
import type { Database } from "../src/data/schema";
import { BookSync } from "../src/data/sync";

const files: DatabaseSync[] = [];
afterEach(() => {
  for (const f of files.splice(0)) f.close();
});
const today = "2027-01-10";
function device(send: (p: Packet) => Promise<Reply>, owner = "fresh.test") {
  const file = new DatabaseSync(":memory:");
  files.push(file);
  const db: Database = {
    isInTransactionSync: () => file.isTransaction,
    execSync: (s) => file.exec(s),
    runSync: (s, ...args) => file.prepare(s).run(...args),
    getAllSync: <T>(s: string, ...args: (string | number | null)[]) =>
      file.prepare(s).all(...args) as T[],
  };
  let user = "alice";
  const ledger = new Ledger(db, owner);
  ledger.createAccount({ id: "cash", name: "Cash", currency: "IDR" });
  ledger.createAccount({ id: "usd", name: "USD", currency: "USD" });
  const start = () =>
    new BookSync(
      db,
      owner,
      () => user,
      (_, packet) => send(packet),
      randomUUID,
      Date.now,
      () => today,
    );
  const post = (id: string, amount = 200, version?: number) =>
    ledger.post(
      { kind: "income", account: "cash", date: today, currency: "IDR", id, amount },
      version,
    );
  return {
    ledger,
    start,
    sync: start(),
    post,
    read: () => syncBook(db, owner),
    switchUser: () => (user = "bob"),
  };
}
function server() {
  let revision = 0,
    book: SyncBook | undefined;
  const ops = new Map<string, number>();
  return {
    ops,
    send: async (p: Packet): Promise<Reply> => {
      if (p.action === "pull")
        return { status: "ok", revision, book: p.base === revision ? undefined : book };
      if (ops.has(p.op)) return { status: "ok", revision: ops.get(p.op)! };
      if (p.base !== revision) return { status: "conflict" };
      book = p.book;
      ops.set(p.op, ++revision);
      return { status: "ok", revision };
    },
  };
}
it("round trips budgets, allocation revisions, independent gold and IDX holdings", async () => {
  const cloud = server(),
    a = device(cloud.send),
    b = device(cloud.send);
  const base = { currency: "IDR", date: today } as const;
  a.post("salary", 5000);
  a.ledger.createAccount({ id: "test", name: "Broker", currency: "IDR", type: "rdn" });
  const fund = {
    ...base,
    id: "fund",
    kind: "allocation",
    amount: 500,
    toFund: { goal: "travel", bucket: "protected", account: "cash" },
  } as const;
  a.ledger.post(fund);
  a.ledger.post({ ...fund, amount: 300, toFund: { ...fund.toFund, goal: "education" } }, 1);
  a.ledger.setBudget({ month: "2027-01", currency: "IDR", category: "food", limit: 2000 });
  a.ledger.post({
    ...base,
    id: "holding",
    kind: "stock",
    action: "holding",
    lots: 2,
    averageHundredths: 100000,
    amount: 0,
    exchange: "IDX",
    ticker: "BBCA",
    broker: "test",
  });
  a.ledger.post({
    ...base,
    id: "gold",
    kind: "gold",
    action: "opening",
    amount: 0,
    brand: "Antam",
    weightMg: 1000,
  });
  a.sync.enable(true);
  b.sync.enable(true);
  await a.sync.run();
  expect(await b.sync.run()).toBe(true);
  expect(b.read()).toEqual(a.read());
  expect(b.read().history[1].event).toEqual(fund);
});
it("requires consent and isolates demo, disabled profiles and different sessions", async () => {
  const send = jest.fn(server().send);
  const a = device(send),
    demo = device(send, "demo.one");
  await a.sync.run();
  demo.sync.enable(true);
  await demo.sync.run(true);
  expect(demo.sync.view().status).toBe("invalid");
  a.sync.enable(true);
  a.sync.enable(false);
  await a.sync.run(true);
  a.sync.enable(true);
  a.switchUser();
  await a.sync.run(true);
  expect(send).not.toHaveBeenCalled();
});
it("keeps offline edits across restart and retries the identical operation after a lost receipt", async () => {
  const cloud = server();
  let offline = true,
    drop = true;
  const a = device(async (p) => {
    if (offline) throw Error();
    const result = await cloud.send(p);
    if (p.action === "push" && drop) {
      drop = false;
      throw Error();
    }
    return result;
  });
  a.sync.enable(true);
  a.post("one");
  await a.sync.run();
  expect(a.sync.view().status).toBe("offline");
  offline = false;
  await a.sync.run(true);
  expect(cloud.ops.size).toBe(1);
  a.post("two");
  const restarted = a.start();
  await restarted.run();
  expect(restarted.view().status).toBe("pending");
  await restarted.run();
  expect(cloud.ops.size).toBe(2);
  a.post("one", 300, 1);
  a.ledger.reverse("two", 1);
  await restarted.run();
  const b = device(cloud.send);
  b.sync.enable(true);
  expect(await b.sync.run()).toBe(true);
  expect(b.read()).toEqual(a.read());
  expect(b.read().history).toHaveLength(4);
});
it("does not seed an empty profile, merges only by consent and blocks overlapping edits", async () => {
  const cloud = server(),
    a = device(cloud.send),
    b = device(cloud.send);
  a.sync.enable(true);
  b.sync.enable(true);
  await b.sync.run();
  expect(cloud.ops.size).toBe(0);
  a.post("start");
  await a.sync.run();
  await b.sync.run();
  a.post("left");
  b.post("right");
  await a.sync.run();
  await b.sync.run();
  expect(b.sync.view()).toMatchObject({ status: "conflict", canMerge: true });
  expect(b.read().history).toHaveLength(2);
  expect(b.sync.merge()).toBe(true);
  await b.sync.run();
  await a.sync.run();
  expect(a.read()).toEqual(b.read());
  expect(a.read().history).toHaveLength(3);
  a.post("start", 500, 1);
  b.post("start", 700, 1);
  await b.sync.run();
  await a.sync.run();
  expect(a.sync.view()).toMatchObject({ status: "conflict", canMerge: false });
  expect(a.read().history[3].event.amount).toBe(500);
});
it("ignores a late pull after lock and rejects an unrelated populated profile", async () => {
  const cloud = server(),
    a = device(cloud.send),
    b = device(cloud.send);
  a.post("one");
  a.sync.enable(true);
  await a.sync.run();
  b.sync.enable(true);
  const pending = b.sync.run();
  b.sync.stop();
  await pending;
  expect(b.read().history).toHaveLength(0);
  b.post("other");
  await b.sync.run();
  expect(b.sync.view().status).toBe("conflict");
  expect(b.read().history[0].event.id).toBe("other");
});
