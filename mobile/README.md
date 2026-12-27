# Noto Demo untuk Android

Phase 15 menambahkan pemindaian struk, widget dan pintasan Quick Add. Gunakan data fiktif dan PIN uji khusus. SQLite di Expo Go tetap tanpa enkripsi. Build development native mewajibkan SQLCipher dan memakai database terpisah. Aplikasi tidak terhubung ke akun nyata.

Ketuk atau tahan **+** untuk memilih jenis transaksi. Setelah membuka saldo dalam IDR, pilih **Investasi → Saham** atau **Investasi → Emas**. Saat terkunci hanya pemasukan dan pengeluaran yang bisa disimpan. Setelah membuka dengan PIN, transfer, alokasi, saham, emas fisik dan pembayaran utang tersedia. Ketuk avatar N untuk mengganti bahasa dan mata uang input. Setelah unlock, pilihan disimpan per profil. Masukkan USD dalam sen pada formulir rekening biasa, atau dalam dolar pada formulir Saham dan penambahan broker dari Saham. Saldo Beranda hanya menjumlahkan rekening IDR.

## APK internal offline · Phase 16

**Noto** versi internal memakai paket `com.scoppergabbann.noto.internal`, skema `noto-internal`, penyimpanan terpisah dan data sintetis. APK ini untuk pengujian lokal. Pakai PIN uji baru. Jangan masukkan akun asli, struk asli atau backup pribadi.

Jika APK sudah tersedia, lakukan langkah berikut dari folder `mobile`. Cocokkan SHA-256 dengan nilai yang diberikan bersama APK. Pakai perangkat uji yang belum memiliki paket internal untuk pengujian instalasi bersih.

```powershell
Get-FileHash .\dist\internal\Noto-Internal.apk -Algorithm SHA256
adb devices
adb install .\dist\internal\Noto-Internal.apk
```

Bila ada beberapa perangkat, gunakan `adb -s SERIAL install .\dist\internal\Noto-Internal.apk` dengan serial perangkat uji. Jika paket sudah ada, jangan menghapus data atau aplikasi pemilik. Untuk uji tanpa komputer, salin APK ke HP uji dan buka dari pengelola file.

1. Putuskan USB, aktifkan mode pesawat dan pastikan Wi-Fi mati. Buka Noto dari launcher. Pastikan aplikasi mencapai Welcome tanpa Metro.
2. Pilih **Explore Demo**. Buat PIN uji. Lihat status SQLCipher di profil, lalu coba satu transaksi. Tutup aplikasi dan buka lagi. Periksa penguncian sejak layar pertama dan kecocokan saldo setelah PIN.
3. Coba widget, pintasan, recent apps, kamera ditolak, pemilihan gambar uji, impor ulang, backup lalu pemulihan pada profil uji berbeda. Gunakan bahasa EN dan ID, teks besar serta TalkBack. Coba gulir Activity setelah impor banyak transaksi.
4. Catat model, versi Android, waktu buka, respons gulir, crash, perilaku izin, dan apakah gambar atau angka terlihat saat terkunci. Jangan bagikan PIN, kunci atau data pribadi.

Untuk membuat ulang APK dari Windows gunakan PowerShell 7, JDK Android Studio, Android SDK 37 dengan Build Tools 37.0.0, Node dan npm. Dari `mobile` jalankan `pwsh -NoProfile -File .\scripts\build-internal.ps1`. Skrip membuat salinan sumber terbatas di direktori sementara, memasang dependensi dari lockfile dan memakai penandatanganan uji template Expo secara lokal. Unduhan dependensi dan alat build memerlukan internet jika cache belum lengkap. Skrip tidak memasang aplikasi ke perangkat dan tidak mengubah proyek Android development. Hasil yang lolos pemeriksaan tersimpan di `dist/internal/`. Jalankan ulang pemeriksaan dengan `pwsh -NoProfile -File .\scripts\verify-internal.ps1 -Apk .\dist\internal\Noto-Internal.apk`. Untuk APK HP ARM64 saja, tambahkan `-Architectures arm64-v8a` saat build dan verifikasi.

## Membuka layar di HP

Gunakan PowerShell di Windows dari dalam repository Noto. Perintah di bawah mencari folder proyek melalui Git agar bisa dipakai di komputer lain. Untuk clone baru, jalankan `npm.cmd ci` sekali dari folder `mobile` sebelum memulai Metro.

