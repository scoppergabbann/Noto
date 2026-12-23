import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomUUID } from "node:crypto";
import { decodeRecord } from "../src/data/vault";
import { goldBrands, summarize, type Book, type GoldEntry } from "../../shared/finance";
import { LocalAccess } from "../src/data/access";
import { goldEntry, previewGold } from "../src/data/gold";

const day = "2027-01-31";

function createTestDevice() {
  const db = new DatabaseSync(":memory:");
  const store = new Map<string, string>();
  const makeDb = (conn: DatabaseSync) => ({
    execSync: (sql: string) => conn.exec(sql),
    isInTransactionSync: () => conn.isTransaction,
    runSync: (sql: string, ...args: (string | number | null)[]) => conn.prepare(sql).run(...args),
    getAllSync: <T,>(sql: string, ...args: (string | number | null)[]) =>
      conn.prepare(sql).all(...args) as T[],
  });
  const reopen = () =>
    new LocalAccess(
      makeDb(db),
      {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => {
          store.set(k, v);
        },
      },
      () => new Uint8Array(randomBytes(32)),
      randomUUID,
      () => Date.parse(day + "T10:00:00+07:00"),
    );
  const device = reopen();
  device.sandbox = () => {
    const temp = new DatabaseSync(":memory:");
    return {
      ...makeDb(temp),
      closeSync: () => temp.close(),
    };
  };
  return { db, device, reopen };
}

it("protects bullion documentation across backup, restore and lock", () => {
  const { device, db } = createTestDevice(),
    pin = "123456";
  try {
    device.enroll("fresh", device.challenge(pin), pin);
    const entry = {
      id: "private",
      action: "opening",
      amount: 0,
      count: 2,
      cost: 8000000,
      brand: "UBS",
      weightMg: 2000,
      currency: "IDR",
      date: day,
      kind: "gold",
    } as const;
    device.gold(entry, "test-id");
    device.gold(entry, "test-id");
    const photo = Uint8Array.of(255, 216, 255, 11, 22);
    device.goldRecord(entry.id, { certificate: "sample-123", photo });
    expect(JSON.stringify(db.prepare("select body from attachments").all())).not.toContain(
      "sample-123",
    );
    expect(JSON.stringify(device.summary().activity.book)).not.toContain("sample-123");
    const backup = device.backup(pin);
    device.goldRecord(entry.id, { certificate: "" });
    expect(device.summary().attachments).toHaveLength(0);
    const plan = device.previewRestore(backup.bytes, backup.key);
    device.restore(pin, plan.token);
    expect(decodeRecord(device.attachment(entry.id))).toEqual({ certificate: "sample-123", photo });
    device.lock();
    expect(() => device.attachment(entry.id)).toThrow();
    expect(() => device.goldRecord(entry.id, { certificate: "" })).toThrow();
  } finally {
    db.close();
  }
});
function baseBook(bcaBalance: number, extraAccounts = false): Book {
  return {
    accounts: [
      { id: "bca", name: "BCA", type: "bank", currency: "IDR" },
      ...(extraAccounts
        ? [{ id: "mandiri", name: "Mandiri", type: "bank" as const, currency: "IDR" as const }]
        : []),
    ],
    events: [
      {
        kind: "opening",
        account: "bca",
        id: "open-bca",
        date: "2027-01-01",
        currency: "IDR",
        amount: bcaBalance,
      },
      ...(extraAccounts
        ? [
            {
              kind: "opening" as const,
              account: "mandiri",
              id: "open-mandiri",
              date: "2027-01-01",
              currency: "IDR" as const,
              amount: 1_000_000,
            },
          ]
        : []),
    ],
    budgets: [],
  };
}

