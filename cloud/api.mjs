import { validateSyncBook, stable } from "../shared/finance/sync.ts";

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const json = (status, data) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const limit = 1500000;

export function handler({ url, anon, service }, send = fetch) {
  return async (req) => {
    if (req.method !== "POST" || !new URL(req.url).pathname.endsWith("/v1/sync"))
      return json(404, { status: "invalid" });
    const auth = req.headers.get("authorization");
    if (!auth?.startsWith("Bearer ")) return json(401, { status: "unauthorized" });
    if (!service || !anon || url !== "https://rpzsvxbyorbplyqlaudx.supabase.co")
      return json(503, { status: "unavailable" });
    try {
      const user = await send(url + "/auth/v1/user", {
        headers: { apikey: anon, Authorization: auth },
        redirect: "error",
      });
      if (!user.ok) return json(user.status >= 500 ? 503 : 401, { status: "unauthorized" });
      const { id, app_metadata, is_anonymous, email_confirmed_at } = await user.json();
      if (
        !uuid.test(id) ||
        is_anonymous ||
        !email_confirmed_at ||
        app_metadata?.provider !== "google"
      )
        return json(403, { status: "unauthorized" });
      if (Number(req.headers.get("content-length")) > limit)
        return json(413, { status: "invalid" });
      let packet;
      try {
        const reader = req.body.getReader();
        const decoder = new TextDecoder("utf-8", { fatal: true });
        let size = 0,
          text = "";
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > limit) {
            await reader.cancel();
            return json(413, { status: "invalid" });
          }
          text += decoder.decode(value, { stream: true });
        }
        packet = JSON.parse(text + decoder.decode());
        const { action, device, base, op, book } = packet;
        if (
          typeof device !== "string" ||
          !uuid.test(device) ||
          !Number.isSafeInteger(base) ||
          base < 0 ||
          !["pull", "push"].includes(action) ||
          Object.keys(packet).length !== (action === "pull" ? 3 : 5)
        )
          throw Error();
        if (action === "push") {
          if (typeof op !== "string" || !uuid.test(op)) throw Error();
          stable(book);
          validateSyncBook(book);
        }
      } catch {
        return json(400, { status: "invalid" });
      }
      const result = await send(url + "/rest/v1/rpc/noto_sync_v1", {
        method: "POST",
        redirect: "error",
        headers: {
          apikey: service,
          Authorization: "Bearer " + service,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ actor: id, packet }),
      });
      if (!result.ok) return json(result.status === 400 ? 400 : 503, { status: "invalid" });
      const reply = await result.json();
      return json(reply.status === "ok" ? 200 : reply.status === "conflict" ? 409 : 403, reply);
    } catch {
      return json(503, { status: "unavailable" });
    }
  };
}
