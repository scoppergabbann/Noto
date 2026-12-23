import { useState } from "react";
import { Text, View, StyleSheet } from "react-native";
import Svg, { Path, Circle } from "react-native-svg";
import {
  comparePrices,
  lotSize,
  shareScale,
  market,
  type StockEntry,
} from "../../../shared/finance";
import { type StockPanel } from "../ui/session";
import { Sheet } from "../ui/Sheet";
import { displayDate, formatMoney, locale, stockNumber } from "../ui/copy";
import { color, ui } from "../ui/theme";
import { Sunrise } from "../ui/Art";
import { Button, Card } from "../ui/components";
import { Action, Choice, Field, Line, useWallet, type Totals } from "./WalletParts";
import { StockForm } from "./StockForm";

type Context = ReturnType<typeof useWallet>;
type Instrument = Context["summary"]["stocks"]["instruments"][number];

type Position = Context["summary"]["stocks"]["positions"][number];
function average(p: Position) {
  return "Rp" + stockNumber(Math.round((p.cost / (p.units / shareScale)) * 100) / 100, "id");
}
function performance(p: Position, ctx: Context) {
  if (!p.priced) return ctx.t.noPrice;
  const pct = p.cost
    ? new Intl.NumberFormat(locale[ctx.language], {
        style: "percent",
        maximumFractionDigits: 2,
        signDisplay: "exceptZero",
      }).format(p.unrealized / p.cost)
    : "";
  return [ctx.money(p.unrealized), pct].filter(Boolean).join(" · ");
}
function Holding({ ctx, p, open }: { ctx: Context; p: Position; open: () => void }) {
  const { t, language, name, money, summary } = ctx;
  const mark = summary.stocks.instruments.find((i) => i.ticker === p.ticker)?.prices.at(-1);
  const lots = stockNumber(p.units / shareScale / lotSize("IDX"), language);
  return (
    <View style={styles.divider}>
      <Line
        label={p.ticker + " · " + name(p.account)}
        hint={lots + " lot · " + t.avgCost + " " + average(p)}
        value={money(p.value)}
        onPress={open}
      />
      {mark ? (
        <>
          <Line
            label={t.lastPrice}
            hint={
              displayDate(mark.date, language) +
              " · " +
              (mark.source === "yahoo"
                ? "Yahoo Finance"
                : mark.source === "demo"
                  ? t.marketSample
                  : mark.source === "trade"
                    ? t.tradeMark
                    : t.quote)
            }
            value={money(Math.round(mark.price / mark.divisor))}
          />
          <Line label={t.unrealized} value={performance(p, ctx)} warn={p.unrealized < 0} />
        </>
      ) : (
        <Text style={ui.body}>{t.atCost}</Text>
      )}
    </View>
  );
}

