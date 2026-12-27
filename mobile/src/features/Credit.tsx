import { useRestoredState } from "../ui/resume";
import { useState } from "react";
import { View, Text, StyleSheet, useWindowDimensions } from "react-native";
import Svg, { Path, Defs, LinearGradient, Stop } from "react-native-svg";
import { creditReport, type Currency } from "../../../shared/finance";
import { StatusRow, Button, Card } from "../ui/components";
import { type CreditPanel } from "../ui/session";
import { Sheet } from "../ui/Sheet";
import { Icon } from "../ui/Art";
import { displayDate, locale } from "../ui/copy";
import { ui, color, radius, space, iconTone } from "../ui/theme";
import { Action, Line, useWallet, type Totals } from "./WalletParts";
import { CreditForm } from "./CreditForm";

type Report = ReturnType<typeof creditReport>;
type Item = Report["items"][number];
type Context = ReturnType<typeof useWallet>;
type Props = { totals: Totals; currency: Currency };
type CardInfo = NonNullable<ReturnType<Report["cards"]["get"]>>;

function cycle(c: CardInfo["settings"], t: Context["t"]) {
  return t.cycle.replace("{close}", String(c.closing)).replace("{due}", String(c.due));
}

function Plastic({
  info,
  opening,
  index,
  ctx,
  open,
}: {
  index: number;
  ctx: Context;
  open?: () => void;
} & ({ info: CardInfo; opening?: never } | { info?: never; opening: Item })) {
  const { t, money } = ctx;
  const c = info?.settings;
  const balance = info ? info.balance : opening.remaining;
  const gradient = "cardGlaze" + index;
  const title = c ? "•••• " + c.last4 : t.card;
  const caption = c ? t.usable + " " + money(c.limit - balance) : t.oldDebt;
  const { fontScale } = useWindowDimensions();
  const inner = (
    <>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" viewBox="0 0 320 150" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={gradient} x1="0%" y1="0%" x2="92%" y2="80%">
              <Stop offset="0%" stopColor={index % 2 ? "#386359" : "#354B70"} />
              <Stop offset="100%" stopColor={index % 2 ? "#123C3C" : "#101D37"} />
            </LinearGradient>
          </Defs>
          <Path d="M0 0H320V150H0Z" fill={"url(#" + gradient + ")"} />
          {Array.from({ length: 17 }, (_, i) => (
            <Path
              key={i}
              d={"M45 " + (165 + i * 4) + " Q160 " + (120 - i * 6) + " 320 " + (100 - i * 8)}
              stroke="#CFDCE5"
              opacity={0.16}
              strokeWidth={0.8}
              fill="none"
            />
          ))}
        </Svg>
      </View>
      <View style={s.plasticHeading}>
        <Text style={[ui.heading, s.white, { maxWidth: "100%" }]}>{title}</Text>
        <Text style={[ui.amount, s.white, { maxWidth: "100%" }]}>{money(balance)}</Text>
      </View>
      <View style={ui.row}>
        <View style={s.chip}>
          <View style={s.chipCenter} />
        </View>
        <Text style={[ui.label, s.white, ui.grow]}>{caption}</Text>
        {open && <Icon name="next" tint={color.cream} size={16} />}
      </View>
    </>
  );
  return open ? (
    <Button
      onPress={open}
      accessibilityLabel={[title, t.debt + " " + money(balance), caption].join(", ")}
      style={[s.plastic, s.preview, index > 0 && (fontScale > 1.3 ? s.separate : s.overlap)]}
    >
      {inner}
    </Button>
  ) : (
    <View style={s.plastic}>{inner}</View>
  );
}

