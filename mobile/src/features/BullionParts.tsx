import { useState } from "react";
import { Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { buybackValue, goldProductKey, goldRatio, type GoldProduct } from "../../../shared/finance";
import { Button, Card } from "../ui/components";
import { displayDate } from "../ui/copy";
import { GoldBars } from "../ui/GoldBars";
import { color, ui } from "../ui/theme";
import { aged } from "../data/market";
import { number, rp, s } from "./IdxParts";
import { type Totals, Choice } from "./WalletParts";

export type Gold = Totals["wallet"]["gold"];
export type Piece = Gold["held"][number];
export type Brand = GoldProduct["brand"];
export const name = (b: Brand) =>
  b === "Antam" ? "ANTAM" : b === "Galeri24" ? "Galeri 24" : b.replace(/^custom:/, "");
export const grams = (mg: number) =>
  (mg / 1000).toLocaleString("id-ID", { maximumFractionDigits: 3 }) + " g";
export const amount = (n: number | null) => (n === null ? "—" : rp(n));
export const perGram = (x: Piece) =>
  x.quote
    ? x.quote.basis === "gram"
      ? x.quote.price
      : goldRatio(x.quote.price, 1000, x.buy.weightMg)
    : null;
export function origin(x: Piece, today: string, offline: boolean) {
  const q = x.quote;
  if (!q) return "Harga belum tersedia";
  const time = q.fetchedAt
    ? new Intl.DateTimeFormat("id-ID", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        day: "numeric",
        month: "short",
      }).format(q.fetchedAt) + " WIB"
    : null;
  return (
    (q.provider ? "Galeri 24" : q.demoAt ? "Simulasi" : "Manual") +
    " · " +
    displayDate(q.date, "id") +
    (time ? " · diambil " + time : "") +
    ((q.provider && offline) || aged(q.date, today) ? " · Tersimpan" : "")
  );
}
export function Label({ x }: { x: Piece }) {
  const date = x.buy.purchased ?? (x.buy.count === undefined ? x.buy.date : undefined);
  return (
    <View style={[ui.row, ui.grow]}>
      <GoldBars single width={46} />
      <View style={ui.grow}>
        <Text style={ui.heading}>{name(x.buy.brand)}</Text>
        <Text style={s.small}>
          {grams(x.buy.weightMg)} × {number(x.count)} keping
          {date ? " · " + displayDate(date, "id") : ""}
        </Text>
      </View>
    </View>
  );
}
export function Trend({
  gold,
  day,
  stored,
  prices,
}: {
  gold: Gold;
  day: string;
  stored: (piece: Piece) => boolean;
  prices: (brand: Brand) => void;
}) {
  const [key, set] = useState(""),
    [menu, toggle] = useState(false),
    [range, period] = useState("30");
  const products = [
    ...new Map(
      gold.held
        .slice()
        .reverse()
        .map((p) => [goldProductKey(p.buy), p]),
    ).entries(),
  ];
  const selected = products.find(([id]) => id === key) ?? products[0];
  if (!selected)
    return (
      <Button onPress={() => prices("Antam")}>
        <Text style={ui.link}>Atur harga buyback</Text>
      </Button>
    );
  const [symbol, x] = selected,
    brand = x.buy.brand;
  const data = new Map<string, number>();
  let override = 0;
  let lastProduct: number | undefined;
  for (const e of gold.history) {
    if (e.action === "rate" && e.brand === brand) {
      override = e.price;
      if (override) data.set(e.date, override);
      else if (lastProduct !== undefined) data.set(e.date, lastProduct);
      else data.delete(e.date);
    }
    if (e.action === "quote" && goldProductKey(e) === symbol) {
      lastProduct = e.basis === "gram" ? e.price : goldRatio(buybackValue(e), 1000, e.weightMg);
      if (!override) data.set(e.date, lastProduct);
    }
  }
  const span = Number(range);
  const series = [...data].filter(([date]) => Date.parse(day) - Date.parse(date) < span * 86400000);
  const values = series.map(([, p]) => p);
  const min = Math.min(...values),
    max = Math.max(...values);
  const points = series.map(([d, n]) => [
    4 +
      (292 * (Date.parse(d) - Date.parse(series[0][0]))) /
        Math.max(1, Date.parse(series[series.length - 1][0]) - Date.parse(series[0][0])),
    max === min ? 40 : 72 - (64 * (n - min)) / (max - min),
  ]);
  return (
    <>
      <View style={s.between}>
        <Text style={ui.heading}>Acuan buyback</Text>
        <Button onPress={() => prices(brand)}>
          <Text style={ui.link}>Atur harga ›</Text>
        </Button>
      </View>
      <Card>
        <View style={s.between}>
          <Text style={ui.amount}>{amount(perGram(x))} / g</Text>
          <Button style={s.action} onPress={() => toggle(!menu)}>
            <Text style={ui.link}>
              {name(brand)} · {grams(x.buy.weightMg)} ▾
            </Text>
          </Button>
        </View>
        {menu && (
          <Choice
            options={products.map(([id, p]) => [
              id,
              name(p.buy.brand) + " · " + grams(p.buy.weightMg),
            ])}
            value={symbol}
            select={(v) => {
              set(v);
              toggle(false);
            }}
          />
        )}
        <Text style={s.small}>{origin(x, day, stored(x))}</Text>
        {series.length < 2 ? (
          <Text style={ui.body}>
            Grafik tersedia setelah ada harga pada dua tanggal dalam periode ini.
          </Text>
        ) : (
          <>
            <Svg width="100%" height={82} viewBox="0 0 300 80" preserveAspectRatio="none">
              <Path
                d={"M" + points.map((a) => a.join(",")).join(" L")}
                fill="none"
                stroke={color.caramel}
                strokeWidth={2.5}
              />
              {points.map(([cx, cy], i) => (
                <Circle key={i} cx={cx} cy={cy} r={2.6} fill={color.action} />
              ))}
            </Svg>
            <View style={s.between}>
              <Text style={s.small}>
                {displayDate(series[0][0], "id")} · {rp(values[0])}
              </Text>
              <Text style={s.small}>
                {displayDate(series[series.length - 1][0], "id")} · {rp(values[values.length - 1])}
              </Text>
            </View>
          </>
        )}
        <Choice
          options={[
            ["7", "7H"],
            ["30", "30H"],
            ["183", "6B"],
            ["365", "1T"],
          ]}
          value={range}
          select={period}
        />
      </Card>
    </>
  );
}
