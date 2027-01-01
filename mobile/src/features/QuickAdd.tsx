import { CustomCategory, keysFor } from "./CustomCategory";
import { customKey, budgetParent } from "../../../shared/finance";
import { suggestEntry, possibleDuplicate } from "../data/smartEntry";
import { terbilang } from "../data/terbilang";
import { useRestoredState } from "../ui/resume";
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
import { Choice, Field, formatTemporal, goalName, IdrInput } from "./WalletParts";
import { Sheet } from "../ui/Sheet";
import { useEffect, useState, useRef } from "react";
import { Keyboard, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Icon, type SymbolName } from "../ui/Art";
import { Button, EmptyState } from "../ui/components";
import { displayDate, formatMoney } from "../ui/copy";
import { Keypad } from "../ui/Keypad";
import { useAccess } from "../ui/access";
import { kinds, useDemo, type Kind } from "../ui/session";
import { color, font, iconTone, radius, space, ui } from "../ui/theme";

const tones = {
  expense: iconTone.peach,
  income: iconTone.mint,
  transfer: iconTone.blue,
  investment: iconTone.teal,
  payment: iconTone.amber,
  allocation: iconTone.rose,
  gold: iconTone.amber,
};

export function TypeGrid({ investments = false }: { investments?: boolean }) {
  const { totals } = useAccess();
  const { t, show, currency } = useDemo();
  const { width, fontScale } = useWindowDimensions();
  const options = kinds.filter((kind) => {
    if (!totals) return kind === "income" || kind === "expense";
    return kind !== "investment" || currency === "IDR" || portfolioEnabled();
  });
  const available = Math.min(width, 590) - 2 * space.page;
  const columns =
    !investments && options.length >= 3 && available >= 3 * 102 * fontScale + 2 * space.sm
      ? 3
      : available >= 2 * 102 * fontScale + space.sm
        ? 2
        : 1;
  function tile(icon: SymbolName & keyof typeof tones, label: string, onPress: () => void) {
    const tone = tones[icon];
    return (
      <Button
        key={icon}
        onPress={onPress}
        style={[styles.tile, { flexBasis: columns === 3 ? "31%" : columns === 2 ? "47%" : "100%" }]}
      >
        <View style={[styles.tileIcon, { backgroundColor: tone.surface }]}>
          <Icon name={icon} size={24} tint={tone.ink} />
        </View>
        <Text style={styles.tileLabel}>{label}</Text>
      </Button>
    );
  }
  return (
    <View style={styles.grid}>
      {investments
        ? [
            tile("investment", t.stock, () => show("idx")),
            tile("gold", t.priceGold, () => show({ bullion: "" })),
          ]
        : options.map((kind) => tile(kind, t[kind], () => show(kind)))}
    </View>
  );
}

type EntryDraft = {
  account?: string;
  destination?: string;
  category: string;
  digits: string;
  fee: string;
  date: string;
  time: string;
  merchant: string;
  note: string;
  tags: string;
  details: boolean;
  advance: string;
  split: boolean;
  parts: Record<string, string>;
  fund: Fund | null;
};

export function EntrySheet({ panel }: { panel: "income" | "expense" | "transfer" | "chooser" }) {
  const { t, show } = useDemo();
  const [drafts, setDrafts] = useRestoredState<Partial<Record<Kind, EntryDraft>>>("entries", {});
  return (
    <Sheet full={panel !== "chooser"} title={panel === "chooser" ? t.choose : t.add}>
      {panel === "chooser" ? (
        <TypeGrid />
      ) : (
        <QuickAdd
          key={panel}
          kind={panel}
          draft={drafts[panel]}
          onChoose={(draft) => {
            setDrafts((current) => ({ ...current, [panel]: draft }));
            show("chooser");
          }}
        />
      )}
    </Sheet>
  );
}

