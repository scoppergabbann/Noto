import { portfolioEnabled } from "../data/portfolio";
import { useState, useMemo } from "react";
import { alertFacts } from "../data/alerts";
import { budgetCategories, type Currency } from "../../../shared/finance";
import { Linking, Switch, Text, View } from "react-native";
import type { Rule } from "../../../shared/finance/recurrence";
import {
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
import { color, ui } from "../ui/theme";
import { displayDate, formatMoney, locale } from "../ui/copy";
import { Action, Choice, Field, Line, type Totals } from "./WalletParts";
import { activityTarget } from "./Activity";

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
export function Reminders({ totals }: { totals: Totals }) {
  const { t, show, language } = useDemo();
  const { routine, delivery, enableDelivery, profile } = useAccess();
  const [tab, setTab] = useState("scheduleList");
  const [edit, setEdit] = useState<"new" | Schedule>();
  const [error, setError] = useState(false);
  const {
    schedules,
    checked,
    enabled,
    jumatBerkah = defaultJumatBerkah,
  } = totals.activity.reminders;
  const [jumatTime, setJumatTime] = useState(jumatBerkah.time);
  const [jumatNotice, setJumatNotice] = useState<"saved" | "error" | null>(null);
  const active = schedules.filter((s) => !s.cancelled);
  const alertsActive =
    enabled.some((k) => portfolioEnabled() || k !== "targetAlerts") || jumatBerkah.enabled;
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
        close={() => setEdit(undefined)}
      />
    );
  return (
    <Sheet full title={t.reminders} onBack={() => show("profile")}>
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
          <Card compact>
            <Text style={ui.heading} accessibilityLiveRegion="polite">
              {t[delivery]}
            </Text>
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
            <View style={ui.row}>
              <Button
                accessible={false}
                style={[ui.grow, { alignItems: "flex-start" }]}
                onPress={() => saveJumat(!jumatBerkah.enabled, jumatTime)}
              >
                <Text style={ui.heading}>{t.jumatBerkah}</Text>
                <Text style={ui.body}>{t.jumatBerkahHint}</Text>
              </Button>
              <View style={{ minWidth: 48, minHeight: 48, ...ui.center }}>
                <Switch
                  accessibilityLabel={t.jumatBerkah}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: jumatBerkah.enabled }}
                  value={jumatBerkah.enabled}
                  onValueChange={(value) => saveJumat(value, jumatTime)}
                  thumbColor={color.paper}
                  trackColor={{ true: color.positive, false: color.muted }}
                />
              </View>
            </View>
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
          <View>
            {topics
              .filter((k) => portfolioEnabled() || k !== "targetAlerts")
              .map((topic) => {
                const on = enabled.includes(topic);
                const change = (value: boolean) =>
                  apply({ action: "toggle", topic, enabled: value });
                return (
                  <View style={ui.row} key={topic}>
                    <Button
                      accessible={false}
                      style={[ui.grow, { alignItems: "flex-start" }]}
                      onPress={() => change(!on)}
                    >
                      <Text style={ui.label}>{t[topic]}</Text>
                    </Button>
                    <View style={{ minWidth: 48, minHeight: 48, ...ui.center }}>
                      <Switch
                        accessibilityLabel={t[topic]}
                        accessibilityRole="switch"
                        accessibilityState={{ checked: on }}
                        value={on}
                        onValueChange={change}
                        thumbColor={color.paper}
                        trackColor={{ true: color.positive, false: color.muted }}
                      />
                    </View>
                  </View>
                );
              })}
          </View>
          <Text style={ui.body}>{t.alertTiming}</Text>
        </>
      ) : (
        <>
          <View style={{ gap: 8 }}>
            <Action title={t.addSchedule} run={() => setEdit("new")} primary />
            <Text style={ui.body}>{t.scheduleHelp}</Text>
            <Line
              icon="calendar"
              label={t.checkNow}
              hint={checked ? t.checked + " · " + clock(checked, language) : undefined}
              onPress={() => apply({ action: "check" })}
            />
          </View>
          {!active.length && <Text style={ui.body}>{t.emptyRules}</Text>}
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
                edit={() => setEdit(s)}
                apply={apply}
              />
            ))}
          {schedules
            .filter((s) => s.cancelled)
            .map((s) => (
              <Line key={s.rule.id} label={s.rule.name} hint={t.stopped} />
            ))}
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
      {limits.map(([id]) => (
        <Line
          key={id}
          label={t[budgetCategories.find((k) => k === id) ?? "other"]}
          hint={t.budgetAlerts}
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
        label={r.name}
        hint={[
          t[r.kind],
          account,
          t[frequency[r.frequency]],
          r.mode === "auto" ? t.autoMode : t.confirmMode,
        ].join(" · ")}
        value={formatMoney(r.amount, r.currency, language)}
      />
      <Text style={ui.label}>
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
  const [draft, set] = useState<Rule>(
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
  const [amount, setAmount] = useState(draft.amount ? String(draft.amount) : "");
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
    if (draft.mode === "auto" && !confirm) {
      setConfirm(true);
      return;
    }
    try {
      routine({
        action: "save",
        version: schedule?.version,
        rule: { ...draft, name: draft.name.trim(), amount: Number(amount), account },
      });
      close();
    } catch {
      setError(true);
      setConfirm(false);
    }
  }
  return (
    <Sheet full title={schedule ? t.editRule : t.addSchedule} onBack={close}>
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
        options={categories[draft.kind].map((c) => [c, t[c]])}
        value={draft.category}
        select={(category) => update({ category })}
      />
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
      {confirm && (
        <Text style={ui.label}>
          {draft.name} · {draft.first} · {formatMoney(Number(amount), draft.currency, language)}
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
