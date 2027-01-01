import { Bullion } from "./Bullion";
import { GoogleAccount } from "./GoogleAccount";
import { Idx } from "./Idx";
import { portfolioEnabled } from "../data/portfolio";
import { useState, useSyncExternalStore } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import { formatMoney } from "../ui/copy";
import { Icon, type SymbolName } from "../ui/Art";
import { BalanceGuard, StatusRow, Button, Card, TransactionRow } from "../ui/components";
import { useRestoredState } from "../ui/resume";
import { useDemo } from "../ui/session";
import { Sheet } from "../ui/Sheet";
import { color, space, ui, iconTone, radius } from "../ui/theme";
import { Market } from "./Market";
import { Gold } from "./Gold";
import { Stocks } from "./Stocks";
import { EntrySheet, TypeGrid } from "./QuickAdd";
import { useAccess } from "../ui/access";
import { UnlockSheet, PinPad } from "./Pin";
import { Calculation } from "./BalanceDeck";
import { TransactionPanelView } from "./Receipt";
import { Action, Field } from "./WalletParts";
import { WalletSheet } from "./WalletSheet";
import { CreditSheet } from "./Credit";

function Options<T extends string>({
  title,
  choices,
  selected,
  onSelect,
}: {
  title: string;
  choices: readonly { value: T; label: string }[];
  selected: T;
  onSelect: (choice: T) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const stack = width / fontScale < 360;
  return (
    <View style={styles.options}>
      <Text style={ui.heading}>{title}</Text>
      <View style={[ui.row, stack && styles.stack]} accessibilityRole="radiogroup">
        {choices.map(({ value, label }) => (
          <Button
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: value === selected }}
            onPress={() => onSelect(value)}
            style={[styles.option, stack && styles.wide, selected === value && styles.selected]}
          >
            {selected === value && <Icon name="check" size={18} tint={color.paper} />}
            <Text style={[ui.label, styles.choice, selected === value && styles.selectedText]}>
              {label}
            </Text>
          </Button>
        ))}
      </View>
    </View>
  );
}

