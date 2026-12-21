import { StyleSheet, Text, View } from "react-native";
import { Icon } from "./Art";
import { Button } from "./components";
import { useDemo } from "./session";
import { color, font, shadow, space, ui } from "./theme";

const rows = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["000", "0", "erase"],
];

export const operators = ["÷", "×", "−", "+"] as const;
export type Operator = (typeof operators)[number];
export function Keypad({
  value,
  onChange,
  onOperator,
}: {
  value: string;
  onChange: (value: string) => void;
  onOperator?: (op: Operator) => void;
}) {
  const { t } = useDemo();
  return (
    <View style={styles.keys}>
      {rows.map((row, i) => (
        <View key={row[0]} style={ui.row}>
          {row.map((key) => {
            const erase = key === "erase";
            const next = erase ? value.slice(0, -1) : (value + key).replace(/^0+(?=\d)/, "");
            return (
              <Button
                key={key}
                style={styles.key}
                accessibilityLabel={erase ? t.erase : key}
                disabled={next.length > 15 || (erase && !value)}
                onPress={() => onChange(next)}
              >
                {erase ? <Icon name="erase" /> : <Text style={styles.digit}>{key}</Text>}
              </Button>
            );
          })}
          {onOperator && (
            <Button
              accessibilityLabel={operators[i]}
              style={[styles.key, { backgroundColor: color.action }]}
              onPress={() => onOperator(operators[i])}
            >
              <Text style={[styles.digit, { color: color.cream }]}>{operators[i]}</Text>
            </Button>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  keys: { gap: space.sm },
  key: { flex: 1, backgroundColor: color.paper, paddingVertical: 6, ...shadow },
  digit: { fontFamily: font.number, fontSize: 21, color: color.ink },
});
