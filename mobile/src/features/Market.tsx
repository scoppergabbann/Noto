import { useEffect, useState } from "react";
import { Text, View, StyleSheet, Switch } from "react-native";
import { buybackValue, goldProductKey, summarize } from "../../../shared/finance";
import type { Feed, MarketState, Price } from "../data/market";
import { decimal } from "../data/decimal";
import { eligiblePrice } from "../data/valuation";
import { useAccess } from "../ui/access";
import { useDemo } from "../ui/session";
import { formatMoney, locale, displayDate, stockNumber } from "../ui/copy";
import { Sheet } from "../ui/Sheet";
import { Button, Card } from "../ui/components";
import { color, ui } from "../ui/theme";
import { Action, Choice, Field, Line, type Totals } from "./WalletParts";

type Current = {
  symbol: string;
  value?: number;
  source?: "trade" | "quote" | "demo" | "yahoo" | "galeri24";
  date?: string;
  bar?: string;
};

function observations(totals: Totals, feed: Feed): Current[] {
  const { book } = totals.activity;
  const report =
    feed === "US" || feed === "fx" ? summarize(book, totals.day, "USD") : totals.wallet;
  if (feed === "fx") {
    const fx = report.stocks.fx;
    return [{ symbol: "USD/IDR", value: fx?.rate, date: fx?.date, source: fx?.source }];
  }
  if (feed === "gold") {
    const rows = new Map<string, Current>();
    for (const { buy, quote } of report.gold.held) {
      const symbol = goldProductKey(buy);
      rows.set(symbol, {
        symbol,
        bar: buy.id,
        value: quote ? buybackValue(quote) : undefined,
        date: quote?.date,
        source: quote ? (quote.provider ?? (quote.demoAt ? "demo" : "quote")) : undefined,
      });
    }
    return [...rows.values()];
  }
  return report.stocks.instruments.map((i) => {
    const mark = i.prices.at(-1);
    return {
      symbol: i.ticker,
      value: mark ? Math.round(mark.price / mark.divisor) : undefined,
      date: mark?.date,
      source: mark?.source,
    };
  });
}
export function Market({ initial, totals }: { initial: Feed; totals: Totals }) {
  const access = useAccess();
  const { t, show, language } = useDemo();
  const [feed, select] = useState(initial);
  const [online, setOnline] = useState(() => access.onlinePrices());
  const supported = feed === "IDX" || feed === "gold";
  const remote = supported && online;
  const provider = feed === "IDX" ? "Yahoo Finance" : "Galeri 24";
  const [cache, setCache] = useState<MarketState | null>(() => {
    try {
      return access.marketState();
    } catch {
      return null;
    }
  });
  const [review, choose] = useState<Price>();
  const [manual, setManual] = useState(false);
  const [rate, setRate] = useState("");
  const [date, setDate] = useState(totals.day);
  const [busy, setBusy] = useState(true);
  const [error, fail] = useState(false);
  const [saved, setSaved] = useState(false);
  const [api] = useState(() => ({ refresh: access.refreshPrices, read: access.marketState }));
  useEffect(() => {
    let active = true;
    api
      .refresh(false)
      .then(
        (data) => {
          if (active) setCache(data);
        },
        () => {
          if (active) fail(true);
        },
      )
      .finally(() => {
        if (active) setBusy(false);
      });
    const timer = setInterval(() => {
      try {
        setCache(api.read());
      } catch {
        fail(true);
      }
    }, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [api, online]);
  const current = observations(totals, feed);
  const state = cache?.[feed];
  const labels = { IDX: "IDX", US: "US", gold: t.priceGold, fx: "USD/IDR" };
  const statuses = {
    ok: t.priceReady,
    empty: t.priceMissing,
    invalid: t.priceInvalid,
    partial: t.pricePartial,
    old: t.stale,
    offline: t.offline,
    slow: t.priceSlow,
    quota: t.priceQuota,
  };
  const currency = feed === "US" ? "USD" : "IDR";
  const amount = (n: number) =>
    feed === "fx" ? "Rp" + stockNumber(n / 100, language) : formatMoney(n, currency, language);
  const title = (symbol: string) => {
    if (feed !== "gold") return symbol;
    const [brand, mg] = symbol.split(".");
    return brand + " " + stockNumber(Number(mg) / 1000, language) + " g";
  };
  function time(ms: number) {
    return (
      new Intl.DateTimeFormat(locale[language], {
        timeZone: "Asia/Jakarta",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(ms)) + " WIB"
    );
  }
  function times(p: Price) {
    return (
      <View style={styles.stack}>
        <Text style={ui.body}>
          {remote ? t.priceDate : t.priceAsOf} ·{" "}
          {p.provider === "galeri24"
            ? displayDate(new Date(p.sourceAt + 7 * 3600000).toISOString().slice(0, 10), language)
            : time(p.sourceAt)}
        </Text>
        <Text style={ui.body}>
          {t.priceSaved} · {time(p.fetchedAt)}
        </Text>
        {p.stale && <Text style={styles.warn}>{t.stale}</Text>}
      </View>
    );
  }
  function refresh() {
    setBusy(true);
    fail(false);
    setSaved(false);
    api
      .refresh(true, feed)
      .then(setCache, () => fail(true))
      .finally(() => setBusy(false));
  }
  function save() {
    try {
      if (review) access.applyPrice(review);
      else access.setRate(date, decimal(rate, 2));
      choose(undefined);
      setManual(false);
      setRate("");
      setSaved(true);
      fail(false);
    } catch {
      fail(true);
    }
  }
  function enter(row?: Current) {
    if (feed === "fx") {
      setManual(true);
      fail(false);
      return;
    }
    if (feed === "gold")
      show(row?.bar ? { gold: "quote", id: row.bar, from: "overview" } : { gold: "overview" });
    else show({ stock: "record", currency, action: "quote", ticker: row?.symbol });
  }
  const alert = error ? (
    <Text accessibilityRole="alert" style={styles.warn}>
      {t.priceFailed}
    </Text>
  ) : null;
  if (manual || review)
    return (
      <Sheet
        title={manual ? t.priceRate : t.priceReview}
        onBack={() => {
          choose(undefined);
          setManual(false);
          fail(false);
        }}
      >
        {review ? (
          <Card compact>
            <Line
              label={title(review.symbol)}
              hint={t.marketSample + " · " + labels[feed]}
              value={amount(review.value)}
            />
            {times(review)}
          </Card>
        ) : (
          <>
            <Field temporal="date" label={t.dateHint} value={date} set={setDate} maxLength={10} />
            <Field decimal label={t.fxRate} value={rate} set={setRate} maxLength={15} />
          </>
        )}
        <Text style={ui.body}>{t.priceNoUnits}</Text>
        {alert}
        <Action primary title={review ? t.priceAccept : t.priceWrite} run={save} />
      </Sheet>
    );
  const remaining = state?.cooling;
  return (
    <Sheet title={t.marketPrices} full>
      <Choice
        value={feed}
        options={Object.entries(labels)}
        select={(v) => {
          select(v as Feed);
          fail(false);
          setSaved(false);
        }}
      />
      {supported &&
        (online === null ? (
          <Text style={ui.body}>{t.onlineUnavailable}</Text>
        ) : (
          <Card compact>
            <View style={ui.row}>
              <Text style={[ui.label, ui.grow]}>{t.onlinePrices}</Text>
              <Switch
                accessibilityLabel={t.onlinePrices}
                value={online}
                onValueChange={(value) => {
                  try {
                    access.setOnlinePrices(value);
                    setCache(api.read());
                    setBusy(true);
                    setOnline(value);
                    fail(false);
                    setSaved(false);
                  } catch {
                    fail(true);
                  }
                }}
              />
            </View>
            <Text style={ui.body}>{t.onlineHint}</Text>
          </Card>
        ))}
      <View style={styles.hero}>
        <Text style={[ui.label, styles.light]}>
          {labels[feed]}
          {feed === "fx" ? "" : " · " + currency} · {remote ? provider : t.priceCache}
        </Text>
        <Text style={[ui.heading, styles.light]}>
          {busy
            ? t.busy
            : state?.status === "ok" && state.prices.some((p) => p.stale)
              ? t.stale
              : state
                ? statuses[state.status]
                : t.error}
        </Text>
        {!!state && (
          <Text style={[ui.body, styles.light]}>
            {t.priceLimit} · {state.calls} / {state.limit}
          </Text>
        )}
      </View>
      <Text style={ui.body}>
        {remote ? (feed === "IDX" ? t.onlineStocks : t.onlineGold) : t.priceDemoHint}
      </Text>
      <Button
        disabled={busy || !!remaining || (!!state && state.calls >= state.limit)}
        onPress={refresh}
        style={styles.refresh}
      >
        <Text style={ui.link}>{t.priceFetch}</Text>
      </Button>
      {remaining && state.calls < state.limit && (
        <Text style={ui.body}>
          {t.priceRetry} · {time(state.retryAt)}
        </Text>
      )}
      {saved && (
        <Text accessibilityRole="alert" style={ui.label}>
          {t.priceNew}
        </Text>
      )}
      {alert}
      <Text style={ui.heading}>{t.priceActive}</Text>
      {current.length === 0 && <Text style={ui.body}>{t.priceMissing}</Text>}
      {current.map((row) => {
        const p = state?.prices.find((x) => x.symbol === row.symbol);
        const label =
          row.source === "yahoo"
            ? "Yahoo Finance"
            : row.source === "galeri24"
              ? "Galeri 24"
              : row.source === "demo"
                ? t.marketSample
                : row.source === "quote"
                  ? t.priceManualLabel
                  : row.source === "trade"
                    ? t.tradeMark
                    : t.priceMissing;
        const old = row.date && Date.parse(totals.day) - Date.parse(row.date) >= 172800000;
        return (
          <Card key={row.symbol} compact>
            <Line
              label={title(row.symbol)}
              hint={row.date ? label + " · " + displayDate(row.date, language) : label}
              value={row.value !== undefined ? amount(row.value) : undefined}
            />
            {old && <Text style={styles.warn}>{t.stale}</Text>}
            {row.source === "quote" && <Text style={ui.body}>{t.priceKept}</Text>}
            {!p && <Text style={ui.body}>{remote ? t.noOnline : t.priceNoFeed}</Text>}
            {p && !p.provider && eligiblePrice(totals.activity.book, totals.day, p) && (
              <Action
                title={t.priceReview + " · " + amount(p.value)}
                run={() => {
                  choose(p);
                  fail(false);
                }}
              />
            )}
            <Button onPress={() => enter(row)}>
              <Text style={ui.link}>
                {feed === "fx" ? t.priceRate : feed === "gold" ? t.goldQuote : t.quote}
              </Text>
            </Button>
          </Card>
        );
      })}
      {!current.length && (
        <Action title={feed === "gold" ? t.gold : t.priceManual} run={() => enter()} />
      )}
      <Text style={ui.body}>{t.priceOrder}</Text>
      <Text style={ui.heading}>{t.priceCacheTitle}</Text>
      <Text style={ui.body}>{t.priceAuto}</Text>
      {feed === "gold" && <Text style={ui.body}>{t.priceUnit}</Text>}
      {state?.prices.map((p) => (
        <Card compact key={p.symbol}>
          <Line label={title(p.symbol)} value={amount(p.value)} />
          {times(p)}
        </Card>
      ))}
    </Sheet>
  );
}
const styles = StyleSheet.create({
  hero: { padding: 16, gap: 6, borderRadius: 16, backgroundColor: color.coffee },
  light: { color: color.cream },
  stack: { gap: 4 },
  warn: { ...ui.label, color: color.negative },
  refresh: { backgroundColor: color.sand, padding: 10 },
});
