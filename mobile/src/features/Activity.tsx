import { useRestoredState } from "../ui/resume";
import { portfolioEnabled } from "../data/portfolio";
import { View, Text, TextInput, StyleSheet, useWindowDimensions } from "react-native";
import { BalanceGuard, StatusRow, Button, Card, Page } from "../ui/components";
import { Icon } from "../ui/Art";
import { useDemo, type Panel } from "../ui/session";
import { useAccess } from "../ui/access";
import { formatMoney, locale, type Currency } from "../ui/copy";
import { activityMonth, categories, type Row } from "../data/activity";
import { getCalendarDayKind, getIndonesianHoliday, getMonthHolidays } from "../data/holidays";
import { color, iconTone, ui, space, radius, shadow } from "../ui/theme";

import { customKey, budgetCategories, parentCategory } from "../../../shared/finance";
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
  return category && customKey(category) ? category : labels.find((c) => c === category);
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
  const settings = useAccess().totals?.settings;
  const labels = settings?.labels;
  const category = categoryOf(e);
  const custom = category && customKey(category) ? settings?.custom?.[category] : undefined;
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
    recent ? account : null,
    recent ? destination : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const tone =
    e.kind === "transfer"
      ? iconTone.blue
      : category === "coffee"
        ? iconTone.amber
        : e.kind === "stock"
          ? iconTone.teal
          : e.kind === "gold" || e.kind === "payment"
            ? iconTone.amber
            : sign(e) === "+"
              ? iconTone.mint
              : iconTone.peach;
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
      style={[styles.entry, !recent && { paddingVertical: 14 }]}
      accessibilityRole={activityTarget(row) ? "button" : "text"}
      onPress={activityTarget(row) ? () => show(activityTarget(row)) : undefined}
    >
      <View style={[styles.icon, { backgroundColor: tone.surface }]}>
        <Icon
          name={
            custom?.icon ||
            (category && labels?.[category as keyof typeof labels]?.icon) ||
            symbol(e)
          }
          size={20}
          tint={custom?.color ?? tone.ink}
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
          {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>
        <View style={{ alignItems: "flex-end", maxWidth: stack ? "100%" : "49%" }}>
          <Text
            style={[
              styles.value,
              {
                color:
                  sign(e) === "+"
                    ? color.positive
                    : recent && sign(e) === "−"
                      ? color.negative
                      : color.ink,
              },
            ]}
          >
            {amount}
          </Text>
          {!recent && !!account && (
            <Text style={[styles.subtitle, { textAlign: "right" }]}>
              {[account, destination].filter(Boolean).join(" → ")}
            </Text>
          )}
        </View>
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
  marksFor?: (date: string) => string[];
  selected: string;
  select: (date: string) => void;
}) {
  const { language, t } = useDemo();
  const { fontScale } = useWindowDimensions();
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
      <View style={styles.calendar}>
        <View style={styles.weekRow}>
          {Array.from({ length: 7 }, (_, i) => (
            <Text
              key={i}
              numberOfLines={1}
              adjustsFontSizeToFit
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
        </View>
        {Array.from({ length: Math.ceil((offset + days) / 7) }, (_, week) => (
          <View key={week} style={styles.weekRow} testID={"calendar-week-" + week}>
            {Array.from({ length: 7 }, (_, column) => {
              const i = week * 7 + column - offset;
              if (i < 0 || i >= days) return <View key={column} style={styles.cell} />;
              const date = month + "-" + String(i + 1).padStart(2, "0");
              const rows = marksFor?.(date) ?? [];
              const current = date === selected;
              const marks = new Set(rows);
              const kind = getCalendarDayKind(date);
              const holiday = getIndonesianHoliday(date);
              const labelParts = [
                full.format(new Date(date)),
                holiday ? t.nationalHoliday + ": " + holiday : null,
                marksFor ? t.activity + " " + rows.length : null,
              ].filter(Boolean);
              return (
                <Button
                  key={date}
                  testID={"day-" + date}
                  accessibilityLabel={labelParts.join(", ")}
                  accessibilityState={{ selected: current }}
                  onPress={() => select(date)}
                  style={[styles.cell, { paddingHorizontal: 0 }, current && styles.day]}
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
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
        ))}
      </View>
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
  const { t, language, show, currency: preferred } = useDemo();
  const { width, fontScale } = useWindowDimensions();
  const [month, setMonth] = useRestoredState("Activity.month", data.day.slice(0, 7));
  const [selected, select] = useRestoredState("Activity.selected", data.day);
  const [calendar, setCalendar] = useRestoredState("Activity.calendar", false);
  const [query, setQuery] = useRestoredState("Activity.query", "");
  const [filters, setFilters] = useRestoredState("Activity.filters", false);
  const [restoredKind, setKind] = useRestoredState<Transaction["kind"] | undefined>(
    "Activity.kind",
    undefined,
  );
  const kind = restoredKind ?? undefined;
  const [account, setAccount] = useRestoredState("Activity.account", "");
  const [currency, setCurrency] = useRestoredState<Currency>("Activity.currency", preferred);
  const [searching, setSearching] = useRestoredState("Activity.searching", false);
  const [picking, setPicking] = useRestoredState("Activity.picking", false);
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
        fields.push(
          t[
            customKey(split.category)
              ? split.category
              : (labels.find((c) => c === split.category) ?? "other")
          ],
        );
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
    ["income", period.totals.income, iconTone.mint],
    ["expense", period.totals.monthlyExpense, iconTone.peach],
  ] as const;
  const stack =
    width / fontScale < 300 ||
    metrics.some(
      ([, n]) =>
        formatMoney(n, currency, language).length * 10 * fontScale >
        (Math.min(width, 620) - 100) / 2,
    );
  const yesterday = new Date(Date.parse(data.day) - 86400000).toISOString().slice(0, 10);
  const shortCuts = [
    [undefined, t.every],
    ["income", t.incoming],
    ["expense", t.outgoing],
    ["transfer", t.transfer],
  ] as const;
  const { balancesHidden } = useAccess();
  if (balancesHidden) return <Page title={t.activity}><BalanceGuard /></Page>;
  return (
    <Page
      pageKey="Activity"
      title={t.activity}
      profileButton={false}
      actions={
        <>
          <Button
            style={[styles.tool, searching && styles.active]}
            accessibilityLabel={searching ? t.close : t.search}
            accessibilityState={{ expanded: searching }}
            onPress={() => {
              setSearching(!searching);
              if (searching) {
                setQuery("");
                setFilters(false);
              }
            }}
          >
            <Icon
              name={searching ? "close" : "search"}
              tint={searching ? color.cream : color.ink}
            />
          </Button>
          <Button
            style={[styles.tool, calendar && styles.active]}
            accessibilityLabel={calendar ? t.list : t.calendar}
            accessibilityState={{ selected: calendar }}
            onPress={() => setCalendar(!calendar)}
          >
            <Icon name={calendar ? "list" : "calendar"} tint={calendar ? color.cream : color.ink} />
          </Button>
        </>
      }
    >
      {searching && (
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
            style={styles.tool}
            accessibilityLabel={t.filter}
            accessibilityState={{ expanded: filters }}
            onPress={() => setFilters(!filters)}
          >
            <Icon name="filter" tint={filters || account ? color.action : color.ink} />
          </Button>
        </View>
      )}
      <View style={{ gap: space.sm }}>
        <View style={[ui.row, ui.center]}>
          <Button
            accessibilityLabel={t.previousMonth}
            onPress={() => jump(-1)}
            disabled={month === "1000-01"}
          >
            <Icon name="back" />
          </Button>
          <Button
            style={styles.shrink}
            accessibilityState={{ expanded: picking }}
            onPress={() => setPicking(!picking)}
          >
            <Text style={[ui.heading, { textAlign: "center" }]}>
              {fmt(month + "-01", { month: "long", year: "numeric" })}
            </Text>
          </Button>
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
        {picking && (
          <View style={styles.wrap}>
            {Array.from({ length: 6 }, (_, i) => {
              const d = new Date(data.day.slice(0, 7) + "-01");
              d.setUTCMonth(d.getUTCMonth() - i);
              const key = d.toISOString().slice(0, 7);
              return (
                <Choice
                  key={key}
                  text={fmt(key + "-01", { month: "short", year: "numeric" })}
                  active={month === key}
                  onPress={() => {
                    setMonth(key);
                    select(i ? key + "-01" : data.day);
                    setPicking(false);
                  }}
                />
              );
            })}
          </View>
        )}
        <View
          style={[ui.row, stack && styles.column, { gap: 11 }]}
          accessibilityLabel={t.monthTotals}
        >
          {metrics.map(([label, value, tone]) => (
            <Button
              key={label}
              style={[styles.summary, !stack && ui.grow, { backgroundColor: tone.surface }]}
              onPress={() => setKind(label)}
            >
              <View pointerEvents="none" style={[styles.orbit, { borderColor: tone.ink }]} />
              <View style={ui.row}>
                <View
                  style={[
                    ui.center,
                    { backgroundColor: tone.ink + "18", width: 24, height: 24, borderRadius: 9 },
                  ]}
                >
                  <Icon name={label} size={16} tint={tone.ink} />
                </View>
                <Text style={[ui.label, { color: tone.ink, fontSize: 13 }]}>{t[label]}</Text>
              </View>
              <Text style={[ui.amount, { fontSize: width < 365 ? 16 : 19, letterSpacing: -0.5 }]}>
                {formatMoney(value, currency, language)}
              </Text>
            </Button>
          ))}
        </View>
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
            {kinds
              .filter(
                (k) =>
                  !shortCuts.some(([id]) => id === k) &&
                  (portfolioEnabled() || (k !== "stock" && k !== "gold")),
              )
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
      {calendar && (
        <Calendar
          month={month}
          end={period.end}
          marksFor={(date) => (period.days.get(date) ?? []).map((row) => sign(row.event))}
          selected={selected}
          select={select}
        />
      )}
      <View style={[ui.row, { gap: 6, flexWrap: "wrap" }]}>
        {shortCuts.map(([key, label]) => (
          <Button
            key={label}
            accessibilityState={{ selected: kind === key }}
            style={[
              styles.chip,
              { flexBasis: width / fontScale < 310 ? "45%" : "21%" },
              kind === key && styles.active,
            ]}
            onPress={() => setKind(key)}
          >
            <Text style={[ui.label, { fontSize: 13 }, kind === key && styles.light]}>{label}</Text>
          </Button>
        ))}
      </View>
      {!!(account || currency !== preferred || !shortCuts.some(([id]) => id === kind)) && (
        <Button
          onPress={() => {
            setAccount("");
            setKind(undefined);
            setCurrency(preferred);
          }}
        >
          <Text style={ui.link}>
            {[
              account && data.book.accounts.find((a) => a.id === account)?.name,
              currency,
              kind && t[kind],
              t.clear,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </Button>
      )}
      {allDates && (
        <Text style={ui.body}>
          {t.allDates} · {currency}
        </Text>
      )}
      {!groups.size && (
        <Card>
          <View style={[ui.center, { gap: space.md, paddingVertical: space.md }]}>
            <View style={[styles.icon, { backgroundColor: iconTone.blue.surface }]}>
              <Icon name="calendar" tint={iconTone.blue.ink} />
            </View>
            <Text style={ui.heading}>{term || kind || account ? t.noResults : t.noHistory}</Text>
            {term || kind || account ? (
              <Button
                onPress={() => {
                  setQuery("");
                  setAccount("");
                  setKind(undefined);
                  setFilters(false);
                }}
              >
                <Text style={ui.link}>{t.removeFilters}</Text>
              </Button>
            ) : (
              <Button onPress={() => show("chooser")}>
                <Text style={ui.link}>{t.add}</Text>
              </Button>
            )}
          </View>
        </Card>
      )}
      {[...groups].map(([date, rows]) => (
        <View key={date} style={{ gap: 10 }}>
          <View style={styles.between}>
            <Text style={ui.label}>
              {date === data.day
                ? t.todayGroup + " · "
                : date === yesterday
                  ? t.yesterdayGroup + " · "
                  : ""}
              {fmt(date, {
                day: "numeric",
                month: "long",
                ...(allDates ? ({ year: "numeric" } as const) : {}),
              })}
            </Text>
            <Text style={styles.subtitle}>
              {rows.length}{" "}
              {language === "en" && rows.length === 1 ? "transaction" : t.transactionsCount}
            </Text>
          </View>
          <View style={styles.group}>
            {rows.length ? (
              rows.map((row, i) => (
                <View key={row.id}>
                  {i > 0 && (
                    <View style={{ marginLeft: 52, height: 1, backgroundColor: color.line }} />
                  )}
                  <ActivityRow row={row} />
                </View>
              ))
            ) : (
              <StatusRow icon="calendar" text={t.noDay} />
            )}
          </View>
        </View>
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
  entry: { ...ui.row, gap: space.md, justifyContent: "flex-start", paddingVertical: space.xs },
  icon: { ...ui.center, width: 42, height: 42, borderRadius: 15 },
  subtitle: { ...ui.body, fontSize: 12, marginTop: 2 },
  value: { ...ui.amount, fontSize: 14, flexShrink: 1 },
  shrink: { flexShrink: 1 },
  column: { flexDirection: "column", alignItems: "stretch", gap: 2 },
  calendarWrap: { gap: 4 },
  weekRow: { flexDirection: "row" },
  calendar: {
    backgroundColor: color.paper,
    borderRadius: radius.card,
    paddingVertical: 8,
  },
  cell: { flex: 1, minWidth: 0 },
  week: { ...ui.label, fontSize: 12, textAlign: "center", paddingVertical: 8 },
  friday: { color: color.positive },
  weekend: { color: color.negative },
  holiday: { color: color.holiday },
  holidayBar: { width: 10, height: 3, borderRadius: 2, backgroundColor: color.holiday },
  holidayNote: { ...ui.label, fontSize: 12, color: color.holiday, paddingHorizontal: 8 },
  holidayHint: { ...ui.body, fontSize: 12, color: color.holiday, paddingHorizontal: 8 },
  day: { backgroundColor: color.action, borderRadius: 24 },
  marks: { height: 5, gap: 2, flexDirection: "row", marginTop: 3 },
  mark: { width: 5, height: 5, borderRadius: 3 },
  between: { ...ui.row, justifyContent: "space-between", flexWrap: "wrap" },
  next: { transform: [{ rotate: "180deg" }] },
  summary: {
    borderRadius: radius.card,
    overflow: "hidden",
    padding: 14,
    alignItems: "flex-start",
    gap: 11,
  },
  orbit: {
    position: "absolute",
    borderRadius: 36,
    borderWidth: 12,
    right: -52,
    top: -51,
    width: 98,
    height: 98,
    opacity: 0.07,
    transform: [{ rotate: "36deg" }],
  },
  tool: { ...shadow, backgroundColor: color.paper, borderRadius: 16 },
  chip: { ...shadow, backgroundColor: color.paper, borderRadius: 15, flexGrow: 1 },
  group: {
    ...shadow,
    backgroundColor: color.paper,
    borderRadius: radius.card,
    paddingHorizontal: 14,
  },
  light: { color: color.cream },
  search: {
    ...ui.row,
    flex: 1,
    backgroundColor: color.paper,
    borderRadius: 12,
    paddingHorizontal: 10,
  },
  active: { backgroundColor: color.coffee },
  wrap: { ...ui.row, flexWrap: "wrap" },
  choice: { backgroundColor: color.sand, paddingHorizontal: 12, maxWidth: "100%" },
});
