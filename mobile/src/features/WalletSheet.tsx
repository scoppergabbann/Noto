import { CustomCategory, keysFor } from "./CustomCategory";
import { useRestoredState } from "../ui/resume";
import { useMemo, useState } from "react";
import { Text, View, StyleSheet } from "react-native";
import {
  accountTypes,
  budgetCategories,
  expenseCategories,
  budgetParent,
  customKey,
  subcategories,
  summarize,
  type AccountType,
  type Fund,
  type ExpenseCategory,
} from "../../../shared/finance";
import { useAccess } from "../ui/access";
import { type WalletPanel } from "../ui/session";
import { Sheet } from "../ui/Sheet";
import { decimal } from "../data/decimal";
import { color, radius, space, ui } from "../ui/theme";
import { displayDate, locale } from "../ui/copy";
import { Button, Card } from "../ui/components";
import { Icon } from "../ui/Art";
import { Action, Choice, Field, Line, styles, useWallet, type Totals } from "./WalletParts";
import type { WalletCommand } from "../data/ledger";
import {
  budgetPercent,
  copyRows,
  dailyBudget,
  spendingHistory,
  suggestedLimit,
} from "../data/smartBudget";
import { monthlyBudget } from "../data/home";
import { activityMonth } from "../data/activity";
import { JumatSettings } from "./Reminders";
import { SectionTabs } from "../ui/SectionTabs";
import { ActivityRow, Calendar, sign } from "./Activity";

