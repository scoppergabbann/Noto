import { scheduleSync } from "../src/data/autoSync";
import {saveOptions} from "../src/data/vault";
/// <reference types="node" />
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import type { Packet, Reply, SyncBook } from "../../shared/finance/sync";
import { Ledger, syncBook } from "../src/data/ledger";
import type { Database } from "../src/data/schema";
import { BookSync } from "../src/data/sync";
import { summarize } from "../../shared/finance";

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
    db,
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
it("coalesces writes, polls every five minutes when clean and stops on cleanup", async () => {
  jest.useFakeTimers();
  try {
    const cloud = server();
    const send = jest.fn(cloud.send);
    const a = device(send);
    a.sync.enable(true);
    a.post("first");
    const start = () => scheduleSync(a.sync, undefined, () => true, jest.fn());
    let stop = start();
    await jest.advanceTimersByTimeAsync(1000);
    a.post("second");
    stop();
    stop = start();
    await jest.advanceTimersByTimeAsync(1999);
    expect(send).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(2);
    expect(a.sync.view().queued).toBe(false);
    await jest.advanceTimersByTimeAsync(299999);
    expect(send).toHaveBeenCalledTimes(2);
    await jest.advanceTimersByTimeAsync(1);
    expect(send).toHaveBeenCalledTimes(3);
    a.post("third");
    expect(a.sync.view().queued).toBe(true);
    stop();
    await jest.advanceTimersByTimeAsync(600000);
    expect(send).toHaveBeenCalledTimes(3);
  } finally {
    jest.useRealTimers();
  }
});

it("automatically retries offline changes, reuses the operation and recovers on a new device", async()=>{
  jest.useFakeTimers();
  try {
    const cloud=server();
    let attempts=0;
    const a=device(async packet=>{
      const reply=await cloud.send(packet);
      if(packet.action==="push" && ++attempts<=2) throw Error("lost reply");
      return reply;
    });
    a.sync.enable(true);
    a.post("income",55000);
    const stop=scheduleSync(a.sync,undefined,()=>true,jest.fn());
    await jest.advanceTimersByTimeAsync(2000);
    expect(a.sync.autoDelay()).toBe(5000);
    await jest.advanceTimersByTimeAsync(5000);
    expect(a.sync.autoDelay()).toBe(10000);
    a.post("later",15000);
    await jest.advanceTimersByTimeAsync(10000);
    expect(a.sync.view().status).toBe("pending");
    await jest.advanceTimersByTimeAsync(2000);
    expect(a.sync.view().status).toBe("synced");
    expect(cloud.ops.size).toBe(2);
    const b=device(cloud.send);
    b.sync.enable(true);
    const reload=jest.fn();
    const close=scheduleSync(b.sync,undefined,()=>true,reload);
    await jest.advanceTimersByTimeAsync(2000);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(summarize(b.ledger.read(),today,"IDR").cash).toBe(70000);
    expect(b.read()).toEqual(a.read());
    close();
    stop();
  } finally {jest.useRealTimers();}
});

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
it("keeps a correction pending when the previous amount is acknowledged", async () => {
  const cloud = server();
  let correct = true;
  const a = device(async (packet) => {
    const reply = await cloud.send(packet);
    if (packet.action === "push" && correct) {
      correct = false;
      a.post("salary", 350000, 1);
    }
    return reply;
  });
  a.sync.enable(true);
  a.post("salary", 200000);
  await a.sync.run();
  expect(a.sync.view().status).toBe("pending");
  await a.start().run();
  const b = device(cloud.send);
  b.sync.enable(true);
  await b.sync.run();
  expect(b.read()).toEqual(a.read());
  expect(b.read().history).toHaveLength(2);
  expect(summarize(b.ledger.read(), today, "IDR")).toMatchObject({
    cash: 350000, cashFlow: 350000, netWorth: 350000, debt: 0, reserveRequired: 0,
  });
});