const noSubscription = () => () => {};
const noVersion = () => 0;
function ProfileLine({
  name,
  tone,
  label,
  hint,
  run,
}: {
  name: SymbolName;
  tone: keyof typeof iconTone;
  label: string;
  hint?: string;
  run: () => void;
}) {
  return (
    <Button style={[ui.row, styles.menuLine]} onPress={run}>
      <View style={[styles.tile, { backgroundColor: iconTone[tone].surface }]}>
        <Icon name={name} tint={iconTone[tone].ink} />
      </View>
      <View style={ui.grow}>
        <Text style={ui.label}>{label}</Text>
        {!!hint && <Text style={styles.hint}>{hint}</Text>}
      </View>
      <Icon name="next" size={16} tint={color.muted} />
    </Button>
  );
}
function EditIdentity({ done }: { done: () => void }) {
  const { t } = useDemo();
  const { totals, preferences } = useAccess();
  const [name, setName] = useState(totals?.settings.name ?? "");
  const [failed, fail] = useState(false);
  return (
    <Card>
      <Field
        label={t.displayName}
        maxLength={40}
        value={name}
        set={(v) => {
          setName(v);
          fail(false);
        }}
      />
      {failed && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t.writeError}
        </Text>
      )}
      <Action
        title={t.saveChanges}
        primary
        run={() => {
          try {
            preferences({ name: name.trim() });
            done();
          } catch {
            fail(true);
          }
        }}
      />
    </Card>
  );
}
function Profile() {
  const { balancesHidden, profile, totals, lock, exit, capture, preferences, google, sync } = useAccess();
  const { t, show, language, setLanguage, currency, setCurrency } = useDemo();
  useSyncExternalStore(google?.subscribe ?? noSubscription, google?.snapshot ?? noVersion);
  useSyncExternalStore(sync?.subscribe ?? noSubscription, sync?.snapshot ?? noVersion);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [section, go] = useRestoredState<
    "pinSecurity" | "formatLocal" | "syncTitle" | "editName" | null
  >("Profile.section", null);
  const [failed, setFailed] = useState(false);
  const state = google?.view();
  const status = sync?.view();
  const canView = !!totals && !capture.enabled && !capture.pending;
  const email = canView ? state?.email : undefined;
  const masked = email?.includes("@")
    ? email.slice(0, 1) + "•••••" + email.slice(email.lastIndexOf("@"))
    : "";
  const title = totals?.settings.name || t[profile];
  const hint = !google
    ? t.localDevice
    : !canView
      ? t.cloudCapture
      : !email
        ? t.googleLogin
        : status?.status === "synced"
          ? [
              t.syncReady,
              status.checked
                ? new Date(status.checked).toLocaleTimeString("id-ID", {
                    timeZone: "Asia/Jakarta",
                    hour: "2-digit",
                    minute: "2-digit",
                  }) + " WIB"
                : "",
            ]
              .filter(Boolean)
              .join(" · ")
          : status?.status === "offline"
            ? t.offline
            : status?.status === "working" || status?.status === "pending"
              ? t.syncWaiting
              : status?.status === "off" || !status
                ? t.syncDisabled
                : t.syncCheck;
  function chooseFormat(next: { language: "en" | "id" } | { currency: "IDR" | "USD" }) {
    try {
      if (totals) preferences(next);
      else if ("language" in next) setLanguage(next.language);
      else setCurrency(next.currency);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  const format = (
    <>
      <Card>
        <Options
          title={t.language}
          choices={[
            { label: "English", value: "en" },
            { label: "Bahasa Indonesia", value: "id" },
          ]}
          selected={language}
          onSelect={(language) => chooseFormat({ language })}
        />
      </Card>
      <Card>
        <Options
          title={t.currency}
          choices={[
            { label: "IDR", value: "IDR" },
            { label: "USD", value: "USD" },
          ]}
          selected={currency}
          onSelect={(currency) => chooseFormat({ currency })}
        />
        <Text style={styles.hint}>{t.currencyHint}</Text>
        <View style={styles.sample}>
          <Text style={styles.hint}>{t.formatSample}</Text>
          <Text style={ui.amount}>
            {formatMoney(currency === "IDR" ? 1250000 : 12500, currency, language)}
          </Text>
        </View>
        {failed && (
          <Text accessibilityRole="alert" style={styles.error}>
            {t.writeError}
          </Text>
        )}
      </Card>
    </>
  );
  const inSync = section === "syncTitle" || !!google?.choosing;
  const mask = !!totals?.settings.maskBalances;
  function changeMask(next: boolean) {
    try {
      preferences({ maskBalances: next });
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  const privacy = totals && !archiveOpen && (
    <Card>
      <Text style={styles.group}>{t.privacyOnly}</Text>
      {__DEV__ && (
        <>
          <View style={ui.row}>
            <Button
              accessible={false}
              style={[ui.row, ui.grow]}
              disabled={capture.pending}
              onPress={() => capture.setAllowed(!capture.enabled)}
            >
              <View style={[styles.tile, { backgroundColor: iconTone.blue.surface }]}>
                <Icon name="scan" tint={iconTone.blue.ink} />
              </View>
              <View style={ui.grow}>
                <Text style={ui.label}>{t.allowCapture}</Text>
                <Text style={styles.hint}>
                  {capture.pending ? "…" : capture.enabled ? t.captureOn : t.captureOff}
                </Text>
              </View>
            </Button>
            <Switch
              accessible
              testID="screen-capture"
              accessibilityRole="switch"
              accessibilityLabel={t.allowCapture}
              accessibilityHint={t.captureHint}
              accessibilityState={{
                checked: capture.enabled,
                busy: capture.pending,
                disabled: capture.pending,
              }}
              disabled={capture.pending}
              value={capture.enabled}
              onValueChange={capture.setAllowed}
              style={{ minHeight: 48, minWidth: 48 }}
              trackColor={{ true: color.positive, false: color.muted }}
            />
          </View>
          {capture.error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {t.captureError}
            </Text>
          )}
        </>
      )}
      <View style={ui.row}>
        <Button accessible={false} style={[ui.row, ui.grow]} onPress={() => changeMask(!mask)}>
          <View style={[styles.tile, { backgroundColor: color.sand }]}>
            <Icon name="hidden" tint={color.action} />
          </View>
          <View style={ui.grow}>
            <Text style={ui.label}>{t.maskLaunch}</Text>
            <Text style={styles.hint}>{t.maskHint}</Text>
          </View>
        </Button>
        <Switch
          accessible
          accessibilityRole="switch"
          accessibilityLabel={t.maskLaunch}
          accessibilityState={{ checked: mask }}
          value={mask}
          onValueChange={changeMask}
          style={{ minHeight: 48, minWidth: 48 }}
          trackColor={{ true: color.positive, false: color.muted }}
        />
      </View>
      {failed && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t.writeError}
        </Text>
      )}
    </Card>
  );
  const sub = totals ? (inSync ? "syncTitle" : section) : null;
  return (
    <Sheet
      inline
      full
      title={sub === "syncTitle" ? t.myData : sub ? t[sub] : t.profile}
      headerAction={
        !sub && profile === "demo" ? (
          <Text
            style={[styles.hint, { backgroundColor: color.sand, padding: 8, borderRadius: 12 }]}
          >
            Demo
          </Text>
        ) : undefined
      }
      onBack={sub && !archiveOpen && !google?.choosing ? () => go(null) : undefined}
    >
      {balancesHidden && (sub === "syncTitle" || sub === "formatLocal") ? <BalanceGuard /> : sub === "editName" ? (
        <EditIdentity done={() => go(null)} />
      ) : sub === "formatLocal" ? (
        format
      ) : sub === "pinSecurity" ? (
        <>
          <Card>
            <View style={ui.row}>
              <View style={[styles.tile, { backgroundColor: iconTone.mint.surface }]}>
                <Icon name="shield" tint={iconTone.mint.ink} />
              </View>
              <Text style={[ui.heading, ui.grow]}>{t.sessionDuration}</Text>
            </View>
            <Text style={ui.body}>{t.sessionHint}</Text>
            <Action title={t.lockNow} primary run={lock} />
          </Card>
          {privacy}
          {__DEV__ && <Text style={styles.hint}>{t.captureHint}</Text>}
        </>
      ) : sub === "syncTitle" ? (
        <>
          {google && canView ? (
            <GoogleAccount
              archiveOpen={archiveOpen}
              account={google}
              onArchive={setArchiveOpen}
              onLink={() => go("syncTitle")}
            />
          ) : (
            <Card>
              <Text style={ui.body}>{google ? t.cloudCapture : t.localOnly}</Text>
            </Card>
          )}
          {privacy}
        </>
      ) : (
        <>
          {totals ? (
            <>
              <Button
                accessibilityLabel={t.editName}
                style={styles.identity}
                onPress={() => go("editName")}
              >
                <View style={styles.avatar}>
                  <Text style={[ui.title, { color: color.coffee }]} maxFontSizeMultiplier={1.3}>
                    {Array.from(title)[0]?.toUpperCase()}
                  </Text>
                </View>
                <View style={ui.grow}>
                  <Text style={[ui.heading, styles.inverse]}>{title}</Text>
                  <Text style={[styles.hint, { color: color.sand }]}>
                    {masked ? "Google · " + masked : t.localDevice}
                  </Text>
                </View>
                <Icon name="edit" tint={color.cream} size={19} />
              </Button>
              <Card>
                <Text style={styles.group}>{t.accountData}</Text>
                <ProfileLine
                  name="cloud"
                  tone="mint"
                  label={t.syncTitle}
                  hint={hint}
                  run={() => go("syncTitle")}
                />
                <ProfileLine
                  name="wallet"
                  tone="teal"
                  label={t.files}
                  hint={t.filesHint}
                  run={() => show("files")}
                />
                <ProfileLine
                  name="shield"
                  tone="rose"
                  label={t.pinSecurity}
                  hint={t.sessionDuration}
                  run={() => go("pinSecurity")}
                />
              </Card>
              <Card>
                <Text style={styles.group}>{t.preferencesTitle}</Text>
                <ProfileLine
                  name="globe"
                  tone="amber"
                  label={t.formatLocal}
                  hint={
                    (language === "id" ? "Indonesia" : "English") +
                    " · " +
                    (currency === "IDR" ? "Rupiah (Rp)" : "USD ($)")
                  }
                  run={() => go("formatLocal")}
                />
                <ProfileLine
                  name="bell"
                  tone="peach"
                  label={t.reminders}
                  hint={t.reminderInfo}
                  run={() => show("reminders")}
                />
                <ProfileLine
                  name="edit"
                  tone="blue"
                  label={t.settings}
                  run={() => show("settings")}
                />
              </Card>
              {privacy}
              {__DEV__ && (
                <Button onPress={() => show("examples")}>
                  <Text style={ui.link}>{t.examples}</Text>
                </Button>
              )}
            </>
          ) : (
            <>
              <View style={styles.identity}>
                <Icon name="lock" tint={color.cream} />
                <Text style={[ui.label, ui.grow, styles.inverse]}>{t.lockedProfile}</Text>
              </View>
              {format}
            </>
          )}
          <Card compact>
            <Text style={styles.group}>{t.sessionActions}</Text>
            <Action
              title={totals ? t.lockNow : t.unlock}
              primary
              run={() => (totals ? lock() : show("privacy"))}
            />
            <Button onPress={() => exit(true)}>
              <Text style={ui.link}>{t.switchProfile}</Text>
            </Button>
            {profile === "demo" && (
              <Button onPress={() => show("reset")}>
                <Text style={[ui.label, styles.error]}>{t.resetDemo}</Text>
              </Button>
            )}
            <Button onPress={() => exit(false)}>
              <Text style={ui.label}>{t.signOut}</Text>
            </Button>
          </Card>
        </>
      )}
    </Sheet>
  );
}

function Examples() {
  const { t } = useDemo();
  return (
    <>
      <Card>
        <Text style={ui.heading}>{t.sample}</Text>
        <TransactionRow title={t.sampleName} subtitle={t.coffee} />
      </Card>
      <Card>
        <Text style={ui.label}>{t.offline}</Text>
        <Text style={ui.body}>{t.stale}</Text>
        <Text style={[ui.label, styles.error]}>{t.error}</Text>
      </Card>
      <Button disabled accessibilityState={{ busy: true, disabled: true }} style={ui.row}>
        <ActivityIndicator color={color.coffee} />
        <Text style={ui.label}>{t.busy}</Text>
      </Button>
    </>
  );
}

function ResetDemo() {
  const { reset, wait } = useAccess();
  const { t, show } = useDemo();
  const [confirm, setConfirm] = useState(false);
  const [wrong, setWrong] = useState(false);
  return (
    <Sheet title={t.resetDemo} onBack={() => show("profile")}>
      <StatusRow warning text={t.resetWarn} />
      {confirm ? (
        <>
          <Text style={ui.label}>{wrong ? t.wrongPin : t.enterPin}</Text>
          <PinPad wait={wait} submit={(pin) => setWrong(!reset(pin))} />
        </>
      ) : (
        <Button onPress={() => setConfirm(true)}>
          <Text style={[ui.label, styles.error]}>{t.resetDemo}</Text>
        </Button>
      )}
      <Button onPress={() => show("profile")}>
        <Text style={ui.link}>{t.cancelRestore}</Text>
      </Button>
    </Sheet>
  );
}

export function Panels() {
  const { t, panel, show, currency } = useDemo();
  const { totals, profile, balancesHidden } = useAccess();
  if (!panel) return null;
  if (balancesHidden && !(typeof panel === "string" &&
    ["profile","chooser","income","expense","transfer","saved","privacy"].includes(panel))) {
    return <Sheet inline title={t.hidden}><BalanceGuard /></Sheet>;
  }
  if (typeof panel === "object" && "bullion" in panel)
    return totals ? <Bullion initial={panel.bullion} totals={totals} /> : <UnlockSheet />;
  if (panel === "idx") return totals ? <Idx totals={totals} /> : <UnlockSheet />;
  if (panel === "saved")
    return (
      <Sheet title={t.saved}>
        <Button onPress={() => show(null)}>
          <Text style={ui.link}>{t.close}</Text>
        </Button>
      </Sheet>
    );
  if (panel === "reset") return profile === "demo" ? <ResetDemo /> : null;
  if (panel === "settings" || panel === "files") {
    if (__DEV__) {
      if (!totals) return <UnlockSheet />;
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- local development tools only
      const { Settings, Files }: typeof import("./Settings") = require("./Settings");
      return panel === "settings" ? <Settings totals={totals} /> : <Files totals={totals} />;
    }
    return null;
  }
  if (panel === "reminders") {
    if (__DEV__) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- keep demo scheduling out of release
      const { Reminders }: typeof import("./Reminders") = require("./Reminders");
      return totals ? <Reminders totals={totals} /> : <UnlockSheet />;
    }
    return null;
  }
  if (panel === "profile") return <Profile />;
  if (typeof panel === "object" && "scan" in panel) {
    if (!totals) return <UnlockSheet />;
    if (__DEV__) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- exclude receipt demo from release
      const { ReceiptPanel }: typeof import("./ReceiptPanel") = require("./ReceiptPanel");
      return <ReceiptPanel totals={totals} initial={panel.scan} fromHome={panel.fromHome} />;
    }
    return null;
  }
  if (!portfolioEnabled() && panel === "investment") {
    if (!totals) return <UnlockSheet />;
    if (currency !== "IDR") return null;
    return (
      <Sheet title={t.investment} onBack={() => show("chooser")}>
        <TypeGrid investments />
      </Sheet>
    );
  }
  if (
    !portfolioEnabled() &&
    typeof panel === "object" &&
    ("market" in panel ||
      "stock" in panel ||
      "gold" in panel ||
      ("broker" in panel && panel.broker))
  )
    return null;
  if (typeof panel === "object" && "market" in panel)
    return totals ? <Market initial={panel.market} totals={totals} /> : <UnlockSheet />;
  if (typeof panel === "object" && "gold" in panel) {
    return totals ? <Gold panel={panel} totals={totals} /> : <UnlockSheet />;
  }
  if (panel === "investment" || (typeof panel === "object" && "stock" in panel)) {
    const value = panel === "investment" ? { stock: "record" as const, currency } : panel;
    return totals ? (
      <Stocks key={JSON.stringify(value)} panel={value} totals={totals} />
    ) : (
      <UnlockSheet />
    );
  }
  if (panel === "payment" || (typeof panel === "object" && "credit" in panel)) {
    const value = panel === "payment" ? { credit: "pay" as const, currency } : panel;
    return totals ? (
      <CreditSheet key={JSON.stringify(value)} panel={value} totals={totals} />
    ) : (
      <UnlockSheet />
    );
  }
  if (panel === "allocation" || (typeof panel === "object" && "wallet" in panel)) {
    const value = panel === "allocation" ? { wallet: "allocate" as const, currency } : panel;
    return totals ? (
      <WalletSheet key={JSON.stringify(value)} panel={value} totals={totals} />
    ) : (
      <UnlockSheet />
    );
  }
  if (typeof panel === "object")
    return totals ? (
      <TransactionPanelView key={panel.action + panel.id} panel={panel} />
    ) : (
      <UnlockSheet />
    );
  if (panel === "privacy" || (!totals && !["income", "expense", "chooser"].includes(panel)))
    return <UnlockSheet />;
  if (panel === "examples")
    return __DEV__ ? (
      <Sheet title={t.examples} onBack={() => show("profile")}>
        <Examples />
      </Sheet>
    ) : null;
  if (panel === "cash" || panel === "netWorth" || panel === "available")
    return <Calculation metric={panel} />;
  return <EntrySheet panel={panel} />;
}

const styles = StyleSheet.create({
  identity: {
    ...ui.row,
    backgroundColor: color.coffee,
    borderRadius: radius.card,
    padding: space.page,
    gap: space.md,
  },
  avatar: { ...ui.center, width: 52, height: 52, borderRadius: 26, backgroundColor: color.sand },
  inverse: { color: color.cream },
  sample: {
    backgroundColor: color.canvas,
    borderRadius: radius.key,
    padding: space.md,
    gap: space.xs,
  },
  menuLine: { gap: space.md, paddingVertical: space.xs },
  group: { ...ui.label, color: color.muted, fontSize: 13 },
  hint: { ...ui.body, fontSize: 12, marginTop: 3 },
  tile: { ...ui.center, width: 40, height: 40, borderRadius: radius.key },
  options: { gap: space.sm },
  option: { ...ui.row, flex: 1, backgroundColor: color.sand, paddingHorizontal: space.sm },
  stack: { flexDirection: "column", alignItems: "stretch" },
  wide: { flex: 0 },
  selected: { backgroundColor: color.coffee },
  choice: { flexShrink: 1, textAlign: "center" },
  selectedText: { color: color.paper },
  error: { color: color.negative },
});
