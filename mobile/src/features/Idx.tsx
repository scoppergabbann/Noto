import { aged } from "../data/market";
import { useState } from "react";
import { Switch, Text, View } from "react-native";
import { useAccess } from "../ui/access";
import { Sheet } from "../ui/Sheet";
import { Button, Card } from "../ui/components";
import { color, ui } from "../ui/theme";
import { useDemo } from "../ui/session";
import { displayDate } from "../ui/copy";
import { Line, PortfolioAdd, type Totals } from "./WalletParts";
import { IdxForm, type FormState } from "./IdxForm";
import {
  avg,
  Brand,
  brokerName,
  companies,
  group,
  Hero,
  lots,
  percent,
  rp,
  s,
  sign,
  tone,
} from "./IdxParts";

function timestamp(at: number) {
  return (
    new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(at) + " WIB"
  );
}
function History({ totals, ticker }: { totals: Totals; ticker: string }) {
  const rows = totals.activity.book.events
    .filter((e) => e.kind === "stock" && e.exchange === "IDX" && (!ticker || ticker === e.ticker))
    .reverse();
  return (
    <Card compact>
      <Text style={ui.heading}>Riwayat {ticker || "saham"}</Text>
      {rows.map((e) => {
        if (
          e.kind !== "stock" ||
          !(
            e.action === "holding" ||
            e.action === "buy" ||
            e.action === "sell" ||
            e.action === "dividend"
          )
        )
          return null;
        const broker = e.broker ?? ("account" in e ? e.account : "");
        const label =
          e.action === "holding"
            ? (e.mode === "remove" ? "Hapus" : e.mode === "edit" ? "Koreksi" : "Awal") +
              (e.lots ? " " + e.lots + " lot" : "")
            : e.action === "dividend"
              ? "Dividen"
              : (e.action === "sell" ? "Jual " : "Beli ") + lots(e.units);
        return (
          <Line
            key={e.id}
            label={(ticker ? "" : e.ticker + " · ") + label}
            hint={[
              displayDate(e.date, "id"),
              brokerName(totals, broker),
              e.broker && "account" in e ? brokerName(totals, e.account) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            value={
              e.action === "holding"
                ? e.lots
                  ? rp(e.lots * e.averageHundredths)
                  : "—"
                : rp(e.amount)
            }
          />
        );
      })}
    </Card>
  );
}
export function Idx({ totals }: { totals: Totals }) {
  const [ticker, open] = useState("");
  const [form, setForm] = useState<FormState>();
  const [history, showHistory] = useState(false);
  const { show } = useDemo();
  const access = useAccess();
  const stocks = totals.wallet.stocks;
  const online = access.onlinePrices();
  const state = online ? access.marketState().IDX : null;
  const groups = stocks.instruments.map((i) => group(stocks, i.ticker)).filter((g) => g.units);
  const item = groups.find((g) => g.ticker === ticker);
  const partial = groups.some((g) => !g.price);
  const sourceAt = item
    ? item.mark?.sourceAt
    : Math.max(...groups.map((g) => g.mark?.sourceAt ?? 0), 0);
  const latest = sourceAt ? timestamp(sourceAt) : null;
  const isOld = (g: ReturnType<typeof group>) =>
    g.mark &&
    (aged(g.mark.date, totals.day) ||
      (g.mark.source === "yahoo" &&
        (!online || state?.prices.some((p) => p.symbol === g.ticker && p.stale))));
  const stale = state && state.status !== "ok";
  const latestDay = groups
    .map((g) => g.mark?.date ?? "")
    .sort()
    .at(-1);
  const info = latestDay
    ? "Harga tersimpan · " + displayDate(latestDay, "id")
    : online
      ? "Harga belum tersedia"
      : "Harga online nonaktif";
  if (form)
    return (
      <IdxForm
        form={form}
        totals={totals}
        back={() => setForm(undefined)}
        done={(next) => {
          setForm(undefined);
          open(next);
        }}
      />
    );
  if (history)
    return (
      <Sheet inline full title="Semua transaksi" onBack={() => showHistory(false)}>
        <History totals={totals} ticker="" />
      </Sheet>
    );
  return (
    <Sheet
      inline
      key={ticker}
      full
      title={ticker || "Saham"}
      headerAction={
        !item && (
          <PortfolioAdd label="Tambah saham" onPress={() => setForm({ mode: "add", ticker: "" })} />
        )
      }
      onBack={() => (item ? open("") : show(null))}
    >
      {item ? (
        <Hero
          title={companies[ticker] ?? "IDX"}
          value={item.price ? rp(item.price) : "—"}
          profit={item.price ? item.profit : 0}
          subtitle={
            item.price
              ? sign(item.profit) + " (" + percent(item.profit, item.cost) + ")"
              : "Harga belum tersedia"
          }
          rows={[
            ["Jumlah saham", lots(item.units)],
            ["AVG gabungan", avg(item)],
            ["Total modal", rp(item.cost)],
            ["Nilai pasar", item.price ? rp(item.value) : "—"],
          ]}
        />
      ) : (
        <>
          <Hero
            title={partial ? "Estimasi portofolio" : "Nilai portofolio"}
            value={rp(stocks.value)}
            profit={partial ? 0 : stocks.unrealized}
            subtitle={
              partial
                ? "Posisi tanpa harga memakai modal"
                : stocks.cost
                  ? percent(stocks.unrealized, stocks.cost) + " dari modal aktif"
                  : "Belum ada kepemilikan"
            }
            rows={[
              ["Modal aktif", rp(stocks.cost)],
              [
                "Floating P/L",
                partial ? "—" : sign(stocks.unrealized),
                partial ? 0 : stocks.unrealized,
              ],
              ["Realized P/L", sign(stocks.realized), stocks.realized],
              ["Total dividen", rp(stocks.dividends)],
            ]}
          />
        </>
      )}
      <Text style={s.small}>
        {item?.mark && item.mark.source !== "yahoo"
          ? { trade: "Harga transaksi", demo: "Simulasi", quote: "Harga manual" }[
              item.mark.source
            ] +
            " · " +
            displayDate(item.mark.date, "id")
          : latest
            ? "Harga terakhir · " + latest
            : item && !item.mark
              ? "Harga belum tersedia"
              : info}
        {item && isOld(item) ? " · Harga tersimpan" : ""}
        {online ? " · Setiap 5 menit · Dapat terlambat" : ""}
        {stale
          ? " · " +
            (state.status === "quota"
              ? "Kuota habis"
              : state.status === "partial"
                ? "Sebagian harga belum diperbarui"
                : state.status === "empty"
                  ? "Memeriksa harga"
                  : "Koneksi atau data tidak tersedia")
          : ""}
      </Text>
      {item ? (
        <>
          <View style={s.wrap}>
            {(["buy", "sell", "dividend"] as const).map((mode, i) => (
              <Button
                key={mode}
                style={[s.action, i === 0 && { backgroundColor: color.coffee }]}
                onPress={() => setForm({ mode, ticker })}
              >
                <Text style={[ui.label, i === 0 && { color: color.cream }]}>
                  {["Beli", "Jual", "Dividen"][i]}
                </Text>
              </Button>
            ))}
          </View>
          <Text style={ui.heading}>Per sekuritas</Text>
          <Card compact>
            {item.positions.map((p) => (
              <View key={p.account}>
                <View style={s.between}>
                  <Text style={ui.heading}>{brokerName(totals, p.account)}</Text>
                  <Button onPress={() => setForm({ mode: "edit", ticker, broker: p.account })}>
                    <Text style={ui.link}>Edit</Text>
                  </Button>
                </View>
                <View style={s.between}>
                  <Text style={s.small}>
                    {lots(p.units)} · AVG {avg(p)}
                  </Text>
                  <Text style={[ui.amount, tone(p.unrealized)]}>
                    {p.priced ? sign(p.unrealized) : "—"}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
          <History totals={totals} ticker={ticker} />
        </>
      ) : (
        <>
          <View style={s.between}>
            <Text style={ui.heading}>Kepemilikan saya</Text>
            <Text style={s.small}>{groups.length} emiten</Text>
          </View>
          {!groups.length && (
            <Text style={ui.body}>
              Ketuk + untuk mencatat saham yang sudah dimiliki tanpa mengurangi saldo.
            </Text>
          )}
          {groups.map((g) => (
            <Button key={g.ticker} style={s.tile} onPress={() => open(g.ticker)}>
              <View style={s.between}>
                <Brand ticker={g.ticker} />
                <Text
                  style={[
                    ui.label,
                    tone(g.profit),
                    {
                      padding: 6,
                      borderRadius: 9,
                      backgroundColor: g.profit >= 0 ? "#EAF4ED" : "#FCECE6",
                    },
                  ]}
                >
                  {g.price ? percent(g.profit, g.cost) : "—"}
                </Text>
                <Text style={ui.body}>›</Text>
              </View>
              <View style={s.between}>
                <View>
                  <Text style={s.small}>
                    {lots(g.units)} · AVG {avg(g)}
                  </Text>
                  <Text style={ui.amount}>{g.price ? rp(g.value) : "Modal " + rp(g.cost)}</Text>
                </View>
                <View>
                  <Text style={s.small}>
                    {g.price
                      ? (isOld(g) ? "Tersimpan " : "Harga ") + rp(g.price)
                      : "Harga belum tersedia"}
                  </Text>
                  <Text style={[ui.amount, tone(g.profit), { textAlign: "right" }]}>
                    {g.price ? sign(g.profit) : "—"}
                  </Text>
                </View>
              </View>
              <Text style={[s.foot, s.small]}>
                {g.positions
                  .map((p) => brokerName(totals, p.account) + " " + lots(p.units))
                  .join("  ·  ")}
              </Text>
            </Button>
          ))}
          <Button onPress={() => showHistory(true)}>
            <Text style={ui.link}>Semua riwayat transaksi ›</Text>
          </Button>
          {online !== null && (
            <View style={ui.row}>
              <Text style={[s.small, ui.grow]}>
                Harga online IDX dan emas · Yahoo Finance untuk 40 kode IDX. Daftar yang dikirim
                sama untuk semua profil.
              </Text>
              <Switch
                accessibilityLabel="Harga online IDX"
                value={online}
                onValueChange={access.setOnlinePrices}
              />
            </View>
          )}
        </>
      )}
    </Sheet>
  );
}
