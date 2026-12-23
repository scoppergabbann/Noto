import { portfolioEnabled } from "../data/portfolio";
import { useState } from "react";
import { View, Text, TextInput, StyleSheet, useWindowDimensions, ScrollView } from "react-native";
import { Button, Card, Page } from "../ui/components";
import { Icon, Sunrise } from "../ui/Art";
import { useDemo, type Panel } from "../ui/session";
import { useAccess } from "../ui/access";
import { formatMoney, locale, type Currency } from "../ui/copy";
import { activityMonth, categories, type Row } from "../data/activity";
import { getCalendarDayKind, getIndonesianHoliday, getMonthHolidays } from "../data/holidays";
import { color, ui, space, radius } from "../ui/theme";

import { budgetCategories, parentCategory } from "../../../shared/finance";
type Transaction = Row["event"];
const kinds = [
  "income",
  "expense",
  "transfer",
  "refund",
  "reimbursement",
  "purchase",
  "payment",
  "stock",
  "gold",
] as const;
const labels = [...budgetCategories, ...categories.income];
export function categoryOf(e: Transaction) {
  const category =
    e.kind === "expense"
      ? e.splits.length === 1
        ? e.splits[0].category
        : undefined
      : "category" in e
        ? e.category
        : undefined;
  return labels.find((c) => c === category);
}
export function symbol(e: Transaction) {
  if (e.kind === "stock" || e.kind === "gold") return "investment";
  if (e.kind === "purchase") return "payment";
  const category = categoryOf(e);
  return (
    (category && parentCategory(category)) ??
    categories.income.find((c) => c === category) ??
    (e.kind === "refund" || e.kind === "reimbursement" ? "income" : e.kind)
  );
}
export function sign(e: Transaction) {
  if (e.kind === "stock" || e.kind === "gold") return e.action === "buy" ? "−" : "+";
  if (e.kind === "payment") return "−";
  if (e.kind === "purchase") return "";
  return e.kind === "transfer" ? "" : e.kind === "expense" ? "−" : "+";
}
export function activityTarget(row: Row): Panel | null {
  const e = row.event;
  if (!portfolioEnabled() && (e.kind === "gold" || e.kind === "stock")) return null;
  return e.kind === "gold"
    ? { gold: "detail", id: e.action === "sell" ? e.reference : e.id }
    : e.kind === "stock"
      ? { stock: "detail", ticker: e.ticker, currency: e.currency }
      : e.kind === "payment" || e.kind === "purchase"
        ? {
            credit: "detail",
            currency: e.currency,
            id: e.kind === "payment" ? e.reference : e.id,
          }
        : { action: "receipt", id: e.id, version: row.version };
}
export function ActivityRow({ row, recent = false }: { row: Row; recent?: boolean }) {
  const { t, show, language } = useDemo();
  const { event: e, account, destination } = row;
  const labels = useAccess().totals?.settings.labels;
  const category = categoryOf(e);
  const { width, fontScale } = useWindowDimensions();
  const subtitle = [
    recent
      ? new Intl.DateTimeFormat(locale[language], {
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        }).format(new Date(e.date))
      : e.time,
    e.kind === "purchase" ? t.purchase : e.merchant ? t[categoryOf(e) ?? e.kind] : null,
    account,
    destination,
  ]
    .filter(Boolean)
    .join(" · ");
  const amount =
    sign(e) +
    formatMoney(
      e.kind === "payment" ? e.amount + (e.fee ?? 0) + (e.interest ?? 0) : e.amount,
      e.currency,
      language,
    );
  const stack = width / fontScale < 270 || amount.length > 17;
  return (
    <Button
      testID={recent ? "recent-row" : "activity-row"}
      style={styles.entry}
      accessibilityRole={activityTarget(row) ? "button" : "text"}
      onPress={activityTarget(row) ? () => show(activityTarget(row)) : undefined}
    >
      <View style={[styles.icon, recent && styles.smallIcon]}>
        <Icon
          name={(category && labels?.[category as keyof typeof labels]?.icon) || symbol(e)}
          size={20}
          tint={color.coffee}
        />
      </View>
      <View style={[ui.row, ui.grow, stack && styles.column]}>
        <View style={stack ? styles.shrink : ui.grow}>
          <Text style={ui.label}>
            {e.kind === "gold"
              ? t[e.action] + " · " + t.gold
              : e.kind === "stock"
                ? t[e.action] + " · " + e.ticker
                : e.kind === "payment"
                  ? t.debtPayment
                  : e.merchant || t[categoryOf(e) ?? e.kind]}
          </Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <Text
          style={[
            styles.value,
            {
              color:
                sign(e) === "+" ? color.positive : sign(e) === "−" ? color.negative : color.ink,
            },
          ]}
        >
          {amount}
        </Text>
      </View>
    </Button>
  );
}

