import {
  calendarDay,
  check,
  summarize,
  money,
  type Book,
  type CreditEntry,
} from "../../../shared/finance";

export function previewCredit(book: Book, entry: CreditEntry, today: string) {
  check(
    calendarDay(entry.date) <= today && (entry.kind === "purchase" || entry.kind === "payment"),
    "Invalid credit event",
  );
  if (entry.kind === "purchase") {
    check(
      entry.credit &&
        entry.merchant?.trim() &&
        entry.merchant.length <= 60 &&
        !/\d{12}/.test(entry.merchant.replace(/[ -]/g, "")),
      "Invalid purchase label",
    );
  } else {
    check(
      entry.releaseReserve &&
        !entry.fromFund &&
        book.accounts.some(
          (a) =>
            a.id === entry.account &&
            a.currency === entry.currency &&
            !a.archived &&
            a.type !== "asset",
        ),
      "Invalid payment account",
    );
    const before = summarize(book, entry.date, entry.currency);
    check(
      (before.balances.get(entry.account) ?? 0) >=
        money(entry.amount + (entry.fee ?? 0) + (entry.interest ?? 0)),
      "Insufficient cash",
    );
  }
  const after = summarize({ ...book, events: [...book.events, entry] }, today, entry.currency);
  if (entry.kind === "payment") check(after.balances.get(entry.account)! >= 0, "Insufficient cash");
  return after;
}
