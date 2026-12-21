import * as SecureStore from "expo-secure-store";
import { getRandomValues, randomUUID } from "expo-crypto";
import { openDatabaseAsync } from "expo-sqlite";
import { protectScreen } from "../ui/capture";
import { LocalAccess } from "./access";

let pending: Promise<LocalAccess> | undefined;
async function connect() {
  if (!__DEV__ || !(await SecureStore.isAvailableAsync())) throw new Error("Unavailable");
  await protectScreen();
  const db = await openDatabaseAsync("noto-demo.db");
  return new LocalAccess(db, SecureStore, () => getRandomValues(new Uint8Array(32)), randomUUID);
}
export function localDevice() {
  pending ??= connect().catch((error) => {
    pending = undefined;
    throw error;
  });
  return pending;
}
