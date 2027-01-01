import { scheduleSync } from "../src/data/autoSync";
/// <reference types="node" />
import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID } from "node:crypto";
import { LocalAccess } from "../src/data/access";
import type { VaultRequest, VaultItem } from "../src/data/cloudVault";
const files: DatabaseSync[] = [];
function memory() {
  const conn = new DatabaseSync(":memory:");
  files.push(conn);
  return {
    isInTransactionSync: () => conn.isTransaction,
    execSync: (s: string) => conn.exec(s),
    runSync: (s: string, ...args: (string | number | null)[]) => conn.prepare(s).run(...args),
    getAllSync: <T>(s: string, ...args: (string | number | null)[]) =>
      conn.prepare(s).all(...args) as T[],
    closeSync: () => {
      conn.close();
      files.splice(files.indexOf(conn), 1);
    },
  };
}
afterEach(() => {
  for (const f of files.splice(0)) f.close();
});
const pin = "361924";
function setup() {
  let now = Date.parse("2027-01-15T03:00:00Z"),
    offline = false;
  const blobs = new Map<string, Uint8Array>();
  const store = jest.fn(async (_token: string, request: VaultRequest) => {
    if (offline) throw Error("offline");
    if (request.action === "list")
      return Array.from(blobs, ([name, b]) => ({
        name,
        at: now,
        size: b.length,
        kind: name.split("-")[1],
      })) as VaultItem[];
    if (request.action === "write") blobs.set(request.name, request.data.slice());
    if (request.action === "read") return blobs.get(request.name)!.slice();
  });
  const device = async () => {
    const state = new Map<string, string>();
    const app = new LocalAccess(
      memory(),
      {
        getItem: (k) => state.get(k) ?? null,
        setItem: (k, v) => {
          state.set(k, v);
        },
      },
      () => new Uint8Array(randomBytes(32)),
      randomUUID,
      () => now,
    );
    app.sandbox = memory;
    app.provider = {
      exchange: async () => ({ status: "ok" as const, revision: 0 }),
      vault: store,
      login: async () => ({
        id: "alice",
        email: "a@example.invalid",
        refresh: "test",
        access: "mem",
        expires: now + 999999999,
      }),
      renew: async () => null,
      revoke: async () => {},
    };
    app.enroll("fresh", app.challenge(pin), pin);
    await app.google()!.login();
    app.google()!.confirm();
    const vault = app.archive()!;
    const post = (id: string) =>
      app.save({
        id,
        kind: "income",
        account: "cash",
        currency: "IDR",
        category: "salary",
        amount: 1000,
        note: "Private salary",
      });
    return { app, vault, post };
  };
  return { device, blobs, store, fail: () => (offline = true), reconnect: () => (offline = false), advance: (ms: number) => (now += ms), next: () => (now += 86400000) };
}
it("does not reactivate an old archive handle after locking and unlocking the same profile", async () => {
  const { device, store } = setup();
  const { app, vault } = await device();
  await vault.connect(pin, vault.key(pin));
  app.lock();
  expect(app.unlock(pin)).toBe(true);
  const before = store.mock.calls.length;
  await expect(vault.list()).rejects.toThrow();
  expect(() => vault.key(pin)).toThrow();
  expect(store.mock.calls.length).toBe(before);
  expect(app.archive()!.view().ready).toBe(true);
});
it("requires a fresh local or cloud preview and aborts if the safety upload outlives it", async () => {
  const { device, next, store, blobs } = setup();
  const { app, vault, post } = await device();
  post("before");
  const local = app.backup(pin);
  await vault.connect(pin, vault.key(pin));
  await vault.save(pin);
  post("after");
  const row = (await vault.list())[0];
  const localPlan = app.previewRestore(local.bytes, local.key);
  const cloudPlan = await vault.preview(row);
  next();
  expect(() => app.restore(pin, localPlan.token)).toThrow();
  await expect(vault.restore(pin, cloudPlan, false)).rejects.toThrow();
  expect(blobs.size).toBe(1);
  const plan = await vault.preview(row);
  store.mockImplementationOnce(async (_, r) => {
    if (r.action === "write") blobs.set(r.name, r.data);
    next();
  });
  await expect(vault.restore(pin, plan, false)).rejects.toThrow();
  expect(app.summary().cash).toBe(2000);
});
it("runs opt-in backups independently of device sync and stops after disabling", async () => {
  const { device, blobs, store, next } = setup();
  const { app, vault, post } = await device();
  await vault.connect(pin, vault.key(pin));
  post("one");
  const sync = app.sync()!;
  expect(sync.view().enabled).toBe(false);
  jest.useFakeTimers();
  const stop = scheduleSync(sync, vault, () => true, jest.fn());
  try {
    await jest.advanceTimersByTimeAsync(2000);
    expect(blobs.size).toBe(0);
    vault.setAuto(true);
    await jest.advanceTimersByTimeAsync(2000);
    expect(blobs.size).toBe(1);
    expect(sync.view().enabled).toBe(false);
    vault.setAuto(false);
    const calls = store.mock.calls.length;
    next();
    post("two");
    await jest.advanceTimersByTimeAsync(310000);
    expect(store.mock.calls).toHaveLength(calls);
  } finally {
    stop();
    jest.useRealTimers();
  }
});

