import { CloudAccount, GoogleSetup, type Identity } from "../src/data/cloudAccount";
import { googleProvider } from "../src/data/google";

const identity = {
  id: "user-a",
  email: "a@example.invalid",
  refresh: "synthetic",
  expires: 1000000,
};
it("revokes unconfirmed Google setup after two minutes and prevents reuse", async () => {
  jest.useFakeTimers();
  try {
    const { provider } = setup();
    const pending = new GoogleSetup();
    await pending.start(provider);
    expect(pending.valid()).toBe(true);
    jest.advanceTimersByTime(120000);
    expect(provider.revoke).toHaveBeenCalledWith(identity.refresh);
    expect(pending.take(provider)).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});

function setup() {
  let saved = "";
  let rejectWrites = false;
  let unlocked = true;
  let now = 100;
  const provider = {
    exchange: jest.fn(async () => ({ status: "ok" as const, revision: 0 })),
    login: jest.fn(async (): Promise<Identity | null> => identity),
    renew: jest.fn(async (): Promise<Identity | null> => ({ ...identity, refresh: "rotated" })),
    revoke: jest.fn(async () => {}),
  };
  const make = () =>
    new CloudAccount(
      {
        getItem: () => saved || null,
        setItem: (_, v) => {
          if (rejectWrites) throw Error("Device storage unavailable");
          saved = v;
        },
      },
      "owner",
      () => unlocked,
      provider,
      () => now,
    );
  return {
    provider,
    account: make(),
    make,
    value: () => saved,
    blockWrites: (v: boolean) => {
      rejectWrites = v;
    },
    lock: (v: boolean) => {
      unlocked = !v;
    },
    expire: () => {
      now = 1100000;
    },
  };
}

it("persists only the allowed session fields and discards a bearer on lock", async () => {
  const { account, provider, value, lock } = setup();
  const extra = {
    ...identity,
    access: "volatile",
    access_token: "unexpected",
    id_token: "unexpected",
  };
  provider.login.mockResolvedValueOnce(extra);
  await account.login();
  account.confirm();
  expect(value()).not.toContain("unexpected");
  lock(true);
  account.suspend();
  lock(false);
  provider.renew.mockResolvedValueOnce({ ...identity, access: "fresh" });
  await account.exchange(
    identity.id,
    { action: "pull", device: "test", base: 0 },
    new AbortController().signal,
  );
  expect(provider.exchange.mock.calls[0]).toEqual(["fresh", expect.anything(), expect.anything()]);
});
it("stops cloud work when secure storage cannot complete sign-out, then allows retry", async () => {
  const { account, provider, blockWrites, value } = setup();
  await account.login();
  account.confirm();
  blockWrites(true);
  expect(account.signOut()).toBe(false);
  expect(account.subject()).toBeUndefined();
  await account.resume(true);
  expect(provider.renew).not.toHaveBeenCalled();
  expect(account.view()?.status).toBe("failed");
  blockWrites(false);
  expect(account.signOut()).toBe(true);
  expect(value()).not.toContain(identity.refresh);
  expect(account.subject()).toBeUndefined();
});
it("keeps bearer credentials out of storage and blocks exchanges after logout", async () => {
  const { account, provider, value } = setup();
  provider.login.mockResolvedValueOnce({ ...identity, access: "memory-only" });
  await account.login();
  account.confirm();
  expect(value()).not.toContain("memory-only");
  const packet = { action: "pull" as const, base: 0, device: "test" };
  const { signal } = new AbortController();
  await account.exchange(identity.id, packet, signal);
  expect(provider.exchange).toHaveBeenCalledWith("memory-only", packet, signal);
  account.signOut();
  await expect(account.exchange(identity.id, packet, signal)).rejects.toThrow();
  expect(provider.exchange).toHaveBeenCalledTimes(1);
});

it("waits for unlocked confirmation, restores a session and refuses another subject after logout", async () => {
  const { account, lock, provider, value, make } = setup();
  const pending = account.login();
  await account.login();
  lock(true);
  await pending;
  account.confirm();
  expect(account.view()).toBeNull();
  expect(value()).toBe("");
  expect(provider.login).toHaveBeenCalledTimes(1);
  lock(false);
  account.confirm();
  const next = make();
  expect(next.view()?.email).toBe(identity.email);
  next.signOut();
  expect(value()).not.toContain(identity.refresh);
  expect(value()).not.toContain(identity.email);
  provider.login.mockResolvedValueOnce({ ...identity, id: "user-b" });
  await next.login();
  expect(next.view()?.status).toBe("mismatch");
  expect(next.view()?.pending).toBeUndefined();
});

it("discards late responses, user cancellation and unconfirmed sessions", async () => {
  const { account, provider, value } = setup();
  const pending = account.login();
  account.signOut();
  await pending;
  expect(provider.revoke).toHaveBeenCalledWith(identity.refresh);
  provider.login.mockResolvedValueOnce(null);
  await account.login();
  expect(account.view()?.pending).toBeUndefined();
  await account.login();
  account.cancel();
  account.confirm();
  expect(value()).toBe("");
});

it("expires pending approval even if the OS paused the timer", async () => {
  const { account, expire, value } = setup();
  await account.login();
  expire();
  account.confirm();
  expect(value()).toBe("");
  expect(account.view()?.pending).toBeUndefined();
});

it("retains credentials during offline failure and rotates or expires on reconnect", async () => {
  const { account, expire, provider, value } = setup();
  await account.login();
  account.confirm();
  expire();
  provider.renew.mockRejectedValueOnce(Error("offline"));
  await account.resume();
  expect(account.view()?.status).toBe("offline");
  expect(value()).toContain(identity.refresh);
  await account.resume();
  expect(value()).toContain("rotated");
  provider.renew.mockResolvedValueOnce(null);
  await account.resume();
  expect(account.view()).toMatchObject({ linked: true, status: "expired" });
  expect(value()).not.toContain("rotated");
});

it("exchanges only Google credentials using the Supabase SDK and an in-memory synthetic transport", async () => {
  const bridge = {
    googleToken: jest.fn(async () => "synthetic-google"),
    clearGoogle: jest.fn(async () => true),
  };
  const config = {
    url: "https://rpzsvxbyorbplyqlaudx.supabase.co",
    publishableKey: "sb_publishable_fixture",
    webClientId: "test",
  };
  const transport = jest.spyOn(globalThis, "fetch").mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          user: { id: identity.id, email: identity.email },
          access_token: "synthetic-access",
          refresh_token: identity.refresh,
          expires_in: 3600,
          token_type: "bearer",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
  );
  try {
    const provider = googleProvider(config, bridge, () => new Uint8Array(32));
    const result = await provider.login();
    expect(result?.id).toBe(identity.id);
    const [url, request] = transport.mock.calls[0];
    expect(String(url)).toBe(config.url + "/auth/v1/token?grant_type=id_token");
    const body = JSON.parse(String(request?.body));
    expect(body).toMatchObject({
      provider: "google",
      id_token: "synthetic-google",
      nonce: "0".repeat(64),
    });
    expect(bridge.googleToken).toHaveBeenCalledWith(
      "test",
      expect.stringMatching(/^[0-9a-f]{64}$/),
    );
    expect(bridge.googleToken.mock.calls[0]).not.toContain(body.nonce);
    expect(result).not.toHaveProperty("access_token");
    expect((await provider.renew(identity.refresh))?.email).toBe(identity.email);
  } finally {
    transport.mockRestore();
  }
});
