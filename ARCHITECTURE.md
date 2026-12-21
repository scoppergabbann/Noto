# Arsitektur target Android

Buktikan dulu apa yang ada dalam checkout. Pertahankan alat dan konvensi yang cocok. Struktur ini adalah panduan untuk modul baru.

| Lokasi | Tanggung jawab |
|---|---|
| Web di root | Tetap berfungsi. Periksa globs TS, Next, lint, Vitest dan CI. Uji baseline dengan layanan eksternal dimatikan sebelum mengubah konfigurasi |
| mobile/app/ atau mobile/src/app/ | Pilih satu sesuai template Expo Router. Route tipis dan penjagaan akses pada setiap jalur masuk |
| mobile/src/features/ | Form, use case, komponen dan state per fitur. Simpan session unlock di memori. Jangan simpan salinan total dalam store persisten |
| mobile/src/ui/ | Token, format, aksesibilitas, kontrol nominal, chart, tombol dan navigasi |
| mobile/src/data/ | SQLite, migrasi, query terparameterisasi, adapter market, backup dan outbox jika sudah dibutuhkan |
| shared/ | Domain TypeScript murni, validasi dan perhitungan yang sudah diuji. Tidak mengimpor React, Next, Expo, browser, server atau rahasia |

## Alur data

Form tervalidasi → perintah dengan ID stabil → aturan domain → satu transaksi database → baca ulang proyeksi → semua layar yang terkait diperbarui. Simpan saldo awal dan perubahan yang bisa ditelusuri. Nilai cache dapat dibangun ulang dari sumber yang sama. Hindari dua store yang masing-masing bisa mengubah saldo.

- **SQLite.** Tabel konseptual meliputi akun, kejadian dan detail perubahan, alokasi dan sumbernya, anggaran, kartu, kewajiban dan jadwal, kepemilikan, quotation, lampiran serta log koreksi. Gunakan indeks owner dan tanggal, foreign keys aktif, unique ID per owner serta migrasi berurutan. Uji instalasi baru dan upgrade data sintetis. Jangan reset bila migrasi gagal.
- **Bundling.** Cek pemrosesan shared pada Metro, alias TypeScript, runner tes dan lint. Jangan membuat React kedua. Pilih konfigurasi minimum berdasarkan bukti. Uji web dan Android terpisah. Jangan menyalin kode web yang terikat pada DOM atau klien Supabase.
- **Privasi.** Pisahkan gerbang tampilan PIN dari otorisasi data dan kunci enkripsi. Kunci database acak dilindungi OS. Jangan pakai PIN pendek sebagai satu-satunya kunci. Pilih pustaka terawat, tanpa algoritma enkripsi buatan sendiri. Demo sintetis bisa memakai SQLite biasa dengan status jelas. Sebelum penggunaan riil, uji di native build bahwa SQLCipher benar-benar tersedia, database menolak kunci salah, lampiran dan salinan terenkripsi, serta mekanisme pemulihan berfungsi. Jika syarat gagal, blokir data riil. Jangan membuat fallback plaintext.
- **Input terkunci.** Hanya tampilkan nama rekening dan isian baru. Jalur tulis terbatas tidak boleh membuka riwayat. Gunakan sesi aman yang diotorisasi atau antrean terenkripsi dengan ID unik jika akses database belum tersedia. Tampilkan status tertunda secara jujur. Validasi sensitif menunggu unlock. Jangan mengendurkan enkripsi demi quick add.
- **Build.** Pisahkan demo, staging dan produksi dengan data, konfigurasi dan ID aplikasi yang sesuai. Tidak ada klien produksi di demo, tidak ada jalan pintas demo di produksi. Jangan menyertakan PIN, file pribadi, secret atau token istimewa dalam source, EXPO_PUBLIC_*, log, fixture, bundle, Git atau laporan. Untuk layanan yang memerlukan secret, gunakan backend terotorisasi pada tahap yang tepat.
- **Sinkronisasi nanti.** Awali dengan adapter lokal. Siapkan ID stabil dan versi sejak awal. Saat staging, gunakan outbox transaksional, idempotency key, revisi, tombstone, retry berbatas dan deteksi konflik. Jangan menimpa catatan uang dengan last-write-wins tanpa rekonsiliasi. Satu pemilik per data, RLS dan kebijakan Storage diuji lintas dua akun.

## Standar selesai

Tulis tes regresi dahulu untuk bug. Reproduksi, cari akar penyebab, perbaiki minimum dan uji kembali. Jalankan typecheck, lint, unit, integrasi, UI dan smoke Android sesuai perubahan. Tes unit JS tidak membuktikan migrasi native atau enkripsi. Laporkan perintah, hasil, status web dibanding baseline, risiko dan langkah membatalkan perubahan tanpa menghapus pekerjaan pengguna. Hindari Git add massal dan jangan mengubah histori.

## Rujukan teknis

- [Expo SQLite dan SQLCipher](https://docs.expo.dev/versions/latest/sdk/sqlite/#sqlcipher) · [SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/) · [Local development](https://docs.expo.dev/guides/local-app-development/)
- [OWASP MASVS](https://mas.owasp.org/MASVS/) · [Supabase Backups](https://supabase.com/docs/guides/platform/backups) · [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