it("protects an entry saved while the initial cloud download is in flight", async () => {
  const cloud = server();
  const a = device(cloud.send);
  a.sync.enable(true);
  a.post("remote", 900000);
  await a.sync.run();
  const b = device(cloud.send);
  b.sync.enable(true);
  const flight = b.sync.run();
  b.post("local", 50000);
  await flight;
  expect(b.sync.view().status).toBe("conflict");
  expect(b.read().history.map((r) => r.event.id)).toEqual(["local"]);
  expect(summarize(b.ledger.read(), today, "IDR").cash).toBe(50000);
  expect(cloud.ops.size).toBe(1);
});

it("replays a push interrupted by locking without crediting income twice", async () => {
  const cloud = server();
  let lock = true;
  const a = device(async (packet) => {
    const reply = await cloud.send(packet);
    if (packet.action === "push" && lock) {
      lock = false;
      a.sync.stop();
    }
    return reply;
  });
  a.sync.enable(true);
  a.post("salary", 750000);
  await a.sync.run();
  expect(a.sync.view().status).toBe("pending");
  expect(cloud.ops.size).toBe(1);
  const resumed = a.start();
  await resumed.run();
  expect(resumed.view().status).toBe("synced");
  expect(cloud.ops.size).toBe(1);
  expect(a.read().history).toHaveLength(1);
  expect(summarize(a.ledger.read(), today, "IDR").cash).toBe(750000);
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
it.each(["local", "cloud"] as const)(
  "resolves conflicting amounts using %s without counting both versions",
  async (choice) => {
    const cloud = server(),
      a = device(cloud.send),
      b = device(cloud.send);
    a.sync.enable(true);
    b.sync.enable(true);
    a.post("salary", 1000);
    const expense = (amount: number) =>
      ({
        id: "lunch",
        date: today,
        kind: "expense",
        amount,
        account: "cash",
        currency: "IDR",
        splits: [{ category: "food", amount }],
      }) as const;
    const post = (d: typeof a, amount: number, v = 0) =>
      d.ledger.post({ ...expense(amount), splits: [...expense(amount).splits] }, v);
    post(a, 100);
    await a.sync.run();
    await b.sync.run();
    post(a, 200, 1);
    post(b, 300, 1);
    await a.sync.run();
    await b.sync.run();
    const review = b.sync.view().review!;
    expect(review).toMatchObject({ local: 300, cloud: 200, original: 100, kind: "expense" });
    expect(b.sync.merge()).toBe(false);
    expect(b.sync.resolve(review, choice)).toBe(true);
    expect(b.sync.resolve(review, choice)).toBe(false);
    await b.sync.run();
    await a.sync.run();
    expect(a.read()).toEqual(b.read());
    const cost = choice === "local" ? 300 : 200;
    expect(summarize(a.ledger.read(), today, "IDR")).toMatchObject({
      cash: 1000 - cost,
      netWorth: 1000 - cost,
      cashFlow: 1000 - cost,
      debt: 0,
      reserveRequired: 0,
      actualSpending: cost,
      monthlyExpense: cost,
    });
    expect(a.read().history.map((r) => r.event.amount)).toEqual(
      choice === "local" ? [1000, 100, 200, 300] : [1000, 100, 200, 300, 200],
    );
  },
);
it("merges separate edits and reversals but rejects outdated choices after another edit", async () => {
  const cloud = server(),
    a = device(cloud.send),
    b = device(cloud.send);
  a.sync.enable(true);
  b.sync.enable(true);
  a.post("a");
  a.post("b");
  await a.sync.run();
  await b.sync.run();
  a.ledger.reverse("a", 1);
  b.post("b", 500, 1);
  await a.sync.run();
  await b.sync.run();
  expect(b.sync.merge()).toBe(true);
  await b.sync.run();
  await a.sync.run();
  expect(a.read()).toEqual(b.read());
  expect(a.ledger.read().events).toHaveLength(1);
  a.post("b", 600, 2);
  b.post("b", 700, 2);
  await a.sync.run();
  await b.sync.run();
  const review = b.sync.view().review!;
  expect(review).toBeDefined();
  b.post("c");
  expect(b.sync.resolve(review, "cloud")).toBe(false);
  expect(b.ledger.read().events.map((e) => e.amount)).toEqual([700, 200]);
});
it("refreshes a rejected simultaneous push immediately, without silently overwriting either journal", async () => {
  const cloud = server(),
    a = device(cloud.send);
  let race = false;
  const b = device(async (p) => {
    if (race && p.action === "push") {
      race = false;
      await a.sync.run();
    }
    return cloud.send(p);
  });
  a.sync.enable(true);
  b.sync.enable(true);
  a.post("shared");
  await a.sync.run();
  await b.sync.run();
  a.post("shared", 900, 1);
  b.post("shared", 800, 1);
  race = true;
  await b.sync.run();
  expect(b.sync.view().review).toMatchObject({ local: 800, cloud: 900 });
  const review = b.sync.view().review!;
  b.sync.stop();
  expect(b.sync.view().review).toBeUndefined();
  expect(b.sync.resolve(review, "local")).toBe(false);
  await b.sync.run();
  expect(b.sync.resolve(review, "cloud")).toBe(false);
  expect(b.ledger.read().events[0].amount).toBe(800);
  expect(cloud.ops.size).toBe(2);
});
it("keeps identical concurrent corrections without asking to choose between equal amounts", async () => {
  const cloud = server(),
    a = device(cloud.send),
    b = device(cloud.send);
  a.sync.enable(true);
  b.sync.enable(true);
  a.post("base");
  await a.sync.run();
  await b.sync.run();
  a.post("base", 450, 1);
  b.post("base", 450, 1);
  b.post("other", 100);
  await a.sync.run();
  await b.sync.run();
  expect(b.sync.view()).toMatchObject({ canMerge: true, review: undefined });
  expect(b.sync.merge()).toBe(true);
  await b.sync.run();
  await a.sync.run();
  expect(a.read()).toEqual(b.read());
  expect(summarize(a.ledger.read(), today, "IDR").cash).toBe(550);
});
it("blocks edit versus cancellation and rejects matching IDs created independently", async () => {
  for (const cancellation of [true, false]) {
    const cloud = server(),
      a = device(cloud.send),
      b = device(cloud.send);
    a.sync.enable(true);
    b.sync.enable(true);
    a.post("base");
    await a.sync.run();
    await b.sync.run();
    if (cancellation) {
      a.ledger.reverse("base", 1);
      b.post("base", 450, 1);
    } else {
      a.post("same");
      b.post("same", 450);
    }
    await a.sync.run();
    await b.sync.run();
    expect(b.sync.view()).toMatchObject({ status: "conflict", canMerge: false, review: undefined });
    expect(b.sync.merge()).toBe(false);
    expect(b.ledger.read().events.at(-1)?.amount).toBe(450);
  }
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
it("synchronizes category metadata, a child budget and archived names without rewriting entries",async()=>{
 const s=server(),a=device(s.send),b=device(s.send);
 const root="cat:expense:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" as const;
 const child="cat:expense:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" as const;
 const item={label:"Internet",color:"#247553",icon:"home",archived:false} as const;
 const save=(archived:boolean)=>saveOptions(a.db,"fresh.test",{name:"Local",currency:"IDR",language:"id",labels:{},custom:{[root]:item,[child]:{...item,label:archived?"Fiber":"WiFi",archived}}});
 save(false);
 a.ledger.setBudget({category:child,currency:"IDR",month:"2027-01",limit:500});
 a.post("income",1000);
 a.ledger.post({kind:"expense",id:"bill",date:today,account:"cash",currency:"IDR",amount:300,splits:[{category:child,amount:300}]});
 a.sync.enable(true);b.sync.enable(true);
 await a.sync.run();expect(await b.sync.run()).toBe(true);
 expect(b.read().custom?.[child]?.label).toBe("WiFi");
 const before=b.read().history;
 save(true);
 await a.sync.run(true);expect(await b.sync.run(true)).toBe(true);
 expect(b.read().custom?.[child]).toMatchObject({label:"Fiber",archived:true});
 expect(b.read().history).toEqual(before);
 expect(summarize({...b.read(),events:before.map(r=>r.event)},today,"IDR").budgetSpent.get(root)).toBe(300);
});
