# 18H · Audit desain Noto Android

Perbandingan struktur, label, gaya dan interaksi di kode React Native dengan 22 pratinjau yang berlaku. Versi `noto-aktivitas-baru` menggantikan `noto-aktivitas`. Nama acuan di bawah menghilangkan awalan `noto-` dan akhiran `.html`. Tidak ada tangkapan layar Android baru. Kesamaan tampilan di perangkat belum diverifikasi.

## Perubahan 18H.1–18H.3

| Acuan | Implementasi | Hal yang perlu diperiksa di HP |
|---|---|---|
| aktivitas-baru | Activity.tsx menampilkan kartu pemasukan dan pengeluaran, filter cepat, kalender dan daftar per tanggal. Pencarian membuka filter lanjutan. Nominal dan rekening di kanan. | Pastikan nominal panjang tidak terpotong. Coba cari rekening, hapus pencarian, ganti bulan dan kembali dari detail. |
| analisis | Insights.tsx dan PortfolioArt.tsx menampilkan arus kas bersih, tren mingguan atau bulanan, serta diagram komposisi interaktif. Ketuk periode untuk membuka navigasi bulan. Rincian metrik, kesehatan, rekap dan pilihan mata uang tetap tersedia di bawah. | Coba bulan tanpa transaksi, nilai negatif, 3 dan 6 bulan, ketuk batang lalu nama bulan. Pastikan mata menyembunyikan nominal dan Kunci saldo mengakhiri sesi. |
| profil | Panels.tsx menampilkan identitas, edit nama, ringkasan sinkronisasi, keamanan, privasi dan preferensi. Email pada ringkasan disamarkan. Akun dan cadangan tetap dibatasi saat tangkapan layar diizinkan. | Uji saat terkunci, profil lokal, profil Google, gagal sinkron dan font besar. Coba kedua sakelar secara terpisah. |

Kartu Aktivitas mempertahankan nilai pemasukan dan beban bulanan dari jurnal. Filter cepat memilih jenis catatan, sehingga jumlah baris pengeluaran tidak selalu menjelaskan tagihan cicilan bulan ini. Pencarian daftar tetap bisa lintas bulan dan diberi label. Pada Analisis, kas masuk dan kas keluar dipakai untuk menghitung arus bersih. Tren pengeluaran memakai belanja aktual. Beban bulanan tetap menjadi pilihan tersendiri. Jika jumlah kategori negatif atau total tidak positif, tampilkan nilai tanpa diagram persentase.

Samarkan saldo merupakan preferensi profil untuk kartu saldo Beranda. Mengetuk ikon mata menampilkan saldo dalam sesi yang sudah dibuka. Pilihan ini tidak menyamarkan semua transaksi. Kunci saldo tetap tersedia untuk mengunci akses. Penyembunyian nominal di Analisis berlaku pada halaman itu.

## 18H.4 · Pemeriksaan layar lain

| Acuan | Bukti di kode | Temuan atau pengujian lanjutan |
|---|---|---|
| beranda, pintasan | Home, BalanceDeck, Navigation, QuickAdd | **Berbeda.** Beranda memiliki tiga aksi. Pindai tersedia dari pengeluaran. Beranda masih memakai kartu geser dan matahari. Ketuk dan tahan + serta ketuk biasa membuka pemilih. |
| input-rupiah, form-transaksi | Keypad, QuickAdd, Sheet | Angka, 000, hapus, biaya dan tinjauan tersedia. **Berbeda.** Belum ada terbilang rupiah seperti contoh. Periksa fokus input di layar pendek. |
| detail-transaksi | Receipt | Rincian, edit, konfirmasi hapus dan urungkan tersedia. Periksa apakah daftar kembali ke baris yang sama setelah mengubah catatan. |
| scan-bukti | ReceiptPanel | Koreksi penerima, nominal, tanggal, waktu, kategori dan rekening tersedia. VA menunggu pilihan rekening. Duplikat memblokir simpan. Uji dengan contoh sintetis. |
| dompet | Wallet, WalletParts, PortfolioArt | Aset dan kewajiban berdampingan tanpa garis vertikal. Tata letak dapat bertumpuk untuk nominal atau font besar. Cek grafik 7 hari, 30 hari dan 6 bulan. |
| aset-rekening, rekening-target-kredit | Wallet, WalletSheet, CreditForm | Rekening dan investasi terpisah. Ada mutasi, koreksi, target dan alokasi. Target lokal tidak ikut sinkronisasi jurnal. Periksa perubahan sumber tanpa transfer ganda. |
| kewajiban | Credit, CreditForm | Tagihan, progres, pembayaran dan proyeksi tersedia. Periksa cicilan setelah pembayaran parsial dan akses ke pengingat dari Profil. |
| saham | Idx, IdxParts, IdxForm | Filter sekuritas, riwayat dan dividen tersedia. **Berbeda.** Ornamen masih memakai IdxSkyline. Detail emiten menampilkan gabungan sekuritas. |
| emas, emas-koleksi-jual | Bullion, BullionParts, BullionForm | Koleksi, buyback, riwayat dan penjualan per pembelian tersedia. Cek merek khusus, nilai tanpa harga dan penjualan sebagian. |
| transaksi-investasi | IdxForm, BullionForm | Ada biaya, potongan dan hasil bersih. **Berbeda.** Pencatatan saham dan penjualan emas memakai tanggal jurnal hari ini. Tanggal beli emas lama dapat diisi terpisah. |
| anggaran-kalender | WalletSheet, Activity, Reminders | **Berbeda.** Anggaran dibuka dari Beranda, kalender dari Aktivitas, Jumat Berkah dari Pengingat. Belum satu halaman seperti acuan. |
| login-pin | Splash, Welcome, Pin | Slogan dan 5 detik pada peluncuran awal tersedia. Cek kembali dari aplikasi lain sebelum dan sesudah 15 menit. |
| sinkronisasi | GoogleAccount, SyncPanel, ArchivePanel | Status aktual, konflik dan pemulihan tersedia berdasarkan akun. **Berbeda.** Cadangan dibuka di alur sinkronisasi. Tidak ada simulasi yang menulis ke cloud. |
| transaksi-pengingat-akses | Receipt, Settings, Reminders, Pin | Refund, talangan, templat, Jumat Berkah dan lupa PIN tersebar pada menu terkait. Periksa pemisahan profil dan isi notifikasi. |
| status-transisi | Activity, Gate, Receipt, SyncPanel, Sheet | Kondisi kosong, pemuatan, kesalahan, status luring, urungkan dan preferensi gerak tersedia. Kelancaran transisi memerlukan pemeriksaan di HP. |

Prioritas tindak lanjut dari audit adalah menyelaraskan Beranda, memudahkan akses Anggaran dan Kalender, lalu meninjau tanggal investasi sebelum mengubah perilaku jurnal. Audit tidak mengubah alur keuangan tersebut.
