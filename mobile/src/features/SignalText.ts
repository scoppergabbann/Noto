import type { Signal } from "../data/monthlySignals";
import { locale } from "../ui/copy";
import type { Context } from "./Insights";

// Return the highlighted phrase separately so the label can wrap naturally at large font sizes.
export function signalText(s: Signal, ctx: Context, merchant?: string): [string, string] {
  const { money, ratio, language, date, category, t } = ctx;
  const id = language === "id";
  const amount = money(s.amount);
  const pct = s.ratio == null ? "" : ratio(Math.abs(s.ratio));
  const count = s.count ?? 0;
  const group = s.category ? category(s.category) : "";
  function change(label: string): [string, string] {
    if (!s.amount)
      return [label, id ? "tetap sama dengan bulan lalu." : "was unchanged from last month."];
    const direction = s.amount > 0 ? (id ? "naik" : "rose") : id ? "turun" : "fell";
    const diff = money(Math.abs(s.amount));
    return [
      label,
      direction +
        " " +
        (pct ? pct + " (" + diff + ")" : diff) +
        (id ? " dibanding bulan lalu." : " from last month."),
    ];
  }
  switch (s.kind) {
    case "overdue":
      return [
        amount,
        id
          ? "sudah lewat jatuh tempo. Cek tagihan yang belum lunas."
          : "is overdue. Check your unpaid bills.",
      ];
    case "dueSoon":
      return [
        amount,
        id ? "jatuh tempo pada " + date(s.date!) + "." : "is due on " + date(s.date!) + ".",
      ];
    case "shortfall":
      return [
        amount,
        id ? "lagi untuk melengkapi cadangan tagihanmu." : "more is needed for your bill reserve.",
      ];
    case "overBudget":
      return [group, id ? "Lewat anggaran " + amount : "went over budget by " + amount + "."];
    case "unbudgeted": {
      const names = s.categories ?? [];
      const extra = names.length > 2 ? " +" + (names.length - 2) + (id ? " lagi" : " more") : "";
      return [
        amount,
        (id ? "Tanpa anggaran (" : "in categories without a budget (") +
          names.slice(0, 2).map(category).join(", ") +
          extra +
          ").",
      ];
    }
    case "expenseChange":
      return change(id ? "Beban bulanan" : "Monthly expenses");
    case "categoryChange":
      return change(group);
    case "incomeChange":
      return change(id ? "Pemasukanmu" : "Your income");
    case "savingRate":
      return [
        ratio(s.ratio!),
        id ? "Rasio tabungan" : "is your savings rate after monthly expenses.",
      ];
    case "cashFlow":
      return s.amount === 0
        ? [
            id ? "Arus kas seimbang." : "Balanced cash flow.",
            id ? "Uang masuk sama dengan uang keluar." : "Money in matched money out.",
          ]
        : [
            money(Math.abs(s.amount)),
            s.amount > 0
              ? id
                ? "Surplus arus kas"
                : "cash flow surplus."
              : id
                ? "Defisit arus kas"
                : "cash flow deficit.",
          ];
    case "debtPayments":
      return [
        amount,
        (id ? "untuk pembayaran utang" : "in debt payments") +
          (pct ? (id ? ", setara " + pct + " pemasukanmu" : ", or " + pct + " of income") : "") +
          ".",
      ];
    case "emergency":
      return [amount, id ? "Dana darurat" : "set aside in your emergency fund."];
    case "weekday": {
      const name = new Intl.DateTimeFormat(locale[language], {
        weekday: "long",
        timeZone: "UTC",
      }).format(new Date(Date.UTC(2027, 0, 3 + s.weekday!)));
      return [
        name,
        id ? "Belanja tertinggi · " + amount : "had the highest total spending at " + amount + ".",
      ];
    }
    case "weekend":
      return [
        id ? "Belanja harian akhir pekan" : "Daily weekend spending",
        s.ratio === 0
          ? id
            ? "sama dengan hari kerja."
            : "matched weekdays."
          : id
            ? pct + " lebih " + (s.ratio! > 0 ? "tinggi" : "rendah") + " dibanding hari kerja."
            : "was " + pct + (s.ratio! > 0 ? " higher" : " lower") + " than on weekdays.",
      ];
    case "merchant":
      return [
        merchant ?? (id ? "Tempat langganan" : "Frequent merchant"),
        "· " + count + (id ? " transaksi, total " : " purchases totaling ") + amount + ".",
      ];
    case "smallPurchases":
      return [
        count + (id ? " transaksi" : " purchases"),
        id
          ? "di bawah Rp25.000, totalnya " + amount + "."
          : "under Rp25.000 added up to " + amount + ".",
      ];
    case "projection":
      return [
        amount,
        id
          ? "perkiraan beban akhir bulan jika ritmenya tetap sama."
          : "projected monthly expenses at the current pace.",
      ];
    case "fridayGiving":
      return [
        count + (id ? " dari " : " of ") + s.total + (id ? " Jumat" : " Fridays"),
        id
          ? "ada catatan infak, total " + amount + "."
          : "had recorded donations totaling " + amount + ".",
      ];
    case "netWorth":
      return change(t.netWorth);
    case "stocks":
      return change(id ? "Nilai saham" : "Stock value");
    case "gold":
      return change(id ? "Nilai emas" : "Gold value");
    case "stockResult":
    case "goldResult":
      return [
        amount,
        (id ? "hasil terealisasi dari penjualan " : "realized result from selling ") +
          (s.kind === "stockResult" ? t.stock : t.gold) +
          ".",
      ];
    case "dividends":
      return [amount, id ? "dividen saham yang kamu terima." : "in stock dividends received."];
  }
}
