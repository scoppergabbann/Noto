import { portfolioEnabled } from "../data/portfolio";
import { useMemo, useState } from "react";
import { Text, View, StyleSheet, useWindowDimensions } from "react-native";
import Svg, { Circle } from "react-native-svg";
import {
  annualInsights,
  budgetCategories,
  monthlyInsights,
  type Contribution,
  type Metric,
  type MonthlyReport,
} from "../../../shared/finance";
import { useDemo } from "../ui/session";
import { useAccess } from "../ui/access";
import { Card, Page, Button } from "../ui/components";
import { displayDate, locale } from "../ui/copy";
import { color, ui } from "../ui/theme";
import { Analysis } from "../ui/PortfolioArt";
import { Icon } from "../ui/Art";
import { Action, Line, type Totals, useWallet } from "./WalletParts";
import { Trend } from "./Wallet";
import { Calendar, activityTarget, categoryOf } from "./Activity";

const metrics = ["actualSpending", "monthlyExpense", "cashFlow"] as const;
const tabs = ["cashFlow", "spending", "health"] as const;
const palette = [
  color.caramel,
  color.progress,
  color.gold,
  color.coffee,
  color.green,
  color.terracotta,
];
function useReport(totals: Totals, month: string) {
  const { currency } = useDemo();
  const wallet = useWallet(totals, currency);
  const { book, day, language, t } = wallet;
  const report = useMemo(
    () => monthlyInsights(book, month, day, currency),
    [book, month, day, currency],
  );
  const percent = new Intl.NumberFormat(locale[language], {
    style: "percent",
    maximumFractionDigits: 1,
  });
  const date = (value: string) => displayDate(value, language);
  const ratio = (n: number | null) => (n === null ? "—" : percent.format(n));
  const category = (key: string) => t[budgetCategories.find((k) => k === key) ?? "other"];
  return { ...wallet, report, date, ratio, category, activity: totals.activity };
}
type Context = ReturnType<typeof useReport>;

