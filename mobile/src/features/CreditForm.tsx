import { useRestoredState } from "../ui/resume";
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import {
  expenseCategories,
  type Credit,
  type CreditEntry,
  type creditReport,
} from "../../../shared/finance";
import { monthDay } from "../../../shared/finance/billing";
import { previewCredit } from "../data/credit";
import { useAccess } from "../ui/access";
import { Sheet } from "../ui/Sheet";
import { displayDate } from "../ui/copy";
import type { CreditPanel } from "../ui/session";
import { Card, Button } from "../ui/components";
import { ui, color, radius, space } from "../ui/theme";
import { Action, Choice, Field, Line, type useWallet } from "./WalletParts";

type Props = {
  panel: CreditPanel;
  ctx: ReturnType<typeof useWallet>;
  report: ReturnType<typeof creditReport>;
};
const types = ["card", "mortgage", "vehicle", "payLater", "otherLoan"] as const;

export function CreditForm({ panel, ctx, report }: Props) {
  const access = useAccess();
  const { book, t, accounts, summary: s, money, day, show, name } = ctx;
  const { currency } = panel;
  const dateText = (d: string) => displayDate(d, ctx.language);
  const pay = panel.credit === "pay";
  const open = report.items.filter((d) => d.remaining > 0);
  const [id] = useState(() => access.newId());
  const [ref, select] = useRestoredState("CreditForm.ref", panel.id ?? open[0]?.id ?? "");
  const d = open.find((x) => x.id === ref);
  const sources = accounts.filter((a) => !a.archived && a.type !== "asset");
  const preferred = s.allocations.find((p) => p.fund.goal === ref)?.fund.account;
  const [account, setAccount] = useRestoredState(
    "CreditForm.account",
    sources.find((a) => a.id === preferred)?.id ?? sources[0]?.id ?? "",
  );
  const [type, setType] = useRestoredState<Credit["type"]>("CreditForm.type", "card");
  const [cardKey, setCardKey] = useRestoredState("CreditForm.cardKey", panel.id ?? "new");
  const existing = report.cards.get(cardKey)?.settings;
  const [last4, setLast4] = useRestoredState("CreditForm.last4", "");
  const [limit, setLimit] = useRestoredState("CreditForm.limit", "");
  const [closing, setClosing] = useRestoredState("CreditForm.closing", "");
  const [due, setDue] = useRestoredState("CreditForm.due", "");
  const [amount, setAmount] = useRestoredState("CreditForm.amount", "");
  const [label, setLabel] = useRestoredState("CreditForm.label", "");
  const [category, setCategory] = useRestoredState("CreditForm.category", "other");
  const [date, setDate] = useRestoredState("CreditForm.date", day);
  const [plan, setPlan] = useRestoredState("CreditForm.plan", "regular");
  const scheduled = type !== "card" || plan === "plan";
  const [first, setFirst] = useRestoredState("CreditForm.first", "");
  const [count, setCount] = useRestoredState("CreditForm.count", "12");
  const [mode, setMode] = useRestoredState("CreditForm.mode", "auto");
  const [fee, setFee] = useRestoredState("CreditForm.fee", "");
  const [interest, setInterest] = useRestoredState("CreditForm.interest", "");
  const [error, setError] = useState(false);
  const [review, setReview] = useState<{ event: CreditEntry; after: typeof s }>();
  const [all, showAll] = useState(false);
  const saving = useRef(false);
  const title = pay ? t.payLoan : t.recordCredit;
  function preview() {
    try {
      const common = { id, date, currency, amount: Number(amount) };
      let event: CreditEntry;
      if (pay) {
        event = {
          ...common,
          kind: "payment",
          reference: ref,
          account,
          releaseReserve: true,
          fee: Number(fee),
          interest: Number(interest),
        };
      } else {
        if (type === "card" && !existing && report.cards.has(last4))
          throw new Error("Select existing card");
        const credit: Credit =
          type === "card"
            ? {
                ...(existing ?? {
                  type,
                  last4,
                  limit: Number(limit),
                  closing: Number(closing),
                  due: Number(due),
                }),
                manual: mode === "manual",
              }
            : { type, manual: mode === "manual" };
        event = {
          ...common,
          kind: "purchase",
          merchant: label.trim(),
          category,
          credit,
          plan: scheduled ? { count: Number(count), first } : undefined,
        };
      }
      const after = previewCredit(book, event, day);
      setError(false);
      setReview({ event, after });
    } catch {
      setError(true);
    }
  }
  function confirm() {
    if (!review || saving.current) return;
    saving.current = true;
    try {
      access.credit(review.event);
    } catch {
      saving.current = false;
      setError(true);
    }
  }
  const alert = error && (
    <Text accessibilityRole="alert" style={[ui.label, { color: color.negative }]}>
      {pay ? t.checkPayment : t.checkCredit}
    </Text>
  );
  function back() {
    showAll(false);
    setReview(undefined);
    setError(false);
  }
  if (review) {
    const { event, after } = review;
    const change = (a: number, b: number) => money(a) + " → " + money(b);
    const impact = after.debts.get(pay ? ref : id)!;
    const lastDue = impact.schedule.at(-1)?.due;
    return (
      <Sheet inline full key="review" title={t.reviewCredit} onBack={back}>
        <View
          style={{
            backgroundColor: color.coffee,
            borderRadius: radius.card,
            padding: space.page,
            gap: space.sm,
          }}
        >
          <Text style={[ui.label, { color: color.cream }]}>{pay ? t.outflow : t.amount}</Text>
          <Text style={[ui.title, { color: color.cream }]}>
            {money(pay ? s.cash - after.cash : event.amount)}
          </Text>
          <Text style={[ui.label, { color: color.sand }]}>
            {t.debt} · {money(impact.remaining)}
          </Text>
        </View>
        <Card compact>
          <Line
            label={pay ? (d?.source.merchant ?? t.oldDebt) : label}
            value={pay ? t.principal + " · " + money(event.amount) : undefined}
            hint={dateText(date)}
          />
          {pay && (
            <>
              <Line label={t.source} value={name(account)} />
              <Line label={t.interest} value={money(Number(interest))} />
              <Line label={t.fees} value={money(Number(fee))} />

              <Line
                label={t.reserveRelease}
                value={money(Math.max(0, (d?.funded ?? 0) - impact.funded!))}
              />
            </>
          )}
          {!pay && (
            <Line
              label={type === "card" ? "•••• " + (existing?.last4 ?? last4) : t[type]}
              value={scheduled ? t.term + " · " + count : t.regular}
              hint={impact.dueDate ? t.due.replace("{date}", dateText(impact.dueDate)) : undefined}
            />
          )}
          {!pay && scheduled && (
            <>
              <Line label={t.firstPayment} value={money(impact.schedule[0].amount)} />
              <Line
                label={t.finishDate}
                hint={lastDue ? dateText(lastDue) : undefined}
                value={money(impact.schedule.at(-1)!.amount)}
              />
            </>
          )}
        </Card>
        <Card compact>
          <Text style={ui.heading}>{t.creditChanges}</Text>
          {(
            [
              ["cash", s.cash, after.cash],
              ["debt", s.debt, after.debt],
              ["reserve", s.reserve, after.reserve],
              ["available", s.available, after.available],
              ["netWorth", s.netWorth, after.netWorth],
              ["spendNow", s.actualSpending, after.actualSpending],
              ["expenseNow", s.monthlyExpense, after.monthlyExpense],
            ] as const
          )
            .filter(([k, a, b]) => all || a !== b || (k === "netWorth" && after.partialValuation))
            .map(([k, a, b]) => (
              <Line
                key={k}
                label={t[k]}
                hint={k === "netWorth" && after.partialValuation ? t.partialGold : undefined}
                value={change(a, b)}
              />
            ))}
          {!!after.reserveShortfall && (
            <Line label={t.gap} value={money(after.reserveShortfall)} warn />
          )}
          {Array.from(after.shortages, ([acc, n]) => (
            <Line key={acc} label={t.shortage} hint={name(acc)} value={money(n)} warn />
          ))}
          <Button accessibilityState={{ expanded: all }} onPress={() => showAll(!all)}>
            <Text style={ui.link}>{all ? t.less : t.allImpacts}</Text>
          </Button>
        </Card>
        {alert}
        <Action title={pay ? t.confirmPay : t.confirmCredit} primary run={confirm} />
        <Action title={t.editInput} run={back} />
      </Sheet>
    );
  }
  if (pay && (!d || !sources.length))
    return (
      <Sheet inline full title={title}>
        <Text style={ui.body}>{!d ? t.noDebts : t.noAccountCredit}</Text>
        {!d && <Action title={t.recordCredit} run={() => show({ credit: "purchase", currency })} />}
      </Sheet>
    );
  return (
    <Sheet
      inline
      full
      key="input"
      title={title}
      onBack={
        pay && panel.id ? () => show({ credit: "detail", id: panel.id, currency }) : undefined
      }
    >
      {currency === "USD" && <Text style={ui.label}>{t.usdUnits}</Text>}
      {pay && d ? (
        <>
          <Card>
            <Choice
              label={t.chooseDebt}
              value={ref}
              select={(v) => {
                select(v);
                setAmount("");
                const source = s.allocations.find((p) => p.fund.goal === v)?.fund.account;
                if (sources.some((a) => a.id === source)) setAccount(source!);
              }}
              options={open.map((x) => [
                x.id,
                (x.source.merchant ?? t.oldDebt) +
                  (x.card ? " •••• " + x.card.last4 : "") +
                  " · " +
                  money(x.remaining),
              ])}
            />
            <Line
              label={t.debt}
              value={money(d.remaining)}
              hint={d.dueDate ? t.due.replace("{date}", dateText(d.dueDate)) : undefined}
            />
          </Card>
          <Card>
            <Choice
              label={t.source}
              options={sources.map((a) => [a.id, a.name + " · " + money(s.balances.get(a.id)!)])}
              value={account}
              select={setAccount}
            />
            <Field
              label={t.principal}
              value={amount}
              set={setAmount}
              numeric={currency !== "IDR"}
              formatIdr={currency === "IDR"}
            />
            {d.installment && (
              <Action
                title={t.firstPayment + " · " + money(d.rows.find((r) => r.left)!.left)}
                run={() => setAmount(String(d.rows.find((r) => r.left)!.left))}
              />
            )}
            <Action title={t.settle} run={() => setAmount(String(d.remaining))} />
          </Card>
          <Card>
            <Field
              label={t.interest}
              value={interest}
              set={setInterest}
              numeric={currency !== "IDR"}
              formatIdr={currency === "IDR"}
            />
            <Field
              label={t.fees}
              value={fee}
              set={setFee}
              numeric={currency !== "IDR"}
              formatIdr={currency === "IDR"}
            />
            <Text style={ui.body}>{t.charges}</Text>
          </Card>
        </>
      ) : (
        <>
          <Card>
            <Text style={ui.body}>{t.creditReminder}</Text>
            <Choice
              label={t.creditType}
              value={type}
              select={(v) => setType(v as Credit["type"])}
              options={types.map((k) => [k, t[k]])}
            />
            {type === "card" && (
              <>
                {report.cards.size > 0 && (
                  <Choice
                    value={cardKey}
                    select={setCardKey}
                    options={[
                      ...Array.from(report.cards.keys(), (k) => [k, "•••• " + k] as const),
                      ["new", t.newCard],
                    ]}
                  />
                )}
                {!existing ? (
                  <>
                    <Field label={t.lastFour} set={setLast4} value={last4} numeric maxLength={4} />
                    <Field
                      label={t.cardLimit}
                      set={setLimit}
                      value={limit}
                      numeric={currency !== "IDR"}
                      formatIdr={currency === "IDR"}
                    />
                    <Field
                      label={t.closeDay}
                      set={setClosing}
                      value={closing}
                      numeric
                      maxLength={2}
                    />
                    <Field label={t.dueDay} set={setDue} value={due} numeric maxLength={2} />
                  </>
                ) : (
                  <Line
                    label={t.usable}
                    value={money(existing.limit - report.cards.get(cardKey)!.balance)}
                  />
                )}
                <Choice
                  value={plan}
                  select={setPlan}
                  options={[
                    ["regular", t.regular],
                    ["plan", t.planType],
                  ]}
                />
              </>
            )}
          </Card>
          <Card>
            <Field label={t.creditLabel} value={label} set={setLabel} />
            <Field
              label={t.amount}
              value={amount}
              set={setAmount}
              numeric={currency !== "IDR"}
              formatIdr={currency === "IDR"}
            />
            <Choice
              label={t.category}
              value={category}
              select={setCategory}
              options={expenseCategories.map((k) => [k, t[k]])}
            />
          </Card>
        </>
      )}
      <Card>
        <Field temporal="date" label={t.dateHint} value={date} set={setDate} />
        {!pay && (
          <>
            {scheduled && (
              <>
                <Field label={t.term} value={count} set={setCount} numeric maxLength={4} />
                <Field
                  temporal="date"
                  label={type === "card" ? t.firstCharge : t.firstDue}
                  value={first}
                  set={setFirst}
                />
                <Action
                  title={t.nextMonth + " · " + dateText(monthDay(day, 1, 1))}
                  run={() => setFirst(monthDay(day, 1, 1))}
                />
                <Text style={ui.body}>{t.scheduleHint}</Text>
              </>
            )}
            <Choice
              label={t.reserveMode}
              value={mode}
              select={setMode}
              options={[
                ["auto", scheduled ? t.periodReserve : t.fullReserve],
                ["manual", t.manualReserve],
              ]}
            />
            {mode === "manual" && <Text style={ui.body}>{t.reserveInfo}</Text>}
          </>
        )}
      </Card>
      {alert}
      <Action title={t.reviewCredit} primary run={preview} />
    </Sheet>
  );
}
