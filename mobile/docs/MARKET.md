# Harga pasar dan kurs · Phase 11

Noto memakai empat adapter simulasi lokal dan input manual. Semua angka contoh dibuat untuk pengujian. Tidak ada pengambilan harga pasar lewat jaringan, akun vendor, token, paket berbayar atau koneksi ke backend. Dokumentasi penyedia di bawah digunakan untuk mengevaluasi kandidat sebelum integrasi mendatang.

## Sumber dalam demo

| Tab | Isi cache sintetis | Kedaluwarsa setelah pengambilan | Alternatif manual |
|---|---|---|---|
| IDX | SYNT dan DEMO, rupiah per saham | 1 jam | Harga saham bertanggal |
| US | SYNT, XYZ dan DEMO, sen USD per saham | 1 jam | Harga dalam dolar dan kurs |
| Emas | Buyback per keping beberapa denominasi Antam, UBS dan Galeri24 | 6 jam | Harga per gram atau per keping untuk merek dan berat tertentu |
| USD/IDR | Rupiah per dolar dengan dua desimal | 12 jam | Kurs valuasi bertanggal |

Harga yang sedang dipakai ditampilkan terpisah dari cache. Harga manual dilindungi dari penggantian oleh cache. Pengguna dapat mengonfirmasi satu harga demo yang cocok apabila belum ada harga manual yang aktif, termasuk untuk menggantikan acuan transaksi. Tanpa konfirmasi, acuan sebelumnya tetap dipakai. Bila tidak ada observasi, status harga kosong dipertahankan. Harga saham AS yang dikonfirmasi tidak mengubah kurs. Kurs valuasi manual tetap berlaku meskipun ada transaksi baru dengan kurs settlement berbeda. Kurs yang diisi bersama harga saham manual AS juga merupakan input valuasi eksplisit.

Tanggal pembukuan Explore Demo tetap 31 Januari 2027. Sumber simulasi memberi waktu 00.00 WIB pada hari pembukuan. Waktu pengambilan, anggaran harian dan masa cache memakai jam perangkat, sehingga tahun simulasi bisa berbeda dari tahun pengambilan. Nilai simulasi sengaja tetap untuk pengujian berulang. Harga dari dua hari pembukuan lalu atau lebih tua ditandai kedaluwarsa. Tolak nilai nonpositif, waktu sumber sesudah hari buku, instrumen di luar katalog, mata uang salah, harga mundur dan respons yang mengubah nilai tanpa mengubah waktu sumber. Respons parsial memperbarui hanya bagian valid. Harga lama disimpan dengan waktu aslinya.

SQLite versi 5 menambahkan `market_feed` dan `market_price`. Kunci mencakup pemilik, sumber dan simbol. Cache dan anggaran dihapus saat demo direset. Catatan yang sudah disetujui tetap ada dalam jurnal, lengkap dengan waktu sumber dan pengambilan. Tidak ada perubahan unit, berat, kas, utang atau biaya perolehan dari pembaruan harga.

Pemeriksaan otomatis berlangsung saat sesi aktif dibuka dengan PIN. Tarik Beranda untuk memeriksa semua sumber atau gunakan tombol di tab untuk satu sumber. Batas internal demo per profil dan per sumber adalah 12 percobaan per hari WIB. Jeda minimum satu menit, batas tunggu empat detik. Kegagalan memicu jeda dua menit lalu berlipat hingga satu jam. Respons kuota menunda satu jam. Permintaan bersamaan berbagi satu operasi. Saat terkunci, pekerjaan tertunda dibatalkan dan hasil terlambat dibuang.

## Evaluasi dokumentasi penyedia

Angka paket adalah temuan saat evaluasi, dapat berubah, dan bukan jaminan untuk Noto. Periksa ulang hak menampilkan, menyimpan, dan mendistribusikan data sebelum integrasi.

- **Zapi untuk IDX.** [Ringkasan saham](https://zapi.ink/api/finance/idx/stock-summary) menyediakan penutupan bertanggal, secara bawaan untuk hari bursa terakhir. Halaman menyebut cache satu menit dan 5 Zap per panggilan dengan jatah gratis 600 Zap per bulan. Lama cache bukan ukuran keterlambatan bursa. Permintaan memerlukan kunci.
- **Zapi untuk emas.** [Buyback Antam](https://zapi.ink/api/finance/antam/buyback) mencantumkan 1 Zap per panggilan. [Penjelasan produk](https://zapi.ink/blog/gold-price-in-rupiah) membedakan buyback per gram, harga jual per batang, dan produk dari merek berbeda. Waktu publikasi dan cakupan denominasi harus dicek di tingkat produk. Jangan mengisi harga merek lain dengan data Antam.
- **Ketentuan Zapi.** [Ketentuan penggunaan](https://zapi.ink/terms) dan [aturan pemakaian](https://zapi.ink/aup) mengharuskan perhatian pada hak sumber. [Kebijakan privasi](https://zapi.ink/privacy) mencakup log IP, endpoint dan waktu akses. Status IDX dan emas di Noto tetap simulasi sampai ada izin penggunaan data yang sesuai dan sarana penyimpanan kunci di sisi server.
- **Twelve Data untuk saham AS.** [Paket individu](https://twelvedata.com/pricing) mencantumkan Basic untuk penggunaan internal tanpa tampilan, dengan 8 kredit per menit dan 800 per hari. Biaya mengikuti bobot endpoint. [Cakupan AS](https://support.twelvedata.com/en/articles/9935903-us-stock-market-data) membedakan data dari sebagian tempat perdagangan dan data penutupan konsolidasi yang terbit setelah tengah malam ET pada hari perdagangan berikutnya. [Ketentuan](https://twelvedata.com/terms) dan [privasi](https://twelvedata.com/privacy) mencakup pemantauan penggunaan dan metadata. Belum ada lisensi tampilan atau proxy untuk Noto.
- **Frankfurter untuk USD/IDR.** [Dokumentasi v2 dan FAQ](https://frankfurter.dev/) serta [cakupan rupiah](https://frankfurter.dev/currencies/idr/) mendukung evaluasi kurs referensi harian tanpa kunci. Tidak ada kuota harian atau bulanan yang dinyatakan, tetapi ada pembatasan penyalahgunaan. Data dapat terlambat atau direvisi. [Lisensi](https://frankfurter.dev/license/) membedakan lisensi perangkat lunak dan ketentuan pemilik kurs. FAQ menyebut Cloudflare dan kemungkinan pencatatan IP untuk permintaan tidak valid. Tidak diaktifkan karena demo hanya memakai data sintetis.

Untuk penggunaan mendatang, jangan kirim profil, saldo, jumlah unit, daftar kepemilikan, ID keping atau riwayat. Adapter demo sekarang hanya menerima hari pembukuan dan sinyal pembatalan. Katalog bersifat tetap bagi semua profil.
