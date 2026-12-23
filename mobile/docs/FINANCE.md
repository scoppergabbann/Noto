# Kontrak perhitungan dan skenario uji

### Phase 16.6 · Pencatatan IDX

- Posisi dikenali dari kode IDX dan identitas sekuritas (ID RDN lama atau nama lokal berawalan `idx:`). Rekening kas opsional terpisah. Perubahan kepemilikan dan settlement disimpan dalam satu peristiwa. Jika tidak memilih rekening, jumlah settlement hanya memengaruhi portofolio. Jika memilih rekening, arus investasi tercatat tepat sekali.
- Kepemilikan awal dan koreksi modal memakai jumlah lot × AVG dalam perseratus rupiah. Koreksi hapus mengosongkan unit dan modal tanpa menghilangkan laba terealisasi, dividen atau riwayat. Transaksi beli dan jual baru tidak menggantikan kutipan pasar.
- Fee beli 15 dan jual 25 per 10.000 rupiah dari nilai bruto. Pembulatan setengah ke atas pada rupiah penuh. Fee beli menambah modal, fee jual mengurangi hasil. Hitung laba penjualan dari modal proporsional sekuritas yang dipilih dan ambil seluruh sisa modal saat posisi ditutup.

### Kompatibilitas jurnal lama

Gunakan ini bersama master prompt. Nilai contoh adalah data sintetis. Setiap blok dimulai dari keadaan baru. Jadikan kasus berikut tes otomatis terhadap fungsi murni dan adapter SQLite. Gunakan waktu yang bisa ditetapkan untuk tes, tanpa mengubah jam perangkat.

## 1 · Makna angka

| Metrik | Dasar perhitungan |
|---|---|
| Cash Balance | Jumlah rekening kas terpilih, tunai dan e-wallet. Tandai eksplisit apakah RDN dihitung di sini. RDN yang muncul di portofolio tetap dihitung sekali dalam total aset |
| Actual Spending | Konsumsi penuh menurut tanggal beli, termasuk kartu. Koreksi dan refund dilacak ke transaksi asal |
| Monthly Expense | Belanja biasa langsung pada tanggal transaksi, belanja cicilan menurut jadwal beban pokok. Tambahkan biaya dan bunga yang diakui satu kali. Usulan dasar Simple Budgeting |
| Cash Flow | Arus kas masuk dan keluar yang terjadi menurut tanggal settlement. Sajikan net dan komponen terpisah. Pisahkan operasi, pembelian/penjualan aset dan pembayaran utang. Transfer internal net nol dalam lingkup yang sama |
| Commitments | Jadwal kewajiban mendatang. Cadangan adalah bagian dari kas, tidak menghapus outstanding |
| Net Worth | Jumlah nilai aset unik dikurangi utang unik tersisa pada tanggal dan mata uang acuan yang konsisten. Tandai valuasi parsial saat harga atau kurs tidak ada |
| Budget Remaining | Limit bulanan dikurangi beban menurut kebijakan anggaran. Pembelian tidak otomatis mengubah limit |
| Available dan Free | Kebijakan sementara pada blok 3. Alokasi virtual tidak membuat uang baru |

Simpan tanggal transaksi, periode tagihan, tanggal jatuh tempo, tanggal beban dan tanggal dibayar secara terpisah bila relevan. Gunakan rentang periode dari awal bulan inklusif sampai awal bulan berikutnya eksklusif pada zona pembukuan. Default demo Asia/Jakarta. Simpan ID, owner, currency, source, reference, waktu, status dan versi. Lindungi perubahan data dengan transaksi atomik, unique key dan validasi kepemilikan. Simpan nilai IDR bulat dalam rupiah dan USD dalam sen sesuai kebutuhan produk. Gunakan desimal presisi untuk kurs, gram dan unit saham. Tentukan pembulatan eksplisit dan uji jumlah akhir.

## 2 · Pembelian kartu lintas bulan

Kas awal Rp20 juta, tanpa aset dan kewajiban lain. Barang konsumsi, 12 × Rp1 juta, tanpa biaya. Cadangan otomatis dibentuk saat periode cicilan dimulai dalam contoh ini. Kebijakan waktu cadangan bisa diatur terpisah dari pengakuan utang. Nilai tabel dalam juta rupiah. Kolom belanja, beban dan keluar adalah dampak kejadian pada hari itu.

