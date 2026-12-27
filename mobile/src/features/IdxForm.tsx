import { useRestoredState } from "../ui/resume";
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { idxEntry, lot, type Mode } from "../data/idx";
import { averageHundredths, previewStock } from "../data/stocks";
import { symbols } from "../data/online";
import { useAccess } from "../ui/access";
import { Sheet } from "../ui/Sheet";
import { Button, Card } from "../ui/components";
import { color, ui } from "../ui/theme";
import { Choice, Field, Line, type Totals } from "./WalletParts";
import { avg, Brand, brokerName, companies, group, lots, rp, s, sign } from "./IdxParts";

export type FormState = { mode: Exclude<Mode, "remove">; ticker: string; broker?: string };
const titles = {
  add: "Tambah saham",
  edit: "Edit kepemilikan",
  buy: "Beli saham",
  sell: "Jual saham",
  dividend: "Catat dividen",
};
const saveLabels = {
  add: "Simpan saham",
  edit: "Simpan perubahan",
  buy: "Catat pembelian",
  sell: "Catat penjualan",
  dividend: "Simpan dividen",
};
export function IdxForm({
  form,
  totals,
  back,
  done,
}: {
  form: FormState;
  totals: Totals;
  back: () => void;
  done: (ticker: string) => void;
}) {
  const access = useAccess();
  const [id] = useState(() => access.newId());
  const busy = useRef(false);
  const [firstBuy, setFirstBuy] = useRestoredState("IdxForm.firstBuy", false);
  const mode = firstBuy ? "buy" : form.mode,
    edit = mode === "edit",
    opening = edit || mode === "add",
    div = mode === "dividend",
    sell = mode === "sell";
  const [ticker, setTicker] = useRestoredState("IdxForm.ticker", form.ticker);
  const { book } = totals.activity;
  const stocks = totals.wallet.stocks;
  const item = group(stocks, ticker);
  const accounts = book.accounts.filter(
    (a) => a.currency === "IDR" && !a.archived && a.type !== "asset",
  );
  const brokers = new Map<string, string>();
  for (const key of [
    ...item.positions.map((p) => p.account),
    ...stocks.positions.map((p) => p.account),
    ...accounts.filter((a) => a.type === "rdn").map((a) => a.id),
    "idx:Stockbit",
    "idx:Ajaib",
    "idx:IPOT",
    "idx:Mandiri Sekuritas",
  ]) {
    const name = brokerName(totals, key);
    if (![...brokers.values()].some((n) => n.toLowerCase() === name.toLowerCase()))
      brokers.set(key, name);
  }
  const [selected, select] = useRestoredState(
    "IdxForm.selected",
    form.broker ?? (mode === "add" ? "" : (item.positions[0]?.account ?? "")),
  );
  const [custom, setCustom] = useRestoredState("IdxForm.custom", "");
  const name = custom.trim().replace(/\s+/g, " ");
  const broker =
    selected === "new"
      ? ([...brokers].find(([, n]) => n.toLowerCase() === name.toLowerCase())?.[0] ??
        (name ? "idx:" + name : ""))
      : selected;
  const current = item.positions.find((p) => p.account === broker);
  const [qty, setQty] = useRestoredState(
    "IdxForm.qty",
    edit && current ? String(current.units / lot) : "",
  );
  const [price, setPrice] = useRestoredState(
    "IdxForm.price",
    edit && current ? avg(current).slice(2) : "",
  );
  const [date, setDate] = useRestoredState("IdxForm.date", totals.day);
  const [account, setAccount] = useRestoredState("IdxForm.account", "");
  const [remove, confirm] = useState(false);
  const [error, fail] = useState("");
  const [expanded, expand] = useRestoredState("IdxForm.expanded", false);
  const [choosing, chooseAccount] = useRestoredState("IdxForm.choosing", false);
  const accountName = accounts.find((a) => a.id === account)?.name;
  const quote =
    item.price ??
    (access.onlinePrices()
      ? access.marketState().IDX.prices.find((p) => p.symbol === ticker && !p.stale)?.value
      : undefined);
  function preview() {
    if (
      edit &&
      current &&
      !remove &&
      Number(qty) === current.units / lot &&
      price &&
      averageHundredths(price) === averageHundredths(avg(current).slice(2))
    )
      return;
    if (!broker || !ticker || (!remove && (!price || (!div && !qty)))) return;
    if (!remove && !div && !/^\d+$/.test(qty)) throw new Error("Invalid lot");
    const event = idxEntry({
      id,
      date: opening || remove ? totals.day : date,
      ticker,
      broker,
      lots: Number(qty),
      price: opening && !remove ? averageHundredths(price) / 100 : Number(price),
      action: remove ? "remove" : mode,
      account,
    });
    const after = previewStock(book, event, totals.day).stocks;
    return {
      event,
      after,
      next: after.positions.find((p) => p.ticker === ticker && p.account === broker),
    };
  }
  let result: ReturnType<typeof preview>,
    issue = "";
  try {
    result = preview();
  } catch {
    issue =
      mode === "add" && current
        ? "Sudah tercatat. Gunakan Beli atau Edit di detail saham."
        : sell && current && Number(qty) > current.units / lot
          ? "Lot melebihi kepemilikan di sekuritas ini."
          : "Periksa tanggal, kode, jumlah lot, nominal dan saldo rekening.";
  }
  function save() {
    if (!result || busy.current) return;
    busy.current = true;
    try {
      access.stock(result.event);
      done(result.after.positions.some((p) => p.ticker === ticker && p.units) ? ticker : "");
    } catch {
      busy.current = false;
      fail("Perubahan belum tersimpan. Periksa saldo dan kepemilikan.");
    }
  }
  if (remove && current)
    return (
      <Sheet
        inline
        title={"Hapus " + ticker + " di " + brokerName(totals, broker) + "?"}
        onBack={() => confirm(false)}
      >
        <Text style={ui.body}>
          {item.positions.length === 1
            ? "Ini posisi terakhir. Emiten akan hilang dari daftar aktif."
            : item.positions
                .filter((p) => p !== current)
                .map((p) => lots(p.units) + " di " + brokerName(totals, p.account))
                .join(", ") + " tetap tercatat."}
        </Text>
        <Card>
          <Line label="Jumlah dihapus" value={lots(current.units)} />
          <Line label="Modal" value={rp(current.cost)} />
          <Line
            label="Nilai portofolio berkurang"
            value={rp(current.value)}
            hint={!current.priced ? "Berdasarkan modal" : undefined}
          />
        </Card>
        <Text style={ui.body}>
          Koreksi ini tidak mengubah saldo rekening, laba terealisasi, dividen atau riwayat
          transaksi.
        </Text>
        {!!error && <Text style={{ color: color.negative }}>{error}</Text>}
        <View style={ui.row}>
          <Button style={s.action} onPress={() => confirm(false)}>
            <Text style={ui.label}>Batal</Text>
          </Button>
          <Button style={[s.action, { backgroundColor: color.negative }]} onPress={save}>
            <Text style={[ui.label, { color: "white" }]}>Hapus {lots(current.units)}</Text>
          </Button>
        </View>
      </Sheet>
    );
  return (
    <Sheet inline full title={titles[mode]} onBack={back}>
      {form.mode === "add" ? (
        <>
          <Choice
            options={[
              ["add", "Sudah dimiliki"],
              ["buy", "Beli baru"],
            ]}
            value={mode}
            select={(v) => {
              setFirstBuy(v === "buy");
              setPrice("");
              setAccount("");
            }}
          />
          <Field
            label="Kode saham"
            value={ticker}
            set={(v) => setTicker(v.trim().toUpperCase())}
            maxLength={12}
          />
          {companies[ticker] ? (
            <Text style={ui.body}>{companies[ticker]}</Text>
          ) : (
            <View style={s.wrap}>
              {symbols
                .filter((k) => k.startsWith(ticker))
                .slice(0, 4)
                .map((k) => (
                  <Button key={k} style={s.action} onPress={() => setTicker(k)}>
                    <Text style={ui.link}>{k}</Text>
                  </Button>
                ))}
            </View>
          )}
          {!!ticker && !symbols.includes(ticker) && (
            <Text style={s.small}>Di luar cakupan harga otomatis.</Text>
          )}
        </>
      ) : (
        <View style={[s.tile, s.between]}>
          <Brand ticker={ticker} />
          <Text style={ui.amount}>{quote ? rp(quote) : "—"}</Text>
        </View>
      )}
      {edit ? (
        <Line label="Sekuritas" value={brokerName(totals, broker)} />
      ) : (
        <>
          <Button style={s.picker} onPress={() => expand(!expanded)}>
            <Text style={ui.label}>Sekuritas</Text>
            <Text style={ui.link}>
              {selected === "new" ? "Sekuritas baru" : (brokers.get(selected) ?? "Pilih sekuritas")}{" "}
              ▾
            </Text>
          </Button>
          {(expanded || !selected) && (
            <Choice
              options={
                sell || div
                  ? item.positions.map((p) => [p.account, brokerName(totals, p.account)])
                  : [...brokers, ["new", "+ Sekuritas baru"]]
              }
              value={selected}
              select={(v) => {
                select(v);
                expand(false);
              }}
            />
          )}
          {selected === "new" && (
            <Field label="Nama sekuritas" value={custom} set={setCustom} maxLength={50} />
          )}
        </>
      )}
      {current && (
        <Text style={s.small}>
          Dimiliki {lots(current.units)} · AVG {avg(current)}
        </Text>
      )}
      <View style={s.wrap}>
        {!div && (
          <View style={{ flexGrow: 1, flexBasis: 115 }}>
            <Field label="Jumlah lot" value={qty} set={setQty} grouped maxLength={15} />
          </View>
        )}
        <View style={{ flexGrow: 1, flexBasis: 146 }}>
          <Field
            label={
              opening
                ? "AVG per lembar (Rp)"
                : div
                  ? "Dividen bersih (Rp)"
                  : sell
                    ? "Harga jual (Rp)"
                    : "Harga beli (Rp)"
            }
            value={price}
            set={(v) => {
              if (!opening) {
                setPrice(v);
                return;
              }
              const [a, b] = v.split(",");
              if (/^\d[\d.]*([,]\d{0,2})?$/.test(v))
                setPrice(
                  a.replaceAll(".", "").replace(/\B(?=(\d{3})+(?!\d))/g, ".") +
                    (b === undefined ? "" : "," + b),
                );
              else if (!v) setPrice("");
            }}
            formatIdr={!opening}
            decimal={opening}
          />
        </View>
      </View>
      {!opening && (
        <View style={{ gap: 6 }}>
          <Field temporal="date" label="Tanggal transaksi" value={date} set={setDate} />
          <Text style={ui.body}>
            Pilih tanggal mulai dari transaksi terakhir di posisi ini sampai hari ini.
          </Text>
          <Text style={ui.label}>Rekening {mode === "buy" ? "sumber" : "tujuan"} (opsional)</Text>
          <Button style={s.picker} onPress={() => chooseAccount(!choosing)}>
            <Text style={[ui.body, ui.grow]}>{accountName ?? "Tanpa rekening"}</Text>
            <Text>▾</Text>
          </Button>
          {choosing && (
            <Choice
              options={[["", "Tanpa rekening"], ...accounts.map((a) => [a.id, a.name] as const)]}
              value={account}
              select={(v) => {
                setAccount(v);
                chooseAccount(false);
              }}
            />
          )}
        </View>
      )}
      <Text style={s.small}>
        {!accountName
          ? "Saldo rekening tidak berubah."
          : accountName +
            (mode === "buy" ? " berkurang" : " bertambah") +
            (result ? " " + rp(result.event.amount) : "")}
      </Text>
      {result && (
        <Card>
          <Text style={ui.heading}>Rincian transaksi</Text>
          {opening && result.next ? (
            <>
              <Line label="Total modal" value={rp(result.next.cost)} />
              <Line label="Harga sekarang" value={quote ? rp(quote) : "—"} />
              <Line label="Nilai pasar" value={quote ? rp(Number(qty) * 100 * quote) : "—"} />
              <Line
                label="Laba/rugi berjalan"
                value={quote ? sign(Number(qty) * 100 * quote - result.next.cost) : "—"}
              />
            </>
          ) : (
            <>
              {!div && "fee" in result.event && (
                <>
                  <Line label="Nilai transaksi" value={rp(Number(qty) * 100 * Number(price))} />
                  <Line
                    label={sell ? "Fee jual (0,25%)" : "Fee beli (0,15%)"}
                    value={rp(result.event.fee)}
                  />
                </>
              )}
              <Line
                label={div ? "Dividen diterima" : sell ? "Hasil bersih" : "Total dibayar"}
                value={rp(result.event.amount)}
              />
              {sell && result.next && (
                <>
                  <Line
                    label="Laba/rugi terealisasi"
                    value={sign(result.after.realized - stocks.realized)}
                  />
                  <Line
                    label={"Sisa di " + brokerName(totals, broker)}
                    value={lots(result.next.units)}
                  />
                </>
              )}
              {mode === "buy" && result.next && <Line label="AVG baru" value={avg(result.next)} />}
            </>
          )}
        </Card>
      )}
      {!!(issue || error) && (
        <Text accessibilityRole="alert" style={[ui.body, { color: color.negative }]}>
          {issue || error}
        </Text>
      )}
      <Button
        disabled={!result}
        onPress={save}
        style={[s.action, { backgroundColor: color.coffee, minHeight: 50 }]}
      >
        <Text style={[ui.label, { color: result ? color.cream : color.muted }]}>
          {saveLabels[mode]}
        </Text>
      </Button>
      {edit && (
        <Button onPress={() => confirm(true)}>
          <Text style={[ui.link, { color: color.negative, textAlign: "center" }]}>
            Hapus kepemilikan
          </Text>
        </Button>
      )}
    </Sheet>
  );
}
