import { AuthClient, type Session } from "@supabase/auth-js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";
import type { Identity, Provider } from "./cloudAccount";

export type GoogleBridge = {
  googleToken(client: string, challenge: string): Promise<string | null>;
  clearGoogle(): Promise<boolean>;
};
type Config = { url: string; publishableKey: string; webClientId: string };

function identity(session: Session | null): Identity {
  if (!session?.user.id || !session.user.email || !session.refresh_token || !session.expires_at)
    throw Error("Incomplete session");
  return {
    id: session.user.id,
    email: session.user.email,
    refresh: session.refresh_token,
    access: session.access_token,
    expires: session.expires_at * 1000,
  };
}

export function googleProvider(
  config: Config,
  bridge: GoogleBridge,
  random: () => Uint8Array,
): Provider {
  const endpoint = new URL(config.url);
  if (
    endpoint.hostname !== "rpzsvxbyorbplyqlaudx.supabase.co" ||
    endpoint.protocol !== "https:" ||
    endpoint.port ||
    endpoint.origin !== config.url ||
    !config.publishableKey.startsWith("sb_publishable_")
  )
    throw Error("Invalid staging config");

  async function withAuthClient<T>(run: (auth: InstanceType<typeof AuthClient>) => Promise<T>) {
    const auth = new AuthClient({
      url: config.url + "/auth/v1",
      headers: { apikey: config.publishableKey },
      persistSession: false,
      detectSessionInUrl: false,
      autoRefreshToken: false,
      skipAutoInitialize: true,
      fetch: async (url, init) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
          return await fetch(url, { ...init, signal: controller.signal, credentials: "omit" });
        } finally {
          clearTimeout(timer);
        }
      },
    });
    try {
      return await run(auth);
    } finally {
      await auth.dispose();
    }
  }
  return {
    async vault(token, request, signal) {
      if (signal.aborted) throw Error("Stopped");
      const c = new AbortController(),
        abort = () => c.abort();
      signal.addEventListener("abort", abort, { once: true });
      const timer = setTimeout(abort, 60000);
      try {
        const path =
          request.action + ("name" in request ? "/" + encodeURIComponent(request.name) : "");
        const result = await fetch(config.url + "/functions/v1/noto-vault/v1/" + path, {
          method: "POST",
          credentials: "omit",
          signal: c.signal,
          headers: {
            "Content-Type": "application/octet-stream",
            apikey: config.publishableKey,
            Authorization: "Bearer " + token,
          },
          body: request.action === "write" ? request.data.slice().buffer : undefined,
        });
        if (!result.ok) throw Error(result.status === 401 ? "Unauthorized" : "Storage unavailable");
        if (request.action === "list") return result.json();
        if (request.action === "read") return new Uint8Array(await result.arrayBuffer());
      } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
      }
    },
    async exchange(token, packet, signal) {
      const controller = new AbortController();
      const abort = () => controller.abort();
      if (signal.aborted) throw Error("Stopped");
      signal.addEventListener("abort", abort, { once: true });
      const timer = setTimeout(abort, 20000);
      try {
        const result = await fetch(config.url + "/functions/v1/noto-api/v1/sync", {
          method: "POST",
          credentials: "omit",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            apikey: config.publishableKey,
            Authorization: "Bearer " + token,
          },
          body: JSON.stringify(packet),
        });
        if (result.status === 401) return { status: "unauthorized" };
        if (result.status === 400 || result.status === 413) return { status: "invalid" };
        if (!result.ok && ![403, 409].includes(result.status)) throw Error("Sync unavailable");
        const data = await result.json();
        if (
          !["ok", "conflict", "revoked", "unauthorized"].includes(data?.status) ||
          (!result.ok && data.status === "ok")
        )
          throw Error("Bad response");
        return data;
      } finally {
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
      }
    },
    async login() {
      const nonce = bytesToHex(random());
      const token = await bridge.googleToken(
        config.webClientId,
        bytesToHex(sha256(utf8ToBytes(nonce))),
      );
      if (token === "") return null;
      if (!token) throw Error("Google unavailable");
      return withAuthClient(async (auth) => {
        const { data, error } = await auth.signInWithIdToken({ provider: "google", token, nonce });
        if (error) throw Error("Sign-in failed");
        return identity(data.session);
      });
    },
    renew(refresh) {
      return withAuthClient(async (auth) => {
        const { data, error } = await auth.refreshSession({ refresh_token: refresh });
        if (error) {
          if (
            error.code === "refresh_token_not_found" ||
            error.code === "refresh_token_already_used" ||
            error.code === "session_not_found" ||
            error.code === "session_expired"
          )
            return null;
          throw Error("Refresh unavailable");
        }
        return identity(data.session);
      });
    },
    async revoke(refresh) {
      await Promise.allSettled([
        bridge.clearGoogle(),
        withAuthClient(async (auth) => {
          const { data } = await auth.refreshSession({ refresh_token: refresh });
          if (data.session) await auth.signOut({ scope: "local" });
        }),
      ]);
    },
  };
}