| Tanggal dan kejadian | Belanja | Beban | Keluar | Kas akhir | Utang akhir | Cadangan | Net worth |
|---|---:|---:|---:|---:|---:|---:|---:|
| 28 Jan 2027 · beli | 12 | 0 | 0 | 20 | 12 | 0 | 8 |
| 1 Feb · cicilan pertama | 0 | 1 | 0 | 20 | 12 | 1 | 8 |
| 5 Feb · bayar sebagian | 0 | 0 | 0,4 | 19,6 | 11,6 | 0,6 | 8 |
| 8 Feb · bayar sisa | 0 | 0 | 0,6 | 19 | 11 | 0 | 8 |
| 1 Mar · cicilan kedua | 0 | 1 | 0 | 19 | 11 | 1 | 8 |

- Februari harus menampilkan 0 / 1 / 1 untuk tiga metrik pada halaman yang sama. Jangan gabungkan menjadi 2. Maret sebelum dibayar menunjukkan 0 / 1 / 0. Setelah 12 pembayaran tepat waktu, kas Rp8 juta, utang nol. Belanja kumulatif, beban kumulatif dan kas keluar masing-masing Rp12 juta.
- Cetak tagihan hanya mereklasifikasi utang. Jangan menambahkan outstanding, statement dan unbilled sebagai tiga utang. Jadwal yang mengacu ke pembelian kartu tidak boleh membuat akun utang kedua. Cicilan non-kartu memiliki sumber kewajiban sendiri. Pisahkan pokok, bunga dan biaya administrasi.
- Uji Rp1.000.000 dibagi tiga. Contoh kebijakan sisa ke angsuran terakhir menghasilkan Rp333.333, Rp333.333, Rp333.334. Jika pembelian biasa beralih ke cicilan, balik beban awal yang digantikan, pertahankan pembelian satu kali. Uji keterlambatan, pelunasan awal dan reschedule. Jangan mengarang jadwal yang belum diberikan.
- Belanja reguler Rp500.000 dengan cadangan penuh menaikkan belanja, beban dan utang masing-masing Rp500.000. Kas tetap. Pembayaran Rp500.000 melepas cadangan sebesar pembayaran dan menurunkan kas serta utang. Sisa tersedia tidak berkurang lagi.

## 3 · Alokasi hybrid dan saldo

Contoh kas BCA 15, Mandiri 10, GoPay 2, tunai 1 dalam juta rupiah.

| Tujuan | BCA | Mandiri | GoPay | Global | Total |
|---|---:|---:|---:|---:|---:|
| Darurat · terlindungi | 4 | 6 | 0 | 0 | 10 |
| Liburan · terlindungi | 2 | 0 | 1 | 0 | 3 |
| Investasi · terlindungi | 5 | 0 | 0 | 0 | 5 |
| Cadangan kartu · terikat | 0 | 2 | 0 | 0 | 2 |
| Kebutuhan · dapat dipakai | 0 | 0 | 0 | 5 | 5 |

Kas 28, alokasi 25, tanpa alokasi 3. Dana global memakai sisa kapasitas setelah bagian yang terikat rekening. Satu bagian dana hanya boleh punya satu alokasi efektif. Bila sebuah cadangan sudah didanai dari tujuan tertentu, reklasifikasi atau hubungkan ke bagian yang sama. Jangan kurangi dua kali.

**Kebijakan demo, belum final.** Available = 28 − 18 − 2 = 8. Free = 28 − 25 = 3. Tampilkan dua label berbeda. Pisahkan total komitmen wajib dari cadangan yang benar-benar terdanai. Tunjukkan kekurangan bila komitmen belum terdanai. Jangan membuat alokasi fiktif atau mengabaikan defisit.

Uji independen dari tabel awal, dalam juta rupiah.

