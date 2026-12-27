import { Text, View, StyleSheet, useWindowDimensions } from "react-native";
import type { Totals } from "./WalletParts";
import { lot } from "../data/idx";
import { color, font, ui, radius, shadow, space } from "../ui/theme";
import { Button } from "../ui/components";
import { IdxBars } from "../ui/IdxBars";

export type Stocks = Totals["wallet"]["stocks"];
export type Position = Stocks["positions"][number];
export const companies: Record<string, string> = {
  BBCA: "Bank Central Asia",
  BBRI: "Bank Rakyat Indonesia",
  BMRI: "Bank Mandiri",
  BBNI: "Bank Negara Indonesia",
  BRIS: "Bank Syariah Indonesia",
  TLKM: "Telkom Indonesia",
  ASII: "Astra International",
  AMRT: "Sumber Alfaria Trijaya",
  ADRO: "Alamtri Resources Indonesia",
  ANTM: "Aneka Tambang",
  BREN: "Barito Renewables Energy",
  BYAN: "Bayan Resources",
  GOTO: "GoTo Gojek Tokopedia",
  ICBP: "Indofood CBP Sukses Makmur",
  INDF: "Indofood Sukses Makmur",
  UNVR: "Unilever Indonesia",
  BUMI: "Bumi Resources",
  PTBA: "Bukit Asam",
  MDKA: "Merdeka Copper Gold",
  PGAS: "Perusahaan Gas Negara",
  EXCL: "XLSMART Telecom Sejahtera",
  ISAT: "Indosat",
  KLBF: "Kalbe Farma",
  CPIN: "Charoen Pokphand Indonesia",
  UNTR: "United Tractors",
  SMGR: "Semen Indonesia",
  TPIA: "Chandra Asri Pacific",
  INCO: "Vale Indonesia",
  AKRA: "AKR Corporindo",
  BRPT: "Barito Pacific",
  ITMG: "Indo Tambangraya Megah",
  MAPI: "Mitra Adiperkasa",
  MEDC: "Medco Energi Internasional",
  PANI: "Pantai Indah Kapuk Dua",
  CUAN: "Petrindo Jaya Kreasi",
  DSSA: "Dian Swastatika Sentosa",
  BBTN: "Bank Tabungan Negara",
  BMTR: "Global Mediacom",
  JPFA: "Japfa Comfeed Indonesia",
  JSMR: "Jasa Marga",
};
export const number = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
export const rp = (n: number) => "Rp" + number(n);
export const sign = (n: number) => (n < 0 ? "−" : n > 0 ? "+" : "") + rp(Math.abs(n));
export const tone = (n: number) => ({
  color: n < 0 ? color.negative : n > 0 ? color.positive : color.muted,
});
export const avg = (p: { units: number; cost: number }) => rp((p.cost * 1000000) / p.units);
export const lots = (units: number) => number(units / lot) + " lot";
export const brokerName = (t: Totals, id: string) =>
  t.activity.book.accounts.find((a) => a.id === id)?.name ??
  (id.startsWith("idx:") ? id.slice(4) : id);
