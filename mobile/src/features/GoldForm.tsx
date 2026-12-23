import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { buybackValue, goldBrands, type GoldEntry } from "../../../shared/finance";
import { goldEntry, previewGold, type GoldDraft } from "../data/gold";
import { useAccess } from "../ui/access";
import { type GoldPanel } from "../ui/session";
import { displayDate, stockNumber } from "../ui/copy";
import { Sheet } from "../ui/Sheet";
import { ui, color } from "../ui/theme";
import { Choice, Action, Field, Line, type useWallet } from "./WalletParts";

type Context = ReturnType<typeof useWallet>;
export function GoldForm({
  ctx,
  panel,
  action,
}: {
  ctx: Context;
  panel: GoldPanel;
  action: GoldEntry["action"];
}) {
  const { t, day, summary, money, accounts, language, show, book, name } = ctx;
  const access = useAccess();
  const piece = summary.gold.pieces.find((p) => p.buy.id === panel.id);
  const original = piece?.buy;
  const eligible = accounts.filter((a) => !a.archived && a.type !== "asset");
  const [draft, set] = useState<GoldDraft>(() => ({
    id: access.newId(),
    date: day,
    action,
    brand: original?.brand ?? "Antam",
    grams: original ? String(original.weightMg / 1000) : "",
    account: action === "buy" || action === "sell" ? (eligible[0]?.id ?? "") : "",
    reference: original?.id ?? "",
    price: "",
    fee: "",
    basis: "piece",
  }));
  const [review, prepare] = useState<{
    entry: GoldEntry;
    balance?: number;
    gain?: number | null;
    shortage: boolean;
  }>();
  const saving = useRef(false);
  const [error, fail] = useState("");
  const update = (change: Partial<GoldDraft>) => {
    set({ ...draft, ...change });
    fail("");
  };
  const opening = action === "opening";
  const sell = action === "sell",
    buy = action === "buy",
    quote = action === "quote";
  const title = opening
    ? t.goldOwned
    : buy
      ? t.goldBuyNow
      : sell
        ? t.goldSell
        : quote
          ? t.goldQuote
          : t.goldGoal;
  const priceLabel = opening
    ? t.goldCostOptional
    : buy
      ? t.goldPrice
      : sell
        ? t.goldSale
        : draft.basis === "piece"
          ? t.goldPerPiece
          : t.goldPerGram;
  function back() {
    if (review) {
      prepare(undefined);
      fail("");
      return;
    }
    if (opening || buy) {
      show({ gold: "choose", from: panel.from });
      return;
    }
    if (original && !(quote && panel.from === "overview"))
      show({ gold: "detail", id: original.id, from: panel.from });
    else show({ gold: panel.from ?? "overview" });
  }
  function inspect() {
    try {
      const entry = goldEntry(draft);
      const result = previewGold(book, entry, day);
      prepare({
        entry,
        balance: "account" in entry ? result.balances.get(entry.account) : undefined,
        gain:
          entry.action === "sell" && piece
            ? piece.cost === null
              ? null
              : entry.amount - piece.cost
            : undefined,
        shortage:
          entry.action === "buy" && (result.free < 0 || result.shortages.has(entry.account)),
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      fail(
        message === "Insufficient gold funds"
          ? t.goldLow
          : message === "Unknown or sold piece"
            ? t.goldNoSale
            : t.goldCheck,
      );
    }
  }
  const alert = error ? (
    <Text accessibilityRole="alert" style={[ui.label, { color: color.negative }]}>
      {error}
    </Text>
  ) : null;
  const bar = original ? (
    <View style={{ gap: 4 }}>
      <Text style={ui.heading}>
        {original.brand} · {stockNumber(original.weightMg / 1000, language)} g
      </Text>
      <Text style={ui.body}>
        {t.goldId} · {original.id}
      </Text>
      {sell && (
        <Line
          label={t.goldBasis}
          hint={displayDate(original.date, language)}
          value={piece.cost === null ? t.goldUnknown : money(piece.cost)}
        />
      )}
    </View>
  ) : null;
  if (sell && (!original || piece?.sale))
    return (
      <Sheet title={title} onBack={back}>
        <Text style={ui.body}>{t.goldNoSale}</Text>
      </Sheet>
    );
  if (review) {
    const e = review.entry;
    return (
      <Sheet title={t.reviewCredit} onBack={back}>
        <Text style={ui.heading}>{title}</Text>
        {bar}
        {!original && "weightMg" in e && (
          <Line label={e.brand} value={stockNumber(e.weightMg / 1000, language) + " g"} />
        )}
        <Line label={opening ? t.goldRecorded : t.date} value={displayDate(e.date, language)} />
        {e.action === "opening" && (
          <>
            <Line
              label={t.goldBasis}
              value={e.cost === undefined ? t.goldUnknown : money(e.cost)}
            />
            <Text style={ui.label}>{t.goldNoDebit}</Text>
          </>
        )}
        {e.action === "goal" && (
          <Line label={t.goldGoal} value={stockNumber(e.targetMg / 1000, language) + " g"} />
        )}
        {"price" in e && <Line label={priceLabel} value={money(e.price)} />}
        {e.action === "quote" && (
          <>
            <Line label={t.goldEstimate} hint={t.goldPerPiece} value={money(buybackValue(e))} />
            <Text style={ui.body}>{t.goldQuoteHint}</Text>
          </>
        )}
        {"account" in e && (
          <>
            <Line label={t.fees} value={money(e.fee)} />
            <Line label={sell ? t.goldNet : t.goldDebit} value={money(e.amount)} />
            {review.gain !== undefined && (
              <Line
                label={t.goldGain}
                value={review.gain === null ? t.goldUnknown : money(review.gain)}
                warn={review.gain !== null && review.gain < 0}
              />
            )}
            <Line
              label={t.goldBefore}
              hint={name(e.account)}
              value={money(summary.balances.get(e.account)!)}
            />
            <Line label={t.goldCash} hint={name(e.account)} value={money(review.balance!)} />
            {review.shortage && (
              <Text style={[ui.body, { color: color.negative }]}>{t.goldShortage}</Text>
            )}
          </>
        )}
        {alert}
        <Action
          primary
          title={t.goldConfirm}
          run={() => {
            if (saving.current) return;
            saving.current = true;
            try {
              access.gold(e);
            } catch {
              saving.current = false;
              fail(t.goldCheck);
            }
          }}
        />
      </Sheet>
    );
  }
  return (
    <Sheet title={title} onBack={back}>
      {bar}
      {opening && <Text style={ui.body}>{t.goldOwnedHint}</Text>}
      {buy && <Text style={ui.body}>{t.goldPrompt}</Text>}
      {(buy || sell) && !eligible.length ? (
        <Text style={ui.body}>{t.noAccountCredit}</Text>
      ) : (
        <>
          {(buy || opening) && (
            <Choice
              label={t.goldBrand}
              options={goldBrands.map((b) => [b, b])}
              value={draft.brand}
              select={(v) => update({ brand: v as GoldDraft["brand"] })}
            />
          )}
          {(buy || opening || action === "goal") && (
            <Field
              decimal
              label={action === "goal" ? t.goldTarget : t.goldWeight}
              value={draft.grams}
              set={(grams) => update({ grams })}
              maxLength={14}
            />
          )}
          {action !== "goal" && (
            <Field
              temporal="date"
              label={opening ? t.goldRecorded + " · YYYY-MM-DD" : t.dateHint}
              value={draft.date}
              set={(date) => update({ date })}
              maxLength={10}
            />
          )}
          {quote && (
            <>
              <Choice
                label={t.goldUnit}
                options={[
                  ["piece", t.goldPerPiece],
                  ["gram", t.goldPerGram],
                ]}
                value={draft.basis}
                select={(v) => update({ basis: v === "gram" ? "gram" : "piece", price: "" })}
              />
              <Text style={ui.body}>{t.goldQuoteHint}</Text>
            </>
          )}
          {action !== "goal" && (
            <Field
              label={priceLabel + " · IDR"}
              value={draft.price}
              set={(price) => update({ price })}
              formatIdr
              maxLength={15}
            />
          )}
          {(buy || sell) && (
            <>
              <Field
                label={t.fees + " · IDR"}
                value={draft.fee}
                set={(fee) => update({ fee })}
                formatIdr
                maxLength={15}
              />
              <Choice
                label={t.account}
                value={draft.account}
                select={(account) => update({ account })}
                options={eligible.map((a) => [
                  a.id,
                  a.name + " · " + money(summary.balances.get(a.id)!),
                ])}
              />
            </>
          )}
          {alert}
          <Action primary title={t.reviewCredit} run={inspect} />
        </>
      )}
    </Sheet>
  );
}
