import { budgetPercent, dailyBudget } from "../data/smartBudget";
import { portfolioEnabled } from "../data/portfolio";
import { useRouter } from "expo-router";
import { ActivityRow } from "./Activity";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Icon } from "../ui/Art";
import { StatusRow, Button, Card, Page, ProtectedAmount } from "../ui/components";
import { displayDate, locale, formatMoney } from "../ui/copy";
import { useDemo } from "../ui/session";
import { useAccess } from "../ui/access";
import { color, font, iconTone, radius, shadow, space, ui } from "../ui/theme";
import { BalanceDeck } from "./BalanceDeck";

function Budget() {
  const { totals } = useAccess();
  const { t, language, show } = useDemo();
  const budget = totals?.budget;
  const pct = budget && budget.limit > 0 ? budgetPercent(budget.used, budget.limit) : null;
  const month =
    totals &&
    new Intl.DateTimeFormat(locale[language], {
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date(totals.day));
  return (
    <Card>
      <View style={styles.between}>
        {totals ? (
          <Button
            style={[ui.row, styles.budgetButton]}
            onPress={() => show({ wallet: "budgets", currency: "IDR" })}
          >
            <Text style={ui.heading}>{t.budget}</Text>
            <Icon name="next" size={16} />
          </Button>
        ) : (
          <Text style={ui.heading}>{t.budget}</Text>
        )}
        {month && <Text style={styles.meta}>{month}</Text>}
      </View>
      {!totals ? (
        <View style={ui.row}>
          <ProtectedAmount />
          <Text style={ui.body}>/</Text>
          <ProtectedAmount />
        </View>
      ) : !budget ? (
        <StatusRow icon="wallet" text={t.noBudget} />
      ) : (
        <>
          <View style={styles.between}>
            <View style={styles.figures}>
              <ProtectedAmount visible minor={budget.used} />
            </View>
            {pct !== null && (
              <Text style={[ui.label, budget.used > budget.limit && styles.out]}>
                {pct}% {t.used}
              </Text>
            )}
          </View>
          {pct !== null && (
            <View
              testID="budget-chart"
              style={styles.track}
              accessibilityRole="progressbar"
              accessibilityLabel={t.budget}
              accessibilityValue={{ text: pct + "%" }}
            >
              <View
                style={[
                  styles.bar,
                  { width: `${Math.min(100, Math.max(0, pct))}%` },
                  pct >= 80 && styles.warning,
                  budget.used >= budget.limit && styles.excess,
                ]}
              />
            </View>
          )}
          <Text style={[styles.meta, budget.used > budget.limit && styles.out]}>
            {budget.used > budget.limit ? t.overBudget : t.left}{" "}
            {formatMoney(Math.abs(budget.limit - budget.used), "IDR", language)} /{" "}
            {formatMoney(budget.limit, "IDR", language)}
          </Text>
          <Text style={styles.meta}>
            {t.dailyBudget} · {formatMoney(dailyBudget(budget.limit, budget.used, totals.day), "IDR", language)}
          </Text>
        </>
      )}
    </Card>
  );
}

function Bills() {
  const { totals } = useAccess();
  const { language, t, show } = useDemo();
  const bill = totals?.bill;
  const due =
    bill && totals
      ? (bill.date < totals.day ? t.pastDue : t.due).replace(
          "{date}",
          displayDate(bill.date, language),
        )
      : null;
  const matches =
    bill && totals
      ? [...totals.wallet.debts].filter(([, d]) => d.remaining && d.dueDate === bill.date)
      : [];
  const item =
    matches.length === 1
      ? totals?.activity.book.events.find((e) => e.id === matches[0][0])
      : undefined;
  const label = item?.merchant ?? (item?.id === "card" ? t.card : t.bills);
  const content = (
    <>
      <View style={styles.billIcon}>
        <Icon name="payment" tint={iconTone.amber.ink} size={20} />
      </View>
      <View style={[ui.row, ui.grow, styles.wrap]}>
        <View style={styles.billTitle}>
          <Text style={ui.label}>{label}</Text>
          {!!totals && (
            <Text style={[styles.meta, bill && bill.date < totals.day && styles.out]}>
              {due ?? (totals.debt ? t.unknownDue : t.noBills)}
            </Text>
          )}
        </View>
        {(!totals || bill) && <ProtectedAmount visible minor={bill?.amount} />}
      </View>
      {item && <Icon name="next" size={15} />}
    </>
  );
  return (
    <Card>
      {item ? (
        <Button
          style={ui.row}
          onPress={() => show({ credit: "detail", id: item.id, currency: "IDR" })}
        >
          {content}
        </Button>
      ) : (
        <View style={ui.row}>{content}</View>
      )}
    </Card>
  );
}

function Activity() {
  const { t } = useDemo();
  const { totals } = useAccess();
  const router = useRouter();
  return (
    <Card>
      <View style={styles.between}>
        <Text style={ui.heading}>{t.history}</Text>
        {totals && (
          <Button style={{ marginVertical: -8 }} onPress={() => router.navigate("/activity")}>
            <Text style={ui.link}>{t.all}</Text>
          </Button>
        )}
      </View>
      {!totals ? (
        <View style={ui.row}>
          <Icon name="lock" size={17} tint={color.muted} />
          <Text style={[ui.body, ui.grow]}>{t.lockedHistory}</Text>
        </View>
      ) : totals.recent.length ? (
        totals.recent.map((row) => <ActivityRow key={row.id} row={row} recent />)
      ) : (
        <StatusRow icon="calendar" text={t.noHistory} />
      )}
    </Card>
  );
}

function Investments() {
  const { totals } = useAccess();
  const { t, show } = useDemo();
  return (
    <Card>
      <View style={ui.row}>
        <Icon name="investment" tint={color.action} />
        <Text style={[ui.heading, ui.grow]}>{t.investments}</Text>
        {totals && (
          <Button onPress={() => show({ market: "IDX" })}>
            <Text style={ui.link}>{t.marketPrices}</Text>
          </Button>
        )}
      </View>
      {totals && (
        <Button style={styles.between} onPress={() => show({ gold: "overview" })}>
          <Text style={ui.link}>{t.gold}</Text>
          {totals.wallet.gold.held.length > 0 &&
            (totals.wallet.gold.value === null ? (
              <Text style={[ui.body, ui.grow]}>{t.goldMissing}</Text>
            ) : (
              <ProtectedAmount visible minor={totals.wallet.gold.value} />
            ))}
          <Icon name="next" size={16} />
        </Button>
      )}
      {totals && totals.investmentAllocation !== null && (
        <View style={styles.between}>
          <Text style={ui.body}>{t.setAside}</Text>
          <ProtectedAmount visible minor={totals.investmentAllocation} />
        </View>
      )}
      {totals ? (
        <Button style={styles.between} onPress={() => show({ stock: "overview", currency: "IDR" })}>
          <Text style={ui.link}>{t.stock}</Text>
          {totals.wallet.stocks.positions.length > 0 && (
            <ProtectedAmount visible minor={totals.stock} />
          )}
          <Icon name="next" size={16} />
        </Button>
      ) : (
        <Text style={ui.body}>{t.privateSection}</Text>
      )}
    </Card>
  );
}

export function Home() {
  const { t, show } = useDemo();
  const { totals, refresh, balancesHidden } = useAccess();
  const { width, fontScale } = useWindowDimensions();
  const stacked = (Math.min(width, 620) - 48) / fontScale < 302;
  const tones = {
    income: iconTone.mint,
    expense: iconTone.peach,
    transfer: iconTone.blue,
    scanShort: iconTone.amber,
  };
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    if (!refreshing) return;
    const timer = setTimeout(() => {
      if (totals) refresh();
      setRefreshing(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [refreshing, refresh, totals]);
  return (
    <Page refreshing={refreshing} onRefresh={totals ? () => setRefreshing(true) : undefined}>
      <BalanceDeck key={totals?.settings.maskBalances ? "masked" : "standard"} />
      <View style={[ui.row, styles.actions, stacked && styles.stack]}>
        {[
          ...(["income", "expense", "transfer"] as const),
          ...(__DEV__ ? ["scanShort" as const] : []),
        ].map((kind) => (
          <Button
            key={kind}
            onPress={() =>
              show(
                kind === "scanShort"
                  ? totals
                    ? { scan: null, fromHome: true }
                    : "privacy"
                  : kind === "transfer" && !totals
                    ? "privacy"
                    : kind,
              )
            }
            style={[styles.action, stacked && styles.wide]}
          >
            <View style={[styles.symbol, { backgroundColor: tones[kind].surface }]}>
              <Icon name={kind === "scanShort" ? "scan" : kind} tint={tones[kind].ink} size={22} />
            </View>
            <Text
              style={[styles.actionLabel, !stacked && { fontSize: Math.min(12, width * 0.03) }]}
            >
              {t[kind]}
            </Text>
          </Button>
        ))}
      </View>

      {!balancesHidden && <>
      {totals?.activity.reminders?.schedules.some((s) => !s.cancelled && s.next <= totals.day) && (
        <Button style={ui.row} onPress={() => show("reminders")}>
          <Icon name="calendar" tint={color.action} />
          <Text style={[ui.link, ui.grow]}>{t.reviewSchedules}</Text>
          <Icon name="next" size={16} />
        </Button>
      )}
      <Budget />
      <Bills />
      <Activity />
      {portfolioEnabled() && <Investments />}
      </>}
    </Page>
  );
}

const styles = StyleSheet.create({
  figures: { ...ui.row, flexWrap: "wrap", maxWidth: "100%", gap: 5 },
  budgetButton: { marginVertical: -8, maxWidth: "100%" },
  meta: { ...ui.body, fontSize: 13, flexShrink: 1 },
  wrap: { flexWrap: "wrap", rowGap: 3 },
  billTitle: { flexBasis: 105, flexGrow: 1, maxWidth: "100%" },
  track: { height: 8, backgroundColor: color.line, borderRadius: 6, overflow: "hidden" },
  bar: { height: "100%", backgroundColor: color.progress, borderRadius: 6 },
  warning: { backgroundColor: color.caramel },
  excess: { backgroundColor: color.negative },
  out: { color: color.negative },
  shrink: { flexShrink: 1 },

  actions: {
    gap: 3,
    alignItems: "stretch",
    padding: space.xs,
    borderRadius: radius.card,
    backgroundColor: color.paper,
    ...shadow,
  },
  stack: { flexWrap: "wrap" },
  action: {
    flex: 1,
    gap: space.sm,
    paddingVertical: space.md,
    borderRadius: radius.key,
  },
  actionLabel: {
    color: color.ink,
    fontFamily: font.bold,
    fontSize: 12,
    textAlign: "center",
    flexShrink: 1,
  },
  symbol: { ...ui.center, width: 40, height: 40, borderRadius: 14 },
  wide: { flexBasis: "46%", flexGrow: 1 },
  billIcon: {
    ...ui.center,
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: iconTone.amber.surface,
  },
  between: { ...ui.row, justifyContent: "space-between", flexWrap: "wrap" },
});