- Transfer 1 dari BCA ke Mandiri beserta sumber tujuan darurat. Saldo 14 dan 11. Sumber darurat menjadi 3 dan 7. Total dan belanja tetap.
- Realokasi 1 dari Darurat BCA ke Liburan BCA. Dua saldo rekening tetap, total darurat 9, liburan 4.
- Tambah 1 ke dana terlindungi global dari dana bebas. Kas 28, tersedia 7, bebas 2.
- Bayar belanja tunai 0,2 dari kebutuhan. Kas 27,8, kebutuhan 4,8, tersedia 7,8, bebas 3. Limit anggaran tidak berubah.
- Bayar kewajiban yang sepenuhnya dicadangkan 2 dari Mandiri. Kas 26, cadangan 0, tersedia 8, bebas 3. Utang turun 2.
- Tolak alokasi baru 4 dari sisa bebas 3. Jika saldo rekening tidak lagi mendukung alokasi tertentu, tunjukkan selisih saat terbuka dan tawarkan koreksi sumber. Jangan memindahkan dana terlindungi diam-diam.

## 4 · Kasus tambahan

| Kejadian | Bukti yang harus diuji |
|---|---|
| Buka saldo 10 juta, belanja 28 ribu, edit jadi 30 ribu | Kas 9.970.000. Hapus mengembalikan 10 juta, Undo kembali 9.970.000. Saldo awal bukan pendapatan |
| Transfer 1 juta dengan biaya 2.500 | Rekening asal −1.002.500, tujuan +1 juta. Hanya biaya menjadi beban |
| Beli emas 1 juta, nilai buyback 950 ribu | Kas −1 juta, aset +950 ribu, nilai bersih −50 ribu. Konsumsi nol. Penjualan keping yang sama dua kali ditolak |
| Beli saham 2 unit USD10 per unit, jual 1 pada USD12, tanpa biaya dan kurs tetap | Tersisa 1, biaya per unit USD10, hasil penjualan USD12, laba terealisasi USD2. Pisahkan efek kurs dari perubahan harga |
| Split belanja 100 ribu ke dua kategori | Jumlah bagian wajib 100 ribu, total induk tidak dihitung lagi |
| Refund atau reimbursement | Rujuk ID asal, batasi nominal dan cegah retry ganda. Contoh usulan untuk refund 20 ribu dari 100 ribu dalam bulan sama menghasilkan net 80 ribu, bukan gaji. Untuk talangan pisahkan piutang dari konsumsi pribadi. Kebijakan lintas bulan dan refund cicilan perlu dipastikan sebelum diberlakukan riil |
| Penyesuaian 50 ribu dan pergantian bulan | Penyesuaian bertanggal dengan alasan muncul dalam rekonsiliasi, di luar income dan expense. Budget reset, saldo dan utang berlanjut |
| Dua tap, proses mati di tengah tulis, retry, import ulang | Nol atau satu kejadian lengkap per ID. Tidak ada sisi transfer yatim. Pengulangan tidak membuat pembayaran baru |
| Harga hilang, quote lama, kurs tidak tersedia | Tampilkan sumber dan waktu harga terakhir atau status belum tersedia. Jangan hitung harga hilang sebagai nol |

## 5 · Kebijakan demo saham Phase 09 dan 16.3

- Posisi awal IDX memakai aksi `holding` dengan referensi RDN `broker`, jumlah lot bulat positif dan harga rata-rata per lembar dalam seperseratus rupiah. Modal rupiah sama dengan jumlah lot dikali harga rata-rata dalam seperseratus rupiah karena satu lot berisi 100 lembar. Hanya satu posisi awal per kode dan RDN, sebelum transaksi pertama. Saldo RDN, pendapatan, belanja dan arus investasi tidak berubah. Pembelian tambahan memakai aksi `buy`.
- Selama belum ada harga acuan, nilai posisi mengikuti modal dan ditandai `priced: false`. Tampilan menyembunyikan laba posisi tersebut. Pencatatan modal tidak membuat titik harga, memperbarui target, atau mengganti harga lintas sekuritas. Jika harga tersedia, laba terbuka dihitung terhadap modal tersisa masing-masing RDN.

