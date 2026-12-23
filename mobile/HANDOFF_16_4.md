# Phase 16.4 · Harga IDX dan buyback emas

[Konfigurasi dan sumber](docs/MARKET.md) · [Privasi](docs/PRIVACY.md)

## Hasil

- Adaptor HTTPS di `src/data/online.ts` membaca dua kelompok Yahoo Finance dan satu tabel Galeri 24 melalui Logam Mulia API. Uji langsung fungsi fetch melalui Node di komputer ini menerima 40 saham dan 29 kombinasi merek serta berat. Satu percobaan terpisah melalui curl menerima HTTP 429 dari Yahoo. Data dapat berubah, terlambat atau tidak tersedia.
- Cache, validasi dan pencatatan harga di `src/data/{market,access,valuation,native}.ts`. Harga valid untuk instrumen yang cocok diterapkan otomatis saat pengguna mengaktifkan mode online. Metadata sumber disimpan memakai jurnal v8. Field waktu lama `demoAt` tetap dipakai bersama `provider` untuk kompatibilitas. Harga manual aktif dilindungi.
- Sakelar, informasi asal dan status harga di Gate, Market, Stocks, Gold dan UI bersama. Kedua skrip internal mendukung varian opsional dengan izin internet. ID aplikasi tetap sama.
- Tes otomatis memakai respons sintetis. Kas, biaya perolehan dan kuantitas tetap. Kasus uji mencakup penolakan jenis produk salah, data masa depan, pemisahan cache, pembatasan kuota, sakelar, prioritas harga manual dan penguncian.

Typecheck dan lint mobile lulus. `npm.cmd test -- --silent --no-verbose` lulus 159/159 tes dalam 14 suite. Regresi web terpisah dengan shared terbaru lulus typecheck dan 54/54 tes, dengan 23 peringatan lint seperti baseline. Sintaks PowerShell dan dua konfigurasi izin diperiksa tanpa menjalankan build. Tanpa APK, ADB atau emulator.

## Pemeriksaan manual tersisa

1. Pada versi pengembangan dengan internet, buat profil uji selain Explore Demo. Catat posisi sintetis BBCA dan satu keping Antam 1 gram tanpa harga manual.
2. Buka Harga pasar, aktifkan Harga online IDX dan emas. Periksa label sumber dan tanggal pada kedua detail, lalu cocokkan valuasi dengan harga yang tampil. Harga sebelum awal kepemilikan atau yang terlalu lama dapat diabaikan.
3. Masukkan harga manual lalu perbarui. Pastikan harga manual tetap aktif. Matikan koneksi dan cek catatan terakhir, lalu nonaktifkan sakelar dan kunci aplikasi.
4. Pastikan versi offline dan Explore Demo hanya menawarkan simulasi. Kelancaran UI, izin Android dan akses layanan dari perangkat belum diuji.
