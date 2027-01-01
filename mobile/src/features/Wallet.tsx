import {customKey} from "../../../shared/finance";
import { useRestoredState } from "../ui/resume";
import { portfolioEnabled } from "../data/portfolio";
import { useMemo } from "react";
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
import { BalanceGuard, Button, Page, Card, ProtectedAmount } from "../ui/components";
import { WalletArches } from "../ui/PortfolioArt";
import { Icon } from "../ui/Art";
import { color, radius, shadow, space, ui } from "../ui/theme";
import { Line, useWallet, type Totals } from "./WalletParts";
import { CreditList } from "./Credit";

const tabs = ["overview", "assets", "liabilities"] as const;
const palette = [
  "#764428",
  "#D69245",
  "#889969",
  "#AB6042",
  "#5B7768",
  "#C9A17B",
  "#83553B",
  "#BD8A27",
];
export function Wallet() {
  const { totals } = useAccess();
  return totals ? <Content totals={totals} /> : null;
}
function Content({ totals }: { totals: Totals }) {
  const { currency, setCurrency } = useDemo();
  const { lock, balancesHidden, setBalancesHidden } = useAccess();
  const [tab, setTab] = useRestoredState<(typeof tabs)[number]>("Wallet.tab", "overview");
  const [archived, setArchived] = useRestoredState("Wallet.archived", false);
  const { accounts, summary: s, book, day, money, t, show, language } = useWallet(totals, currency);
  const { fontScale, width } = useWindowDimensions();
  const compact = width / fontScale < 282;
  const maxPairLen = Math.max(money(s.assets).length, money(s.debt).length);
  // Page and card margins consume 64 dp, then each column has 12 dp for spacing.
  const columnWidth = (Math.min(width, 620) - 64) / 2 - 12;
  const stackPair =
    width / fontScale < 268 || fontScale >= 1.65 || columnWidth < maxPairLen * fontScale * 7.2;
  const overview = tab === "overview";
  const active = accounts.filter((a) => !a.archived);
  const past = accounts.filter((a) => a.archived);
  const groups = accountTypes.map((type) => ({
    type,
    total: accounts.filter((a) => a.type === type).reduce((n, a) => n + s.balances.get(a.id)!, 0),
  }));
  const mix = [
    ...groups,
    { type: "stock" as const, total: s.stocks.value },
    { type: "gold" as const, total: s.gold.pricedValue },
    { type: "receivable" as const, total: s.receivable },
  ].filter((g) => g.total !== 0);
  const hasInvestments =
    currency === "IDR" || portfolioEnabled() || s.stocks.positions.some((p) => p.units);
  const title = overview ? t.netWorth : tab === "assets" ? t.allAssets : t.allDebts;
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
          label={t[customKey(b.category)?b.category:budgetCategories.find((k) => k === b.category) ?? "other"]}
          hint={t.left}
          value={money(s.remainingBudget.get(b.category)!)}
          warn={s.remainingBudget.get(b.category)! < 0}
          onPress={() => show({ wallet: "budget", id: b.category, currency })}
        />
      ))}
    </Card>
  );
  if (balancesHidden) return <Page title={t.wallet}><BalanceGuard /></Page>;
  return (
    <Page
      pageKey="Wallet"
      title={t.wallet}
      actions={
        <>
          <Button accessibilityLabel={t.lockNow} onPress={lock}><Icon name="lock" size={18}/></Button>
          <Button accessibilityLabel={t.maskLaunch} onPress={() => setBalancesHidden(true)}>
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
            style={[!compact && ui.grow, tab === key && w.tabActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === key }}
            onPress={() => setTab(key)}
          >
            <Text style={[ui.label, w.tabLabel, tab !== key && w.inactive]}>{t[key]}</Text>
          </Button>
        ))}
      </View>
      <View style={w.hero}>
        <View style={w.heroBody}>
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              (compact ||
                fontScale > 1.2 ||
                money(overview ? s.netWorth : tab === "assets" ? s.assets : s.debt).length > 13) &&
                w.dim,
            ]}
          >
            <WalletArches />
          </View>
          <Text style={[ui.label, w.light]}>{title}</Text>
          {tab !== "liabilities" && s.partialValuation && (
            <Text style={[ui.body, w.light]}>{t.partialGold}</Text>
          )}
          <ProtectedAmount
            visible
            hero
            light
            minor={overview ? s.netWorth : tab === "assets" ? s.assets : s.debt}
            currency={currency}
          />
        </View>
        {overview && (
          <View style={[w.pair, stackPair && w.pairVertical]}>
            {(["assets", "liabilities"] as const).map((k, index) => (
              <Button
                key={k}
                style={[
                  w.column,
                  stackPair ? w.columnVertical : w.columnHalf,
                  !stackPair && index === 0 && w.columnLeft,
                  index === 1 && (stackPair ? w.dividerTop : w.columnRight),
                ]}
                onPress={() => setTab(k)}
              >
                <Text style={[ui.body, w.light, w.caption]}>{t[k]}</Text>
                <Text
                  style={[ui.amount, w.light, w.pairAmount]}
                  numberOfLines={stackPair ? undefined : 1}
                  adjustsFontSizeToFit={!stackPair}
                  minimumFontScale={0.62}
                >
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
          {!s.partialValuation && mix.length > 0 && (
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
            <View style={w.heading}>
              <Text style={[ui.heading, w.shrink]}>{t.myAssets}</Text>
              <Button style={w.add} onPress={() => show({ wallet: "open", currency })}>
                <Icon name="plus" size={15} tint={color.action} />
                <Text style={ui.link}>{t.newAccount}</Text>
              </Button>
            </View>
            {!active.length && <Text style={ui.body}>{t.noAccounts}</Text>}
            {[...active, ...(archived ? past : [])].map((a) => (
              <View key={a.id} style={w.assetRow}>
                <Line
                  icon={
                    a.type === "ewallet"
                      ? "wallet"
                      : a.type === "rdn"
                        ? "investment"
                        : (a.type ?? "bank")
                  }
                  label={a.name}
                  hint={
                    a.archived
                      ? t.archived
                      : a.name === t[a.type ?? "bank"]
                        ? undefined
                        : t[a.type ?? "bank"]
                  }
                  value={money(s.balances.get(a.id)!)}
                  onPress={() => show({ wallet: "account", currency, id: a.id })}
                />
              </View>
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
          </Card>
          {hasInvestments && (
            <Card>
              <Text style={ui.heading}>{t.investments}</Text>
              <Line
                icon="investment"
                label={t.stock}
                value={s.stocks.positions.length ? money(s.stocks.value) : undefined}
                hint={
                  s.stocks.positions.some((p) => p.units && !p.priced) ? t.partialStock : undefined
                }
                onPress={
                  portfolioEnabled()
                    ? () => show({ stock: "overview", currency })
                    : currency === "IDR"
                      ? () => show("idx")
                      : undefined
                }
              />
              {currency === "IDR" && (
                <Line
                  icon="gold"
                  label={portfolioEnabled() ? t.gold : t.priceGold}
                  value={
                    !s.gold.held.length
                      ? undefined
                      : s.gold.value === null
                        ? t.goldMissing
                        : money(s.gold.value)
                  }
                  onPress={
                    portfolioEnabled()
                      ? () => show({ gold: "overview" })
                      : () => show({ bullion: "" })
                  }
                />
              )}
            </Card>
          )}
          {goals}
        </>
      ) : (
        <>
          <CreditList totals={totals} currency={currency} />
          <Card>
            <Line label={t.commitment} value={money(s.reserveRequired)} />
            <Line label={t.reserve} value={money(s.reserve)} />
            <Line label={t.gap} value={money(s.reserveShortfall)} warn={!!s.reserveShortfall} />
          </Card>
        </>
      )}
    </Page>
  );
}

export function Trend({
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
  const periods = [
    ["weekLabel", "lastWeek", 7],
    ["monthLabel", "lastMonth", 30],
    ["halfLabel", "lastHalf", 6],
  ] as const;
  const [range, setRange] = useRestoredState<7 | 30 | 6>("Wallet.range", 7);
  const monthly = range === 6;
  const series = useMemo(() => {
    const start = book.events
      .filter((e) => e.currency === currency && e.date <= day)
      .map((e) => e.date)
      .sort()[0];
    if (!start) return [];
    const end = new Date(day);
    // Never backfill missing history with zero balances.
    return Array.from({ length: range }, (_, i) => {
      const back = range - i - 1;
      if (!back) return day;
      const instant = monthly
        ? Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1 - back, 0)
        : end.getTime() - back * 86400000;
      return new Date(instant).toISOString().slice(0, 10);
    })
      .filter((d) => d >= start)
      .map((date) => {
        const result = summarize(book, date, currency);
        return { date, value: result.netWorth, partial: result.partialValuation };
      });
  }, [book, currency, day, range, monthly]);
  const values = series.map((v) => v.value);
  const min = Math.min(...values),
    max = Math.max(...values);
  const fmt = new Intl.DateTimeFormat(locale[language], {
    day: monthly ? undefined : "numeric",
    month: "short",
    year: monthly ? "numeric" : undefined,
    timeZone: "UTC",
  });
  const points = values.map(
    (v, i) =>
      4 +
      (i * 292) / Math.max(1, values.length - 1) +
      "," +
      (max === min ? 36 : 70 - (62 * (v - min)) / (max - min)),
  );
  const delta =
    values.length > 1 && values[0] > 0 ? (values.at(-1)! - values[0]) / values[0] : null;
  const change =
    delta === null
      ? null
      : new Intl.NumberFormat(locale[language], {
          style: "percent",
          signDisplay: "exceptZero",
          maximumFractionDigits: 2,
        }).format(delta);
  return (
    <Card>
      <View style={w.heading}>
        <Text style={[ui.heading, w.shrink]}>{t.trend}</Text>
        <View style={w.ranges} accessibilityRole="radiogroup">
          {periods.map(([label, full, n]) => (
            <Button
              key={n}
              accessibilityRole="radio"
              accessibilityLabel={t[full]}
              accessibilityState={{ checked: n === range }}
              onPress={() => setRange(n)}
            >
              <View style={[w.period, n === range && w.selected]}>
                <Text style={[ui.label, w.caption, n === range && w.light]}>{t[label]}</Text>
              </View>
            </Button>
          ))}
        </View>
      </View>
      {series.some((p) => p.partial) ? (
        <Text style={ui.body}>{t.goldTrendGap}</Text>
      ) : series.length < 2 ? (
        <>
          {series.length === 1 && (
            <Text style={ui.label}>{fmt.format(new Date(series[0].date))}</Text>
          )}
          <Text style={ui.body}>{t.noTrend}</Text>
        </>
      ) : (
        <>
          {delta !== null && (
            <Text
              style={[
                ui.label,
                w.caption,
                { color: delta < 0 ? color.negative : delta > 0 ? color.positive : color.muted },
              ]}
            >
              {change} {t.changeSince.replace("{date}", fmt.format(new Date(series[0].date)))}
            </Text>
          )}
          <View
            accessible
            accessibilityLabel={series
              .map((e) => fmt.format(new Date(e.date)) + " " + money(e.value))
              .join(", ")}
          >
            <Svg width="100%" height={68} viewBox="0 0 300 80" preserveAspectRatio="none">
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
              (fontScale <= 1.3 && i === Math.floor(series.length / 2) && series.length >= 5) ? (
                <Text key={date} style={[ui.body, w.caption, w.shrink]}>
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
  tabs: { ...ui.row, gap: 2, backgroundColor: color.line, padding: space.xs, borderRadius: 18 },
  tabActive: { backgroundColor: color.paper, ...shadow },
  tabLabel: { fontSize: 13, textAlign: "center" },
  inactive: { color: color.muted },
  vertical: { flexDirection: "column", alignItems: "stretch" },
  selected: { backgroundColor: color.coffee },
  hero: { backgroundColor: color.coffee, borderRadius: radius.card, overflow: "hidden" },
  heroBody: {
    minHeight: 105,
    paddingHorizontal: 16,
    paddingVertical: space.lg,
    justifyContent: "center",
    gap: 2,
  },
  dim: { opacity: 0.28 },
  light: { color: color.cream },
  pair: {
    flexDirection: "row",
    flexWrap: "nowrap",
    alignItems: "stretch",
    marginHorizontal: 16,
    paddingVertical: space.md,
    borderTopWidth: 1,
    borderColor: "#A68768",
  },
  pairVertical: {
    flexDirection: "column",
  },
  column: {
    alignItems: "flex-start",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 4,
    minHeight: 48,
  },
  columnHalf: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  columnLeft: {
    paddingRight: 12,
  },
  columnVertical: {
    width: "100%",
  },
  columnRight: {
    alignItems: "flex-end",
    paddingLeft: space.sm,
  },
  dividerTop: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "#A68768",
    paddingTop: 6,
    marginTop: 2,
  },
  caption: { fontSize: 12 },
  pairAmount: { fontSize: 15, maxWidth: "100%" },
  heading: { ...ui.row, justifyContent: "space-between", flexWrap: "wrap", rowGap: 0 },
  add: { ...ui.row, gap: 4 },
  assetRow: { paddingVertical: 2 },
  ranges: { flexDirection: "row", flexWrap: "wrap" },
  period: { minWidth: 42, minHeight: 28, ...ui.center, borderRadius: 9, paddingHorizontal: 5 },
  legend: { ...ui.row, paddingVertical: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  full: { width: "100%" },
  shrink: { flexShrink: 1 },
});