function debtTitle(d: Item, t: Context["t"]) {
  return d.source.merchant ?? (d.id === "card" ? t.oldDebt : t.debt);
}
function DebtLine({ d, ctx }: { d: Item; ctx: Context }) {
  const { t, money, show, summary } = ctx;
  const status = !d.remaining
    ? t.settled
    : d.dueDate
      ? (d.overdue ? t.pastDue : t.due).replace("{date}", displayDate(d.dueDate, ctx.language))
      : t.unknownDue;
  const percent =
    d.source.amount > 0 ? Math.min(100, Math.floor((100 * d.paid) / d.source.amount)) : 0;
  return (
    <View style={s.installment}>
      <Line
        icon="payment"
        label={debtTitle(d, t)}
        value={money(d.remaining)}
        warn={!!d.overdue}
        hint={[d.card ? "•••• " + d.card.last4 : d.credit ? t[d.credit.type] : null, status]
          .filter(Boolean)
          .join(" · ")}
        onPress={() => show({ credit: "detail", id: d.id, currency: summary.currency })}
      />
      {d.rows.length > 1 && d.remaining > 0 && (
        <>
          <View style={[ui.row, { justifyContent: "space-between", flexWrap: "wrap" }]}>
            <Text style={ui.body}>
              {t.paidPrincipal} · {money(d.paid)}
            </Text>
            <Text style={[ui.label, { color: color.positive }]}>{percent}%</Text>
          </View>
          <View
            style={s.lightTrack}
            accessibilityRole="progressbar"
            accessibilityLabel={debtTitle(d, t)}
            accessibilityValue={{ min: 0, max: 100, now: percent }}
          >
            <View
              style={{ height: "100%", backgroundColor: color.positive, width: `${percent}%` }}
            />
          </View>
        </>
      )}
    </View>
  );
}

