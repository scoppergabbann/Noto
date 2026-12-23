import { portfolioEnabled } from "../data/portfolio";
import { categories, type Target, type Transaction } from "../data/activity";
import {
  calendarDay,
  parentCategory,
  subcategories,
  budgetCategories,
  summarize,
  type Fund,
} from "../../../shared/finance";
import { Choice, formatTemporal, goalName, IdrInput } from "./WalletParts";
import { calculate } from "../data/calculator";
import type { Operator } from "../ui/Keypad";
import { useEffect, useState, useRef } from "react";
import { Keyboard, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Icon } from "../ui/Art";
import { Button, EmptyState } from "../ui/components";
import { formatMoney } from "../ui/copy";
import { Keypad } from "../ui/Keypad";
import { useAccess } from "../ui/access";
import { kinds, useDemo, type Kind } from "../ui/session";
import { color, font, radius, space, ui } from "../ui/theme";

export function TypeGrid() {
  const { totals } = useAccess();
  const { t, show, language } = useDemo();
  const { width, fontScale } = useWindowDimensions();
  const threeColumns = width / fontScale >= (language === "id" ? 390 : 355);
  const columns = threeColumns ? 3 : width / fontScale >= 260 ? 2 : 1;
  return (
    <View style={styles.grid}>
      {kinds
        .filter((k) => portfolioEnabled() || k !== "investment")
        .filter((k) => totals || k === "expense" || k === "income")
        .map((kind) => (
          <Button
            key={kind}
            onPress={() => show(kind)}
            style={[
              styles.tile,
              { flexBasis: columns === 3 ? "31%" : columns === 2 ? "47%" : "100%" },
            ]}
          >
            <Icon name={kind} size={29} tint={kind === "income" ? color.positive : color.action} />
            <Text style={[ui.label, styles.center]}>{t[kind]}</Text>
          </Button>
        ))}
    </View>
  );
}

