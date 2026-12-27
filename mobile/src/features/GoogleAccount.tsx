import { SectionTabs } from "../ui/SectionTabs";
import { useRestoredState } from "../ui/resume";
import { useSyncExternalStore } from "react";
import { Text, View } from "react-native";
import type { CloudAccount } from "../data/cloudAccount";
import { Button, Card } from "../ui/components";
import { useDemo } from "../ui/session";
import { color, radius, space, ui } from "../ui/theme";
import { Icon } from "../ui/Art";
import { Action } from "./WalletParts";
import { SyncPanel } from "./SyncPanel";
import { ArchivePanel } from "./ArchivePanel";
import { useAccess } from "../ui/access";

export function GoogleAccount({
  account,
  archiveOpen,
  onArchive,
  onLink,
}: {
  account: CloudAccount;
  archiveOpen: boolean;
  onArchive: (open: boolean) => void;
  onLink: () => void;
}) {
  const { t } = useDemo();
  const { sync, archive } = useAccess();
  const [backups, setBackups] = useRestoredState("GoogleAccount.backups", false);
  const inArchive = !!archive && (!sync || backups);
  useSyncExternalStore(account.subscribe, account.snapshot);
  const state = account.view();
  if (!state) return <Text style={ui.body}>{t.googleError}</Text>;
  if (state.signOutPending)
    return (
      <Card compact>
        <Text style={ui.body} accessibilityLiveRegion="polite">
          {t.googleSignOutFailed}
        </Text>
        <Action title={t.googleOut} run={() => account.signOut()} />
      </Card>
    );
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
    <>
      <View
        style={[
          ui.row,
          {
            backgroundColor: color.coffee,
            borderRadius: radius.card,
            padding: space.page,
            gap: space.md,
          },
        ]}
      >
        <View
          style={[
            ui.center,
            { backgroundColor: color.sand, width: 42, height: 42, borderRadius: 21 },
          ]}
        >
          <Icon name="cloud" tint={color.coffee} />
        </View>
        <View style={ui.grow}>
          <Text style={[ui.label, { color: color.cream }]}>{t.googleConnected}</Text>
          <Text style={[ui.body, { color: color.sand }]}>{pending || email || t.localDevice}</Text>
        </View>
      </View>
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={ui.body}>
          {message}
        </Text>
      )}
      {pending ? (
        <Card>
          <Text style={ui.label}>{t.googleConsent}</Text>
          <Action
            title={t.googleLink}
            primary
            run={() => {
              onLink();
              account.confirm();
            }}
          />
          <Action title={t.cancelRestore} run={() => account.cancel()} />
        </Card>
      ) : email ? (
        <>
          {status === "offline" && (
            <Action title={t.googleRetry} run={() => void account.resume()} />
          )}
          {sync && archive && !archiveOpen && (
            <SectionTabs
              labels={[t.syncTitle, t.backupsTab]}
              second={inArchive}
              select={setBackups}
            />
          )}
          {sync && !inArchive && <SyncPanel sync={sync} />}
          {archive && inArchive && (
            <Card>
              <ArchivePanel vault={archive} onArchive={onArchive} />
            </Card>
          )}
          {!archiveOpen && (
            <Button
              onPress={() => {
                archive?.stop();
                sync?.stop();
                account.signOut();
              }}
            >
              <Text style={[ui.link, { textAlign: "center" }]}>{t.googleOut}</Text>
            </Button>
          )}
        </>
      ) : status === "busy" ? (
        <Action title={t.cancelRestore} run={() => account.cancel()} />
      ) : (
        <Card>
          <Text style={ui.body}>{linked ? t.googleRejoin : t.googlePlan}</Text>
          <Action title={t.googleLogin} primary run={() => void account.login()} />
        </Card>
      )}
    </>
  );
}
