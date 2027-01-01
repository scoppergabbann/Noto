import { MonthlyCards } from "./MonthlyCards";
import { customKey } from "../../../shared/finance";
import { useRestoredState } from "../ui/resume";
import { periodReport } from "../data/period";
import { portfolioEnabled } from "../data/portfolio";
import { useMemo, useState } from "react";
import { Text, View, StyleSheet, useWindowDimensions } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import {
  annualInsights,
  budgetCategories,
  type Metric,
  type MonthlyReport,
} from "../../../shared/finance";
import { useDemo } from "../ui/session";
import { useAccess } from "../ui/access";
import { Card, Page, StatusRow, Button } from "../ui/components";
import { displayDate, locale } from "../ui/copy";
import { color, ui, shadow } from "../ui/theme";
import { Analysis } from "../ui/PortfolioArt";
import { Icon } from "../ui/Art";
import { Action, Line, type Totals, useWallet } from "./WalletParts";
import { Trend } from "./Wallet";
import { Calendar, activityTarget, categoryOf } from "./Activity";

const metrics = ["actualSpending", "monthlyExpense", "cashFlow"] as const;
const palette = ["#975739", "#dda05d", "#63947e", "#9b8abd", color.green, color.terracotta];
function useReport(totals: Totals, month: string, months: 1 | 3 | 6) {
  const { currency } = useDemo();
  const wallet = useWallet(totals, currency);
  const { book, day, language, t } = wallet;
  const { report, series, readSignals, readHealth } = useMemo(
    () => periodReport(book, month, day, currency, months),
    [book, month, day, currency, months],
  );
  const percent = new Intl.NumberFormat(locale[language], {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const date = (value: string) => displayDate(value, language);
  const ratio = (n: number | null) => (n === null ? "—" : percent.format(n));
  const category = (key: string) =>
    t[customKey(key) ? key : (budgetCategories.find((k) => k === key) ?? "other")];
  return {
    ...wallet,
    report,
    series,
    readSignals,
    readHealth,
    date,
    ratio,
    category,
    activity: totals.activity,
  };
}
export type Context = ReturnType<typeof useReport>;

export function Insights() {
  const { totals } = useAccess();
  return totals ? <Content totals={totals} /> : null;
}
function Content({ totals }: { totals: Totals }) {
  const { lock } = useAccess();
  const { currency, setCurrency } = useDemo();
  const { width, fontScale } = useWindowDimensions();
  const current = totals.day.slice(0, 7);
  const [month, setMonth] = useRestoredState("Insights.month", current);
  const [metric, select] = useRestoredState<Metric>("Insights.metric", "cashFlow");
  const [health, setHealth] = useRestoredState("Insights.health", false);
  const [span, setSpan] = useRestoredState<1 | 3 | 6>("Insights.span", 1);
  const ctx = useReport(totals, month, span);
  const multi = ctx.series.length > 1;
  const monthLabel = (v: string) =>
    new Intl.DateTimeFormat(locale[ctx.language], {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(v + "-01"));
  const { t, language, report: r, money, date } = ctx;
  const tight = width / fontScale < 335 || [r.cashIn, r.cashOut].some((n) => money(n).length > 14);
  const first = new Date(month + "-01");
  const [showPeriod, setShowPeriod] = useRestoredState("Insights.showPeriod", false);
  const { balancesHidden: masked, setBalancesHidden: setMasked } = useAccess();
  const periodLabel = multi
    ? monthLabel(ctx.series[0].month) + " – " + monthLabel(month)
    : new Intl.DateTimeFormat(locale[language], {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(first);
  function jump(step: number) {
    const d = new Date(first);
    d.setUTCMonth(first.getUTCMonth() + step);
    setMonth(d.toISOString().slice(0, 7));
  }
  function choose(key: Metric) {
    select(key);
    setHealth(false);
  }
  return (
    <Page
      pageKey="Insights"
      profileButton={false}
      title={t.insights}
      actions={
        <>
          <Button
            testID="insights-period"
            accessibilityState={{ expanded: showPeriod }}
            onPress={() => setShowPeriod(!showPeriod)}
            style={[ui.row, { maxWidth: "48%" }]}
          >
            <Text style={[s.note, s.shrink]}>{periodLabel}</Text>
            <Icon name="down" size={13} />
          </Button>
          <Button
            accessibilityLabel={masked ? t.revealBalances : t.maskLaunch}
            onPress={() => setMasked(!masked)}
            style={{ backgroundColor: color.paper, borderRadius: 16 }}
          >
            <Icon name={masked ? "hidden" : "eye"} tint={color.coffee} size={21} />
          </Button>
        </>
      }
    >
      <View style={{ gap: 8 }}>
        {showPeriod && (
          <View style={s.between}>
            <Button
              accessibilityLabel={t.previousMonth}
              onPress={() => jump(-1)}
              disabled={month === "1000-01"}
            >
              <Icon name="back" />
            </Button>
            <Text style={[ui.label, s.shrink]}>{periodLabel}</Text>
            <Button
              accessibilityLabel={t.nextMonth}
              disabled={month >= current}
              onPress={() => jump(1)}
            >
              <Icon name="next" tint={month >= current ? "#AE9888" : color.ink} />
            </Button>
          </View>
        )}
        <View style={[s.tabs, width / fontScale < 290 && s.stack]}>
          {([1, 3, 6] as const).map((n) => (
            <Button
              key={n}
              accessibilityRole="radio"
              accessibilityState={{ checked: span === n }}
              onPress={() => {
                setSpan(n);
                setHealth(false);
              }}
              style={[width / fontScale >= 290 && ui.grow, span === n && s.active]}
            >
              <Text style={[ui.label, s.center, span !== n && { color: color.muted }]}>
                {n === 1 && month === current
                  ? t.monthNow
                  : n + " " + (language === "id" ? "bulan" : n === 1 ? "month" : "months")}
              </Text>
            </Button>
          ))}
        </View>
      </View>
      {r.from ? (
        <View key={month + currency + span} style={s.block}>
          <View style={s.hero}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Svg width="100%" height="100%" accessible={false}>
                <Defs>
                  <LinearGradient id="insightBg" x1="0%" y1="0%" x2="100%" y2="50%">
                    <Stop offset="0" stopColor="#432e24" />
                    <Stop offset="1" stopColor="#704834" />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#insightBg)" />
              </Svg>
            </View>
            {!tight && (
              <View pointerEvents="none" style={s.sky}>
                <Analysis />
              </View>
            )}
            <Text style={[ui.label, s.light]}>{t.netFlowTitle}</Text>
            <Text
              style={[ui.amount, s.light, { fontSize: tight ? 23 : 28, letterSpacing: -0.8 }]}
              adjustsFontSizeToFit
              numberOfLines={1}
            >
              {masked ? "••••••" : money(r.cashFlow)}
            </Text>
            {!masked && r.cashIn > 0 && (
              <Text style={s.caption}>
                {r.cashFlow < 0
                  ? t.negativeFlow
                  : ctx.ratio(r.cashFlow / r.cashIn) + " " + t.flowShare}
              </Text>
            )}
            <View style={s.footer} testID="cash-summary">
              {(["cashIn", "cashOut"] as const).map((k) => (
                <View key={k} style={ui.grow}>
                  <View style={ui.row}>
                    <View
                      style={[s.dot, { backgroundColor: k === "cashIn" ? "#a7d8bd" : "#f7b786" }]}
                    />
                    <Text style={[s.caption, { flexShrink: 1 }]}>{t[k]}</Text>
                  </View>
                  <Text
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    style={[ui.amount, s.light]}
                  >
                    {masked ? "••••••" : money(r[k])}
                  </Text>
                </View>
              ))}
            </View>
          </View>
          {!masked && (
            <>
              <MonthlyCards ctx={ctx} key={month + currency} />
              <Flow
                ctx={ctx}
                open={(m) => {
                  setSpan(1);
                  setMonth(m);
                }}
              />
              {r.partial && (
                <Text style={s.note}>
                  {t.partialPeriod} ·{" "}
                  {r.from.slice(0, 7) === r.asOf.slice(0, 7)
                    ? Number(r.from.slice(-2))
                    : date(r.from)}
                  –{date(r.asOf)}
                </Text>
              )}
              <Explore ctx={ctx} metric={metric} choose={choose} />
              <Button
                style={s.disclosure}
                accessibilityState={{ expanded: health }}
                onPress={() => {
                  setSpan(1);
                  setHealth(!health);
                }}
              >
                <Text style={ui.link}>
                  {language === "id" ? "Aset dan kewajiban" : "Assets and liabilities"}
                </Text>
                <Icon name={health ? "down" : "next"} />
              </Button>
              {health && <Health ctx={ctx} />}
              {!multi && <Recap ctx={ctx} />}
            </>
          )}
        </View>
      ) : (
        <>
          <Card>
            <StatusRow icon="calendar" text={t.noPeriod} />
          </Card>
          {!masked && <MonthlyCards ctx={ctx} key={month + currency} />}
        </>
      )}
      <Button
        accessibilityLabel={t.currencyView + ", " + currency}
        onPress={() => setCurrency(currency === "IDR" ? "USD" : "IDR")}
      >
        <Text style={ui.link}>
          {t.currencyView} · {currency}
        </Text>
      </Button>
      <Button accessibilityLabel={t.lockNow} onPress={lock} style={ui.row}>
        <Icon name="lock" size={18} />
        <Text style={ui.link}>{t.lockNow}</Text>
      </Button>
    </Page>
  );
}

function Flow({ ctx, open }: { ctx: Context; open: (month: string) => void }) {
  const { t, report: r, series, money, language } = ctx;
  const [outOnly, toggle] = useRestoredState("Insights.outOnly", false);
  const [index, pick] = useRestoredState("Insights.point", -1);
  const { width, fontScale } = useWindowDimensions();
  const multi = series.length > 1;
  const monthFmt = new Intl.DateTimeFormat(locale[language], { month: "short", timeZone: "UTC" });
  const last = Number(r.asOf.slice(-2));
  const points = multi
    ? series.map((m) => ({
        label: monthFmt.format(new Date(m.month + "-01")),
        month: m.month,
        in: m.cashIn,
        out: outOnly ? m.actualSpending : m.cashOut,
        valid: !!m.from,
      }))
    : Array.from({ length: Math.ceil(last / 7) }, (_, i) => ({
        label: i * 7 + 1 + "–" + Math.min(last, i * 7 + 7),
        month: r.month,
        in: 0,
        out: 0,
        valid: !!r.from && Number(r.from.slice(-2)) <= i * 7 + 7,
      }));
  if (!multi)
    for (const line of r.lines) {
      if (line.metric !== (outOnly ? "actualSpending" : "cashFlow")) continue;
      const point = points[Math.floor((Number(line.date.slice(-2)) - 1) / 7)];
      if (outOnly) point.out += line.amount;
      else if (line.amount > 0) point.in += line.amount;
      else point.out -= line.amount;
    }
  const high = Math.max(0, ...points.map((p) => Math.max(outOnly ? 0 : p.in, p.out)));
  const low = Math.min(0, ...points.map((p) => p.out));
  const scale = 100 / Math.max(1, high - low);
  const baseline = -low * scale;
  const active = points[index] ?? points[points.length - 1];
  const colors = { in: "#55917b", out: "#ce814e" };
  const keys = outOnly ? (["out"] as const) : (["in", "out"] as const);
  const labels = { in: t.incoming, out: outOnly ? t.expense : t.outgoing };
  return (
    <Card>
      <View style={[s.between, { flexWrap: "wrap" }]}>
        <Text style={ui.heading}>{outOnly ? t.costTrend : t.flowTrend}</Text>
        <Button
          style={s.tool}
          accessibilityLabel={outOnly ? t.cashFlow : t.expense}
          onPress={() => toggle(!outOnly)}
        >
          <Icon name="transfer" size={16} tint={color.action} />
          <Text style={ui.link}>{outOnly ? t.cashFlow : t.expense}</Text>
        </Button>
      </View>
      <View style={s.legend}>
        {keys.map((k) => (
          <View key={k} style={ui.row}>
            <View style={[s.dot, { backgroundColor: colors[k] }]} />
            <Text style={s.note}>
              {k === "in" ? t.cashIn : outOnly ? t.actualSpending : t.cashOut}
            </Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 2 }}>
        {low < 0 && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 109 - baseline,
              height: 1,
              backgroundColor: color.muted,
              zIndex: 1,
            }}
          />
        )}
        {points.map((p, i) => (
          <Button
            key={i}
            accessibilityLabel={multi ? p.label + " " + p.month.slice(0, 4) : p.label}
            accessibilityValue={{ text: keys.map((k) => labels[k] + " " + money(p[k])).join(", ") }}
            accessibilityState={{ selected: active === p }}
            disabled={!p.valid}
            style={[
              ui.grow,
              { minWidth: 0, justifyContent: "flex-start", paddingVertical: 7 },
              active === p && s.tinted,
            ]}
            onPress={() => pick(i)}
          >
            <View style={{ height: 102, flexDirection: "row", alignItems: "flex-end", gap: 3 }}>
              {keys.map((k) => (
                <View
                  key={k}
                  style={{
                    bottom: p[k] < 0 ? baseline - Math.max(3, -p[k] * scale) : baseline,
                    backgroundColor: colors[k],
                    borderRadius: 6,
                    width: width / fontScale < 340 ? 9 : 13,
                    height: p[k] ? Math.max(3, Math.abs(p[k]) * scale) : 0,
                  }}
                />
              ))}
            </View>
            <Text
              style={[
                s.note,
                s.center,
                active === p && { color: color.action, fontWeight: "bold" },
              ]}
            >
              {p.label}
            </Text>
          </Button>
        ))}
      </View>
      <View
        style={[
          s.between,
          { flexWrap: "wrap", backgroundColor: color.canvas, padding: 12, borderRadius: 16 },
        ]}
        accessibilityLiveRegion="polite"
      >
        {multi ? (
          <Button testID="inspect-month" onPress={() => open(active.month)}>
            <Text style={ui.link}>{active.label}</Text>
            <Icon name="next" size={14} />
          </Button>
        ) : (
          <Text style={ui.label}>{active.label}</Text>
        )}
        {keys.map((k) => (
          <View key={k}>
            <Text style={s.note}>{labels[k]}</Text>
            <Text
              style={[ui.amount, { fontSize: 14, color: k === "in" ? color.positive : color.ink }]}
            >
              {money(active[k])}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
function Spending({
  ctx,
  metric,
  filter,
  set,
}: {
  ctx: Context;
  metric: Exclude<Metric, "cashFlow">;
  filter: string;
  set: (v: string) => void;
}) {
  const { report: r, t, money, category, ratio } = ctx;
  const [expanded, expand] = useRestoredState("Insights.categoriesExpanded", false);
  const data = r.categories[metric];
  const total = r[metric];
  const ring = total > 0 && data.every((item) => item.amount >= 0);
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= 323 && data.every((d) => money(d.amount).length <= 12);
  const len = 2 * Math.PI * 42;
  const focus = data.find((d) => d.category === filter) ?? data[0];
  // Keep an active category visible when collapsing a long legend.
  const visible =
    expanded || data.length <= 3
      ? data
      : data.slice(0, 3).includes(focus)
        ? data.slice(0, 3)
        : [...data.slice(0, 2), focus];

  return (
    <Card>
      <View style={[s.between, { flexWrap: "wrap" }]}>
        <Text style={ui.heading}>{t.expense}</Text>
        <Text style={s.note}>
          {t[metric]} · {t.byCategory}
        </Text>
      </View>
      <View style={wide ? ui.row : s.block}>
        {ring && (
          <View style={{ alignSelf: "center" }}>
            <Svg width={96} height={96} viewBox="0 0 106 106" accessible={false}>
              {data.map(({ category: key, amount }, i) => {
                const part = amount / total;
                const previous = data.slice(0, i).reduce((sum, d) => sum + d.amount, 0);
                const degrees = 360 * (previous / total) - 90;
                return (
                  <Circle
                    key={key}
                    cx={53}
                    cy={53}
                    r={42}
                    fill="none"
                    strokeWidth={key === focus.category ? 18 : 14}
                    onPress={() => set(key === filter ? "" : key)}
                    stroke={palette[i % palette.length]}
                    strokeDasharray={[Math.max(0, len * part - 1), len]}
                    transform={"rotate(" + degrees + " 53 53)"}
                  />
                );
              })}
            </Svg>
            {fontScale < 1.5 && (
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, ui.center]}>
                <Text style={ui.label}>{ratio(focus.amount / total)}</Text>
              </View>
            )}
          </View>
        )}
        <View style={wide ? ui.grow : undefined}>
          {!data.length && <StatusRow icon="calendar" text={t.noHistory} />}
          {visible.map(({ category: key, amount }) => (
            <Button
              key={key}
              accessibilityState={{ selected: filter === key }}
              style={[s.legend, filter === key && s.tinted]}
              onPress={() => set(key === filter ? "" : key)}
            >
              <View
                style={[
                  s.dot,
                  {
                    backgroundColor:
                      palette[data.findIndex((d) => d.category === key) % palette.length],
                  },
                ]}
              />
              <View style={ui.grow}>
                <Text style={ui.label}>{category(key)}</Text>
                <Text style={s.note}>{money(amount)}</Text>
              </View>
              {ring && (
                <Text style={[ui.amount, s.right, { fontSize: 13 }]}>{ratio(amount / total)}</Text>
              )}
            </Button>
          ))}
        </View>
      </View>
      {data.length > 3 && (
        <Button accessibilityState={{ expanded }} onPress={() => expand(!expanded)}>
          <Text style={ui.link}>{expanded ? t.less : t.all + " (" + data.length + ")"}</Text>
        </Button>
      )}
    </Card>
  );
}
function Explore({
  ctx,
  metric,
  choose,
}: {
  ctx: Context;
  metric: Metric;
  choose: (k: Metric) => void;
}) {
  const { report: r, t, money, date, show, category, activity } = ctx;
  const [filter, setFilter] = useRestoredState("Insights.filter", "");
  const [selected, select] = useRestoredState("Insights.selected", "");
  const [calendar, setCalendar] = useRestoredState("Insights.calendar", false);
  const [more, setMore] = useRestoredState("Insights.more", false);
  const [detail, setDetail] = useRestoredState("Insights.detail", false);
  const [help, setHelp] = useState(false);
  const id = ctx.language === "id";
  const lines = r.lines.filter((l) => l.metric === metric);
  const filtered = lines.filter((l) => !filter || filter === l.category);
  const entries = filtered.filter((l) => !selected || l.date === selected).reverse();
  const rows = new Map(activity.rows.map((row) => [row.id, row]));
  function clear() {
    select("");
    setFilter("");
    setMore(false);
  }
  return (
    <>
      <Spending
        ctx={ctx}
        metric={metric === "cashFlow" ? "actualSpending" : metric}
        filter={filter}
        set={(key) => {
          clear();
          if (metric === "cashFlow") choose("actualSpending");
          setFilter(key);
          setDetail(true);
        }}
      />
      <Button
        style={s.disclosure}
        accessibilityState={{ expanded: detail }}
        onPress={() => setDetail(!detail)}
      >
        <Icon name="transfer" tint={color.action} size={18} />
        <Text style={[ui.label, ui.grow]}>
          {id ? "Rincian arus kas dan transaksi" : "Cash flow and transactions"}
        </Text>
        <Icon name={detail ? "down" : "next"} size={16} />
      </Button>
      {detail && (
        <>
          <Card compact>
            <View style={[ui.row, { flexWrap: "wrap", gap: 4 }]}>
              {metrics.map((key) => (
                <Button
                  key={key}
                  accessibilityLabel={t[key]}
                  accessibilityRole="radio"
                  accessibilityValue={{ text: money(r[key]) }}
                  accessibilityState={{ checked: key === metric }}
                  style={[s.metric, metric === key && s.tinted]}
                  onPress={() => {
                    clear();
                    choose(key);
                  }}
                >
                  <Text style={[s.note, { textAlign: "center" }, metric === key && ui.link]}>
                    {t[key]}
                  </Text>
                </Button>
              ))}
            </View>
            <View style={s.between}>
              <Text style={[ui.amount, s.shrink]}>{money(r[metric])}</Text>
              <Button
                accessibilityLabel={id ? "Cara menghitung" : "How it works"}
                accessibilityState={{ expanded: help }}
                onPress={() => setHelp(!help)}
              >
                <Icon name="info" size={19} tint={color.action} />
              </Button>
            </View>
            {help && (
              <Text style={s.note}>
                {metric === "cashFlow"
                  ? t.flowRule
                  : metric === "actualSpending"
                    ? t.actualRule
                    : t.expenseRule}
              </Text>
            )}
            {metric === "cashFlow" && <CashItems ctx={ctx} />}

            <View style={s.between}>
              <Text style={[ui.heading, s.shrink]}>{t.traceTitle}</Text>
              {ctx.series.length === 1 && (
                <Button
                  onPress={() => {
                    setCalendar(!calendar);
                    select("");
                  }}
                >
                  <Text style={ui.link}>{calendar ? t.list : t.calendar}</Text>
                </Button>
              )}
            </View>
            {calendar && (
              <Calendar
                month={r.month}
                end={r.asOf}
                selected={selected}
                select={(d) => select(d === selected ? "" : d)}
                marksFor={(day) =>
                  filtered.filter((l) => l.date === day).map((l) => (l.amount < 0 ? "−" : "+"))
                }
              />
            )}
            {!!(selected || filter) && (
              <Line
                label={[filter && category(filter), selected && date(selected), t.all]
                  .filter(Boolean)
                  .join(" · ")}
                value={money(entries.reduce((n, l) => n + l.amount, 0))}
                onPress={clear}
              />
            )}
            {!entries.length && <StatusRow icon="calendar" text={t.noHistory} />}
            {entries.slice(0, more ? undefined : 5).map((l, i) => {
              const row = rows.get(l.id);
              if (!row) return null;
              const e = row.event;
              const label =
                e.merchant ||
                (e.kind === "stock"
                  ? e.ticker
                  : e.kind === "payment"
                    ? t.debtPayment
                    : t[categoryOf(e) ?? e.kind]);
              const detail = [
                date(l.date),
                metric !== "cashFlow" ? category(l.category) : row.account,
                e.date !== l.date ? t.sourceDate + " " + date(e.date) : null,
              ].filter(Boolean);
              return (
                <Line
                  key={l.id + "-" + i}
                  label={label}
                  hint={detail.join(" · ")}
                  value={money(l.amount)}
                  onPress={activityTarget(row) ? () => show(activityTarget(row)) : undefined}
                />
              );
            })}
            {entries.length > 5 && (
              <Action title={more ? t.less : t.all} run={() => setMore(!more)} />
            )}
          </Card>
          {metric === "cashFlow" || ctx.series.length > 1 ? null : (
            <Card compact>
              <Line
                label={t.budgetCompare}
                hint={t.monthlyExpense}
                icon="calendar"
                onPress={() => show({ wallet: "budgets", month: r.month, currency: r.currency })}
              />
              {!r.budgets.length && <StatusRow icon="wallet" text={t.noBudget} />}
              {r.budgets.map((b) => (
                <Line
                  key={b.category}
                  label={category(b.category)}
                  warn={b.used > b.limit}
                  value={money(b.used) + " / " + money(b.limit)}
                  hint={b.used > b.limit ? t.overBudget : undefined}
                />
              ))}
            </Card>
          )}
        </>
      )}
    </>
  );
}

function CashItems({ ctx }: { ctx: Context }) {
  const { t, money, report: r, language } = ctx;
  const groups: [string, [string, number][]][] = [
    [
      t.cashIn,
      [
        [t.income, r.income],
        [t.proceeds, r.investmentIn],
        [t.cashOther, r.cashIn - r.income - r.investmentIn],
      ],
    ],
    [
      t.cashOut,
      [
        [language === "id" ? "Operasional" : t.cashOperations, r.operatingOut],
        [t.debtPayment, r.debtOut],
        [t.investmentBuys, r.investmentOut],
      ],
    ],
  ];
  return (
    <>
      {groups.map(([title, rows]) => {
        const visible = rows.filter(([, value]) => value !== 0);
        if (!visible.length) return null;
        return (
          <View style={s.cashGroup} key={title}>
            <Text style={ui.label}>{title}</Text>
            {visible.map(([name, value]) => (
              <View style={[s.between, { flexWrap: "wrap" }]} key={name}>
                <Text style={ui.body}>{name}</Text>
                <Text style={ui.label}>{money(value)}</Text>
              </View>
            ))}
          </View>
        );
      })}
    </>
  );
}

function Health({ ctx }: { ctx: Context }) {
  const { report: r, book, day, t, money, ratio, date, show } = ctx;
  const { currency } = r;
  const [forecast, toggle] = useRestoredState("Insights.forecast", false);
  return (
    <>
      <Trend book={book} day={r.asOf} currency={currency} money={money} />
      <Card compact>
        <Line label={t.netWorth} value={money(r.netWorth)} />
        {r.partialValuation && <Text style={ui.body}>{t.goldPartial}</Text>}
        <Line label={t.assets} value={money(r.assets)} />
        <Line label={t.debt} value={money(r.debt)} />
        <Line label={t.ratio} value={ratio(r.debtRatio)} />
        <Line label={t.savingRate} value={ratio(r.savingRate)} />
        <Text style={ui.body}>{t.healthRule}</Text>
        {(r.savingRate === null || r.debtRatio === null) && (
          <Text style={ui.body}>{t.missingRatio}</Text>
        )}
      </Card>
      <Card compact>
        <Text style={ui.heading}>{t.payables}</Text>
        {day !== r.asOf && <Text style={ui.body}>{t.currentLinks}</Text>}
        {!r.commitments.length && <StatusRow icon="wallet" text={t.noDebts} />}
        {r.commitments.map((c) => {
          const event = book.events.find((e) => e.id === c.id);
          return (
            <Line
              key={c.id}
              label={event?.merchant ?? (c.id === "card" ? t.oldDebt : t.debt)}
              value={money(c.balance)}
              warn={c.overdue > 0}
              hint={
                c.overdue
                  ? t.overdueAmount + " " + money(c.overdue)
                  : c.due
                    ? t.due.replace("{date}", date(c.due))
                    : t.unknownDue
              }
              onPress={() => show({ credit: "detail", id: c.id, currency })}
            />
          );
        })}
        {r.cards.map((c) => (
          <Line
            key={c.last4}
            label={t.card + " •••• " + c.last4}
            value={money(c.balance)}
            hint={
              t.printed + " " + money(c.statement) + " · " + t.unbilled + " " + money(c.unbilled)
            }
          />
        ))}
        <Line label={t.gap} value={money(r.reserveShortfall)} warn={r.reserveShortfall > 0} />
        <Action title={forecast ? t.less : t.seeForecast} run={() => toggle(!forecast)} />
        {forecast && (
          <>
            <Text style={ui.body}>{t.forecastHint}</Text>
            {r.forecast.map((m) => (
              <Line key={m.month} label={m.month} value={money(m.amount)} />
            ))}
          </>
        )}
      </Card>
      {portfolioEnabled() && (
        <Card compact>
          <Text style={ui.heading}>{t.investment}</Text>
          {day !== r.asOf && <Text style={ui.body}>{t.currentLinks}</Text>}
          <Line
            label={t.stock}
            value={money(r.stocks)}
            onPress={() => show({ stock: "overview", currency })}
          />
          {currency === "IDR" && (
            <Line
              label={t.gold}
              value={r.gold === null ? "—" : money(r.gold)}
              onPress={() => show({ gold: "overview" })}
            />
          )}
        </Card>
      )}
    </>
  );
}

function Recap({ ctx }: { ctx: Context }) {
  const { report: r, t } = ctx;
  const [view, set] = useState<"month" | "year" | null>(null);
  const year = r.month.slice(0, 4);
  return (
    <>
      <View style={s.legend}>
        <View style={s.half}>
          <Action
            title={t.reviewMonth}
            primary={view === "month"}
            run={() => set(view === "month" ? null : "month")}
          />
        </View>
        <View style={s.half}>
          <Action
            title={"Noto Wrapped " + year}
            primary={view === "year"}
            run={() => set(view === "year" ? null : "year")}
          />
        </View>
      </View>
      {view === "month" && <Monthly ctx={ctx} />}
      {view === "year" && <Wrapped ctx={ctx} year={year} />}
    </>
  );
}
function Figures({
  ctx,
  data,
}: {
  ctx: Context;
  data: Pick<MonthlyReport, Metric | "savingRate" | "cashIn" | "cashOut" | "income">;
}) {
  const { t, money, ratio } = ctx;
  return (
    <>
      {([...metrics, "cashIn", "cashOut", "income"] as const).map((k) => (
        <Line key={k} label={t[k]} value={money(data[k])} />
      ))}
      <Line label={t.savingRate} value={ratio(data.savingRate)} />
      <Text style={ui.body}>{t.rateRule}</Text>
      {data.savingRate === null && <Text style={ui.body}>{t.missingRatio}</Text>}
    </>
  );
}
function Monthly({ ctx }: { ctx: Context }) {
  const { savedMonth, saveMonth } = useAccess();
  const { t, report: r, date } = ctx;
  function read() {
    try {
      return savedMonth(r.month, r.currency);
    } catch {
      return undefined;
    }
  }
  const [saved, set] = useState(read);
  const stale = saved != null && saved !== JSON.stringify(r);
  function save() {
    try {
      set(saveMonth(r.month, r.currency));
    } catch {
      set(undefined);
    }
  }
  return (
    <Card compact>
      <Text style={ui.heading}>
        {t.reviewMonth} · {r.month}
      </Text>
      <Text style={ui.body}>
        {date(r.from!)} – {date(r.asOf)} · {r.currency}
      </Text>
      <Figures ctx={ctx} data={r} />
      {saved !== null && (
        <Text accessibilityLiveRegion="polite" style={ui.body}>
          {saved === undefined ? t.reportFailed : stale ? t.reportChanged : t.savedReport}
        </Text>
      )}
      <Action run={save} title={saved ? t.updateReport : t.saveReport} primary />
    </Card>
  );
}
function Wrapped({ ctx, year }: { ctx: Context; year: string }) {
  const {
    t,
    book,
    report: { currency },
    day,
    date,
    category,
    money,
  } = ctx;
  const y = useMemo(() => annualInsights(book, year, day, currency), [book, year, day, currency]);
  return (
    <Card compact>
      <View style={[s.hero, { padding: 16, gap: 6 }]}>
        <View style={s.sky} pointerEvents="none">
          <Analysis />
        </View>
        <Text style={[ui.heading, s.gold]}>Noto Wrapped {year}</Text>
        <Text style={s.caption}>
          {y.partial ? t.partialPeriod + " · " : ""}
          {date(y.from!)} – {date(y.asOf)} · {currency}
        </Text>
        {y.categories[0]?.amount > 0 && (
          <>
            <Text style={[ui.label, s.light]}>
              {t.largestCategory} · {category(y.categories[0].category)}
            </Text>
            <Text style={[ui.amount, s.light, { fontSize: 22 }]}>
              {money(y.categories[0].amount)}
            </Text>
          </>
        )}
      </View>
      <Figures ctx={ctx} data={y} />
      <Text style={ui.heading}>{t.yearExpenses}</Text>
      {y.categories.length ? (
        y.categories.map((c) => (
          <Line key={c.category} label={category(c.category)} value={money(c.amount)} />
        ))
      ) : (
        <StatusRow icon="calendar" text={t.noHistory} />
      )}
      <Text style={ui.heading}>{t.annualDetail}</Text>
      {y.months.map((m) => (
        <Line key={m.month} label={m.month} value={money(m.cashFlow)} />
      ))}
    </Card>
  );
}

const s = StyleSheet.create({
  between: { ...ui.row, justifyContent: "space-between" },
  shrink: { flexShrink: 1 },
  center: { textAlign: "center" },
  tabs: { ...ui.row, gap: 2, padding: 3, backgroundColor: color.line, borderRadius: 18 },
  active: { ...shadow, backgroundColor: color.paper },
  disclosure: {
    ...ui.row,
    justifyContent: "space-between",
    backgroundColor: color.paper,
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 56,
  },
  metric: { flexGrow: 1, flexBasis: 85, borderRadius: 12, paddingHorizontal: 4 },
  cashGroup: { gap: 8, backgroundColor: color.canvas, padding: 12, borderRadius: 14 },
  tool: { ...ui.row, backgroundColor: color.sand, paddingHorizontal: 12, borderRadius: 14 },
  stack: { flexDirection: "column", alignItems: "stretch" },
  light: { color: color.cream },
  gold: { color: "#FFD398" },
  sky: { position: "absolute", top: -8, right: -14, width: 124, height: 88, opacity: 0.8 },
  hero: {
    borderRadius: 22,
    backgroundColor: color.coffee,
    padding: 18,
    gap: 7,
    overflow: "hidden",
  },
  right: { marginLeft: "auto", maxWidth: "100%", textAlign: "right" },
  footer: {
    ...ui.row,
    alignItems: "flex-start",
    borderTopWidth: 1,
    borderTopColor: "#977258",
    marginTop: 4,
    paddingTop: 9,
    paddingBottom: 0,
  },
  caption: { ...ui.body, fontSize: 12, color: "#F5DCC6" },
  half: { flexGrow: 1, flexBasis: 105, maxWidth: "100%" },
  block: { gap: 20 },
  legend: { ...ui.row, flexWrap: "wrap", justifyContent: "flex-start", rowGap: 2 },
  note: { ...ui.body, fontSize: 12 },
  tinted: { backgroundColor: color.sand, borderRadius: 12 },
  dot: { height: 9, width: 9, borderRadius: 5 },
});
