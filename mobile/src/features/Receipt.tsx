import { customKey, budgetCategories } from "../../../shared/finance";
import { useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { useAccess } from "../ui/access";
import { useDemo, type TransactionPanel } from "../ui/session";
import { Sheet } from "../ui/Sheet";
import { StatusRow, Button, Card } from "../ui/components";
import { Icon } from "../ui/Art";
import { color, ui, font, space, iconTone, radius, shadow } from "../ui/theme";
import { displayDate, locale, formatMoney } from "../ui/copy";
import { categoryOf, sign, symbol } from "./Activity";
import { goalName } from "./WalletParts";
import { QuickAdd } from "./QuickAdd";

function Line({ label, text }: { label: string; text?: string }) {
  if (!text) return null;
  return (
    <View style={styles.line}>
      <Text style={ui.body}>{label}</Text>
      <Text style={[ui.label, styles.value]}>{text}</Text>
    </View>
  );
}
export function TransactionPanelView({ panel }: { panel: TransactionPanel }) {
  const access = useAccess();
  const data = access.totals?.activity;
  const { t, language, show } = useDemo();
  const [failed, setFailed] = useState(false);
  const [removeId, setRemoveId] = useState<string>();
  const [more, setMore] = useState(false);
  if (!data) return null;
  const { action, id, version } = panel;
  const row = data.rows.find((r) => r.id === id);
  function go(action: TransactionPanel["action"]) {
    show({ action, id, version });
  }
  function attempt(fn: () => void) {
    setFailed(false);
    try {
      fn();
    } catch {
      setFailed(true);
    }
  }
  const error = failed && (
    <Text accessibilityRole="alert" style={styles.error}>
      {t.conflict}
    </Text>
  );
  if (action === "deleted")
    return (
      <Sheet inline title={t.removed}>
        {error}
        <Button style={styles.primary} onPress={() => attempt(() => access.undo({ id, version }))}>
          <Text style={styles.light}>{t.undo}</Text>
        </Button>
      </Sheet>
    );
  function removeTemplate() {
    if (removeId !== id) return setRemoveId(id);
    attempt(() => {
      access.shortcut("template", id, false);
      setRemoveId(undefined);
      if (action === "template") show(null);
    });
  }
  const confirmRemoval = removeId === id && (
    <>
      <Text accessibilityRole="alert" style={ui.body}>
        {t.removeTemplateHint}
      </Text>
      <Button onPress={() => setRemoveId(undefined)}>
        <Text style={ui.link}>{t.cancelRestore}</Text>
      </Button>
    </>
  );
  if (action === "template") {
    const source = data.templates.find((e) => e.id === id);
    return (
      <Sheet inline title={t.templates}>
        {source && (
          <>
            {confirmRemoval}
            <Button onPress={removeTemplate}>
              <Text style={ui.link}>{t.dropTemplate}</Text>
            </Button>
            {error}
            <QuickAdd kind={source.kind} source={source} />
          </>
        )}
      </Sheet>
    );
  }
  if (!row || (row.version !== version && action !== "edit"))
    return (
      <Sheet inline full title={t.receipt}>
        <Text style={ui.body}>{t.conflict}</Text>
      </Sheet>
    );
  const e = row.event;
  if (e.kind === "gold" || e.kind === "stock" || e.kind === "purchase" || e.kind === "payment")
    return null;
  const money = (value: number) => formatMoney(value, e.currency, language);
  const linked = e.kind === "refund" || e.kind === "reimbursement";
  const original = linked ? data.rows.find((r) => r.id === e.reference) : undefined;
  const title = e.merchant || t[categoryOf(e) ?? e.kind];
  const back = () => go("receipt");
  if (action === "confirm")
    return (
      <Sheet inline title={t.deleteEntry} onBack={back}>
        <Card compact>
          <Text style={ui.heading}>{title}</Text>
          <Text style={ui.amount}>{money(e.amount)}</Text>
          <StatusRow warning text={t.confirmDelete} />
        </Card>
        {error}
        <Button
          style={[styles.primary, { backgroundColor: color.negative }]}
          onPress={() => attempt(() => access.remove({ id, version }))}
        >
          <Text style={styles.light}>{t.deleteEntry}</Text>
        </Button>
        <Button onPress={back}>
          <Text style={ui.label}>{t.cancelRestore}</Text>
        </Button>
      </Sheet>
    );
  if (action === "audit")
    return (
      <Sheet inline full title={t.audit} onBack={back}>
        {data.history.get(id)?.map((rev, index, all) => (
          <Card compact key={rev.version}>
            <Line
              label={
                t.revision +
                " " +
                rev.version +
                " · " +
                (index === 0
                  ? t.created
                  : rev.state === "reversed"
                    ? t.deleted
                    : all[index - 1].state === "reversed"
                      ? t.restored
                      : t.changed)
              }
              text={formatMoney(rev.amount, rev.currency, language)}
            />
            <Text style={ui.body}>
              {displayDate(rev.day, language)} ·{" "}
              {new Intl.DateTimeFormat(locale[language], {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Jakarta",
              }).format(new Date(rev.recordedAt))}
            </Text>
          </Card>
        ))}
      </Sheet>
    );
  if (action === "refund" || action === "reimbursement")
    return (
      <Sheet inline full title={action === "refund" ? t.refundAction : t.repay} onBack={back}>
        <QuickAdd kind={action} parent={e} />
      </Sheet>
    );
  if (action === "duplicate" || action === "edit")
    return (
      <Sheet inline full title={action === "edit" ? t.edit : t.duplicate} onBack={back}>
        <QuickAdd
          kind={e.kind}
          source={e}
          parent={original?.event.kind === "expense" ? original.event : undefined}
          changed={action === "edit" && row.version !== version}
          edit={action === "edit" ? { id, version } : undefined}
        />
      </Sheet>
    );
  const saved = data.templates.some((entry) => entry.id === id);
  return (
    <Sheet inline full title={t.receipt}>
      <View style={styles.header}>
        <View
          style={[
            styles.icon,
            {
              backgroundColor:
                e.kind === "expense"
                  ? iconTone.peach.surface
                  : e.kind === "transfer"
                    ? iconTone.blue.surface
                    : iconTone.mint.surface,
            },
          ]}
        >
          <Icon name={symbol(e)} tint={color.coffee} size={30} />
        </View>
        <Text style={ui.heading}>{title}</Text>
        <Text
          style={[
            styles.amount,
            {
              color:
                e.kind === "expense"
                  ? color.negative
                  : e.kind === "transfer"
                    ? color.ink
                    : color.positive,
            },
          ]}
        >
          {sign(e)}
          {money(e.amount)}
        </Text>
      </View>
      <Card compact>
        <Line
          label={t.date}
          text={[
            new Intl.DateTimeFormat(locale[language], {
              dateStyle: "medium",
              timeZone: "UTC",
            }).format(new Date(e.date)),
            e.time,
          ]
            .filter(Boolean)
            .join(", ")}
        />
        <Line label={t.category} text={t[categoryOf(e) ?? e.kind]} />
        <Line label={row.destination ? t.source : t.account} text={row.account} />
        <Line label={t.destination} text={row.destination} />
        {"fromFund" in e && e.fromFund && (
          <Line label={t.goal} text={goalName(e.fromFund.goal, t)} />
        )}
        {e.kind === "transfer" && !!e.fee && <Line label={t.fee} text={money(e.fee)} />}
        {e.kind === "expense" && (
          <>
            {(e.splits.length > 1 || !!e.advance) &&
              e.splits.map((s, i) => (
                <Line
                  key={i}
                  label={
                    t[
                      customKey(s.category)
                        ? s.category
                        : (budgetCategories.find((c) => c === s.category) ?? "other")
                    ]
                  }
                  text={money(s.amount)}
                />
              ))}
            {!!e.advance && <Line label={t.advance} text={money(e.advance)} />}
          </>
        )}
        <Line label={t.note} text={e.note} />
        <Line label={t.tags} text={e.tags} />
      </Card>
      {original && (
        <Button
          onPress={() => show({ action: "receipt", id: original.id, version: original.version })}
        >
          <Text style={ui.link}>
            {t.linked} · {money(original.event.amount)}
          </Text>
        </Button>
      )}
      {data.rows
        .filter((r) => "reference" in r.event && r.event.reference === id)
        .map((r) => (
          <Button
            key={r.id}
            onPress={() => show({ action: "receipt", id: r.id, version: r.version })}
          >
            <Text style={ui.link}>
              {t[r.event.kind]} · {money(r.event.amount)}
            </Text>
          </Button>
        ))}
      {error}
      <View style={ui.row}>
        <Button style={[styles.primary, ui.grow]} onPress={() => go("edit")}>
          <Icon name="edit" tint={color.cream} size={18} />
          <Text style={styles.light}>{t.edit}</Text>
        </Button>
        <Button
          style={styles.more}
          accessibilityLabel={t.details}
          accessibilityState={{ expanded: more }}
          onPress={() => setMore(!more)}
        >
          <Icon name="other" />
        </Button>
      </View>
      {more && (
        <Card compact>
          {!linked && (
            <>
              <Button onPress={() => go("duplicate")}>
                <Text style={ui.link}>{t.duplicate}</Text>
              </Button>
              {saved && confirmRemoval}
              <Button
                onPress={
                  saved
                    ? removeTemplate
                    : () => attempt(() => access.shortcut("template", id, true))
                }
              >
                <Text style={ui.link}>{saved ? t.dropTemplate : t.makeTemplate}</Text>
              </Button>
            </>
          )}
          {e.kind === "expense" && e.splits.length > 0 && (
            <Button onPress={() => go("refund")}>
              <Text style={ui.link}>{t.refundAction}</Text>
            </Button>
          )}
          {e.kind === "expense" && !!e.advance && (
            <Button onPress={() => go("reimbursement")}>
              <Text style={ui.link}>{t.repay}</Text>
            </Button>
          )}
          <Button onPress={() => go("audit")}>
            <Text style={ui.link}>{t.audit}</Text>
          </Button>
          <Button onPress={() => go("confirm")}>
            <Text style={styles.error}>{t.deleteEntry}</Text>
          </Button>
        </Card>
      )}
    </Sheet>
  );
}
const styles = StyleSheet.create({
  header: {
    ...ui.center,
    ...shadow,
    gap: space.sm,
    backgroundColor: color.paper,
    padding: space.page,
    borderRadius: radius.card,
  },
  icon: { ...ui.center, width: 58, height: 58, borderRadius: 20 },
  amount: { ...ui.amount, fontSize: 26, textAlign: "center" },
  line: { ...ui.row, justifyContent: "space-between", flexWrap: "wrap", paddingVertical: space.xs },
  value: { flexShrink: 1, fontFamily: font.bold },
  primary: { ...ui.row, backgroundColor: color.coffee, padding: space.md },
  more: { backgroundColor: color.sand },
  error: { ...ui.label, color: color.negative },
  light: { ...ui.label, color: color.cream, flexShrink: 1 },
});
