import { DateField } from "./DateField";
import { useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  type TextInputProps,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { Button } from "../ui/components";
import { Icon, type SymbolName } from "../ui/Art";
import { color, iconTone, radius, space, ui } from "../ui/theme";
import { useDemo } from "../ui/session";
import { formatMoney } from "../ui/copy";
import { applyIdrEdit, formatIdrInput, MAX_IDR_DIGITS } from "../ui/moneyInput";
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
  const tone =
    icon === "bank" || icon === "wallet"
      ? iconTone.blue
      : icon === "investment"
        ? iconTone.teal
        : icon === "cashAccount" || icon === "income"
          ? iconTone.mint
          : icon === "allocation"
            ? iconTone.rose
            : icon === "gold" || icon === "calendar"
              ? iconTone.amber
              : iconTone.peach;
  const content = (
    <>
      {icon && (
        <View style={[styles.icon, { backgroundColor: tone.surface }]}>
          <Icon name={icon} size={21} tint={tone.ink} />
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
export function PortfolioAdd({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Button accessibilityLabel={label} onPress={onPress}>
      <View style={styles.addIcon}>
        <Icon name="plus" size={19} tint={color.cream} />
      </View>
    </Button>
  );
}

type Temporal = "date" | "time";

export function formatTemporal(text: string, kind: Temporal) {
  const digits = text.replace(kind === "date" ? /-/g : /:/g, "");
  if (!/^[0-9]*$/.test(digits)) return text;
  if (kind === "time") return digits.replace(/^([0-9]{2})(?=[0-9])/, "$1:");
  return digits.replace(/^([0-9]{4})([0-9]{1,2})([0-9]*)$/, (_, year, month, day) =>
    [year, month, day].filter(Boolean).join("-"),
  );
}

export function IdrInput({
  value,
  onChangeText,
  onRejectedChange,
  maxDigits = MAX_IDR_DIGITS,
  ...props
}: Omit<TextInputProps, "maxLength" | "value" | "onChangeText"> & {
  value: string;
  onChangeText: (digits: string) => void;
  onRejectedChange?: (invalid: boolean) => void;
  maxDigits?: number;
}) {
  const { t } = useDemo();
  const display = formatIdrInput(value, Math.max(value.length, maxDigits));
  const selection = useRef({ start: display.length, end: display.length });
  const [cursor, setCursor] = useState<number>();
  const [rejected, setRejected] = useState(false);
  return (
    <>
      <TextInput
        {...props}
        value={display}
        keyboardType="number-pad"
        autoComplete="off"
        autoCorrect={false}
        selection={cursor === undefined ? undefined : { start: cursor, end: cursor }}
        onSelectionChange={({ nativeEvent }) => {
          selection.current = nativeEvent.selection;
          setCursor(undefined);
        }}
        onChangeText={(raw) => {
          // Native maxLength would silently truncate a paste before validation.
          const { start, end } = selection.current;
          const result = applyIdrEdit(display, raw, start, null, maxDigits, end);
          selection.current = { start: result.cursor, end: result.cursor };
          setCursor(result.cursor < result.formatted.length ? result.cursor : undefined);
          setRejected(!!result.rejected);
          onRejectedChange?.(!!result.rejected);
          if (!result.rejected) onChangeText(result.digits);
        }}
      />
      {rejected && (
        <Text accessibilityRole="alert" style={[ui.body, styles.warn]}>
          {t.invalidAmount}
        </Text>
      )}
    </>
  );
}

export function Field({
  label,
  value,
  set,
  numeric = false,
  onRejectedChange,
  formatIdr = false,
  grouped = false,
  temporal,
  clearable,
  decimal = false,
  multiline = false,
  maxLength,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
  numeric?: boolean;
  onRejectedChange?: (invalid: boolean) => void;
  formatIdr?: boolean;
  grouped?: boolean;
  temporal?: Temporal;
  clearable?: boolean;
  decimal?: boolean;
  multiline?: boolean;
  maxLength?: number;
}) {
  if (temporal === "date")
    return <DateField label={label} value={value} set={set} clearable={clearable} />;
  return (
    <View style={styles.stack}>
      <Text style={ui.label}>{label}</Text>
      {formatIdr || grouped ? (
        <IdrInput
          accessibilityLabel={label}
          value={value}
          onChangeText={set}
          onRejectedChange={onRejectedChange}
          maxDigits={maxLength}
          style={styles.input}
        />
      ) : (
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={(v) =>
            set(temporal ? formatTemporal(v, temporal) : numeric ? v.replace(/\D/g, "") : v)
          }
          style={styles.input}
          maxLength={maxLength ?? (temporal ? 10 : numeric ? 15 : 60)}
          multiline={multiline}
          keyboardType={decimal ? "decimal-pad" : numeric || temporal ? "number-pad" : "default"}
          autoComplete="off"
          autoCorrect={false}
        />
      )}
    </View>
  );
}
export const styles = StyleSheet.create({
  addIcon: { ...ui.center, width: 34, height: 34, borderRadius: 17, backgroundColor: color.action },
  line: { ...ui.row, minHeight: 48, gap: space.md, paddingVertical: space.xs },
  details: { ...ui.row, flexWrap: "wrap", rowGap: 3 },
  value: { fontSize: 14, maxWidth: "100%", marginLeft: "auto", textAlign: "right" },
  stack: { gap: space.sm },
  icon: { ...ui.center, width: 40, height: 40, borderRadius: 14 },
  warn: { color: color.negative },
  light: { color: color.cream },
  primary: {
    backgroundColor: color.coffee,
    padding: space.md,
    borderRadius: radius.sheet - space.sm,
    minHeight: 52,
  },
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
