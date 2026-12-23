import { portfolioEnabled } from "../data/portfolio";
import { useRouter } from "expo-router";
import { ActivityRow } from "./Activity";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Icon } from "../ui/Art";
import { Button, Card, Page, ProtectedAmount } from "../ui/components";
import { displayDate, locale, formatMoney } from "../ui/copy";
import { useDemo } from "../ui/session";
import { useAccess } from "../ui/access";
import { color, font, shadow, ui } from "../ui/theme";
import { BalanceDeck } from "./BalanceDeck";

function Budget() {
  const { totals } = useAccess();
  const { t, language, show } = useDemo();
  const budget = totals?.budget;
  const pct = budget && budget.limit > 0 ? Math.round((budget.used / budget.limit) * 100) : null;
  const month =
    totals &&
    new Intl.DateTimeFormat(locale[language], {
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date(totals.day));
  return (
    <Card compact>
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
        <Text style={ui.body}>{t.noBudget}</Text>
      ) : (
        <>
          <View style={styles.between}>
            <View style={styles.figures}>
              <ProtectedAmount visible minor={budget.used} />
              <Text style={styles.meta}>/ {formatMoney(budget.limit, "IDR", language)}</Text>
            </View>
            {pct !== null && (
              <Text style={[ui.label, budget.used > budget.limit && styles.out]}>{pct}%</Text>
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
                  budget.used > budget.limit && styles.excess,
                ]}
              />
            </View>
          )}
          {budget.used > budget.limit && <Text style={[ui.label, styles.out]}>{t.overBudget}</Text>}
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
        <Icon name="payment" tint={color.action} size={20} />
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
    <Card compact>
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
    <Card compact>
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
        <Text style={ui.body}>{t.noHistory}</Text>
      )}
    </Card>
  );
}

function Investments() {
  const { totals } = useAccess();
  const { t, show } = useDemo();
  return (
    <Card compact>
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
  const { t, language, show } = useDemo();
  const { totals, refresh } = useAccess();
  const { width, fontScale } = useWindowDimensions();
  const compact = (Math.min(width, 620) - 48) / 3 < 25 + fontScale * (language === "id" ? 78 : 60);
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
      <BalanceDeck />
      <View style={[ui.row, fontScale > 1.5 && styles.stack]}>
        {(["income", "expense", "transfer"] as const).map((kind) => (
          <Button
            key={kind}
            onPress={() => show(kind === "transfer" && !totals ? "privacy" : kind)}
            style={[styles.action, compact && styles.vertical, fontScale > 1.5 && styles.wide]}
          >
            <Icon name={kind} tint={color.action} size={18} />
            <Text style={styles.actionLabel}>{t[kind]}</Text>
          </Button>
        ))}
      </View>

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
  excess: { backgroundColor: color.negative },
  out: { color: color.negative },
  shrink: { flexShrink: 1 },

  stack: { flexDirection: "column", alignItems: "stretch" },
  action: {
    flex: 1,
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 2,
    paddingVertical: 7,
    backgroundColor: color.paper,
    ...shadow,
  },
  actionLabel: {
    color: color.ink,
    fontFamily: font.bold,
    fontSize: 13,
    textAlign: "center",
    flexShrink: 1,
  },
  vertical: { flexDirection: "column" },
  wide: { flex: 0, flexDirection: "row" },
  billIcon: { ...ui.center, width: 34, height: 34, borderRadius: 17, backgroundColor: color.sand },
  between: { ...ui.row, justifyContent: "space-between", flexWrap: "wrap" },
});
