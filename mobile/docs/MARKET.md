# Harga pasar dan kurs · Phase 16.9

## Validasi harga online

- Harga IDX bertanggal Jumat yang masih dikirim Yahoo bisa dipakai hingga Senin WIB. Tanggal sumber tetap Jumat. Mulai Minggu, penanda tersimpan tetap muncul. Mulai Selasa, harga Jumat tidak digunakan untuk penilaian baru. Aturan ini belum memperhitungkan libur bursa tambahan.
- Produk yang hilang dari respons valid terbaru tetap ada di cache sebagai harga lama. Detail, daftar dan grafik emas menandai buyback tersimpan ketika data tidak cocok dengan kutipan terbaru atau layanan gagal. Harga manual tetap mengikuti pilihan pengguna.
- Uji perangkat pada profil percobaan selain Jelajahi Demo. Aktifkan harga online, periksa waktu kutipan saham dan kecocokan merek serta berat emas. Putuskan jaringan, buka kembali setelah cache kedaluwarsa dan periksa harga tersimpan. Pastikan saldo kas tidak berubah.

## Dompet → Aset → Emas

Halaman Emas memakai preferensi harga online per profil yang sama dengan Saham. Saat aktif, hanya katalog emas yang diminta. Noto memeriksa cache saat halaman dibuka dan setiap 15 menit selama terbuka. Cache berlaku 6 jam dengan batas 12 siklus per hari WIB. Menutup halaman atau mengunci sesi menghentikan pemantauan.

Pencocokan otomatis mengharuskan merek serta berat produk sesuai dengan data Galeri 24. Tidak ada penggantian merek. Input harga per gram berlaku untuk satu merek, termasuk merek buatan pengguna. Pilih Otomatis untuk kembali ke harga produk terakhir yang tersedia. Grafik dibentuk dari observasi nyata di jurnal untuk produk terpilih. Periode pendek menggunakan 7 atau 30 hari, periode panjang 183 atau 365 hari. Tanpa dua tanggal harga, grafik menampilkan keterangan.

## Dompet → Aset → Saham

Pada profil Mulai Baru atau Pengaturan Terpandu dengan dukungan internet, aktifkan **Harga online IDX** di halaman Saham. Pilihan memakai preferensi harga profil yang sudah ada. Explore Demo dan varian offline tidak menghubungi penyedia. Halaman lama, harga emas, kurs dan pemantauan target tidak diaktifkan.

- Noto meminta dua kelompok tetap berisi 20 kode IDX saat halaman aktif dibuka, lalu setiap 5 menit. Pemeriksaan berhenti ketika halaman ditutup, aplikasi berpindah ke latar belakang atau profil terkunci. Permintaan aktif dibatalkan. Daftar kode bukan daftar posisi milik pengguna.
- Batas internal IDX online 288 siklus per hari WIB, jeda satu menit saat dibuka kembali, ditambah jeda kegagalan dan kuota dari layanan harga. Hasil sebagian atau kuota dapat menunda siklus satu jam. Waktu di layar mengikuti waktu kutipan sumber. Yahoo dapat terlambat.
- Cache lokal dan catatan penilaian terpisah. Harga terakhir tetap ada saat offline. Harga manual lama dipertahankan. Untuk posisi tanpa harga, nilai estimasi memakai modal dan laba mengambang tidak ditampilkan. Kode di luar katalog tetap dapat dicatat.

## Arsip konfigurasi Phase 16.4

Bagian berikut menjelaskan alur sebelum menu investasi lama dinonaktifkan.

## Harga online opsional

Dari profil uji Mulai Baru atau Pengaturan Terpandu dengan akses internet, buka Harga pasar → IDX atau Emas dan aktifkan **Harga online IDX dan emas**. Satu sakelar mengatur kedua sumber. Explore Demo memakai tanggal tetap dan tetap simulasi. Saham AS dan kurs memakai simulasi atau input manual.

- **IDX** memakai [Yahoo Finance Spark](https://query1.finance.yahoo.com/v7/finance/spark?symbols=BBCA.JK,BBRI.JK&range=5d&interval=1d). Adaptor eksperimental meminta dua kelompok tetap berisi 20 kode per kelompok. Daftar lengkap di [online.ts](../src/data/online.ts). Noto memeriksa simbol .JK, bursa JKT, saham, IDR, harga reguler dan waktu sumber. Endpoint dapat berubah, dibatasi atau terlambat.
- **Emas** memakai [Logam Mulia API](https://github.com/iamutaki/logam-mulia-api) untuk [data Galeri 24](https://logam-mulia-api.iamutaki.workers.dev/api/prices/galeri24). Hanya buyback per keping Antam, UBS atau Galeri24 standar dengan berat yang sama persis. Tanggal sumber memakai hari WIB. Data harian tanpa jam tidak dianggap sebagai harga intraday. Produk Pegadaian, Toko Emas Gadjah, Hartadinata dan varian khusus tetap manual.
- **Valuasi** diperbarui saat membuka PIN, membuka harga pasar, memilih perbarui, atau saat pemeriksaan berkala 15 menit selama profil terbuka. Pemeriksaan memakai cache 1 jam untuk IDX dan 6 jam untuk emas, batas 12 siklus per sumber per hari WIB. Cache online dan simulasi terpisah. Harga yang sudah berumur dua hari kalender ditandai lama. Ketika sumber gagal, nilai terakhir tetap tercatat. Sumber manual yang aktif dipertahankan.
- **Cakupan** hanya untuk evaluasi internal memakai profil serta kepemilikan sintetis. Periksa izin data dan ketentuan penyedia sebelum distribusi. Tidak ada harga langsung yang dijamin atau transaksi ke sekuritas.

## Mode lokal Phase 11

Tanpa opsi online, Noto memakai empat adapter simulasi lokal dan input manual. Bagian berikut mencatat perilaku simulasi dan evaluasi awal penyedia.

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
