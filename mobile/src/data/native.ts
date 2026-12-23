import * as SecureStore from "expo-secure-store";
import { getRandomValues, randomUUID } from "expo-crypto";
import { openDatabaseAsync, openDatabaseSync } from "expo-sqlite";
import { requireOptionalNativeModule } from "expo";
import type { Tools } from "./receipts";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { bytesToHex } from "@noble/hashes/utils.js";
import { openCipher } from "./cipher";
import { protectScreen } from "../ui/capture";
import { onlineAdapters } from "./online";
import { LocalAccess } from "./access";
import type { GoogleBridge } from "./google";

let pending: Promise<LocalAccess> | undefined;
async function connect() {
  if (!__DEV__ || !(await SecureStore.isAvailableAsync())) throw new Error("Unavailable");
  await protectScreen();
  const random = () => getRandomValues(new Uint8Array(32));
  const go = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  const prefix = go ? "" : "vault.";
  const store = {
    getItem: (k: string) => SecureStore.getItem(prefix + k),
    setItem: (k: string, v: string) =>
      SecureStore.setItem(prefix + k, v, {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      }),
  };
  function database() {
    const slot = "noto.key.v1";
    let secret = store.getItem(slot);
    if (!secret) {
      secret = bytesToHex(random());
      store.setItem(slot, secret);
    }
    return openCipher(
      () => openDatabaseSync("noto-encrypted-v1.db", { useNewConnection: true }),
      secret,
      random,
    );
  }
  const vault = go ? null : database();
  const db = vault?.db ?? (await openDatabaseAsync("noto-demo.db"));
  const device = new LocalAccess(db, store, random, randomUUID);
  if (Constants.expoConfig?.extra?.offlinePricesOnly !== true)
    device.onlineSources = onlineAdapters();
  const bridge = go
    ? null
    : requireOptionalNativeModule<
        Pick<Tools, "takeQuick" | "scan"> &
          GoogleBridge & {
            addListener(name: "quickEntry", cb: () => void): { remove(): void };
          }
      >("NotoTools");
  const staging = Constants.expoConfig?.extra?.stagingAuth;
  if (
    vault &&
    staging &&
    Constants.expoConfig?.android?.package === "com.scoppergabbann.noto.internal" &&
    bridge &&
    typeof bridge.googleToken === "function" &&
    typeof bridge.clearGoogle === "function"
  ) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- only load auth in staging
    const { googleProvider }: typeof import("./google") = require("./google");
    device.provider = googleProvider(staging, bridge, random);
  }
  if (bridge && typeof bridge.scan === "function")
    device.tools = {
      takeQuick: () => bridge.takeQuick(),
      listen(wake) {
        const subscription = bridge.addListener("quickEntry", wake);
        return () => subscription.remove();
      },
      scan: (source) => bridge.scan(source),
    };
  device.cipherVersion = vault?.version;
  device.sandbox = () => openDatabaseSync(":memory:", { useNewConnection: true });
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- bookkeeping also works on runtimes without local alerts
    const { createAlerts }: typeof import("./localAlerts") = require("./localAlerts");
    device.alerts = createAlerts();
  } catch {
    /* The reminders screen reports native support as unavailable. */
  }
  return device;
}
export function localDevice() {
  pending ??= connect().catch((error) => {
    pending = undefined;
    throw error;
  });
  return pending;
}
