import test from "node:test";
import assert from "node:assert/strict";
import { handler, prune } from "../vault.mjs";

test("retains seven different Jakarta days, four older weeks and independent safety/manual/receipt slots", () => {
  const rows = Array.from({ length: 65 }, (_, i) => ({
    name: "daily" + i,
    kind: "daily",
    at: Date.UTC(2027, 4, 31 - i),
  }));
  for (const kind of ["safety", "manual", "files"])
    for (let i = 0; i < 10; i++) rows.push({ kind, name: kind + i, at: Date.UTC(2027, 4, 31 - i) });
  const remove = prune(rows.reverse());
  const kept = rows.filter((r) => !remove.includes(r.name));
  assert.equal(kept.filter((x) => x.kind === "daily").length, 11);
  for (let i = 0; i < 7; i++) assert(!remove.includes("daily" + i));
  assert.equal(kept.filter((x) => x.kind === "manual").length, 7);
  assert.equal(kept.filter((x) => x.kind === "safety").length, 2);
  assert.equal(kept.filter((x) => x.kind === "files").length, 2);
});
test("vault uses verified UID only, immutable uploads, private bucket, bounded binary reads", async () => {
  const url = "https://rpzsvxbyorbplyqlaudx.supabase.co",
    uid = crypto.randomUUID(),
    key = "a".repeat(64);
  const body = crypto.getRandomValues(new Uint8Array(64));
  const digest = Buffer.from(await crypto.subtle.digest("SHA-256", body)).toString("hex");
  const name = key + "-daily-" + digest + ".bin";
  let google = false,
    publicBucket = false;
  const calls = [];
  const api = handler({ url, anon: "public", service: "private" }, async (path, opts) => {
    if (path.endsWith("/auth/v1/user"))
      return Response.json({
        id: uid,
        email_confirmed_at: "ok",
        app_metadata: { provider: google ? "google" : "email" },
      });
    calls.push({ path, opts });
    if (path.includes("/bucket/")) return Response.json({ public: publicBucket });
    if (path.includes("/object/list/"))
      return Response.json(
        calls.some((c) => c.path.endsWith("/" + uid + "/" + name))
          ? [{ name, created_at: "2027-01-01T01:00:00Z", metadata: { size: 64 } }]
          : [],
      );
    if (path.includes("/authenticated/")) return new Response(body);
    return Response.json({});
  });
  const req = (action, file = "", bytes) =>
    api(
      new Request("https://edge.invalid/noto-vault/v1/" + action + (file ? "/" + file : ""), {
        method: "POST",
        headers: { Authorization: "Bearer fake" },
        body: bytes,
      }),
    );
  assert.equal((await req("list")).status, 403);
  google = true;
  assert.equal((await req("read", "other%2F" + name)).status, 400);
  assert.equal((await req("write", name, new Uint8Array(64))).status, 400);
  assert.equal((await req("write", name, body)).status, 200);
  const uploaded = calls.at(-1);
  assert(uploaded.path.endsWith("/" + uid + "/" + name));
  assert.equal(uploaded.opts.headers["x-upsert"], "false");
  const list = await (await req("list")).json();
  assert.equal(list[0].size, 64);
  assert.equal(JSON.parse(calls.at(-1).opts.body).prefix, uid + "/");
  assert.deepEqual(new Uint8Array(await (await req("read", name)).arrayBuffer()), body);
  publicBucket = true;
  assert.equal((await req("list")).status, 503);
});

test("a new private bucket never exposes another Google user's archive or deletes a different kind", async () => {
  const url = "https://rpzsvxbyorbplyqlaudx.supabase.co";
  let uid = crypto.randomUUID(),
    created = false;
  const owner = uid,
    deleted = [];
  const row = (kind, i) => ({
    name: "a".repeat(64) + "-" + kind + "-" + String(i).padStart(64, "0") + ".bin",
    metadata: { size: 128 },
    created_at: new Date(Date.UTC(2027, 1, i + 1)).toISOString(),
  });
  const rows = [row("manual", 2), row("safety", 2), row("safety", 1), row("safety", 0)];
  const api = handler({ url, anon: "anon", service: "backend" }, async (path, init) => {
    if (path.endsWith("/auth/v1/user"))
      return Response.json({
        id: uid,
        email_confirmed_at: "yes",
        app_metadata: { provider: "google" },
      });
    if (path.endsWith("/bucket")) {
      const data = JSON.parse(init.body);
      assert.equal(data.public, false);
      assert.equal(data.file_size_limit, 6000028);
      assert.deepEqual(data.allowed_mime_types, ["application/octet-stream"]);
      created = true;
      return Response.json({});
    }
    if (path.includes("/bucket/"))
      return created ? Response.json({ public: false }) : Response.json({}, { status: 404 });
    if (path.includes("/object/list/"))
      return Response.json(JSON.parse(init.body).prefix === owner + "/" ? rows : []);
    if (init.method === "DELETE") {
      deleted.push(...JSON.parse(init.body).prefixes);
      return Response.json({});
    }
    return Response.json({}, { status: 404 });
  });
  const request = (path) =>
    api(
      new Request("https://edge.invalid/noto-vault/v1/" + path, {
        method: "POST",
        headers: { authorization: "Bearer fixture" },
      }),
    );
  assert.equal((await (await request("list")).json()).length, 4);
  assert.equal((await request("trim/" + rows[2].name)).status, 409);
  assert.equal((await request("trim/" + rows[1].name)).status, 200);
  assert.deepEqual(deleted, [owner + "/" + rows[3].name]);
  uid = crypto.randomUUID();
  assert.deepEqual(await (await request("list")).json(), []);
  assert.equal((await request("trim/" + rows[1].name)).status, 409);
  assert.equal((await request("read/" + rows[1].name)).status, 404);
});
