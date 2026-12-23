import { useRef, useState } from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { buybackValue, goldProductKey, type GoldProduct } from "../../../shared/finance";
import { displayDate, stockNumber } from "../ui/copy";
import { GoldBars } from "../ui/GoldBars";
import { type GoldPanel } from "../ui/session";
import { Button, Card } from "../ui/components";
import { Sheet } from "../ui/Sheet";
import { color, ui } from "../ui/theme";
import { Action, Choice, Line, useWallet, type Totals } from "./WalletParts";
import { GoldForm } from "./GoldForm";

type Context = ReturnType<typeof useWallet>;
type Piece = Context["summary"]["gold"]["pieces"][number];
function labels({ t, language, money }: Context) {
  const weight = (mg: number) => stockNumber(mg / 1000, language) + " g";
  const product = (p: GoldProduct) => p.brand + " " + weight(p.weightMg);
  const date = (d: string) => displayDate(d, language);
  const value = (n: number | null) => (n === null ? t.goldMissing : money(n));
  const amount = (n: number | null) => (n === null ? t.goldUnknown : money(n));
  return { weight, product, date, value, amount };
}
function Banner({ title, amount, hint }: { title: string; amount: string; hint?: string }) {
  const { fontScale, width } = useWindowDimensions();
  const compact = width / fontScale < 300 || amount.length > 15;
  const numeric = /\d/.test(amount);
  const available = Math.min(width, 590) - 64 - (compact ? 0 : 96);
  const size = numeric
    ? Math.min(25, available / (Math.max(1, fontScale) * amount.length * 0.63))
    : 19;
  return (
    <View style={styles.banner}>
      <View style={ui.grow}>
        <Text style={[ui.label, styles.light]}>{title}</Text>
        <Text
          style={[styles.number, { fontSize: size }]}
          adjustsFontSizeToFit
          numberOfLines={numeric ? 1 : 3}
        >
          {amount}
        </Text>
        {!!hint && <Text style={[ui.body, styles.light]}>{hint}</Text>}
      </View>
      {!compact && <GoldBars width={88} />}
    </View>
  );
}

