import { StyleSheet } from "react-native";

export const color = {
  ivory: "#FAF9F7",
  paper: "#FFFFFF",
  ink: "#30231D",
  coffee: "#493628",
  caramel: "#AD6338",
  action: "#924B24",
  sand: "#F1E5D8",
  line: "#EBE2DB",
  muted: "#715F54",
  cream: "#FFF8EE",
  gold: "#F3A551",
  green: "#52866B",
  terracotta: "#C66B54",
  progress: "#91A477",
  positive: "#397052",
  negative: "#A9442F",
  holiday: "#B42318",
};

export const font = {
  body: "PlusJakartaSans_500Medium",
  bold: "PlusJakartaSans_700Bold",
  heavy: "PlusJakartaSans_800ExtraBold",
  number: "Manrope_800ExtraBold",
};

export const space = { xs: 4, sm: 8, md: 12, page: 16, lg: 20, xl: 24 };
export const radius = { key: 12, card: 18, sheet: 26 };
export const shadow = {
  boxShadow: "0 3px 10px rgba(73,54,40,0.06), 0 1px 2px rgba(73,54,40,0.04)",
};
export const ui = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { fontFamily: font.heavy, color: color.ink, fontSize: 26, letterSpacing: -0.7 },
  heading: { fontFamily: font.heavy, color: color.ink, fontSize: 16, letterSpacing: -0.3 },
  body: { fontFamily: font.body, fontSize: 14, color: color.muted },
  label: { fontFamily: font.bold, fontSize: 14, color: color.ink },
  link: { fontFamily: font.bold, fontSize: 14, color: color.action },
  amount: {
    fontFamily: font.number,
    fontSize: 16,
    color: color.ink,
    fontVariant: ["tabular-nums"],
  },
  grow: { flex: 1, minWidth: 0 },
  center: { justifyContent: "center", alignItems: "center" },
});
