import type { BottomTabBarProps } from "expo-router/js-tabs";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Icon } from "./Art";
import { Button } from "./components";
import { useDemo } from "./session";
import { color, font, shadow, ui } from "./theme";

const tabs = {
  index: "home",
  activity: "activity",
  wallet: "wallet",
  insights: "insights",
} as const;

export function Navigation({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { t, show } = useDemo();
  const { width, fontScale } = useWindowDimensions();
  const iconsOnly = (width - insets.left - insets.right) / fontScale < 320;
  function tab(name: keyof typeof tabs) {
    const route = state.routes.find((item) => item.name === name);
    const active = state.routes[state.index].key === route?.key;
    const icon = tabs[name];
    const tint = active ? color.action : color.ink;
    function select() {
      if (!route) return show("privacy");
      const { key } = route;
      const event = emitter.emit({ type: "tabPress", target: key, canPreventDefault: true });
      if (!active && !event.defaultPrevented) navigateToTab(key);
    }
    return (
      <Button
        style={styles.tab}
        accessibilityRole="tab"
        accessibilityLabel={t[icon]}
        accessibilityState={{ selected: active }}
        onPress={select}
      >
        <Icon name={icon} tint={tint} active={active} />
        {iconsOnly ? (
          active && <View style={styles.marker} />
        ) : (
          <Text style={[styles.label, { color: tint }, active && styles.active]}>{t[icon]}</Text>
        )}
      </Button>
    );
  }
  return (
    <View
      style={{
        backgroundColor: color.ivory,
        paddingBottom: insets.bottom + 8,
        paddingLeft: insets.left + 12,
        paddingRight: insets.right + 12,
        paddingTop: 6,
      }}
    >
      <View style={styles.bar}>
        {tab("index")}
        {tab("activity")}
        <Button
          style={styles.plus}
          accessibilityLabel={t.add}
          accessibilityHint={t.addHint}
          accessibilityActions={[{ name: "longpress", label: t.choose }]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (nativeEvent.actionName === "longpress") show("chooser");
          }}
          onPress={() => show("expense")}
          onLongPress={() => show("chooser")}
        >
          <Icon name="plus" size={27} tint={color.paper} />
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
    borderRadius: 21,
    paddingHorizontal: 2,
    paddingVertical: 7,
    backgroundColor: color.paper,
    ...shadow,
  },
  plus: { ...ui.center, height: 50, width: 50, backgroundColor: color.caramel, borderRadius: 25 },
  tab: { flex: 1, gap: 3 },
  label: { fontFamily: font.body, fontSize: 11, textAlign: "center" },
  active: { fontFamily: font.heavy },
  marker: { width: 16, height: 3, backgroundColor: color.action, borderRadius: 2 },
});
