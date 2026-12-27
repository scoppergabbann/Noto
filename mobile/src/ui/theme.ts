import { StyleSheet } from "react-native";

export const color = {
  ivory: "#FAF9F7",
  canvas: "#F7F7F5",
  paper: "#FFFFFF",
  ink: "#302821",
  coffee: "#493628",
  caramel: "#AA6035",
  action: "#904923",
  sand: "#EFE5D9",
  line: "#E9E5E0",
  muted: "#6D655E",
  cream: "#FFF8EE",
  gold: "#F3A551",
  green: "#52866B",
  terracotta: "#C66B54",
  progress: "#91A477",
  positive: "#217354",
  negative: "#AD3C30",
  holiday: "#B42318",
};

export const iconTone = {
  peach: { ink: "#AA462D", surface: "#FCEAE4" },
  mint: { ink: color.positive, surface: "#E2F4EB" },
  blue: { ink: "#365F9C", surface: "#E6EFFD" },
  teal: { ink: "#216D72", surface: "#DFF2F1" },
  amber: { ink: "#905C17", surface: "#FFF0D6" },
  rose: { ink: "#974264", surface: "#FAE8EF" },
};

export const font = {
  body: "PlusJakartaSans_500Medium",
  bold: "PlusJakartaSans_700Bold",
  heavy: "PlusJakartaSans_800ExtraBold",
  number: "Manrope_800ExtraBold",
};

export const space = { xs: 4, sm: 8, md: 12, page: 16, lg: 20, xl: 24 };
export const radius = { key: 12, card: 22, sheet: 26 };
export const shadow = {
  boxShadow: "0 4px 16px rgba(57,40,23,0.045)",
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