export function CreditList({ totals, currency }: Props) {
  const ctx = useWallet(totals, currency);
  const { book, day, t, show, summary } = ctx;
  const { cards, items } = creditReport(book, day, currency, summary);
  const [filter, setFilter] = useState("running");
  const active = filter === "running";
  const opening = items.find((d) => d.id === "card" && d.remaining > 0);
  const selectedCards = Array.from(cards).filter(([, info]) => active && info.balance > 0);
  // Show each active card once, with its purchases accessible from card detail.
  const list = items.filter((d) =>
    active ? d.remaining > 0 && !d.card && d !== opening : !d.remaining,
  );
  const due = items
    .flatMap((d) => {
      if (!d.remaining || !d.dueDate) return [];
      const amount = d.rows.reduce(
        (total, row) => (row.due === d.dueDate ? total + row.left : total),
        0,
      );
      return [{ item: d, date: d.dueDate, amount }];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const openDebt = (id: string) => show({ credit: "detail", currency, id });
  const showOpening = active && !!opening;
  return (
    <>
      {active && !!due.length && (
        <View style={s.upcoming}>
          <Line
            label={t.upcomingPayments}
            hint={(due[0].date < day ? t.pastDue : t.due).replace(
              "{date}",
              displayDate(due[0].date, ctx.language),
            )}
            value={ctx.money(
              due.filter((d) => d.date === due[0].date).reduce((n, d) => n + d.amount, 0),
            )}
            warn={due[0].date < day}
            icon="calendar"
            onPress={() => show({ credit: "forecast", currency })}
          />
        </View>
      )}
      <Card>
        <View style={s.filters} accessibilityRole="radiogroup">
          {(["running", "done"] as const).map((k) => (
            <Button
              key={k}
              onPress={() => setFilter(k)}
              accessibilityRole="radio"
              accessibilityState={{ checked: k === filter }}
              style={ui.grow}
            >
              <View style={[s.filter, k === filter && s.selectedFilter]}>
                <Text style={[ui.label, s.filterText, k === filter && s.white]}>
                  {k === "running" ? t.running : t.settled}
                </Text>
              </View>
            </Button>
          ))}
        </View>
        {(showOpening || !!selectedCards.length) && (
          <View>
            {showOpening && (
              <Plastic opening={opening} ctx={ctx} index={0} open={() => openDebt(opening.id)} />
            )}
            {selectedCards.map(([id, info], i) => (
              <Plastic
                key={id}
                info={info}
                index={i + Number(showOpening)}
                ctx={ctx}
                open={() => show({ credit: "card", id, currency })}
              />
            ))}
          </View>
        )}
        {!showOpening && !selectedCards.length && !list.length && (
          <Text style={ui.body}>{active ? t.noDebts : t.noneYet}</Text>
        )}
        {list.map((d) => (
          <DebtLine key={d.id} d={d} ctx={ctx} />
        ))}
        <Button style={s.add} onPress={() => show({ credit: "purchase", currency })}>
          <Icon name="plus" size={17} tint={color.action} />
          <Text style={[ui.link, { flexShrink: 1 }]}>{t.recordCredit}</Text>
        </Button>
      </Card>
      <Card>
        {active && (
          <>
            {!due.length && <Text style={ui.heading}>{t.upcomingPayments}</Text>}
            {!due.length && <StatusRow icon="calendar" text={t.noBills} />}
            {due.map(({ item, date, amount }) => (
              <Line
                key={item.id}
                label={item.id === "card" ? t.card : debtTitle(item, t)}
                icon="calendar"
                value={ctx.money(amount)}
                warn={date < day}
                hint={
                  date < day
                    ? t.pastDue.replace("{date}", displayDate(date, ctx.language))
                    : displayDate(date, ctx.language)
                }
                onPress={() => openDebt(item.id)}
              />
            ))}
            <View style={s.divider} />
          </>
        )}
        <Line
          label={t.projection}
          icon="activity"
          onPress={() => show({ credit: "forecast", currency })}
        />
      </Card>
    </>
  );
}

function Forecast({ report, ctx }: { report: Report; ctx: Context }) {
  const { t, money, language } = ctx;
  const { months, items } = report;
  const { width, fontScale } = useWindowDimensions();
  const slotWidth = Math.max(48, 38 * fontScale);
  const cols = [6, 4, 3, 2, 1].find((n) => n * slotWidth <= width - 80) ?? 1;
  const [monthKey, select] = useRestoredState("Forecast.month", "");
  const selected = months.findIndex((m) => m.month === monthKey);
  const current = months[selected] ?? months.find((m) => m.amount > 0) ?? months[0];
  const peak = Math.max(1, ...months.map((m) => m.amount));
  const overdue = items.reduce((n, d) => n + d.overdue, 0);
  const format = (month: string, long = false) =>
    new Intl.DateTimeFormat(locale[language], {
      month: long ? "long" : "short",
      year: long ? "numeric" : undefined,
      timeZone: "UTC",
    }).format(new Date(month + "-01"));

  return (
    <Sheet inline full title={t.projection}>
      <View style={s.hero}>
        <Text style={[ui.label, s.white]}>{format(current.month, true)}</Text>
        <Text style={[ui.title, s.white]}>{money(current.amount)}</Text>
      </View>
      {!!overdue && (
        <View style={s.upcoming}>
          <Line label={t.overdueAmount} value={money(overdue)} warn />
        </View>
      )}
      <Card compact>
        <Text style={ui.label}>{t.monthlyLabel}</Text>
        <View style={s.chart}>
          {months.map(({ month, amount }) => (
            <Button
              key={month}
              style={[
                s.barSlot,
                { width: (100 / cols - 0.1 + "%") as `${number}%` },
                current.month === month && s.mark,
              ]}
              accessibilityLabel={format(month, true) + " " + money(amount)}
              accessibilityState={{ selected: current.month === month }}
              onPress={() => select(month)}
            >
              <View style={s.barTrack}>
                <View
                  style={[
                    s.bar,
                    {
                      height: amount ? Math.max(3, (66 * amount) / peak) : 0,
                      backgroundColor: current.month === month ? color.action : "#C68A59",
                    },
                  ]}
                />
              </View>
              <Text style={ui.label}>{format(month)}</Text>
            </Button>
          ))}
        </View>
      </Card>
      <Card compact>
        <Text style={ui.heading}>{format(current.month, true)}</Text>
        {!current.amount && <StatusRow icon="wallet" text={t.noDues} />}
        {items.map((d) => {
          const amount = d.rows.reduce(
            (sum, r) =>
              sum + (r.due && r.due >= ctx.day && r.due.startsWith(current.month) ? r.left : 0),
            0,
          );
          return amount ? (
            <Line
              key={d.id}
              icon="payment"
              label={debtTitle(d, t)}
              value={money(amount)}
              onPress={() =>
                ctx.show({ credit: "detail", id: d.id, currency: ctx.summary.currency })
              }
            />
          ) : null;
        })}
      </Card>
      <Text style={ui.body}>{t.forecastHint}</Text>
    </Sheet>
  );
}

export function CreditSheet({ totals, panel }: { totals: Totals; panel: CreditPanel }) {
  const { id, currency, credit } = panel;
  const ctx = useWallet(totals, currency);
  const { book, day, t, show, summary, money, name } = ctx;
  const dateText = (d: string) => displayDate(d, ctx.language);
  const report = creditReport(book, day, currency, summary);
  const [count, setCount] = useRestoredState("Credit.scheduleRows", 6);
  const [payments, setPayments] = useRestoredState("Credit.historyRows", 3);
  if (credit === "forecast") return <Forecast report={report} ctx={ctx} />;
  if (credit === "pay" || credit === "purchase")
    return <CreditForm ctx={ctx} report={report} panel={panel} />;
  const info = report.cards.get(id!);
  if (credit === "card" && info)
    return (
      <Sheet inline full title={t.card}>
        <Plastic info={info} index={0} ctx={ctx} />
        <Card compact>
          <Line
            label={t.cardLimit}
            value={money(info.settings.limit)}
            hint={cycle(info.settings, t)}
          />
          <Line label={t.printed} value={money(info.statement)} />
          <Line label={t.unbilled} value={money(info.unbilled)} />
        </Card>
        <Action
          title={t.recordCredit}
          primary
          run={() => show({ credit: "purchase", id, currency })}
        />
        {report.items
          .filter((d) => info.ids.includes(d.id))
          .map((d) => (
            <DebtLine key={d.id} d={d} ctx={ctx} />
          ))}
      </Sheet>
    );
  const d = report.items.find((x) => x.id === id);
  if (!d)
    return (
      <Sheet inline full title={t.myDebts}>
        <Text style={ui.body}>{t.noneYet}</Text>
      </Sheet>
    );
  const paid = d.rows.filter((r) => !r.left).length;
  const next = d.rows.find((r) => r.left);
  const positions = summary.allocations.filter(
    (p) => p.fund.bucket === "reserve" && p.fund.goal === d.id,
  );
  return (
    <Sheet inline full title={debtTitle(d, t)}>
      <View style={s.hero}>
        <Text style={[ui.label, s.white]}>{t.debt}</Text>
        <Text style={[ui.title, s.white]}>{money(d.remaining)}</Text>
        <View style={s.track}>
          <View style={[s.fill, { width: `${(100 * d.paid) / d.source.amount}%` }]} />
        </View>
        <Text style={[ui.body, s.white]}>
          {d.installment
            ? t.paidCount.replace("{n}", String(paid)).replace("{total}", String(d.rows.length))
            : t.paidPrincipal + "  " + money(d.paid)}
        </Text>
      </View>
      {d.remaining > 0 && (
        <Action
          title={d.card || d.id === "card" ? t.payment : t.payLoan}
          primary
          run={() => show({ credit: "pay", id, currency })}
        />
      )}
      <Card compact>
        {!!d.overdue && <Line label={t.overdueAmount} value={money(d.overdue)} warn />}
        {next && (
          <Line
            icon="calendar"
            label={t.firstPayment}
            value={money(next.left)}
            hint={next.due ? dateText(next.due) : t.unknownDue}
          />
        )}
        {d.end && <Line label={t.finishDate} value={dateText(d.end)} />}
        {d.card && (
          <Line
            icon="payment"
            label={t.card + " •••• " + d.card.last4}
            hint={cycle(d.card, t)}
            onPress={() => show({ credit: "card", currency, id: d.card!.last4 })}
          />
        )}
        <Line
          label={d.credit ? t[d.credit.type] : t.oldDebt}
          hint={dateText(d.source.date)}
          value={money(d.source.amount)}
        />
        {d.card && (
          <>
            <Line label={t.printed} value={money(d.statement)} />
            <Line label={t.unbilled} value={money(d.unbilled)} />
          </>
        )}
      </Card>
      <Card compact>
        <Line
          label={t.reserveMode}
          value={d.manual ? t.manualReserve : d.installment ? t.periodReserve : t.fullReserve}
        />
        <Line label={t.reserve} value={money(d.funded!)} />
        {positions.map(({ fund, amount }, i) => (
          <Line key={i} label={name(fund.account)} value={money(amount)} />
        ))}
        <Line label={t.gap} value={money(d.required! - d.funded!)} warn={d.required! > d.funded!} />
        {d.manual && d.required! > d.funded! && (
          <Action
            title={t.addFund}
            run={() => show({ wallet: "allocate", currency, reserveFor: id })}
          />
        )}
      </Card>
      <Card>
        <Text style={ui.heading}>{t.payHistory}</Text>
        {!d.history.length && <Text style={ui.body}>{t.noneYet}</Text>}
        {d.history.slice(0, payments).map((p) => (
          <Line
            key={p.id}
            label={dateText(p.date) + " · " + name(p.account)}
            value={money(p.amount + (p.interest ?? 0) + (p.fee ?? 0))}
            hint={[
              t.principal + " " + money(p.amount),
              p.interest ? t.interest + " " + money(p.interest) : null,
              p.fee ? t.fees + " " + money(p.fee) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          />
        ))}
        {payments < d.history.length && (
          <Action title={t.moreRows + " · " + t.payHistory} run={() => setPayments(payments + 6)} />
        )}
      </Card>
      <Card>
        <Text style={ui.heading}>{t.scheduled}</Text>
        {d.rows.slice(0, count).map((r, i) => (
          <Line
            key={i}
            label={r.due ? t.due.replace("{date}", dateText(r.due)) : t.unknownDue}
            hint={[
              t.principal + " " + money(r.amount),
              d.credit ? t.expenseOn + " " + dateText(r.date) : null,
              d.card && r.printed ? t.printedOn + " " + dateText(r.printed) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            warn={!!r.left && !!r.due && r.due < day}
            value={r.left ? money(r.left) : t.settled}
          />
        ))}
        {count < d.rows.length && <Action title={t.moreRows} run={() => setCount(count + 6)} />}
      </Card>
    </Sheet>
  );
}

const s = StyleSheet.create({
  upcoming: {
    borderRadius: radius.card,
    backgroundColor: iconTone.amber.surface,
    padding: space.md,
  },
  installment: { gap: space.sm },
  lightTrack: { height: 7, borderRadius: 4, overflow: "hidden", backgroundColor: color.line },
  filters: { ...ui.row, gap: space.sm },
  filter: {
    width: "100%",
    ...ui.center,
    minHeight: 35,
    padding: 6,
    backgroundColor: color.sand,
    borderRadius: 10,
  },
  selectedFilter: { backgroundColor: color.coffee },
  filterText: { textAlign: "center" },
  add: { ...ui.row, justifyContent: "center" },
  plasticHeading: { ...ui.row, justifyContent: "space-between", flexWrap: "wrap" },
  preview: { minHeight: 104, padding: 14, gap: 15, borderRadius: 14 },
  separate: { marginTop: 8 },
  plastic: {
    borderRadius: 18,
    backgroundColor: "#17334C",
    overflow: "hidden",
    padding: 18,
    gap: 16,
    alignItems: "stretch",
    justifyContent: "space-between",
    minHeight: 148,
  },
  overlap: { marginTop: -47, borderTopWidth: 1, borderColor: "#A0B6C6" },
  white: { color: color.cream },
  chip: {
    width: 37,
    height: 26,
    borderRadius: 5,
    backgroundColor: "#F5D493",
    borderWidth: 1,
    borderColor: "#B79151",
    ...ui.center,
  },
  chipCenter: { width: 17, height: 16, borderWidth: 1, borderRadius: 4, borderColor: "#9E753C" },
  hero: {
    backgroundColor: color.coffee,
    padding: space.lg,
    borderRadius: radius.card,
    gap: space.md,
  },
  track: { height: 6, backgroundColor: "#715F54", borderRadius: 4, overflow: "hidden" },
  fill: { height: 6, backgroundColor: color.progress },
  divider: { height: 1, backgroundColor: color.line },
  chart: { flexDirection: "row", flexWrap: "wrap", rowGap: 12 },
  mark: { backgroundColor: color.sand },
  barSlot: { alignItems: "center", gap: 5, paddingVertical: 6 },
  barTrack: { height: 66, justifyContent: "flex-end", width: "64%" },
  bar: { borderTopLeftRadius: 6, borderTopRightRadius: 6 },
});
