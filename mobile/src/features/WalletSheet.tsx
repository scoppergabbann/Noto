import { useState } from "react";
import { Text, View, StyleSheet } from "react-native";
import {
  accountTypes,
  budgetCategories,
  expenseCategories,
  parentCategory,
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
import { color, ui } from "../ui/theme";
import { locale } from "../ui/copy";
import { Button } from "../ui/components";
import { Icon } from "../ui/Art";
import { Action, Choice, Field, Line, styles, useWallet, type Totals } from "./WalletParts";
import type { WalletCommand } from "../data/ledger";
import { ActivityRow } from "./Activity";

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
export function WalletSheet(props: Props) {
  const { panel, totals } = props;
  const { wallet, id, currency } = panel;
  const {
    summary: s,
    day,
    book,
    t,
    show,
    money,
    source,
    goalLabel,
    accounts,
    name,
  } = useWallet(totals, currency);
  if (wallet === "open" || wallet === "adjust") return <AccountForm {...props} />;
  if (wallet === "allocate") return <AllocationForm {...props} />;
  if (wallet === "budgets" || wallet === "budget") return <Budgets {...props} />;
  if (wallet === "goals") {
    const history = book.events
      .filter((e) => e.kind === "allocation" && e.currency === currency && e.date <= day)
      .reverse();
    return (
      <Sheet title={t.goals}>
        <Line label={t.cash} value={money(s.cash)} />
        <Line label={t.protectedFunds} value={money(s.protected)} />
        <Line label={t.reserve} value={money(s.reserve)} />
        <Line label={t.spendable} value={money(s.spendable)} />
        <Line label={t.available} value={money(s.available)} warn={s.available < 0} />
        <Line label={t.free} value={money(s.free)} warn={s.free < 0} />
        <Text style={ui.body}>{t.availableInfo}</Text>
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
        {!s.allocations.length && <Text style={ui.body}>{t.noGoal}</Text>}
        {Array.from(s.goals, ([key, total]) =>
          total > 0 ? (
            <View key={key} style={local.box}>
              <Line label={goalLabel(key)} value={money(total)} />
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
                hint={e.date}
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
    <Sheet title={account.name}>
      <Line
        label={t[account.type ?? "bank"]}
        value={money(s.balances.get(account.id)!)}
        hint={currency}
      />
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
      <Text style={ui.heading}>{t.accountLog}</Text>
      {!history.length && !rows.length && <Text style={ui.body}>{t.noneYet}</Text>}
      {history.map((e) => (
        <Line
          key={e.id}
          label={e.kind === "adjustment" ? t.difference : t.opening}
          hint={e.date + (e.kind === "adjustment" ? " · " + e.reason : "")}
          value={money(e.amount)}
        />
      ))}
      {rows.map((row) => (
        <ActivityRow key={row.id} row={row} recent />
      ))}
      <Action title={archive} run={() => show({ ...panel, wallet: "archive" })} />
    </Sheet>
  );
}
function Archive(props: Props) {
  const { t, show, accounts, error, submit } = useForm(props);
  const a = accounts.find((a) => a.id === props.panel.id)!;
  return (
    <Sheet title={a.name} onBack={() => show({ ...props.panel, wallet: "account" })}>
      <Text style={ui.body}>{t.archiveNote}</Text>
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
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>(panel.broker ? "rdn" : "bank");
  const [date, setDate] = useState(day);
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState(panel.broker && panel.currency === "IDR" ? "0" : "");
  const [sign, setSign] = useState("increaseBy");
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
      title={account ? t.adjust : t.newAccount}
      onBack={
        account
          ? () => show({ ...panel, wallet: "account" })
          : panel.broker
            ? () => show({ stock: "overview", currency })
            : undefined
      }
    >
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
      {expected === undefined && <Text style={styles.warn}>{t.checkWallet}</Text>}
      {expected !== undefined && preview && (
        <View style={local.box}>
          {account && (
            <>
              <Line label={t.beforeValue} value={money(expected)} />
              <Line label={t.afterValue} value={money(expected + delta)} />
            </>
          )}
          <Text style={ui.heading}>{t.impact}</Text>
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
      <Text style={ui.body}>{t.adjustNote}</Text>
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
  const [index, setIndex] = useState(specific >= 0 ? String(specific) : (panel.id ?? "0"));
  const [mode, setMode] = useState(panel.id ? "moveSource" : "addFund");
  const [target, setTarget] = useState(panel.reserveFor ?? "new");
  const [name, setName] = useState("");
  const [bucket, setBucket] = useState("protected");
  const [account, setAccount] = useState("");
  function switchMode(next: string) {
    setMode(next);
    setAccount(next === "moveFund" ? (positions[Number(index)]?.fund.account ?? "") : "");
  }
  const [amount, setAmount] = useState("");
  const fromFund = mode === "addFund" ? undefined : positions[Number(index)]?.fund;
  const choices = new Map<string, Fund["bucket"]>();
  for (const { fund } of positions) choices.set(fund.goal, fund.bucket);
  for (const [key, debt] of s.debts) if (debt.manual && debt.remaining) choices.set(key, "reserve");
  const goal = target === "new" ? "custom." + name.trim() : target;
  const toFund: Fund | undefined =
    mode === "release"
      ? undefined
      : mode === "moveSource" && fromFund
        ? { ...fromFund, account: account || null }
        : {
            account: account || null,
            goal,
            bucket: choices.get(goal) ?? (bucket as Fund["bucket"]),
          };
  const active = accounts.filter((a) => !a.archived && a.type !== "asset");
  const modes = ["addFund", "moveFund", "moveSource", "release"] as const;
  const valid =
    Number(amount) > 0 &&
    (!toFund || mode === "moveSource" || target !== "new" || name.trim().length > 0);
  return (
    <Sheet title={t.allocation} onBack={() => show({ wallet: "goals", currency })}>
      <Choice
        options={modes.filter((k) => positions.length || k === "addFund").map((k) => [k, t[k]])}
        value={mode}
        select={switchMode}
      />
      <Text style={ui.body}>{t.virtual}</Text>
      {fromFund ? (
        <Choice
          label={t.sourceFund}
          options={positions.map(({ fund, amount }, i) => [
            String(i),
            source(fund) + " · " + money(amount),
          ])}
          value={index}
          select={(v) => {
            setIndex(v);
            if (mode === "moveFund") setAccount(positions[Number(v)].fund.account ?? "");
          }}
        />
      ) : (
        <Line label={t.free} value={money(s.free)} />
      )}
      {mode !== "release" && mode !== "moveSource" && (
        <>
          <Choice
            label={t.goal}
            options={[
              ["new", t.newGoal],
              ...Array.from(choices.keys(), (k) => [k, goalLabel(k)] as const),
            ]}
            value={target}
            select={setTarget}
          />
          {target === "new" && (
            <>
              <Field label={t.name} value={name} set={setName} />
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
        </>
      )}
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
      <Text style={ui.body}>{t.minorHint}</Text>
      {valid && (
        <Line
          label={fromFund ? source(fromFund) : t.free}
          hint={"→ " + (toFund ? source(toFund) : t.free)}
          value={money(Number(amount))}
        />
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
  const [month, setMonth] = useState(panel.month ?? day.slice(0, 7));
  const [category, setCategory] = useState(panel.id ?? "food");
  const limits = book.budgets.filter((b) => b.month === month && b.currency === currency);
  const [value, setValue] = useState(
    String(limits.find((b) => b.category === category)?.limit ?? ""),
  );
  const parent = parentCategory(category);
  const choose = (k: string) => {
    setCategory(k);
    setValue(String(limits.find((b) => b.category === k)?.limit ?? ""));
  };
  const title = new Intl.DateTimeFormat(locale[language], {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(month + "-01"));
  function jump(n: number) {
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
      <Sheet title={t.budgetNew} onBack={() => show({ wallet: "budgets", month, currency })}>
        <Text style={ui.heading}>{title}</Text>
        <Choice
          label={t.category}
          options={[...expenseCategories, "fees" as const, "interest" as const].map((k) => [
            k,
            t[k],
          ])}
          value={parent ?? category}
          select={choose}
        />
        {parent && (
          <Choice
            label={t.subcategory}
            options={[
              [parent, t.general],
              ...subcategories[parent as ExpenseCategory].map((k) => [k, t[k]] as const),
            ]}
            value={category}
            select={choose}
          />
        )}
        <Line label={t.used} value={money(s.budgetSpent.get(category) ?? 0)} />
        <Field
          numeric={currency !== "IDR"}
          formatIdr={currency === "IDR"}
          label={t.limit + " · " + currency}
          value={value}
          set={setValue}
        />
        <Text style={ui.body}>
          {t.minorHint} {t.limitHint}
        </Text>
        {error}
        {!!value && (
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
  return (
    <Sheet title={t.budget}>
      <View style={ui.row}>
        <Button accessibilityLabel={t.previousMonth} onPress={() => jump(-1)}>
          <Icon name="back" />
        </Button>
        <Text style={[ui.heading, ui.grow, { textAlign: "center" }]}>{title}</Text>
        <Button accessibilityLabel={t.nextMonth} onPress={() => jump(1)}>
          <Icon name="next" />
        </Button>
      </View>
      {limits.map(({ category, limit }) => {
        const key = budgetCategories.find((k) => k === category);
        const used = s.budgetSpent.get(category) ?? 0;
        const left = s.remainingBudget.get(category)!;
        const pct = limit ? Math.round((used / limit) * 100) : 0;
        return (
          <View key={category} style={local.box}>
            <Line
              label={key ? t[key] : category}
              hint={money(used) + " / " + money(limit)}
              value={pct + "%"}
              warn={left < 0}
              onPress={() => show({ wallet: "budget", currency, month, id: category })}
            />
            <View style={local.track}>
              <View
                style={{
                  height: 7,
                  width: (Math.max(0, Math.min(100, pct)) + "%") as `${number}%`,
                  backgroundColor: left < 0 ? color.negative : color.positive,
                }}
              />
            </View>
            <Text style={[ui.body, left < 0 && styles.warn]}>
              {t.left} {money(left)}
            </Text>
          </View>
        );
      })}
      {!limits.length && <Text style={ui.body}>{t.noneYet}</Text>}
      <Action primary title={t.budgetNew} run={() => show({ wallet: "budget", currency, month })} />
      <Text style={ui.body}>{t.limitHint}</Text>
    </Sheet>
  );
}
const local = StyleSheet.create({
  box: { backgroundColor: color.paper, borderRadius: 16, padding: 12, gap: 6 },
  track: { height: 7, borderRadius: 4, backgroundColor: color.sand, overflow: "hidden" },
});