type Props = { panel: WalletPanel; totals: Totals };
function useForm({ panel, totals }: Props) {
  const context = useWallet(totals, panel.currency);
  const access = useAccess();
  const [id] = useState(() => access.newId());
  const [error, setError] = useState(false);
  function submit(command: WalletCommand) {
    try {
      access.wallet(command);
    } catch {
      setError(true);
    }
  }
  return {
    ...context,
    id,
    submit,
    error: error ? (
      <Text accessibilityRole="alert" style={[ui.label, styles.warn]}>
        {panel.wallet === "allocate" ? context.t.fundError : context.t.checkWallet}
      </Text>
    ) : null,
  };
}
function SavingTarget({ panel, totals, goal, saved }: Props & { goal?: string; saved: number }) {
  const { t, money, goalLabel, summary } = useWallet(totals, panel.currency);
  const access = useAccess();
  const { currency } = panel;
  const targets = totals.settings.savingTargets ?? [];
  const current = targets.find((v) => v.goal === goal && v.currency === currency);
  const draft = "Target." + currency + "." + (goal ?? "new") + ".";
  const [editing, setEditing] = useRestoredState(draft + "editing", false);
  const [name, setName] = useRestoredState(draft + "name", "");
  const [amount, setAmount] = useRestoredState(draft + "amount", "");
  const [removing, confirmRemove] = useState(false);
  const [failed, setFailed] = useState(false);
  const key = goal ?? "custom." + name.trim();
  const percent = current ? Math.min(100, Math.floor((100 * saved) / current.amount)) : 0;
  function store(remove: boolean) {
    if (
      !goal &&
      (!name.trim() ||
        summary.goals.has(key) ||
        targets.some((v) => v.currency === currency && v.goal === key))
    ) {
      setFailed(true);
      return;
    }
    const next = targets.filter((v) => v !== current);
    if (!remove) next.push({ goal: key, currency, amount: Number(amount) });
    try {
      access.preferences({ savingTargets: next });
      setEditing(false);
      setName("");
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      {current && (
        <>
          <View
            style={local.track}
            accessibilityRole="progressbar"
            accessibilityLabel={goalLabel(key)}
            accessibilityValue={{ min: 0, max: 100, now: percent }}
          >
            <View
              style={{ width: `${percent}%`, height: "100%", backgroundColor: color.positive }}
            />
          </View>
          <View style={[ui.row, { flexWrap: "wrap", justifyContent: "space-between" }]}>
            <Text style={ui.body}>
              {t.targetValue} · {money(current.amount)}
            </Text>
            <Text style={ui.label}>{percent}%</Text>
          </View>
          <Text style={saved >= current.amount ? local.success : local.note}>
            {saved >= current.amount
              ? t.goalReached
              : t.savingsGap + " · " + money(current.amount - saved)}
          </Text>
        </>
      )}
      {editing ? (
        <View style={local.editor}>
          {!goal && <Field label={t.name} value={name} set={setName} maxLength={40} />}
          <Field
            label={t.targetValue + " · " + currency}
            value={amount}
            set={setAmount}
            numeric={currency !== "IDR"}
            formatIdr={currency === "IDR"}
            maxLength={15}
          />
          <Text style={ui.body}>
            {t.targetInfo} {currency === "USD" ? t.minorHint : ""}
          </Text>
          {failed && (
            <Text style={styles.warn} accessibilityRole="alert">
              {t.checkWallet}
            </Text>
          )}
          {!removing && <Action primary title={t.saveChanges} run={() => store(false)} />}
          {current &&
            (removing ? (
              <>
                <Text style={ui.body}>{t.targetConfirm}</Text>
                <View style={ui.row}>
                  <Button style={ui.grow} onPress={() => confirmRemove(false)}>
                    <Text style={ui.link}>{t.cancelRestore}</Text>
                  </Button>
                  <Button style={ui.grow} onPress={() => store(true)}>
                    <Text style={[ui.label, styles.warn]}>{t.removeTarget}</Text>
                  </Button>
                </View>
              </>
            ) : (
              <Action title={t.removeTarget} run={() => confirmRemove(true)} />
            ))}
          <Button onPress={() => setEditing(false)}>
            <Text style={ui.link}>{t.back}</Text>
          </Button>
        </View>
      ) : (
        <Button
          onPress={() => {
            setFailed(false);
            confirmRemove(false);
            setAmount(current ? String(current.amount) : "");
            setEditing(true);
          }}
        >
          <Text style={ui.link}>{goal ? t.setTarget : t.newGoal}</Text>
        </Button>
      )}
    </>
  );
}

export function WalletSheet(props: Props) {
  const { panel, totals } = props;
  const { wallet, id, currency } = panel;
  const {
    summary: s,
    day,
    language,
    book,
    t,
    show,
    money,
    source,
    goalLabel,
    accounts,
    name,
  } = useWallet(totals, currency);
  const [details, toggleDetails] = useState(false);
  if (
    (wallet === "adjust" || wallet === "account" || wallet === "archive") &&
    !accounts.some((a) => a.id === id)
  )
    return (
      <Sheet inline full title={t.account}>
        <Text style={styles.warn}>{t.checkWallet}</Text>
      </Sheet>
    );
  if (wallet === "open" || wallet === "adjust") return <AccountForm {...props} />;
  if (wallet === "allocate") return <AllocationForm {...props} />;
  if (wallet === "budgets" || wallet === "budget") return <Budgets {...props} />;
  if (wallet === "goals") {
    const goals = new Map(s.goals);
    for (const target of totals.settings.savingTargets ?? []) {
      if (target.currency === currency && !goals.has(target.goal)) goals.set(target.goal, 0);
    }
    const history = book.events
      .filter((e) => e.kind === "allocation" && e.currency === currency && e.date <= day)
      .reverse();
    return (
      <Sheet inline full title={t.goals}>
        <View style={local.accountHero}>
          <Text style={[ui.label, styles.light]}>{t.free}</Text>
          <Text style={[ui.title, styles.light]}>{money(s.free)}</Text>
          <Text style={[ui.label, styles.light]}>
            {t.available} · {money(s.available)}
          </Text>
        </View>
        <Card compact>
          <Button
            accessibilityState={{ expanded: details }}
            style={ui.row}
            onPress={() => toggleDetails(!details)}
          >
            <Text style={[ui.label, ui.grow]}>{t.balanceDetails}</Text>
            <View style={{ transform: [{ rotate: details ? "90deg" : "0deg" }] }}>
              <Icon name="next" size={16} />
            </View>
          </Button>
          {details && (
            <>
              <Line label={t.cash} value={money(s.cash)} />
              <Line label={t.protectedFunds} value={money(s.protected)} />
              <Line label={t.reserve} value={money(s.reserve)} />
              <Line label={t.spendable} value={money(s.spendable)} />
              <Text style={local.note}>{t.availableInfo}</Text>
            </>
          )}
        </Card>
        {Array.from(s.shortages, ([account, value]) => (
          <Line
            key={account}
            label={t.shortage}
            hint={name(account)}
            value={money(value)}
            warn
            onPress={() => show({ wallet: "allocate", currency, id: account })}
          />
        ))}
        <Action primary title={t.addFund} run={() => show({ wallet: "allocate", currency })} />
        <Card compact>
          <SavingTarget {...props} saved={0} />
        </Card>
        {!goals.size && <Text style={ui.body}>{t.noGoal}</Text>}
        {Array.from(goals, ([key, total]) =>
          total > 0 ||
          totals.settings.savingTargets?.some((v) => v.currency === currency && v.goal === key) ? (
            <View key={key} style={local.box}>
              <Line icon="wallet" label={goalLabel(key)} value={money(total)} />
              {!s.allocations.some((p) => p.fund.goal === key && p.fund.bucket === "reserve") && (
                <SavingTarget {...props} goal={key} saved={total} />
              )}
              {s.allocations.map(({ fund, amount }, i) =>
                fund.goal === key ? (
                  <Line
                    key={i}
                    label={name(fund.account)}
                    hint={t[fund.bucket]}
                    value={money(amount)}
                    onPress={() => show({ wallet: "allocate", currency, id: String(i) })}
                  />
                ) : null,
              )}
            </View>
          ) : null,
        )}
        {!!history.length && <Text style={ui.heading}>{t.goalLog}</Text>}
        {history.map(
          (e) =>
            e.kind === "allocation" && (
              <Line
                key={e.id}
                label={
                  (e.fromFund ? source(e.fromFund) : t.free) +
                  " → " +
                  (e.toFund ? source(e.toFund) : t.free)
                }
                value={money(e.amount)}
                hint={displayDate(e.date, language)}
              />
            ),
        )}
      </Sheet>
    );
  }
  const account = accounts.find((a) => a.id === id)!;
  const archive = account.archived ? t.restoreAccount : t.archive;
  if (wallet === "archive") return <Archive {...props} />;
  const history = book.events
    .filter(
      (e) =>
        "account" in e && e.account === id && (e.kind === "opening" || e.kind === "adjustment"),
    )
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
  const rows = totals.activity.rows.filter(
    (r) =>
      ("account" in r.event && r.event.account === id) ||
      (r.event.kind === "transfer" && r.event.destination === id),
  );
  return (
    <Sheet inline full title={account.name}>
      <View style={local.accountHero}>
        <Text style={[ui.label, styles.light]}>
          {t[account.type ?? "bank"]} · {currency}
        </Text>
        <Text style={[ui.title, styles.light]}>{money(s.balances.get(account.id)!)}</Text>
      </View>
      {account.type === "asset" && <Text style={ui.body}>{t.assetNote}</Text>}
      {account.type === "rdn" && <Text style={ui.body}>{t.rdnNote}</Text>}
      {!account.archived && (
        <Action title={t.adjust} primary run={() => show({ ...panel, wallet: "adjust" })} />
      )}
      {s.allocations.map(({ fund, amount }, i) =>
        fund.account === id ? (
          <Line
            key={i}
            label={goalLabel(fund.goal)}
            hint={t[fund.bucket]}
            value={money(amount)}
            onPress={() => show({ wallet: "allocate", id: String(i), currency })}
          />
        ) : null,
      )}
      <Card compact>
        <Text style={ui.heading}>{t.accountLog}</Text>
        {!history.length && !rows.length && <Text style={ui.body}>{t.noneYet}</Text>}
        {history.map((e) => (
          <Line
            key={e.id}
            label={e.kind === "adjustment" ? t.difference : t.opening}
            hint={displayDate(e.date, language) + (e.kind === "adjustment" ? " · " + e.reason : "")}
            value={money(e.amount)}
          />
        ))}
        {rows.map((row) => (
          <ActivityRow key={row.id} row={row} recent />
        ))}
      </Card>
      <Action title={archive} run={() => show({ ...panel, wallet: "archive" })} />
    </Sheet>
  );
}
function Archive(props: Props) {
  const { t, show, accounts, error, submit } = useForm(props);
  const a = accounts.find((a) => a.id === props.panel.id)!;
  return (
    <Sheet inline title={a.name} onBack={() => show({ ...props.panel, wallet: "account" })}>
      <Card>
        <Line icon="wallet" label={a.name} hint={t.archiveNote} />
      </Card>
      {error}
      <Action
        primary
        title={a.archived ? t.restoreAccount : t.archive}
        run={() => submit({ action: "archive", account: a.id, archived: !a.archived })}
      />
    </Sheet>
  );
}
function AccountForm(props: Props) {
  const { panel } = props;
  const { t, book, day, accounts, id, show, money, summary: s, submit, error } = useForm(props);
  const draft = "Account." + panel.currency + "." + (panel.id ?? "open") + ".";
  const [name, setName] = useRestoredState(draft + "name", "");
  const [type, setType] = useRestoredState<AccountType>(
    draft + "type",
    panel.broker ? "rdn" : "bank",
  );
  const [date, setDate] = useRestoredState(draft + "date", day);
  const [reason, setReason] = useRestoredState(draft + "reason", "");
  const [amount, setAmount] = useRestoredState(
    draft + "amount",
    panel.broker && panel.currency === "IDR" ? "0" : "",
  );
  const [sign, setSign] = useRestoredState(draft + "sign", "increaseBy");
  const account = accounts.find((a) => a.id === panel.id);
  const currency = panel.currency;
  const brokerUsd = panel.broker && currency === "USD";
  let delta = 0;
  let expected: number | undefined, preview: typeof s | undefined;
  try {
    delta =
      (brokerUsd && amount ? decimal(amount, 2) : Number(amount)) *
      (sign === "increaseBy" ? 1 : -1);
    if (date <= day) {
      const dated = summarize(book, date, currency);
      const opened =
        account && book.events.find((e) => e.kind === "opening" && e.account === account.id);
      if (!opened || opened.date <= date) {
        expected = account ? dated.balances.get(account.id) : 0;
        if (amount && (!account || delta)) {
          const common = { id: "wallet." + id, amount: delta, currency, date };
          const proposed: typeof book = {
            ...book,
            accounts: account ? book.accounts : [...book.accounts, { id, name, type, currency }],
            events: [
              ...book.events,
              account
                ? {
                    ...common,
                    kind: "adjustment",
                    account: account.id,
                    reason: reason.trim() || t.adjust,
                  }
                : { ...common, kind: "opening", account: id },
            ],
          };
          preview = summarize(proposed, day, currency);
        }
      }
    }
  } catch {
    expected = undefined;
  }
  const valid = !!preview && expected !== undefined && (account ? !!reason.trim() : !!name.trim());
  const asset = (account?.type ?? type) === "asset";
  const current = account ? s.balances.get(account.id)! : 0;
  return (
    <Sheet
      inline
      full
      title={account ? t.adjust : t.newAccount}
      onBack={
        account
          ? () => show({ ...panel, wallet: "account" })
          : panel.broker
            ? () => show({ stock: "overview", currency })
            : undefined
      }
    >
      <Card>
        {account ? (
          <>
            <Line label={account.name} value={money(current)} />
            <Choice
              value={sign}
              select={setSign}
              options={[
                ["increaseBy", t.increaseBy],
                ["decreaseBy", t.decreaseBy],
              ]}
            />
          </>
        ) : (
          <>
            <Field label={t.name} value={name} set={setName} />
            {panel.broker ? (
              <Text style={ui.label}>{t.broker}</Text>
            ) : (
              <Choice
                label={t.accountType}
                options={accountTypes.map((k) => [k, t[k]])}
                value={type}
                select={(k) => setType(k as AccountType)}
              />
            )}
            {asset && <Text style={ui.body}>{t.assetNote}</Text>}
            {type === "rdn" && <Text style={ui.body}>{t.rdnNote}</Text>}
          </>
        )}
      </Card>
      <Card>
        <Field temporal="date" label={t.dateHint} value={date} set={setDate} />
        <Field
          numeric={!brokerUsd && currency !== "IDR"}
          formatIdr={!brokerUsd && currency === "IDR"}
          decimal={brokerUsd}
          label={(account ? t.difference : t.opening) + " · " + currency}
          value={amount}
          set={setAmount}
        />
        <Text style={ui.body}>{brokerUsd ? t.usdInput : t.minorHint}</Text>
        {account && <Field label={t.reason} value={reason} set={setReason} />}
      </Card>
      {expected === undefined && <Text style={styles.warn}>{t.checkWallet}</Text>}
      {expected !== undefined && preview && (
        <View style={local.box}>
          <View style={ui.row}>
            <Icon name="wallet" tint={color.action} />
            <Text style={[ui.heading, ui.grow]}>{t.impact}</Text>
          </View>
          {account && (
            <>
              <Line label={t.beforeValue} value={money(expected)} />
              <Line label={t.afterValue} value={money(expected + delta)} />
            </>
          )}
          {!asset && <Line label={t.cash} value={money(preview.cash)} />}
          <Line
            label={t.netWorth}
            hint={preview.partialValuation ? t.partialGold : undefined}
            value={money(preview.netWorth)}
          />
          {!asset && (
            <Line
              label={t.available}
              value={money(preview.available)}
              warn={preview.available < 0}
            />
          )}
          {account && preview.shortages.has(account.id) && (
            <Line label={t.shortage} value={money(preview.shortages.get(account.id)!)} warn />
          )}
        </View>
      )}
      <Text style={local.note}>{t.adjustNote}</Text>
      {error}
      {valid && (
        <Action
          primary
          title={account ? t.postAdjust : t.newAccount}
          run={() =>
            submit(
              account
                ? {
                    action: "adjust",
                    account: account.id,
                    id,
                    currency,
                    date,
                    reason,
                    amount: delta,
                    expected: expected!,
                  }
                : { action: "open", name, type, currency, date, id, amount: delta },
            )
          }
        />
      )}
    </Sheet>
  );
}

function AllocationForm(props: Props) {
  const { panel } = props;
  const { currency } = panel;
  const {
    id,
    day,
    t,
    show,
    money,
    source,
    summary: s,
    accounts,
    submit,
    error,
    goalLabel,
  } = useForm(props);
  const positions = s.allocations;
  const specific = positions.findIndex((p) => p.fund.account === panel.id);
  const initial = positions[specific >= 0 ? specific : Number(panel.id ?? "0")]?.fund;
  const [selection, selectSource] = useRestoredState<Fund | null>(
    "Allocation.source",
    initial ?? null,
  );
  const sourceIndex = positions.findIndex(
    ({ fund }) =>
      fund.goal === selection?.goal &&
      fund.account === selection.account &&
      fund.bucket === selection.bucket,
  );
  const index = String(sourceIndex);
  const [mode, setMode] = useRestoredState("Allocation.mode", panel.id ? "moveSource" : "addFund");
  const [target, setTarget] = useRestoredState("Allocation.target", panel.reserveFor ?? "new");
  const [name, setName] = useRestoredState("Allocation.name", "");
  const [bucket, setBucket] = useRestoredState("Allocation.bucket", "protected");
  const [account, setAccount] = useRestoredState("Allocation.account", "");
  function switchMode(next: string) {
    setMode(next);
    setAccount(next === "moveFund" ? (positions[Number(index)]?.fund.account ?? "") : "");
  }
  const [amount, setAmount] = useRestoredState("Allocation.amount", "");
  const fromFund = mode === "addFund" ? undefined : positions[Number(index)]?.fund;
  const choices = new Map<string, Fund["bucket"]>();
  for (const item of props.totals.settings.savingTargets ?? []) {
    if (item.currency === currency && item.goal.startsWith("custom."))
      choices.set(item.goal, "protected");
  }
  for (const { fund } of positions) choices.set(fund.goal, fund.bucket);
  for (const [key, debt] of s.debts) if (debt.manual && debt.remaining) choices.set(key, "reserve");
  const unusedTarget =
    target.startsWith("custom.") && !positions.some((p) => p.fund.goal === target);
  const goal = target === "new" ? "custom." + name.trim() : target;
  const toFund: Fund | undefined =
    mode === "release"
      ? undefined
      : mode === "moveSource" && fromFund
        ? { ...fromFund, account: account || null }
        : {
            account: account || null,
            goal,
            bucket: unusedTarget
              ? (bucket as Fund["bucket"])
              : (choices.get(goal) ?? (bucket as Fund["bucket"])),
          };
  const active = accounts.filter((a) => !a.archived && a.type !== "asset");
  const modes = ["addFund", "moveFund", "moveSource", "release"] as const;
  const valid =
    Number(amount) > 0 &&
    (mode === "addFund" || !!fromFund) &&
    (!toFund?.account || active.some((a) => a.id === toFund.account)) &&
    (!toFund || mode === "moveSource" || target === "new" || choices.has(target)) &&
    (!toFund || mode === "moveSource" || target !== "new" || name.trim().length > 0);
  return (
    <Sheet inline full title={t.allocation} onBack={() => show({ wallet: "goals", currency })}>
      <Card>
        <Choice
          options={modes.filter((k) => positions.length || k === "addFund").map((k) => [k, t[k]])}
          value={mode}
          select={switchMode}
        />
        <Text style={local.note}>{t.virtual}</Text>
      </Card>
      <Card>
        {mode !== "addFund" && !fromFund && <Text style={styles.warn}>{t.chooseFundAgain}</Text>}
        {mode !== "addFund" ? (
          <Choice
            label={t.sourceFund}
            options={positions.map(({ fund, amount }, i) => [
              String(i),
              source(fund) + " · " + money(amount),
            ])}
            value={index}
            select={(v) => {
              selectSource(positions[Number(v)].fund);
              if (mode === "moveFund") setAccount(positions[Number(v)].fund.account ?? "");
            }}
          />
        ) : (
          <Line label={t.free} value={money(s.free)} />
        )}
      </Card>
      {mode !== "release" && mode !== "moveSource" && (
        <Card>
          <Choice
            label={t.goal}
            options={[
              ["new", t.newGoal],
              ...Array.from(choices.keys(), (k) => [k, goalLabel(k)] as const),
            ]}
            value={target}
            select={setTarget}
          />
          {(target === "new" || unusedTarget) && (
            <>
              {target === "new" && <Field label={t.name} value={name} set={setName} />}
              <Choice
                options={[
                  ["protected", t.protected],
                  ["spendable", t.spendable],
                ]}
                value={bucket}
                select={setBucket}
              />
            </>
          )}
        </Card>
      )}
      <Card>
        {toFund && (
          <Choice
            label={fromFund ? t.destination : t.sourceFund}
            options={[["", t.global], ...active.map((a) => [a.id, a.name] as const)]}
            value={account}
            select={setAccount}
          />
        )}
        <Field
          numeric={currency !== "IDR"}
          formatIdr={currency === "IDR"}
          label={t.amount + " · " + currency}
          value={amount}
          set={setAmount}
        />
        {currency === "USD" && <Text style={local.note}>{t.minorHint}</Text>}
      </Card>
      {valid && (
        <Card compact>
          <Line
            icon="wallet"
            label={fromFund ? source(fromFund) : t.free}
            hint={"→ " + (toFund ? source(toFund) : t.free)}
            value={money(Number(amount))}
          />
        </Card>
      )}
      {error}
      {valid && (
        <Action
          primary
          title={t.saveChanges}
          run={() =>
            submit({
              action: "allocate",
              currency,
              id,
              date: day,
              amount: Number(amount),
              fromFund,
              toFund,
            })
          }
        />
      )}
    </Sheet>
  );
}

function Budgets(props: Props) {
  const { panel } = props;
  const { t, day, book, language, show, money, submit, error } = useForm(props);
  const { currency } = panel;
  const [month, setMonth] = useRestoredState("WalletSheet.month", panel.month ?? day.slice(0, 7));
  const [category, setCategory] = useRestoredState("WalletSheet.category", panel.id ?? "food");
  const [calendar, setCalendar] = useRestoredState("WalletSheet.calendar", false);
  const [selected, select] = useRestoredState("WalletSheet.selected", day);
  const [alertFailed, setAlertFailed] = useState(false);
  const [preview, setPreview] = useRestoredState("WalletSheet.copyMonth", "");
  const [carryMonth, setCarryMonth] = useRestoredState("WalletSheet.carryMonth", "");
  const [invalid, setInvalid] = useState(false);
  const [inputRevision, resetInput] = useState(0);
  const copying = preview === month;
  const closed = month <= day.slice(0, 7);
  const rollover = closed && copying && carryMonth === month;
  const history = useMemo(
    () => (panel.wallet === "budget" ? spendingHistory(book, currency, month, day) : []),
    [book, currency, month, day, panel.wallet],
  );
  const average = suggestedLimit(history, category);
  const labels = props.totals.settings.labels;
  const activeCategory = (key: string) =>
    customKey(key)
      ? !!props.totals.settings.custom?.[key] && !props.totals.settings.custom[key].archived
      : !labels[key as keyof typeof labels]?.archived;
  const candidates = copyRows(book, month, currency, day, rollover).filter(
    (row) =>
      activeCategory(row.category) && activeCategory(budgetParent(row.category) ?? row.category),
  );
  const tooLarge = candidates.some((row) => row.base + row.carry > 999999999999999);
  const limits = book.budgets.filter((b) => b.month === month && b.currency === currency);
  const [value, setValue] = useRestoredState(
    "WalletSheet.value",
    String(limits.find((b) => b.category === category)?.limit ?? ""),
  );
  const parent = budgetParent(category);
  const custom = props.totals.settings.custom;
  const choose = (k: string) => {
    setCategory(k);
    setInvalid(false);
    setValue(String(limits.find((b) => b.category === k)?.limit ?? ""));
  };
  const title = new Intl.DateTimeFormat(locale[language], {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(month + "-01"));
  function jump(n: number) {
    setPreview("");
    setCarryMonth("");
    const d = new Date(month + "-01");
    d.setUTCMonth(d.getUTCMonth() + n);
    if (d.getUTCFullYear() >= 1000 && d.getUTCFullYear() <= 9999)
      setMonth(d.toISOString().slice(0, 7));
  }
  const end = new Date(month + "-01");
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  const s = summarize(book, end.toISOString().slice(0, 10), currency);
  if (panel.wallet === "budget")
    return (
      <Sheet
        inline
        full
        title={t.budgetNew}
        onBack={() => show({ wallet: "budgets", month, currency })}
      >
        <Card>
          <View style={ui.row}>
            <Icon name="calendar" tint={color.action} />
            <Text style={[ui.heading, ui.grow]}>{title}</Text>
          </View>
          <Choice
            label={t.category}
            options={[
              ...expenseCategories,
              ...keysFor(custom, "expense"),
              "fees" as const,
              "interest" as const,
            ].map((k) => [k, t[k]])}
            value={parent ?? category}
            select={choose}
          />
          {parent && (
            <Choice
              label={t.subcategory}
              options={[
                [parent, t.general],
                ...[
                  ...(customKey(parent) ? [] : subcategories[parent as ExpenseCategory]),
                  ...keysFor(custom, "expense", parent),
                ].map((k) => [k, t[k]] as const),
              ]}
              value={category}
              select={choose}
            />
          )}
          <CustomCategory kind="expense" onSave={choose} />
        </Card>
        <Card>
          <Line label={t.used} value={money(s.budgetSpent.get(category) ?? 0)} />
          {average > 0 && average <= 999999999999999 && (
            <>
              <Line
                label={t.avgBudget.replace("{n}", String(history.length))}
                value={money(average)}
              />
              <Action
                title={t.applyAverage}
                run={() => {
                  setInvalid(false);
                  resetInput((v) => v + 1);
                  setValue(String(average));
                }}
              />
            </>
          )}
          <Field
            numeric={currency !== "IDR"}
            formatIdr={currency === "IDR"}
            key={category + ":" + inputRevision}
            onRejectedChange={setInvalid}
            label={t.limit + " · " + currency}
            value={value}
            set={setValue}
          />
          <Text style={ui.body}>
            {currency === "USD" ? t.minorHint + " " : ""}
            {t.limitHint}
          </Text>
        </Card>
        {error}
        {!!value && !invalid && (
          <Action
            primary
            title={t.budgetSave}
            run={() =>
              submit({ action: "budget", currency, category, limit: Number(value), month })
            }
          />
        )}
      </Sheet>
    );
  const total = monthlyBudget(limits, s.budgetSpent);
  const period = calendar ? activityMonth(props.totals.activity, month, currency) : null;
  const current = selected.startsWith(month) ? selected : month + "-01";
  const rows = period?.days.get(current) ?? [];
  return (
    <Sheet inline full title={t.budget}>
      <SectionTabs labels={[t.budgetTab, t.calendar]} second={calendar} select={setCalendar} />
      <View style={ui.row}>
        <Button accessibilityLabel={t.previousMonth} onPress={() => jump(-1)}>
          <Icon name="back" />
        </Button>
        <Text style={[ui.heading, ui.grow, { textAlign: "center" }]}>{title}</Text>
        <Button accessibilityLabel={t.nextMonth} onPress={() => jump(1)}>
          <Icon name="next" />
        </Button>
      </View>
      {period ? (
        <>
          <Calendar
            month={month}
            end={period.end}
            marksFor={(date) => (period.days.get(date) ?? []).map((row) => sign(row.event))}
            selected={current}
            select={select}
          />
          {rows.length ? (
            rows.map((row) => <ActivityRow key={row.id} row={row} />)
          ) : (
            <Text style={ui.body}>{t.noDay}</Text>
          )}
          <JumatSettings totals={props.totals} setError={setAlertFailed} />
          {alertFailed && (
            <Text accessibilityRole="alert" style={ui.body}>
              {t.routineError}
            </Text>
          )}
        </>
      ) : (
        <>
          {total && (
            <View style={local.accountHero}>
              <Text style={[ui.label, styles.light]}>
                {total.used > total.limit ? t.overBudget : t.budgetLeft}
              </Text>
              <Text style={[ui.title, styles.light]}>
                {money(Math.abs(total.limit - total.used))}
              </Text>
              <Text style={[ui.label, styles.light]}>
                {t.used} · {money(total.used)} / {money(total.limit)}
              </Text>
              {month === day.slice(0, 7) && (
                <Text style={[ui.body, styles.light]}>
                  {t.dailyBudget} · {money(dailyBudget(total.limit, total.used, day))}
                </Text>
              )}
            </View>
          )}
          {limits.map(({ category, limit }) => {
            const key = customKey(category)
              ? category
              : budgetCategories.find((k) => k === category);
            const used = s.budgetSpent.get(category) ?? 0;
            const left = s.remainingBudget.get(category)!;
            const pct = budgetPercent(used, limit);
            return (
              <View key={category} style={local.box}>
                <Line
                  icon={
                    customKey(category)
                      ? custom?.[category]?.icon
                      : expenseCategories.find((k) => k === category)
                  }
                  label={key ? t[key] : category}
                  hint={money(used) + " / " + money(limit)}
                  value={pct + "%"}
                  warn={left <= 0}
                  onPress={() => show({ wallet: "budget", currency, month, id: category })}
                />
                <View
                  style={local.track}
                  accessible
                  accessibilityRole="progressbar"
                  accessibilityLabel={key ? t[key] : category}
                  accessibilityValue={{ text: pct + "%" }}
                >
                  <View
                    style={{
                      height: 7,
                      width: (Math.max(0, Math.min(100, pct)) + "%") as `${number}%`,
                      backgroundColor:
                        left <= 0 ? color.negative : pct >= 80 ? color.caramel : color.positive,
                    }}
                  />
                </View>
                <Text style={[ui.body, left < 0 && styles.warn]}>
                  {left < 0
                    ? t.overBudget
                    : left === 0
                      ? t.budgetReached
                      : pct >= 80
                        ? t.nearLimit + " · " + t.left
                        : t.left}{" "}
                  {money(Math.abs(left))}
                </Text>
              </View>
            );
          })}
          {!limits.length && <Text style={ui.body}>{t.noneYet}</Text>}
          {!!candidates.length &&
            (!copying ? (
              <Action title={t.copyPrevious} run={() => setPreview(month)} />
            ) : (
              <Card compact>
                <Text style={ui.heading}>{t.copyPrevious}</Text>
                <Text style={ui.body}>{t.copyHint}</Text>
                {closed ? (
                  <Button
                    accessibilityRole="switch"
                    accessibilityState={{ checked: rollover }}
                    onPress={() => setCarryMonth(rollover ? "" : month)}
                    style={ui.row}
                  >
                    <Text style={[ui.label, ui.grow]}>{t.rollover}</Text>
                    <Icon name={rollover ? "check" : "plus"} tint={color.action} />
                  </Button>
                ) : (
                  <Text style={ui.body}>{t.closedOnly}</Text>
                )}
                {rollover && <Text style={ui.body}>{t.rolloverHint}</Text>}
                {candidates.map((row) => (
                  <Line
                    key={row.category}
                    label={t[row.category as keyof typeof t] ?? row.category}
                    hint={row.carry ? money(row.base) + " + " + money(row.carry) : undefined}
                    value={
                      row.base + row.carry > 999999999999999
                        ? t.invalidAmount
                        : money(row.base + row.carry)
                    }
                  />
                ))}
                {error}
                {!tooLarge && (
                  <Action
                    primary
                    title={t.applyCopy}
                    run={() =>
                      submit({ action: "copyBudgets", currency, month, rollover, rows: candidates })
                    }
                  />
                )}
                <Action
                  title={t.cancelRestore}
                  run={() => {
                    setPreview("");
                    setCarryMonth("");
                  }}
                />
              </Card>
            ))}
          <Action
            primary
            title={t.budgetNew}
            run={() => show({ wallet: "budget", currency, month })}
          />
          <Text style={ui.body}>{t.limitHint}</Text>
        </>
      )}
    </Sheet>
  );
}
const local = StyleSheet.create({
  editor: { gap: space.md },
  note: { ...ui.body, fontSize: 13 },
  success: { ...ui.label, color: color.positive },
  accountHero: {
    backgroundColor: color.coffee,
    borderRadius: radius.card,
    padding: space.lg,
    gap: space.sm,
  },
  box: {
    backgroundColor: color.paper,
    borderRadius: radius.card,
    padding: space.page,
    gap: space.sm,
  },
  track: { height: 7, borderRadius: 4, backgroundColor: color.sand, overflow: "hidden" },
});
