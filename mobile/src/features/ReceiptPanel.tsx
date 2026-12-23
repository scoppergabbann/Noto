import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { calendarDay, type Currency } from "../../../shared/finance";
import { categories } from "../data/activity";
import {
  readReceipt,
  asAmount,
  duplicateReceipt,
  type Result,
  type Receipt,
} from "../data/receipts";
import { useDemo } from "../ui/session";
import { useAccess } from "../ui/access";
import { Sheet } from "../ui/Sheet";
import { Icon } from "../ui/Art";
import { Button } from "../ui/components";
import { color, ui } from "../ui/theme";
import { formatMoney } from "../ui/copy";
import { Action, Choice, Field, Line, styles, type Totals } from "./WalletParts";

export function ReceiptPanel({ totals, initial }: { totals: Totals; initial: Result | null }) {
  const { t, show } = useDemo();
  const { scan, capture } = useAccess();
  const [result, setResult] = useState(initial);
  const back = () => show("expense");
  if (capture.enabled || capture.pending)
    return (
      <Sheet title={t.scanReceipt} onBack={back}>
        <Text style={ui.body}>{t.noAccess}</Text>
        <Action title={t.receiptManual} run={back} />
      </Sheet>
    );
  if (result && typeof result === "object") {
    return (
      <Sheet full title={t.receiptReview} onBack={() => setResult(null)}>
        <Review receipt={result} totals={totals} retry={() => setResult(null)} />
      </Sheet>
    );
  }
  return (
    <Sheet title={t.scanReceipt} onBack={back}>
      {result && (
        <Text accessibilityRole="alert" style={[ui.body, { color: color.negative }]}>
          {result === "failed"
            ? t.receiptFailed
            : result === "denied"
              ? t.receiptDenied
              : t.receiptCancelled}
        </Text>
      )}
      <View style={{ backgroundColor: color.coffee, borderRadius: 18, padding: 18, gap: 12 }}>
        <Icon name="scan" size={34} tint={color.cream} />
        <Text style={[ui.body, { color: color.cream }]}>
          {scan ? t.receiptHelp : t.receiptNative}
        </Text>
      </View>
      {scan && (
        <>
          <Line label={t.receiptPhoto} icon="camera" onPress={() => scan("camera")} />
          <Line label={t.receiptFile} icon="gallery" onPress={() => scan("gallery")} />
        </>
      )}
      <Action
        title={t.receiptSample}
        primary={!scan}
        run={() =>
          setResult(readReceipt("Kopi Senja\n" + totals.day + "\nLatte\nTotal Rp28.000", "IDR"))
        }
      />
      <Action
        title={t.receiptVaSample}
        run={() => {
          const date = new Intl.DateTimeFormat("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
          }).format(new Date(totals.day));
          setResult(
            readReceipt(
              [
                "BCA",
                "Transfer Successful",
                date + " 09:12:20",
                "IDR 166,500.00",
                "BCA Virtual Account",
                "Product Name BIZNET HOME",
                "Total Payment IDR 166,500.00",
              ].join("\n"),
              "IDR",
            ),
          );
        }}
      />
      <Action title={t.receiptManual} run={back} />
    </Sheet>
  );
}

function Review({
  receipt,
  totals,
  retry,
}: {
  receipt: Receipt;
  totals: Totals;
  retry: () => void;
}) {
  const { t, language } = useDemo();
  const access = useAccess();
  const [request] = useState(() => access.newId());
  const sending = useRef(false);
  const [merchant, setMerchant] = useState(receipt.merchant);
  const [date, setDate] = useState(receipt.date);
  const [time, setTime] = useState(receipt.time ?? "");
  const [currency, setCurrency] = useState(receipt.currency);
  const [text, setText] = useState(() =>
    !receipt.amount
      ? ""
      : currency === "IDR"
        ? String(receipt.amount)
        : Math.trunc(receipt.amount / 100) + "." + String(receipt.amount % 100).padStart(2, "0"),
  );
  const amount = asAmount(text, currency);
  const accounts = totals.activity.book.accounts.filter(
    (a) => a.currency === currency && !a.archived && a.type !== "asset",
  );
  const [selected, choose] = useState("");
  const account =
    accounts.find((a) => a.id === selected)?.id ??
    (receipt.virtualAccount ? undefined : accounts[0]?.id);
  const choices = categories.expense.filter((c) => !totals.settings.labels[c]?.archived);
  const [category, select] = useState(
    choices.includes(receipt.category) ? receipt.category : "other",
  );
  const [error, fail] = useState("");
  const duplicate =
    !!amount &&
    duplicateReceipt(totals.activity.book, { amount, merchant, date, currency, category });
  const complete = !!amount && !!merchant.trim() && !!date && !!account && !duplicate;
  function save() {
    if (sending.current || !complete || !amount || !account) return;
    try {
      if (calendarDay(date) > totals.day || (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))
        throw new Error();
    } catch {
      fail(t.badDate.replace("{day}", totals.day));
      return;
    }
    sending.current = true;
    try {
      access.save({
        id: request,
        scanned: true,
        time: time || undefined,
        kind: "expense",
        currency,
        account,
        category,
        amount,
        date,
        merchant: merchant.trim(),
      });
    } catch {
      sending.current = false;
      fail(t.writeError);
    }
  }
  return (
    <>
      <Text style={ui.body}>
        {!receipt.date || !receipt.amount || !receipt.merchant
          ? t.receiptIncomplete
          : t.receiptDraft}
      </Text>
      {receipt.virtualAccount && <Text style={ui.label}>{t.receiptVa}</Text>}
      <Field label={t.merchant} value={merchant} set={setMerchant} />
      <Field
        temporal="date"
        label={t.receiptDate}
        value={date}
        set={(v) => {
          setDate(v);
          fail("");
        }}
        maxLength={10}
      />
      {receipt.virtualAccount && (
        <Field
          temporal="time"
          label={t.time + " (HH:mm)"}
          value={time}
          set={(v) => {
            setTime(v);
            fail("");
          }}
          maxLength={5}
        />
      )}
      <Choice
        options={[
          ["IDR", "IDR"],
          ["USD", "USD"],
        ]}
        value={currency}
        select={(v) => {
          if (v !== currency) {
            setCurrency(v as Currency);
            setText("");
            choose("");
          }
        }}
      />
      <Field
        label={t.amount + " · " + currency}
        value={text}
        set={setText}
        formatIdr={currency === "IDR"}
        decimal={currency !== "IDR"}
        maxLength={currency === "IDR" ? 15 : 16}
      />
      {amount ? (
        <Text style={ui.amount}>{formatMoney(amount, currency, language)}</Text>
      ) : (
        !!text && <Text style={ui.body}>{t.invalidAmount}</Text>
      )}
      <Choice
        label={t.category}
        options={choices.map((k) => [k, t[k]])}
        value={category}
        select={(v) => select(v as Receipt["category"])}
      />
      <Choice
        label={t.account}
        options={accounts.map((a) => [a.id, a.name])}
        value={account ?? ""}
        select={choose}
      />
      {(duplicate || error || !accounts.length) && (
        <Text accessibilityRole="alert" style={[ui.body, { color: color.negative }]}>
          {duplicate ? t.receiptDuplicate : error || t.badAccount}
        </Text>
      )}
      <Button style={styles.primary} disabled={!complete} onPress={save}>
        <Text style={[ui.label, complete && styles.light]}>{t.receiptConfirm}</Text>
      </Button>
      <Action title={t.receiptRetry} run={retry} />
    </>
  );
}
