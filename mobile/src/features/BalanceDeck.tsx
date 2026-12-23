import { portfolioEnabled } from "../data/portfolio";
import { useRef, useState, type ComponentRef } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { Icon, Sunrise } from "../ui/Art";
import { Button, ProtectedAmount } from "../ui/components";
import { useDemo, type Metric } from "../ui/session";
import { useAccess } from "../ui/access";
import { Sheet } from "../ui/Sheet";
import { color, font, radius, shadow, space, ui } from "../ui/theme";

const cards = [
  { metric: "cash", footer: "available", color: "#493628" },
  { metric: "netWorth", footer: "debt", color: "#362922" },
  { metric: "available", footer: "free", color: "#713C25" },
] as const;

export function BalanceDeck() {
  const { t, show, reducedMotion } = useDemo();
  const { totals, lock } = useAccess();
  const { width, fontScale } = useWindowDimensions();
  const [pageWidth, setPageWidth] = useState(Math.min(620, width) - space.page * 2);
  const [active, setActive] = useState(0);
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  function select(index: number) {
    pager.current?.scrollTo({ x: pageWidth * index, animated: !reducedMotion });
    setActive(index);
  }
  function track({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = Math.round(nativeEvent.contentOffset.x / pageWidth);
    if (index >= 0 && index < cards.length) setActive(index);
  }
  return (
    <View
      style={styles.deck}
      onLayout={({ nativeEvent }) => {
        const measured = nativeEvent.layout.width;
        if (measured > 0 && measured !== pageWidth) setPageWidth(measured);
      }}
    >
      <View style={styles.topEdge} />
      <View style={styles.middleEdge} />
      <View style={styles.frame}>
        <ScrollView
          ref={pager}
          key={pageWidth}
          horizontal
          pagingEnabled
          contentContainerStyle={styles.slides}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={track}
          onMomentumScrollEnd={track}
          testID="balances"
          onContentSizeChange={() =>
            pager.current?.scrollTo({ x: active * pageWidth, animated: false })
          }
        >
          {cards.map(({ metric, footer, color: backgroundColor }, index) => (
            <View
              key={metric}
              style={[styles.hero, { width: pageWidth, backgroundColor }]}
              accessibilityElementsHidden={index !== active}
              importantForAccessibility={index === active ? "auto" : "no-hide-descendants"}
            >
              <View style={styles.heroMain}>
                <View
                  style={[StyleSheet.absoluteFill, fontScale > 1.35 && styles.dim]}
                  pointerEvents="none"
                  importantForAccessibility="no-hide-descendants"
                >
                  <Sunrise base={backgroundColor} />
                </View>
                <View style={styles.topRow}>
                  <Button
                    style={[ui.row, styles.eye]}
                    accessibilityLabel={totals ? t.lockNow : t.unlock}
                    onPress={() => (totals ? lock() : show("privacy"))}
                  >
                    <Text style={styles.label}>{t[metric]}</Text>
                    <Icon name={totals ? "eye" : "hidden"} size={19} tint={color.cream} />
                  </Button>
                  {!!totals && (
                    <Button accessibilityLabel={t.explain} onPress={() => show(metric)}>
                      <View style={styles.info}>
                        <Icon name="info" size={19} tint={color.cream} />
                      </View>
                    </Button>
                  )}
                </View>
                <ProtectedAmount hero light visible minor={totals?.[metric]} />
                {metric === "netWorth" && totals?.wallet.partialValuation && (
                  <Text style={styles.label}>{t.partialGold}</Text>
                )}
              </View>
              <View style={[styles.footer, fontScale > 1.25 && styles.stack]}>
                <Text style={styles.label}>{t[footer]}</Text>
                <ProtectedAmount light visible minor={totals?.[footer]} />
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
      <View style={styles.indicators}>
        {cards.map(({ metric }, i) => (
          <Button
            key={metric}
            accessibilityLabel={t.showCard.replace("{name}", t[metric])}
            accessibilityState={{ selected: i === active }}
            onPress={() => select(i)}
          >
            <View
              style={[
                styles.dot,
                { transform: [{ translateX: (1 - i) * 18 }] },
                i === active && styles.selected,
              ]}
            />
          </Button>
        ))}
      </View>
    </View>
  );
}

export function Calculation({ metric }: { metric: Metric }) {
  const { totals } = useAccess();
  const { t } = useDemo();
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
      {rows.map(({ id, label, value }) => (
        <View key={id} style={styles.line}>
          <Text style={ui.label}>{label}</Text>
          <ProtectedAmount visible minor={value} />
        </View>
      ))}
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
  deck: { paddingTop: 12, marginBottom: -9 },
  topEdge: {
    position: "absolute",
    height: 40,
    left: 18,
    right: 18,
    top: 0,
    backgroundColor: "#E2AD7D",
    borderRadius: 18,
  },
  middleEdge: {
    position: "absolute",
    height: 40,
    left: 8,
    right: 8,
    top: 7,
    backgroundColor: "#C8793B",
    borderRadius: 18,
    borderTopWidth: 1,
    borderColor: color.cream,
  },
  frame: {
    overflow: "hidden",
    borderRadius: radius.card,
    borderTopWidth: 1,
    borderColor: color.sand,
    backgroundColor: color.coffee,
    ...shadow,
  },
  slides: { alignItems: "stretch" },
  hero: { justifyContent: "space-between", alignSelf: "stretch" },
  heroMain: { minHeight: 95, paddingHorizontal: space.page, paddingBottom: 11, flexGrow: 1 },
  dim: { opacity: 0.32 },
  info: { ...ui.center, width: 26, height: 26, borderRadius: 13, backgroundColor: "#493628" },
  topRow: { ...ui.row, justifyContent: "space-between", marginRight: -10, marginTop: -2 },
  eye: { maxWidth: "78%", gap: 13 },
  label: { fontSize: 14, flexShrink: 1, fontFamily: font.body, color: color.cream },
  footer: {
    ...ui.row,
    justifyContent: "space-between",
    flexWrap: "wrap",
    borderTopWidth: 1,
    borderColor: "#BD8352",
    marginHorizontal: space.page,
    paddingVertical: 9,
    minHeight: 39,
  },
  stack: { flexDirection: "column", alignItems: "flex-start" },
  indicators: { ...ui.center, flexDirection: "row", marginTop: -6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#BCA799" },
  selected: { width: 22, backgroundColor: color.action },
  line: { ...ui.row, flexWrap: "wrap", justifyContent: "space-between" },
  total: { borderTopWidth: 1, borderColor: color.line, paddingTop: 12 },
});
