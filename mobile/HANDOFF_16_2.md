# Noto Android · Phase 16.2 · Emas batangan

## Alur yang berubah

Dari Dompet → Aset → Emas fisik, tekan Tambah emas di Ringkasan atau Koleksi. Jalur Tambah cepat → Investasi → Emas juga membuka dua pilihan.

- **Sudah saya miliki** mencatat satu keping, tanggal pencatatan, merek, berat dan modal opsional. Bisa disimpan dengan kas nol. Riwayat emas memuat asal keping dan modal. Daftar aktivitas kas tetap berisi transaksi yang memindahkan dana.
- **Beli sekarang** menampilkan rekening, biaya, total pembayaran dan saldo sebelum serta setelah pencatatan. Konfirmasi hanya memproses satu transaksi per ID.
- Pegadaian dan Toko Emas Gadjah ditambahkan bersama Antam dan UBS. Galeri24 serta Hartadinata tetap tersedia. Harga buyback manual dan demo terpisah per merek dan berat. Belum ada harga online.
- Panel utama tetap terpasang saat berganti tab. Posisi gulir diingat per tab dan filter selama panel aktif. Pada layar pendek atau font sangat besar, pilihan tab ikut bergulir supaya isinya tetap terjangkau.

## Keputusan teknis

- `shared/finance/model.ts` dan `gold.ts` mendefinisikan perolehan `opening` tanpa akun, mutasi kas nol, dan modal historis terpisah. Laba tidak dihitung jika modal belum diketahui. Entri lama `buy` tetap menggunakan harga beserta biaya. SQLite v8 dan format backup dipertahankan.
- Di `mobile/src/`, perubahan mencakup `data/gold.ts`, `features/{Gold,GoldForm,Gate,Panels,StockForm}.tsx`, `ui/{Sheet,session}.tsx` dan `ui/copy.ts`. Lihat aturan valuasi di `docs/FINANCE.md`.
- Tes regresi di `tests/phase16_2.test.tsx` dan `tests/index.test.tsx` menggunakan data sintetis dan SQLite dalam memori. Tes pemulihan memuat transaksi dengan bentuk lama dan baru. Backup lama disimulasikan dengan entri pembelian tanpa aksi baru.

## Uji manual Android

1. Catat Antam 1 g yang sudah dimiliki, modal Rp1.000.000 dan harga buyback per keping Rp1.200.000. Dengan kas awal Rp500.000, kas harus tetap Rp500.000 dan laba belum terealisasi Rp200.000. Jual Rp1.300.000 dengan biaya Rp10.000. Kas akhir Rp1.790.000 dan laba Rp290.000.
2. Di profil uji lain, beli dari rekening bersaldo Rp2.000.000 seharga Rp1.000.000 dengan biaya Rp10.000. Ketuk simpan dua kali. Cek hanya ada satu keping, saldo Rp990.000 dan konsumsi tidak berubah.
3. Coba Pegadaian tanpa modal dan tanpa harga. Masukkan buyback khusus Pegadaian. Nilai aset bertambah dan laba tetap belum diketahui. Pastikan harga Galeri24 untuk berat sama tidak ikut berubah.
4. Berganti tab berulang kali pada daftar panjang, pilih merek, buka detail, kembali, dan coba font besar serta pengurangan gerakan. Pastikan panel tidak berkedip, posisi gulir sesuai, dan isi tersembunyi saat aplikasi terkunci. Periksa lagi setelah membuka ulang aplikasi.

## Hasil verifikasi

Dari `mobile/`, `npm.cmd run typecheck`, `npm.cmd run lint` dan `npm.cmd test -- --silent --no-verbose` lulus. Hasil mobile 151/151 tes dalam 12 suite. Regresi web pada salinan lokal terpisah dengan kode shared terbaru lulus typecheck dan 54/54 tes. Lint web menghasilkan 0 error dan 23 peringatan seperti baseline.

Tanpa build APK, ADB atau emulator. Kelancaran transisi, posisi gulir dan tampilan pada perangkat asli masih perlu uji manual.
