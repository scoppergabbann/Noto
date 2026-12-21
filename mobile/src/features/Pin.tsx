import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Icon } from "../ui/Art";
import { Button } from "../ui/components";
import { useDemo } from "../ui/session";
import { color, font, space, ui } from "../ui/theme";
import { useAccess } from "../ui/access";
import { Sheet } from "../ui/Sheet";

const pad = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "erase"];

export function PinPad({ submit, wait }: { submit: (pin: string) => void; wait?: () => number }) {
  const { t } = useDemo();
  const [digits, setDigits] = useState("");
  const [seconds, setSeconds] = useState(() => wait?.() ?? 0);
  useEffect(() => {
    if (!seconds || !wait) return;
    const timer = setTimeout(() => setSeconds(wait()), 1000);
    return () => clearTimeout(timer);
  }, [seconds, wait]);
  function input(value: string) {
    if (value === "erase") {
      setDigits(digits.slice(0, -1));
      return;
    }
    const next = digits + value;
    if (next.length < 6) {
      setDigits(next);
      return;
    }
    setDigits("");
    submit(next);
    setSeconds(wait?.() ?? 0);
  }
  return (
    <>
      <View
        accessible
        accessibilityLabel={t.pinCount.replace("{n}", String(digits.length))}
        style={[ui.row, styles.dots]}
      >
        {pad.slice(0, 6).map((n, i) => (
          <View key={n} style={[styles.dot, i < digits.length && styles.filled]} />
        ))}
      </View>
      {!!seconds && (
        <Text accessibilityRole="alert" style={styles.warning}>
          {t.pinWait.replace("{s}", String(seconds))}
        </Text>
      )}
      {[0, 3, 6, 9].map((i) => (
        <View key={i} style={ui.row}>
          {pad.slice(i, i + 3).map((k) =>
            k ? (
              <Button
                key={k}
                accessibilityLabel={k === "erase" ? t.erase : k}
                disabled={!!seconds || (k === "erase" && !digits)}
                onPress={() => input(k)}
                style={styles.key}
              >
                {k === "erase" ? <Icon name="erase" /> : <Text style={styles.number}>{k}</Text>}
              </Button>
            ) : (
              <View key="gap" style={ui.grow} />
            ),
          )}
        </View>
      ))}
    </>
  );
}
export function UnlockSheet() {
  const { t, show } = useDemo();
  const access = useAccess();
  const [wrong, setWrong] = useState(false);
  const [forgot, setForgot] = useState(false);
  return (
    <Sheet
      title={forgot ? t.forgot : t.enterPin}
      onBack={forgot ? () => setForgot(false) : undefined}
    >
      {forgot ? (
        <>
          <Text style={ui.body}>{access.profile === "demo" ? t.resetWarn : t.noRecovery}</Text>
          {access.profile === "demo" && (
            <Button onPress={access.reset}>
              <Text style={styles.warning}>{t.resetDemo}</Text>
            </Button>
          )}
          <Button onPress={() => access.exit(true)}>
            <Text style={ui.link}>{t.switchProfile}</Text>
          </Button>
          <Button onPress={() => show(null)}>
            <Text style={ui.label}>{t.cancelRestore}</Text>
          </Button>
        </>
      ) : (
        <>
          <View style={styles.mark}>
            <Icon name="lock" tint={color.action} size={28} />
          </View>
          <Text
            accessibilityLiveRegion="polite"
            style={wrong ? styles.warning : [ui.body, styles.center]}
          >
            {wrong ? t.wrongPin : t.unlock}
          </Text>
          <PinPad wait={access.wait} submit={(pin) => setWrong(!access.unlock(pin))} />
          <Button onPress={() => setForgot(true)}>
            <Text style={ui.link}>{t.forgot}</Text>
          </Button>
        </>
      )}
    </Sheet>
  );
}
const styles = StyleSheet.create({
  mark: {
    ...ui.center,
    width: 56,
    height: 56,
    alignSelf: "center",
    borderRadius: 28,
    backgroundColor: color.sand,
  },
  center: { textAlign: "center" },
  dots: { justifyContent: "center", gap: space.page, paddingVertical: space.md },
  dot: { width: 17, height: 17, borderRadius: 10, borderWidth: 1.5, borderColor: color.coffee },
  filled: { backgroundColor: color.coffee },
  key: { flex: 1, backgroundColor: color.sand, paddingVertical: 6 },
  number: { fontFamily: font.number, color: color.ink, fontSize: 22 },
  warning: { ...ui.label, color: color.negative, textAlign: "center" },
});
