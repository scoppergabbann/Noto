import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
const built = await build({ entryPoints: ["api.mjs"], bundle: true, format: "esm", write: false });
const { handler } = await import(
  "data:text/javascript;base64," + Buffer.from(built.outputFiles[0].contents).toString("base64")
);
const url = "https://rpzsvxbyorbplyqlaudx.supabase.co";
const device = crypto.randomUUID(),
  id = crypto.randomUUID();
const book = {
  accounts: [{ id: "cash", currency: "IDR", type: "cashAccount", name: "Cash", archived: false }],
  budgets: [],
  history: [
    {
      event: {
        id: "initial",
        account: "cash",
        kind: "opening",
        date: "2027-01-31",
        amount: 5000,
        currency: "IDR",
      },
      at: "2027-01-31T10:00:00Z",
      state: "posted",
      version: 1,
    },
  ],
};
const packet = { action: "push", op: crypto.randomUUID(), device, base: 0, book };
const req = (data) =>
  new Request("https://local.invalid/noto-api/v1/sync", {
    method: "POST",
    headers: { authorization: "Bearer fixture" },
    body: JSON.stringify(data),
  });

test("server derives ownership only from verified Google identity, fails closed before writing", async () => {
  let google = false;
  let calls = 0;
  const api = handler(
    { url, anon: "public-test", service: "backend-only" },
    async (endpoint, init) => {
      if (endpoint.endsWith("/user")) {
        assert.equal(init.headers.Authorization, "Bearer fixture");
        return Response.json({
          id,
          email_confirmed_at: "test",
          app_metadata: { provider: google ? "google" : "email" },
        });
      }
      calls++;
      assert.equal(init.headers.apikey, "backend-only");
      assert.equal(JSON.parse(init.body).actor, id);
      return Response.json({ status: "ok", revision: 1 });
    },
  );
  assert.equal((await api(req(packet))).status, 403);
  google = true;
  assert.equal((await api(req({ ...packet, actor: device }))).status, 400);
  assert.equal((await api(req({ ...packet, book: { ...book, attachments: [] } }))).status, 400);
  const invalid = structuredClone(packet);
  invalid.book.history[0].event.attachment = "private";
  assert.equal((await api(req(invalid))).status, 400);
  delete invalid.book.history[0].event.attachment;
  assert.equal((await api(req({ ...packet, device: [device] }))).status, 400);
  invalid.book.history[0].event.amount = 0.2;
  assert.equal((await api(req(invalid))).status, 400);
  assert.equal(calls, 0);
  assert.equal((await api(req(packet))).status, 200);
  assert.equal(calls, 1);
});
