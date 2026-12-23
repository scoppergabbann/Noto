import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { stockNumber } from "../ui/copy";
import { type StockEntry, market, shareScale } from "../../../shared/finance";
import { type StockDraft, averageHundredths, stockEntry, previewStock } from "../data/stocks";
import { useAccess } from "../ui/access";
import { Sheet } from "../ui/Sheet";
import { type StockPanel } from "../ui/session";
import { ui, color } from "../ui/theme";
import { Action, Choice, Field, Line, useWallet } from "./WalletParts";

type Context = ReturnType<typeof useWallet>;
export function StockForm({ ctx, panel }: { ctx: Context; panel: StockPanel }) {
  const { t, day, book, accounts, summary, show, money } = ctx;
  const { currency, ticker } = panel;
  const usd = currency === "USD";
  const access = useAccess();
  const brokers = accounts.filter((a) => a.type === "rdn" && !a.archived);
  const tracked = summary.stocks.instruments.find((i) => i.ticker === ticker);
  const [d, set] = useState<StockDraft>(() => ({
    id: access.newId(),
    date: day,
    currency,
    ticker: ticker ?? "",
    action: panel.action ?? "buy",
    account: brokers.length === 1 || usd ? (brokers[0]?.id ?? "") : "",
    fee: "",
    tax: "",
    fx: "",
    quantity: "",
    lots: !usd,
    price: "",
    index: "",
    note: "",
    sector: tracked?.sector ?? "",
    target: tracked?.target ? (tracked.target / (usd ? 100 : 1)).toString() : "",
    watched: panel.action === "watch" ? true : (tracked?.watched ?? true),
  }));
  const [review, setReview] = useState<{ event: StockEntry; balance?: number }>();
  const [error, fail] = useState("");
  const update = (patch: Partial<StockDraft>) => {
    set({ ...d, ...patch });
    fail("");
  };
  const { action } = d;
  const saving = useRef(false);
  const holding = action === "holding";
  const dedicated = panel.action === "holding";
  const trade = action === "buy" || action === "sell";
  const settlement = trade || action === "dividend";
  const quote = action === "quote";
  const key = action === "split" ? "stockSplit" : action;
  const back = () =>
    show({
      stock: ticker ? "detail" : (panel.from ?? "overview"),
      ticker,
      currency,
      from: panel.from,
    });
  const field = (
    key: "quantity" | "price" | "target" | "tax" | "fee" | "index" | "fx",
    label: string,
  ) => {
    const idrMoney =
      !usd && (key === "price" || key === "target" || key === "tax" || key === "fee");
    return (
      <Field
        label={label}
        value={d[key]}
        set={(s) => update({ [key]: s })}
        formatIdr={idrMoney}
        decimal={!idrMoney}
        maxLength={idrMoney ? 15 : 20}
      />
    );
  };
  function averagePreview() {
    try {
      return "Rp" + stockNumber(averageHundredths(d.price) / 100, "id");
    } catch {
      return t.invalidAmount;
    }
  }
  function check() {
    if ((holding || settlement) && !d.account) {
      fail(t.selectBroker);
      return;
    }
    try {
      const event = stockEntry(d);
      const next = previewStock(book, event, day);
      setReview({
        event,
        balance: "account" in event ? next.balances.get(event.account) : undefined,
      });
      fail("");
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      fail(
        message === "Position already recorded"
          ? t.holdingExists
          : message === "Insufficient shares" || message === "No holding for dividend"
            ? t.lowShares
            : message === "Insufficient RDN balance"
              ? t.lowRdn
              : t.stockCheck,
      );
    }
  }
  const alert = error ? (
    <Text accessibilityRole="alert" style={[ui.label, { color: color.negative }]}>
      {error}
    </Text>
  ) : null;
  if (review) {
    const { event: e, balance } = review;
    return (
      <Sheet
        title={t.reviewCredit}
        onBack={() => {
          setReview(undefined);
          fail("");
        }}
      >
        <Text style={ui.heading}>
          {t[key]} · {e.exchange} · {e.ticker}
        </Text>
        <Text style={ui.body}>{e.date}</Text>
        {e.action === "holding" && (
          <>
            <Line label={t.stockBroker} value={ctx.name(e.broker)} />
            <Line
              label={t.lots}
              value={stockNumber(e.lots, ctx.language)}
              hint={stockNumber(e.lots * 100, ctx.language) + " " + t.units.toLowerCase()}
            />
            <Line label={t.avgCost} value={averagePreview()} />
            <Line label={t.invested} value={money(e.lots * e.averageHundredths)} />
            <Text style={ui.body}>{t.holdingHint}</Text>
          </>
        )}
        {"account" in e && <Line label={t.broker} value={ctx.name(e.account)} />}
        {"units" in e && (
          <Line label={t.units} value={stockNumber(e.units / shareScale, ctx.language)} />
        )}
        {"price" in e && <Line label={t.sharePrice} value={money(e.price)} />}
        {"gross" in e && <Line label={t.grossDividend} value={money(e.gross)} />}
        {"fx" in e && usd && (
          <Line label={t.fxRate} value={stockNumber(e.fx / 100, ctx.language)} />
        )}
        {e.action === "quote" && !!e.indexPoints && (
          <Line
            label={usd ? "S&P 500" : "IHSG"}
            value={stockNumber(e.indexPoints / 100, ctx.language)}
          />
        )}
        {"account" in e && (
          <>
            <Line label={t.fees} value={money(e.fee)} />
            <Line label={t.tax} value={money(e.tax)} />
            <Line label={t.netCash} value={money(e.action === "buy" ? -e.amount : e.amount)} />
            <Line label={t.afterCash} value={money(balance!)} />
          </>
        )}
        {e.action === "split" && (
          <>
            <Line label={t.splitRatio} value={String(e.factor)} />
            <Text style={ui.body}>{t.splitWarning}</Text>
          </>
        )}
        {e.action === "journal" && <Text style={ui.label}>{e.note}</Text>}
        {e.action === "watch" && (
          <Line
            label={e.watched ? t.watchOn : t.watchOff}
            hint={e.sector}
            value={e.target ? money(e.target) : undefined}
          />
        )}
        {alert}
        <Text style={ui.body}>{t.stockHint}</Text>
        <Action
          primary
          title={t.saveStock}
          run={() => {
            try {
              if (saving.current) return;
              saving.current = true;
              access.stock(e);
            } catch {
              saving.current = false;
              fail(t.stockCheck);
            }
          }}
        />
      </Sheet>
    );
  }
  return (
    <Sheet title={dedicated ? t.addHolding : t.recordStock} onBack={back}>
      {!ticker && !dedicated && (
        <Choice
          options={[
            ["IDR", "IDX · IDR"],
            ["USD", "US · USD"],
            ["gold", t.goldTab],
          ]}
          value={currency}
          select={(c) =>
            c === "gold"
              ? show({ gold: "choose" })
              : show({
                  ...panel,
                  currency: c === "USD" ? "USD" : "IDR",
                  action: holding ? "buy" : action,
                })
          }
        />
      )}
      {ticker && (
        <Text style={ui.heading}>
          {market(currency)} · {ticker}
        </Text>
      )}
      {!dedicated && (
        <Choice
          options={(
            ["holding", "buy", "sell", "dividend", "quote", "split", "watch", "journal"] as const
          )
            .filter((k) => !usd || k !== "holding")
            .map((k) => [k, k === "split" ? t.stockSplit : t[k]])}
          value={action}
          select={(a) =>
            a !== action &&
            update({
              action: a as StockDraft["action"],
              lots: !usd,
              price: "",
              quantity: "",
              fee: "",
              tax: "",
              watched: true,
            })
          }
        />
      )}
      {holding && <Text style={ui.body}>{t.holdingHint}</Text>}
      {(holding || settlement) && !brokers.length ? (
        <View style={{ gap: 12 }}>
          <Text style={ui.body}>{t.brokerHint}</Text>
          <Action
            title={t.brokerAdd}
            primary
            run={() => show({ wallet: "open", broker: true, currency })}
          />
        </View>
      ) : (
        <>
          {!ticker && (
            <Field
              label={t.ticker}
              value={d.ticker}
              set={(v) => {
                const existing = summary.stocks.instruments.find(
                  (i) => i.ticker === v.trim().toUpperCase(),
                );
                update({
                  ticker: v,
                  sector: existing?.sector ?? "",
                  target: existing?.target ? String(existing.target / (usd ? 100 : 1)) : "",
                });
              }}
              maxLength={8}
            />
          )}
          {(holding || settlement) && (
            <Choice
              label={holding ? t.stockBroker : t.broker}
              options={brokers.map((a) => [
                a.id,
                holding ? a.name : a.name + " · " + money(summary.balances.get(a.id)!),
              ])}
              value={d.account}
              select={(account) => update({ account })}
            />
          )}
          {holding && (
            <>
              <Field
                label={t.lots}
                value={d.quantity}
                set={(quantity) => update({ quantity })}
                decimal
                maxLength={12}
              />
              <Text style={ui.body}>{t.lotHint}</Text>
              <Field
                label={t.avgInput}
                value={d.price}
                set={(price) => update({ price })}
                decimal
                maxLength={32}
              />
              {!!d.price && <Text style={ui.amount}>{averagePreview()}</Text>}
            </>
          )}
          {action !== "watch" && (
            <Field temporal="date" label={t.dateHint} value={d.date} set={(date) => update({ date })} />
          )}
          {usd && (settlement || quote || action === "watch") && (
            <Text style={ui.body}>{t.fractionHint}</Text>
          )}
          {trade && !usd && (
            <>
              <Choice
                options={[
                  ["lots", t.lots],
                  ["units", t.units],
                ]}
                value={d.lots ? "lots" : "units"}
                select={(s) => update({ lots: s === "lots", quantity: "" })}
              />
              <Text style={ui.body}>{t.lotHint}</Text>
            </>
          )}
          {trade && field("quantity", d.lots ? t.lots : t.units)}
          {(trade || quote || action === "dividend") &&
            field("price", (trade || quote ? t.sharePrice : t.grossDividend) + " · " + currency)}
          {settlement && (
            <>
              {field("fee", t.fees + " · " + currency)}
              {field("tax", t.tax + " · " + currency)}
            </>
          )}
          {usd && (settlement || quote) && field("fx", t.fxRate)}
          {quote && field("index", (usd ? "S&P 500" : "IHSG") + " · " + t.indexPoints)}
          {action === "split" && (
            <>
              {field("quantity", t.splitRatio)}
              <Text style={ui.body}>{t.splitWarning}</Text>
            </>
          )}
          {action === "watch" && (
            <>
              <Choice
                value={String(d.watched)}
                options={[
                  ["true", t.watchOn],
                  ["false", t.watchOff],
                ]}
                select={(v) => update({ watched: v === "true" })}
              />
              <Field label={t.sector} value={d.sector} set={(sector) => update({ sector })} />
              {field("target", t.target + " · " + currency)}
            </>
          )}
          {action === "journal" && (
            <Field
              label={t.stockNote}
              value={d.note}
              set={(note) => update({ note })}
              maxLength={500}
              multiline
            />
          )}
          {alert}
          <Text style={ui.body}>{t.stockHint}</Text>
          <Action title={t.reviewCredit} primary run={check} />
        </>
      )}
    </Sheet>
  );
}