type Props = {
  draft?: EntryDraft;
  onChoose?: (draft: EntryDraft) => void;
  kind: Exclude<Kind, "allocation" | "payment" | "investment"> | "refund" | "reimbursement";
  source?: Transaction;
  edit?: Target;
  changed?: boolean;
  parent?: Transaction;
};
export function QuickAdd(props: Props) {
  const { kind } = props;

  return <Form {...props} kind={kind} />;
}
function Form({
  kind,
  source,
  edit,
  changed,
  parent,
  draft,
  onChoose,
}: Props & { kind: Transaction["kind"] }) {
  const { language, currency: preferred, t, show } = useDemo();
  const access = useAccess();
  const data = access.balancesHidden ? undefined : access.totals?.activity;
  const sessionKey =
    "entry." +
    kind +
    "." +
    (edit?.id ?? source?.id ?? parent?.id ?? "new") +
    "." +
    (edit?.version ?? 0);
  const draftKey = (name: string) => sessionKey + "." + name;
  const [currency] = useRestoredState(
    draftKey("currency"),
    source?.currency ?? parent?.currency ?? preferred,
  );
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
  const [account, setAccount] = useRestoredState(
    draftKey("account"),
    source && !edit
      ? options.find((a) => a.id === source.account)?.id
      : [
          draft?.account,
          source?.account,
          parent?.account,
          last && "account" in last ? last.account : undefined,
          options[0]?.id,
        ].find((id) => options.some((a) => a.id === id)),
  );
  const [fund, setFund] = useRestoredState<Fund | null>(
    draftKey("fund"),
    draft ? draft.fund : source && "fromFund" in source ? (source.fromFund ?? null) : null,
  );
  const [destination, setDestination] = useRestoredState(
    draftKey("destination"),
    draft?.destination ??
      (source?.kind === "transfer" &&
      options.some((a) => a.id === source.destination && a.id !== account)
        ? source.destination
        : source?.kind === "transfer" && !edit
          ? undefined
          : options.find((a) => a.id !== account)?.id),
  );
  const [digits, setDigits] = useRestoredState(
    draftKey("digits"),
    draft?.digits ?? (source ? String(source.amount) : ""),
  );
  const [review, setReview] = useRestoredState(draftKey("review"), false);
  const [padOpen, setPadOpen] = useRestoredState(draftKey("padOpen"), true);
  const [fee, setFee] = useRestoredState(
    draftKey("fee"),
    draft?.fee ?? (source?.kind === "transfer" && source.fee ? String(source.fee) : ""),
  );
  const [note, setNote] = useRestoredState(draftKey("note"), draft?.note ?? source?.note ?? "");
  const [merchant, setMerchant] = useRestoredState(
    draftKey("merchant"),
    draft?.merchant ?? source?.merchant ?? "",
  );
  const [tags, setTags] = useRestoredState(draftKey("tags"), draft?.tags ?? source?.tags ?? "");
  const [date, setDate] = useRestoredState(
    draftKey("date"),
    draft?.date ?? (edit ? source!.date : today),
  );
  const [time, setTime] = useRestoredState(
    draftKey("time"),
    draft?.time ?? (edit ? (source?.time ?? "") : ""),
  );
  const [details, setDetails] = useRestoredState(draftKey("details"), draft?.details ?? !!edit);
  const [templates, setTemplates] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState<"from" | "to" | false>(false);
  const [keyboard, setKeyboard] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const [advance, setAdvance] = useRestoredState(
    draftKey("advance"),
    draft?.advance ?? (source?.kind === "expense" && source.advance ? String(source.advance) : ""),
  );
  const [split, setSplit] = useRestoredState(
    draftKey("split"),
    draft?.split ?? (source?.kind === "expense" && source.splits.length > 1),
  );
  const [parts, setParts] = useRestoredState<Record<string, string>>(
    draftKey("parts"),
    draft?.parts ??
      (source?.kind === "expense"
        ? Object.fromEntries(source.splits.map((p) => [p.category, String(p.amount)]))
        : {}),
  );
  const linked = kind === "refund" || kind === "reimbursement";
  const transfer = kind === "transfer";
  const custom = access.totals?.settings.custom;
  const expenses = [...categories.expense, ...keysFor(custom, "expense")];
  const splitKeys = [
    ...expenses,
    ...Object.keys(parts)
      .filter(customKey)
      .filter((k) => !expenses.includes(k)),
  ];
  const permitted =
    kind === "income"
      ? [...categories.income, ...keysFor(custom, "income")]
      : kind === "expense"
        ? expenses
        : kind === "refund" && parent?.kind === "expense"
          ? [...budgetCategories, ...Object.keys(custom ?? {}).filter(customKey)].filter((c) =>
              parent.splits.some((p) => p.category === c),
            )
          : [];
  const labels = access.totals?.settings.labels;
  const choices = [...permitted]
    .filter((c) => kind === "refund" || source || !labels?.[c as keyof typeof labels]?.archived)
    .sort(
      (a, b) =>
        Number(data?.favorites.includes(b) ?? false) - Number(data?.favorites.includes(a) ?? false),
    );
  const [category, setCategory] = useRestoredState<string>(
    draftKey("category"),
    draft?.category ??
      (source?.kind === "expense"
        ? (source.splits[0]?.category ?? "other")
        : source && "category" in source
          ? (source.category ?? "other")
          : (choices[0] ?? "other")),
  );
  const main = budgetParent(category);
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
  const hint =
    data && !linked && !edit && !source && !transfer && !review
      ? suggestEntry(
          data.book.events,
          { kind, currency, merchant },
          choices,
          options.map((a) => a.id),
        )
      : undefined;
  const suggestedAccount = options.find((a) => a.id === hint?.account && a.id !== account);
  const suggestedCategory = choices.find((c) => c === hint?.category && c !== category);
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
  const value = Number(digits);
  const money = (n: number) => formatMoney(n, currency, language);
  const field = (
    label: string,
    text: string,
    update: (text: string) => void,
    numeric = false,
    hint = label,
  ) => {
    const temporal = hint === "HH:mm" ? "time" : undefined;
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
        maxLength={temporal ? 5 : numeric ? 15 : 120}
      />
    );
  };
  const canSave =
    !changed &&
    !!request &&
    !!account &&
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
        ? splitKeys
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
    if (!edit && !linked && !review) {
      Keyboard.dismiss();
      setError("");
      setReview(true);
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
  function toggleFavorite(key: string) {
    if (!data) return;
    try {
      access.shortcut("favorite", key, !data.favorites.includes(key));
    } catch {
      setError(t.writeError);
    }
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
  if (review) {
    const similar =
      access.totals &&
      !edit &&
      !linked &&
      possibleDuplicate(access.totals.activity.book.events, {
        kind,
        currency,
        merchant,
        date,
        account,
        destination,
        amount: value,
      });
    const rows = [
      [transfer ? t.source : t.account, options.find((a) => a.id === account)?.name],
      ...(transfer
        ? [
            [t.destination, options.find((a) => a.id === destination)?.name],
            [t.fee, money(Number(fee))],
            [t.totalDebit, money(value + Number(fee))],
          ]
        : split
          ? splitKeys
              .filter((c) => Number(parts[c]) > 0)
              .map((c) => [t[c], money(Number(parts[c]))])
          : [[t.category, t[category as keyof typeof t]]]),
      [t.goal, fund ? goalLabel(fund.goal) : ""],
      [t.advance, Number(advance) > 0 ? money(Number(advance)) : ""],
      [t.date, [displayDate(date, language), time].filter(Boolean).join(" · ")],
      [t.merchant, merchant],
      [t.note, note],
      [t.tags, tags],
    ];
    return (
      <>
        <View style={[styles.numberBlock, { backgroundColor: color.coffee }]}>
          <Text style={[ui.label, { color: color.cream }]}>
            {t[kind]} · {t.amount}
          </Text>
          <Text style={[ui.amount, { color: color.cream }]}>{money(value)}</Text>
        </View>
        <View style={styles.numberBlock}>
          {rows.map(([label, text], index) =>
            text ? (
              <View
                key={index}
                style={[ui.row, { flexWrap: "wrap", justifyContent: "space-between" }]}
              >
                <Text style={ui.body}>{label}</Text>
                <Text style={[ui.label, styles.shrink]}>{text}</Text>
              </View>
            ) : null,
          )}
        </View>
        {!!error && (
          <Text accessibilityRole="alert" style={ui.body}>
            {error}
          </Text>
        )}
        {similar && (
          <Text accessibilityRole="alert" style={[ui.body, { color: color.negative }]}>
            {t.similarEntry}
          </Text>
        )}
        <Button style={styles.save} disabled={!canSave} onPress={save}>
          <Text style={[ui.label, styles.inverse]}>{similar ? t.saveAnyway : saveText}</Text>
        </Button>
        <Button onPress={() => setReview(false)}>
          <Text style={ui.link}>{t.back}</Text>
        </Button>
      </>
    );
  }
  return (
    <>
      {!edit && !linked && (
        <View style={ui.row}>
          <Button
            style={[styles.picker, ui.grow]}
            onPress={() => {
              if (!onChoose) return show("chooser");
              onChoose({
                account,
                destination,
                category,
                digits,
                fee,
                date,
                time,
                merchant,
                note,
                tags,
                details,
                advance,
                split,
                parts,
                fund,
              });
            }}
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
            !merchant &&
            !note &&
            !details && (
              <Button accessibilityLabel={t.scanReceipt} onPress={() => show({ scan: null })}>
                <Icon name="scan" size={26} tint={color.action} />
              </Button>
            )}
          {!!data?.templates.length && (
            <Button
              accessibilityState={{ expanded: templates }}
              accessibilityLabel={t.templates}
              onPress={() => setTemplates(!templates)}
            >
              <Icon name="star" tint={color.action} />
            </Button>
          )}
        </View>
      )}
      {templates &&
        data?.templates
          .slice()
          .sort((a, b) => Number(b.kind === kind) - Number(a.kind === kind))
          .map((e) => (
            <Button
              key={e.id}
              style={styles.picker}
              onPress={() => show({ action: "template", id: e.id, version: 0 })}
            >
              <View style={ui.grow}>
                <Text style={ui.label}>{e.merchant || e.note || t[e.kind]}</Text>
                <Text style={ui.body}>
                  {[t[e.kind], data.book.accounts.find((a) => a.id === e.account)?.name]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
              </View>
              <Text style={ui.amount}>{formatMoney(e.amount, e.currency, language)}</Text>
            </Button>
          ))}
      {kind === "refund" && <Text style={ui.body}>{t.refundHint}</Text>}
      <View style={styles.numberBlock}>
        <View style={ui.row}>
          <Button
            style={ui.grow}
            accessibilityLabel={t.amount}
            accessibilityState={{ expanded: padOpen && !keyboard }}
            onPress={() => {
              Keyboard.dismiss();
              setPadOpen(keyboard || !padOpen);
            }}
          >
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.amount, (digits.length > 10 || compact) && styles.longAmount]}
            >
              {money(value)}
            </Text>
          </Button>
          <Button
            accessibilityLabel={t.clear}
            onPress={() => {
              setDigits("");
              setPadOpen(true);
              setError("");
              Keyboard.dismiss();
            }}
          >
            <Icon name="close" size={19} />
          </Button>
        </View>
        {language === "id" && currency === "IDR" && !!digits && (
          <Text style={[ui.body, { fontSize: 13, textAlign: "center" }]}>{terbilang(value)}</Text>
        )}
        {padOpen && !keyboard && (
          <>
            <Keypad
              value={digits}
              onChange={(v) => {
                setDigits(v);
                setError("");
              }}
            />
            <Button onPress={() => setPadOpen(false)}>
              <Text style={ui.link}>{t.finishAmount}</Text>
            </Button>
          </>
        )}
      </View>
      {source && !edit && (
        <Text style={ui.body}>
          {t.duplicate} · {displayDate(source.date, language)}
        </Text>
      )}
      {!!choices.length && !split && (
        <View style={styles.grid}>
          {choices.map((c) => (
            <Button
              key={c}
              accessibilityState={{
                selected: c === category || (kind === "expense" && main === c),
              }}
              onPress={() => setCategory(c)}
              accessibilityHint={data && !linked ? t.holdFavorite : undefined}
              onLongPress={data && !linked ? () => toggleFavorite(c) : undefined}
              style={[
                styles.choice,
                compact && styles.half,
                (c === category || (kind === "expense" && main === c)) && styles.selected,
              ]}
            >
              <Icon
                name={
                  labels?.[c as keyof typeof labels]?.icon ??
                  (customKey(c) ? custom?.[c]?.icon : undefined) ??
                  parentCategory(c) ??
                  categories.income.find((k) => k === c) ??
                  "other"
                }
                tint={
                  category === c || (kind === "expense" && main === c)
                    ? color.cream
                    : customKey(c)
                      ? custom?.[c]?.color
                      : color.coffee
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
      {data && !split && (kind === "expense" || kind === "income") && (
        <CustomCategory kind={kind} onSave={setCategory} />
      )}
      {!details && !split && kind === "expense" && main && category !== main && (
        <Text style={ui.body}>
          {t.subcategory} ·{" "}
          {
            t[
              customKey(category)
                ? category
                : (budgetCategories.find((c) => c === category) ?? "other")
            ]
          }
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
      {!split && suggestedCategory && (
        <Button style={styles.picker} onPress={() => setCategory(suggestedCategory)}>
          <Text style={ui.body}>{t.suggestCategory}</Text>
          <Text style={[ui.link, styles.shrink]}>{t[suggestedCategory]}</Text>
        </Button>
      )}
      {suggestedAccount && !fund && (
        <Button
          style={styles.picker}
          onPress={() => {
            setAccount(suggestedAccount.id);
            setAccountsOpen(false);
          }}
        >
          <Text style={ui.body}>{t.suggestAccount}</Text>
          <Text style={[ui.link, styles.shrink]}>{suggestedAccount.name}</Text>
        </Button>
      )}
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
          <View style={[ui.row, { flexWrap: "wrap" }]}>
            <Text style={[ui.body, ui.grow]}>{t.totalDebit}</Text>
            <Text style={ui.amount}>{money(value + Number(fee))}</Text>
          </View>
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
        <View style={styles.numberBlock}>
          <View style={[ui.row, { alignItems: "flex-end" }]}>
            <View style={{ flex: 2 }}>
              <Field
                temporal="date"
                label={t.date}
                value={date}
                set={(v) => {
                  setDate(v);
                  setError("");
                }}
              />
            </View>
            <View style={ui.grow}>
              <Text style={ui.label}>{t.time}</Text>
              {field(t.time, time, setTime, false, "HH:mm")}
            </View>
          </View>
          {field(t.tags, tags, setTags)}
          {kind === "expense" && !split && main && (
            <Choice
              label={t.subcategory}
              options={[
                [main, t.general],
                ...[
                  ...(customKey(main) ? [] : subcategories[main as keyof typeof subcategories]),
                  ...keysFor(custom, "expense", main),
                ].map((k) => [k, t[k]] as const),
              ]}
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
            <Button style={ui.row} onPress={() => toggleFavorite(favoriteKey)}>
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
                  {splitKeys.map((c) => (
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
        </View>
      )}
      {(!transfer || details) && field(t.note, note, setNote, false, t.noteHint)}
      {(!!error || !account || !request) && (
        <Text style={[ui.body, styles.center, { color: color.negative }]} accessibilityRole="alert">
          {error || t.dbError}
        </Text>
      )}
      {changed && source && (
        <View style={styles.numberBlock}>
          <Text accessibilityRole="alert" style={[ui.label, { color: color.negative }]}>
            {t.changedDraft}
          </Text>
          <Text style={ui.amount}>
            {formatMoney(source.amount, source.currency, language)} · {source.date}
          </Text>
          <Text style={ui.body}>{[source.merchant, source.note].filter(Boolean).join(" · ")}</Text>
        </View>
      )}
      <Button style={styles.save} disabled={!canSave} onPress={save}>
        <Text style={[ui.label, canSave && styles.inverse]}>
          {edit || linked ? saveText : t.reviewTransaction}
        </Text>
      </Button>
    </>
  );
}

const styles = StyleSheet.create({
  numberBlock: {
    gap: space.md,
    backgroundColor: color.paper,
    padding: space.md,
    borderRadius: radius.card,
  },
  save: { backgroundColor: color.coffee, minHeight: 52, borderRadius: 17 },
  picker: {
    ...ui.row,
    paddingHorizontal: space.md,
    backgroundColor: color.paper,
    borderRadius: radius.key,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: space.sm, rowGap: space.page },
  tile: { flexGrow: 1, gap: space.sm, paddingVertical: space.xs },
  tileIcon: { ...ui.center, width: 50, height: 50, borderRadius: 18 },
  tileLabel: { ...ui.label, fontSize: 13, textAlign: "center" },
  amount: { ...ui.amount, fontSize: 28, letterSpacing: -0.6, paddingHorizontal: 4 },
  longAmount: { fontSize: 21 },
  choice: {
    flexGrow: 1,
    flexBasis: "21%",
    paddingVertical: 10,
    paddingHorizontal: 4,
    gap: 6,
    backgroundColor: color.paper,
  },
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
