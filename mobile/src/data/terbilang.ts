const angka = [
  "",
  "satu",
  "dua",
  "tiga",
  "empat",
  "lima",
  "enam",
  "tujuh",
  "delapan",
  "sembilan",
  "sepuluh",
  "sebelas",
];
const skala = ["", "ribu", "juta", "miliar", "triliun", "kuadriliun"];
function baca(n: number): string {
  if (n < 12) return angka[n];
  if (n < 20) return angka[n - 10] + " belas";
  if (n < 100) return (angka[Math.floor(n / 10)] + " puluh " + angka[n % 10]).trimEnd();
  return (
    (n < 200 ? "seratus" : angka[Math.floor(n / 100)] + " ratus") +
    " " +
    baca(n % 100)
  ).trimEnd();
}
export function terbilang(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) return "";
  const parts: string[] = [];
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) {
    const group = n % 1000;
    if (group)
      parts.unshift(i === 1 && group === 1 ? "seribu" : (baca(group) + " " + skala[i]).trimEnd());
  }
  const words = parts.join(" ") || "nol";
  return words[0].toUpperCase() + words.slice(1) + " rupiah";
}
