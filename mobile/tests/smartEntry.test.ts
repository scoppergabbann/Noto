import { suggestEntry, possibleDuplicate } from "../src/data/smartEntry";
import { readReceipt } from "../src/data/receipts";

const expense = {
  kind: "expense" as const,
  account: "cash",
  id: "one",
  date: "2027-01-12",
  currency: "IDR" as const,
  merchant: "Kopi  Pagi",
  amount: 25000,
  splits: [{ category: "coffee" as const, amount: 25000 }],
};
const other = {
  ...expense,
  id: "two",
  account: "bank",
  splits: [{ category: "food" as const, amount: 25000 }],
};
const input = { ...expense, merchant: " kopi pagi " };
it("ranks exact merchant history and ignores ties, other currencies and unavailable choices", () => {
  const rows = [
    expense,
    other,
    { ...expense, id: "three" },
    { ...other, id: "four", currency: "USD" as const },
  ];
  expect(suggestEntry(rows, input, ["coffee", "food"], ["cash", "bank"])).toEqual({
    category: "coffee",
    account: "cash",
  });
  expect(suggestEntry([expense, other], input, ["coffee", "food"], ["cash", "bank"])).toEqual({});
  expect(suggestEntry(rows, { ...input, merchant: "" }, ["coffee"], ["cash", "bank"])).toEqual({
    account: "cash",
  });
  expect(suggestEntry(rows, input, [], [])).toEqual({});
  expect(suggestEntry(rows, { ...input, merchant: "Kopi" }, ["coffee"], ["cash"])).toEqual({});
});
it("matches duplicates by amount, date, merchant, account and transfer destination", () => {
  expect(possibleDuplicate([expense], input)).toBe(true);
  for (const change of [
    { amount: 25001 },
    { date: "2027-01-13" },
    { account: "bank" },
    { merchant: "Kopi Baru" },
  ]) {
    expect(possibleDuplicate([expense], { ...input, ...change })).toBe(false);
  }
  const transfer = { ...expense, kind: "transfer" as const, destination: "bank" };
  expect(possibleDuplicate([transfer], transfer)).toBe(true);
  expect(possibleDuplicate([transfer], { ...transfer, destination: "other" })).toBe(false);
});
it("extracts labeled QRIS details without using customer or reference numbers", () => {
  const raw =
    "Livin' by Mandiri\nPembayaran QRIS Berhasil\n12 Jan 2027 08:15 WIB\nNama Merchant\nKopi Pagi\nNo Ref 111111111\nTotal Pembayaran\nRp25.000,00";
  expect(readReceipt(raw, "USD")).toMatchObject({
    merchant: "Kopi Pagi",
    amount: 25000,
    date: "2027-01-12",
    time: "08:15",
    currency: "IDR",
  });
  expect(readReceipt(raw.replace("Berhasil", "Gagal"), "IDR")).toBe("failed");
  expect(readReceipt(raw + "\nTotal Pembayaran Rp30.000", "IDR")).toMatchObject({
    amount: undefined,
  });
  expect(readReceipt(raw.replace("Nama Merchant", "Nama Nasabah"), "IDR")).toMatchObject({
    merchant: "",
  });
});