- Satu RDN merepresentasikan satu rekening broker per mata uang. IDX memakai rupiah dan US memakai sen secara internal. Satu lot IDX berisi 100 lembar. Satu unit AS adalah satu saham dan dapat dibagi sampai enam angka desimal. Identitas posisi menggabungkan pasar, kode dan RDN dalam buku pemilik. Harga terakhir pada pasar dan kode yang sama berlaku lintas broker.
- Untuk demo, tanggal transaksi juga merupakan tanggal settlement. Debit pembelian termasuk biaya dan pajak. Kredit penjualan atau dividen sudah dikurangi biaya dan pajak. Arus investasi menjadi bagian arus kas, terpisah dari belanja, beban bulanan dan gaji. RDN berada dalam kas, sehingga nilai saham dihitung tanpa menambahkan RDN lagi. Dana tujuan investasi tidak otomatis menjadi pembelian.
- Modal berbobot per posisi mencakup biaya pembelian. Bagian modal yang dilepas mengikuti rasio unit terjual terhadap unit sebelum jual. Penjualan terakhir melepas seluruh sisa modal. Perkalian dan pembagian memakai bilangan bulat presisi tinggi, dibulatkan ke satuan uang terdekat dengan setengah naik. Pemecahan maju N banding satu menambah unit seluruh broker pada instrumen itu, mempertahankan modal total, menyesuaikan harga historis dan target, dan tidak menggerakkan kas.
- Kurs disimpan dalam 0,01 rupiah per dolar. Dampak kurs terealisasi membandingkan modal terjual pada kurs jual dengan bagian modal rupiah historis yang dilepas. Dampak belum terealisasi membandingkan sisa modal pada kurs terbaru dengan sisa modal rupiah historis. Laba harga ditampilkan dalam mata uang pasar. Konversi posisi USD hanya informasi di Saham. Saldo Wallet dipisahkan menurut mata uang.
- Gunakan harga transaksi atau harga manual terakhir sampai tanggal laporan. Kurs terakhir berlaku untuk semua posisi USD. Kurs wajib untuk transaksi dan harga AS. Tidak ada harga fiktif bagi saham yang baru dipantau. Perbandingan harga per saham dengan IHSG atau S&P 500 memakai dua titik tanggal yang sama dalam mata uang pasar, disesuaikan untuk pemecahan, tanpa dividen, biaya atau pengaruh kurs. Gunakan nilai indeks harga, tanpa reinvestasi dividen. Data manual bukan harga langsung.

## 6 · Emas batangan Phase 16.7

- Satu kartu mewakili satu perolehan dengan satu merek, berat per keping dalam mg dan jumlah keping bulat positif. Entri lama tanpa jumlah tetap satu keping. Tanggal pembelian bersifat informatif. Periode kas mengikuti tanggal pencatatan.
- Emas lama dan beli baru tanpa rekening memakai `opening` tanpa mutasi kas. Pembelian baru tanpa rekening ditandai `independent`. Memilih rekening mengurangi saldo sekali. Biaya perolehan total tetap dipertahankan ketika berpindah mode input.
- Harga manual `rate` berlaku per gram untuk semua gramasi merek tersebut. Nilai 0 pada peristiwa pengaturan berarti kembali ke acuan produk. Harga yang kosong menghasilkan nilai parsial. Acuan per keping dikalikan jumlah keping, sedangkan harga per gram dikalikan berat total lalu dibulatkan ke rupiah.
- Penjualan sebagian mengurangi modal proporsional kartu, pembulatan setengah ke atas. Penjualan terakhir menghabiskan sisa modal. Hanya hasil bersih dengan rekening tujuan yang masuk ke kas. Koreksi dan hapus menjaga seluruh mutasi lama, laba terealisasi dan kartu lain.
- Nomor sertifikat dan foto disimpan di luar jurnal. Lihat PRIVACY.md.

### Arsip aturan emas Phase 10 dan 16.2

