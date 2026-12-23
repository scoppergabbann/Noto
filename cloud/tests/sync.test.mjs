import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("two devices: atomic revision, retry, conflict and private read", async () => {
  const db = new PGlite();
  const a = "00000000-0000-4000-8000-000000000010",
    b = "00000000-0000-4000-8000-000000000020";
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      insert into auth.users values ('${a}'),('${b}');
      create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;`);
    const dir = new URL("../supabase/migrations/", import.meta.url);
    for (const f of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort())
      await db.exec(await readFile(new URL(f, dir), "utf8"));
    const exchange = (uid, body, role = "service_role") =>
      db.transaction(async (tx) => {
        await tx.exec("set local role " + role);
        return (
          await tx.query("select public.noto_sync_v1($1::uuid,$2::jsonb) as result", [
            uid,
            JSON.stringify(body),
          ])
        ).rows[0].result;
      });
    const read = { action: "pull", base: 0, device: "tablet" };
    for (const role of ["anon", "authenticated"])
      await assert.rejects(exchange(a, read, role), (e) => e.code === "42501");
    const packet = {
      action: "push",
      device: "phone",
      base: 0,
      op: "first",
      book: { accounts: [], history: [{ n: 1 }], budgets: [] },
    };
    assert.equal((await exchange(a, packet)).revision, 1);
    assert.equal((await exchange(a, packet)).revision, 1);
    assert.equal(
      (await exchange(a, { ...packet, book: { ...packet.book, history: [] } })).status,
      "conflict",
    );
    assert.equal((await exchange(b, read)).revision, 0);
    assert.deepEqual((await exchange(a, read)).book, packet.book);
    assert.equal(
      (await exchange(a, { ...packet, op: "second", device: "tablet" })).status,
      "conflict",
    );
    assert.equal(
      (
        await exchange(a, {
          ...packet,
          op: "rewrite",
          base: 1,
          book: { ...packet.book, history: [] },
        })
      ).status,
      "conflict",
    );
    const next = {
      ...packet,
      op: "second",
      device: "tablet",
      base: 1,
      book: { ...packet.book, history: [{ n: 1 }, { n: 2 }] },
    };
    assert.equal((await exchange(a, next)).revision, 2);
    assert.equal((await exchange(a, packet)).revision, 1);
    assert.deepEqual((await exchange(a, read)).book, next.book);
    assert.equal((await exchange(a, { ...read, base: 2 })).book, undefined);
    await db.exec("update noto.devices set revoked_at=now() where id='phone'");
    assert.equal((await exchange(a, { ...packet, base: 2, op: "revoked" })).status, "revoked");
    assert.equal((await exchange(a, read)).revision, 2);
  } finally {
    await db.close();
  }
});
