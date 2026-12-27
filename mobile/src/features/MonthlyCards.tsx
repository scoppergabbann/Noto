import { useRestoredState } from "../ui/resume";
import { useMemo, useState } from "react";
import { Text, View, StyleSheet } from "react-native";
import type { Signal } from "../data/monthlySignals";
import { portfolioEnabled } from "../data/portfolio";
import { Button, Card } from "../ui/components";
import { Icon, type SymbolName } from "../ui/Art";
import { locale } from "../ui/copy";
import { color, font, iconTone, radius, space, ui } from "../ui/theme";
import { activityTarget, categoryOf } from "./Activity";
import type { Context } from "./Insights";
import { Line } from "./WalletParts";
import { signalText } from "./SignalText";

function Score({ ctx }: { ctx: Context }) {
  const id = ctx.language === "id";
  const { readHealth } = ctx;
  const result = useMemo(() => readHealth(), [readHealth]);
  const [open, setOpen] = useRestoredState("Insights.scoreOpen", false);
  const { score, level, components, change } = result;
  const names = {
    savings: ctx.t.savingRate,
    budget: id ? "Kepatuhan anggaran" : "Budget adherence",
    debt: id ? "Beban cicilan" : "Debt payments",
    emergency: ctx.t.emergency,
    flow: ctx.t.cashFlow,
  };
  const missing = {
    history: id
      ? "Riwayat sejak awal bulan hingga minimal tanggal 7"
      : "Records from the start of the month through at least day 7",
    income: id ? "Pemasukan bulan ini" : "Income for this month",
    expenses: id ? "Beban bulanan positif" : "Positive monthly expenses",
    budget: id ? "Minimal satu batas anggaran" : "At least one budget limit",
    expenseBaseline: id
      ? "Beban satu bulan penuh sebelumnya"
      : "Expenses for the full previous month",
  };
  const labels = {
    healthy: id ? "Sehat" : "Healthy",
    fair: id ? "Cukup" : "Fair",
    attention: id ? "Perlu perhatian" : "Needs attention",
  };
  const tint =
    level === "healthy" ? color.positive : level === "fair" ? color.action : color.negative;
  return (
    <Card compact>
      {score === null ? (
        <>
          <Button
            style={ui.row}
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen(!open)}
          >
            <View style={[styles.icon, { backgroundColor: iconTone.amber.surface }]}>
              <Icon name="info" size={18} tint={iconTone.amber.ink} />
            </View>
            <View style={ui.grow}>
              <Text style={ui.label}>{id ? "Kesehatan keuangan" : "Financial health"}</Text>
              <Text style={styles.note}>{id ? "Data belum cukup" : "Not enough data"}</Text>
            </View>
            <Icon name={open ? "down" : "next"} size={16} />
          </Button>
          {open && (
            <View style={styles.details}>
              <Text style={ui.label}>
                {id ? "Yang diperlukan untuk skor" : "Needed for your score"}
              </Text>
              {result.missing.map((k) => (
                <Text key={k} style={styles.note}>
                  • {missing[k]}
                </Text>
              ))}
            </View>
          )}
        </>
      ) : (
        <>
          <Text style={ui.heading}>{id ? "Kesehatan keuangan" : "Financial health"}</Text>
          <View style={styles.between}>
            <Text style={styles.score} testID="financial-score">
              {score}
              <Text style={ui.body}> / 100</Text>
            </Text>
            <Text style={[ui.label, { color: tint }]}>{labels[level]}</Text>
          </View>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={id ? "Skor keuangan" : "Financial score"}
            accessibilityValue={{ min: 0, max: 100, now: score }}
            style={styles.track}
          >
            <View style={{ height: 8, width: `${score}%`, backgroundColor: tint }} />
          </View>
          {result.provisional && (
            <Text style={styles.note}>
              {(id ? "Skor sementara hingga " : "Provisional through ") + ctx.date(result.asOf)}
            </Text>
          )}
          {change !== null && (
            <Text style={ui.body}>
              {change === 0
                ? id
                  ? "Sama dengan bulan lalu"
                  : "Unchanged from last month"
                : (change > 0 ? "+" : "") +
                  change +
                  (id ? " poin dibanding bulan lalu" : " points from last month")}
            </Text>
          )}
          {result.overdue && (
            <Text style={[ui.label, { color: color.negative }]}>
              {id ? "Ada tagihan yang sudah lewat jatuh tempo." : "You have overdue bills."}
            </Text>
          )}
          <Button
            style={styles.between}
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen(!open)}
          >
            <Text style={ui.link}>{id ? "Rincian skor" : "Score breakdown"}</Text>
            <Icon name={open ? "down" : "next"} size={16} />
          </Button>
          {open && (
            <>
              {components.map((c) => (
                <View key={c.key} style={styles.between}>
                  <View style={ui.grow}>
                    <Text style={ui.body}>{names[c.key]}</Text>
                    <Text style={styles.note}>
                      {c.key === "emergency"
                        ? new Intl.NumberFormat(locale[ctx.language], {
                            maximumFractionDigits: 1,
                          }).format(c.value) + (id ? " bulan" : " months")
                        : ctx.ratio(c.value)}
                    </Text>
                  </View>
                  <Text style={ui.label}>
                    {c.points} / {c.weight}
                  </Text>
                </View>
              ))}
              {result.provisional && (
                <Text style={styles.note}>
                  {(id ? "Acuan dana darurat · " : "Emergency fund baseline · ") +
                    result.baselineMonth}
                </Text>
              )}
              <Text style={styles.note}>
                {id
                  ? "Skor memakai catatanmu. Poin penuh untuk tabungan 20%, anggaran yang dipatuhi, tanpa cicilan, dana darurat 3 bulan dan arus kas tidak negatif."
                  : "Based on your records. Full points for 20% savings, spending within budget, no debt payments, three months of emergency funds and nonnegative cash flow."}
              </Text>
            </>
          )}
        </>
      )}
    </Card>
  );
}