- Satu keping memakai ID entri perolehan di buku pemilik. Aksi `buy` mencatat pembelian dan `opening` mencatat emas yang sudah dimiliki. Denominasi adalah berat keping dalam miligram bulat, maksimal tiga angka desimal saat mengisi gram. Produk dibedakan berdasarkan merek dan denominasi. Demo menggunakan IDR, dengan tanggal transaksi sebagai tanggal perpindahan kas.
- Entri emas `opening` tidak memiliki rekening. Nominal kas selalu nol dan modal historis opsional disimpan sebagai `cost` positif dalam rupiah. Tanggal pencatatan menjadi awal kepemilikan dalam buku. Entri muncul di Riwayat Emas tanpa memengaruhi Aktivitas kas, anggaran, pendapatan maupun arus investasi.
- Bila modal tidak diketahui, modal serta laba keping dan agregat terkait tetap `null`. Buyback yang tersedia tetap masuk ke aset sekali. Setelah keping dijual, hasil bersih masuk ke rekening meski laba terealisasi belum diketahui. Pegadaian dan Galeri24 memakai harga terpisah.
- Kas pembelian berkurang sebesar harga beli ditambah ongkos. Hanya keping yang dirujuk oleh penjualan yang dikeluarkan dari persediaan. Laba terealisasi adalah harga jual aktual dikurangi biaya penjualan dan seluruh biaya perolehan keping itu. Arus kas investasi terpisah dari konsumsi dan beban bulanan. Transaksi penjualan kedua, rujukan pemilik lain dan penjualan sebelum beli ditolak.
- Harga buyback manual berlaku mulai tanggal pencatatan harga. Pada tanggal yang sama, input terakhir untuk produk itu dipakai. Riwayat tetap menyimpan semua input. Harga per gram dikalikan berat dalam mg lalu dibagi 1.000 dengan pembulatan setengah ke atas ke rupiah terdekat. Harga per keping digunakan langsung. Grafik membandingkan harga per keping untuk satu produk.
- Tanpa harga, berat, modal dan ID tetap ada. Nilai dan laba belum terealisasi untuk kelompok yang belum lengkap menjadi `null`. Aset dan kekayaan bersih hanya mencakup bagian yang sudah dihargai, dengan `partialValuation` aktif. Tren kekayaan bersih tidak membandingkan periode dengan titik parsial. Target gram tidak menggerakkan kas.

## 7 · Prioritas harga dan kurs Phase 11

Pemeriksaan harga lokal mengisi cache terpisah dari jurnal. Konfirmasi pengguna menyimpan satu observasi bertanggal. Harga manual aktif tidak dapat diganti lewat konfirmasi harga simulasi. Harga yang hilang tidak menghasilkan nilai nol. Harga demo AS hanya mengubah harga saham. Kurs manual USD/IDR diterapkan ke valuasi posisi USD dan tidak ditimpa kurs transaksi berikutnya. Kurs transaksi tetap menentukan modal historis dan laba kurs terealisasi. Pembaruan nilai tidak mengubah unit saham, berat, kas, belanja atau arus transaksi. Rincian ada di [MARKET.md](MARKET.md).

## Analisis dan snapshot lokal · Phase 12

- Untuk setiap mata uang, ambil data sampai tanggal buku atau akhir bulan terpilih, mana yang lebih awal. Riwayat dimulai dari kejadian pertama selain kurs. Tanggal pertama ini hanya petunjuk cakupan data yang tercatat. Bulan sebelum riwayat tidak diisi nilai nol. Noto Wrapped memakai tahun kalender sampai tanggal buku dan hanya memuat bulan dengan riwayat.
- Tiga perspektif berasal dari `summarize`. Setiap komponen mencatat ID sumber, tanggal efektif, metrik, kategori atau jenis pergerakan, dan nominal bertanda. Pengeluaran dibagi menurut kategori tanpa menghitung induk dua kali. Anggaran tetap menggunakan agregasi induk di Wallet. Jadwal cicilan dapat merujuk pembelian bulan sebelumnya. Refund demo tetap terbatas pada bulan pembelian sesuai kebijakan yang ada.
- Asumsi demo untuk rasio tabungan adalah (pendapatan − beban bulanan) ÷ pendapatan. Pendapatan hanya mencakup entri pemasukan. Rasio tahunan menggunakan total tahun berjalan. Rasio utang adalah utang ÷ aset. Pembagi nonpositif atau nilai aset parsial untuk rasio utang menghasilkan tanda pisah. Kas bersih adalah kas masuk dikurangi kas keluar.
- Tandai arus kas negatif, beban kategori melebihi limit, pokok yang belum dibayar setelah jatuh tempo, atau kekurangan cadangan wajib. Proyeksi menghitung sisa pokok per bulan jatuh tempo sejak tanggal laporan, dengan tunggakan terpisah.
- Snapshot SQLite v6 menyimpan satu hasil per pemilik, bulan dan mata uang setelah pemeriksaan PIN. Laporan langsung selalu dibentuk dari jurnal aktif. Bandingkan isi hasil tersimpan dengan laporan terkini untuk menandai perubahan. Perbarui dalam satu transaksi dan hapus saat reset demo. `monthlyInsights` dan `annualInsights` menghasilkan data yang bisa diserialisasi untuk Phase 14. Belum ada ekspor berkas.