type Props = {
  kind: Exclude<Kind, "allocation" | "payment" | "investment"> | "refund" | "reimbursement";
  source?: Transaction;
  edit?: Target;
  parent?: Transaction;
};
export function QuickAdd(props: Props) {
  const { kind } = props;

  return <Form {...props} kind={kind} />;
}
function Form({ kind, source, edit, parent }: Props & { kind: Transaction["kind"] }) {
  const { language, currency: preferred, t, show } = useDemo();
  const access = useAccess();
  const data = access.totals?.activity;
  const currency = source?.currency ?? parent?.currency ?? preferred;
  const [options] = useState(() => {
    try {
      return access.accounts(currency);
    } catch {
      return [];
    }
  });
  const [request] = useState(() => {
    try {
      return access.newId();
    } catch {
      return null;
    }
  });
  const [today] = useState(() => access.today());
  const last = data?.rows.find(
    (r) => r.event.kind === kind && r.event.currency === currency,
  )?.event;
  const [account, setAccount] = useState(
    [
      source?.account,
      parent?.account,
      last && "account" in last ? last.account : undefined,
      options[0]?.id,
    ].find((id) => options.some((a) => a.id === id)),
  );
  const [fund, setFund] = useState<Fund | null>(
    source && "fromFund" in source ? (source.fromFund ?? null) : null,
  );
  const [destination, setDestination] = useState(
    source?.kind === "transfer" &&
      options.some((a) => a.id === source.destination && a.id !== account)
      ? source.destination
      : options.find((a) => a.id !== account)?.id,
  );
  const [digits, setDigits] = useState(source ? String(source.amount) : "");
  const [pending, setPending] = useState<{ left: number; op: Operator }>();
  const [fee, setFee] = useState(
    source?.kind === "transfer" && source.fee ? String(source.fee) : "",
  );
  const [note, setNote] = useState(source?.note ?? "");
  const [merchant, setMerchant] = useState(source?.merchant ?? "");
  const [tags, setTags] = useState(source?.tags ?? "");
  const [date, setDate] = useState(edit ? source!.date : today);
  const [time, setTime] = useState(edit ? (source?.time ?? "") : "");
  const [details, setDetails] = useState(!!edit);
  const [templates, setTemplates] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState<"from" | "to" | false>(false);
  const [keyboard, setKeyboard] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const [advance, setAdvance] = useState(
    source?.kind === "expense" && source.advance ? String(source.advance) : "",
  );
  const [split, setSplit] = useState(source?.kind === "expense" && source.splits.length > 1);
  const [parts, setParts] = useState<Record<string, string>>(() =>
    source?.kind === "expense"
      ? Object.fromEntries(source.splits.map((p) => [p.category, String(p.amount)]))
      : {},
  );
  const linked = kind === "refund" || kind === "reimbursement";
  const transfer = kind === "transfer";
  const permitted =
    kind === "income"
      ? categories.income
      : kind === "expense"
        ? categories.expense
        : kind === "refund" && parent?.kind === "expense"
          ? budgetCategories.filter((c) => parent.splits.some((p) => p.category === c))
          : [];
  const labels = access.totals?.settings.labels;
  const choices = [...permitted]
    .filter((c) => kind === "refund" || source || !labels?.[c as keyof typeof labels]?.archived)
    .sort(
      (a, b) =>
        Number(data?.favorites.includes(b) ?? false) - Number(data?.favorites.includes(a) ?? false),
    );
  const [category, setCategory] = useState<string>(
    source?.kind === "expense"
      ? (source.splits[0]?.category ?? "other")
      : source && "category" in source
        ? (source.category ?? "other")
        : (choices[0] ?? "other"),
  );
  const main = parentCategory(category);
  const goalLabel = (id: string) =>
    data?.book.events.find((e) => e.id === id && e.kind === "purchase")?.merchant ??
    goalName(id, t);
  const positions =
    data && (transfer || kind === "expense")
      ? (currency === "IDR"
          ? access.totals!.wallet
          : summarize(data.book, data.day, currency)
        ).allocations.filter((p) =>
          transfer
            ? p.fund.account === account
            : p.fund.bucket === "spendable" &&
              (p.fund.account === null || p.fund.account === account),
        )
      : [];
  const selected = positions.findIndex(
    (p) => p.fund.goal === fund?.goal && p.fund.account === fund.account,
  );
  const suggested = data?.rows.find(
    ({ event: e }) =>
      e.kind === kind &&
      e.currency === currency &&
      e.merchant &&
      (e.kind === "expense"
        ? e.splits.some((p) => p.category === category)
        : e.kind === "income" && e.category === category),
  )?.event.merchant;
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 345;
  useEffect(() => {
    const open = Keyboard.addListener("keyboardDidShow", () => setKeyboard(true));
    const close = Keyboard.addListener("keyboardDidHide", () => setKeyboard(false));
    return () => {
      open.remove();
      close.remove();
    };
  }, []);
  const value = pending
    ? digits
      ? calculate(pending.left, pending.op, Number(digits))
      : null
    : Number(digits);
  const money = (n: number) => formatMoney(n, currency, language);
  function operator(op?: Operator) {
    if (pending && !digits && op) {
      setPending({ ...pending, op });
      return;
    }
    if (value === null) {
      setError(t.calcError);
      return;
    }
    setError("");
    setPending(op ? { left: value, op } : undefined);
    setDigits(op ? "" : String(value));
  }
  const field = (
    label: string,
    text: string,
    update: (text: string) => void,
    numeric = false,
    hint = label,
  ) => {
    const temporal = hint === "YYYY-MM-DD" ? "date" : hint === "HH:mm" ? "time" : undefined;
    const props = {
      style: styles.note,
      accessibilityLabel: label,
      placeholder: hint,
      placeholderTextColor: color.muted,
      value: text,
      onChangeText: (v: string) => {
        update(temporal ? formatTemporal(v, temporal) : numeric ? v.replace(/\D/g, "") : v);
        setError("");
      },
    };
    if (numeric && currency === "IDR") return <IdrInput {...props} />;
    return (
      <TextInput
        {...props}
        keyboardType={numeric || temporal ? "number-pad" : "default"}
        autoComplete="off"
        autoCorrect={false}
        maxLength={temporal ? (temporal === "date" ? 10 : 5) : numeric ? 15 : 120}
      />
    );
  };
  const canSave =
    !!request &&
    !!account &&
    value !== null &&
    value > 0 &&
    (!transfer || (!!destination && destination !== account));
  function save() {
    if (!request || !canSave || !value || submitting.current) return;
    try {
      calendarDay(date);
      if (date > today || (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) throw new Error();
    } catch {
      setError(t.badDate.replace("{day}", today));
      return;
    }
    const splits =
      kind === "expense" && split
        ? categories.expense
            .map((c) => ({ category: c, amount: Number(parts[c] || 0) }))
            .filter((p) => p.amount > 0)
        : undefined;
    if (
      kind === "expense" &&
      (Number(advance) > value ||
        (splits && splits.reduce((n, p) => n + p.amount, Number(advance)) !== value))
    ) {
      setError(t.splitError);
      return;
    }
    try {
      submitting.current = true;
      access.save(
        {
          kind,
          amount: value,
          id: request,
          currency,
          account,
          category,
          fromFund: fund,
          date,
          time: time || undefined,
          merchant: merchant.trim() || undefined,
          note: note.trim() || undefined,
          tags: tags.trim() || undefined,
          advance: Number(advance),
          splits,
          destination,
          fee: Number(fee),
          reference: parent?.id,
        },
        edit,
      );
    } catch (error) {
      setError(
        access.totals && error instanceof Error && error.message === "Check scheduled entry"
          ? t.matchedBefore
          : linked
            ? t.capError
            : edit
              ? t.conflict
              : t.writeError,
      );
      submitting.current = false;
    }
  }
  function accounts(to: boolean) {
    const selected = to ? destination : account;
    const label = to ? t.destination : transfer ? t.source : t.account;
    return (
      <View style={styles.grid} accessibilityLabel={label}>
        {options
          .filter((a) => !to || a.id !== account)
          .map(({ name, id }) => (
            <Button
              key={id}
              accessibilityRole="radio"
              accessibilityLabel={label + ", " + name}
              accessibilityState={{ checked: selected === id }}
              style={[styles.account, compact && styles.wide, selected === id && styles.outlined]}
              onPress={() => {
                if (to) setDestination(id);
                else {
                  setAccount(id);
                  setFund(null);
                  if (id === destination) setDestination(options.find((a) => a.id !== id)?.id);
                }
                setAccountsOpen(false);
              }}
            >
              {selected === id && <Icon name="check" size={16} tint={color.action} />}
              <Text style={[ui.label, styles.shrink]}>{name}</Text>
            </Button>
          ))}
      </View>
    );
  }
  const favoriteKey = kind === "expense" ? (main ?? category) : category;
  const favorite = data?.favorites.includes(favoriteKey);
  const saveText = edit
    ? t.saveChanges
    : transfer
      ? t.saveTransfer
      : kind === "expense"
        ? t.saveExpense
        : kind === "income"
          ? t.saveIncome
          : kind === "refund"
            ? t.refundAction
            : t.repay;
  if (transfer && options.length < 2)
    return <EmptyState title={t.transfer} detail={t.twoAccounts} icon="transfer" />;
  return (
    <>
      {!edit && !linked && (
        <View style={ui.row}>
          <Button
            style={[styles.picker, ui.grow]}
            onPress={() => show("chooser")}
            accessibilityLabel={t.choose}
          >
            <Icon
              name={kind === "transfer" ? "transfer" : kind === "income" ? "income" : "expense"}
              tint={color.action}
            />
            <Text style={[ui.heading, ui.grow]}>{t[kind]}</Text>
            <Icon name="down" />
          </Button>
          {__DEV__ &&
            data &&
            kind === "expense" &&
            !source &&
            !digits &&
            !pending &&
            !merchant &&
            !note &&
            !details && (
              <Button accessibilityLabel={t.scanReceipt} onPress={() => show({ scan: null })}>
                <Icon name="scan" size={26} tint={color.action} />
              </Button>
            )}
          {!!data?.templates.length && (
            <Button accessibilityLabel={t.templates} onPress={() => setTemplates(!templates)}>
              <Icon name="star" tint={color.action} />
            </Button>
          )}
        </View>
      )}
      {templates &&
        data?.templates.map((e) => (
          <Button
            key={e.id}
            style={styles.picker}
            onPress={() => show({ action: "template", id: e.id, version: 0 })}
          >
            <Text style={[ui.label, ui.grow]}>{e.merchant || e.note || t[e.kind]}</Text>
            <Text style={ui.amount}>{formatMoney(e.amount, e.currency, language)}</Text>
          </Button>
        ))}
      {kind === "refund" && <Text style={ui.body}>{t.refundHint}</Text>}
      {pending && (
        <Text style={ui.body}>
          {money(pending.left)} {pending.op}{" "}
          {pending.op === "×" || pending.op === "÷" ? digits : money(Number(digits))}
        </Text>
      )}
      <View style={[styles.picker, { paddingVertical: 6 }]}>
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.amount, ui.grow, (digits.length > 10 || compact) && styles.longAmount]}
        >
          {value === null ? (digits ? t.calcError : money(pending?.left ?? 0)) : money(value)}
        </Text>
        {pending && (
          <Button accessibilityLabel={t.calculate} onPress={() => operator()}>
            <Text style={ui.heading}>=</Text>
          </Button>
        )}
        <Button
          accessibilityLabel={t.clear}
          onPress={() => {
            setDigits("");
            setPending(undefined);
            setError("");
          }}
        >
          <Icon name="close" size={19} />
        </Button>
      </View>
      {!!choices.length && !split && (
        <View style={styles.grid}>
          {choices.map((c) => (
            <Button
              key={c}
              accessibilityState={{
                selected: c === category || (kind === "expense" && main === c),
              }}
              onPress={() => setCategory(c)}
              style={[
                styles.choice,
                compact && styles.half,
                (c === category || (kind === "expense" && main === c)) && styles.selected,
              ]}
            >
              <Icon
                name={
                  labels?.[c as keyof typeof labels]?.icon ??
                  parentCategory(c) ??
                  categories.income.find((k) => k === c) ??
                  "other"
                }
                tint={
                  category === c || (kind === "expense" && main === c) ? color.cream : color.coffee
                }
              />
              <Text
                style={[
                  styles.category,
                  (c === category || (kind === "expense" && main === c)) && styles.inverse,
                ]}
              >
                {data?.favorites.includes(c) ? "★ " : ""}
                {t[c]}
              </Text>
            </Button>
          ))}
        </View>
      )}
      {!details && !split && kind === "expense" && main && category !== main && (
        <Text style={ui.body}>
          {t.subcategory} · {t[budgetCategories.find((c) => c === category) ?? "other"]}
        </Text>
      )}
      {!details && fund && data && (
        <Text style={ui.body}>
          {t.goal} · {goalLabel(fund.goal)}
        </Text>
      )}
      {suggested && !merchant && !edit && !split && (
        <Button
          style={ui.row}
          accessibilityLabel={t.useSuggestion + ", " + suggested}
          onPress={() => setMerchant(suggested)}
        >
          <Icon name="star" size={18} />
          <Text style={[ui.label, styles.shrink]}>{suggested}</Text>
        </Button>
      )}
      {!linked && !transfer && field(t.merchant, merchant, setMerchant)}
      {transfer ? (
        <>
          <View style={styles.grid}>
            {(["from", "to"] as const).map((side) => (
              <Button
                key={side}
                style={[styles.account, compact && styles.wide, { paddingVertical: 8 }]}
                onPress={() => setAccountsOpen(accountsOpen === side ? false : side)}
              >
                <View style={ui.grow}>
                  <Text style={ui.body}>{side === "from" ? t.source : t.destination}</Text>
                  <Text style={ui.label}>
                    {options.find((a) => a.id === (side === "from" ? account : destination))?.name}
                  </Text>
                </View>
                <Icon name="down" size={16} />
              </Button>
            ))}
          </View>
          {accountsOpen && accounts(accountsOpen === "to")}
          {field(t.fee, fee, setFee, true, t.fee + " · " + (currency === "IDR" ? "IDR" : "¢"))}
        </>
      ) : (
        <View style={ui.row}>
          <Button
            style={[styles.account, ui.grow, { flexBasis: 0 }]}
            onPress={() => setAccountsOpen(accountsOpen ? false : "from")}
          >
            <Icon name="wallet" size={18} />
            <Text style={[ui.label, styles.shrink]}>
              {options.find((a) => a.id === account)?.name ?? t.account}
            </Text>
            <Icon name="down" size={16} />
          </Button>
          <Button style={ui.grow} onPress={() => setDetails(!details)}>
            <Text style={ui.link}>{details ? t.less : t.details}</Text>
          </Button>
        </View>
      )}
      {!transfer && accountsOpen && accounts(false)}
      {transfer && (
        <Button onPress={() => setDetails(!details)}>
          <Text style={ui.link}>{details ? t.less : t.details}</Text>
        </Button>
      )}
      {details && (
        <>
          <Text style={ui.label}>
            {t.date} · {t.time}
          </Text>
          <View style={styles.grid}>
            <View style={{ flex: 2 }}>{field(t.date, date, setDate, false, "YYYY-MM-DD")}</View>
            <View style={ui.grow}>{field(t.time, time, setTime, false, "HH:mm")}</View>
          </View>
          {field(t.tags, tags, setTags)}
          {kind === "expense" && !split && main && (
            <Choice
              label={t.subcategory}
              options={[[main, t.general], ...subcategories[main].map((k) => [k, t[k]] as const)]}
              value={category}
              select={setCategory}
            />
          )}
          {data && (positions.length > 0 || fund) && (
            <Choice
              label={transfer ? t.carryFund : t.fundWith}
              options={[
                ["", t.noFund],
                ...positions.map(
                  ({ fund: f, amount }, i) =>
                    [
                      String(i),
                      goalLabel(f.goal) +
                        " · " +
                        (f.account ? options.find((a) => a.id === f.account)?.name : t.global) +
                        " · " +
                        money(amount),
                    ] as const,
                ),
                ...(fund && selected < 0 ? [["prior", goalLabel(fund.goal)] as const] : []),
              ]}
              value={fund ? (selected < 0 ? "prior" : String(selected)) : ""}
              select={(v) => setFund(v === "prior" ? fund : v ? positions[Number(v)].fund : null)}
            />
          )}
          {data && !linked && !transfer && !split && (
            <Button
              style={ui.row}
              onPress={() => {
                try {
                  access.shortcut("favorite", favoriteKey, !favorite);
                } catch {
                  setError(t.writeError);
                }
              }}
            >
              <Icon name="star" tint={color.action} />
              <Text style={ui.link}>{favorite ? t.unfavorite : t.favorite}</Text>
            </Button>
          )}
          {kind === "expense" && (
            <>
              <Button
                style={ui.row}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: split }}
                onPress={() => setSplit(!split)}
              >
                <Icon name={split ? "check" : "plus"} />
                <Text style={ui.label}>{t.split}</Text>
              </Button>
              {split && (
                <>
                  <Text style={ui.body}>{t.splitHint}</Text>
                  {categories.expense.map((c) => (
                    <View style={ui.row} key={c}>
                      <Text style={[ui.label, ui.grow]}>{t[c]}</Text>
                      <View style={ui.grow}>
                        {field(
                          t[c],
                          parts[c] ?? "",
                          (v) => setParts({ ...parts, [c]: v }),
                          true,
                          "0",
                        )}
                      </View>
                    </View>
                  ))}
                </>
              )}
              {data && (
                <>
                  <Text style={ui.label}>{t.advance}</Text>
                  {field(t.advance, advance, setAdvance, true, "0")}
                </>
              )}
              {(!!data || split) && <Text style={ui.body}>{t.minorHint}</Text>}
            </>
          )}
        </>
      )}
      {(!transfer || details) && field(t.note, note, setNote, false, t.noteHint)}
      {!keyboard && (
        <Keypad
          value={digits}
          onChange={(v) => {
            setDigits(v);
            setError("");
          }}
          onOperator={operator}
        />
      )}
      {(!!error || !account || !request) && (
        <Text style={[ui.body, styles.center, { color: color.negative }]} accessibilityRole="alert">
          {error || t.dbError}
        </Text>
      )}
      <Button style={{ backgroundColor: color.coffee }} disabled={!canSave} onPress={save}>
        <Text style={[ui.label, canSave && styles.inverse]}>{saveText}</Text>
      </Button>
    </>
  );
}

