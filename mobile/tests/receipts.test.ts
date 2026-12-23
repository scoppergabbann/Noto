import { readReceipt, asAmount, quickAction, ReceiptInbox, type Tools } from "../src/data/receipts";

it("only recognizes labeled totals, explicit currency and valid dates", () => {
  expect(
    readReceipt(
      "Kopi Senja\n18/01/2027\nSubtotal 25000\nGrand Total Rp28.000,00\nTunai 50.000\nKembali 22.000",
      "USD",
    ),
  ).toEqual({
    merchant: "Kopi Senja",
    currency: "IDR",
    amount: 28000,
    date: "2027-01-18",
    category: "coffee",
  });
  expect(readReceipt("Bus Central\n2027-01-20\nTOTAL\n$1,250.07", "IDR")).toMatchObject({
    amount: 125007,
    category: "transport",
    currency: "USD",
  });
  expect(asAmount("4.999", "USD")).toBeUndefined();
  expect(asAmount("-25", "IDR")).toBeUndefined();
  expect(readReceipt("???? 12451 ....", "IDR")).toBe("failed");
});
it("leaves competing totals, unclear dates, damaged numbers and mixed currency for review", () => {
  for (const total of [
    "Total Rp 25.000\nTotal Rp 40.000",
    "Total 21.OOO",
    "Total Rp 40000\nUSD 5",
    "Total 4.99",
    "Total -1250",
  ]) {
    expect(readReceipt("Warung Demo\n06/05/2027\n" + total, "IDR")).toMatchObject({
      category: "food",
      date: "",
      amount: undefined,
    });
  }
});
it("drops stale, duplicate, and unauthorized handoffs", async () => {
  const box = new ReceiptInbox();
  const tools: Tools = {
    listen: () => () => {},
    takeQuick: () => null,
    scan: async () => ({ status: "ok", text: "Kopi Senja\nTotal Rp 3000" }),
  };
  const pending = box.start(tools, "gallery", "IDR");
  box.clear();
  expect(await pending).toBe(false);
  expect(box.take()).toBeUndefined();
  await box.start(tools, "camera", "IDR");
  expect(box.take()).toMatchObject({ merchant: "Kopi Senja", amount: 3000 });
  expect(box.take()).toBeUndefined();
  await box.start(
    {
      ...tools,
      scan: async () => {
        throw new Error("denied");
      },
    },
    "camera",
    "IDR",
  );
  expect(box.take()).toBe("denied");
  jest.useFakeTimers();
  try {
    await box.start(tools, "gallery", "IDR");
    jest.advanceTimersByTime(120001);
    expect(box.take()).toBeUndefined();
  } finally {
    jest.useRealTimers();
  }
  for (const payload of ["income?amount=1", "wallet", "expense/1", { action: "income" }, null])
    expect(quickAction(payload)).toBeNull();
});

const va = [
  "BCA",
  "Transfer Successful",
  "22 Dec 2026 09:12:20",
  "IDR 166,500.00",
  "BCA Virtual Account No. 0000000000000000",
  "Name EXAMPLE CUSTOMER",
  "Product Name BIZNET HOME",
  "Source of Fund 000 - 0** - **00",
  "Bill Total IDR 166,500.00",
  "Total Payment IDR 166,500.00",
  "Details NO REF : 1234567890123",
  "Transaction Type Transfer to BCA",
  "Virtual Account",
  "Reference No. 123456789012345678",
].join("\n");
it("parses BCA VA payment once and drops customer, bank and reference details", () => {
  expect(readReceipt(va, "USD")).toEqual({
    merchant: "BIZNET HOME",
    date: "2026-12-22",
    time: "09:12",
    currency: "IDR",
    amount: 166500,
    category: "other",
    virtualAccount: true,
  });
});
it("accepts split OCR lines, localized dates and an explicit payment including a fee", () => {
  const text =
    "BCA\nTransfer Berhasil\n22 Des 2026\n09:12:20\nRp169.000,00\nNomor Virtual Account BCA\nNama Produk\nBIZNET HOME\nTotal Tagihan Rp166.500\nBiaya Admin Rp2.500\nTotal Pembayaran\nRp 169.000,00";
  expect(readReceipt(text, "IDR")).toMatchObject({
    merchant: "BIZNET HOME",
    time: "09:12",
    date: "2026-12-22",
    amount: 169000,
  });
  expect(
    readReceipt(
      va
        .replace("Product Name ", "Product Name\n")
        .replace("Total Payment IDR ", "Total Payment\nIDR\n"),
      "IDR",
    ),
  ).toMatchObject({ amount: 166500, merchant: "BIZNET HOME" });
});
it("never infers payment from an ID, failed transfer, conflicting amount or customer name", () => {
  for (const status of [
    "Transfer Pending",
    "Transfer Failed",
    "Transfer Gagal",
    "Transfer Successful\nPending",
  ])
    expect(readReceipt(va.replace("Transfer Successful", status), "IDR")).toBe("failed");
  for (const total of [
    "IDR 166,500.50",
    "IDR 166,5OO.00",
    "IDR 166,600.00",
    "USD 166.50",
    "1234567890123",
  ])
    expect(
      readReceipt(va.replace("Total Payment IDR 166,500.00", "Total Payment " + total), "IDR"),
    ).toMatchObject({ amount: undefined });
  expect(
    readReceipt(
      va.replace("Product Name BIZNET HOME", "Product Name").replace("22 Dec", "31 Feb"),
      "IDR",
    ),
  ).toMatchObject({ merchant: "", date: "" });
});
