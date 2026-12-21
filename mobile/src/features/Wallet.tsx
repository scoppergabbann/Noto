import { useMemo, useState } from "react";
import { View, Text, StyleSheet, useWindowDimensions } from "react-native";
import Svg, { Circle, Path, Defs, LinearGradient, Stop } from "react-native-svg";
import {
  accountTypes,
  budgetCategories,
  summarize,
  type Book,
  type Currency,
} from "../../../shared/finance";
import { useAccess } from "../ui/access";
import { useDemo } from "../ui/session";
import { locale } from "../ui/copy";
import { Button, Page, Card, ProtectedAmount } from "../ui/components";
import { Icon, Sunrise } from "../ui/Art";
import { color, ui } from "../ui/theme";
import { Action, Line, goalName, useWallet, type Totals } from "./WalletParts";

const tabs = ["overview", "assets", "liabilities"] as const;
const palette = ["#764428", "#D69245", "#889969", "#AB6042", "#5B7768", "#C9A17B"];
export function Wallet() {
  const { totals } = useAccess();
  return totals ? <Content totals={totals} /> : null;
}
function Content({ totals }: { totals: Totals }) {
  const { currency, setCurrency } = useDemo();
  const { lock } = useAccess();
  const [tab, setTab] = useState<(typeof tabs)[number]>("overview");
  const [archived, setArchived] = useState(false);
  const { accounts, summary: s, book, day, money, t, show, language } = useWallet(totals, currency);
  const { fontScale, width } = useWindowDimensions();
  const compact = width / fontScale < 320;
  const overview = tab === "overview";
  const active = accounts.filter((a) => !a.archived);
  const past = accounts.filter((a) => a.archived);
  const groups = accountTypes.map((type) => ({
    type,
    total: accounts.filter((a) => a.type === type).reduce((n, a) => n + s.balances.get(a.id)!, 0),
  }));
  const mix = [...groups, { type: "receivable" as const, total: s.receivable }].filter(
    (g) => g.total !== 0,
  );
  const title = overview ? t.netWorth : tab === "assets" ? t.allAssets : t.allDebts;
  const debts = [...s.debts].filter(([, d]) => d.remaining);
  const budgets = book.budgets.filter(
    (b) => b.month === day.slice(0, 7) && b.currency === currency,
  );
  const goals = (
    <Card>
      <Line
        icon="allocation"
        label={t.goals}
        value={money(s.protected + s.spendable + s.reserve)}
        onPress={() => show({ wallet: "goals", currency })}
      />
      <Line label={t.available} value={money(s.available)} warn={s.available < 0} />
      <Line label={t.free} value={money(s.free)} warn={s.free < 0} />
      <Line
        icon="calendar"
        label={t.budget}
        hint={new Intl.DateTimeFormat(locale[language], {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(day))}
        onPress={() => show({ wallet: "budgets", currency })}
      />
      {budgets.map((b) => (
        <Line
          key={b.category}
          label={t[budgetCategories.find((k) => k === b.category) ?? "other"]}
          hint={t.left}
          value={money(s.remainingBudget.get(b.category)!)}
          warn={s.remainingBudget.get(b.category)! < 0}
          onPress={() => show({ wallet: "budget", id: b.category, currency })}
        />
      ))}
    </Card>
  );
  return (
    <Page
      title={t.wallet}
      actions={
        <>
          <Button accessibilityLabel={t.lockNow} onPress={lock}>
            <Icon name="eye" tint={color.coffee} size={21} />
          </Button>
          <Button
            accessibilityLabel={t.currencyView + ", " + currency}
            onPress={() => setCurrency(currency === "IDR" ? "USD" : "IDR")}
          >
            <Text style={ui.link}>{currency}</Text>
          </Button>
        </>
      }
    >
      <View style={[w.tabs, compact && w.vertical]}>
        {tabs.map((key) => (
          <Button
            key={key}
            style={[!compact && ui.grow, tab === key && w.selected]}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === key }}
            onPress={() => setTab(key)}
          >
            <Text style={[ui.label, tab === key && w.light]}>{t[key]}</Text>
          </Button>
        ))}
      </View>
      <View style={w.hero}>
        <View
          style={[
            w.scene,
            (compact ||
              money(overview ? s.netWorth : tab === "assets" ? s.assets : s.debt).length > 14) && {
              opacity: 0.35,
            },
          ]}
          pointerEvents="none"
        >
          <Sunrise />
        </View>
        <View style={ui.row}>
          <Text style={[ui.heading, w.light, ui.grow]}>{title}</Text>
        </View>
        <View style={w.amount}>
          <ProtectedAmount
            visible
            hero
            light
            minor={overview ? s.netWorth : tab === "assets" ? s.assets : s.debt}
            currency={currency}
          />
        </View>
        {overview && (
          <View style={[w.pair, (compact || money(s.assets).length > 13) && w.vertical]}>
            {(["assets", "liabilities"] as const).map((k) => (
              <Button key={k} style={w.column} onPress={() => setTab(k)}>
                <Text style={[ui.body, w.light]}>{t[k]}</Text>
                <Text style={[ui.amount, w.light]}>
                  {money(k === "assets" ? s.assets : s.debt)}
                </Text>
              </Button>
            ))}
          </View>
        )}
      </View>
      {(s.shortages.size > 0 || s.free < 0) && (
        <Card>
          <Line
            icon="info"
            label={t.shortage}
            value={money(
              Math.max(
                -s.free,
                [...s.shortages.values()].reduce((n, v) => n + v, 0),
              ),
            )}
            warn
            onPress={() => show({ wallet: "goals", currency })}
          />
        </Card>
      )}
      {overview ? (
        <>
          <Trend book={book} day={day} currency={currency} money={money} />
          {mix.length > 0 && (
            <Card>
              <Text style={ui.heading}>{t.composition}</Text>
              <View style={[ui.row, compact && w.vertical]}>
                {s.assets > 0 && mix.every((x) => x.total > 0) && (
                  <Svg width={108} height={108} viewBox="0 0 110 110" accessible={false}>
                    {mix.map((g, i) => {
                      const portion = g.total / s.assets;
                      const start =
                        mix.slice(0, i).reduce((n, item) => n + item.total, 0) / s.assets;
                      const len = 2 * Math.PI * 43;
                      return (
                        <Circle
                          key={g.type}
                          cx={55}
                          cy={55}
                          r={43}
                          fill="none"
                          stroke={palette[i]}
                          strokeWidth={20}
                          strokeDasharray={[Math.max(0, portion * len - 1), len]}
                          transform={"rotate(" + (-90 + 360 * start) + " 55 55)"}
                        />
                      );
                    })}
                  </Svg>
                )}
                <View style={compact ? w.full : ui.grow}>
                  {mix.map(({ type, total }, i) => (
                    <View style={w.legend} key={type}>
                      <View style={[w.dot, { backgroundColor: palette[i] }]} />
                      <Text style={[ui.label, ui.grow]}>{t[type]}</Text>
                      <Text style={[ui.label, w.shrink]}>
                        {s.assets > 0 && mix.every((g) => g.total > 0)
                          ? new Intl.NumberFormat(locale[language], {
                              style: "percent",
                              maximumFractionDigits: 1,
                            }).format(total / s.assets)
                          : money(total)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
              <Line
                label={t.ratio}
                value={
                  s.assets > 0
                    ? new Intl.NumberFormat(locale[language], {
                        style: "percent",
                        maximumFractionDigits: 2,
                      }).format(s.debt / s.assets)
                    : "—"
                }
              />
            </Card>
          )}
          {goals}
        </>
      ) : tab === "assets" ? (
        <>
          <Card>
            <Text style={ui.heading}>{t.myAssets}</Text>
            {!active.length && <Text style={ui.body}>{t.noAccounts}</Text>}
            {[...active, ...(archived ? past : [])].map((a) => (
              <Line
                key={a.id}
                icon={
                  a.type === "ewallet"
                    ? "wallet"
                    : a.type === "rdn"
                      ? "investment"
                      : (a.type ?? "bank")
                }
                label={a.name}
                hint={a.archived ? t.archived : t[a.type ?? "bank"]}
                value={money(s.balances.get(a.id)!)}
                onPress={() => show({ wallet: "account", currency, id: a.id })}
              />
            ))}
            {!!s.receivable && (
              <Line icon="income" label={t.receivable} value={money(s.receivable)} />
            )}
            {!!past.length && (
              <Button
                onPress={() => setArchived(!archived)}
                accessibilityState={{ expanded: archived }}
              >
                <Text style={ui.link}>
                  {t.archived} ({past.length})
                </Text>
              </Button>
            )}
            <Action title={t.newAccount} run={() => show({ wallet: "open", currency })} />
          </Card>
          {goals}
        </>
      ) : (
        <>
          <Card>
            <Text style={ui.heading}>{t.myDebts}</Text>
            {!debts.length && <Text style={ui.body}>{t.noDebts}</Text>}
            {debts.map(([id, d]) => (
              <Line
                key={id}
                icon="payment"
                label={goalName(id, t)}
                hint={d.dueDate}
                value={money(d.remaining)}
                onPress={() => show({ wallet: "liability", currency, id })}
              />
            ))}
          </Card>
          <Card>
            <Line label={t.commitment} value={money(s.reserveRequired)} />
            <Line label={t.reserve} value={money(s.reserve)} />
            <Line label={t.gap} value={money(s.reserveShortfall)} warn={!!s.reserveShortfall} />
          </Card>
          {!!s.nextBill && (
            <Card>
              <Line
                label={t.bills}
                hint={s.nextBill.date}
                icon="calendar"
                value={money(s.nextBill.amount)}
              />
            </Card>
          )}
        </>
      )}
    </Page>
  );
}

function Trend({
  book,
  day,
  currency,
  money,
}: {
  book: Book;
  day: string;
  currency: Currency;
  money: (n: number) => string;
}) {
  const { t, language } = useDemo();
  const { fontScale } = useWindowDimensions();
  const series = useMemo(() => {
    const start = book.events
      .filter((e) => e.currency === currency)
      .map((e) => e.date)
      .sort()[0];
    if (!start) return [];
    return Array.from({ length: 7 }, (_, i) =>
      new Date(Date.parse(day) - (6 - i) * 86400000).toISOString().slice(0, 10),
    )
      .filter((d) => d >= start)
      .map((d) => ({ date: d, value: summarize(book, d, currency).netWorth }));
  }, [book, currency, day]);
  const values = series.map((v) => v.value);
  const min = Math.min(...values),
    max = Math.max(...values);
  const fmt = new Intl.DateTimeFormat(locale[language], {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const points = values.map(
    (v, i) =>
      4 +
      (i * 292) / Math.max(1, values.length - 1) +
      "," +
      (max === min ? 36 : 70 - (62 * (v - min)) / (max - min)),
  );
  return (
    <Card>
      <Text style={ui.heading}>{t.trend}</Text>
      {series.length < 2 ? (
        <Text style={ui.body}>{t.noTrend}</Text>
      ) : (
        <>
          <View
            accessible
            accessibilityLabel={series
              .map((e) => fmt.format(new Date(e.date)) + " " + money(e.value))
              .join(", ")}
          >
            <Svg width="100%" height={76} viewBox="0 0 300 80" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="trend" x1="0%" y1="0%" x2="0%" y2="100%">
                  <Stop offset="0%" stopColor={color.caramel} stopOpacity={0.32} />
                  <Stop offset="100%" stopColor={color.caramel} stopOpacity={0.02} />
                </LinearGradient>
              </Defs>
              <Path d={"M" + points.join(" L") + " L296,80 L4,80 Z"} fill="url(#trend)" />
              <Path
                d={"M" + points.join(" L")}
                fill="none"
                stroke={color.caramel}
                strokeWidth={2.5}
                strokeLinejoin="round"
              />
              <Circle
                cx={296}
                cy={Number(points.at(-1)!.split(",")[1])}
                r={4}
                fill={color.action}
              />
            </Svg>
          </View>
          <View style={[ui.row, { justifyContent: "space-between" }]}>
            {series.map(({ date }, i) =>
              i === 0 ||
              i === series.length - 1 ||
              (fontScale <= 1.3 && i === 3 && series.length >= 6) ? (
                <Text key={date} style={ui.body}>
                  {fmt.format(new Date(date))}
                </Text>
              ) : null,
            )}
          </View>
        </>
      )}
    </Card>
  );
}
const w = StyleSheet.create({
  tabs: { ...ui.row, gap: 2, backgroundColor: color.sand, padding: 3, borderRadius: 16 },
  vertical: { flexDirection: "column", alignItems: "stretch" },
  selected: { backgroundColor: color.coffee },
  hero: {
    backgroundColor: color.coffee,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
    overflow: "hidden",
  },
  scene: { position: "absolute", top: 0, left: 0, right: 0, height: 116 },
  amount: { alignItems: "flex-start", minHeight: 75, paddingTop: 7 },
  light: { color: color.cream },
  pair: { ...ui.row, paddingTop: 8, borderTopWidth: 1, borderColor: "#A68768" },
  column: { alignItems: "flex-start", flexGrow: 1, flexShrink: 1 },
  legend: { ...ui.row, paddingVertical: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  full: { width: "100%" },
  shrink: { flexShrink: 1 },
});