## Jadwal dan pencatatan · Phase 13

- Jadwal harian dan mingguan mengikuti tanggal kalender buku Asia/Jakarta. Jadwal bulanan mempertahankan tanggal awal 29–31 dan menggunakan hari terakhir untuk bulan pendek. Menunda satu jam memakai waktu absolut tanpa menggeser tanggal transaksi. Mengubah nominal tidak memundurkan tanggal berikutnya.
- Pemberitahuan perangkat hanya membuka gerbang PIN. Setelah pemberian akses, pemeriksaan mengurutkan jadwal otomatis dari yang terlama dan memproses maksimal 60 langkah tiap kali. Periksa kembali bila masih tertinggal. Mode konfirmasi memproses satu tanggal per keputusan. Biaya langganan dicatat sebagai pengeluaran biasa. Tidak ada instruksi bank atau pelunasan utang otomatis.
- Kunci unik SQLite terdiri dari pemilik, ID aturan dan tanggal jatuh tempo. ID kejadian berulang stabil. Catatan jurnal, hasil tiap kejadian dan tanggal berikutnya disimpan dalam satu transaksi. Versi lama ditolak. Pembalikan di Aktivitas tidak menghidupkan kembali jadwal yang sudah diproses.
- Kecocokan manual memakai jenis, rekening, mata uang, nominal dan tanggal. Untuk bulanan, periksa juga bulan yang sama atau selisih hingga tiga hari dengan nama sama. Mingguan memakai selisih tiga hari. Kemiripan menunda pencatatan otomatis untuk ditinjau. Nominal atau rekening berbeda tidak otomatis dianggap sama. Entri manual baru yang identik dengan jadwal tercatat pada tanggal yang sama dan nama kosong atau sama ditolak. Batas ini dapat menangkap transaksi lain yang kebetulan sama.
- Saldo rekening tidak mencukupi atau rekening nonaktif menahan pencatatan. Rekap privat menghitung kas keluar dan masuk untuk hari ini, tujuh hari terakhir atau bulan berjalan dari rincian settlement. Riwayat sebagian diberi tanda. Anggaran mencapai batas saat sisa nol atau negatif, dan target saham saat harga terakhir per unit mencapai atau melampaui target aktif.

## Phase 14 · Pertukaran dan pemulihan

Impor pemasukan atau pengeluaran memetakan IDR ke rupiah bulat dan USD ke sen dari desimal bertitik. Rekening harus cocok tepat satu kali dengan mata uang dan sudah dibuka pada tanggal transaksi. Tanggal, jenis, mata uang, nilai, rekening, kategori dan merchant membentuk identitas impor. Baris identik dilewati, termasuk setelah revisi jurnal impor. Dua transaksi sah yang identik memerlukan pemeriksaan manual. Seluruh batch dibatalkan jika validasi atau penulisan gagal.

Ekspor mengambil total dan baris kontribusi dari monthlyInsights. Satu transaksi dapat membentuk lebih dari satu metrik. Jangan menjumlahkan seluruh baris apa adanya. Angka panjang di Excel disimpan sebagai teks bila melebihi presisi 15 digit. Pemulihan membandingkan kas pada tanggal buku sumber dan memeriksa proyeksi pada tanggal tujuan. Hari buku tidak dimundurkan ke sebelum tanggal backup.