describe("Phase 16.2 · Gold opening ownership and brands", () => {
  it("supports Antam, UBS, Pegadaian, Toko Emas Gadjah alongside Galeri24 and Hartadinata", () => {
    expect(goldBrands).toContain("Antam");
    expect(goldBrands).toContain("UBS");
    expect(goldBrands).toContain("Pegadaian");
    expect(goldBrands).toContain("Toko Emas Gadjah");
    expect(goldBrands).toContain("Galeri24");
    expect(goldBrands).toContain("Hartadinata");
  });

  it("records owned Antam 1 g with cost Rp1.000.000 and buyback Rp1.200.000 without touching cash", () => {
    const owned = goldEntry({
      id: "owned-1",
      date: "2027-01-10",
      action: "opening",
      brand: "Antam",
      grams: "1",
      account: "",
      reference: "",
      price: "1000000",
      fee: "",
      basis: "piece",
    });
    const quote: GoldEntry = {
      kind: "gold",
      id: "q-1",
      date: "2027-01-15",
      currency: "IDR",
      action: "quote",
      brand: "Antam",
      weightMg: 1000,
      basis: "piece",
      price: 1_200_000,
      amount: 0,
    };
    const book = baseBook(500_000);
    const s = summarize({ ...book, events: [...book.events, owned, quote] }, day, "IDR");
    expect(s.cash).toBe(500_000);
    expect(s.assets).toBe(1_700_000);
    expect(s.netWorth).toBe(1_700_000);
    expect(s.gold.value).toBe(1_200_000);
    expect(s.gold.unrealized).toBe(200_000);
    expect(s.investmentIn).toBe(0);
    expect(s.investmentOut).toBe(0);
    expect(s.cashFlow).toBe(0);
    expect(s.actualSpending).toBe(0);
    expect(s.monthlyExpense).toBe(0);
    expect(s.income).toBe(0);
  });

  it("keeps unknown cost and unknown profit honestly null when cash is zero", () => {
    const owned = goldEntry({
      id: "owned-no-cost",
      date: "2027-01-10",
      action: "opening",
      brand: "Pegadaian",
      grams: "0.5",
      account: "",
      reference: "",
      price: "",
      fee: "",
      basis: "piece",
    });
    const book = baseBook(0);
    const beforeQuote = previewGold(book, owned, day);
    expect(beforeQuote.cash).toBe(0);
    expect(beforeQuote.partialValuation).toBe(true);
    expect(beforeQuote.gold.weightMg).toBe(500);
    expect(beforeQuote.gold.cost).toBeNull();
    expect(beforeQuote.gold.unrealized).toBeNull();

    // Buyback untuk Galeri24 tidak boleh menempel ke Pegadaian
    const galeriQuote: GoldEntry = {
      kind: "gold",
      id: "q-galeri",
      date: "2027-01-12",
      currency: "IDR",
      action: "quote",
      brand: "Galeri24",
      weightMg: 500,
      basis: "piece",
      price: 900_000,
      amount: 0,
    };
    const withGaleri = summarize(
      { ...book, events: [...book.events, owned, galeriQuote] },
      day,
      "IDR",
    );
    expect(withGaleri.partialValuation).toBe(true);
    expect(withGaleri.gold.value).toBeNull();

    // Buyback untuk Pegadaian hanya mengubah valuasi, laba tetap null karena modal tidak diketahui
    const pegQuote: GoldEntry = {
      ...galeriQuote,
      id: "q-peg",
      brand: "Pegadaian",
      price: 950_000,
    };
    const withPeg = summarize({ ...book, events: [...book.events, owned, pegQuote] }, day, "IDR");
    expect(withPeg.cash).toBe(0);
    expect(withPeg.assets).toBe(950_000);
    expect(withPeg.partialValuation).toBe(false);
    expect(withPeg.gold.value).toBe(950_000);
    expect(withPeg.gold.unrealized).toBeNull();
    expect(withPeg.investmentIn).toBe(0);
    expect(withPeg.investmentOut).toBe(0);
    const sold = summarize(
      {
        ...book,
        events: [
          ...book.events,
          owned,
          {
            kind: "gold",
            action: "sell",
            account: "bca",
            reference: owned.id,
            date: day,
            currency: "IDR",
            id: "sale",
            price: 950000,
            fee: 5000,
            amount: 945000,
          },
        ],
      },
      day,
      "IDR",
    );
    expect(sold.gold.realized).toBeNull();
    expect(sold.gold.pieces[0].gain).toBeNull();
    expect(sold.cash).toBe(945000);
  });

  it("debits only the chosen BCA account on buy now and leaves other accounts untouched", () => {
    const buy = goldEntry({
      id: "buy-1",
      date: "2027-01-20",
      action: "buy",
      brand: "Antam",
      grams: "1",
      account: "bca",
      reference: "",
      price: "1000000",
      fee: "10000",
      basis: "piece",
    });
    const book = baseBook(2_000_000, true);
    const s = previewGold(book, buy, day);
    expect(s.balances.get("bca")).toBe(990_000);
    expect(s.balances.get("mandiri")).toBe(1_000_000);
    expect(s.investmentOut).toBe(1_010_000);
    expect(s.actualSpending).toBe(0);
    expect(s.monthlyExpense).toBe(0);
  });

  it("sells owned gold from scenario 1 with realized gain Rp290.000 and rejects duplicates", () => {
    const owned = goldEntry({
      id: "owned-1",
      date: "2027-01-10",
      action: "opening",
      brand: "Antam",
      grams: "1",
      account: "",
      reference: "",
      price: "1000000",
      fee: "",
      basis: "piece",
    });
    const sale = goldEntry({
      id: "sell-1",
      date: "2027-01-25",
      action: "sell",
      brand: "Antam",
      grams: "1",
      account: "bca",
      reference: "owned-1",
      price: "1300000",
      fee: "10000",
      basis: "piece",
    });
    const book = baseBook(500_000);
    const s = summarize({ ...book, events: [...book.events, owned, sale] }, day, "IDR");
    expect(s.cash).toBe(1_790_000);
    expect(s.gold.realized).toBe(290_000);
    expect(s.gold.held).toHaveLength(0);
    expect(() =>
      summarize(
        { ...book, events: [...book.events, owned, sale, { ...sale, id: "sell-2" }] },
        day,
        "IDR",
      ),
    ).toThrow();
    expect(() =>
      summarize(
        { ...book, events: [...book.events, owned, { ...sale, date: "2027-01-05" }] },
        day,
        "IDR",
      ),
    ).toThrow();
  });

  it("keeps a legacy purchase and an unpriced opening separate after reopening and restoring", () => {
    const { db, device, reopen } = createTestDevice();
    const pin = "123456";
    device.enroll("guided", device.challenge(pin), pin, { name: "BCA", amount: 2000000 });
    const buy = {
      kind: "gold",
      action: "buy",
      id: "legacy",
      date: day,
      currency: "IDR",
      account: "cash",
      price: 1000000,
      fee: 10000,
      amount: 1010000,
      brand: "Galeri24",
      weightMg: 1000,
    } as const;
    device.gold(buy);
    device.gold(buy);
    const legacy = device.backup(pin);
    expect(device.summary().cash).toBe(990000);
    device.gold({
      kind: "gold",
      action: "opening",
      id: "older",
      date: day,
      currency: "IDR",
      amount: 0,
      brand: "Galeri24",
      weightMg: 1000,
    });
    device.gold({
      kind: "gold",
      action: "quote",
      id: "mark",
      date: day,
      currency: "IDR",
      price: 1200000,
      basis: "piece",
      amount: 0,
      brand: "Galeri24",
      weightMg: 1000,
    });
    device.lock();
    const resumed = reopen();
    expect(() => resumed.summary()).toThrow("Locked");
    expect(resumed.unlock(pin)).toBe(true);
    const book = resumed.summary().wallet;
    expect(book.gold).toMatchObject({
      value: 2400000,
      cost: null,
      unrealized: null,
      weightMg: 2000,
    });
    expect(book.gold.brands[0].cost).toBeNull();
    expect(book.gold.pieces.map((p) => p.gain)).toEqual([190000, null]);
    expect(book.cash).toBe(990000);
    expect(book.investmentOut).toBe(1010000);
    resumed.lock();
    expect(device.unlock(pin)).toBe(true);
    const preview = device.previewRestore(legacy.bytes, legacy.key);
    device.restore(pin, preview.token);
    expect(device.summary().wallet.gold.held.map((p) => p.buy)).toEqual([buy]);
    expect(device.summary().cash).toBe(990000);
    db.close();
  });

  it("rejects insufficient balance, future dates, zero cost, and cross-profile sell references", () => {
    const { db, device } = createTestDevice();
    const pin = "123456";
    device.enroll("fresh", device.challenge(pin), pin);
    const owned = goldEntry({
      id: "p1-gold",
      date: "2027-01-10",
      action: "opening",
      brand: "Toko Emas Gadjah",
      grams: "2",
      account: "",
      reference: "",
      price: "2500000",
      fee: "",
      basis: "piece",
    });
    expect(() => device.gold({ ...owned, amount: 1 })).toThrow();
    if (owned.action !== "opening") throw new Error("Expected opening");
    expect(() => device.gold({ ...owned, cost: 0 })).toThrow();
    device.gold(owned);
    // Double submit dengan ID sama tetap satu keping
    device.gold(owned);
    expect(device.summary().wallet.gold.held).toHaveLength(1);

    // Saldo nol: beli baru gagal dan tidak menyimpan keping
    const tooExpensive = goldEntry({
      id: "fail-buy",
      date: "2027-01-15",
      action: "buy",
      brand: "Antam",
      grams: "1",
      account: "cash",
      reference: "",
      price: "1000000",
      fee: "0",
      basis: "piece",
    });
    expect(() => device.gold(tooExpensive)).toThrow("Insufficient gold funds");
    expect(device.summary().wallet.gold.held).toHaveLength(1);

    // Tanggal masa depan ditolak
    expect(() => device.gold({ ...owned, id: "future-gold", date: "2027-02-01" })).toThrow();

    // Backup & restore ke profil lain mempertahankan asal & modal keping
    const backup = device.backup(pin);
    device.select("demo");
    device.enroll("demo", device.challenge(pin), pin);
    // Cross-profile sell reference harus ditolak
    expect(() =>
      device.gold({
        kind: "gold",
        id: "cross-sell",
        date: day,
        currency: "IDR",
        action: "sell",
        account: "cash",
        reference: "p1-gold",
        price: 3_000_000,
        fee: 0,
        amount: 3_000_000,
      }),
    ).toThrow();

    const preview = device.previewRestore(backup.bytes, backup.key);
    device.restore(pin, preview.token);
    const restored = device.summary();
    expect(restored.wallet.gold.held).toHaveLength(1);
    expect(restored.wallet.gold.held[0].buy.action).toBe("opening");
    expect(restored.wallet.gold.held[0].buy.brand).toBe("Toko Emas Gadjah");
    expect(restored.wallet.gold.cost).toBe(2_500_000);
    expect(restored.cash).toBe(0);

    // Terkunci menolak akses
    device.lock();
    expect(() => device.summary()).toThrow("Locked");
    db.close();
  });
});
