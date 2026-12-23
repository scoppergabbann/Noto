import { useSyncExternalStore } from "react";
import { Text } from "react-native";
import type { CloudAccount } from "../data/cloudAccount";
import { Card } from "../ui/components";
import { useDemo } from "../ui/session";
import { ui } from "../ui/theme";
import { Action } from "./WalletParts";
import { SyncPanel } from "./SyncPanel";
import { useAccess } from "../ui/access";

export function GoogleAccount({ account }: { account: CloudAccount }) {
  const { t } = useDemo();
  const {sync}=useAccess();
  useSyncExternalStore(account.subscribe, account.snapshot);
  const state = account.view();
  if (!state) return <Text style={ui.body}>{t.googleError}</Text>;
  const { email, pending, status, linked } = state;
  const message = {
    busy: t.googleWait,
    expired: t.googleExpired,
    failed: t.googleError,
    mismatch: t.googleWrong,
    offline: t.googleOffline,
    idle: "",
  }[status];
  return (
    <Card compact>
      <Text style={ui.label}>
        {email
          ? t.googleConnected
          : pending
            ? t.googleConsent
            : linked
              ? t.googleRejoin
              : t.googleGuest}
      </Text>
      {(pending || email) && <Text style={ui.body}>{pending || email}</Text>}
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={ui.body}>
          {message}
        </Text>
      )}
      {pending ? (
        <>
          <Action title={t.googleLink} primary run={() => account.confirm()} />
          <Action title={t.cancelRestore} run={() => account.cancel()} />
        </>
      ) : email ? (
        <>
          {status === "offline" && (
            <Action title={t.googleRetry} run={() => void account.resume()} />
          )}
          {sync && <SyncPanel sync={sync}/>}
          <Action title={t.googleOut} run={() => {sync?.stop();account.signOut();}} />
        </>
      ) : status === "busy" ? (
        <Action title={t.cancelRestore} run={() => account.cancel()} />
      ) : (
        <Action title={t.googleLogin} primary run={() => void account.login()} />
      )}
    </Card>
  );
}
