# Progres Noto Mobile

## Phase 01 · Persiapan Android

Basis lokal `main` pada `b2b341bffefcbc0761afa2fba45841265905ffa2`. Layar awal Noto Demo tersedia di `app/index.tsx` melalui Expo Router. Identitas demo khusus Android memakai paket `com.scoppergabbann.noto.demo`. Panduan mencoba ada di [README](README.md).

Panduan proyek berasal dari kit lokal di root Git. Template `noto-financial-engine` disalin ke `.agents/skills/noto-financial-engine/SKILL.md`. Penemuan otomatis skill pada sesi berikutnya belum diuji. Panduan desain eksternal belum dipasang. Referensi layar awal memakai pilihan C dari `visuals/brand.png` dan `docs/DESIGN.md`.

| Pemeriksaan | Hasil |
|---|---|
| Web sebelum dan sesudah | Typecheck lulus, 54 tes lulus, lint 0 error dan 23 peringatan lama. Build Next.js dan akses layanan di luar pemeriksaan ini. |
| Isolasi TypeScript | `tsc --showConfig` awalnya memasukkan 3 berkas mobile ke web. Setelah penambahan `mobile` di `exclude` root, jumlahnya 0. |
| Mobile | Typecheck strict, lint, 1 smoke test rute awal dan `npm ls --all` lulus. React DOM dikunci pada 19.3.0 untuk menyamai React. |
| Instalasi | `npm install` selesai. `npm ci --dry-run --offline` lulus. npm memberi peringatan paket usang dan skrip instalasi opsional @parcel/watcher. |
| Android | Ekspor Hermes lulus. Metro lokal mengembalikan HTTP 200 untuk manifest dan bundle pengembangan Android. Expo CLI offline memberi peringatan resolusi aset manifest. Layar memakai komponen native dan font sistem. |
| Expo Go di HP Android | Pemilik berhasil membuka layar awal. Tangkapan layar menunjukkan logo dompet, nama Noto dan slogan tampil utuh di tengah layar dalam orientasi potret. |
| Build native | Build dan instalasi APK mandiri belum diuji. JDK, Android SDK dan adb belum terdeteksi saat pemeriksaan lokal. |

Perubahan web terbatas pada pengecualian TypeScript. Bila perlu membatalkan fase ini, simpan pekerjaan baru di tempat terpisah terlebih dahulu, kemudian keluarkan berkas fase 01 dan pulihkan hanya entri `exclude` terkait setelah memeriksa diff. Pertahankan kit lokal dan pekerjaan pengguna.

## Phase 02 · Sistem desain dan navigasi

Home menggunakan D2 kiri, ikon dan splash mengikuti C Wallet kanan. Ketuk + untuk input pengeluaran, tahan atau buka pemilih jenis untuk grid enam aksi. Avatar membuka profil dengan pilihan EN/ID dan IDR/USD selama sesi, serta contoh komponen khusus development. Pemasukan dan pengeluaran memakai isian sementara. Saldo dan riwayat tersamarkan, modul lanjutan menunjukkan status kesiapannya. Penyimpanan dan PIN mengikuti fase masing-masing.

