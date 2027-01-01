import { useRestoredState } from "../ui/resume";
import { useRef, useState } from "react";
import { Image, Switch, Text, View } from "react-native";
import { base64 } from "@scure/base";
import { goldProductKey, goldRatio } from "../../../shared/finance";
import { decodeRecord, type BullionRecord } from "../data/vault";
import { useAccess } from "../ui/access";
import { useDemo } from "../ui/session";
import { Sheet } from "../ui/Sheet";
import { Bars } from "../ui/PortfolioArt";
import { Button, Card } from "../ui/components";
import { color, ui } from "../ui/theme";
import { displayDate } from "../ui/copy";
import { Hero, PortfolioTabs, percent, number, rp, s, sign, tone } from "./IdxParts";
import {
  Label,
  Trend,
  amount,
  grams,
  name,
  origin,
  perGram,
  type Brand,
  type Piece,
} from "./BullionParts";
import { BullionForm, type Operation } from "./BullionForm";
import { Action, Field, Line, PortfolioAdd, type Totals } from "./WalletParts";

function Documents({ id, totals }: { id: string; totals: Totals }) {
  const { files, goldRecord } = useAccess();
  const [doc, set] = useState<BullionRecord | null>(() => {
    try {
      return totals.attachments.includes(id)
        ? decodeRecord(files.attachment(id))
        : { certificate: "" };
    } catch {
      return null;
    }
  });
  const selected = files.selected();
  const [photo, picture] = useState(selected?.goldId === id ? selected.bytes : doc?.photo);
  const [certificate, change] = useState(doc?.certificate ?? "");
  const [message, notice] = useState("");
  async function pick() {
    try {
      const receive = files.fileReceiver();
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- load the system picker only on demand
      const module: typeof import("../data/deviceFiles") = require("../data/deviceFiles");
      const file = await module.pick("attachment");
      if (file) {
        receive({ ...file, goldId: id });
        picture(file.bytes);
        notice("");
      }
    } catch {
      notice("Pilih gambar JPG atau PNG hingga 512 KB.");
    }
  }
  function save() {
    try {
      goldRecord(id, { certificate, photo });
      files.discard();
      set({ certificate, photo });
      notice("Dokumentasi tersimpan.");
    } catch {
      notice("Dokumentasi belum tersimpan.");
    }
  }
  if (!doc) return <Text style={ui.body}>Dokumentasi tidak dapat dibaca.</Text>;
  return (
    <Card>
      <Text style={ui.heading}>Dokumentasi</Text>
      <Field
        label="Nomor sertifikat"
        value={certificate}
        set={(v) => {
          change(v);
          notice("");
        }}
        maxLength={100}
      />
      {photo && (
        <Image
          accessibilityLabel="Foto emas"
          resizeMode="contain"
          style={{ height: 190, width: "100%" }}
          source={{
            uri:
              "data:image/" +
              (photo[0] === 137 ? "png" : "jpeg") +
              ";base64," +
              base64.encode(photo),
          }}
        />
      )}
      <Text style={s.small}>
        JPG atau PNG hingga 512 KB. Foto dan nomor sertifikat disimpan terenkripsi dan ikut dalam
        cadangan Noto.
      </Text>
      <View style={s.wrap}>
        <Button style={s.action} onPress={pick}>
          <Text style={ui.link}>{photo ? "Ganti foto" : "Tambah foto"}</Text>
        </Button>
        {photo && (
          <Button
            style={s.action}
            onPress={() => {
              picture(undefined);
              files.discard();
              notice("");
            }}
          >
            <Text style={{ color: color.negative }}>Hapus foto</Text>
          </Button>
        )}
      </View>
      {(certificate !== doc.certificate || photo !== doc.photo) && (
        <Action title="Simpan dokumentasi" primary run={save} />
      )}
      {!!message && <Text style={ui.body}>{message}</Text>}
    </Card>
  );
}
function gain(x: Piece) {
  return x.gain === null ? "—" : sign(x.gain) + " (" + percent(x.gain, x.cost ?? 0) + ")";
}
export function Bullion({ initial, totals }: { initial: string; totals: Totals }) {
  const { show } = useDemo();
  const access = useAccess();
  const offsets = useRef(new Map<string, number>());
  const [tab, setTab] = useRestoredState("Bullion.tab", 0);
  const [selling, setSelling] = useState(false);
  const [removeFromList, setRemoveFromList] = useState(false);
  const [id, open] = useRestoredState("Bullion.id", initial),
    [op, setOp] = useRestoredState<Operation | undefined>("Bullion.op", undefined),
    [brand, select] = useRestoredState<Brand>("Bullion.brand", "Antam");
  const g = totals.wallet.gold,
    x = g.held.find((p) => p.buy.id === id);
  const online = access.onlinePrices();
  const feed = online ? access.marketState().gold : null;
  const status = feed?.status;
  function stored(piece: Piece) {
    const key = goldProductKey(piece.buy);
    return (
      !feed ||
      feed.status !== "ok" ||
      !feed.prices.some((p) => p.symbol === key && !p.stale && p.sourceAt === piece.quote?.demoAt)
    );
  }
  function move(next: string) {
    if (access.files.selected()?.goldId) access.files.discard();
    setRemoveFromList(false);
    open(next);
    setSelling(false);
    setOp(undefined);
  }
  function prices(b: Brand) {
    select(b);
    setOp("price");
  }
  if (op && (x || op === "add" || op === "price"))
    return (
      <BullionForm
        totals={totals}
        op={op}
        initial={brand}
        cache={feed?.prices ?? []}
        x={x}
        back={() => removeFromList ? move("") : setOp(undefined)}
        done={move}
      />
    );
  const purchases = g.history.filter((e) => e.action === "opening" || e.action === "buy");
  const missing = g.missing > 0;
  const count = g.held.reduce((n, p) => n + p.count, 0);
  const quote = x ? perGram(x) : null;
  return (
    <Sheet
      inline
      key={id}
      scrollMemory={{ key: id || "tab-" + tab, offsets }}
      full
      title={x ? "Detail emas" : "Emas"}
      onBack={() => (x ? move("") : show(null))}
      headerAction={!x && <PortfolioAdd label="Tambah emas" onPress={() => setOp("add")} />}
    >
      {x ? (
        <>
          <Card>
            <Label x={x} />
          </Card>
          <Hero
            art={<Bars />}
            title="Nilai buyback"
            value={amount(x.value)}
            subtitle={x.value === null ? "Harga belum tersedia" : gain(x)}
            profit={x.gain ?? 0}
            rows={[
              ["Berat total", grams(x.count * x.buy.weightMg)],
              ["Total modal", amount(x.cost)],
              [
                "Harga beli / g",
                x.cost === null ? "—" : rp(goldRatio(x.cost, 1000, x.count * x.buy.weightMg)),
              ],
              ["Buyback / g", amount(quote)],
            ]}
          />
          <View style={s.between}>
            <Text style={s.small}>{origin(x, totals.day, stored(x))}</Text>
            <Button onPress={() => prices(x.buy.brand)}>
              <Text style={ui.link}>Atur harga ›</Text>
            </Button>
          </View>
          <View style={ui.row}>
            <Button
              style={[s.action, { backgroundColor: color.coffee }]}
              onPress={() => setOp("sell")}
            >
              <Text style={[ui.label, { color: color.cream }]}>Jual emas</Text>
            </Button>
            <Button style={s.action} onPress={() => setOp("edit")}>
              <Text style={ui.link}>Edit data</Text>
            </Button>
          </View>
          <Button onPress={() => setOp("remove")}>
            <Text style={[ui.link, { color: color.negative }]}>Hapus kepemilikan</Text>
          </Button>
          <Documents id={id} totals={totals} />
        </>
      ) : (
        <>
          <Hero
            art={<Bars />}
            title={missing ? "Nilai emas terhitung" : "Nilai aset emas"}
            value={missing && g.missing === g.held.length ? "—" : rp(g.pricedValue)}
            subtitle={grams(g.weightMg) + " · " + number(count) + " keping"}
            profit={0}
            rows={[
              ["Total modal", amount(g.cost)],
              ["Laba terealisasi", amount(g.realized), g.realized ?? 0],
              [
                "Laba/rugi berjalan",
                g.unrealized === null ? "—" : sign(g.unrealized),
                g.unrealized ?? 0,
              ],
              [
                "Imbal hasil",
                g.unrealized === null ? "—" : percent(g.unrealized, g.cost ?? 0),
                g.unrealized ?? 0,
              ],
            ]}
          />
          {missing && (
            <Text style={ui.body}>
              Nilai sebagian · {g.missing} kartu belum memiliki harga. Atur harga manual untuk
              melengkapinya.
            </Text>
          )}
          <PortfolioTabs
            labels={["Koleksi", "Buyback", "Riwayat"]}
            selected={tab}
            select={(n) => {
              setTab(n);
              setSelling(false);
            }}
          />
          {tab === 1 && (
            <>
              <Trend gold={g} day={totals.day} stored={stored} prices={prices} />
              {!!g.held.length && (
                <Card>
                  <Text style={ui.heading}>Harga per gram</Text>
                  {[...new Map(g.held.map((p) => [goldProductKey(p.buy), p])).values()].map((p) => (
                    <Line
                      key={p.buy.id}
                      label={name(p.buy.brand) + " · " + grams(p.buy.weightMg)}
                      hint={origin(p, totals.day, stored(p))}
                      value={amount(perGram(p))}
                      onPress={() => prices(p.buy.brand)}
                    />
                  ))}
                </Card>
              )}
            </>
          )}
          {tab === 0 && (
            <>
              <View style={s.between}>
                <View style={ui.grow}>
                  <Text style={ui.heading}>
                    {selling ? "Pilih emas untuk dijual" : "Koleksi saya"}
                  </Text>
                  <Text style={s.small}>{g.held.length} pembelian</Text>
                </View>
                {!!count && (
                  <Button style={s.action} onPress={() => setSelling(!selling)}>
                    <Text style={ui.link}>{selling ? "Batal" : "Jual"}</Text>
                  </Button>
                )}
              </View>
              {!count && (
                <Text style={ui.body}>
                  Ketuk + untuk mencatat emas batangan yang sudah dimiliki atau pembelian baru.
                </Text>
              )}
              {g.held
                .slice()
                .reverse()
                .map((p) => (
                  <View key={p.buy.id} style={s.tile}>
                    <Button
                      style={{ alignItems: "stretch", gap: 12 }}
                      onPress={() => {
                        move(p.buy.id);
                        if (selling) setOp("sell");
                      }}
                    >
                      <View style={s.between}>
                        <Label x={p} />
                        {p.gain !== null && (
                          <Text style={[ui.label, tone(p.gain)]}>
                            {percent(p.gain, p.cost ?? 0)}
                          </Text>
                        )}
                      </View>
                      <View style={s.between}>
                        <View>
                          <Text style={s.small}>Modal</Text>
                          <Text style={ui.amount}>{amount(p.cost)}</Text>
                        </View>
                        <View>
                          <Text style={s.small}>Nilai buyback</Text>
                          <Text style={ui.amount}>{amount(p.value)}</Text>
                        </View>
                      </View>
                      <Text style={s.small}>
                        Beli{" "}
                        {p.cost === null
                          ? "—"
                          : rp(goldRatio(p.cost, 1000, p.count * p.buy.weightMg))}
                        /g · Buyback {amount(perGram(p))}/g
                      </Text>
                      <View style={[s.between, s.foot]}>
                        <Text style={s.small}>{origin(p, totals.day, stored(p))}</Text>
                        <Text style={[ui.label, tone(p.gain ?? 0)]}>
                          {p.gain === null ? "—" : sign(p.gain)} ›
                        </Text>
                      </View>
                    </Button>
                    {!selling && (
                      <View style={ui.row}>
                        <Button style={s.action} onPress={() => move(p.buy.id)}>
                          <Text style={ui.link}>Detail emas</Text>
                        </Button>
                        <Button
                          style={s.action}
                          accessibilityLabel={
                            "Hapus emas " +
                            name(p.buy.brand) +
                            " " +
                            grams(p.count * p.buy.weightMg)
                          }
                          onPress={() => {
                            move(p.buy.id);
                            setRemoveFromList(true);
                            setOp("remove");
                          }}
                        >
                          <Text style={[ui.label, { color: color.negative }]}>Hapus</Text>
                        </Button>
                      </View>
                    )}
                  </View>
                ))}
            </>
          )}
          {tab === 2 && (
            <Card>
              <Text style={ui.heading}>Riwayat kepemilikan awal dan pembelian</Text>
              {!purchases.length && <Text style={ui.body}>Belum ada emas tercatat.</Text>}
              {purchases
                .slice()
                .reverse()
                .map((e) => (
                  <Line
                    key={e.id}
                    icon="gold"
                    label={name(e.brand) + " · " + grams(e.weightMg) + " × " + number(e.count ?? 1)}
                    hint={
                      (e.action === "opening" && !e.independent ? "Saldo awal" : "Pembelian") +
                      " · " +
                      displayDate(e.purchased ?? e.date, "id")
                    }
                    value={amount(e.action === "opening" ? (e.cost ?? null) : e.amount)}
                  />
                ))}
            </Card>
          )}
          {tab === 2 && !!g.sales.length && (
            <Card>
              <Text style={ui.heading}>Riwayat penjualan</Text>
              {g.sales
                .slice()
                .reverse()
                .map(({ event, product, count, gain }) => (
                  <Line
                    key={event.id}
                    label={
                      name(product.brand) + " · " + grams(product.weightMg) + " × " + number(count)
                    }
                    hint={
                      displayDate(event.date, "id") +
                      " · Laba/rugi " +
                      (gain === null ? "—" : sign(gain))
                    }
                    value={rp(event.amount)}
                  />
                ))}
            </Card>
          )}
          {online !== null && (
            <View style={ui.row}>
              <Text style={[ui.grow, s.small]}>
                Harga online IDX dan emas · Galeri 24 untuk produk yang cocok.{" "}
                {online && status !== "ok" ? "Gunakan harga tersimpan bila tersedia." : ""}
              </Text>
              <Switch
                accessibilityLabel="Harga online emas"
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