export function Calendar({
  month,
  end,
  marksFor,
  selected,
  select,
}: {
  month: string;
  end: string;
  marksFor: (date: string) => string[];
  selected: string;
  select: (date: string) => void;
}) {
  const { language, t } = useDemo();
  const { width, fontScale } = useWindowDimensions();
  const start = new Date(month + "-01");
  const offset = (start.getUTCDay() + 6) % 7;
  const days = Number(end.slice(-2));
  const weekday = new Intl.DateTimeFormat(locale[language], {
    weekday: fontScale > 1.4 ? "narrow" : "short",
    timeZone: "UTC",
  });
  const full = new Intl.DateTimeFormat(locale[language], { dateStyle: "full", timeZone: "UTC" });
  const monthHolidays = getMonthHolidays(month);
  const selectedHoliday = selected ? getIndonesianHoliday(selected) : undefined;
  return (
    <View style={styles.calendarWrap}>
      <ScrollView
        horizontal
        style={{ marginHorizontal: -4 }}
        contentContainerStyle={styles.calendarContainer}
      >
        <View style={[styles.calendar, { width: Math.max(336, Math.min(width, 620) - 24) }]}>
          {Array.from({ length: 7 }, (_, i) => (
            <Text
              key={i}
              style={[
                styles.cell,
                styles.week,
                i === 4 && styles.friday,
                (i === 5 || i === 6) && styles.weekend,
              ]}
            >
              {weekday.format(new Date(Date.UTC(2027, 0, 4 + i)))}
            </Text>
          ))}
          {Array.from({ length: offset }, (_, i) => (
            <View key={"gap" + i} style={styles.cell} />
          ))}
          {Array.from({ length: days }, (_, i) => {
            const date = month + "-" + String(i + 1).padStart(2, "0");
            const rows = marksFor(date);
            const current = date === selected;
            const marks = new Set(rows);
            const kind = getCalendarDayKind(date);
            const holiday = getIndonesianHoliday(date);
            const labelParts = [
              full.format(new Date(date)),
              holiday ? t.nationalHoliday + ": " + holiday : null,
              t.activity + " " + rows.length,
            ].filter(Boolean);
            return (
              <Button
                key={date}
                testID={"day-" + date}
                accessibilityLabel={labelParts.join(", ")}
                accessibilityState={{ selected: current }}
                onPress={() => select(date)}
                style={[styles.cell, current && styles.day]}
              >
                <Text
                  style={[
                    ui.label,
                    !current && kind === "friday" && styles.friday,
                    !current && kind === "weekend" && styles.weekend,
                    !current && kind === "holiday" && styles.holiday,
                    current && styles.light,
                  ]}
                >
                  {i + 1}
                </Text>
                <View style={styles.marks}>
                  {holiday && !current && <View style={styles.holidayBar} />}
                  {[...marks].map((mark) => (
                    <View
                      key={mark}
                      style={[
                        styles.mark,
                        {
                          backgroundColor: current
                            ? color.cream
                            : mark === "+"
                              ? color.positive
                              : mark === "−"
                                ? color.negative
                                : color.coffee,
                        },
                      ]}
                    />
                  ))}
                </View>
              </Button>
            );
          })}
        </View>
      </ScrollView>
      {selectedHoliday && (
        <Text style={styles.holidayNote}>
          {Number(selected.slice(-2))} · {selectedHoliday}
        </Text>
      )}
      {!selectedHoliday && monthHolidays.length > 0 && (
        <Text style={styles.holidayHint}>
          {monthHolidays.map((h) => Number(h.date.slice(-2)) + " " + h.name).join(" · ")}
        </Text>
      )}
    </View>
  );
}

