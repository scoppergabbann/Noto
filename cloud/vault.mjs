const bucket = "noto-vault-v1";
const limit = 6000028;
const valid = /^([a-f0-9]{64})-(daily|manual|safety|files)-([a-f0-9]{64})\.bin$/;
const headers = { "Cache-Control": "private, no-store" };
const reply = (status, data = {}) => Response.json(data, { status, headers });
const newest = (a, b) => b.at - a.at || a.name.localeCompare(b.name);
export function prune(items) {
  const days = new Set(),
    weeks = new Set(),
    keep = { safety: 2, manual: 7, files: 2 };
  return [...items]
    .sort(newest)
    .filter((r) => {
      if (r.kind !== "daily") return keep[r.kind]-- <= 0;
      const day = Math.floor((r.at + 7 * 3600000) / 86400000);
      if (days.has(day)) return true;
      days.add(day);
      if (days.size <= 7) return false;
      const week = Math.floor((day + 3) / 7);
      if (weeks.has(week) || weeks.size >= 4) return true;
      weeks.add(week);
      return false;
    })
    .map((r) => r.name);
}
async function bytes(res) {
  if (!res.body || Number(res.headers.get("content-length")) > limit) return;
  const reader = res.body.getReader(),
    parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > limit) {
      await reader.cancel();
      return;
    }
    parts.push(value);
  }
  if (n <= 28) return;
  const data = new Uint8Array(n);
  let offset = 0;
  for (const part of parts) {
    data.set(part, offset);
    offset += part.length;
  }
  return data;
}
async function digest(data) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export function handler({ url, service, anon }, send = fetch) {
  return async (req) => {
    const path = new URL(req.url).pathname.match(/\/v1\/(list|write|read|trim)(?:\/([^/]+))?$/);
    if (!path || req.method !== "POST") return reply(404);
    const [, action, name] = path,
      file = valid.exec(name || "");
    if (action === "list" ? !!name : !file) return reply(400);
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return reply(401);
    if (!service || !anon || url !== "https://rpzsvxbyorbplyqlaudx.supabase.co") return reply(503);
    try {
      const session = await send(url + "/auth/v1/user", {
        headers: { Authorization: auth, apikey: anon },
        redirect: "error",
      });
      if (!session.ok) return reply(session.status >= 500 ? 503 : 401);
      const { id, email_confirmed_at, app_metadata, is_anonymous } = await session.json();
      if (
        typeof id !== "string" ||
        !/^[a-f0-9-]{36}$/i.test(id) ||
        !email_confirmed_at ||
        is_anonymous ||
        app_metadata?.provider !== "google"
      )
        return reply(403);
      const storage = (method, route, body, binary = false) =>
        send(url + "/storage/v1/" + route, {
          method,
          redirect: "error",
          headers: {
            apikey: service,
            Authorization: "Bearer " + service,
            "Content-Type": binary ? "application/octet-stream" : "application/json",
            ...(binary ? { "x-upsert": "false" } : {}),
          },
          body: binary ? body : JSON.stringify(body),
        });
      const getBucket = () => storage("GET", "bucket/" + bucket);
      let info = await getBucket();
      if ([400, 404].includes(info.status)) {
        await storage("POST", "bucket", {
          name: bucket,
          id: bucket,
          public: false,
          file_size_limit: limit,
          allowed_mime_types: ["application/octet-stream"],
        });
        info = await getBucket();
      }
      if (!info.ok || (await info.json()).public !== false) return reply(503);
      const object = bucket + "/" + id + "/" + name;
      if (action === "read") {
        const result = await storage("GET", "object/authenticated/" + object);
        if (!result.ok) return reply(404);
        const data = await bytes(result);
        if (!data || (await digest(data)) !== file[3]) return reply(503);
        return new Response(data, {
          headers: { ...headers, "Content-Type": "application/octet-stream" },
        });
      }
      const list = async () => {
        const result = await storage("POST", "object/list/" + bucket, {
          prefix: id + "/",
          limit: 101,
          offset: 0,
          sortBy: { column: "created_at", order: "desc" },
        });
        if (!result.ok) throw Error();
        const objects = await result.json();
        if (!Array.isArray(objects) || objects.length > 100) throw Error();
        return objects
          .map((row) => {
            const match = valid.exec(row.name),
              at = Date.parse(row.created_at),
              size = Number(row.metadata?.size);
            if (
              !match ||
              !Number.isFinite(at) ||
              !Number.isInteger(size) ||
              size < 29 ||
              size > limit
            )
              throw Error();
            return { name: row.name, kind: match[2], at, size };
          })
          .sort(newest);
      };
      const items = await list();
      if (action === "list") return reply(200, items);
      const exists = items.some((r) => r.name === name);
      if (action === "write") {
        const data = await bytes(req);
        if (!data || (await digest(data)) !== file[3]) return reply(400);
        if (exists) return reply(200);
        if (items.length >= 90 || items.some((r) => !r.name.startsWith(file[1] + "-")))
          return reply(409);
        const result = await storage("POST", "object/" + object, data, true);
        return reply(result.ok ? 200 : 503);
      }
      // Only after the client has downloaded and authenticated the newly saved copy.
      if (!exists) return reply(409);
      const group = items.filter((r) => r.name.startsWith(file[1] + "-") && r.kind === file[2]);
      if (group[0]?.name !== name) return reply(409);
      const expired = prune(group);
      if (expired.length) {
        const removed = await storage("DELETE", "object/" + bucket, {
          prefixes: expired.map((n) => id + "/" + n),
        });
        if (!removed.ok) return reply(503);
      }
      return reply(200);
    } catch {
      return reply(503);
    }
  };
}
