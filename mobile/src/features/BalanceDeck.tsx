import { portfolioEnabled } from "../data/portfolio";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { HomeScene } from "../ui/HomeScene";
import { useRestoredState } from "../ui/resume";
import { Icon } from "../ui/Art";
import { Button, ProtectedAmount } from "../ui/components";
import { useDemo, type Metric } from "../ui/session";
import { useAccess } from "../ui/access";
import { Sheet } from "../ui/Sheet";
import { color, font, radius, shadow, space, ui } from "../ui/theme";

export function BalanceDeck() {
  const { t, show } = useDemo();
  const { totals, lock, balancesHidden: masked, setBalancesHidden } = useAccess();
  const { width, fontScale } = useWindowDimensions();
  const [worth, toggle] = useRestoredState("Home.worth", false);
  const metric = worth ? "netWorth" : "available";
  return (
    <View style={styles.frame} testID="balances">
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={[styles.scene, width / fontScale < 340 && styles.dim]}
      >
        <HomeScene />
      </View>
      <View style={styles.topRow}>
        <Button
          style={[ui.row, styles.eye]}
          accessibilityLabel={masked ? t.revealBalances : totals ? t.maskLaunch : t.unlock}
          onPress={() => (totals ? setBalancesHidden(!masked) : show("privacy"))}
        >
          <Text style={styles.label}>{worth ? t.netWorth : t.balanceTitle}</Text>
          <Icon name={totals && !masked ? "eye" : "hidden"} size={19} tint={color.cream} />
        </Button>
        {!!totals && (
          <Button accessibilityLabel={t.lockNow} onPress={lock}>
            <Icon name="lock" size={18} tint={color.cream} />
          </Button>
        )}
        {!!totals && !masked && (
          <Button accessibilityLabel={t.explain} onPress={() => show(metric)}>
            <View style={styles.info}>
              <Icon name="info" size={19} tint={color.cream} />
            </View>
          </Button>
        )}
      </View>
      <ProtectedAmount hero light visible={!masked} minor={totals?.[metric]} />
      {worth && !masked && totals?.wallet.partialValuation && (
        <Text style={styles.label}>{t.partialGold}</Text>
      )}
      <Button style={styles.toggle} onPress={() => toggle(!worth)}>
        <Text style={styles.label}>{worth ? t.viewFunds : t.viewWorth}</Text>
        <Icon name="next" size={15} tint={color.cream} />
      </Button>
    </View>
  );
}

export function Calculation({ metric }: { metric: Metric }) {
  const { totals } = useAccess();
  const { t, show } = useDemo();
  if (!totals) return null;
  const info = { cash: t.cashInfo, netWorth: t.worthInfo, available: t.availableInfo };
  const rows =
    metric === "cash"
      ? totals.accounts.map(({ name, balance, id }) => ({ id, label: name, value: balance }))
      : (metric === "netWorth"
          ? (["cash", "otherAssets", "stock", "receivable", "debt"] as const)
          : (["cash", "protectedFunds", "reserve"] as const)
        )
          .filter((id) => portfolioEnabled() || id !== "stock" || totals.stock !== 0)
          .map((id) => ({ id, label: t[id], value: totals[id] }));
  return (
    <Sheet title={t[metric]}>
      <Text style={ui.body}>{info[metric]}</Text>
      {rows.map(({ id, label, value }) =>
        metric !== "cash" && id === "cash" ? (
          <Button key={id} style={styles.line} onPress={() => show("cash")}>
            <View style={ui.row}>
              <Text style={ui.link}>{label}</Text>
              <Icon name="next" size={16} />
            </View>
            <ProtectedAmount visible minor={value} />
          </Button>
        ) : (
          <View key={id} style={styles.line}>
            <Text style={ui.label}>{label}</Text>
            <ProtectedAmount visible minor={value} />
          </View>
        ),
      )}
      {metric === "netWorth" && !!totals.wallet.gold.held.length && (
        <>
          <View style={styles.line}>
            <Text style={ui.label}>{t.gold}</Text>
            {totals.wallet.gold.missing === totals.wallet.gold.held.length ? (
              <Text style={ui.body}>{t.goldMissing}</Text>
            ) : (
              <ProtectedAmount visible minor={totals.wallet.gold.pricedValue} />
            )}
          </View>
          {totals.wallet.partialValuation && <Text style={ui.body}>{t.partialGold}</Text>}
        </>
      )}
      <View style={[styles.line, styles.total]}>
        <Text style={ui.heading}>{t[metric]}</Text>
        <ProtectedAmount visible minor={totals[metric]} />
      </View>
      {metric === "available" && (
        <>
          <Text style={ui.body}>{t.freeInfo}</Text>
          <View style={styles.line}>
            <Text style={ui.label}>{t.spendable}</Text>
            <ProtectedAmount visible minor={totals.spendable} />
          </View>
          <View style={styles.line}>
            <Text style={ui.heading}>{t.free}</Text>
            <ProtectedAmount visible minor={totals.free} />
          </View>
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: "hidden",
    borderRadius: radius.card,
    backgroundColor: "#563524",
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    gap: space.xs,
    ...shadow,
  },
  scene: { position: "absolute", right: 0, bottom: 0, width: "52%", height: "100%" },
  toggle: {
    ...ui.row,
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    borderRadius: 22,
    backgroundColor: "#FFFFFF1F",
    marginVertical: space.xs,
  },
  dim: { opacity: 0.32 },
  info: { ...ui.center, width: 26, height: 26, borderRadius: 13, backgroundColor: "#493628" },
  topRow: { ...ui.row, justifyContent: "space-between", marginRight: -10, marginTop: -2 },
  eye: { flex: 1, minWidth: 0, justifyContent: "flex-start", gap: 8 },
  label: { fontSize: 14, flexShrink: 1, fontFamily: font.body, color: color.cream },
  line: { ...ui.row, flexWrap: "wrap", justifyContent: "space-between" },
  total: { borderTopWidth: 1, borderColor: color.line, paddingTop: 12 },
});