function Hero({ title, value, hint }: { title: string; value: string; hint?: string }) {
  return (
    <View style={styles.hero}>
      <View style={[StyleSheet.absoluteFill, { opacity: 0.65 }]}>
        <Sunrise />
      </View>
      <Text style={[ui.label, styles.light]}>{title}</Text>
      <Text adjustsFontSizeToFit numberOfLines={2} style={styles.amount}>
        {value}
      </Text>
      {hint && <Text style={[ui.label, styles.light]}>{hint}</Text>}
    </View>
  );
}
function PriceChart({ ctx, item }: { ctx: Context; item: Instrument }) {
  const { t, language } = ctx;
  const [period, setPeriod] = useState(() => {
    const end = item.prices.at(-1)?.date;
    if (!end) return "all";
    const week = new Date(Date.parse(end) - 7 * 86400000).toISOString().slice(0, 10);
    return comparePrices(item.prices, week, end) ? "7" : "all";
  });
  const { prices } = item;
  const last = prices.at(-1);
  if (!last) return <Text style={ui.body}>{t.noPrice}</Text>;
  const end = last.date;
  const from =
    period === "all"
      ? prices[0].date
      : new Date(Date.parse(end) - Number(period) * 86400000).toISOString().slice(0, 10);
  const samples = prices.filter((p) => p.date >= from);
  const returns = comparePrices(prices, from, end);
  const values = samples.map((p) => p.price / p.divisor);
  const low = Math.min(...values),
    high = Math.max(...values);
  const span = Date.parse(end) - Date.parse(from);
  const points = values.map((v, i) => [
    5 + (290 * (Date.parse(samples[i].date) - Date.parse(from))) / (span || 1),
    low === high ? 34 : 60 - (53 * (v - low)) / (high - low),
  ]);
  const gaps = span > 86400000 * (samples.length - 1);
  const line = points
    .map(
      (p, i) =>
        (i && Date.parse(samples[i].date) - Date.parse(samples[i - 1].date) > 86400000
          ? "M"
          : i
            ? "L"
            : "M") + p.join(","),
    )
    .join(" ");
  const percent = (n: number) =>
    new Intl.NumberFormat(locale[language], {
      style: "percent",
      maximumFractionDigits: 2,
      signDisplay: "exceptZero",
    }).format(n);
  const ink = values.at(-1)! >= values[0] ? color.positive : color.negative;
  return (
    <>
      <Line
        label={
          last.source === "yahoo"
            ? "Yahoo Finance"
            : last.source === "demo"
              ? t.marketSample
              : last.source === "quote"
                ? t.quote
                : t.tradeMark
        }
        hint={displayDate(end, language)}
        value={ctx.money(Math.round(last.price / last.divisor))}
      />
      {end < ctx.day && <Text style={ui.body}>{t.oldMark}</Text>}
      {points.length > 1 && (
        <Svg width="100%" height={70} viewBox="0 0 300 70" accessible={false}>
          {!gaps && (
            <Path d={line + " L295,68 L" + points[0][0] + ",68 Z"} fill={ink} opacity={0.09} />
          )}
          {gaps &&
            points.map(([x, y], i) => (
              <Circle key={samples[i].date} cx={x} cy={y} r={2.5} fill={ink} />
            ))}
          <Path d={line} fill="none" stroke={ink} strokeWidth={2.5} strokeLinejoin="round" />
          <Circle cx={295} cy={points.at(-1)![1]} r={4} fill={ink} />
        </Svg>
      )}
      {gaps && <Text style={ui.body}>{t.observedPrices}</Text>}
      <Choice
        value={period}
        options={[
          ["7", t.weekLabel],
          ["30", t.monthLabel],
          ["all", t.rangeAll],
        ]}
        select={setPeriod}
      />
      <Text style={ui.heading}>{t.benchmark}</Text>
      <Text style={ui.body}>
        {displayDate(from, language)} – {displayDate(end, language)}
      </Text>
      {returns ? (
        <>
          <Line label={item.ticker} value={percent(returns.stock)} />
          <Line
            label={item.exchange === "IDX" ? "IHSG" : "S&P 500"}
            value={percent(returns.index)}
          />
        </>
      ) : (
        <Text style={ui.body}>{t.compareHint}</Text>
      )}
    </>
  );
}
function History({ ctx, item }: { ctx: Context; item: Instrument }) {
  const { t, language, name, money } = ctx;
  const [filter, setFilter] = useState("all");
  return (
    <Card compact>
      <Text style={ui.heading}>{t.stockHistory}</Text>
      <Choice
        value={filter}
        select={setFilter}
        options={[
          ["all", t.all],
          ["dividend", t.dividend],
          ["split", t.stockSplit],
          ["journal", t.journal],
        ]}
      />
      {!item.history.some((e) => filter === "all" || filter === e.action) && (
        <Text style={ui.body}>{t.noneYet}</Text>
      )}
      {item.history
        .slice()
        .reverse()
        .filter((e) => filter === "all" || filter === e.action)
        .map((e) => {
          const text = [displayDate(e.date, language)];
          if (e.action === "holding")
            text.push(
              name(e.broker),
              stockNumber(e.lots, language) + " lot",
              t.avgCost + " Rp" + stockNumber(e.averageHundredths / 100, "id"),
            );
          if ("account" in e) text.push(name(e.account));
          if ("units" in e)
            text.push(stockNumber(e.units / shareScale, language) + " × " + money(e.price));
          if ("gross" in e) text.push(t.grossDividend + " " + money(e.gross));
          if ("fee" in e) text.push(t.fees + " " + money(e.fee), t.tax + " " + money(e.tax));
          if ("fx" in e && e.currency === "USD")
            text.push(t.fxRate + " " + stockNumber(e.fx / 100, language));
          if (e.action === "quote" && e.indexPoints)
            text.push(
              (e.currency === "USD" ? "S&P 500" : "IHSG") +
                " " +
                stockNumber(e.indexPoints / 100, language),
            );
          if (e.action === "watch")
            text.push(
              e.watched ? t.watchOn : t.watchOff,
              e.sector,
              e.target ? money(e.target) : "",
            );
          return (
            <View key={e.id} style={styles.divider}>
              <Line
                label={
                  "demoAt" in e
                    ? e.provider
                      ? "Yahoo Finance"
                      : t.marketSample
                    : e.action === "split"
                      ? t.stockSplit
                      : t[e.action]
                }
                hint={text.filter(Boolean).join(" · ")}
                value={
                  e.action === "split"
                    ? e.factor + " : 1"
                    : e.action === "quote"
                      ? money(e.price)
                      : "account" in e
                        ? money(e.action === "buy" ? -e.amount : e.amount)
                        : undefined
                }
              />
              {e.action === "journal" && <Text style={ui.body}>{e.note}</Text>}
            </View>
          );
        })}
    </Card>
  );
}

