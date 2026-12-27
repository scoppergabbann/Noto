import { useContext, useLayoutEffect } from "react";
import { ResumeContext } from "./resume";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Icon } from "./Art";
import { Button } from "./components";
import { useDemo } from "./session";
import { color, font, space, ui } from "./theme";

const tabs = {
  index: "home",
  activity: "activity",
  wallet: "wallet",
  insights: "insights",
} as const;

function Finish({ add = false }: { add?: boolean }) {
  const id = add ? "notoAdd" : "notoBar";
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0%" y1="0%" x2={add ? "0%" : "100%"} y2="100%">
            <Stop offset="0" stopColor={add ? "#FBD8A9" : "#513627"} />
            <Stop offset="1" stopColor={add ? "#DFA36E" : "#281C18"} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" rx={add ? 24 : 35} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

function EspressoTab({
  active,
  icon,
  label,
  extra,
  base,
  select,
}: {
  active: boolean;
  icon: (typeof tabs)[keyof typeof tabs];
  label: string;
  extra: number;
  base: number;
  select: () => void;
}) {
  return (
    <View style={{ width: base + (active ? extra : 0) }}>
      <Button
        style={[styles.tab, active && styles.selected]}
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        onPress={select}
      >
        <Icon name={icon} size={22} tint={active ? color.coffee : color.cream} active={active} />
        {active && extra > 0 && (
          <View style={{ width: extra, overflow: "hidden" }}>
            <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.label, { width: extra }]}>
              {label}
            </Text>
          </View>
        )}
      </Button>
    </View>
  );
}

export function Navigation({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { t, show } = useDemo();
  const session = useContext(ResumeContext);
  useLayoutEffect(() => {
    if (!session) return;
    const name = session.initial.get("tab");
    const dest = state.routes.find((r) => r.name === name);
    if (dest) {
      session.initial.delete("tab");
      if (dest.key !== state.routes[state.index].key) navigateToTab(dest.key);
    }
    session.readers.set("tab", () => state.routes[state.index].name);
    return () => {
      session.readers.delete("tab");
    };
  }, [session, state, navigateToTab]);
  const { width, fontScale } = useWindowDimensions();
  const available = width - insets.left - insets.right;
  const gutter = available < 350 ? space.xs : space.md;
  // Reserve four equal touch areas and the centre shortcut before expanding a label.
  const room = Math.min(available - 2 * gutter, 590) - 12 - 56 - 4 * 48;
  const extra = room >= 62 * fontScale ? Math.min(room, Math.ceil(70 * fontScale)) : 0;
  // Allocate the selected slot directly. The previous tab releases its width in the same render.
  const base = (room + 4 * 48 - extra) / 4;
  const openChooser = () => show("chooser");
  function tab(name: keyof typeof tabs) {
    const route = state.routes.find((item) => item.name === name);
    const active = state.routes[state.index].key === route?.key;
    const icon = tabs[name];

    function select() {
      if (!route) return show("privacy");
      const { key } = route;
      const event = emitter.emit({ type: "tabPress", target: key, canPreventDefault: true });
      if (!active && !event.defaultPrevented) navigateToTab(key);
    }
    return (
      <EspressoTab
        active={active}
        icon={icon}
        label={t[icon]}
        select={select}
        extra={extra}
        base={base}
      />
    );
  }
  return (
    <View
      style={{
        backgroundColor: color.canvas,
        paddingBottom: insets.bottom + space.sm,
        paddingLeft: insets.left + gutter,
        paddingRight: insets.right + gutter,
        paddingTop: space.sm,
      }}
    >
      <View style={styles.bar}>
        <Finish />
        {tab("index")}
        {tab("activity")}
        <Button
          style={styles.plus}
          accessibilityLabel={t.add}
          accessibilityHint={t.addHint}
          accessibilityActions={[{ name: "longpress", label: t.choose }]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (nativeEvent.actionName === "longpress") openChooser();
          }}
          onPress={openChooser}
          onLongPress={openChooser}
        >
          <Finish add />
          <Icon name="plus" size={27} tint={color.coffee} />
        </Button>
        {tab("wallet")}
        {tab("insights")}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    width: "100%",
    maxWidth: 590,
    height: 70,
    borderRadius: 35,
    paddingHorizontal: 6,
    backgroundColor: color.coffee,
    boxShadow: "0 5px 12px rgba(49,27,13,0.19)",
  },
  plus: {
    ...ui.center,
    height: 48,
    width: 48,
    marginHorizontal: 4,
    backgroundColor: color.gold,
    borderRadius: 24,
  },
  tab: { overflow: "hidden", flexDirection: "row", height: 56, borderRadius: 28, minWidth: 0 },
  selected: { backgroundColor: "#FFF1DC" },
  label: { fontFamily: font.heavy, fontSize: 11, color: color.coffee, textAlign: "center" },
});
