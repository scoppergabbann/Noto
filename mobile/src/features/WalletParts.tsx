import { View, Text, TextInput, StyleSheet, useWindowDimensions } from "react-native";
import { Button } from "../ui/components";
import { Icon, type SymbolName } from "../ui/Art";
import { color, ui } from "../ui/theme";
import { useDemo } from "../ui/session";
import { formatMoney } from "../ui/copy";
import type { Access } from "../ui/access";
import { summarize, type Currency, type Fund } from "../../../shared/finance";

export type Totals = NonNullable<Access["totals"]>;
export function goalName(goal: string, t: ReturnType<typeof useDemo>["t"]) {
  const key = (["card", "emergency", "daily", "travel", "invest"] as const).find((k) => k === goal);
  return key ? t[key] : goal.replace(/^custom\./, "");
}
export function useWallet(totals: Totals, currency: Currency) {
  const { language, t, show } = useDemo();
  const { book } = totals.activity;
  const day = totals.day;
  const summary = currency === "IDR" ? totals.wallet : summarize(book, day, currency);
  const accounts = book.accounts.filter((a) => a.currency === currency);
  const name = (id: string | null) =>
    id === null ? t.global : (accounts.find((a) => a.id === id)?.name ?? "—");
  const money = (n: number) => formatMoney(n, currency, language);
  const goalLabel = (id: string) =>
    book.events.find((e) => e.id === id && e.kind === "purchase")?.merchant ?? goalName(id, t);
  const source = (f: Fund) => goalLabel(f.goal) + " · " + name(f.account);
  return { book, summary, accounts, day, language, t, show, name, money, source, goalLabel };
}

export function Line({
  label,
  value,
  hint,
  icon,
  onPress,
  warn = false,
}: {
  label: string;
  value?: string;
  hint?: string;
  icon?: SymbolName;
  onPress?: () => void;
  warn?: boolean;
}) {
  const { fontScale } = useWindowDimensions();
  const content = (
    <>
      {icon && (
        <View style={styles.icon}>
          <Icon name={icon} size={20} tint={color.action} />
        </View>
      )}
      <View style={[ui.grow, styles.details]}>
        <View style={{ flexBasis: Math.min(154, 86 * fontScale), maxWidth: "100%", flexGrow: 1 }}>
          <Text style={ui.label}>{label}</Text>
          {!!hint && <Text style={[ui.body, { fontSize: 12 }]}>{hint}</Text>}
        </View>
        {!!value && <Text style={[ui.amount, styles.value, warn && styles.warn]}>{value}</Text>}
      </View>
      {onPress && <Icon name="next" size={16} tint={color.muted} />}
    </>
  );
  return onPress ? (
    <Button onPress={onPress} style={styles.line}>
      {content}
    </Button>
  ) : (
    <View style={styles.line}>{content}</View>
  );
}
export function Action({
  title,
  run,
  primary = false,
}: {
  title: string;
  run: () => void;
  primary?: boolean;
}) {
  return (
    <Button onPress={run} style={primary ? styles.primary : styles.action}>
      <Text style={[ui.link, { textAlign: "center" }, primary && styles.light]}>{title}</Text>
    </Button>
  );
}
export function Choice({
  label,
  options,
  value,
  select,
}: {
  label?: string;
  options: readonly (readonly [string, string])[];
  value: string;
  select: (value: string) => void;
}) {
  return (
    <View style={styles.stack}>
      {!!label && <Text style={ui.label}>{label}</Text>}
      <View style={styles.wrap}>
        {options.map(([key, text]) => (
          <Button
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked: key === value }}
            onPress={() => select(key)}
            style={[styles.option, key === value && styles.selected]}
          >
            <Text style={[ui.label, { textAlign: "center" }, key === value && styles.light]}>
              {text}
            </Text>
          </Button>
        ))}
      </View>
    </View>
  );
}
export function Field({
  label,
  value,
  set,
  numeric = false,
  decimal = false,
  multiline = false,
  maxLength,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
  numeric?: boolean;
  decimal?: boolean;
  multiline?: boolean;
  maxLength?: number;
}) {
  return (
    <View style={styles.stack}>
      <Text style={ui.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={(v) => set(numeric ? v.replace(/\D/g, "") : v)}
        style={styles.input}
        maxLength={maxLength ?? (numeric ? 15 : 60)}
        multiline={multiline}
        keyboardType={decimal ? "decimal-pad" : numeric ? "number-pad" : "default"}
        autoComplete="off"
        autoCorrect={false}
      />
    </View>
  );
}
export const styles = StyleSheet.create({
  line: { ...ui.row, minHeight: 48, paddingVertical: 5 },
  details: { ...ui.row, flexWrap: "wrap", rowGap: 3 },
  value: { fontSize: 14, maxWidth: "100%", marginLeft: "auto", textAlign: "right" },
  stack: { gap: 5 },
  icon: { ...ui.center, width: 33, height: 33, borderRadius: 17, backgroundColor: color.sand },
  warn: { color: color.negative },
  light: { color: color.cream },
  primary: { backgroundColor: color.coffee, padding: 12 },
  action: { backgroundColor: color.sand, padding: 10 },
  wrap: { ...ui.row, flexWrap: "wrap", gap: 6 },
  option: { flexGrow: 1, maxWidth: "100%", padding: 10, backgroundColor: color.sand },
  selected: { backgroundColor: color.coffee },
  input: {
    ...ui.label,
    fontSize: 16,
    backgroundColor: color.paper,
    borderColor: color.line,
    borderWidth: 1,
    minHeight: 48,
    padding: 12,
    borderRadius: 12,
  },
});