function Detail({ ctx, item, panel }: { ctx: Context; item: Instrument; panel: StockPanel }) {
  const { t, show, summary, money, name, language } = ctx;
  const { ticker, exchange, sector, target, watched } = item;
  const positions = summary.stocks.positions.filter((p) => p.ticker === ticker);
  const record = (action: StockEntry["action"]) => show({ ...panel, stock: "record", action });
  return (
    <Sheet
      title={ticker + " · " + exchange}
      onBack={() => show({ stock: panel.from ?? "holdings", currency: panel.currency })}
    >
      <Line
        label={watched ? t.watchOn : t.watch}
        hint={sector || undefined}
        value={target ? t.target + " " + money(target) : undefined}
        onPress={() => record("watch")}
      />
      <PriceChart ctx={ctx} item={item} />
      <Action title={t.recordStock} primary run={() => record("buy")} />
      <View style={styles.row}>
        <Button style={ui.grow} onPress={() => record("quote")}>
          <Text style={ui.link}>{t.quote}</Text>
        </Button>
        <Button style={ui.grow} onPress={() => record("journal")}>
          <Text style={ui.link}>{t.journal}</Text>
        </Button>
      </View>
      {positions.map((p) => (
        <Card compact key={p.account}>
          <Text style={ui.heading}>{name(p.account)}</Text>
          <Line
            label={t.units}
            value={stockNumber(p.units / shareScale, language)}
            hint={
              exchange === "IDX"
                ? stockNumber(p.units / shareScale / lotSize(exchange), language) +
                  " " +
                  t.lots.toLowerCase()
                : undefined
            }
          />
          {p.average !== null && (
            <Line label={t.avgCost} value={exchange === "IDX" ? average(p) : money(p.average)} />
          )}
          {exchange === "IDX" && !!p.units && <Line label={t.invested} value={money(p.cost)} />}
          <Line label={t.portfolioValue} value={money(p.value)} />
          {p.priced ? (
            <Line
              label={t.unrealized}
              value={exchange === "IDX" ? performance(p, ctx) : money(p.unrealized)}
              warn={p.unrealized < 0}
            />
          ) : (
            <Text style={ui.body}>{t.atCost}</Text>
          )}
          <Line label={t.realized} value={money(p.realized)} warn={p.realized < 0} />
          <Line label={t.dividend} value={money(p.dividends)} />
          {exchange === "US" && (
            <>
              <Line label={t.fxOpen} value={formatMoney(p.unrealizedFx, "IDR", language)} />
              <Line label={t.fxRealized} value={formatMoney(p.realizedFx, "IDR", language)} />
            </>
          )}
        </Card>
      ))}
      <History ctx={ctx} item={item} />
    </Sheet>
  );
}

