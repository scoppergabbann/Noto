# Phase 16.6 · Portofolio Saham IDX

## Cara mencoba

1. Buka profil uji lalu Dompet → Aset → Saham dalam IDR. Ketuk + dan pilih Sudah dimiliki. Masukkan BBCA di Stockbit 6 lot AVG Rp8.800, kembali lalu tambahkan BBCA di Ajaib 4 lot AVG Rp9.300. Satu kartu menampilkan 10 lot, AVG Rp9.000. Saldo kas tetap.
2. Pilih BBCA, Edit pada baris Stockbit, lalu Hapus kepemilikan. Coba Batal sebelum mengonfirmasi. Setelah konfirmasi, Ajaib tetap 4 lot. Riwayat tetap tersedia dari ringkasan meski seluruh posisi ditutup.
3. Dari + pilih Beli baru untuk pembelian pertama. Coba 10 lot × Rp9.000. Total Rp9.013.500, termasuk fee Rp13.500. Dari detail jual 10 lot × Rp9.750. Hasil bersih Rp9.725.625 dan laba Rp712.125. Tanpa rekening, saldo kas, cadangan, utang, belanja, beban, arus kas dan kekayaan bersih kembali seperti semula setelah posisi ditutup. Dengan rekening yang sama untuk kedua transaksi, kas dan arus kas naik Rp712.125.
4. Coba dividen saat masih memiliki saham. Periksa rekening opsional, simulasi saldo, riwayat serta kunci profil. Coba kode di luar katalog untuk memeriksa status tanpa harga.
5. Untuk harga Yahoo, gunakan profil selain Explore Demo dan varian berizin internet. Aktifkan sakelar di halaman Saham. Lihat [kebijakan harga](docs/MARKET.md). Pengujian otomatis memakai respons sintetis, tanpa koneksi Yahoo langsung.

## Batasan

- Sumber otomatis terbatas pada 40 kode IDX yang sama untuk setiap pengguna. Utamakan harga manual lama. Kode tanpa kutipan memakai estimasi modal. Pembaruan setiap lima menit mengikuti ketersediaan data dan pembatasan sumber.
- Tidak ada RDN wajib. Rekening yang dipilih hanya digunakan untuk settlement. Posisi lama tetap dibaca dari jurnal yang sama. UI investasi lama, emas, watchlist dan saham AS tidak diaktifkan.
- Pratinjau komponen memakai React Native Web dengan data simulasi. Perlu uji manual di HP untuk keyboard, ukuran huruf, jaringan dan perpindahan aplikasi. APK sebelumnya belum memuat perubahan ini.