export function Activity() {
  const { totals } = useAccess();
  if (!totals) return null;
  return <Journal data={totals.activity} />;
}
function Journal({
  data,
}: {
  data: NonNullable<ReturnType<typeof useAccess>["totals"]>["activity"];
}) {
  const { t, language, currency: preferred } = useDemo();
  const { width, fontScale } = useWindowDimensions();
  const [month, setMonth] = useState(data.day.slice(0, 7));
  const [selected, select] = useState(data.day);
  const [calendar, setCalendar] = useState(false);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState(false);
  const [kind, setKind] = useState<Transaction["kind"]>();
  const [account, setAccount] = useState("");
  const [currency, setCurrency] = useState<Currency>(preferred);
  const term = query.trim().toLowerCase();
  function include(row: Row) {
    const e = row.event;
    if (kind && kind !== e.kind) return false;
    if (
      account &&
      (!("account" in e) || e.account !== account) &&
      !(e.kind === "transfer" && e.destination === account)
    )
      return false;
    const fields = [
      e.date,
      e.note,
      e.tags,
      e.merchant,
      e.kind === "payment" ? t.debtPayment : null,
      e.kind === "gold"
        ? [t[e.action], e.action === "buy" ? e.brand : e.reference].join(" ")
        : null,
      e.kind === "stock" ? [e.ticker, e.exchange, t[e.action]].join(" ") : null,
      t[e.kind],
      row.account,
      row.destination,
      e.amount,
      e.kind === "payment" ? e.amount + (e.interest ?? 0) + (e.fee ?? 0) : null,
      t[categoryOf(e) ?? e.kind],
    ];
    if (e.kind === "expense")
      for (const split of e.splits) {
        fields.push(t[labels.find((c) => c === split.category) ?? "other"]);
        const parent = parentCategory(split.category);
        if (parent) fields.push(t[parent]);
      }
    return fields.join(" ").toLowerCase().includes(term);
  }
  const period = activityMonth(data, month, currency, include);
  const allDates = !!term && !calendar;
  const groups = new Map<string, Row[]>();
  if (allDates) {
    for (const row of data.rows.filter((r) => r.event.currency === currency && include(r))) {
      const list = groups.get(row.event.date) ?? [];
      list.push(row);
      groups.set(row.event.date, list);
    }
  } else if (calendar) groups.set(selected, period.days.get(selected) ?? []);
  else for (const [date, rows] of period.days) groups.set(date, rows);
  function jump(n: number) {
    const date = new Date(month + "-01");
    date.setUTCMonth(date.getUTCMonth() + n);
    const next = date.toISOString().slice(0, 7);
    setMonth(next);
    select(next === data.day.slice(0, 7) ? data.day : next + "-01");
  }
  const fmt = (date: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale[language], { ...options, timeZone: "UTC" }).format(
      new Date(date),
    );
  const metrics = [
    ["income", period.totals.income],
    ["expense", period.totals.monthlyExpense],
    ["netFlow", period.totals.cashFlow],
  ] as const;
  const wide =
    width / fontScale >= 365 &&
    metrics.every(([, v]) => formatMoney(v, currency, language).length <= 12);
  return (
    <Page title={t.activity}>
      <View style={styles.between}>
        <Button
          accessibilityLabel={t.previousMonth}
          onPress={() => jump(-1)}
          disabled={month === "1000-01"}
        >
          <Icon name="back" />
        </Button>
        <Text style={[ui.heading, styles.shrink]}>
          {fmt(month + "-01", { month: "long", year: "numeric" })}
        </Text>
        <Button
          accessibilityLabel={t.nextMonth}
          disabled={month >= data.day.slice(0, 7)}
          onPress={() => jump(1)}
        >
          <View style={styles.next}>
            <Icon name="back" />
          </View>
        </Button>
      </View>
      <View style={[styles.summary, wide && styles.row]} accessibilityLabel={t.monthTotals}>
        <View pointerEvents="none" style={styles.art}>
          <Sunrise />
        </View>
        {metrics.map(([label, value]) => (
          <View key={label} style={wide ? ui.grow : styles.between}>
            <Text style={[styles.subtitle, styles.light]}>{t[label]}</Text>
            <Text style={[styles.value, styles.light]}>
              {formatMoney(value, currency, language)}
            </Text>
          </View>
        ))}
      </View>
      <View style={ui.row}>
        <View style={styles.search}>
          <Icon name="search" size={19} />
          <TextInput
            style={[ui.body, ui.grow, { color: color.ink, minHeight: 48 }]}
            placeholder={t.search}
            placeholderTextColor={color.muted}
            accessibilityLabel={t.search}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            autoComplete="off"
          />
          {!!query && (
            <Button accessibilityLabel={t.clear} onPress={() => setQuery("")}>
              <Icon name="close" size={18} />
            </Button>
          )}
        </View>
        <Button
          style={styles.filter}
          accessibilityLabel={t.filter}
          accessibilityState={{ expanded: filters }}
          onPress={() => setFilters(!filters)}
        >
          <Icon
            name="filter"
            tint={kind || account || currency !== preferred ? color.action : color.ink}
          />
        </Button>
      </View>
      {filters && (
        <Card>
          <View style={styles.wrap}>
            {(["IDR", "USD"] as const).map((c) => (
              <Choice
                key={c}
                text={c}
                active={currency === c}
                onPress={() => {
                  setCurrency(c);
                  setAccount("");
                }}
              />
            ))}
          </View>
          <View style={styles.wrap}>
            <Choice text={t.every} active={!kind} onPress={() => setKind(undefined)} />
            {kinds
              .filter((k) => portfolioEnabled() || (k !== "stock" && k !== "gold"))
              .map((k) => (
                <Choice
                  key={k}
                  text={k === "payment" ? t.debtPayment : t[k]}
                  active={kind === k}
                  onPress={() => setKind(k)}
                />
              ))}
          </View>
          <Text style={ui.label}>{t.account}</Text>
          <View style={styles.wrap}>
            {data.book.accounts
              .filter((a) => a.currency === currency)
              .map((a) => (
                <Choice
                  key={a.id}
                  text={a.name}
                  active={account === a.id}
                  onPress={() => setAccount(account === a.id ? "" : a.id)}
                />
              ))}
          </View>
          <Button
            onPress={() => {
              setKind(undefined);
              setAccount("");
              setCurrency(preferred);
              setFilters(false);
            }}
          >
            <Text style={ui.link}>{t.clear}</Text>
          </Button>
        </Card>
      )}
      <View style={styles.toggle}>
        {(["list", "calendar"] as const).map((mode) => {
          const active = calendar === (mode === "calendar");
          return (
            <Button
              key={mode}
              style={[styles.mode, active && styles.active]}
              accessibilityState={{ selected: active }}
              onPress={() => setCalendar(mode === "calendar")}
            >
              <Icon name={mode} tint={active ? color.cream : color.ink} size={18} />
              <Text style={[ui.label, styles.shrink, active && styles.light]}>{t[mode]}</Text>
            </Button>
          );
        })}
      </View>
      {calendar && (
        <Calendar
          month={month}
          end={period.end}
          marksFor={(date) => (period.days.get(date) ?? []).map((row) => sign(row.event))}
          selected={selected}
          select={select}
        />
      )}
      {allDates && (
        <Text style={ui.body}>
          {t.allDates} · {currency}
        </Text>
      )}
      {!groups.size && (
        <Card>
          <Text style={ui.body}>{term || kind || account ? t.noResults : t.noHistory}</Text>
        </Card>
      )}
      {[...groups].map(([date, rows]) => (
        <Card key={date}>
          <Text style={ui.heading}>
            {fmt(date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
          </Text>
          {rows.length ? (
            rows.map((row) => <ActivityRow key={row.id} row={row} />)
          ) : (
            <Text style={ui.body}>{t.noDay}</Text>
          )}
        </Card>
      ))}
    </Page>
  );
}
function Choice({ text, active, onPress }: { text: string; active: boolean; onPress: () => void }) {
  return (
    <Button
      accessibilityState={{ selected: active }}
      style={[styles.choice, active && styles.active]}
      onPress={onPress}
    >
      <Text style={[ui.label, active && styles.light]}>{text}</Text>
    </Button>
  );
}
const styles = StyleSheet.create({
  entry: { ...ui.row, gap: 8, justifyContent: "flex-start", paddingVertical: 4 },
  smallIcon: { width: 34, height: 34, borderRadius: 17 },
  icon: { ...ui.center, width: 40, height: 40, borderRadius: 20, backgroundColor: color.sand },
  subtitle: { ...ui.body, fontSize: 12, marginTop: 2 },
  value: { ...ui.amount, fontSize: 14, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  column: { flexDirection: "column", alignItems: "stretch", gap: 2 },
  calendarWrap: { gap: 4 },
  calendarContainer: { flexGrow: 1 },
  calendar: {
    backgroundColor: color.paper,
    borderRadius: radius.card,
    flexDirection: "row",
    flexWrap: "wrap",
    paddingVertical: 8,
  },
  cell: { width: "14.285%", minWidth: 0 },
  week: { ...ui.label, fontSize: 12, textAlign: "center", paddingVertical: 8 },
  friday: { color: color.positive },
  weekend: { color: color.negative },
  holiday: { color: color.holiday },
  holidayBar: { width: 10, height: 3, borderRadius: 2, backgroundColor: color.holiday },
  holidayNote: { ...ui.label, fontSize: 12, color: color.holiday, paddingHorizontal: 8 },
  holidayHint: { ...ui.body, fontSize: 12, color: color.holiday, paddingHorizontal: 8 },
  day: { backgroundColor: color.action, borderRadius: 24 },
  marks: { height: 5, gap: 3, flexDirection: "row", marginTop: 3 },
  mark: { width: 5, height: 5, borderRadius: 3 },
  between: { ...ui.row, justifyContent: "space-between", flexWrap: "wrap" },
  next: { transform: [{ rotate: "180deg" }] },
  summary: {
    backgroundColor: color.coffee,
    borderRadius: radius.card,
    overflow: "hidden",
    padding: space.page,
    gap: 8,
    paddingBottom: 24,
  },
  row: { flexDirection: "row" },
  art: { position: "absolute", top: 0, bottom: 0, right: 0, left: 0, opacity: 0.25 },
  light: { color: color.cream },
  search: {
    ...ui.row,
    flex: 1,
    backgroundColor: color.paper,
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  filter: { backgroundColor: color.paper },
  toggle: { flexDirection: "row", backgroundColor: color.sand, borderRadius: 12 },
  mode: { ...ui.row, flex: 1, padding: 6 },
  active: { backgroundColor: color.coffee },
  wrap: { ...ui.row, flexWrap: "wrap" },
  choice: { backgroundColor: color.sand, paddingHorizontal: 12, maxWidth: "100%" },
});