```powershell
Set-Location -LiteralPath (Join-Path (git rev-parse --show-toplevel) 'mobile')
npm.cmd start -- --go --clear
```

Hubungkan HP Android dan komputer ke Wi-Fi yang sama. Buka Expo Go yang mendukung SDK 58, pilih pemindai QR dan pindai kode dari terminal. Biarkan Metro berjalan selama pengujian. Tekan Ctrl+C untuk berhenti. Jika Metro dijalankan tanpa akses internet, gunakan `npm.cmd start -- --go --offline` dengan jaringan lokal yang bisa menjangkau komputer.

Jika ikon roda gigi Expo Go menutupi avatar N, ketuk roda gigi, matikan **Tools button** di menu pengembang, lalu tutup menu. Ketuk N untuk membuka profil. Menu pengembang tetap bisa dibuka dengan menggoyangkan HP. [Panduan Expo](https://docs.expo.dev/tutorial/create-your-first-app/)

## Screenshot untuk melaporkan bug

1. Buka profil uji dengan PIN, ketuk avatar **N** di Beranda, lalu aktifkan **Izinkan screenshot** atau **Allow screenshots**. Tunggu status **Aktif** atau **On**. Tutup panel dan ulangi langkah yang memicu bug.
2. Ambil screenshot dengan kontrol Android. Selama izin aktif, perekaman layar juga dapat menangkap saldo dan riwayat. Periksa gambar sebelum membagikannya. Hindari PIN dan informasi pribadi.
3. Matikan sakelar di Profil. Coba lagi untuk memeriksa bahwa screenshot diblokir. Ulangi setelah mengunci Noto dan setelah berganti aplikasi. Izin tidak disimpan. Kebijakan perangkat kantor bisa tetap melarang screenshot.

## Mencoba Phase 15

**Di Expo Go** buka Explore Demo dengan PIN, matikan izin screenshot lalu ketuk **+ → ikon pindai di sebelah Pengeluaran → Coba struk contoh**. Contoh memakai teks sintetis. Ubah merchant atau tanggal dan periksa rekening. Hanya tombol **Konfirmasi pengeluaran** yang mencatat transaksi. Coba lagi dengan data yang sama untuk melihat peringatan duplikat. Jika ada transaksi sah yang identik, periksa Aktivitas sebelum memakai jalur manual.

**Di build development Android** gunakan perangkat uji atau emulator. Aktifkan SDK dan JDK Android Studio di PowerShell sesuai instalasi. Jalankan dari `mobile`. Tutup Metro versi lama bila ingin memulai Metro baru.

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
adb devices
npm.cmd run android
```

- Buka profil dengan PIN → **+ → Pindai struk**. Gunakan foto uji atau pilih satu gambar lokal. Kamera hanya meminta izin saat dipilih. Galeri memakai pemilih dokumen sistem tanpa izin seluruh koleksi. Saat kembali, masukkan PIN jika sesi 15 menit sudah berakhir. Jika akses ditolak atau gambar tidak terbaca, pilih **Isi manual**.
- Untuk gambar uji gunakan nama toko pada baris pertama, tanggal ISO seperti `2027-01-18` dan baris `Total Rp 28.000`. Periksa hasil OCR. Untuk tanggal atau total yang meragukan, isikan bagian yang kosong. USD memakai satuan dolar dan maksimal dua desimal pada layar struk.
- Tahan ikon Noto Demo untuk memilih **Pengeluaran** atau **Pemasukan**. Tahan area kosong layar utama → Widget → Noto untuk memasang widget. Bahasa pintasan mengikuti perangkat. Keduanya membuka formulir kosong tanpa saldo. Setelah keluar dari profil, keduanya kembali ke layar awal.
- Modul lokal `modules/noto-tools` memakai CameraX dan model Latin ML Kit yang dibundel hanya pada varian debug. Perubahan Kotlin atau XML memerlukan build ulang. Data Expo Go dan build native terpisah. Hanya gunakan data sintetis.

## Mencoba Phase 14

1. Buka Explore Demo dengan PIN. Ketuk **N → Profil dan kategori**. Coba ubah nama kategori dan ikon. Buka **Diarsipkan** untuk menampilkan kembali kategori. Riwayat tetap memakai kode yang sama.
2. Nonaktifkan izin screenshot. Ketuk **N → Backup, impor dan ekspor → Buat backup terenkripsi**. Konfirmasi PIN, catat kunci pemulihan 64 karakter di tempat terpisah lalu simpan file `.noto`. Kunci hilang dari tampilan saat keluar. Setiap backup punya kunci sendiri.
3. Untuk simulasi kehilangan perangkat atau PIN, gunakan profil uji lain dengan PIN miliknya. Cadangkan profil tujuan dulu. Pilih **Pulihkan backup**, pilih file, buka lagi dengan PIN jika Android mengunci aplikasi, lalu masukkan kunci pemulihan. Periksa tanggal, jumlah transaksi, kas per mata uang dan jumlah lampiran. Konfirmasi penggantian dengan PIN tujuan. Jadwal kembali ke mode konfirmasi dan notifikasi perlu diaktifkan ulang. Tanpa file beserta kuncinya, isi backup tidak dapat dipulihkan. PIN lama tidak dipindahkan.
4. Coba **Impor CSV atau Excel** dengan contoh berikut pada Explore Demo. Cocokkan kolom, periksa pratinjau dan masukkan PIN. Impor kedua seharusnya melewati kedua baris.

```csv
date,kind,currency,amount,account,category,merchant
2027-01-18,expense,IDR,71000,Bank A,food,Juice
2027-01-18,income,USD,1.25,USD,salary,Demo
```

Format yang didukung adalah CSV UTF-8 dan XLSX sederhana dengan `sheet1.xml`, maksimal 500 baris data, 26 kolom dan 2 MB. Gunakan tanggal ISO, kode kategori asli, nama atau ID rekening aktif dan nilai positif tanpa pemisah ribuan. Kolom merchant opsional. Koreksi semua kesalahan sebelum mengimpor.

Ekspor Excel/PDF berisi total dan rincian pembentuk metrik bulan berjalan dalam mata uang pilihan. Penerima dapat membaca isi file. Gunakan gambar JPEG atau PNG sintetis hingga 512.000 byte untuk lampiran. Entri emas tidak menerima lampiran.

Untuk pengujian SQLCipher gunakan build development baru dari `mobile/` dengan JDK, SDK Android dan perangkat uji. Jalankan `npx.cmd expo run:android` pada checkout khusus build. Periksa versi di menu file. Jangan pindahkan database Expo Go secara langsung. Gunakan backup uji untuk mencoba pemulihan.

## Mencoba Pengingat di Phase 13

Gunakan `npm.cmd ci` dari `mobile/` setelah mengambil perubahan ini di komputer lain. Mulai ulang Metro dengan `npm.cmd start -- --go --clear`. Jika runtime Expo Go tidak menyediakan notifikasi lokal, periksa jadwal di aplikasi. Pengujian notifikasi sistem perlu perangkat Android dengan modul native yang sesuai.

1. Buka PIN, ketuk **N → Pengingat → Jadwal baru**. Di Explore Demo, pilih tanggal 2027-01-31 untuk mencoba jadwal yang sudah jatuh tempo. Gunakan profil Guided Setup untuk tanggal berjalan.
2. Isi nama, jenis, mata uang, nominal, rekening dan frekuensi. USD dimasukkan dalam sen. Mode **Konfirmasi** menunggu **Catat sekarang**. **Otomatis** meminta konfirmasi saat menyimpan dan dapat langsung mencatat tanggal yang terlewat. Transaksi berulang terbatas pada pemasukan atau pengeluaran biasa. Pembayaran kartu tetap melalui detail utang.
3. Gunakan **Periksa sekarang** setelah offline. Bila transaksi serupa muncul, periksa detail lalu pilih **Pakai transaksi yang ada** atau **Lewati tanggal ini** bila sudah diselesaikan. Untuk menunda satu jam pilih **Tunda 1 jam**. Pembatalan jadwal mempertahankan riwayat.
4. Di **Notifikasi**, pilih jenis pengingat, lalu izinkan notifikasi perangkat bila diminta. Semua pilihan mati saat awal. Ketuk notifikasi untuk membuka PIN dan melihat ringkasan. Jika izin diblokir, pengingat di aplikasi dan pencatatan berulang tetap bekerja.
5. Pengingat memakai WIB pukul 09.00. Rekap memakai pukul 20.00 setiap hari, hari Minggu atau hari terakhir bulan. Waktu yang sama digabung. Kondisi anggaran dan target saham diperiksa dari jurnal dan harga terakhir yang sudah diterapkan. Tanggal Explore Demo tetap, sehingga jadwal OS untuk tagihan memakai selisih hari dari tanggal buku. Rekap perangkat memakai kalender WIB berjalan.

Antrean dibuat hingga 31 hari ke depan dan disesuaikan setelah buka PIN atau pembaruan data. Android bisa menunda notifikasi. Status terjadwal hanya berarti permintaan diterima perangkat. Jika berpindah perangkat, periksa izin lagi. Data demo dan jadwal tidak disinkronkan antarperangkat.

## Mencoba Analisis di Phase 12

1. Buka PIN, pilih **Analisis** atau **Insights**. Atur bulan dengan panah dan ganti IDR atau USD di atas. Pada profil demo baru Januari 2027, belanja dan beban masing-masing Rp350.000. Arus kas bersih Rp0 karena kas masuk dan keluar sama besar.
2. Ketuk **Belanja Aktual**, **Beban Bulanan** atau **Arus Kas** untuk mengganti grafik. Ketuk kategori atau tanggal di **Kalender**, lalu buka transaksi penyusun. Untuk cicilan, tanggal beban bisa berbeda dari tanggal pembelian. Filter detail mempertahankan angka sebulan penuh di bagian atas.
3. Di **Belanja**, periksa pemakaian anggaran berdasarkan beban bulanan. Buka **Kesehatan** untuk tren, rasio, utang, proyeksi 12 bulan dan investasi. Detail rekening dan posisi investasi mengikuti keadaan dompet terkini.
4. Gulir ke **Rekap bulanan** lalu pilih **Simpan snapshot**. Ubah nominal transaksi lama lewat Aktivitas, kembali ke rekap dan pilih **Perbarui snapshot**. Simpan ulang hanya jika hasil sudah sesuai. **Noto Wrapped** mengikuti tahun dari bulan terpilih. Riwayat yang belum setahun diberi penanda.
5. Tekan ikon mata untuk mengunci kembali. Grafik dan detail baru dapat dibuka setelah memasukkan PIN.

## Mencoba harga pasar di Phase 11

1. Buka PIN demo dan pilih **Beranda → Investasi → Harga pasar**. Dalam bahasa Inggris, pilih **Home → Investments → Market prices**. Menu yang sama tersedia di Saham dan Emas fisik.
2. Pilih **IDX**, **US**, **Emas** atau **USD/IDR**. Lihat harga yang dipakai, waktu harga simulasi, waktu pengambilan dan jumlah pemeriksaan hari ini. Saat awal sesi, cache diperiksa otomatis. Jeda minimal satu menit berlaku juga untuk tombol **Perbarui harga**. Tarik Beranda untuk memeriksa semua sumber.
3. Tambah saham pantauan IDX `SYNT` atau emas Antam 1 gram tanpa harga manual. Buka sumber yang sesuai. Bandingkan nilai lama dan harga demo, ketuk **Tinjau harga demo**, lalu **Pakai harga demo**. Perubahan hanya berlaku untuk produk itu. Untuk mencoba kurs tanpa saham, buka **USD/IDR → Kurs manual** dan isi `16000,50`.
4. Setelah harga manual tersimpan, pembaruan cache tidak menimpanya. Simbol atau berat di luar katalog memerlukan input manual. Angka demo bersifat tetap, sehingga waktu pengambilan dapat berubah tanpa perubahan nominal.

Lihat [sumber, pembatasan, dan evaluasi dokumentasi penyedia](docs/MARKET.md). Versi skema SQLite kini 5. Gunakan profil uji terpisah untuk membandingkan versi aplikasi yang lebih lama.

## Mencoba emas fisik di Phase 10

1. Buka PIN demo. Pilih **Dompet → Aset → Emas fisik** dalam IDR, atau ketuk **Emas fisik** di Beranda. Tahan **+ → Investasi → Emas · IDR** untuk langsung mencatat satu pembelian.
2. Pilih **Tambah keping**, merek Antam, berat `1` gram, harga `990000`, biaya `10000` dan rekening kas yang cukup. Tinjau dampak lalu simpan. Catat keping kedua dengan merek, berat dan biaya yang sama, tetapi harga `1090000`. Tab **Keping** menampilkan dua ID dan dua harga perolehan. Sebelum harga buyback dicatat, berat dan biaya tetap terlihat. Total kekayaan bersih diberi tanda nilai sebagian.
3. Di ringkasan atau detail keping, pilih **Catat harga buyback → Per keping** dan isi `950000`. Kedua keping bernilai Rp1.900.000 secara keseluruhan. Catat harga bertanggal lain untuk melihat tren. Untuk produk 0,5 gram, harga per gram Rp1.900.000 setara dengan harga per keping Rp950.000.
4. Buka keping dengan harga perolehan Rp1.100.000. Pilih **Jual keping ini**, masukkan harga jual `1200000` dan biaya `5000`. Laba Rp95.000, hasil bersih Rp1.195.000 dan tersisa satu keping bermodal Rp1.000.000. Coba buka transaksi dari Aktivitas. Tidak ada tombol jual pada keping yang sudah terjual.
5. Ketuk **Target berat** dan isi `10` gram. Progres sekarang 10%. Kunci ulang saldo untuk memeriksa bahwa seluruh detail emas menghilang. Data lokasi dan sertifikat tidak dapat dimasukkan.

## Mencoba saham di Phase 09

1. Buka PIN. Pilih **Dompet → Aset → Saham** atau bagian **Investasi** di Beranda. Tahan **+ → Investasi** untuk langsung mencatat. Pilih **US · USD** lalu **Tambah rekening broker**. Gunakan nama contoh dan saldo awal `50` dolar. Gunakan satu RDN per broker dan mata uang. RDN masuk saldo kas satu kali.
2. Ketuk **Tambah catatan → Beli**. Isikan kode contoh `SYNT`, jumlah `2`, harga per saham `10` dan kurs `15000`. Kosongkan biaya dan pajak. Ketuk **Tinjau dampak → Simpan catatan**. RDN kini US$30, saham US$20. Tidak ada pesanan yang dikirim.
3. Di detail, pilih **Tambah catatan → Jual**, masukkan `1` lembar seharga `12` dan kurs yang sama. RDN menjadi US$42. Sisa satu saham bernilai US$12, masing-masing laba terealisasi dan belum terealisasi US$2. Ketuk transaksi di Aktivitas untuk membuka kembali detailnya. Di **Harga manual**, coba harga `12` dan kurs `16000`. Dampak kurs untuk sisa posisi menjadi Rp10.000. Beranda tetap hanya menjumlahkan IDR.
4. Coba **Dividen**, **Pemecahan saham**, **Jurnal** atau **Pantau saham** untuk sektor dan target. Untuk menguji pembanding dengan data sintetis, gunakan saham pantauan lain. Isi harga manual beserta nilai indeks pada dua tanggal berbeda, misalnya 24 dan 31 Januari 2027 pada profil demo. Pilih **7H**. Tanggal akhir mengikuti harga terakhir. Jika data awal atau akhir tidak berpasangan, grafik tidak mengarang imbal hasil.
5. Untuk IDX, buat RDN IDR terpisah. Satu lot setara 100 lembar. Transaksi juga menerima lembar utuh. Coba membeli satu lot seharga Rp1.000 per lembar dengan saldo Rp500.000. Saldo RDN menjadi Rp400.000 tanpa biaya. Menjual dua lot dari posisi ini harus ditolak.

## Mencoba kartu dan cicilan di Phase 08

- **Dompet → Utang → Tambah pembelian atau cicilan**. Pada Explore Demo, coba kartu fiktif dengan empat digit terakhir 0578, limit Rp15 juta, tanggal cetak 10 dan jatuh tempo 25. Pilih Cicilan, isi nama dan Rp12 juta. Gunakan 12 bulan mulai 2027-02-01. Tinjau dampak, lalu konfirmasi. Saldo awal kartu demo Rp2 juta tetap tercatat terpisah. Pembelian baru menambah utang Rp12 juta satu kali tanpa mengubah kas. Ketuk kartu untuk memeriksa sisa limit Rp3 juta.
- Ketuk **Proyeksi 12 bulan** dan pilih Februari. Rincian memisahkan setiap kewajiban, termasuk tagihan lama. Explore Demo menggunakan tanggal tetap 2027-01-31. Gunakan profil uji Guided Setup jika memerlukan tanggal berjalan.
- **Tahan + → Bayar kartu**. Pilih kewajiban, rekening, pokok dan tanggal. Masukkan biaya atau bunga hanya jika dibayar. Tinjau kas, cadangan dan utang sebelum mengonfirmasi. Cek kembali Aktivitas dan riwayat pembayaran di Dompet. Untuk pelunasan awal, pilih Lunasi sisa pokok.
- Coba KPR, kendaraan, PayLater atau utang lain dengan jadwal bulanan. Pada mode Manual, buka detail pembelian dan pilih Alokasikan dana. Nominal yang dicadangkan tetap bagian dari kas. Pembayaran melepaskan cadangan pembelian yang dipilih.
- Nomor kartu lengkap dan CVV tidak diperlukan. Untuk demo, empat digit terakhir harus unik per mata uang. Data kartu baru tercatat bersama pembelian pertamanya. Cicilan memakai pembagian pokok merata dengan sisa di akhir. Proyeksi hanya mencakup pokok yang belum dibayar.

## Mencoba Dompet di Phase 07

Gunakan **Explore Demo** dan PIN uji. Contoh angka di bawah memakai profil demo baru pada Januari 2027. Bila data sudah berubah, periksa selisih terhadap saldo saat ini. Pertahankan profil yang sudah ada.

1. Buka **Dompet → Ringkasan**. Pada profil baru, aset Rp28 juta, utang Rp2 juta dan kekayaan bersih Rp26 juta. Pilih **7H**, **30H** atau **6B** untuk melihat tren harian atau bulanan. Grafik hanya memakai riwayat yang tersedia. Jika data contoh baru mencakup Januari 2027, tampilan enam bulan belum bisa menunjukkan perubahan antarbulan. Ketuk IDR untuk melihat USD secara terpisah dan ketuk lagi untuk kembali ke IDR. Pilihan ini juga berlaku untuk input baru.
2. Di **Aset → Tujuan dan alokasi**, cek Rp8 juta tersedia dan Rp3 juta bebas. Ketuk Bank A di Dana darurat, pilih **Ganti sumber**, Bank B lalu isi 1000000. Saldo kedua bank tetap. Sumber darurat berubah dari 4 dan 6 juta menjadi 3 dan 7 juta. Untuk mengubah tujuan, pilih **Pindah tujuan**. Untuk mengembalikan bagian ke saldo bebas, pilih **Bebaskan dana**.
3. Coba **Transfer → Detail lainnya** dari Bank A ke Bank B senilai Rp1 juta tanpa biaya. Pilih Dana darurat untuk ikut memindahkan alokasi. Saldo bank menjadi 14 dan 11 juta. Dana darurat tetap Rp10 juta. Buka Aktivitas dan periksa transfer. Tahan **+ → Alokasi** untuk menambah tujuan baru atau mendanai tujuan yang sudah ada dari beberapa rekening atau sumber global.
4. Ketuk **Anggaran bulanan** di Beranda atau Dompet. Pilih **Atur anggaran → Makan → Makan di luar**, isi 50000 lalu simpan. Catat pengeluaran Rp2.000 pada subkategori itu melalui **Detail lainnya**, pilih Kebutuhan harian sebagai sumber alokasi. Progres subkategori menjadi 4%. Beranda menghitung pengeluaran itu sekali. Coba bulan berikutnya untuk memeriksa bahwa batas tidak diteruskan. Isi batas 0 untuk menghapusnya.
5. Di **Aset → Tambah rekening**, coba RDN dengan saldo awal 500000. Buka rekening, pilih **Cocokkan saldo → Kurangi**, isi 50000, tanggal dan alasan. Tinjau dampaknya sebelum menyimpan. Saldo menjadi Rp450.000. Coba arsipkan, lihat kembali lewat **Diarsipkan** dan periksa riwayat. Arsip menyembunyikan pilihan untuk transaksi baru. Saldo tetap dihitung sampai benar-benar dipindahkan atau dikoreksi.
6. Coba **Utang** untuk melihat kewajiban, cadangan dan kekurangannya. Kunci, tutup dan buka ulang aplikasi. Periksa akses PIN, Beranda, Aktivitas dan Dompet. Jangan memakai data asli.

RDN masuk kas satu kali. Nilai manual **Aset lain** masuk kekayaan bersih dan tidak bisa dibelanjakan. Aturan sementara memakai pengeluaran bulanan untuk progres kategori, tanpa rollover atau pembagian gaji. SQLite lokal versi 4 menambah jenis dan status arsip rekening. Aplikasi lama yang mengenal skema 3 tidak dapat membaca data versi 4.

## Mencoba Aktivitas dan Quick Add di Phase 06

1. Untuk mencocokkan angka uji, gunakan profil **Guided Setup** baru dengan saldo awal Rp10.000.000. Jika profil sudah ada, gunakan saldo saat ini sebagai patokan. Pertahankan data yang sudah ada.
2. Dari Beranda ketuk **+ → Pengeluaran**, pilih **Kopi**, masukkan 28 dan 000. Tambahkan nama kedai lalu simpan. Saldo menjadi Rp9.972.000. Ketuk transaksi di **Aktivitas → Daftar**, pilih **Edit transaksi**, kosongkan nominal dengan tanda × di kolom nominal, lalu isi 30 dan 000. Simpan perubahan. Periksa Rp9.970.000 di Beranda dan transaksi Rp30.000 pada tanggal yang sama di **Kalender**.
3. Pada struk pilih **… → Hapus transaksi** lalu konfirmasi. Saldo kembali Rp10.000.000. Ketuk **Urungkan** sebelum menutup panel untuk mengembalikan transaksi dan saldo Rp9.970.000. Buka kembali aplikasi, masukkan PIN dan periksa Beranda, kedua tampilan Aktivitas dan riwayat perubahan pada struk.
4. Coba pencarian nama kedai, catatan atau tag. Pencarian di Daftar mencakup semua bulan. Kalender mengikuti bulan yang dipilih. Filter jenis, rekening dan mata uang menyaring daftar. Ringkasan atas tetap menunjukkan total bulan dan mata uang yang dipilih.
5. Pada struk, menu **…** juga bisa membuat draf duplikat atau menyimpan template. Setelah ada template, ketuk ikon bintang di samping jenis transaksi saat membuka **+ → Pengeluaran**. Draf baru perlu disimpan tersendiri. Kunci aplikasi untuk memastikan template dan saran riwayat tersembunyi.
6. Di **Detail lainnya**, coba favorit, tanggal, waktu, tag dan pembagian pengeluaran. Misalnya dari Rp50.000, isi Rp10.000 untuk Kopi, Rp20.000 untuk Makan dan Rp20.000 untuk Dana talangan. Catat penggantian lewat struk asal. Piutang berkurang tanpa menambah pemasukan. Pengembalian dana belanja sementara hanya untuk kategori dan bulan asal. Aturan lintas bulan serta cicilan belum diputuskan.
7. Untuk transfer, buka **Explore Demo** dengan PIN lalu pilih dua rekening IDR berbeda. Hanya biaya yang mengurangi total kas. Guided Setup dan Start Fresh baru memiliki satu rekening. Kalkulator menghitung sesuai urutan tombol. Perkalian dan pembagian memakai bilangan bulat, hasil setengah unit dibulatkan naik ke rupiah atau sen terdekat.

Lampiran privat belum tersedia. SQLite lokal diperbarui ke versi 3 untuk favorit dan template per profil. Versi aplikasi lama yang hanya mengenal skema 2 tidak dapat membuka database yang sudah diperbarui.

## Mencoba Home di Phase 05

1. Geser kartu ke kiri atau kanan, atau ketuk salah satu dari tiga indikator. Urutannya Saldo Kas, Kekayaan Bersih dan Tersedia untuk Belanja. Periksa juga saat terkunci.
2. Ketuk mata dan masukkan PIN. Ketuk ikon informasi pada kartu untuk melihat rinciannya. Pada profil demo baru, saldo kas Rp28 juta, kekayaan bersih Rp26 juta, tersedia Rp8 juta dan bebas Rp3 juta. Perhitungan tersedia masih memakai kebijakan C sementara.
3. Simpan pengeluaran IDR kategori Makan. Periksa perubahan saldo, anggaran dan aktivitas terakhir. Hanya beban kategori yang punya anggaran yang masuk ke grafik. Tarik Home ke bawah atau ketuk ikon muat ulang untuk membaca ulang SQLite saat terbuka.
4. Gulir sampai bagian investasi. Dana yang disisihkan tetap bagian dari kas. Ketuk **Saham** untuk melihat posisi yang sudah dicatat. Kunci kembali dan periksa bahwa nominal, grafik, tanggal tagihan dan riwayat hilang.

Contoh aktivitas dan tanggal tagihan ditambahkan hanya saat membuat profil Explore Demo baru. Profil yang sudah ada tetap memakai catatan sebelumnya tanpa pengisian ulang. Jika belum ada tanggal jatuh tempo, Home menyatakannya. Start Fresh menampilkan keadaan kosong.

## Mencoba onboarding dan PIN

1. Pilih **ID** di sudut kanan atas untuk Bahasa Indonesia. Pilih **Explore Demo** untuk contoh Januari 2027, **Start Fresh** untuk rekening kosong, atau **Guided Setup** untuk nama rekening dan saldo awal IDR. Dua profil terakhir mengikuti tanggal Jakarta. Tiap pilihan punya satu profil lokal. Ikon gembok menandai profil yang sudah dibuat.
2. Buat PIN uji enam digit dan ketik ulang. Konfirmasi berhasil membuka profil. Di Home demo, periksa saldo Rp28 juta dan dana tersedia Rp8 juta. Tekan mata untuk mengunci, lalu ketuk lagi untuk membuka. Lima PIN salah memicu jeda satu menit per profil.
3. Saat terkunci, coba simpan pengeluaran fiktif. Hanya nama rekening dan isian baru yang boleh terlihat. Periksa bahwa nominal dan catatan hilang setelah disimpan. Buka lagi dengan PIN untuk memeriksa perubahan saldo.
4. Coba tab Wallet, tombol Kembali, pindah aplikasi dan buka ulang. Periksa juga tampilan aplikasi terbaru serta TalkBack. Proteksi layar diminta sejak awal dan bisa memblokir tangkapan layar di Expo Go. Jangan mengirim PIN.
5. Melalui avatar N, coba **Ganti profil** atau **Keluar**. Keduanya menutup akses ke profil lama tanpa menghapus datanya. **Lupa PIN?** hanya menawarkan penghapusan data beserta PIN untuk Explore Demo dengan konfirmasi. Profil Fresh dan Guided tidak memiliki jalur pemulihan di tahap ini.

Pengujian di Windows memakai Node.js 26.15.0 dengan `node:sqlite` dan `DatabaseSync.isTransaction`. Tes SQLite memakai database nyata. Tes sesi menyimulasikan SecureStore. Lihat [batas akses dan pemulihan](docs/PRIVACY.md).

```powershell
npm.cmd test -- --runTestsByPath tests/finance.test.ts tests/ledger.test.ts
```

## Build Android lokal

Jalur ini memerlukan JDK yang kompatibel, Android SDK dan Platform Tools. Siapkan satu emulator yang sudah berjalan atau HP dengan USB debugging yang sudah diizinkan. Periksa alat dari PowerShell di `mobile/`.

```powershell
java -version
adb devices
npm.cmd run android
```

Perintah Android menjalankan `expo run:android` dan dapat membuat `mobile/android/` serta mengunduh dependensi build. Paket debug menggunakan ID `com.scoppergabbann.noto.demo` dan skema `noto-demo`. Expo Go memakai aplikasi host miliknya sendiri.

## Pemeriksaan

```powershell
Set-Location -LiteralPath (Join-Path (git rev-parse --show-toplevel) 'mobile')
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run bundle:android -- --max-workers 2
```

Jest memakai preset Android dan membaca rute sebenarnya di `app/`. Ekspor Metro menghasilkan bundle Hermes di `dist/`. Pengujian tampilan, interaksi dan instalasi native memerlukan perangkat Android.

Untuk memeriksa web, jalankan perintah berikut dari root Git.

```powershell
Set-Location -LiteralPath (git rev-parse --show-toplevel)
npm.cmd run typecheck -- --incremental false
npm.cmd run lint
npm.cmd test
```

## Versi dan batas proyek

Lingkungan yang diuji memakai Node.js 26.15.0 dan npm 11.21.3. Lockfile mobile mengunci Expo 58.1.4, Expo Router 58.1.1, React Native 0.88.2, React 19.3.0 dan TypeScript 6.0.3. Gunakan npm di direktori aplikasi yang sedang dikerjakan. Web dan mobile memiliki lockfile terpisah.

Demo memakai data sintetis saja. Simpan panduan di `docs/` dan gambar referensi di luar bundle. Untuk fase berikutnya, baca `AGENTS.md`, `PROGRESS.md` dan dokumen fase yang disetujui.

Rujukan teknis tersedia di [Expo Router](https://docs.expo.dev/router/installation/), [Jest untuk Expo](https://docs.expo.dev/develop/unit-testing/) dan [lingkungan Android](https://docs.expo.dev/get-started/set-up-your-environment/).

## Phase 16.4 · Harga online opsional

Lihat [panduan harga](docs/MARKET.md). Versi pengembangan dengan internet menyediakan sakelar di Harga pasar untuk profil uji selain Explore Demo. Skrip internal standar tetap menghasilkan versi offline. Opsi PowerShell `-OnlinePrices` pada skrip build dan verifikasi mengizinkan INTERNET untuk varian `Noto-Internal-Prices.apk`. Varian memakai ID aplikasi internal yang sama. Pemasangan satu varian dapat menggantikan varian lainnya. Tidak ada build atau instalasi otomatis saat mengubah sakelar.