Perubahan berada di `mobile/` pada `app/`, `src/ui/`, `src/features/`, `assets/`, `tests/`, konfigurasi Expo, manifest dan lockfile npm serta panduan proyek. Acuan mencakup `docs/DESIGN.md`, gambar home, brand dan quick-add dari kit. Panduan antislop, antislop-ui, antislop-human, antislop-layoutmobile dan antislop-copywriting dibaca dari [sumber publik](https://github.com/miqdadbadjuber/anti-slop/tree/b55523b626725130996c0b8955fead742b43d0fc/skills) tanpa instalasi.

| Pemeriksaan | Hasil |
|---|---|
| Mobile | Typecheck strict, lint, sembilan tes Jest Android, `npm ls --all` dan ekspor Hermes lulus. Konfigurasi prebuild memuat ikon adaptif dan splash gading. |
| Interaksi | Simulasi rute, riwayat Kembali, tutup panel, ketuk dan tahan, aksi aksesibilitas, inset bawah, keyboard, reduced motion, background dan format nominal lulus. Panel menyembunyikan kontrol latar dari pohon aksesibilitas. |
| Visual | Pratinjau React Native Web terisolasi di lebar 360 dan 412 piksel, EN/ID, skala teks normal dan simulasi 200%. Kartu, tombol +, panel dan navigasi diperiksa. Kombinasi teks isi pada gading dan teks terang pada gradasi kartu memiliki rasio kontras minimum masing-masing 5,76 dan 8,40. |
| Web | Typecheck dan 54 tes lulus. Lint tetap 0 error dan 23 peringatan. |
| Expo Go di HP Android | Empat tangkapan layar dari pemilik memperlihatkan Home D2 dalam bahasa Inggris, nominal dan riwayat terkunci, navigasi bawah, Quick Add saat kosong dan setelah input sembilan digit, serta enam jenis transaksi dalam dua kolom. Seluruh keypad dan keterangan pratinjau terlihat di atas navigasi sistem. |
| Pemeriksaan profil | Tombol Tools Expo Go menutupi avatar N pada Home. Langkah menyembunyikannya tercantum di README. Akses profil dan pergantian bahasa di HP masih perlu diverifikasi. |
| Verifikasi tersisa | Tangkapan layar belum mengonfirmasi tombol Kembali, keyboard sistem saat mengisi catatan, TalkBack, ikon launcher atau splash native. |

Cara mencoba ada di [README](README.md). Setelah memulai ulang Metro, uji empat tab, avatar, dua gestur + dan tombol Kembali. Untuk membatalkan perubahan, gunakan salinan Phase 01 bila tersedia dan tinjau per berkas karena implementasi mobile masih belum dilacak Git.

## Phase 03 · SQLite dan mesin keuangan

Pemilik menyetujui Phase 03 setelah mencoba tampilan di HP. Kartu geser tetap pada Phase 05. Mesin TypeScript murni ada di `shared/finance/`. SQLite, migrasi dan data contoh berada di `mobile/src/data/`. Perubahan mobile lainnya mencakup konfigurasi Metro, paket npm dan lockfile, profil development, teks EN/ID, tes dan README.

Jurnal menyimpan revisi per pemilik dan ID transaksi. Edit memakai versi yang diharapkan. Pembalikan menyisakan riwayat. Pengulangan perintah yang sama mengembalikan versi lama tanpa mengubah saldo lagi. Setiap penulisan jurnal dan rincian alokasi divalidasi bersama sebelum commit. Ringkasan memakai tanggal kalender pembukuan, rupiah utuh atau sen USD. Kekayaan bersih di fase ini mencakup kas dan utang per mata uang. Aset investasi serta kurs menunggu modul terkait.

| Pemeriksaan | Hasil |
|---|---|
| Alokasi gabungan | Kas Rp28 juta, dana terlindungi Rp18 juta, cadangan Rp2 juta dan kebutuhan Rp5 juta menghasilkan Rp8 juta tersedia dan Rp3 juta bebas. Kebijakan C masih sementara. Hasil negatif tetap terlihat dalam perhitungan. |
| Cicilan 12 bulan | Januari mencatat belanja Rp12 juta. Februari mencatat belanja Rp0, beban Rp1 juta dan kas keluar Rp1 juta. Setelah pembayaran Rp400 ribu, cadangan tersisa Rp600 ribu. Setelah 12 pembayaran, kas Rp8 juta dan utang Rp0. Sisa pembulatan masuk angsuran terakhir. |
| SQLite nyata di Windows | 11 tes memakai file sementara dengan Node.js 26.15.0 dan SQLite 3.54.1. Termasuk migrasi v1 ke v2, migrasi gagal, buka ulang, proses berhenti sebelum commit, kegagalan di tengah alokasi, rollback otomatis, retry, isolasi pemilik dan reset yang gagal. |
| Mobile | 31 tes lulus termasuk 11 tes SQLite. Tes profil memakai layanan tiruan untuk gagal buka, coba lagi dan konfirmasi reset. Typecheck, lint mobile dan shared, pemeriksaan dependensi serta ekspor Android development dan Hermes lulus. Penanda nama database, contoh rekening dan skema hanya ditemukan pada bundle development. |
| Web | 54 tes dan typecheck lulus. Lint tetap 0 error dan 23 peringatan lama. Tidak menjalankan web, build Next.js atau layanan live. |

Cara mencoba lewat profil dan perintah pengujian ada di [README](README.md). Belum ada uji SQLite native di HP untuk fase ini. Data demo tidak terenkripsi. Pemutaran ulang seluruh jurnal secara sinkron dibatasi untuk contoh kecil. Uji kinerja, enkripsi dan pemulihan wajib sebelum penggunaan riil. Aturan refund lintas bulan perlu dikonfirmasi. Quick Add belum menyimpan transaksi dan nilai tersimpan tetap terkunci.

Untuk kembali ke Phase 02, hentikan Metro dan pulihkan hanya berkas Phase 03 dari salinan sebelumnya bila tersedia. Tinjau perubahan per berkas karena folder mobile dan shared belum dilacak Git. Pertahankan file database terpisah dan hindari penurunan versi skema. Reset pada profil hanya mengganti data sintetis.

## Phase 04 · Onboarding, demo dan PIN

Persetujuan diterima setelah Phase 03. Tiga profil uji terpisah, PIN enam digit, tombol mata, pembatasan percobaan, kunci saat aplikasi masuk latar belakang, ganti profil, keluar dan hapus khusus Explore Demo sudah tersedia. Layar mengikuti acuan `visuals/privacy.png`, panduan desain proyek dan panduan anti-slop yang dibaca pada fase sebelumnya. Login Google dan impor belum aktif.

Perubahan mencakup `app/_layout.tsx`, `src/features/` untuk halaman awal, PIN, Home, profil dan Quick Add, `src/ui/` untuk tampilan dan navigasi, `src/data/` untuk kontrol akses dan pemisahan profil, `shared/finance/model.ts` untuk kategori pemasukan, konfigurasi Jest, dependensi npm, tes dan dokumentasi. Status penyimpanan lama di profil diganti dengan akses sesi dan konfirmasi hapus demo. Data Phase 03 tetap terpisah dari profil baru.

| Pemeriksaan | Hasil |
|---|---|
| Mobile | 37 tes lulus. Termasuk PIN salah dan benar, konfirmasi gagal, jeda lintas sesi, cold start, tautan langsung ke Wallet, tab dan Kembali, background, logout, pergantian profil, penghapusan demo, input terkunci dan saldo awal. |
| Batas bukti | SQLite nyata di Windows melalui Node. Penyimpanan aman disimulasikan di tes. Perangkat Android, Android Keystore, perlindungan layar aplikasi terbaru dan TalkBack native belum diuji. |
| Tampilan | Pratinjau React Native Web terisolasi pada 360 dan 412 dp, EN/ID serta simulasi skala 200%. Ukuran saldo disesuaikan setelah uji huruf besar. |
| Build | Typecheck, lint mobile dan shared, dependensi, ekspor Android development dan Hermes lulus. Pemeriksaan akhir hanya menemukan penanda nama DB, rekening contoh dan skema di bundle development. |
| Web | 54 tes dan typecheck lulus. Lint tetap 0 error dan 23 peringatan lama. Tidak menjalankan aplikasi web atau mengakses Supabase. |

Lihat [README](README.md) untuk mencoba, serta [PRIVACY](docs/PRIVACY.md) untuk batas demo. Pengembalian ke Phase 03 memerlukan salinan sumber dan lockfile sebelumnya karena mobile belum dilacak Git. Pertahankan SQLite dan SecureStore. Jangan memakai versi antarmuka lama untuk membuka data profil baru.

## Phase 05 · Home

Home mengikuti D2 kiri di `visuals/home.png`. `src/features/BalanceDeck.tsx` memuat tiga kartu geser dengan indikator yang dapat diketuk, tombol mata dan rincian perhitungan. `src/features/Home.tsx` menampilkan anggaran kategori terpilih, tanggal tagihan yang tercatat, tiga transaksi terakhir dan dana yang disisihkan untuk investasi. Kepemilikan investasi belum tersedia. Pemasukan dan pengeluaran tetap terhubung ke SQLite. Transfer masih pratinjau sesuai Phase 06.

`src/data/home.ts` membaca proyeksi jurnal setelah verifikasi. Perubahan lain meliputi kontrol akses dan refresh, komponen UI, panel, terjemahan, data contoh, tes serta `shared/finance/model.ts` dan `summary.ts` untuk tanggal jatuh tempo opsional dan sisa tagihan. Tanggal beban cicilan tidak dianggap sebagai tanggal tagihan. Tidak ada dependensi baru atau perubahan struktur tabel. Data pengguna lama tidak diisi ulang.

| Pemeriksaan | Hasil |
|---|---|
| Keuangan | Demo baru menghasilkan kas Rp28 juta, kekayaan bersih Rp26 juta, tersedia Rp8 juta dan bebas Rp3 juta. Beban kategori Makan Rp280 ribu dari Rp1 juta menjadi Rp300 ribu setelah pengeluaran Rp20 ribu. Pengulangan transaksi dan tambahan input USD tidak mengubah hasil IDR itu. |
| Mobile | 41 tes lulus, termasuk pergeseran dan indikator, rincian, privasi grafik dan riwayat, profil kosong, tanggal tagihan dan pembayaran parsial, muat ulang serta gagal baca. Typecheck dan lint mobile serta shared lulus. |
| Tampilan | Pratinjau React Native Web terisolasi pada 360 dan 412 dp, EN/ID, termasuk simulasi skala 200%, nominal 15 digit dan gulir sampai investasi. Lebar baris tagihan diperbaiki. Gestur dan TalkBack native di HP masih perlu diperiksa. |
| Bundle | Ekspor Android development dan Hermes lulus. Nama DB, skema dan penanda data demo hanya ditemukan dalam bundle development. Java dan adb tidak ditemukan. |
| Web | Typecheck dan 54 tes lulus. Lint tetap 0 error dan 23 peringatan lama. Aplikasi web dan Supabase tidak dijalankan. |

Cara mencoba di [README](README.md). Untuk kembali ke Phase 04, gunakan salinan sumber sebelum Phase 05 jika tersedia, tinjau per berkas dan pertahankan SQLite serta SecureStore. Folder mobile dan shared masih belum dilacak Git.

## Phase 06 · Aktivitas dan Quick Add

`app/activity.tsx`, `src/features/Activity.tsx` dan `Receipt.tsx` menyediakan Daftar, Kalender, pencarian, filter, struk, edit, konfirmasi hapus, Urungkan dan riwayat revisi. Beranda menampilkan tiga baris terbaru dari sumber yang sama. `QuickAdd.tsx` mendukung pemasukan, pengeluaran, transfer beserta biaya, kalkulator, pembagian, favorit, saran kedai, template serta duplikasi draf. Panel, penguncian sesi, kartu kekayaan bersih, tombol dan teks EN/ID ikut diperbarui.

`src/data/` mengelola akses, proyeksi, kalkulator dan jurnal lokal. Migrasi SQLite 3 menambah tabel `shortcuts` per profil untuk favorit dan template. `shared/finance/model.ts` dan `summary.ts` memisahkan piutang talangan, penggantian, pemasukan dan arus kas. Tidak ada paket baru.

| Pemeriksaan | Hasil |
|---|---|
| Kopi | Dari Rp10.000.000, simpan Rp28.000 dua kali dengan ID sama menghasilkan satu transaksi dan kas Rp9.972.000. Edit Rp30.000 menghasilkan Rp9.970.000, hapus Rp10.000.000 dan Urungkan Rp9.970.000. File SQLite sementara ditutup dan dibuka ulang di setiap tahap. Setelah PIN, data Beranda, Daftar dan Kalender cocok. Sesi dan SecureStore disimulasikan. |
| Integritas dan privasi | Uji antarmuka meliputi struk, edit, hapus, Urungkan, transfer, favorit, pembagian, talangan, template dan draf. Uji SQLite mencakup penolakan revisi usang, batas pengembalian, retry, transfer terkunci dan migrasi dari versi 2 saat reset demo sebelum unlock. Profil lain tetap utuh. |
| Mobile | 48 tes lulus di 4 suite. Typecheck serta lint mobile dan shared lulus. |
| Tampilan | Pratinjau terisolasi React Native Web 360 dan 412 dp, EN/ID, skala 100% dan 200%. Lebar Kalender diperbaiki agar tujuh kolom tampil. Belum diuji di perangkat Android, termasuk keyboard, TalkBack dan gestur. |
| Bundle | Ekspor Android development dan Hermes lulus. Nama database, penanda data contoh dan skema hanya ditemukan pada bundle development. Java dan adb tidak terdeteksi. Tidak ada APK yang dipasang. |
| Web | 54 tes dan typecheck lulus. Lint 0 error dan 23 peringatan lama. Tidak menjalankan aplikasi web, mengakses Supabase, atau menggunakan data asli. |

Perintah PowerShell dari `mobile/` untuk memeriksa hasil lokal

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --no-verbose
$env:EXPO_NO_TELEMETRY='1'
$env:EXPO_NO_DOTENV='1'
$env:EXPO_OFFLINE='1'
$env:CI='1'
npm.cmd run bundle:android -- --max-workers 2 --dev --no-bytecode --output-dir dist/phase06-dev
npm.cmd run bundle:android -- --max-workers 2 --output-dir dist/phase06-release
```

[Cara mencoba dan pemeriksaan web](README.md). Demo masih memakai SQLite tanpa enkripsi. Lampiran privat belum aktif. Pengembalian dana belanja dibatasi ke kategori asal pada bulan yang sama. Kebijakan lintas bulan dan cicilan masih terbuka. Penggantian talangan mengurangi piutang. Investasi, pembayaran kartu dan alokasi belum bisa disimpan.

Folder mobile dan shared masih belum dilacak Git. Untuk kembali ke Phase 05, pertahankan berkas SQLite dan SecureStore saat ini. Gunakan salinan sumber dan data uji versi 2 yang sesuai di lingkungan terpisah bila tersedia. Kode Phase 05 menolak skema 3. Jangan menurunkan nomor skema secara manual.

## Phase 07 · Dompet, alokasi dan anggaran

Rute `app/wallet.tsx` kini membuka `src/features/Wallet.tsx`. Ringkasan memuat tren hingga tujuh hari berdasarkan riwayat lokal, komposisi aset dan rasio utang. Aset dan Utang membuka rincian. `WalletSheet.tsx` dan `WalletParts.tsx` menangani pembuatan rekening, pencocokan saldo dengan alasan serta pratinjau, arsip dan aktivasi kembali, alokasi, dan anggaran. Beranda, Aktivitas, struk, Quick Add, sesi PIN serta teks EN/ID ikut diperbarui. Acuan memakai `visuals/wallet.png`, panduan desain dan empat panduan anti-slop yang dibaca pada fase sebelumnya.

Migrasi lokal SQLite 4 di `src/data/schema.ts` menambah jenis dan status arsip. `ledger.ts` menyimpan rekening dan saldo awal secara atomik, serta menolak perubahan saldo berdasarkan data lama. `access.ts` membatasi akses sesuai profil dan PIN. `home.ts`, data contoh serta `shared/finance/model.ts` dan `summary.ts` memisahkan aset nonkas, alokasi, kewajiban dan progres kategori. Tidak ada dependensi baru.

| Pemeriksaan | Bukti |
|---|---|
| Kontrak alokasi | Kas awal Rp28 juta, aset bersih Rp26 juta, tersedia Rp8 juta dan bebas Rp3 juta. Skenario independen dalam FINANCE §3 lulus, termasuk belanja Rp200 ribu dari kebutuhan, pembayaran Rp2 juta dari cadangan dalam tes mesin, penolakan alokasi Rp4 juta dan deteksi kekurangan sumber. |
| Sumber dan transfer | Uji UI memindahkan sumber darurat Rp1 juta dari Bank A ke B. Saldo tetap 15 dan 10 juta, sumber menjadi 3 dan 7 juta. Transfer bertanda Rp1 juta sesudahnya memberi saldo 14 dan 11 juta dan sumber 2 dan 8 juta. Pengeluaran tidak bertambah. |
| Rekonsiliasi | Uji UI membuka RDN Rp500 ribu, mengoreksi turun Rp50 ribu dengan alasan, lalu mengarsipkan. Riwayat tetap tersedia. Uji SQLite terpisah memeriksa aset nonkas, penolakan duplikasi dan koreksi yang sudah usang. Saldo awal dan koreksi tidak menambah pemasukan, beban atau arus kas. |
| Anggaran | Batas Makan di luar Rp50 ribu, pemakaian Rp2 ribu menghasilkan 4%. Induk Makan menghitungnya sekali. Batas tidak diteruskan ke bulan berikutnya. Batas 0 menghapus pengaturan. |
| Sesi offline | PIN, tambah kopi Rp28 ribu, edit Rp30 ribu, hapus, Urungkan, transfer, alokasi dan anggaran. Setelah file SQLite ditutup dan sesi dibuat ulang, PIN wajib. Kas Rp27.970.000, kekayaan bersih Rp25.970.000, tersedia Rp6.970.000 dan bebas Rp2 juta. Data Aktivitas dan Dompet cocok. Migrasi profil terkunci versi 3 mempertahankan saldo dan favorit. SecureStore disimulasikan. |
| Regresi | 55 tes mobile dan 54 tes web lulus. Typecheck keduanya serta lint mobile dan shared lulus. Lint web tetap 0 error dan 23 peringatan lama. Dua tes UI lama yang mengharapkan placeholder Dompet dan alokasi diperbarui untuk fitur aktif. |
| Tampilan dan bundle | Simulasi React Native Web terisolasi 360/412 dp, EN/ID dan skala 100%/200%. Kontrol mata dan mata uang dipindah agar motif terbaca. Ekspor development dan Hermes berhasil. Penanda demo, nama DB dan skema hanya terdeteksi di development. Java dan adb tidak ditemukan. Belum diuji di HP, termasuk TalkBack, keyboard, dan restart native. |

Perintah PowerShell dari `mobile/`

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --no-verbose
$env:EXPO_NO_TELEMETRY='1'
$env:EXPO_NO_DOTENV='1'
$env:EXPO_OFFLINE='1'
$env:CI='1'
npm.cmd run bundle:android -- --max-workers 2 --dev --no-bytecode --output-dir dist/phase07-dev
npm.cmd run bundle:android -- --max-workers 2 --output-dir dist/phase07-release
```

[Cara mencoba di Expo Go dan menjalankan pemeriksaan web](README.md). Asumsi demo memasukkan RDN ke kas satu kali. Saldo rekening arsip tetap dihitung. Nilai aset lain diisi manual dan tidak dapat dibelanjakan. Beranda tetap IDR. Kebijakan C dan dasar Monthly Expense untuk anggaran masih sementara. SQLite belum terenkripsi. Pembayaran kartu belum aktif di layar. Data sintetis saja, tanpa menjalankan web, mengakses Supabase, commit atau push.

Folder mobile dan shared belum dilacak Git. Untuk kembali ke Phase 06, gunakan salinan sumber dan data uji skema 3 yang sesuai di lingkungan terpisah bila tersedia. Pertahankan SQLite versi 4 serta SecureStore yang sekarang. Versi lama menolak skema 4.

### Verifikasi Phase 07 pada clone baru di Windows

Dengan dependensi terpasang hanya di `mobile/`, Jest gagal menemukan `@babel/runtime/helpers/interopRequireDefault` saat menjalankan `shared/finance/model.ts`. Pemetaan `@babel/runtime` di konfigurasi Jest dalam `mobile/package.json` mengarahkan helper Babel ke paket yang sudah terpasang di `mobile/node_modules`. Lockfile dan logika keuangan tetap sama.

Dari `mobile/`, jalankan `npm.cmd test -- --runTestsByPath tests/ledger.test.ts --no-verbose` untuk memeriksa ledger (20/20 lulus). Seluruh tes dengan `npm.cmd test -- --no-cache --no-verbose` lulus (55/55 dalam 4 suite). Typecheck, lint mobile dan ekspor Android Hermes lulus. Ekspor development juga berhasil saat diagnosis. Pengujian web dan uji langsung di HP belum diulang pada clone ini.

## Phase 08 · Kartu kredit, cicilan dan izin screenshot

Pemilik menyetujui fase ini dan meminta sakelar untuk melaporkan bug. Pada build development, buka sesi dengan PIN lalu pilih **Profil → Izinkan screenshot**. Izin mulai nonaktif, tidak disimpan dan dicabut saat mengunci, berpindah profil, keluar atau masuk latar belakang. Selama aktif, layar dan nominal dapat direkam. Gunakan data sintetis. Lihat [batas akses](docs/PRIVACY.md).

### Perubahan

- `shared/finance/` mengelompokkan pembelian per kartu, menghitung tanggal cetak dan jatuh tempo, menandai tunggakan, serta memproyeksikan pokok 12 bulan. Jadwal dan tagihan merupakan hasil hitung dari jurnal yang sama. Cetak ulang tidak membuat utang baru.
- `mobile/src/data/` memeriksa pratinjau dan penulisan SQLite dengan aturan yang sama. Detail kredit tersimpan dalam jurnal versi 4 yang sudah ada. Pembayaran menurunkan pokok, mencatat bunga dan biaya terpisah, serta melepas cadangan yang terhubung satu kali. Jangan memakai versi lama untuk menulis ke data yang sudah berisi kredit.
- `mobile/src/features/` dan `mobile/src/ui/` menghubungkan Dompet, Quick Add, Aktivitas, riwayat rekening, detail kewajiban, alokasi manual dan kontrol screenshot. Panduan penggunaan ada di [README](README.md). Acuan desain berasal dari `visuals/cards.png`, `visuals/installments.png`, panduan lokal dan bacaan antislop-ui, antislop-layoutmobile, antislop-human serta antislop-copywriting pada revisi b55523b626725130996c0b8955fead742b43d0fc, tanpa pemasangan.
- Skenario demo memakai satu kartu per kombinasi mata uang dan empat digit akhir. Cetak mencakup transaksi sampai hari cetak, jatuh tempo pertama setelah cetak. Hari yang tidak tersedia mengikuti akhir bulan. Pembayaran mengurangi pokok tertua dalam pembelian yang dipilih. Proyeksi mengecualikan bunga dan biaya yang belum diketahui. Mode manual menyediakan target cadangan sebesar sisa pokok. Cadangan otomatis memakai kas bebas sesuai urutan jurnal. Tidak ada akses ke layanan atau data keuangan asli.

### Hasil verifikasi

| Pemeriksaan | Hasil |
|---|---|
| Mobile | Typecheck dan lint lulus. 67 tes lulus dalam 4 suite tanpa cache. Enam berkas shared lulus lint terpisah dengan peringatan deteksi versi React dari konfigurasi ESLint di luar folder mobile. |
| Kredit | Pembelian Rp12 juta dengan kas awal Rp20 juta. Pembayaran Rp400 ribu dan Rp600 ribu menyisakan kas Rp19 juta dan utang Rp11 juta, kekayaan bersih Rp8 juta. Uji cadangan multisumber, pembayaran ganda, pembalikan, biaya, bunga, batas kartu, Februari kabisat serta pembulatan cicilan terakhir lulus. |
| UI | Simulasi pembuatan pembelian dan pembayaran, tautan Aktivitas, proyeksi, status screenshot EN/ID, kegagalan API, kunci, perpindahan profil dan latar belakang lulus. API tangkapan layar dan penyimpanan aman disimulasikan. |
| Android | Ekspor development dan Hermes lulus. Penanda database demo dan SQL hanya ditemukan di bundle development. Teks terjemahan tetap disertakan pada kedua bundle. Belum ada pemeriksaan langsung di HP, APK mandiri, TalkBack, ukuran teks besar di layar kredit atau pratinjau sistem. |
| Web | Pemeriksaan sebelum dan sesudah di salinan terpisah dengan dependensi web. Typecheck dan 54 tes lulus, lint tetap 0 error dan 23 peringatan lama. Tidak ada perubahan kode web. |

Perintah pengujian di PowerShell dari folder `mobile`

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --no-verbose --no-cache
$env:EXPO_NO_TELEMETRY='1'
$env:EXPO_NO_DOTENV='1'
$env:EXPO_OFFLINE='1'
npm.cmd run bundle:android -- --max-workers 2 --dev --no-bytecode --output-dir dist/phase08-dev
npm.cmd run bundle:android -- --max-workers 2 --output-dir dist/phase08-release
```

Untuk membandingkan dengan Phase 07, gunakan checkout terpisah pada 2b470d1 dan perangkat uji terpisah dengan basis data contoh baru. Pertahankan perubahan lokal, termasuk perbaikan Jest pada clone baru. Uji izin screenshot di perangkat fisik sebelum menyimpulkan perilaku Android. Phase 09 menunggu persetujuan pemilik.

### Perbaikan sakelar screenshot

Tes yang mengirim perubahan nilai langsung ke sakelar Android mereproduksi kegagalan. Permintaan izin tidak dipanggil, meskipun tes menekan baris menu lulus. `Panels.tsx` sekarang menerima nilai dari `Switch.onValueChange` dan memisahkan ketukan label. `ui/capture.ts` mempertahankan posisi sakelar saat operasi berlangsung. `ui/Sheet.tsx` menampilkan Profil pada jendela utama Android agar perubahan perlindungan layar berlaku langsung tanpa membuka ulang panel.

Dari `mobile/`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test -- --no-verbose` (69/69) dan `npm.cmd run bundle:android -- --max-workers 2 --dev --no-bytecode --output-dir dist/phase08-switch` lulus. Tes mencakup dua arah, membuka kembali Profil, tombol Kembali dan respons izin terlambat setelah penguncian. API Android disimulasikan. Untuk pemeriksaan fisik, muat ulang Expo Go, buka PIN, geser sakelar di Profil, tutup lalu buka lagi Profil dan coba screenshot pada kedua posisi dalam sesi yang sama.

## Phase 08.1 — Penyesuaian Beranda dan Dompet

Pemilik mengonfirmasi screenshot sudah bekerja di Android dan menyetujui perbaikan berdasarkan lima tangkapan layar. Acuan visual ada di `visuals/home.png` dan `visuals/wallet.png`. Tahap ini memakai data contoh yang sama tanpa migrasi basis data atau perubahan rumus keuangan.

- `Wallet.tsx`, `WalletParts.tsx`, `Credit.tsx` dan `CreditForm.tsx` merapikan daftar aset, kartu utang, jatuh tempo dan akses ke detail pembayaran. Ringkasan menempatkan aset dan utang berdampingan jika cukup ruang. Tren 7H, 30H dan 6B memakai riwayat lokal yang tersedia.
- `Home.tsx` dan `BalanceDeck.tsx` merapikan kartu saldo, aksi cepat, anggaran dan tagihan sehingga aktivitas terbaru lebih mudah dilihat. Ketuk ikon informasi untuk membaca keterangan estimasi.
- Komponen di `src/ui/` menyesuaikan format rupiah, tanggal, ilustrasi, navigasi dan pembungkusan teks. Nominal panjang dapat turun ke baris berikutnya.

Dari `mobile/`, `npm.cmd test -- --no-verbose --silent` lulus 71/71, termasuk navigasi tagihan dalam bahasa Indonesia dengan teks besar dan perlindungan nominal. Tes startup sempat melewati 5 detik saat pemeriksaan lain berjalan bersamaan, lalu lulus pada pengulangan terpisah dengan batas waktu yang sama. Typecheck dan lint lulus. Ekspor Android dev dan Hermes rilis berhasil. Penanda basis data demo tidak ditemukan pada bundel rilis. Baseline web terpisah lulus 54/54 dengan 23 peringatan lint lama.

Simulasi React Native Web menguji lebar 360, 384 dan 412, bahasa Indonesia dan Inggris, teks hingga 200%, nama panjang serta beberapa kartu. Tampilan Android fisik setelah revisi ini masih perlu diperiksa. Tekan `r` di Metro yang aktif atau jalankan `npm.cmd start -- --go --clear` dari `mobile/`. Buka PIN demo, bandingkan ketiga tab Dompet dan geser kartu Beranda. Coba buka tagihan dari Beranda, sembunyikan saldo dan periksa kembali saat ukuran teks diperbesar. Phase 09 belum dimulai.

## Phase 09 — Saham IDX dan AS

Pemilik menyetujui fase berikutnya setelah Phase 08.1 di `e762f70`. Perubahan lokal terbatas pada `mobile/` dan `shared/finance/`. Acuan desain `visuals/stocks.png`, panduan desain dan privasi proyek, empat panduan anti-slop dan `noto-financial-engine` digunakan. Tanpa dependensi baru, perubahan web, layanan harga, koneksi broker atau Supabase.

- `shared/finance/model.ts`, `stocks.ts`, `summary.ts` dan ekspor modul menambahkan posisi per pasar, kode dan RDN, rata-rata modal, transaksi pecahan, dividen, biaya, pajak, split maju, valuasi harga terakhir dan pemisahan laba harga dari dampak kurs. Aturan dan pembulatan ada di `docs/FINANCE.md`. Saldo RDN tetap masuk kas sekali. Dana investasi yang dialokasikan tetap terpisah.
- `src/data/stocks.ts`, ledger, access dan proyeksi Home serta Activity memakai jurnal SQLite berversi yang sudah ada. Entri baru hanya dapat dibuat setelah PIN. Satu operasi divalidasi dan disimpan atomik dengan ID yang sama pada retry. Aplikasi versi lama tidak mengenal jenis entri saham. Gunakan profil uji terpisah bila membandingkan versi.
- `Stocks.tsx`, `StockForm.tsx`, panel, komponen pendukung, salinan dua bahasa dan navigasi Beranda, Dompet, Aktivitas serta Quick Add menampilkan rincian saham, pantauan, sektor, target, jurnal dan riwayat. Pembanding adalah perubahan harga saham individual terhadap IHSG atau S&P 500 pada tanggal berpasangan. Data yang kosong ditandai. Formulir saham dan saldo awal dari menu broker AS memakai dolar, formulir rekening umum tetap memakai sen.
- Sebelum implementasi, kasus beli gagal dengan `Unknown event type`. Sesudah implementasi, saldo awal US$50, beli dua pada US$10 dan jual satu pada US$12 menghasilkan kas US$42, saham US$12, kekayaan bersih US$54 dan arus investasi bersih −US$8, sesuai harapan. Belanja, beban, cadangan dan utang tetap nol. Tes mencakup dua broker, biaya, sisa pembulatan, kurs, lot, dividen, split, periode berbeda, rollback, retry, penolakan jual berlebih dan akhiran .JK untuk pasar AS. Dua alur UI menguji RDN IDR, pecahan AS, pantauan, penguncian dan harga manual.

Verifikasi PowerShell dari `mobile/` lulus dengan perintah berikut.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --silent --no-verbose
npm.cmd run bundle:android -- --max-workers 2 --dev --no-bytecode --output-dir dist/phase09-dev
npm.cmd run bundle:android -- --max-workers 2 --output-dir dist/phase09-release
```

Lima suite Jest lulus 80/80. Ekspor pengembangan dan Hermes rilis berhasil. Penanda basis data demo hanya ditemukan di bundel pengembangan. Pada salinan web terisolasi dengan modul bersama terbaru, `npm.cmd run typecheck -- --incremental false`, `npm.cmd run lint` dan `npm.cmd test` menghasilkan 54/54 tes lulus, 0 kesalahan dan 23 peringatan lint lama. Simulasi React Native Web memeriksa lima tampilan saham pada lebar 360, 384 dan 412, bahasa Indonesia dan Inggris serta teks hingga 200%.

Belum diuji pada Android fisik. Tekan `r` di Metro atau jalankan `npm.cmd start -- --go --clear` dari `mobile/`. Buka PIN dan ikuti bagian Phase 09 di README. Gunakan data fiktif. Satu RDN mewakili satu rekening broker, settlement dianggap terjadi pada tanggal transaksi, harga dan kurs dimasukkan manual. Belum mendukung reverse split atau koreksi transaksi saham melalui UI. Tidak ada eksekusi perdagangan, commit atau push. Phase 10 menunggu persetujuan pemilik.

## Phase 10 — Emas fisik

Pemilik meminta lanjut setelah Phase 09. Perubahan lokal saham dipertahankan di branch `mobile-development`. Dibandingkan keadaan lokal setelah Phase 09, ada 35 berkas berubah atau baru di `mobile/` dan `shared/finance/`, termasuk catatan ini. Tanpa migrasi SQLite, paket baru, akses Supabase, publikasi, commit atau push. Acuan `visuals/gold.png`, panduan desain proyek, empat panduan anti-slop dan `noto-financial-engine`.

- `shared/finance/gold.ts`, model, summary dan ekspor menambahkan perhitungan per keping, ringkasan per merek, buyback bertanggal, laba rugi dan target gram. Ketentuan ada di `docs/FINANCE.md`. Modal dan berat dipertahankan ketika harga belum tersedia. Total aset parsial diberi keterangan dan tren kekayaan bersih untuk periode yang tidak lengkap ditahan.
- Ledger, akses dan proyeksi Aktivitas menyimpan ID pembelian dan referensi penjualan dalam jurnal atomik pemilik. `src/data/decimal.ts` memisahkan parser angka yang dipakai emas dan saham. `Gold.tsx`, `GoldForm.tsx`, `GoldBars.tsx` dan komponen pendukung menghubungkan detail, daftar keping, grafik, peninjauan dan penjualan ke Beranda, Dompet, Aktivitas dan Quick Add. Ilustrasi berupa SVG lokal. Bahasa Indonesia dan Inggris tersedia.
- Dua kasus awal gagal dengan `Unknown event type` sebelum implementasi. Dalam pengujian kas awal Rp5 juta, perolehan Rp1 juta dan buyback Rp950.000 menghasilkan kas Rp4 juta, kekayaan Rp4.950.000 dan arus investasi −Rp1 juta. Konsumsi, beban, utang dan cadangan tetap nol. Untuk dua keping identik bermodal Rp1 juta dan Rp1,1 juta, penjualan keping kedua dengan hasil bersih Rp1.195.000 menghasilkan laba Rp95.000 dan sisa modal Rp1 juta. Tes juga memeriksa harga kosong, merek dan berat yang berbeda, basis per gram atau per keping, pembulatan, target, kepemilikan antarprofil, lintas bulan, rollback, retry, pembalikan, jual ganda dan penutupan akses saat dikunci.

Dari `mobile/`, perintah PowerShell berikut lulus.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --silent --no-verbose
npm.cmd run bundle:android -- --max-workers 2 --dev --no-bytecode --output-dir dist/phase10-dev
npm.cmd run bundle:android -- --max-workers 2 --output-dir dist/phase10-release
```

Enam suite Jest lulus 88/88 termasuk delapan tes emas. Ekspor pengembangan dan Hermes rilis berhasil. Penanda SQLite demo tidak ditemukan di bundel rilis. Salinan web terisolasi dengan modul bersama terbaru lulus typecheck dan 54/54 tes dengan 23 peringatan lint lama, 0 kesalahan. `git diff --check` bersih. Simulasi React Native Web mencakup lima layar, lebar 360, 384 dan 412, dua bahasa serta skala teks sampai 200%. Nominal ringkasan diperbaiki setelah terlihat terpotong pada skala terbesar.

Android fisik belum diuji. Tekan `r` di Metro aktif atau jalankan `npm.cmd start -- --go --clear` dari `mobile/`. Ikuti skenario dua keping di README melalui **Dompet → Aset → Emas fisik**. Gunakan data sintetis. Fase ini memakai IDR, empat pilihan merek, berat sampai tiga desimal dan harga manual. Lokasi dan sertifikat dinonaktifkan karena penyimpanan lokal belum terenkripsi. Phase 11 belum dimulai.

## Phase 11 — Harga pasar dan kurs

Setelah persetujuan pemilik, perubahan lokal Phase 09 dan 10 dipertahankan pada branch `mobile-development`. Perbandingan dengan awal Phase 11 mencakup 25 berkas baru atau berubah di `mobile/` dan `shared/finance/`. Tidak ada perubahan web, layanan eksternal di aplikasi, token, Supabase, paket berbayar, commit, push atau publikasi. Dokumentasi kandidat Zapi, Twelve Data dan Frankfurter diperiksa melalui web. Ringkasan lisensi, cakupan, kuota, keterlambatan dan privasi beserta tautan resmi ada di [docs/MARKET.md](docs/MARKET.md).

- `data/market.ts`, schema, ledger dan access menambahkan empat adapter sintetis, SQLite versi 5 per profil, pembatasan frekuensi dan anggaran, deduplikasi, timeout, backoff serta pembatalan saat terkunci. Input adapter hanya hari pembukuan dan sinyal pembatalan.
- `data/valuation.ts`, `shared/finance/`, `features/Market.tsx`, gerbang akses, panel, Beranda, Saham, Emas dan salinan EN/ID memisahkan harga cache dari nilai aktif. Harga simulasi membutuhkan konfirmasi, harga manual dipertahankan. Waktu sumber simulasi mengikuti kalender buku, waktu pengambilan mengikuti perangkat.
- Tes awal gagal karena adapter belum tersedia. Tes berikutnya memperlihatkan kurs manual masih dapat tergantikan karena validasi membaca buku IDR. Pemeriksaan diperbaiki ke buku USD. Hasil uji 100 saham IDX dengan harga baru Rp1.250 memberi nilai Rp125.000, kas tetap Rp400.000 dan arus kas tetap −Rp100.000. Pada posisi USD senilai US$48, perubahan kurs dari Rp16.100 menjadi Rp16.000 memberi nilai Rp768.000 tanpa mengubah unit.
- Pengujian mencakup mock offline, lambat, kuota, parsial, denominasi dan simbol salah, tanggal lama dan mendatang, nilai nol, migrasi v4, reset, akses terkunci, permintaan bersamaan, harga manual dan kurs. Panduan `noto-financial-engine` dan empat panduan desain proyek digunakan.

Verifikasi dari `mobile/` dengan PowerShell selesai.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --silent --no-verbose
npm.cmd run bundle:android -- --max-workers 2 --dev --no-bytecode --output-dir dist/phase11-dev
npm.cmd run bundle:android -- --max-workers 2 --output-dir dist/phase11-release
```

Tujuh suite lulus 98/98. Typecheck dan lint mobile bersih. Kedua ekspor berhasil, nama tabel cache dan penanda SQLite demo tidak ditemukan di bundel rilis. Web terisolasi dengan modul bersama terbaru lulus typecheck dan 54/54 tes, 0 kesalahan serta 23 peringatan lint lama. Simulasi React Native Web memeriksa lima tampilan pada lebar 360, 384 dan 412, dua bahasa dan skala teks hingga 200%. Android fisik dan layanan harga langsung belum diuji.

Tekan `r` pada Metro aktif atau jalankan `npm.cmd start -- --go --clear` dari `mobile/`. Buka PIN, pilih **Beranda → Investasi → Harga pasar** dan ikuti README. Katalog sintetis terbatas, pembaruan tidak mengambil data pasar nyata. Phase 12 belum dimulai.

## Phase 12 · Insights terpadu

Pemilik meminta push lebih dahulu. Phase 09–11 sudah ada di `origin/mobile-development` pada `e659a66` sebelum pekerjaan ini. Phase 12 tetap lokal. Panduan `noto-financial-engine`, empat panduan desain proyek dan referensi Dark Espresso dipakai untuk implementasi.

- `shared/finance/summary.ts` dan `insights.ts` menghasilkan rincian bertanda dari mesin Activity dan Wallet, serta data laporan per mata uang yang siap diserialisasi. Belanja, beban dan arus kas berdiri sendiri. Aturan, rumus serta batas cakupan ada di `docs/FINANCE.md`.
- Layar Insights menggantikan pratinjau. Kalender dan tautan ke sumber digunakan bersama Activity. Tren menggunakan komponen Wallet. Ada filter periode dan mata uang, rincian anggaran, komitmen, kartu, proyeksi, investasi, rasio, peringatan, rekap dan Noto Wrapped dalam EN/ID.
- Migrasi v6 menyimpan snapshot bulanan per pemilik. Penyimpanan dihitung ulang dari jurnal dalam transaksi SQLite. Pembaruan manual mempertahankan laporan lama sampai dipilih pengguna. PIN membatasi akses baca dan tulis. Reset demo menghapus snapshot.
- Tes awal gagal karena fungsi laporan belum ada. Setelah implementasi, tes murni dan SQLite untuk transaksi 28 Januari 2027, pembayaran 5 dan 8 Februari serta keadaan sebelum bayar pada 1 Maret lulus. Urutan belanja, beban dan kas keluar dalam juta rupiah adalah 12/0/0, 0/1/1 dan 0/1/0. Beban Maret merujuk transaksi Januari. Tes juga mencakup edit, refund, biaya, talangan, pemisahan mata uang, riwayat parsial, peringatan, migrasi, kalender, detail dan penguncian.

Verifikasi PowerShell dari `mobile/` selesai.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --silent --no-verbose
npm.cmd run bundle:android -- --max-workers 2 --dev --no-bytecode --output-dir dist/phase12-dev
npm.cmd run bundle:android -- --max-workers 2 --output-dir dist/phase12-release
```

Typecheck dan lint mobile bersih. Tujuh suite lulus 103/103. Kedua bundel Android berhasil. Pemeriksaan bundel rilis tidak menemukan penanda SQLite demo maupun `monthly_snapshots`. Di salinan web terisolasi dengan modul bersama terbaru, `npm.cmd run typecheck -- --incremental false`, `npm.cmd run lint` dan `npm.cmd test` menghasilkan 54/54 tes lulus, 0 kesalahan dan 23 peringatan lint lama. Enam tampilan dicek lewat simulasi React Native Web pada lebar 360, 384 dan 412, dua bahasa serta skala teks hingga 200%.

Android fisik belum diuji. SQLite demo belum terenkripsi. Gunakan data sintetis. Ekspor berkas menunggu Phase 14. Untuk mencoba, tekan `r` di Metro atau jalankan `npm.cmd start -- --go --clear` dari `mobile/`, buka PIN lalu **Analisis** dan ikuti README. Berikutnya uji di HP dan tunggu persetujuan untuk Phase 13.
