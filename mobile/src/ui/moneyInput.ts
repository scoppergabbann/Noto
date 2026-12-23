/**
 * Utilitas pemformatan input nominal Rupiah (IDR) dengan pemisah ribuan titik.
 * Nilai internal tetap berupa string digit integer (mis. "150000") agar tidak
 * mengubah perhitungan finance engine.
 */

export const MAX_IDR_DIGITS = 15;

export function parseIdrDigits(text: string, maxDigits = MAX_IDR_DIGITS): string {
  const amount = text.trim().replace(/^(?:Rp|IDR)\s*/i, "");
  // Accept whole rupiah, including zero cents copied from Indonesian or English receipts.
  const match = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,00)?$/.test(amount)
    ? amount.replace(/,00$/, "")
    : /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.00)?$/.test(amount)
      ? amount.replace(/\.00$/, "")
      : "";
  const digits = match.replace(/[.,]/g, "").replace(/^0+(?=\d)/, "");
  return digits.length <= maxDigits ? digits : "";
}

export function formatIdrInput(raw: string, maxDigits = MAX_IDR_DIGITS): string {
  const digits = parseIdrDigits(raw, maxDigits);
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function parseIdrInt(text: string, maxDigits = MAX_IDR_DIGITS): number {
  const digits = parseIdrDigits(text, maxDigits);
  return digits ? Number(digits) : 0;
}

/**
 * Menghitung string terformat dan posisi cursor baru setelah pengeditan,
 * paste, atau backspace (termasuk saat backspace menghapus titik pemisah).
 */
export function applyIdrEdit(
  prevFormatted: string,
  nextRaw: string,
  prevSelectionStart: number | null,
  nextSelectionEnd: number | null,
  maxDigits = MAX_IDR_DIGITS,
  prevSelectionEnd = prevSelectionStart,
): { digits: string; formatted: string; cursor: number; rejected?: boolean } {
  const start = prevSelectionStart ?? prevFormatted.length;
  const end = prevSelectionEnd ?? start;
  let caret = nextSelectionEnd ?? nextRaw.length;
  let raw = nextRaw;
  const prefix = prevFormatted.slice(0, start);
  const suffix = prevFormatted.slice(end);
  const inserted = raw.slice(start, raw.length - suffix.length);
  // During typing the previous grouping can be temporarily invalid (e.g. 1.2345).
  // Only remove separators known to belong to the previous display.
  if (start === end && start > 0 && raw === prefix.slice(0, -1) + suffix) {
    caret = start - 1;
    if (prefix.endsWith(".") && start >= 2) {
      caret--;
      raw = prefix.slice(0, -2) + suffix;
    }
  } else if (start === end && suffix && raw === prefix + suffix.slice(1)) {
    caret = start;
  } else if (raw === prefix + inserted + suffix && /^\d*$/.test(inserted)) {
    caret = start + inserted.length;
  } else {
    // Treat a paste/replacement as a complete amount. Never truncate or round it.
    const digits = parseIdrDigits(raw, maxDigits);
    if (digits || raw === "") {
      const formatted = formatIdrInput(digits, maxDigits);
      return { digits, formatted, cursor: formatted.length };
    }
    return reject();
  }

  function reject() {
    return {
      digits: prevFormatted.replace(/\./g, ""),
      formatted: prevFormatted,
      cursor: start,
      rejected: true,
    };
  }

  const ungrouped = raw.replace(/\./g, "");
  const digits = parseIdrDigits(ungrouped, maxDigits);
  if (!digits && ungrouped) return reject();
  const formatted = formatIdrInput(digits, maxDigits);
  const droppedZeros = ungrouped.length - digits.length;
  let remaining = raw.slice(0, caret).replace(/\./g, "").length - droppedZeros;
  let cursor = 0;
  while (remaining > 0 && cursor < formatted.length) {
    if (formatted[cursor++] !== ".") remaining--;
  }
  return { digits, formatted, cursor };
}