it("backs off failed automatic backups, keeps edits and retries without another save", async () => {
  const { device, store, fail, reconnect, advance, blobs } = setup();
  const { vault, post } = await device();
  await vault.connect(pin, vault.key(pin));
  vault.setAuto(true);
  post("one");
  fail();
  await vault.auto();
  expect(vault.view().failed).toBe(true);
  const attempts = store.mock.calls.length;
  post("two");
  await vault.auto();
  expect(store.mock.calls).toHaveLength(attempts);
  reconnect();
  advance(300000);
  await vault.auto();
  expect(blobs.size).toBe(1);
  expect(vault.view().failed).toBe(false);
  const [item] = await vault.list();
  expect((await vault.preview(item)).cash).toBe(2000);
});

it("requires opt-in, backs up daily only on changes and uploads new attachments separately", async () => {
  const { device, store, next, blobs } = setup(),
    { vault, post, app } = await device();
  post("one");
  await vault.auto();
  expect(store).not.toHaveBeenCalled();
  const key = vault.key(pin);
  await vault.connect(pin, key);
  vault.setAuto(true);
  await vault.auto();
  await vault.auto();
  expect(blobs.size).toBe(1);
  post("two");
  await vault.auto();
  expect(blobs.size).toBe(1);
  app.attach(pin, "input.one", Uint8Array.of(10, 22, 34));
  await vault.auto();
  expect(blobs.size).toBe(2);
  expect([...blobs.keys()].some((n) => n.includes("-files-"))).toBe(true);
  for (const b of blobs.values()) expect(Buffer.from(b).toString()).not.toContain("Private salary");
  next();
  await vault.auto();
  expect(blobs.size).toBe(3);
  next();
  await vault.auto();
  expect(blobs.size).toBe(3);
  app.lock();
  await vault.auto();
  expect(blobs.size).toBe(3);
});
it("restores on another installation only with the right key, PIN and verified safety upload", async () => {
  const { device, blobs } = setup(),
    a = await device();
  a.post("one");
  a.app.attach(pin, "input.one", Uint8Array.of(1, 2, 3));
  const key = a.vault.key(pin);
  await a.vault.connect(pin, key);
  await a.vault.save(pin);
  const b = await device();
  b.post("other");
  const sync = b.app.sync()!;
  sync.enable(true);
  expect(sync.view().queued).toBe(true);
  await expect(b.vault.connect(pin, "a".repeat(64))).rejects.toThrow();
  await b.vault.connect(pin, key);
  const row = (await b.vault.list())[0];
  const preview = await b.vault.preview(row);
  expect(preview).toMatchObject({ cash: 1000, attachments: 1, missing: 0 });
  await expect(b.vault.restore("000000", preview, false)).rejects.toThrow();
  expect(blobs.size).toBe(1);
  b.vault.setAuto(true);
  await b.vault.restore(pin, preview, false);
  expect(sync.view()).toMatchObject({enabled:false,queued:false,status:"off"});
  expect(b.vault.view().auto).toBe(false);
  await expect(b.vault.restore(pin, preview, false)).rejects.toThrow();
  expect([...blobs.keys()].some((n) => n.includes("-safety-"))).toBe(true);
  expect([...b.app.attachment("input.one")]).toEqual([1, 2, 3]);
  expect(b.app.summary().activity.book.events.map((e) => e.id)).toEqual(["input.one"]);
});
it("restores only matching missing receipts without reverting newer transactions", async () => {
  const { device } = setup(),
    { app, post, vault } = await device();
  post("one");
  const before = app.backup(pin);
  app.attach(pin, "input.one", Uint8Array.of(5, 6));
  await vault.connect(pin, vault.key(pin));
  await vault.save(pin);
  app.restore(pin, app.previewRestore(before.bytes, before.key).token);
  post("later");
  const plan = await vault.preview((await vault.list())[0]);
  expect(plan.missing).toBe(1);
  await vault.restore(pin, plan, true);
  expect([...app.attachment("input.one")]).toEqual([5, 6]);
  expect(app.summary().cash).toBe(2000);
});
it("restores a standalone attachment archive and never replaces a different file", async () => {
  const { device } = setup(),
    { app, post, vault } = await device();
  post("one");
  const baseline = app.backup(pin);
  await vault.connect(pin, vault.key(pin));
  vault.setAuto(true);
  await vault.auto();
  app.attach(pin, "input.one", Uint8Array.of(3, 2, 1));
  await vault.auto();
  const files = (await vault.list()).find((r) => r.kind === "files")!;
  app.restore(pin, app.previewRestore(baseline.bytes, baseline.key).token);
  const plan = await vault.preview(files);
  expect(plan.missing).toBe(1);
  await expect(vault.restore(pin, plan, false)).rejects.toThrow();
  await vault.restore(pin, plan, true);
  expect([...app.attachment("input.one")]).toEqual([3, 2, 1]);
  app.restore(pin, app.previewRestore(baseline.bytes, baseline.key).token);
  app.attach(pin, "input.one", Uint8Array.of(8, 8));
  expect((await vault.preview(files)).missing).toBe(0);
  expect([...app.attachment("input.one")]).toEqual([8, 8]);
});
it("aborts when the profile locks during safety upload", async () => {
  const { device, store } = setup(),
    { app, post, vault } = await device();
  post("one");
  await vault.connect(pin, vault.key(pin));
  await vault.save(pin);
  post("two");
  const plan = await vault.preview((await vault.list())[0]);
  store.mockImplementationOnce(async () => {
    app.lock();
  });
  await expect(vault.restore(pin, plan, false)).rejects.toThrow();
  expect(app.unlock(pin)).toBe(true);
  expect(app.summary().cash).toBe(2000);
});
it("blocks corrupted downloads, changed targets and failed safety copies", async () => {
  const { device, fail, blobs } = setup(),
    { app, post, vault } = await device();
  post("first");
  await vault.connect(pin, vault.key(pin));
  await vault.save(pin);
  const row = (await vault.list())[0];
  const bytes = blobs.get(row.name)!;
  bytes[0] ^= 1;
  await expect(vault.preview(row)).rejects.toThrow();
  bytes[0] ^= 1;
  post("second");
  const plan = await vault.preview(row);
  post("third");
  await expect(vault.restore(pin, plan, false)).rejects.toThrow();
  const latest = await vault.preview(row);
  fail();
  await expect(vault.restore(pin, latest, false)).rejects.toThrow();
  expect(app.summary().cash).toBe(3000);
});
