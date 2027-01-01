import { calendarDay, type Book, type Currency } from "../../../shared/finance";

export type Receipt = {
  merchant: string;
  time?: string;
  virtualAccount?: boolean;
  qris?: boolean;
  date: string;
  amount?: number;
  currency: Currency;
  category: "coffee" | "food" | "transport" | "other" | import("../../../shared/finance").CustomKey;
};
export type Result = Receipt | "failed" | "denied" | "cancelled";
export type Tools = {
  takeQuick(): unknown;
  listen(wake: () => void): () => void;
  scan(source: "gallery" | "camera"): Promise<{ status: string; text?: string }>;
};

export function quickAction(value: unknown) {
  return value === "income" || value === "expense" ? value : null;
}

export function asAmount(text: string, currency: Currency) {
  const raw = text.trim();
  if (currency === "IDR" ? !/^\d+$/.test(raw) : !/^\d+(?:[.,]\d{1,2})?$/.test(raw))
    return undefined;
  const [integer, decimal = ""] = raw.split(/[.,]/);
  const n = Number(currency === "IDR" ? integer : integer + decimal.padEnd(2, "0"));
  return Number.isSafeInteger(n) && n > 0 && n <= 999999999999999 ? n : undefined;
}

function readTotal(value: string, currency: Currency) {
  const raw = value.replace(/^(?:rp\.?|idr|usd|\$)\s*/i, "").trim();
  if (currency === "USD") {
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(raw)) return;
    return asAmount(raw.replaceAll(",", ""), currency);
  }
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,00)?$/.test(raw)) return;
  return asAmount(raw.replace(/,00$/, "").replaceAll(".", ""), currency);
}

const months = [
  "jan january januari",
  "feb february februari",
  "mar march maret",
  "apr april",
  "may mei",
  "jun june juni",
  "jul july juli",
  "aug august agu agt agustus",
  "sep sept september",
  "oct october okt oktober",
  "nov november",
  "dec december des desember",
];

function paymentAmount(raw: string) {
  const value = raw.replace(/\s*([.,])\s*/g, "$1").trim();
  if (!/^(?:IDR|Rp\.?)\s*\d/i.test(value)) return;
  const number = value.replace(/^(?:IDR|Rp\.?)\s*/i, "");
  if (/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.00)?$/.test(number))
    return asAmount(number.replace(/\.00$/, "").replaceAll(",", ""), "IDR");
  if (/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,00)?$/.test(number)) return readTotal(value, "IDR");
}

// Only extract the product and payment. Never use the customer's name or bank identifiers.
function bankPayment(lines: string[], qris = false): Result {
  const text = lines.join(" ");
  if (
    !/\b(?:pembayaran qris berhasil|qris (?:payment )?successful|transfer successful|transfer berhasil|transaksi berhasil|pembayaran berhasil)\b/i.test(
      text,
    ) ||
    /\b(?:failed|unsuccessful|gagal|pending|tertunda|cancelled|dibatalkan|reversed|diproses|menunggu|processing|refunded|reversal|tidak berhasil)\b/i.test(
      text,
    )
  )
    return "failed";
  const products = new Set<string>();
  const dates = new Set<string>();
  const times = new Set<string>();
  const amounts = new Set<number>();
  let unclear = /(?:\bUSD\b|\$)/i.test(text);
  let inHeader = true;
  for (const [i, line] of lines.entries()) {
    const next = lines[i + 1] ?? "";
    if (
      /\b(?:virtual account|nomor va|nama produk|product name|bill total|total tagihan|source of fund|sumber dana)\b/i.test(
        line,
      )
    )
      inHeader = false;
    const product = qris
      ? line.match(/^(?:nama merchant|merchant(?: name)?|nama toko)\s*[:=-]?\s*(.*)$/i)
      : line.match(/^(?:product name|nama produk)\s*[:=-]?\s*(.*)$/i);
    if (product) {
      const value = product[1] || next;
      if (
        /^[a-z][a-z0-9 .&'()-]{1,59}$/i.test(value) &&
        !/\d{5}|^(?:source of fund|sumber dana|bill total|total|name|nama|details|reference|ref|no|rekening|nmid|rrn|terminal|merchant|tanggal|status|bca|nomor|no\.|IDR|Rp)\b/i.test(
          value,
        )
      )
        products.add(value);
    }
    if (qris) {
      const numeric = line.match(/\b(\d{4})[-/](\d{2})[-/](\d{2})\b/);
      if (numeric) {
        try {
          dates.add(calendarDay(numeric.slice(1).join("-")));
        } catch {
          dates.add("");
        }
      }
    }
    if (inHeader || qris) {
      const date = line.match(/\b(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})\b/i);
      if (date) {
        const month =
          months.findIndex((names) => names.split(" ").includes(date[2].toLowerCase())) + 1;
        try {
          dates.add(
            calendarDay(
              [date[3], String(month).padStart(2, "0"), date[1].padStart(2, "0")].join("-"),
            ),
          );
        } catch {
          dates.add("");
        }
      }
      const time = line.match(/\b((?:[01]\d|2[0-3]):[0-5]\d)(?::[0-5]\d)?\b/);
      if (
        time &&
        (date ||
          time[0] === line ||
          (qris && /^(?:waktu|time|\d{4}[-/]\d{2}[-/]\d{2})\b/i.test(line)))
      )
        times.add(time[1]);
    }
    // Bill Total can exclude fees. Require the explicit paid total and header to agree.
    const payment = line.match(
      /^total\s*(?:payment|pembayaran|bayar|transaksi)\b\s*[:=]?\s*(.*)$/i,
    );
    if (payment || (inHeader && /^(?:IDR|Rp)(?![a-z])/i.test(line))) {
      let raw = payment ? payment[1] || next : line;
      if (/^(?:IDR|Rp\.?)$/i.test(raw))
        raw += " " + (payment && !payment[1] ? (lines[i + 2] ?? "") : next);
      const amount = paymentAmount(raw);
      if (amount) amounts.add(amount);
      else unclear = true;
    }
  }
  if (!amounts.size && !dates.size && !products.size) return "failed";
  return {
    ...(qris ? { qris: true } : { virtualAccount: true }),
    currency: "IDR",
    category: "other",
    merchant: products.size === 1 ? [...products][0] : "",
    date: dates.size === 1 ? [...dates][0] : "",
    time: times.size === 1 ? [...times][0] : undefined,
    amount: !unclear && amounts.size === 1 ? [...amounts][0] : undefined,
  };
}