export function Insights() {
  const { totals } = useAccess();
  return totals ? <Content totals={totals} /> : null;
}
function Content({ totals }: { totals: Totals }) {
  const { lock } = useAccess();
  const { currency, setCurrency } = useDemo();
  const { width, fontScale } = useWindowDimensions();
  const current = totals.day.slice(0, 7);
  const [month, setMonth] = useState(current);
  const [metric, select] = useState<Metric>("cashFlow");
  const [health, setHealth] = useState(false);
  const [spend, setSpend] = useState<Exclude<Metric, "cashFlow">>("actualSpending");
  const ctx = useReport(totals, month);
  const { t, language, report: r, money, date } = ctx;
  const tab = health ? "health" : metric === "cashFlow" ? "cashFlow" : "spending";
  const first = new Date(month + "-01");
  function jump(step: number) {
    const d = new Date(first);
    d.setUTCMonth(first.getUTCMonth() + step);
    setMonth(d.toISOString().slice(0, 7));
  }
  function choose(key: Metric) {
    select(key);
    if (key !== "cashFlow") setSpend(key);
    setHealth(false);
  }
  return (
    <Page
      title={t.insights}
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
      <View style={s.between}>
        <Button
          accessibilityLabel={t.previousMonth}
          onPress={() => jump(-1)}
          disabled={month === "1000-01"}
        >
          <Icon name="back" />
        </Button>
        <Text style={[ui.heading, s.shrink]}>
          {new Intl.DateTimeFormat(locale[language], {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }).format(first)}
        </Text>
        <Button
          accessibilityLabel={t.nextMonth}
          disabled={month >= current}
          onPress={() => jump(1)}
        >
          <Icon name="next" tint={month >= current ? "#AE9888" : color.ink} />
        </Button>
      </View>
      <View style={[s.tabs, width / fontScale < 282 && s.stack]}>
        {tabs.map((key) => (
          <Button
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === key }}
            style={[width / fontScale >= 282 && ui.grow, tab === key && s.active]}
            onPress={() =>
              key === "health" ? setHealth(true) : choose(key === "spending" ? spend : "cashFlow")
            }
          >
            <Text style={[ui.label, s.center, tab === key && s.light]}>{t[key]}</Text>
          </Button>
        ))}
      </View>
      <View style={s.hero}>
        {metrics.map((key) => (
          <Button
            key={key}
            accessibilityRole="radio"
            accessibilityLabel={t[key]}
            accessibilityValue={{ text: r.from ? money(r[key]) : "—" }}
            accessibilityHint={t.metricHelp}
            accessibilityState={{ checked: !health && metric === key }}
            style={[s.metric, !health && metric === key && s.selected]}
            onPress={() => choose(key)}
          >
            <Text style={[ui.label, s.light, !health && metric === key && s.gold]}>{t[key]}</Text>
            <Text style={[ui.amount, s.light, s.right]}>{r.from ? money(r[key]) : "—"}</Text>
          </Button>
        ))}
        {r.from && (
          <View style={[s.footer, width / fontScale >= 350 && { paddingRight: 70 }]}>
            {width / fontScale >= 350 && (
              <View
                pointerEvents="none"
                importantForAccessibility="no-hide-descendants"
                style={{ position: "absolute", bottom: 0, right: -10, width: 80, height: 52 }}
              >
                <Analysis />
              </View>
            )}
            {(["cashIn", "cashOut"] as const).map((k) => (
              <View key={k} style={s.half}>
                <Text style={s.caption}>{t[k]}</Text>
                <Text style={[ui.amount, s.light]}>{money(r[k])}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
      {r.from ? (
        <View key={month + currency} style={s.block}>
          {r.partial && (
            <Text style={ui.body}>
              {t.partialPeriod} · {date(r.from)} – {date(r.asOf)}
            </Text>
          )}
          {health ? <Health ctx={ctx} /> : <Explore ctx={ctx} key={metric} metric={metric} />}
          <Recap ctx={ctx} />
        </View>
      ) : (
        <Card>
          <Text style={ui.body}>{t.noPeriod}</Text>
        </Card>
      )}
    </Page>
  );
}

function Flow({ ctx, lines }: { ctx: Context; lines: Contribution[] }) {
  const { t, report: r, date, money } = ctx;
  const days = Array.from({ length: Number(r.asOf.slice(-2)) }, (_, i) => ({
    day: r.month + "-" + String(i + 1).padStart(2, "0"),
    in: 0,
    out: 0,
  }));
  for (const line of lines) {
    const d = days[Number(line.date.slice(-2)) - 1];
    if (line.amount > 0) d.in += line.amount;
    else d.out -= line.amount;
  }
  const visible = days.filter((d) => r.from && d.day >= r.from);
  const max = Math.max(1, ...visible.flatMap((d) => [d.in, d.out]));
  const ticks = [0, Math.floor((visible.length - 1) / 2), visible.length - 1];
  return (
    <Card>
      <Text style={ui.heading}>{t.byDay}</Text>
      <View style={s.legend}>
        <Text style={[ui.label, { color: color.positive }]}>● {t.cashIn}</Text>
        <Text style={[ui.label, { color: color.negative }]}>● {t.cashOut}</Text>
      </View>
      {lines.length ? (
        <View
          accessible
          accessibilityLabel={days
            .filter((d) => d.in || d.out)
            .map(
              (d) =>
                date(d.day) +
                " " +
                t.cashIn +
                " " +
                money(d.in) +
                " " +
                t.cashOut +
                " " +
                money(d.out),
            )
            .join(", ")}
        >
          <View style={ui.row}>
            <View style={{ height: 108, justifyContent: "space-between", maxWidth: "40%" }}>
              <Text style={s.note}>{money(max)}</Text>
              <Text style={s.note}>0</Text>
            </View>
            <View style={ui.grow}>
              <View style={s.bars}>
                <View style={s.midline} />
                {visible.map((d) => (
                  <View key={d.day} style={s.day}>
                    {(["in", "out"] as const).map((k) =>
                      d[k] > 0 ? (
                        <View
                          key={k}
                          style={[
                            s.bar,
                            {
                              height: Math.max(2, (92 * d[k]) / max),
                              backgroundColor: k === "in" ? color.green : color.terracotta,
                            },
                          ]}
                        />
                      ) : null,
                    )}
                  </View>
                ))}
              </View>
              <View style={s.between}>
                {[...new Set(ticks)].map((n) => (
                  <Text key={n} style={ui.body}>
                    {Number(visible[n].day.slice(-2))}
                  </Text>
                ))}
              </View>
            </View>
          </View>
        </View>
      ) : (
        <Text style={ui.body}>{t.noHistory}</Text>
      )}
      <Text style={ui.body}>{t.flowRule}</Text>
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
  const data = r.categories[metric];
  const total = r[metric];
  const ring = total > 0 && data.every((item) => item.amount >= 0);
  const { width, fontScale } = useWindowDimensions();
  const wide = width / fontScale >= 323 && data.every((d) => money(d.amount).length <= 12);
  const len = 2 * Math.PI * 42;

  return (
    <Card>
      <Text style={ui.heading}>
        {t[metric]} · {t.byCategory}
      </Text>
      <View style={wide ? ui.row : s.block}>
        {ring && (
          <View style={{ alignSelf: "center" }}>
            <Svg width={106} height={106} viewBox="0 0 106 106" accessible={false}>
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
                    strokeWidth={18}
                    stroke={palette[i % palette.length]}
                    strokeDasharray={[Math.max(0, len * part - 1), len]}
                    transform={"rotate(" + degrees + " 53 53)"}
                  />
                );
              })}
            </Svg>
          </View>
        )}
        <View style={wide ? ui.grow : undefined}>
          {!data.length && <Text style={ui.body}>{t.noHistory}</Text>}
          {data.map(({ category: key, amount }, i) => (
            <Button
              key={key}
              accessibilityState={{ selected: filter === key }}
              style={[s.legend, filter === key && s.tinted]}
              onPress={() => set(key === filter ? "" : key)}
            >
              <View style={[s.dot, { backgroundColor: palette[i % palette.length] }]} />
              <View style={s.shrink}>
                <Text style={ui.label}>{category(key)}</Text>
                {ring && <Text style={s.note}>{ratio(amount / total)}</Text>}
              </View>
              <Text style={[ui.amount, s.right, { fontSize: 14 }]}>{money(amount)}</Text>
            </Button>
          ))}
        </View>
      </View>
      <Text style={ui.body}>{metric === "actualSpending" ? t.actualRule : t.expenseRule}</Text>
    </Card>
  );
}
function Explore({ ctx, metric }: { ctx: Context; metric: Metric }) {
  const { report: r, t, money, date, show, category, activity } = ctx;
  const [filter, setFilter] = useState("");
  const [selected, select] = useState("");
  const [calendar, setCalendar] = useState(false);
  const [more, setMore] = useState(false);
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
      {metric === "cashFlow" ? (
        <Flow ctx={ctx} lines={lines} />
      ) : (
        <Spending
          ctx={ctx}
          metric={metric}
          filter={filter}
          set={(key) => {
            clear();
            setFilter(key);
          }}
        />
      )}
      <Card compact>
        <View style={s.between}>
          <Text style={[ui.heading, s.shrink]}>{t.traceTitle}</Text>
          <Button
            onPress={() => {
              setCalendar(!calendar);
              select("");
            }}
          >
            <Text style={ui.link}>{calendar ? t.list : t.calendar}</Text>
          </Button>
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
        {!entries.length && <Text style={ui.body}>{t.noHistory}</Text>}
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
        {entries.length > 5 && <Action title={more ? t.less : t.all} run={() => setMore(!more)} />}
      </Card>
      {metric === "cashFlow" ? (
        <Card compact>
          <Text style={ui.heading}>{t.cashIn}</Text>
          <Line label={t.income} value={money(r.income)} />
          <Line label={t.proceeds} value={money(r.investmentIn)} />
          <Line label={t.cashOther} value={money(r.cashIn - r.income - r.investmentIn)} />
          <Text style={ui.heading}>{t.cashOut}</Text>
          <Line label={t.cashOperations} value={money(r.operatingOut)} />
          <Line label={t.debtPayment} value={money(r.debtOut)} />
          <Line label={t.investmentBuys} value={money(r.investmentOut)} />
        </Card>
      ) : (
        <Card compact>
          <Line
            label={t.budgetCompare}
            hint={t.monthlyExpense}
            icon="calendar"
            onPress={() => show({ wallet: "budgets", month: r.month, currency: r.currency })}
          />
          {!r.budgets.length && <Text style={ui.body}>{t.noBudget}</Text>}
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
  );
}

function Health({ ctx }: { ctx: Context }) {
  const { report: r, book, day, t, money, ratio, date, show } = ctx;
  const { currency } = r;
  const [forecast, toggle] = useState(false);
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
        {!r.commitments.length && <Text style={ui.body}>{t.noDebts}</Text>}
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
      <Card>
        <Text style={ui.heading}>{t.alerts}</Text>
        {!r.alerts.length && <Text style={ui.body}>{t.noAlerts}</Text>}
        {r.alerts.map((key) => (
          <Text key={key} style={ui.body}>
            {t[key]}
          </Text>
        ))}
      </Card>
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
        <Text style={ui.body}>{t.noHistory}</Text>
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
  tabs: { ...ui.row, gap: 2, padding: 3, backgroundColor: color.sand, borderRadius: 16 },
  active: { backgroundColor: color.coffee },
  stack: { flexDirection: "column", alignItems: "stretch" },
  light: { color: color.cream },
  gold: { color: "#FFD398" },
  sky: { position: "absolute", top: 4, right: 4, width: 80, height: 52, opacity: 0.2 },
  hero: { borderRadius: 18, backgroundColor: color.coffee, padding: 6, overflow: "hidden" },
  metric: { ...ui.row, flexWrap: "wrap", paddingHorizontal: 10, paddingVertical: 7, rowGap: 2 },
  right: { marginLeft: "auto", maxWidth: "100%", textAlign: "right" },
  selected: { backgroundColor: "rgba(255,207,151,0.14)" },
  footer: {
    ...ui.row,
    flexWrap: "wrap",
    borderTopWidth: 1,
    borderTopColor: "#977258",
    marginHorizontal: 10,
    marginTop: 4,
    paddingTop: 9,
    paddingBottom: 7,
  },
  caption: { ...ui.body, fontSize: 12, color: "#F5DCC6" },
  half: { flexGrow: 1, flexBasis: 105, maxWidth: "100%" },
  block: { gap: 10 },
  legend: { ...ui.row, flexWrap: "wrap", justifyContent: "flex-start", rowGap: 2 },
  bars: {
    flexDirection: "row",
    height: 94,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: color.line,
  },
  midline: {
    position: "absolute",
    top: 46,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: color.line,
  },
  day: { flex: 1, flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: 1 },
  bar: {
    flex: 1,
    maxWidth: 12,
    marginHorizontal: 0.5,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  note: { ...ui.body, fontSize: 12 },
  tinted: { backgroundColor: color.sand },
  dot: { height: 9, width: 9, borderRadius: 5 },
});