const styles = StyleSheet.create({
  picker: {
    ...ui.row,
    paddingHorizontal: space.md,
    backgroundColor: color.sand,
    borderRadius: radius.key,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tile: { flexGrow: 1, gap: 8, minHeight: 96, backgroundColor: color.sand, padding: space.sm },
  amount: { ...ui.amount, fontSize: 28, letterSpacing: -0.6, paddingHorizontal: 4 },
  longAmount: { fontSize: 21 },
  choice: { flexGrow: 1, flexBasis: "21%", padding: 6, gap: 4, backgroundColor: color.sand },
  half: { flexBasis: "45%" },
  selected: { backgroundColor: color.coffee },
  category: { fontFamily: font.bold, fontSize: 12, color: color.ink, textAlign: "center" },
  inverse: { color: color.cream },
  center: { textAlign: "center" },
  account: {
    ...ui.row,
    flexGrow: 1,
    flexBasis: "45%",
    paddingHorizontal: 8,
    backgroundColor: color.paper,
    borderWidth: 1.5,
    borderColor: color.line,
  },
  column: { flexDirection: "column", alignItems: "stretch" },
  wide: { flexBasis: "auto", width: "100%" },
  shrink: { flexShrink: 1 },
  note: {
    ...ui.body,
    minHeight: 48,
    borderRadius: radius.key,
    backgroundColor: color.paper,
    color: color.ink,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: color.line,
  },
  outlined: { borderColor: color.caramel },
});
