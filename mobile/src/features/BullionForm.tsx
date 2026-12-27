import { useRestoredState } from "../ui/resume";
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import {
  calendarDay,
  check,
  goldBrands,
  goldRatio,
  goldSettlement,
  money,
  type GoldEntry,
} from "../../../shared/finance";
import { decimal } from "../data/decimal";
import { previewGold } from "../data/gold";
import { useAccess } from "../ui/access";
import { Sheet } from "../ui/Sheet";
import { Button, Card } from "../ui/components";
import { color, ui } from "../ui/theme";
import { Choice, Field, Line, type Totals } from "./WalletParts";
import { amount, grams, Label, name, perGram, type Piece, type Brand } from "./BullionParts";
import { number, rp, s, sign, tone } from "./IdxParts";

export type Operation = "add" | "edit" | "remove" | "sell" | "price";
const titles = {
  add: "Tambah emas",
  edit: "Edit emas",
  remove: "Hapus kepemilikan?",
  sell: "Jual emas",
  price: "Harga buyback",
};
const actions = {
  add: "Simpan emas",
  edit: "Simpan perubahan",
  remove: "Hapus kepemilikan",
  sell: "Catat penjualan",
  price: "Simpan harga",
};
const weights = [500, 1000, 2000, 3000, 5000, 10000, 25000];
export function BullionForm({
  totals,
  x,
  op,
  initial,
  cache,
  back,
  done,
}: {
  totals: Totals;
  x?: Piece;
  op: Operation;
  initial: Brand;
  cache: import("../data/market").Price[];
  back: () => void;
  done: (id: string) => void;
}) {
  const access = useAccess();
  const [id] = useState(() => access.newId()),
    busy = useRef(false);
  const {
    day,
    activity: { book },
    wallet: { gold },
  } = totals;
  const edit = op === "edit",
    sale = op === "sell",
    del = op === "remove",
    pricing = op === "price";
  const [fresh, buy] = useRestoredState("BullionForm.fresh", false),
    [account, select] = useRestoredState("BullionForm.account", "");
  const [brand, setBrand] = useRestoredState<Brand>("BullionForm.brand", x?.buy.brand ?? initial),
    [custom, setCustom] = useRestoredState("BullionForm.custom", "");
  const brands = [
    ...new Set<Brand>([...goldBrands, ...gold.held.map((p) => p.buy.brand), ...gold.manual.keys()]),
  ];
  const [menu, toggle] = useRestoredState("BullionForm.menu", false);
  const [size, setSize] = useRestoredState("BullionForm.size", x?.buy.weightMg ?? 1000);
  const [other, change] = useRestoredState(
    "BullionForm.other",
    x ? String(x.buy.weightMg / 1000).replace(".", ",") : "",
  );
  const [qty, quantity] = useRestoredState("BullionForm.qty", edit && x ? String(x.count) : "1");
  const [saleDate, setSaleDate] = useRestoredState("BullionForm.saleDate", day);
  const [date, setDate] = useRestoredState(
    "BullionForm.date",
    edit && x ? (x.buy.purchased ?? (x.buy.count === undefined ? x.buy.date : "")) : "",
  );
  const [certificate, setCertificate] = useRestoredState("BullionForm.certificate", "");
  const [unit, per] = useRestoredState("BullionForm.unit", !edit);
  const [price, setPrice] = useRestoredState(
    "BullionForm.price",
    pricing ? String(gold.manual.get(brand)?.price || "") : edit ? String(x?.cost ?? "") : "",
  );
  const [exact, preserve] = useRestoredState<number | undefined>("BullionForm.exact", undefined);
  const [fee, setFee] = useRestoredState("BullionForm.fee", "");
  const [err, fail] = useState("");
  const [auto, setAuto] = useRestoredState("BullionForm.auto", false);
  const accounts = book.accounts.filter(
    (a) => a.currency === "IDR" && !a.archived && a.type !== "asset",
  );
  const cmp = custom.trim().replace(/\s+/g, " ");
  const product: Brand =
    brand !== "custom:"
      ? brand
      : (brands.find((b) => name(b).toLowerCase() === cmp.toLowerCase()) ?? `custom:${cmp}`);
  const mg = () => (weights.includes(size) ? size : decimal(other, 3));
  function toggleUnit(v: string) {
    if ((v === "gram") === unit) return;
    try {
      const weight = money(mg() * decimal(qty, 0));
      if (price) {
        const total = unit ? (exact ?? goldRatio(Number(price), weight, 1000)) : Number(price);
        setPrice(String(unit ? total : goldRatio(total, 1000, weight)));
        preserve(unit ? undefined : total);
      }
      fail("");
      per(!unit);
    } catch {
      fail("Lengkapi berat dan jumlah keping.");
    }
  }
  function preview() {
    const base = { id, date: day, currency: "IDR", kind: "gold", amount: 0 } as const;
    let event: GoldEntry;
    if (pricing) {
      if (!price && !auto) return;
      const rate = auto ? 0 : decimal(price, 0);
      check(auto || rate > 0, "Price");
      event = { ...base, action: "rate", brand: product, price: rate };
    } else if (del && x) event = { ...base, action: "remove", reference: x.buy.id };
    else {
      if (!price || !qty) return;
      const count = decimal(qty, 0);
      const weightMg = sale && x ? x.buy.weightMg : mg();
      const total = unit
        ? (exact ?? goldRatio(decimal(price, 0), money(count * weightMg), 1000))
        : decimal(price, 0);
      check(total > 0, "Invalid total");
      if (sale && x) {
        const fees = decimal(fee || "0", 0);
        event = {
          ...base,
          date: saleDate,
          reference: x.buy.id,
          action: "sell",
          count,
          price: total,
          fee: fees,
          amount: goldSettlement("sell", total, fees),
          ...(account ? { account } : {}),
        };
      } else {
        const purchased = date ? calendarDay(date) : fresh ? day : undefined;
        const batch = {
          ...base,
          brand: product,
          count,
          weightMg,
          ...(purchased ? { purchased } : {}),
        };
        if (edit && x) event = { ...batch, action: "correct", reference: x.buy.id, cost: total };
        else if (fresh && account)
          event = { ...batch, action: "buy", account, price: total, amount: total, fee: 0 };
        else
          event = {
            ...batch,
            action: "opening",
            cost: total,
            ...(fresh ? { independent: true as const } : {}),
          };
      }
    }
    const next = previewGold(book, event, day, cache);
    return {
      event,
      next,
      piece: next.gold.held.find((p) => p.buy.id === (x?.buy.id ?? id)),
      sold: next.gold.sales.find((s) => s.event.id === id),
    };
  }
  let result: ReturnType<typeof preview>,
    issue = "";
  try {
    result = preview();
  } catch {
    issue =
      sale && x && Number(qty) > x.count
        ? "Jumlah melebihi keping yang tersedia."
        : pricing
          ? "Periksa harga dan merek."
          : "Periksa berat, keping, tanggal, nominal dan saldo rekening.";
  }
  function save() {
    if (!result || busy.current) return;
    busy.current = true;
    try {
      access.gold(result.event, op === "add" ? certificate.trim() : undefined);
      done(pricing ? (x?.buy.id ?? "") : (result.piece?.buy.id ?? ""));
    } catch {
      busy.current = false;
      fail("Belum tersimpan. Periksa saldo dan data kepemilikan.");
    }
  }
  const p = result?.piece;
  const changeBrand = (v: string) => {
    setBrand(v as Brand);
    toggle(false);
    setAuto(false);
    if (pricing) setPrice(String(gold.manual.get(v as Brand)?.price || ""));
  };
  return (
    <Sheet inline title={titles[op]} full={!del} onBack={back}>
      {x && !pricing && (
        <Card>
          <Label x={x} />
        </Card>
      )}
      {del && x ? (
        <>
          <Line label="Berat dihapus" value={grams(x.count * x.buy.weightMg)} />
          <Line label="Nilai aset berkurang" value={amount(x.value)} />
          <Text style={ui.body}>
            Hanya sisa kepemilikan ini dan dokumentasinya yang dihapus. Semua mutasi rekening dan
            penjualan sebelumnya tetap tercatat.
          </Text>
        </>
      ) : (
        <>
          {op === "add" && (
            <Choice
              options={[
                ["old", "Sudah dimiliki"],
                ["new", "Beli baru"],
              ]}
              value={fresh ? "new" : "old"}
              select={(v) => {
                buy(v === "new");
                select("");
              }}
            />
          )}
          {!sale && (
            <>
              <Button style={s.picker} onPress={() => toggle(!menu)}>
                <Text style={ui.label}>Merek</Text>
                <Text style={ui.link}>{name(brand) || "Lainnya"} ▾</Text>
              </Button>
              {menu && (
                <Choice
                  options={[...brands.map((b) => [b, name(b)] as const), ["custom:", "Lainnya"]]}
                  value={brand}
                  select={changeBrand}
                />
              )}
              {brand === "custom:" && (
                <Field label="Nama merek" value={custom} set={setCustom} maxLength={50} />
              )}
            </>
          )}
          {pricing ? (
            <>
              <Text style={ui.body}>
                Harga per gram berlaku untuk seluruh keping {name(product)}. Harga otomatis
                mengikuti merek dan gramasi yang tersedia.
              </Text>
              <Choice
                options={[
                  ["manual", "Manual"],
                  ["auto", "Otomatis"],
                ]}
                value={auto ? "auto" : "manual"}
                select={(v) => setAuto(v === "auto")}
              />
              {!auto && (
                <Field label="Buyback per gram (Rp)" value={price} set={setPrice} formatIdr />
              )}
              {auto && (
                <Text style={s.small}>
                  Kembali ke acuan produk terakhir. Merek tanpa acuan perlu harga manual.
                </Text>
              )}
              {result && (
                <Line
                  label="Nilai emas terhitung"
                  value={
                    result.next.gold.missing &&
                    result.next.gold.missing === result.next.gold.held.length
                      ? "—"
                      : rp(result.next.gold.pricedValue)
                  }
                  hint={result.next.gold.missing ? "Belum termasuk keping tanpa harga." : undefined}
                />
              )}
            </>
          ) : (
            <>
              {!sale && (
                <>
                  <Choice
                    label="Berat per keping (gram)"
                    options={[
                      ...weights.map(
                        (w) => [String(w), String(w / 1000).replace(".", ",")] as const,
                      ),
                      ["0", "Lain"],
                    ]}
                    value={weights.includes(size) ? String(size) : "0"}
                    select={(v) => {
                      setSize(Number(v));
                      preserve(undefined);
                    }}
                  />
                  {!weights.includes(size) && (
                    <Field
                      label="Berat lainnya (g)"
                      decimal
                      value={other}
                      set={(v) => {
                        change(v);
                        preserve(undefined);
                      }}
                    />
                  )}
                </>
              )}
              <View style={s.wrap}>
                <View style={{ flexGrow: 1, flexBasis: 110 }}>
                  <Field
                    label={sale ? "Keping dijual" : "Jumlah keping"}
                    grouped
                    value={qty}
                    set={(v) => {
                      quantity(v);
                      preserve(undefined);
                    }}
                  />
                </View>
                {!sale && (
                  <View style={{ flexGrow: 1, flexBasis: 150 }}>
                    <Field
                      temporal="date"
                      label="Tanggal beli (opsional)"
                      value={date}
                      set={setDate}
                      maxLength={10}
                    />
                    <Text style={s.small}>YYYY-MM-DD</Text>
                  </View>
                )}
              </View>
              {!sale && (
                <Choice
                  options={[
                    ["gram", "Per gram"],
                    ["total", "Total pembelian"],
                  ]}
                  value={unit ? "gram" : "total"}
                  select={toggleUnit}
                />
              )}
              <Field
                label={
                  sale
                    ? "Harga jual aktual per gram (Rp)"
                    : unit
                      ? "Harga beli per gram (Rp)"
                      : "Total modal (Rp)"
                }
                formatIdr
                value={price}
                set={(v) => {
                  setPrice(v);
                  preserve(undefined);
                }}
              />
              {sale && x && (
                <Text style={s.small}>Acuan buyback per gram · {amount(perGram(x))}</Text>
              )}
              {sale && (
                <Field
                  temporal="date"
                  label="Tanggal penjualan"
                  value={saleDate}
                  set={setSaleDate}
                />
              )}
              {sale && <Field label="Potongan total (Rp)" value={fee} set={setFee} formatIdr />}
              {(fresh || sale) && (
                <Choice
                  label={sale ? "Rekening tujuan (opsional)" : "Rekening sumber (opsional)"}
                  options={[
                    ["", "Tanpa rekening"],
                    ...accounts.map((a) => [a.id, a.name] as const),
                  ]}
                  value={account}
                  select={select}
                />
              )}
              {op === "add" && (
                <>
                  <Field
                    label="Nomor sertifikat (opsional)"
                    value={certificate}
                    set={setCertificate}
                    maxLength={100}
                  />
                  <Text style={s.small}>Tambahkan foto di detail setelah menyimpan.</Text>
                </>
              )}
              {edit && (
                <Text style={ui.body}>
                  Koreksi hanya mengubah sisa emas. Mutasi rekening dan penjualan lama tetap
                  tercatat.
                </Text>
              )}
              {result && (
                <Card>
                  <Text style={ui.heading}>Rincian transaksi</Text>
                  {sale && result.sold ? (
                    <>
                      <Line
                        label="Berat dijual"
                        value={grams(result.sold.count * result.sold.product.weightMg)}
                      />
                      <Line label="Modal terjual" value={amount(result.sold.cost)} />
                      <Line label="Hasil bersih" value={rp(result.event.amount)} />
                      <Line
                        label="Laba/rugi terealisasi"
                        value={result.sold.gain === null ? "—" : sign(result.sold.gain)}
                      />
                      <Line label="Sisa keping" value={number(p?.count ?? 0)} />
                    </>
                  ) : (
                    p && (
                      <>
                        <Line label="Total berat" value={grams(p.count * p.buy.weightMg)} />
                        <Line label="Total modal" value={amount(p.cost)} />
                        <Line label="Buyback / gram" value={amount(perGram(p))} />
                        <Line label="Nilai aset" value={amount(p.value)} />
                        {p.gain === null ? (
                          <Text style={ui.body}>
                            Harga belum tersedia. Atur harga manual untuk menghitung nilai.
                          </Text>
                        ) : (
                          <View style={s.between}>
                            <Text style={ui.label}>Floating P/L</Text>
                            <Text style={[ui.amount, tone(p.gain)]}>{sign(p.gain)}</Text>
                          </View>
                        )}
                      </>
                    )
                  )}
                </Card>
              )}
              <Text style={s.small}>
                {account
                  ? accounts.find((a) => a.id === account)?.name +
                    (sale ? " bertambah " : " berkurang ") +
                    (result ? rp(result.event.amount) : "")
                  : "Saldo rekening tetap."}
              </Text>
            </>
          )}
        </>
      )}
      {!!(issue || err) && (
        <Text accessibilityRole="alert" style={[ui.body, { color: color.negative }]}>
          {issue || err}
        </Text>
      )}
      <View style={ui.row}>
        {del && (
          <Button style={s.action} onPress={back}>
            <Text style={ui.label}>Batal</Text>
          </Button>
        )}
        <Button
          disabled={!result}
          style={[s.action, { backgroundColor: del ? color.negative : color.coffee }]}
          onPress={save}
        >
          <Text style={[ui.label, { color: result ? color.cream : color.muted }]}>
            {actions[op]}
          </Text>
        </Button>
      </View>
    </Sheet>
  );
}