export function Stocks({ panel, totals }: { panel: StockPanel; totals: Totals }) {
  const { stock, currency } = panel;
  const ctx = useWallet(totals, currency);
  const { t, show, accounts, summary, money, language, name } = ctx;
  const s = summary.stocks;
  const [query, search] = useState("");
  if (stock === "record") return <StockForm ctx={ctx} panel={panel} />;
  if (stock === "detail") {
    const item = s.instruments.find((i) => i.ticker === panel.ticker);
    return item ? <Detail ctx={ctx} item={item} panel={panel} /> : null;
  }
  const brokers = accounts.filter((a) => a.type === "rdn");
  const open = (ticker: string) => show({ stock: "detail", ticker, currency, from: stock });
  const record = (action: StockEntry["action"]) =>
    show({ stock: "record", action, currency, from: stock });
  const matches = (i: Instrument) =>
    (i.ticker + " " + i.sector).toLowerCase().includes(query.toLowerCase().trim());
  const rows = s.instruments.filter(
    (i) => matches(i) && (stock === "holdings" ? i.parcels.size > 0 : i.watched),
  );
  const other =
    stock === "holdings" ? s.instruments.filter((i) => matches(i) && !i.parcels.size) : [];
  const held = s.positions.filter((p) => p.units > 0);
  const fx = s.fx;
  const idr = (n: number) => formatMoney(n, "IDR", language);
  const atCost = held.some((p) => !p.priced);
  const hasOlderPrice = held.some(
    (p) =>
      p.priced && s.instruments.find((i) => i.ticker === p.ticker)?.prices.at(-1)?.date !== ctx.day,
  );
  return (
    <Sheet full title={t.stock}>
      <Button
        style={{ alignSelf: "flex-end", marginVertical: -9 }}
        onPress={() => show({ market: market(currency) })}
      >
        <Text style={ui.link}>{t.marketPrices}</Text>
      </Button>
      <Choice
        value={stock}
        options={[
          ["overview", t.overview],
          ["holdings", t.holdings],
          ["watchlist", t.watchlist],
        ]}
        select={(v) => show({ stock: v as "overview" | "holdings" | "watchlist", currency })}
      />
      <Choice
        value={currency}
        options={[
          ["IDR", "IDX · IDR"],
          ["USD", "US · USD"],
        ]}
        select={(v) => show({ stock, currency: v === "USD" ? "USD" : "IDR" })}
      />
      {stock === "overview" ? (
        <>
          {s.positions.length ? (
            <Hero
              title={t.portfolioValue + " · " + market(currency)}
              value={money(s.value)}
              hint={atCost ? t.partialStock : t.unrealized + "  " + money(s.unrealized)}
            />
          ) : (
            <Text style={ui.body}>{t.stockHelp}</Text>
          )}
          {hasOlderPrice && <Text style={ui.body}>{t.oldMark}</Text>}
          {currency === "IDR" && (
            <Action primary title={t.addHolding} run={() => record("holding")} />
          )}
          <Action primary={currency === "USD"} title={t.recordStock} run={() => record("buy")} />
          {held.length > 0 && (
            <Card compact>
              <Text style={ui.heading}>{t.holdings}</Text>
              {held.map((p) =>
                currency === "IDR" ? (
                  <Holding
                    key={JSON.stringify([p.account, p.ticker])}
                    ctx={ctx}
                    p={p}
                    open={() => open(p.ticker)}
                  />
                ) : (
                  <Line
                    key={JSON.stringify([p.account, p.ticker])}
                    label={p.ticker}
                    hint={
                      name(p.account) +
                      " · " +
                      stockNumber(p.units / shareScale, language) +
                      " " +
                      t.units.toLowerCase()
                    }
                    value={money(p.value)}
                    onPress={() => open(p.ticker)}
                  />
                ),
              )}
            </Card>
          )}
          {!!s.positions.length && (
            <Card compact>
              <Line label={t.invested} value={money(s.cost)} />
              <Line label={t.realized} value={money(s.realized)} warn={s.realized < 0} />
              <Line label={t.dividend} value={money(s.dividends)} />
              {currency === "USD" && fx && s.valueIdr !== null && (
                <>
                  <Line
                    label={t.valuation}
                    value={idr(s.valueIdr)}
                    hint={
                      t.fxRate +
                      " " +
                      stockNumber(fx.rate / 100, language) +
                      " · " +
                      displayDate(fx.date, language)
                    }
                  />
                  <Line label={t.fxOpen} value={idr(s.unrealizedFx)} />
                  <Line label={t.fxRealized} value={idr(s.realizedFx)} />
                </>
              )}
            </Card>
          )}
          <Text style={ui.heading}>{t.broker}</Text>
          {brokers.map((a) => (
            <Line
              key={a.id}
              label={a.name}
              hint={a.archived ? t.archived : undefined}
              icon="wallet"
              value={money(summary.balances.get(a.id)!)}
              onPress={() => show({ wallet: "account", id: a.id, currency })}
            />
          ))}
          <Text style={ui.body}>
            {t.brokerHint} {t.rdnNote}
          </Text>
          <Action
            title={t.brokerAdd}
            run={() => show({ wallet: "open", broker: true, currency })}
          />
        </>
      ) : (
        <>
          {stock === "holdings" && currency === "IDR" && (
            <Action primary title={t.addHolding} run={() => record("holding")} />
          )}
          <Field label={t.stockSearch} value={query} set={search} />
          {rows.length === 0 && (
            <Text style={ui.body}>{stock === "watchlist" ? t.watchEmpty : t.stockEmpty}</Text>
          )}
          {rows.map((i) => {
            const positions = s.positions.filter((p) => p.ticker === i.ticker);
            if (stock === "holdings" && currency === "IDR" && positions.some((p) => p.units))
              return (
                <Card compact key={i.ticker}>
                  {positions
                    .filter((p) => p.units)
                    .map((p) => (
                      <Holding key={p.account} ctx={ctx} p={p} open={() => open(i.ticker)} />
                    ))}
                </Card>
              );
            const price = i.prices.at(-1);
            const units = positions.reduce((n, p) => n + p.units / shareScale, 0);
            const hint = [
              i.sector,
              stock === "watchlist"
                ? i.target
                  ? t.target + " " + money(i.target)
                  : undefined
                : units
                  ? stockNumber(units, language) + " " + t.units.toLowerCase()
                  : positions.length
                    ? t.closedShares
                    : undefined,
              price ? displayDate(price.date, language) : t.noPrice,
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <Line
                key={i.ticker}
                icon="investment"
                label={i.ticker}
                hint={hint}
                value={
                  stock === "holdings" && positions.length
                    ? money(positions.reduce((v, p) => v + p.value, 0))
                    : price
                      ? money(Math.round(price.price / price.divisor))
                      : undefined
                }
                onPress={() => open(i.ticker)}
              />
            );
          })}
          {other.length > 0 && (
            <>
              <Text style={ui.heading}>{t.stockHistory}</Text>
              {other.map((i) => (
                <Line
                  key={i.ticker}
                  label={i.ticker}
                  hint={i.sector}
                  onPress={() => open(i.ticker)}
                />
              ))}
            </>
          )}
          <Action
            primary
            title={stock === "watchlist" ? t.watch : t.recordStock}
            run={() => record(stock === "watchlist" ? "watch" : "buy")}
          />
        </>
      )}
      <Text style={ui.body}>{t.stockHint}</Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: 16,
    backgroundColor: color.coffee,
    overflow: "hidden",
    padding: 16,
    gap: 6,
  },
  light: { color: color.cream },
  amount: { ...ui.amount, fontSize: 26, color: color.cream },
  row: { ...ui.row, flexWrap: "wrap" },
  divider: { borderTopWidth: 1, borderTopColor: color.line, paddingVertical: 4 },
});