export function readReceipt(text: string, preferred: Currency): Result {
  const lines = text
    .slice(0, 4096)
    .split(/\r?\n/)
    .map((s) => s.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .slice(0, 100);
  const joined = lines.join(" ");
  if (/\bBCA\b/i.test(joined) && /\b(?:virtual account|nomor va)\b/i.test(joined))
    return bankPayment(lines);
  if (
    /\bQRIS\b/i.test(joined) &&
    /\b(?:berhasil|successful|gagal|failed|pending|diproses|transaksi|pembayaran|payment|status|tertunda|dibatalkan)\b/i.test(
      joined,
    )
  )
    return bankPayment(lines, true);
  const usd = /(?:\bUSD\b|\$)/i.test(text);
  const idr = /\b(?:IDR|RP)(?![a-z])/i.test(text);
  const currency = usd ? "USD" : idr ? "IDR" : preferred;
  const amounts = new Set<number>();
  const dates = new Set<string>();
  let uncertain = usd && idr;
  for (const [i, line] of lines.entries()) {
    const date = line.match(/\b(\d{4}|\d{2})[-/.](\d{2})[-/.](\d{4}|\d{2})\b/);
    if (date) {
      const [, a, b, c] = date;
      const iso = a.length === 4 ? [a, b, c] : [c, b, a];
      try {
        if (a.length === 2 && b !== a && Number(a) <= 12 && Number(b) <= 12) dates.add("");
        else dates.add(calendarDay(iso.join("-")));
      } catch {
        dates.add("");
      }
    }
    const total = line.match(
      /^(?:grand\s*total|total(?:\s+(?:pembayaran|payment|bayar|belanja|akhir|due|amount))?|jumlah(?:\s+bayar)?|amount due|net total)\b\s*[:=]?\s*(.*)$/i,
    );
    if (total) {
      const n = readTotal(total[1] || lines[i + 1] || "", currency);
      if (n) amounts.add(n);
      else uncertain = true;
    }
  }
  if (!amounts.size && !dates.size) return "failed";
  const merchant =
    lines
      .slice(0, 4)
      .find(
        (s) =>
          /^[a-z][a-z .&'’-]{1,59}$/i.test(s) &&
          !/^(?:receipt|struk|terima kasih|nota|tanggal|date|invoice|cash|jl\.?|total|grand total|subtotal|kasir|telp)\b/i.test(
            s,
          ),
      ) ?? "";
  const category = /\b(?:kopi|coffee|cafe|latte|espresso)\b/i.test(text)
    ? "coffee"
    : /\b(?:resto|restaurant|warung|nasi|bakery|food)\b/i.test(text)
      ? "food"
      : /\b(?:taxi|taksi|bus|transport|parkir|bensin|fuel)\b/i.test(text)
        ? "transport"
        : "other";
  return {
    merchant,
    category,
    currency,
    date: dates.size === 1 ? [...dates][0] : "",
    amount: !uncertain && amounts.size === 1 ? [...amounts][0] : undefined,
  };
}

export function duplicateReceipt(book: Book, draft: Receipt) {
  const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
  return book.events.some(
    (e) =>
      (e.kind === "expense" || e.kind === "purchase") &&
      e.amount === draft.amount &&
      e.currency === draft.currency &&
      e.date === draft.date &&
      normalize(e.merchant ?? "") === normalize(draft.merchant),
  );
}

// Only parsed fields cross the system picker lock. Leaving the profile revokes late callbacks.
export class ReceiptInbox {
  private token?: symbol;
  private result?: Result;
  private expires = 0;
  private timer?: ReturnType<typeof setTimeout>;
  clear() {
    clearTimeout(this.timer);
    this.token = undefined;
    this.result = undefined;
  }
  get ready() {
    if (this.token && Date.now() >= this.expires) this.clear();
    return this.result !== undefined;
  }
  take() {
    const value = this.ready ? this.result : undefined;
    this.clear();
    return value;
  }
  async start(tools: Tools, source: "camera" | "gallery", currency: Currency) {
    this.clear();
    const token = (this.token = Symbol());
    this.expires = Date.now() + 120000;
    this.timer = setTimeout(() => this.clear(), 120000);
    try {
      const { status, text } = await tools.scan(source);
      if (this.token !== token) return false;
      this.result =
        status === "ok" && text
          ? readReceipt(text, currency)
          : status === "denied" || status === "cancelled"
            ? status
            : "failed";
    } catch {
      if (this.token !== token) return false;
      this.result = "denied";
    }
    return this.ready;
  }
}
