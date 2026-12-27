import { useRestoredState } from "../ui/resume";
import { aged } from "../data/market";
import { useRef } from "react";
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
  PortfolioTabs,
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
function History({
  totals,
  ticker,
  dividends = false,
}: {
  totals: Totals;
  ticker: string;
  dividends?: boolean;
}) {
  const rows = totals.activity.book.events
    .filter(
      (e) =>
        e.kind === "stock" &&
        e.exchange === "IDX" &&
        (!ticker || ticker === e.ticker) &&
        (dividends
          ? e.action === "dividend"
          : ["holding", "buy", "sell", "dividend"].includes(e.action)),
    )
    .reverse();
  return (
    <Card>
      <Text style={ui.heading}>Riwayat {dividends ? "dividen" : ticker || "saham"}</Text>
      {!rows.length && (
        <Text style={ui.body}>{dividends ? "Belum ada dividen." : "Belum ada transaksi."}</Text>
      )}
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
              (e.lots ? " " + e.lots.toLocaleString("id-ID") + " lot" : "")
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
  const [ticker, open] = useRestoredState("Idx.ticker", "");
  const [form, setForm] = useRestoredState<FormState | undefined>("Idx.form", undefined);
  const offsets = useRef(new Map<string, number>());
  const [tab, setTab] = useRestoredState("Idx.tab", 0);
  const [broker, setBroker] = useRestoredState("Idx.broker", "");
  const { show } = useDemo();
  const access = useAccess();
  const stocks = totals.wallet.stocks;
  const online = access.onlinePrices();
  const state = online ? access.marketState().IDX : null;
  const brokers = [...new Set(stocks.positions.filter((p) => p.units).map((p) => p.account))];
  const filter = !ticker && tab === 0 && brokers.includes(broker) ? broker : "";
  const positions = filter
    ? stocks.positions.filter((p) => p.account === filter)
    : stocks.positions;
  const sum = (key: "value" | "cost" | "unrealized" | "realized" | "dividends") =>
    positions.reduce((result, p) => result + p[key], 0);
  const portfolio = filter
    ? {
        ...stocks,
        positions,
        value: sum("value"),
        cost: sum("cost"),
        unrealized: sum("unrealized"),
        realized: sum("realized"),
        dividends: sum("dividends"),
      }
    : stocks;
  const groups = portfolio.instruments
    .map((i) => group(portfolio, i.ticker))
    .filter((g) => g.units);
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
  return (
    <Sheet
      inline
      key={ticker}
      scrollMemory={{ key: ticker || "tab-" + tab, offsets }}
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
            title={
              filter
                ? brokerName(totals, filter)
                : partial
                  ? "Estimasi portofolio"
                  : "Nilai portofolio"
            }
            value={rp(portfolio.value)}
            profit={partial ? 0 : portfolio.unrealized}
            subtitle={
              partial
                ? "Posisi tanpa harga memakai modal"
                : portfolio.cost
                  ? percent(portfolio.unrealized, portfolio.cost) + " dari modal aktif"
                  : "Belum ada kepemilikan"
            }
            rows={[
              ["Modal aktif", rp(portfolio.cost)],
              [
                "Laba/rugi berjalan",
                partial ? "—" : sign(portfolio.unrealized),
                partial ? 0 : portfolio.unrealized,
              ],
              ["Laba/rugi terealisasi", sign(portfolio.realized), portfolio.realized],
              ["Total dividen", rp(portfolio.dividends)],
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
          <Card>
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
          <PortfolioTabs
            labels={["Portofolio", "Riwayat", "Dividen"]}
            selected={tab}
            select={setTab}
          />
          {tab !== 0 ? (
            <History totals={totals} ticker="" dividends={tab === 2} />
          ) : (
            <>
              {brokers.length > 1 && (
                <View style={s.wrap}>
                  {["", ...brokers].map((id) => (
                    <Button
                      key={id}
                      accessibilityState={{ selected: id === filter }}
                      style={[
                        s.action,
                        { backgroundColor: id === filter ? color.sand : color.paper },
                      ]}
                      onPress={() => setBroker(id)}
                    >
                      <Text style={ui.label}>{id ? brokerName(totals, id) : "Semua"}</Text>
                    </Button>
                  ))}
                </View>
              )}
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
            </>
          )}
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