export function group(stocks: Stocks, ticker: string) {
  const positions = stocks.positions.filter((p) => p.units && p.ticker === ticker);
  const sum = (key: "units" | "cost" | "value") => positions.reduce((n, p) => n + p[key], 0);
  const units = sum("units"),
    cost = sum("cost"),
    value = sum("value"),
    profit = value - cost;
  const mark = stocks.instruments.find((i) => i.ticker === ticker)?.prices.at(-1);
  return {
    ticker,
    positions,
    units,
    cost,
    value,
    profit,
    mark,
    price: mark ? mark.price / mark.divisor : null,
  };
}
export function percent(profit: number, cost: number) {
  return cost
    ? (profit > 0 ? "+" : "") +
        ((profit / cost) * 100).toLocaleString("id-ID", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }) +
        "%"
    : "—";
}
export function PortfolioTabs({
  labels,
  selected,
  select,
}: {
  labels: string[];
  selected: number;
  select: (index: number) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const stack = width / fontScale < 300;
  return (
    <View style={[s.tabs, stack && { flexDirection: "column", alignItems: "stretch" }]}>
      {labels.map((label, index) => (
        <Button
          key={label}
          accessibilityRole="tab"
          accessibilityState={{ selected: selected === index }}
          style={[!stack && ui.grow, selected === index && s.selected]}
          onPress={() => select(index)}
        >
          <Text
            style={[
              ui.label,
              {
                textAlign: "center",
                fontSize: 13,
                color: selected === index ? color.ink : color.muted,
              },
            ]}
          >
            {label}
          </Text>
        </Button>
      ))}
    </View>
  );
}

export function Brand({ ticker }: { ticker: string }) {
  return (
    <View style={[ui.row, ui.grow]}>
      <View style={[s.logo, ui.center]}>
        <Text style={[ui.label, { color: "#24578A" }]}>{ticker.slice(0, 2)}</Text>
      </View>
      <View style={ui.grow}>
        <Text style={ui.heading}>{ticker}</Text>
        <Text style={s.small}>{companies[ticker] ?? "IDX"}</Text>
      </View>
    </View>
  );
}
export function Hero({
  title,
  value,
  subtitle,
  profit,
  rows,
  art,
}: {
  title: string;
  value: string;
  subtitle: string;
  profit: number;
  art?: import("react").ReactNode;
  rows: [string, string, number?][];
}) {
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 340;
  const showArt = !compact && value.length * 16 * fontScale < (Math.min(width, 590) - 80) * 0.65;
  const ink = (n?: number) => ({
    color: n === undefined || !n ? color.cream : n < 0 ? "#FFC6B7" : "#B7EAC4",
  });
  return (
    <View style={s.hero}>
      <View style={ui.row}>
        <View style={ui.grow}>
          <Text style={[ui.label, ink()]}>{title}</Text>
          <Text
            adjustsFontSizeToFit
            numberOfLines={compact ? undefined : 1}
            style={[ui.amount, ink(), { fontSize: 27, marginVertical: 5 }]}
          >
            {value}
          </Text>
          <Text style={[ui.label, ink(profit)]}>{subtitle}</Text>
        </View>
        {showArt && (
          <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ width: "34%", aspectRatio: 1.35 }}
          >
            {art ?? <IdxBars />}
          </View>
        )}
      </View>
      <View style={s.grid}>
        {rows.map(([label, text, n]) => (
          <View key={label} style={{ width: compact ? "100%" : "49%" }}>
            <Text style={[s.small, { color: "#EFDECA" }]}>{label}</Text>
            <Text style={[ui.amount, ink(n)]}>{text}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
export const s = StyleSheet.create({
  tabs: { ...ui.row, gap: 2, padding: space.xs, backgroundColor: color.line, borderRadius: 18 },
  selected: { backgroundColor: color.paper, ...shadow },
  hero: {
    backgroundColor: color.coffee,
    borderRadius: radius.card,
    padding: space.lg,
    gap: space.page,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
    borderTopWidth: 1,
    borderColor: "#946D50",
    paddingTop: 12,
  },
  logo: { width: 40, height: 40, borderRadius: 13, backgroundColor: "#E2EDFB" },
  small: { fontFamily: font.body, fontSize: 12, color: color.muted, lineHeight: 19 },
  wrap: { ...ui.row, flexWrap: "wrap" },
  between: { ...ui.row, justifyContent: "space-between", flexWrap: "wrap" },
  picker: {
    ...ui.row,
    justifyContent: "space-between",
    backgroundColor: color.paper,
    borderWidth: 1,
    borderColor: color.line,
    paddingHorizontal: 12,
  },
  foot: { borderTopWidth: 1, borderColor: color.line, paddingTop: 10 },
  tile: {
    alignItems: "stretch",
    backgroundColor: color.paper,
    borderRadius: radius.card,
    padding: space.page,
    gap: space.md,
    ...shadow,
  },
  action: {
    minHeight: 48,
    backgroundColor: color.sand,
    borderRadius: 13,
    flexGrow: 1,
    paddingHorizontal: 10,
    ...ui.center,
  },
});
