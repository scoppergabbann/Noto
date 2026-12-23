# Noto Android · Phase 16.3 · Posisi saham IDX

## Mencoba di perangkat

1. Buka Dompet → Aset → Saham → IDX. Pilih Tambah sekuritas jika belum ada RDN. Isi nama sekuritas uji dan biarkan saldo nol untuk menguji kepemilikan lama.
2. Pilih Tambah saham yang dimiliki. Isi kode sintetis SYNT, sekuritas, 2 lot, harga rata-rata per lembar `1.250,50` dan tanggal pencatatan. Tinjau 200 lembar dan modal Rp250.100. Simpan dan pastikan saldo RDN tetap sama.
3. Periksa label nilai berdasarkan modal. Pilih Harga manual di detail, masukkan Rp1.400 per lembar dan simpan. Nilai posisi menjadi Rp280.000 dan laba belum terealisasi Rp29.900 atau sekitar 11,96%.
4. Tambahkan sekuritas kedua dengan SYNT 1 lot pada harga rata-rata Rp1.500. Harga terakhir berlaku untuk kedua posisi. Sekuritas kedua menunjukkan rugi Rp10.000. Periksa pilihan sekuritas sebelum menjual.
5. Coba masukkan posisi awal yang sama dua kali. Untuk pembelian tambahan gunakan Tambah catatan → Beli. Kunci aplikasi dan pastikan tidak ada nominal atau kode yang tertinggal di layar.

## Keputusan dan batasan

- Aksi baru `holding` mencatat lot dan harga rata-rata sampai dua angka desimal. Modal sudah mencakup biaya historis yang tercermin di harga rata-rata pengguna. Tidak ada mutasi kas ataupun transaksi bursa. RDN aktif diperlukan sebagai identitas sekuritas. Satu posisi awal per kombinasi kode dan RDN.
- Jika belum ada harga, nilai portofolio dan kekayaan bersih memakai modal sementara. Posisi diberi penanda dan laba belum ditampilkan. Acuan harga berasal dari catatan transaksi, harga manual atau cache demo yang disetujui. Harga online masuk lingkup 16.4. Dukungan saham AS yang sudah ada dipertahankan.
- Perubahan domain di `shared/finance/model.ts` dan `shared/finance/stocks.ts`. Perubahan mobile di `src/data/stocks.ts`, `src/features/{StockForm,Stocks,Wallet,WalletSheet}.tsx`, `src/ui/copy.ts` dan `docs/FINANCE.md`. Skema SQLite tetap v8.
- Tes di `tests/phase16_3.test.ts`, `tests/index.test.tsx` dan `tests/ledger.test.ts`. Data sintetis dan SQLite dalam memori. Pemeriksaan visual di perangkat asli masih diperlukan.

## Verifikasi

Dari `mobile/`, `npm.cmd run typecheck`, `npm.cmd run lint` dan `npm.cmd test -- --silent --no-verbose` lulus dengan 155/155 tes di 13 suite. Salinan web lokal terpisah dengan shared terbaru lulus typecheck dan 54/54 tes. Lint web tetap memiliki 23 peringatan dan 0 error. Tanpa build APK, ADB atau emulator.
