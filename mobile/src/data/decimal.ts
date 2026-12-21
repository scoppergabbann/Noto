import { check, money } from "../../../shared/finance";
// Parse decimal text directly into minor units. No thousands separators.
export function decimal(text: string, places: number) {
  const parts = text.trim().replace(",", ".").split(".");
  check(
    parts.length <= 2 &&
      /^\d+$/.test(parts[0]) &&
      (parts.length === 1 || (/^\d+$/.test(parts[1]) && parts[1].length <= places)),
    "Invalid precision",
  );
  return money(Number(parts[0] + (parts[1] ?? "").padEnd(places, "0")));
}
