import { budgetParent, customKey } from "../../../shared/finance";
import { useRestoredState } from "../ui/resume";
import { portfolioEnabled } from "../data/portfolio";
import { useState, useMemo } from "react";
import { alertFacts } from "../data/alerts";
import { budgetCategories, type Currency } from "../../../shared/finance";
import { Linking, Switch, Text, View } from "react-native";
import { validateRule, type Rule } from "../../../shared/finance/recurrence";
import {
  inactivityDefaults,
  defaultJumatBerkah,
  inspect,
  topics,
  validJumatTime,
  type Schedule,
  type RoutineAction,
} from "../data/routines";
import { categories } from "../data/activity";
import { useAccess } from "../ui/access";
import { useDemo } from "../ui/session";
import { Sheet } from "../ui/Sheet";
import { Button, Card } from "../ui/components";
import { Icon, type SymbolName } from "../ui/Art";
import { keysFor } from "./CustomCategory";
import { color, iconTone, ui } from "../ui/theme";
import { displayDate, formatMoney, locale } from "../ui/copy";
import { Action, Choice, Field, Line, type Totals } from "./WalletParts";
import { activityTarget } from "./Activity";

function Heading({
  name,
  title,
  tone,
}: {
  name: SymbolName;
  title: string;
  tone: keyof typeof iconTone;
}) {
  return (
    <View style={[ui.row, { gap: 12 }]}>
      <View
        style={[
          ui.center,
          { width: 36, height: 36, borderRadius: 13, backgroundColor: iconTone[tone].surface },
        ]}
      >
        <Icon name={name} size={19} tint={iconTone[tone].ink} />
      </View>
      <Text style={[ui.heading, ui.grow]}>{title}</Text>
    </View>
  );
}
function ToggleRow({
  label,
  hint,
  on,
  change,
}: {
  label: string;
  hint?: string;
  on: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <View style={ui.row}>
      <Button
        accessible={false}
        style={[ui.grow, { alignItems: "flex-start" }]}
        onPress={() => change(!on)}
      >
        <Text style={ui.label}>{label}</Text>
        {!!hint && <Text style={[ui.body, { fontSize: 12 }]}>{hint}</Text>}
      </Button>
      <Switch
        accessibilityRole="switch"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ checked: on }}
        value={on}
        onValueChange={change}
        style={{ minHeight: 48, minWidth: 48 }}
        thumbColor={color.paper}
        trackColor={{ true: color.positive, false: color.muted }}
      />
    </View>
  );
}
const frequency = { daily: "everyDay", weekly: "everyWeek", monthly: "everyMonth" } as const;
function clock(time: number, language: "en" | "id") {
  return (
    new Intl.DateTimeFormat(locale[language], {
      timeZone: "Asia/Jakarta",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(time)) + " WIB"
  );
}
export function JumatSettings({
  totals,
  setError,
}: {
  totals: Totals;
  setError: (value: boolean) => void;
}) {
  const { t } = useDemo();
  const { routine, delivery, enableDelivery, profile, sync } = useAccess();
  const { enabled, jumatBerkah = defaultJumatBerkah } = totals.activity.reminders;
  const [jumatTime, setJumatTime] = useState(jumatBerkah.time);
  const [jumatNotice, setJumatNotice] = useState<"saved" | "error" | null>(null);

  const idle = totals.activity.reminders.inactivity ?? inactivityDefaults;
  const alertsActive =
    (profile !== "demo" && (idle.recording || (idle.syncing && sync?.view().enabled))) ||
    enabled.some((k) => portfolioEnabled() || k !== "targetAlerts") ||
    jumatBerkah.enabled;
  function saveJumat(nextEnabled: boolean, nextTime: string) {
    // Switching off must work even when the time field is only partially edited.
    const trimmed = nextEnabled ? nextTime.trim() : jumatBerkah.time;
    if (!validJumatTime(trimmed)) {
      setJumatNotice("error");
      return;
    }
    try {
      routine({ action: "jumatBerkah", enabled: nextEnabled, time: trimmed });
      setJumatTime(trimmed);
      setJumatNotice("saved");
      setError(false);
    } catch {
      setJumatNotice("error");
    }
  }

  return (
    <>
      <Card compact>
        <View accessibilityLiveRegion="polite">
          <Heading
            name="bell"
            title={t[delivery]}
            tone={delivery === "alertsReady" ? "mint" : "amber"}
          />
        </View>
        <Text style={ui.body}>{t.privateAlerts}</Text>
        {alertsActive && delivery === "permissionNeeded" && (
          <Action title={t.allowLocal} primary run={enableDelivery} />
        )}
        {alertsActive && delivery === "alertsDenied" && (
          <Action
            title={t.alertSettings}
            run={() => {
              void Linking.openSettings().catch(() => setError(true));
            }}
          />
        )}
      </Card>
      <Card compact>
        <ToggleRow
          label={t.jumatBerkah}
          hint={t.jumatBerkahHint}
          on={jumatBerkah.enabled}
          change={(value) => saveJumat(value, jumatTime)}
        />
        {jumatBerkah.enabled && (
          <>
            <Choice
              label={t.jumatBerkahTime}
              value={jumatTime}
              options={["07:00", "09:00", "11:00", "13:00"].map((v) => [v, v + " WIB"])}
              select={(v) => saveJumat(true, v)}
            />
            <Field
              temporal="time"
              label={t.jumatBerkahTimeHint}
              value={jumatTime}
              maxLength={5}
              set={(v) => {
                setJumatTime(v);
                setJumatNotice(null);
              }}
            />
            <Action title={t.jumatBerkahSave} run={() => saveJumat(true, jumatTime)} />
            {jumatNotice === "saved" && (
              <Text accessibilityLiveRegion="polite" style={ui.body}>
                {t.jumatBerkahSaved}
              </Text>
            )}
            {jumatNotice === "error" && (
              <Text accessibilityRole="alert" style={{ ...ui.body, color: color.negative }}>
                {t.jumatBerkahError}
              </Text>
            )}
          </>
        )}
      </Card>
    </>
  );
}
export function Reminders({ totals }: { totals: Totals }) {
  const { t, show, language } = useDemo();
  const { routine, profile } = useAccess();
  const [tab, setTab] = useRestoredState("Reminders.tab", "scheduleList");
  const [editing, setEdit] = useRestoredState<"new" | { id: string; version: number } | null>(
    "Reminders.editor",
    null,
  );
  const [error, setError] = useState(false);
  const { schedules, checked, enabled } = totals.activity.reminders;
  const active = schedules.filter((s) => !s.cancelled);

  const edit =
    editing === "new"
      ? "new"
      : active.find((s) => s.rule.id === editing?.id && s.version === editing.version);
  const stopped = schedules.filter((s) => s.cancelled);
  const [showStopped, toggleStopped] = useState(false);
  function apply(command: RoutineAction) {
    try {
      routine(command);
      setError(false);
    } catch {
      setError(true);
    }
  }
  if (edit)
    return (
      <Editor
        totals={totals}
        schedule={edit === "new" ? undefined : edit}
        close={() => setEdit(null)}
      />
    );
  return (
    <Sheet inline full title={t.reminders} onBack={() => show("profile")}>
      <Choice
        value={tab}
        options={[
          ["scheduleList", t.scheduleList],
          ["notifications", t.notifications],
        ]}
        select={setTab}
      />
      {error && (
        <Text accessibilityRole="alert" style={{ ...ui.body, color: color.negative }}>
          {t.routineError}
        </Text>
      )}
      {tab === "notifications" ? (
        <>
          <JumatSettings totals={totals} setError={setError} />
          {profile !== "demo" && (
            <Card compact>
              <Heading name="calendar" tone="amber" title={t.idleTitle} />
              <Text style={ui.body}>{t.idleHint}</Text>
              {(["recording", "syncing"] as const).map((key) => (
                <ToggleRow
                  key={key}
                  label={t[key]}
                  hint={key === "syncing" ? t.idleSyncHint : undefined}
                  on={(totals.activity.reminders.inactivity ?? inactivityDefaults)[key]}
                  change={(value) => apply({ action: "inactivity", key, enabled: value })}
                />
              ))}
            </Card>
          )}
          {[false, true].map((recap) => (
            <Card compact key={String(recap)}>
              <Heading
                name={recap ? "calendar" : "wallet"}
                tone={recap ? "blue" : "mint"}
                title={recap ? t.recapGroup : t.alertGroup}
              />
              {topics
                .filter(
                  (k) =>
                    k.endsWith("Recap") === recap && (portfolioEnabled() || k !== "targetAlerts"),
                )
                .map((topic) => (
                  <ToggleRow
                    key={topic}
                    label={t[topic]}
                    on={enabled.includes(topic)}
                    change={(value) => apply({ action: "toggle", topic, enabled: value })}
                  />
                ))}
            </Card>
          ))}
          <Text style={ui.body}>{t.alertTiming}</Text>
        </>
      ) : (
        <>
          <Card>
            <Heading
              name="calendar"
              tone="peach"
              title={active.length ? t.activeSchedules + " · " + active.length : t.emptyRules}
            />
            <Button
              onPress={() => setEdit("new")}
              style={[ui.row, { backgroundColor: color.coffee, borderRadius: 16, padding: 14 }]}
            >
              <Icon name="plus" tint={color.cream} size={20} />
              <Text style={[ui.label, { color: color.cream }]}>{t.addSchedule}</Text>
            </Button>
            <Text style={ui.body}>{t.scheduleHelp}</Text>
            <Line
              icon="calendar"
              label={t.checkNow}
              hint={checked ? t.checked + " · " + clock(checked, language) : undefined}
              onPress={() => apply({ action: "check" })}
            />
          </Card>
          {enabled.some(
            (key) => key !== "subscriptionAlerts" && (portfolioEnabled() || key !== "targetAlerts"),
          ) && (
            <>
              <Review totals={totals} currency="IDR" />
              <Review totals={totals} currency="USD" />
            </>
          )}
          {active
            .sort((a, b) => a.next.localeCompare(b.next))
            .map((s) => (
              <RuleCard
                key={s.rule.id + "-" + s.version}
                schedule={s}
                totals={totals}
                edit={() => setEdit({ id: s.rule.id, version: s.version })}
                apply={apply}
              />
            ))}
          {!!stopped.length && (
            <Card compact>
              <Button
                accessibilityState={{ expanded: showStopped }}
                style={ui.row}
                onPress={() => toggleStopped(!showStopped)}
              >
                <Text style={[ui.label, ui.grow]}>
                  {t.stopped} · {stopped.length}
                </Text>
                <View style={{ transform: [{ rotate: showStopped ? "90deg" : "0deg" }] }}>
                  <Icon name="next" tint={color.muted} />
                </View>
              </Button>
              {showStopped &&
                stopped.map((s) => <Line key={s.rule.id} label={s.rule.name} hint={t.stopped} />)}
            </Card>
          )}
        </>
      )}
      {profile === "demo" && <Text style={ui.body}>{t.demoTiming}</Text>}
    </Sheet>
  );
}

function Review({ totals, currency }: { totals: Totals; currency: Currency }) {
  const { t, language, show } = useDemo();
  const {
    day,
    activity: {
      book,
      reminders: { enabled },
    },
  } = totals;
  const { periods, targets, bills, limits, from } = useMemo(
    () => alertFacts(book, day, currency, enabled),
    [book, day, currency, enabled],
  );
  if (!(periods.length || targets.length || bills.length || limits.length)) return null;
  const money = (n: number) => formatMoney(n, currency, language);
  return (
    <Card compact>
      <Text style={ui.heading}>
        {displayDate(day, language)} · {currency}
      </Text>
      {periods.map((p) => (
        <Line
          key={p.topic}
          label={p.topic === "weeklyRecap" ? t.lastWeek : t[p.topic]}
          hint={
            (from > p.start ? t.partialPeriod + " · " : "") +
            t.cashIn +
            " " +
            money(p.cashIn) +
            " · " +
            t.cashOut +
            " " +
            money(p.cashOut)
          }
          value={money(p.cashIn - p.cashOut)}
        />
      ))}
      {bills.map((bill, i) => (
        <Line
          key={bill.id + i}
          label={t.due.replace("{date}", displayDate(bill.date, language))}
          value={money(bill.amount)}
          warn={bill.date < day}
          onPress={() => show({ credit: "detail", currency, id: bill.id })}
        />
      ))}
      {limits.map(([id, left]) => (
        <Line
          key={id}
          label={t[customKey(id) ? id : (budgetCategories.find((k) => k === id) ?? "other")]}
          hint={left < 0 ? t.overBudget : left === 0 ? t.budgetReached : t.nearLimit}
          onPress={() => show({ wallet: "budgets", currency })}
        />
      ))}
      {targets.map((i) => (
        <Line
          key={i.ticker}
          label={i.ticker}
          hint={t.targetAlerts}
          value={money(i.target!)}
          onPress={() => show({ stock: "detail", ticker: i.ticker, currency })}
        />
      ))}
    </Card>
  );
}
function RuleCard({
  schedule: s,
  totals,
  edit,
  apply,
}: {
  schedule: Schedule;
  totals: Totals;
  edit: () => void;
  apply: (c: RoutineAction) => void;
}) {
  const { t, language, show } = useDemo();
  const [stopping, stop] = useState(false);
  const { book, rows } = totals.activity;
  const { rule: r, last } = s;
  const review = inspect(s, book, totals.day, totals.reviewedAt);
  const target = { id: r.id, version: s.version };
  const account = book.accounts.find((a) => a.id === r.account)?.name;
  const prior = rows.find((row) => row.id === last?.eventId);
  const match = rows.find((row) => row.id === review.match?.id);
  const due = s.next <= totals.day && review.state !== "snoozed";
  return (
    <Card>
      <Line
        icon={r.kind === "income" ? "income" : "wallet"}
        label={r.name}
        hint={[
          t[r.kind],
          account,
          t[frequency[r.frequency]],
          r.mode === "auto" ? t.autoMode : t.confirmMode,
        ].join(" · ")}
        value={formatMoney(r.amount, r.currency, language)}
      />
      <Text
        style={[
          ui.label,
          {
            padding: 12,
            borderRadius: 12,
            backgroundColor: due ? iconTone.amber.surface : iconTone.blue.surface,
            color: due ? iconTone.amber.ink : iconTone.blue.ink,
          },
        ]}
      >
        {t[review.state]} ·{" "}
        {s.until && review.state === "snoozed"
          ? clock(s.until, language)
          : displayDate(s.next, language)}
      </Text>
      {last && (
        <Line
          label={last.eventId && !prior ? t.removedEntry : t[last.status]}
          hint={displayDate(last.date, language)}
          onPress={prior ? () => show(activityTarget(prior)) : undefined}
        />
      )}
      {match && (
        <>
          <Line
            label={match.event.merchant || t[match.event.kind]}
            hint={displayDate(match.event.date, language)}
            onPress={() => show(activityTarget(match))}
          />
          <Action
            title={t.linkManual}
            run={() => apply({ ...target, action: "manual", eventId: match.id })}
            primary
          />
        </>
      )}
      {review.entry && (
        <Action title={t.postNow} run={() => apply({ ...target, action: "post" })} primary />
      )}
      {due && (
        <View style={{ ...ui.row, flexWrap: "wrap", justifyContent: "space-between" }}>
          <Button onPress={() => apply({ ...target, action: "snooze" })}>
            <Text style={ui.link}>{t.snooze}</Text>
          </Button>
          <Button onPress={() => apply({ ...target, action: "skip" })}>
            <Text style={ui.link}>{t.skipDate}</Text>
          </Button>
        </View>
      )}
      {stopping && <Text style={ui.body}>{t.stopPrompt}</Text>}
      <View style={{ ...ui.row, flexWrap: "wrap", justifyContent: "space-between" }}>
        <Button onPress={stopping ? () => stop(false) : edit}>
          <Text style={ui.link}>{stopping ? t.cancelRestore : t.editRule}</Text>
        </Button>
        <Button onPress={() => (stopping ? apply({ ...target, action: "cancel" }) : stop(true))}>
          <Text style={[ui.label, { color: color.negative }]}>{t.stopRule}</Text>
        </Button>
      </View>
    </Card>
  );
}

function Editor({
  totals,
  schedule,
  close,
}: {
  totals: Totals;
  schedule?: Schedule;
  close: () => void;
}) {
  const { t, language, currency } = useDemo();
  const { routine, newId } = useAccess();
  const { book } = totals.activity;
  const [initial] = useState<Rule>(
    () =>
      schedule?.rule ?? {
        id: newId(),
        name: "",
        currency,
        kind: "expense",
        account: "",
        first: totals.day,
        amount: 0,
        category: "other",
        frequency: "monthly",
        mode: "confirm",
      },
  );
  const key = "Reminders." + (schedule ? schedule.rule.id + "." + schedule.version : "new");
  const [draft, set] = useRestoredState<Rule>(key + ".draft", initial);
  const [amount, setAmount] = useRestoredState(
    key + ".amount",
    draft.amount ? String(draft.amount) : "",
  );
  const custom = totals.settings.custom;
  const choices = [
    ...categories[draft.kind].filter((k) => !totals.settings.labels[k]?.archived),
    ...keysFor(custom, draft.kind),
  ];
  const categoryOptions = choices.flatMap((k) => [
    k,
    ...(draft.kind === "expense" ? keysFor(custom, "expense", k) : []),
  ]);
  if (
    !categoryOptions.some((k) => k === draft.category) &&
    schedule?.rule.category === draft.category
  )
    categoryOptions.push(draft.category as (typeof categoryOptions)[number]);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(false);
  const active = book.accounts.filter(
    (a) => a.currency === draft.currency && !a.archived && a.type !== "asset",
  );
  const account = draft.account || active[0]?.id || "";
  function update(changes: Partial<Rule>) {
    set({ ...draft, ...changes });
    setError(false);
    setConfirm(false);
  }
  function save() {
    try {
      const rule = { ...draft, name: draft.name.trim(), amount: Number(amount), account };
      validateRule(book, rule);
      if (!categoryOptions.some((k) => k === rule.category)) throw Error("Invalid category");
      if (draft.mode === "auto" && !confirm) {
        setConfirm(true);
        return;
      }
      routine({
        action: "save",
        version: schedule?.version,
        rule,
      });
      close();
    } catch {
      setError(true);
      setConfirm(false);
    }
  }
  return (
    <Sheet inline full title={schedule ? t.editRule : t.addSchedule} onBack={close}>
      <Card>
        <Heading name="wallet" title={t.scheduleDetails} tone="teal" />
        <Field label={t.ruleName} value={draft.name} set={(name) => update({ name })} />
        <Choice
          options={[
            ["expense", t.expense],
            ["income", t.income],
          ]}
          value={draft.kind}
          select={(kind) => update({ kind: kind as Rule["kind"], category: "other" })}
        />
        <Choice
          label={t.currencyView}
          options={[
            ["IDR", "IDR"],
            ["USD", "USD"],
          ]}
          value={draft.currency}
          select={(value) => {
            if (value !== draft.currency) {
              update({ currency: value as Rule["currency"], account: "" });
              setAmount("");
            }
          }}
        />
        <Field
          numeric={draft.currency === "USD"}
          formatIdr={draft.currency === "IDR"}
          label={t.amount + " · " + (draft.currency === "USD" ? "USD ¢" : "IDR")}
          value={amount}
          set={(value) => {
            setAmount(value);
            update({});
          }}
        />
        {!!amount && (
          <Text style={ui.amount}>{formatMoney(Number(amount), draft.currency, language)}</Text>
        )}
      </Card>
      <Card>
        {active.length ? (
          <Choice
            label={t.account}
            options={active.map((a) => [a.id, a.name])}
            value={account}
            select={(v) => update({ account: v })}
          />
        ) : (
          <Text style={ui.body}>{t.noAccounts}</Text>
        )}
        <Choice
          label={t.category}
          options={categoryOptions.map((c) => {
            const parent = customKey(c) ? budgetParent(c) : undefined;
            return [
              c,
              parent && parent !== c ? t[parent as keyof typeof t] + " › " + t[c] : t[c] || c,
            ];
          })}
          value={draft.category}
          select={(category) => update({ category })}
        />
      </Card>
      <Card>
        <Heading name="calendar" title={t.scheduleTime} tone="blue" />
        <Field
          temporal="date"
          label={t.firstDate}
          value={draft.first}
          set={(first) => update({ first })}
          maxLength={10}
        />
        <Choice
          label={t.frequency}
          options={Object.entries(frequency).map(([k, v]) => [k, t[v]])}
          value={draft.frequency}
          select={(v) => update({ frequency: v as Rule["frequency"] })}
        />
        <Text style={ui.body}>{t.dateHelp}</Text>
      </Card>
      <Card>
        <Choice
          label={t.mode}
          options={[
            ["confirm", t.confirmMode],
            ["auto", t.autoMode],
          ]}
          value={draft.mode}
          select={(v) => update({ mode: v as Rule["mode"] })}
        />
        <Text style={ui.body}>{draft.mode === "auto" ? t.autoHelp : t.confirmHelp}</Text>
      </Card>
      {confirm && (
        <Text
          style={[
            ui.label,
            { backgroundColor: iconTone.amber.surface, borderRadius: 14, padding: 14 },
          ]}
        >
          {draft.name} · {active.find((a) => a.id === account)?.name} ·{" "}
          {displayDate(draft.first, language)} · {t[frequency[draft.frequency]]} ·{" "}
          {formatMoney(Number(amount), draft.currency, language)}
        </Text>
      )}
      {error && (
        <Text accessibilityRole="alert" style={{ ...ui.body, color: color.negative }}>
          {t.ruleError}
        </Text>
      )}
      <Action title={confirm ? t.confirmSave : t.saveRule} run={save} primary />
    </Sheet>
  );
}