function Trend({ ctx, item }: { ctx: Context; item: GoldProduct }) {
  const { t, summary, money } = ctx;
  const { product, date } = labels(ctx);
  const [period, setPeriod] = useState("all");
  const series = summary.gold.marks.get(goldProductKey(item)) ?? [];
  const last = series.at(-1);
  if (!last) return <Text style={ui.body}>{t.goldMissing}</Text>;
  const marks =
    period === "all"
      ? series
      : series.filter(
          (m) => Date.parse(last.date) - Date.parse(m.date) < Number(period) * 86400000,
        );
  const values = marks.map(buybackValue);
  const low = Math.min(...values),
    high = Math.max(...values);
  const span = Date.parse(last.date) - Date.parse(marks[0].date);
  const points = marks.map((m, i) => [
    6 + ((Date.parse(m.date) - Date.parse(marks[0].date)) * 288) / (span || 1),
    low === high ? 38 : 68 - (58 * (values[i] - low)) / (high - low),
  ]);
  const path = "M" + points.map((p) => p.join(",")).join(" L");
  return (
    <View style={styles.stack}>
      <Line
        label={product(item)}
        hint={
          (last.provider ? "Galeri 24" : last.demoAt ? t.marketSample : t.goldLast) +
          " · " +
          date(last.date)
        }
        value={money(buybackValue(last))}
      />
      {Date.parse(last.date) - Date.parse(series[0].date) >= 7 * 86400000 && (
        <Choice
          value={period}
          select={setPeriod}
          options={[
            ["7", t.weekLabel],
            ["30", t.monthLabel],
            ["all", t.rangeAll],
          ]}
        />
      )}
      {marks.length > 1 ? (
        <>
          <Svg width="100%" height={78} viewBox="0 0 300 78" accessible={false}>
            <Path d={path + " L294 78 L6 78Z"} fill="#F4BA55" opacity={0.19} />
            <Path d={path} fill="none" stroke="#AA6417" strokeWidth={2.5} strokeLinejoin="round" />
            {points.map(([x, y], i) => (
              <Circle
                key={marks[i].id}
                cx={x}
                cy={y}
                r={i === points.length - 1 ? 4 : 2.5}
                fill="#A85B08"
              />
            ))}
          </Svg>
          <View style={styles.between}>
            <Text style={ui.body}>{date(marks[0].date)}</Text>
            <Text style={ui.body}>{date(last.date)}</Text>
          </View>
        </>
      ) : (
        <Text style={ui.body}>{t.noTrend}</Text>
      )}
    </View>
  );
}
function Overview({ ctx, filter }: { ctx: Context; filter: (brand: string) => void }) {
  const {
    t,
    summary: { gold: g },
    money,
    show,
    language,
  } = ctx;
  const { product, weight, value, amount } = labels(ctx);
  const products = [...new Map(g.held.map((p) => [goldProductKey(p.buy), p.buy])).values()];
  const [choice, select] = useState("");
  const item =
    products.find((p) => goldProductKey(p) === choice) ??
    products.find((p) => !g.marks.has(goldProductKey(p))) ??
    products[0];
  const percent = g.targetMg ? (g.weightMg / g.targetMg) * 100 : 0;
  return (
    <>
      <Banner
        title={g.held.length ? t.goldEstimate : t.goldTotal}
        amount={g.held.length ? value(g.value) : weight(0)}
        hint={
          g.unrealized !== null && g.held.length
            ? t.unrealized + " " + money(g.unrealized)
            : undefined
        }
      />
      {g.missing > 0 && <Text style={ui.body}>{t.goldPartial}</Text>}
      {!g.held.length && <Text style={ui.body}>{t.goldEmpty}</Text>}
      <Action primary title={t.goldBuy} run={() => show({ gold: "choose", from: "overview" })} />
      {item && (
        <Card compact>
          <Text style={ui.heading}>{t.goldTrend}</Text>
          {products.length > 1 && (
            <Choice
              options={products.map((p) => [goldProductKey(p), product(p)])}
              value={goldProductKey(item)}
              select={select}
            />
          )}
          <Trend key={goldProductKey(item)} ctx={ctx} item={item} />
          <Button onPress={() => show({ gold: "quote", id: item.id, from: "overview" })}>
            <Text style={ui.link}>{t.goldQuote}</Text>
          </Button>
        </Card>
      )}
      <Card compact>
        <Line
          label={t.goldGoal}
          value={weight(g.weightMg) + (g.targetMg ? " / " + weight(g.targetMg) : "")}
          onPress={() => show({ gold: "goal" })}
        />
        {g.targetMg !== null && (
          <View style={ui.row}>
            <View style={[ui.grow, styles.track]}>
              <View
                style={[styles.progress, { width: (Math.min(100, percent) + "%") as `${number}%` }]}
              />
            </View>
            <Text style={ui.label}>{stockNumber(Math.floor(percent * 10) / 10, language)}%</Text>
          </View>
        )}
      </Card>
      {!!g.pieces.length && (
        <Card compact>
          <Line label={t.goldTotal} value={weight(g.weightMg)} />
          <Line label={t.invested} value={amount(g.cost)} />
          <Line
            label={t.realized}
            value={amount(g.realized)}
            warn={g.realized !== null && g.realized < 0}
          />
          {!!g.brands.length && <Text style={ui.heading}>{t.goldGroup}</Text>}
          {g.brands.map((b) => (
            <Line
              key={b.brand}
              label={b.brand + " × " + b.count}
              hint={weight(b.weightMg)}
              value={value(b.value)}
              onPress={() => filter(b.brand)}
            />
          ))}
        </Card>
      )}
    </>
  );
}
function Inventory({
  ctx,
  brand,
  select,
}: {
  ctx: Context;
  brand: string;
  select: (brand: string) => void;
}) {
  const {
    t,
    show,
    summary: { gold: g },
  } = ctx;
  const { weight, product, date, value, amount } = labels(ctx);
  const held = g.held.filter((p) => !brand || p.buy.brand === brand);
  return (
    <>
      <Banner
        title={t.goldTotal}
        amount={weight(g.weightMg)}
        hint={t.goldCount + " · " + g.held.length}
      />
      {!!g.brands.length && (
        <Choice
          value={brand}
          select={select}
          options={[["", t.goldAll], ...g.brands.map((b) => [b.brand, b.brand] as const)]}
        />
      )}
      {!held.length && <Text style={ui.body}>{t.goldEmpty}</Text>}
      {held.map(({ buy, cost, value: mark }) => (
        <View key={buy.id} style={styles.barRow}>
          <GoldBars single width={44} />
          <View style={ui.grow}>
            <Line
              label={product(buy)}
              hint={
                "#" +
                buy.id.slice(0, 8) +
                " · " +
                date(buy.date) +
                "\n" +
                (buy.action === "opening" ? t.goldOriginOwned : t.buy) +
                " · " +
                amount(cost)
              }
              value={value(mark)}
              onPress={() => show({ gold: "detail", id: buy.id, from: "inventory" })}
            />
          </View>
        </View>
      ))}
      <Action title={t.goldBuy} primary run={() => show({ gold: "choose", from: "inventory" })} />
    </>
  );
}
function History({ ctx }: { ctx: Context }) {
  const {
    t,
    summary: { gold: g },
    money,
    show,
  } = ctx;
  const { product, date, weight, amount } = labels(ctx);
  if (!g.history.length) return <Text style={ui.body}>{t.noneYet}</Text>;
  return (
    <Card compact>
      <Text style={ui.heading}>{t.goldRecord}</Text>
      {g.history
        .slice()
        .reverse()
        .map((e) => {
          if (e.action === "goal")
            return (
              <Line key={e.id} label={t.goldGoal} hint={date(e.date)} value={weight(e.targetMg)} />
            );
          if (e.action === "quote")
            return (
              <Line
                key={e.id}
                label={product(e)}
                hint={
                  date(e.date) +
                  " · " +
                  (e.provider ? "Galeri 24" : e.demoAt ? t.marketSample : t.quote) +
                  " · " +
                  (e.basis === "gram" ? t.goldPerGram : t.goldPerPiece)
                }
                value={money(e.price)}
              />
            );
          if (e.action !== "sell" && e.action !== "buy" && e.action !== "opening") return null;
          const id = e.action === "sell" ? e.reference : e.id;
          const piece = g.pieces.find((p) => p.buy.id === id);
          if (!piece) return null;
          return (
            <Line
              key={e.id}
              label={
                (e.action === "opening" ? t.goldOriginOwned : t[e.action]) +
                " · " +
                product(piece.buy)
              }
              hint={date(e.date) + " · #" + id.slice(0, 8)}
              value={
                e.action === "opening"
                  ? t.goldBasis + " · " + amount(piece.cost)
                  : money(e.action === "sell" ? e.amount : -e.amount)
              }
              onPress={() => show({ gold: "detail", id, from: "history" })}
            />
          );
        })}
    </Card>
  );
}
function Detail({ ctx, panel, piece }: { ctx: Context; panel: GoldPanel; piece: Piece }) {
  const { buy, sale, gain, quote } = piece;
  const { t, money, show, name } = ctx;
  const { product, date, value, amount } = labels(ctx);
  return (
    <Sheet title={t.goldDetail} onBack={() => show({ gold: panel.from ?? "inventory" })}>
      <View style={styles.detail}>
        <GoldBars single width={80} />
        <View style={ui.grow}>
          <Text style={ui.heading}>{product(buy)}</Text>
          <Text selectable style={ui.body}>
            {t.goldId} · {buy.id}
          </Text>
        </View>
      </View>
      <Banner
        title={sale ? t.goldNet : t.goldEstimate}
        amount={sale ? money(sale.amount) : value(piece.value)}
        hint={gain !== null ? (sale ? t.realized : t.unrealized) + " " + money(gain) : undefined}
      />
      {!sale && <Action title={t.goldQuote} run={() => show({ ...panel, gold: "quote" })} />}
      <Card compact>
        {buy.action === "opening" ? (
          <Line label={t.goldOriginOwned} hint={t.goldRecorded} value={date(buy.date)} />
        ) : (
          <>
            <Line label={t.goldDate} hint={name(buy.account)} value={date(buy.date)} />
            <Line label={t.goldPrice} value={money(buy.price)} />
            <Line label={t.fees} value={money(buy.fee)} />
          </>
        )}
        <Line label={t.goldBasis} value={amount(piece.cost)} />
        {!sale && quote && (
          <Line
            label={
              (quote.provider ? "Galeri 24" : quote.demoAt ? t.marketSample : t.goldLast) +
              " · " +
              (quote.basis === "piece" ? t.goldPerPiece : t.goldPerGram)
            }
            value={money(quote.price)}
            hint={date(quote.date)}
          />
        )}
      </Card>
      {sale ? (
        <Card compact>
          <Text style={ui.heading}>{t.soldBar}</Text>
          <Line
            label={t.soldDate}
            value={date(sale.date)}
            hint={"account" in sale ? name(sale.account) : undefined}
          />
          <Line label={t.goldSale} value={money(sale.price)} />
          <Line label={t.fees} value={money(sale.fee)} />
          <Line label={t.goldGain} value={amount(gain)} warn={gain !== null && gain < 0} />
        </Card>
      ) : (
        <Action primary title={t.goldSell} run={() => show({ ...panel, gold: "sell" })} />
      )}
      <Text style={ui.body}>{t.goldPrivate}</Text>
    </Sheet>
  );
}
export function Gold({ panel, totals }: { panel: GoldPanel; totals: Totals }) {
  const ctx = useWallet(totals, "IDR");
  const { t, show } = ctx;
  const { gold } = panel;
  const { height, fontScale } = useWindowDimensions();
  const pinTabs = height / fontScale >= 440;
  const [brand, setBrand] = useState(gold === "inventory" ? (panel.id ?? "") : "");
  const offsets = useRef(new Map<string, number>());
  if (gold === "choose") {
    return (
      <Sheet title={t.goldBuy} onBack={() => show({ gold: panel.from ?? "overview" })}>
        <Card compact>
          <Line
            icon="gold"
            label={t.goldOwned}
            hint={t.goldNoDebit}
            onPress={() => show({ ...panel, gold: "opening" })}
          />
        </Card>
        <Card compact>
          <Line
            icon="wallet"
            label={t.goldBuyNow}
            hint={t.goldBuyHint}
            onPress={() => show({ ...panel, gold: "buy" })}
          />
        </Card>
      </Sheet>
    );
  }
  if (
    gold === "opening" ||
    gold === "buy" ||
    gold === "sell" ||
    gold === "goal" ||
    gold === "quote"
  )
    return <GoldForm key={gold + "." + (panel.id ?? "")} panel={panel} ctx={ctx} action={gold} />;
  if (gold === "detail") {
    const piece = ctx.summary.gold.pieces.find((p) => p.buy.id === panel.id);
    return piece ? <Detail ctx={ctx} panel={panel} piece={piece} /> : null;
  }
  function filter(next: string) {
    setBrand(next);
    show({ gold: "inventory" });
  }
  const tabs = (
    <>
      <Button style={{ alignSelf: "flex-end" }} onPress={() => show({ market: "gold" })}>
        <Text style={ui.link}>{t.marketPrices}</Text>
      </Button>
      <Choice
        value={gold}
        options={[
          ["overview", t.overview],
          ["inventory", t.goldInventory],
          ["history", t.goldHistory],
        ]}
        select={(tab) => show({ gold: tab as "inventory" | "overview" | "history" })}
      />
    </>
  );
  return (
    <Sheet
      full
      title={t.gold}
      tabs={pinTabs ? tabs : undefined}
      scrollMemory={{ key: gold === "inventory" ? "inventory." + brand : gold, offsets }}
    >
      {!pinTabs && tabs}
      {gold === "overview" ? (
        <Overview ctx={ctx} filter={filter} />
      ) : gold === "inventory" ? (
        <Inventory ctx={ctx} brand={brand} select={setBrand} />
      ) : (
        <History ctx={ctx} />
      )}
    </Sheet>
  );
}
const styles = StyleSheet.create({
  stack: { gap: 6 },
  banner: {
    ...ui.row,
    padding: 16,
    minHeight: 106,
    borderRadius: 16,
    backgroundColor: color.coffee,
  },
  light: { color: color.cream },
  number: { ...ui.amount, fontSize: 25, marginVertical: 4, color: color.cream },
  track: { backgroundColor: color.sand, height: 10, borderRadius: 9, overflow: "hidden" },
  progress: { backgroundColor: "#D29A3E", height: 10, borderRadius: 9 },
  barRow: { ...ui.row, borderBottomColor: color.line, borderBottomWidth: 1, paddingVertical: 4 },
  detail: { ...ui.row, padding: 14, backgroundColor: color.sand, borderRadius: 14 },
  between: { ...ui.row, justifyContent: "space-between", flexWrap: "wrap" },
});
