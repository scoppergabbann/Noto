import { useState } from "react";
import { Keyboard, Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button } from "../ui/components";
import { Icon } from "../ui/Art";
import { displayDate, locale } from "../ui/copy";
import { useDemo } from "../ui/session";
import { useAccess } from "../ui/access";
import { color, radius, space, ui } from "../ui/theme";
import { Calendar } from "./Activity";

export function DateField({
  label,
  value,
  set,
  clearable,
}: {
  label: string;
  value: string;
  set: (date: string) => void;
  clearable?: boolean;
}) {
  const { language, t, reducedMotion } = useDemo();
  const access = useAccess();
  const [month, open] = useState("");
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
  const text = valid ? displayDate(value, language) : t.pickDate;
  const close = () => open("");
  function choose(day: string) {
    close();
    set(day);
  }
  function shift(n: number) {
    const next = new Date(month + "-01");
    next.setUTCMonth(next.getUTCMonth() + n);
    if (next.getUTCFullYear() >= 1000 && next.getUTCFullYear() <= 9999)
      open(next.toISOString().slice(0, 7));
  }
  const end = new Date(month + "-01");
  if (month) end.setUTCMonth(end.getUTCMonth() + 1, 0);
  return (
    <View style={{ gap: space.xs }}>
      <Text style={ui.label}>{label}</Text>
      <Button
        accessibilityLabel={label}
        accessibilityValue={{ text }}
        style={s.field}
        onPress={() => {
          Keyboard.dismiss();
          open((valid ? value : access.today()).slice(0, 7));
        }}
      >
        <Text style={[ui.grow, ui.body, { color: valid ? color.ink : color.muted }]}>{text}</Text>
        <Icon name="calendar" size={19} tint={color.action} />
      </Button>
      {!!month && (
        <Modal
          transparent
          visible
          animationType={reducedMotion ? "none" : "fade"}
          onRequestClose={close}
        >
          <View style={s.overlay}>
            <ScrollView
              style={s.card}
              contentContainerStyle={{ padding: space.md, gap: space.sm }}
              keyboardShouldPersistTaps="handled"
            >
              <View style={ui.row}>
                <Text style={[ui.heading, ui.grow]}>{label}</Text>
                <Button accessibilityLabel={t.close} onPress={close}>
                  <Icon name="close" />
                </Button>
              </View>
              <View style={ui.row}>
                <Button accessibilityLabel={t.previousMonth} onPress={() => shift(-1)}>
                  <Icon name="back" />
                </Button>
                <Text style={[ui.label, ui.grow, { textAlign: "center" }]}>
                  {new Intl.DateTimeFormat(locale[language], {
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  }).format(new Date(month + "-01"))}
                </Text>
                <Button accessibilityLabel={t.nextMonth} onPress={() => shift(1)}>
                  <Icon name="next" />
                </Button>
              </View>
              <Calendar
                month={month}
                end={end.toISOString().slice(0, 10)}
                selected={valid && value.startsWith(month) ? value : ""}
                select={choose}
              />
              <View style={[ui.row, { justifyContent: "space-between", flexWrap: "wrap" }]}>
                <Button onPress={() => shift(-12)}>
                  <Text style={ui.link}>‹ {Number(month.slice(0, 4)) - 1}</Text>
                </Button>
                <Button onPress={() => choose(access.today())}>
                  <Text style={ui.link}>{t.todayDate}</Text>
                </Button>
                <Button onPress={() => shift(12)}>
                  <Text style={ui.link}>{Number(month.slice(0, 4)) + 1} ›</Text>
                </Button>
              </View>
              {clearable && !!value && (
                <Button onPress={() => choose("")}>
                  <Text style={ui.link}>{t.clearDate}</Text>
                </Button>
              )}
            </ScrollView>
          </View>
        </Modal>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  field: {
    ...ui.row,
    borderRadius: radius.key,
    backgroundColor: color.canvas,
    paddingHorizontal: space.sm,
  },
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(36,21,14,0.46)",
    padding: space.md,
  },
  card: {
    flexGrow: 0,
    width: "100%",
    maxWidth: 450,
    maxHeight: "92%",
    backgroundColor: color.paper,
    borderRadius: radius.card,
  },
});