function appearance(s: Signal): [SymbolName, keyof typeof iconTone] {
  switch (s.kind) {
    case "overdue":
    case "overBudget":
    case "shortfall":
      return ["payment", "peach"];
    case "dueSoon":
      return ["calendar", "amber"];
    case "weekday":
    case "weekend":
    case "fridayGiving":
      return ["calendar", "teal"];
    case "unbudgeted":
    case "debtPayments":
      return ["wallet", "amber"];
    case "categoryChange":
    case "expenseChange":
      return ["expense", s.amount > 0 ? "peach" : "mint"];
    case "stocks":
    case "gold":
    case "dividends":
    case "goldResult":
    case "stockResult":
    case "netWorth":
      return ["investment", s.amount < 0 ? "peach" : "teal"];
    case "savingRate":
    case "emergency":
    case "incomeChange":
      return ["income", s.amount < 0 ? "peach" : "mint"];
    default:
      return ["transfer", s.amount < 0 ? "peach" : "blue"];
  }
}

function Sources({
  ctx,
  item,
  comparison,
}: {
  ctx: Context;
  item: Signal;
  comparison: ReturnType<Context["readSignals"]>["comparison"];
}) {
  const { show, activity, book, t, date, money } = ctx;
  const id = ctx.language === "id";
  const [limit, setLimit] = useState(5);
  const selected = new Set(item.ids);
  const rows = new Map(activity.rows.map((row) => [row.id, row]));
  const sources = book.events
    .filter(
      (e) =>
        selected.has(e.id) &&
        e.currency === ctx.report.currency &&
        e.date <= ctx.report.asOf &&
        (portfolioEnabled() || !(e.kind === "stock" || e.kind === "gold")),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const compare = ["expenseChange", "incomeChange", "categoryChange"].includes(item.kind);
  const budget = item.kind === "unbudgeted" || item.kind === "overBudget";
  return (
    <View style={styles.details} testID="signal-detail">
      {compare && comparison && (
        <Text style={styles.note}>
          {(id ? "Dari awal bulan hingga " : "Month to date through ") +
            date(comparison.through) +
            (id ? " dibanding hingga " : " vs. through ") +
            date(comparison.previousThrough)}
        </Text>
      )}
      {item.previous !== undefined && (
        <Text style={ui.label}>
          {(id ? "Nilai sebelumnya · " : "Previous value · ") + money(item.previous)}
        </Text>
      )}
      {item.categories && (
        <Text style={ui.body}>{item.categories.map(ctx.category).join(" · ")}</Text>
      )}
      {budget && (
        <Button
          onPress={() =>
            show({ wallet: "budgets", month: ctx.report.month, currency: ctx.report.currency })
          }
        >
          <Text style={ui.link}>{id ? "Buka anggaran" : "Open budgets"}</Text>
        </Button>
      )}
      {item.kind === "fridayGiving" && (
        <Text style={styles.note}>
          {id
            ? "Berdasarkan tag infak atau infaq pada hari Jumat."
            : "Based on Friday transactions tagged infak or infaq."}
        </Text>
      )}
      {item.kind === "projection" && (
        <Text style={styles.note}>
          {id
            ? "Rata-rata beban per hari dikalikan jumlah hari dalam bulan ini."
            : "Daily expenses so far multiplied by the number of days this month."}
        </Text>
      )}
      {item.kind === "savingRate" && (
        <Text style={styles.note}>
          {id
            ? "Pemasukan dikurangi beban bulanan, lalu dibagi pemasukan."
            : "Income minus monthly expenses, divided by income."}
        </Text>
      )}
      {item.kind === "weekend" && (
        <Text style={styles.note}>
          {id
            ? "Rata-rata per hari termasuk hari tanpa belanja."
            : "Daily averages include days with no purchases."}
        </Text>
      )}
      {sources.length > 0 && (
        <Text style={styles.note}>
          {id ? "Catatan terkait · nominal asli" : "Related entries · original amounts"}
        </Text>
      )}
      {sources.slice(0, limit).map((e) => {
        const row = rows.get(e.id);
        const target = row ? activityTarget(row) : null;
        const label =
          e.merchant ||
          (row
            ? t[categoryOf(row.event) ?? row.event.kind]
            : e.kind === "allocation"
              ? t.allocation
              : e.kind === "debt"
                ? t.debt
                : e.kind === "stock"
                  ? e.ticker
                  : e.kind === "gold"
                    ? t.gold
                    : e.kind === "opening"
                      ? t.opening
                      : e.kind === "adjustment"
                        ? id
                          ? "Koreksi saldo"
                          : "Balance adjustment"
                        : id
                          ? "Kurs"
                          : "Exchange rate");
        return (
          <Line
            key={e.id}
            label={label}
            hint={date(e.date)}
            value={money(e.amount)}
            onPress={
              target
                ? () => show(target)
                : e.kind === "debt"
                  ? () => show({ credit: "detail", id: e.id, currency: e.currency })
                  : e.kind === "allocation"
                    ? () => show({ wallet: "goals", currency: e.currency })
                    : undefined
            }
          />
        );
      })}
      {sources.length > limit && (
        <Button onPress={() => setLimit(limit + 5)}>
          <Text style={ui.link}>{id ? "Tampilkan lagi" : "Show more entries"}</Text>
        </Button>
      )}
    </View>
  );
}

export function MonthlyCards({ ctx }: { ctx: Context }) {
  const id = ctx.language === "id";
  const { readSignals } = ctx;
  const result = useMemo(() => readSignals(), [readSignals]);
  const [all, toggle] = useRestoredState("Insights.allSignals", false);
  const [active, select] = useState<string | null>(null);
  const month = new Intl.DateTimeFormat(locale[ctx.language], {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(result.month + "-01"));
  const merchants = useMemo(
    () => new Map(ctx.book.events.map((e) => [e.id, e.merchant])),
    [ctx.book],
  );
  return (
    <View style={{ gap: space.md }}>
      {ctx.series.length > 1 && (
        <Text style={styles.note}>{(id ? "Ringkasan · " : "Summary · ") + month}</Text>
      )}
      <Score ctx={ctx} />
      {result.all.length > 0 && (
        <Card compact>
          <Text style={ui.heading}>
            {result.month === ctx.day.slice(0, 7)
              ? id
                ? "Insight bulan ini"
                : "Monthly insights"
              : id
                ? "Insight bulanan"
                : "Monthly insights"}
          </Text>
          {(all ? result.all : result.top).map((item) => {
            const key = item.kind + "-" + (item.category ?? "");
            const open = active === key;
            const [name, tone] = appearance(item);
            const [lead, body] = signalText(
              item,
              ctx,
              item.kind === "merchant"
                ? item.ids.map((k) => merchants.get(k)).find(Boolean)
                : undefined,
            );
            return (
              <View key={key} style={styles.tile}>
                <Button
                  testID={"signal-" + item.kind}
                  accessibilityState={{ expanded: open }}
                  accessibilityLabel={lead + " " + body}
                  style={styles.row}
                  onPress={() => select(open ? null : key)}
                >
                  <View style={[styles.icon, { backgroundColor: iconTone[tone].surface }]}>
                    <Icon name={name} tint={iconTone[tone].ink} size={18} />
                  </View>
                  <View style={ui.grow}>
                    <Text style={ui.label}>{lead}</Text>
                    <Text style={styles.note}>{body}</Text>
                  </View>
                  <Icon name={open ? "down" : "next"} size={14} tint={color.muted} />
                </Button>
                {open && <Sources ctx={ctx} item={item} comparison={result.comparison} />}
              </View>
            );
          })}
          {result.all.length > 5 && (
            <Button
              onPress={() => {
                select(null);
                toggle(!all);
              }}
              accessibilityState={{ expanded: all }}
            >
              <Text style={ui.link}>
                {all
                  ? id
                    ? "Tampilkan lebih sedikit"
                    : "Show fewer insights"
                  : id
                    ? "Lihat semua insight"
                    : "View all insights"}
              </Text>
            </Button>
          )}
        </Card>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  score: { fontFamily: font.number, fontSize: 34, color: color.coffee },
  between: { ...ui.row, justifyContent: "space-between", flexWrap: "wrap" },
  track: { height: 8, borderRadius: 4, backgroundColor: color.line, overflow: "hidden" },
  note: { ...ui.body, fontSize: 13 },
  tile: { borderBottomColor: color.line, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { ...ui.row, paddingVertical: space.sm, gap: space.md },
  icon: { ...ui.center, width: 34, height: 34, borderRadius: 12 },
  details: {
    padding: space.md,
    gap: space.sm,
    backgroundColor: color.canvas,
    borderRadius: radius.key,
  },
});
