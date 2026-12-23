/**
 * Daftar Hari Libur Nasional resmi Republik Indonesia (offline).
 * Cuti bersama tidak termasuk dalam daftar ini.
 *
 * Sumber resmi yang diverifikasi:
 * - 2025 (17 hari): SKB 3 Menteri Tahun 2025 (indonesiabaik.id / kemenkum.go.id)
 * - 2026 (17 hari): SKB 3 Menteri Tahun 2026
 * - 2027 (18 hari): SKB 3 Menteri No. 1205/2026 (Menag), No. 3/2026 (Menaker),
 *   dan No. 2/2026 (Menpan RB) (setneg.go.id / bi.go.id)
 *
 * Catatan: Tanggal hari besar keagamaan Islam tetap mengikuti hasil sidang isbat Kemenag.
 */
export const indonesianHolidays: Readonly<Record<string, string>> = {
  // 2025 — 17 Hari Libur Nasional
  "2025-01-01": "Tahun Baru 2025 Masehi",
  "2025-01-27": "Isra Mikraj Nabi Muhammad SAW",
  "2025-01-29": "Tahun Baru Imlek 2576 Kongzili",
  "2025-03-29": "Hari Suci Nyepi (Tahun Baru Saka 1947)",
  "2025-03-31": "Hari Raya Idulfitri 1446 H",
  "2025-04-01": "Hari Raya Idulfitri 1446 H",
  "2025-04-18": "Wafat Yesus Kristus",
  "2025-04-20": "Kebangkitan Yesus Kristus (Paskah)",
  "2025-05-01": "Hari Buruh Internasional",
  "2025-05-12": "Hari Raya Waisak 2569 BE",
  "2025-05-29": "Kenaikan Yesus Kristus",
  "2025-06-01": "Hari Lahir Pancasila",
  "2025-06-06": "Hari Raya Iduladha 1446 H",
  "2025-06-27": "Tahun Baru Islam 1447 H",
  "2025-08-17": "Proklamasi Kemerdekaan RI",
  "2025-09-05": "Maulid Nabi Muhammad SAW",
  "2025-12-25": "Kelahiran Yesus Kristus (Natal)",

  // 2026 — 17 Hari Libur Nasional
  "2026-01-01": "Tahun Baru 2026 Masehi",
  "2026-01-16": "Isra Mikraj Nabi Muhammad SAW",
  "2026-02-17": "Tahun Baru Imlek 2577 Kongzili",
  "2026-03-19": "Hari Suci Nyepi (Tahun Baru Saka 1948)",
  "2026-03-21": "Hari Raya Idulfitri 1447 H",
  "2026-03-22": "Hari Raya Idulfitri 1447 H",
  "2026-04-03": "Wafat Yesus Kristus",
  "2026-04-05": "Kebangkitan Yesus Kristus (Paskah)",
  "2026-05-01": "Hari Buruh Internasional",
  "2026-05-14": "Kenaikan Yesus Kristus",
  "2026-05-27": "Hari Raya Iduladha 1447 H",
  "2026-05-31": "Hari Raya Waisak 2570 BE",
  "2026-06-01": "Hari Lahir Pancasila",
  "2026-06-16": "Tahun Baru Islam 1448 H",
  "2026-08-17": "Proklamasi Kemerdekaan RI",
  "2026-08-25": "Maulid Nabi Muhammad SAW",
  "2026-12-25": "Kelahiran Yesus Kristus (Natal)",

  // 2027 — 18 Hari Libur Nasional (SKB 3 Menteri No. 1205/2026, 3/2026, 2/2026)
  "2027-01-01": "Tahun Baru 2027 Masehi",
  "2027-01-05": "Isra Mikraj Nabi Muhammad SAW 1448 H",
  "2027-02-06": "Tahun Baru Imlek 2578 Kongzili",
  "2027-03-08": "Hari Suci Nyepi (Tahun Baru Saka 1949)",
  "2027-03-10": "Hari Raya Idulfitri 1448 H",
  "2027-03-11": "Hari Raya Idulfitri 1448 H",
  "2027-03-26": "Wafat Yesus Kristus",
  "2027-03-28": "Kebangkitan Yesus Kristus (Paskah)",
  "2027-05-01": "Hari Buruh Internasional",
  "2027-05-06": "Kenaikan Yesus Kristus",
  "2027-05-17": "Hari Raya Iduladha 1448 H",
  "2027-05-20": "Hari Raya Waisak 2571 BE",
  "2027-06-01": "Hari Lahir Pancasila",
  "2027-06-06": "Tahun Baru Islam 1449 H",
  "2027-08-15": "Maulid Nabi Muhammad SAW 1449 H",
  "2027-08-17": "Proklamasi Kemerdekaan RI",
  "2027-12-25": "Kelahiran Yesus Kristus (Natal)",
  "2027-12-26": "Isra Mikraj Nabi Muhammad SAW 1449 H",
};

export type CalendarDayKind = "holiday" | "weekend" | "friday" | "regular";

export function getIndonesianHoliday(date: string): string | undefined {
  return indonesianHolidays[date];
}

export function getCalendarDayKind(date: string): CalendarDayKind {
  if (indonesianHolidays[date]) return "holiday";
  const dow = new Date(date + "T00:00:00Z").getUTCDay();
  if (dow === 0 || dow === 6) return "weekend";
  if (dow === 5) return "friday";
  return "regular";
}

export function getMonthHolidays(month: string): { date: string; name: string }[] {
  const prefix = month + "-";
  return Object.entries(indonesianHolidays)
    .filter(([date]) => date.startsWith(prefix))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, name]) => ({ date, name }));
}
