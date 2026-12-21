import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Icon } from "../ui/Art";
import { Button, Card, TransactionRow } from "../ui/components";
import { useDemo } from "../ui/session";
import { Sheet } from "../ui/Sheet";
import { color, space, ui } from "../ui/theme";
import { Market } from "./Market";
import { Gold } from "./Gold";
import { Stocks } from "./Stocks";
import { QuickAdd, TypeGrid } from "./QuickAdd";
import { useAccess } from "../ui/access";
import { UnlockSheet } from "./Pin";
import { Calculation } from "./BalanceDeck";
import { TransactionPanelView } from "./Receipt";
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
  const { fontScale } = useWindowDimensions();
  return (
    <View style={styles.options}>
      <Text style={ui.label}>{title}</Text>
      <View style={[ui.row, fontScale > 1.25 && styles.stack]} accessibilityRole="radiogroup">
        {choices.map(({ value, label }) => (
          <Button
            key={value}
            accessibilityRole="radio"
            accessibilityState={{ checked: value === selected }}
            onPress={() => onSelect(value)}
            style={[
              styles.option,
              fontScale > 1.25 && styles.wide,
              selected === value && styles.selected,
            ]}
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

function Profile() {
  const { profile, totals, lock, exit, capture } = useAccess();
  const { t, show, language, setLanguage, currency, setCurrency } = useDemo();
  return (
    <>
      <Text style={ui.heading}>{t[profile]}</Text>
      <Text style={ui.body}>{t.localOnly}</Text>
      <Button style={ui.row} onPress={() => (totals ? lock() : show("privacy"))}>
        <Icon name="lock" tint={color.action} />
        <Text style={ui.link}>{totals ? t.lockNow : t.unlock}</Text>
      </Button>
      {__DEV__ && !!totals && (
        <View style={styles.options}>
          <View style={ui.row}>
            <Button
              accessible={false}
              style={[ui.row, ui.grow]}
              disabled={capture.pending}
              onPress={() => capture.setAllowed(!capture.enabled)}
            >
              <Text style={[ui.label, ui.grow]}>{t.allowCapture}</Text>
              <Text style={ui.body}>
                {capture.pending ? "…" : capture.enabled ? t.captureOn : t.captureOff}
              </Text>
            </Button>
            <Switch
              accessible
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
          <Text style={ui.body}>{t.captureHint}</Text>
          {capture.error && (
            <Text accessibilityRole="alert" style={styles.error}>
              {t.captureError}
            </Text>
          )}
        </View>
      )}
      <Options
        title={t.language}
        choices={[
          { label: "English", value: "en" },
          { label: "Bahasa Indonesia", value: "id" },
        ]}
        selected={language}
        onSelect={setLanguage}
      />
      <Options
        title={t.currency}
        choices={[
          { label: "IDR", value: "IDR" },
          { label: "USD", value: "USD" },
        ]}
        selected={currency}
        onSelect={setCurrency}
      />
      {__DEV__ && !!totals && (
        <Button onPress={() => show("examples")}>
          <Text style={ui.link}>{t.examples}</Text>
        </Button>
      )}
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
    </>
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

export function Panels() {
  const { t, panel, show, currency } = useDemo();
  const { totals, profile, reset } = useAccess();
  if (!panel) return null;
  if (panel === "saved")
    return (
      <Sheet title={t.saved}>
        <Button onPress={() => show(null)}>
          <Text style={ui.link}>{t.close}</Text>
        </Button>
      </Sheet>
    );
  if (panel === "reset")
    return profile !== "demo" ? null : (
      <Sheet title={t.resetDemo} onBack={() => show("profile")}>
        <Text style={ui.body}>{t.resetWarn}</Text>
        <Button onPress={reset}>
          <Text style={[ui.label, styles.error]}>{t.resetDemo}</Text>
        </Button>
        <Button onPress={() => show("profile")}>
          <Text style={ui.link}>{t.cancelRestore}</Text>
        </Button>
      </Sheet>
    );
  if (panel === "profile")
    return (
      <Sheet inline title={t.profile}>
        <Profile />
      </Sheet>
    );
  if (typeof panel === "object" && "market" in panel)
    return totals ? <Market initial={panel.market} totals={totals} /> : <UnlockSheet />;
  if (typeof panel === "object" && "gold" in panel) {
    return totals ? (
      <Gold key={JSON.stringify(panel)} panel={panel} totals={totals} />
    ) : (
      <UnlockSheet />
    );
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
  if (panel === "chooser")
    return (
      <Sheet title={t.choose}>
        <TypeGrid />
      </Sheet>
    );
  return (
    <Sheet title={t.add}>
      <QuickAdd key={panel} kind={panel} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  options: { gap: space.sm },
  option: { ...ui.row, flex: 1, backgroundColor: color.sand, paddingHorizontal: space.sm },
  stack: { flexDirection: "column", alignItems: "stretch" },
  wide: { flex: 0 },
  selected: { backgroundColor: color.coffee },
  choice: { flexShrink: 1, textAlign: "center" },
  selectedText: { color: color.paper },
  error: { color: color.negative },
});
