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

## Phase 13 · Pengingat dan transaksi berulang

Phase 12 sudah di-push ke `mobile-development` pada `2fdf724`. Perubahan Phase 13 tetap lokal. Panduan `noto-financial-engine`, arsitektur, keuangan, desain dan empat panduan antislop digunakan. Tidak ada perubahan aplikasi web, akses live atau publikasi.

- `shared/finance/recurrence.ts`, `data/routines.ts`, ledger dan migrasi SQLite v7 menambahkan aturan per pemilik, versi, penanda kejadian unik dan pencatatan atomik. Pemasukan dan pengeluaran mendukung konfirmasi atau otomatis setelah PIN. Pembayaran tagihan tetap manual. Aturan kecocokan manual dan batas 60 langkah per pemeriksaan dicatat di FINANCE.
- `data/alerts.ts`, `localAlerts.ts`, Gate dan `expo-notifications` menyiapkan antrean lokal 31 hari, deduplikasi per waktu, izin sesuai permintaan dan pembukaan ulang melalui PIN. Antrean disesuaikan terhadap kondisi OS dan dibatalkan saat keluar atau reset. Tidak ada pengiriman push jarak jauh.
- Profil, Beranda, panel Pengingat dan salinan EN/ID menyediakan pengaturan tujuh jenis notifikasi, rekap privat, status terakhir, ubah, tunda, lewati dan batalkan. Profil demo memakai tanggal buku tetap. Pergantian zona perangkat tidak menggeser tanggal buku WIB.
- Tes awal gagal karena perintah jadwal belum tersedia. Kas awal dan kekayaan bersih Rp1 juta menjadi Rp850.000 setelah langganan Rp50.000 pada 31 Januari, 28 Februari dan 31 Maret. Utang dan cadangan tetap nol. Belanja dan beban Maret masing-masing Rp50.000, arus kas −Rp50.000. Dua pemeriksaan setelah restart menghasilkan tepat tiga transaksi. Tes mencakup kegagalan penyimpanan, pembalikan, entri manual, stok dana, migrasi v6, reset, tanggal kabisat, ketukan ganda, PIN, penolakan izin dan hilangnya antrean perangkat.

Verifikasi PowerShell dari `mobile/` selesai.

```powershell
npm.cmd install 'expo-notifications@~58.1.12' --no-audit --no-fund --ignore-scripts --fetch-retries=1
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --silent --no-verbose
npm.cmd run bundle:android -- --max-workers 2 --dev --no-bytecode --output-dir dist/phase13-check-dev
npm.cmd run bundle:android -- --max-workers 2 --output-dir dist/phase13-check-release
```

Delapan suite mobile lulus 116/116. Typecheck dan lint bersih. Ekspor Android development dan release berhasil. Pemeriksaan awal masih menemukan teks SQL pengingat pada bundel release. Setelah membatasi pemuatan layar ke blok development, pemeriksaan akhir tidak menemukan penanda database, tabel pengingat, operasi insert kejadian atau kanal privat dalam release. Web terisolasi dengan modul bersama terkini lulus `npm.cmd run typecheck -- --incremental false` dan `npm.cmd test` 54/54, dengan 0 kesalahan dan 23 peringatan lama pada `npm.cmd run lint`.

Simulasi React Native Web memeriksa empat tampilan pada lebar 360, 384 dan 412, EN/ID, teks hingga 200% serta nominal panjang. Modul OS dan izin diuji dengan mock. ADB tidak tersedia sehingga pengiriman nyata, reboot Android, pembatasan baterai dan perangkat fisik masih perlu diuji. SQLite demo belum terenkripsi. Mulai ulang Metro dengan `npm.cmd start -- --go --clear`, buka PIN, lalu **N → Pengingat** sesuai README. Tahap selanjutnya adalah uji HP dan persetujuan Phase 14.

## Phase 14 · Profil, backup dan pertukaran data

Perubahan lokal di atas Phase 13 pada cabang mobile-development. Hanya profil sintetis. Tidak ada commit, push, Supabase atau publikasi. Web tidak diubah. Mengikuti noto-financial-engine, panduan desain proyek dan acuan privacy.png. Cara mencoba dan contoh CSV ada di [README](README.md).

- Settings, Panels, Gate dan Pin menambah pengaturan nama, preferensi bahasa dan mata uang per profil, ikon dan nama kategori bawaan, arsip, templat, riwayat revisi dan konfirmasi PIN sebelum reset demo. Menu file memerlukan unlock dan izin screenshot nonaktif.
- Skema v8, native, cipher, vault dan access memisahkan Expo Go dari database native dengan SQLCipher. Lampiran dan backup AES-256-GCM memakai kunci terpisah. NotoDemo/v1 mengecualikan PIN dan kunci perangkat. Pemulihan memeriksa file di SQLite baru dalam memori, memeriksa kembali isi tujuan dan mengganti data satu pemilik dalam transaksi. Notifikasi mati dan jadwal perlu konfirmasi setelah dipulihkan.
- exchange, workbook dan deviceFiles menangani pemetaan CSV/XLSX, pratinjau, deteksi duplikasi dan kesalahan, impor atomik, laporan Excel dan PDF terbaca, serta pembersihan file sementara. Rincian format dan batas ada di docs/FINANCE.md dan docs/PRIVACY.md.

Perintah PowerShell untuk pemeriksaan mobile dari folder mobile. Pengujian SQLCipher menggunakan PowerShell 7 dan DLL Windows x64 dari paket NuGet SQLitePCLRaw.lib.e_sqlcipher 2.1.11 di luar Git. Variabel contoh menunjuk lokasi ekstraksi lokal.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --silent --no-verbose
npm.cmd run bundle:android -- --max-workers 2 --dev --no-bytecode --output-dir dist/phase14-dev
npm.cmd run bundle:android -- --max-workers 2 --output-dir dist/phase14-release
& .\scripts\test-sqlcipher.ps1 -Library "$probeRoot\runtimes\win-x64\native\e_sqlcipher.dll" -WorkDirectory $probeRoot
git diff --check
```

Sembilan suite mobile lulus 123/123. Typecheck dan lint bersih. Tes lintas profil membandingkan jurnal, saldo pada hari buku yang sama, unit saham, cadangan, snapshot dan isi lampiran. Kunci salah, file rusak, perubahan setelah pratinjau, interupsi saat insert dan akses terkunci ditolak. Impor ulang CSV lewat XLSX tidak menambah transaksi. Tes mencakup transaksi IDR dan USD, angka negatif Excel, formula dan escaping HTML. Pembatalan pemilih, penolakan izin berbagi dan penguncian saat membuat PDF diuji dengan mock.

SQLCipher Windows native 4.5.2 community menolak kunci salah dengan SQLITE_NOTADB dan lolos pembukaan ulang serta integrity_check. Ekspor bundel Metro Android development dan release berhasil. Sembilan penanda database, operasi demo dan format backup hanya ditemukan di development. Simulasi React Native Web mencakup empat tampilan EN/ID pada lebar 360, 384 dan 412 serta teks hingga 200%. Pada salinan web terisolasi, `npm.cmd run typecheck -- --incremental false` lulus, `npm.cmd run lint` menghasilkan 0 kesalahan dan 23 peringatan lama, dan `npm.cmd test` lulus 54/54.

Bukti native Windows belum membuktikan integrasi SQLCipher Android. JDK, SDK dan ADB tidak tersedia. Data riil diblokir. Expo Go memakai SQLite biasa khusus demo. Langkah selanjutnya adalah menguji build development pada perangkat Android, termasuk probe kunci, penolakan izin, keluar dan kembali dari pemilih, pemulihan lintas profil, PDF, Excel dan pembersihan cache. Tunggu persetujuan sebelum Phase 15.

## Phase 15 · Struk sintetis, widget dan pintasan

Implementasi lokal pada mobile-development di atas perubahan Phase 13 dan 14. Tidak ada perubahan web, akses ke Supabase, commit, push atau publikasi. Panduan noto-financial-engine dari repo, antislop-copywriting, antislop-ui, antislop-human dan antislop-layoutmobile dari salinan kerja, acuan Quick Add A dan C. Cara mencoba tersedia di README.

- Modul Expo lokal di `mobile/modules/noto-tools` untuk varian debug Android. Pemindai memakai CameraX 1.4.2 dan model Latin ML Kit Text Recognition 16.0.1 yang dibundel. Kamera meminta izin saat dipilih. Galeri memakai ACTION_OPEN_DOCUMENT dengan permintaan berkas lokal. Manifest gabungan debug tidak meminta mikrofon, seluruh koleksi gambar atau baca/tulis penyimpanan bersama.
- QuickAdd membuka ReceiptPanel. Parser lokal memilih merchant, tanggal, kategori dan total IDR/USD. Nilai ambigu perlu diperiksa. Pengguna memilih rekening dan mengonfirmasi. Penulisan melalui LocalAccess.save dengan ID stabil, pemeriksaan kecocokan merchant, total, mata uang dan hari, lalu jurnal yang sama dengan input manual. Transaksi identik yang sah perlu diperiksa manual. Gambar dan teks OCR tidak masuk jurnal. Expo Go hanya menyediakan draf contoh dan jalur manual.
- Widget layar utama dan dua pintasan launcher memakai aksi eksplisit tanpa data keuangan. Gate menampilkan Quick Add terkunci, membatalkan draf dan membuang permintaan saat tidak ada profil aktif. Profil harus dibuka kembali untuk melihat hasil pemindaian.
- Tes awal gagal karena tombol Scan receipt belum tersedia. Setelah implementasi, 129/129 tes mobile lulus dalam 10 suite. Contoh pengeluaran IDR 28.000 mengurangi kas, kekayaan bersih dan arus kas sebesar 28.000 sesudah konfirmasi, menambah Actual Spending dan Monthly Expense sebesar 28.000, tanpa perubahan utang atau cadangan. Tes mencakup teks ambigu, tidak terbaca, duplikat, kehilangan izin, PIN, draf saat terkunci, cold start, background dan logout. Enam tes terkait lulus lagi setelah penyempurnaan batas waktu. Typecheck dan lint bersih. Web terisolasi 54/54 dengan 0 kesalahan dan 23 peringatan lint lama, typecheck lulus.
- Pratinjau React Native Web memeriksa pilihan sumber, hasil, draf tidak lengkap dan akses ditolak pada lebar 360, 384, 412 serta teks hingga 200%. Ekspor Metro development dan release lulus. Sebelas penanda lokal, termasuk NotoTools dan contoh struk, hanya ditemukan pada development.
- Windows memakai JBR Android Studio, Gradle 9.4.1 serta SDK Android 37. Gradle memasang NDK 27.1.12297006, Build Tools 37.0.0 dan CMake 3.22.1 dengan lisensi SDK yang sudah tersedia. Build awal terhenti pada batas panjang jalur Ninja. Plugin `plugins/short-cmake-paths.js` mengatur CMAKE_OBJECT_PATH_MAX=240 di Windows. Pengecekan build.ninja menunjukkan jalur objek gesture handler dipendekkan.

Pemeriksaan PowerShell dari mobile, dengan SDK dan JBR sesuai README.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --silent --no-verbose --testTimeout=30000
npm.cmd run bundle:android -- --max-workers 1 --dev --no-bytecode --output-dir dist/phase15-dev
npm.cmd run bundle:android -- --max-workers 1 --output-dir dist/phase15-release
.\node_modules\.bin\expo.cmd prebuild --platform android --no-install
Set-Location android
.\gradlew.bat :noto-tools:compileDebugKotlin :app:assembleDebug "-PreactNativeArchitectures=x86_64" --max-workers=2 --console=plain
```

Build ulang x86_64 berhasil. Di emulator Android API 37, dua pintasan dan provider widget terdaftar. Metro terhubung lewat ADB lokal setelah izin perangkat sekitar ditolak. SQLCipher 4.17.0 aktif. Pemilih galeri, PIN, OCR gambar sintetis, konfirmasi dan penurunan kas sesuai nominal berhasil. Profil Explore Demo uji sudah direset sesuai permintaan. Pengujian Android selanjutnya diserahkan kepada pemilik, termasuk mengetuk widget dan pintasan pada berbagai kondisi serta menguji kamera dan penolakan izin. Jangan lanjut ke Phase 16 tanpa arahan.

## Phase 16 · QA dan APK internal offline

Pemilik meminta build lokal dan akan melakukan pengujian Android sendiri. Tidak ada emulator, instalasi, akses akun riil, unggahan, commit atau push pada fase ini. Perubahan terbatas pada skrip build, verifikasi dan dokumentasi. Phase 13–15 tetap lokal. Acuan kerja meliputi panduan arsitektur, desain, kontrak keuangan dan noto-financial-engine.

Hasil lokal di `mobile/dist/internal/Noto-Internal.apk` berukuran 97.247.409 byte, SHA-256 `B324C674BE06893D63DE52727F17F66C74A31AA12AB8A87F4680C933C409639A`. APK universal ARM64 dan x86_64 dibuat dari salinan terbatas dengan ID `com.scoppergabbann.noto.internal`. Hanya salinan ini yang mengaktifkan adapter sintetis melalui pemeriksaan ID native serta menyertakan pemindai dan widget di release. Paket development dan konfigurasi release reguler dipertahankan. Tanda tangan uji template Android, khusus penggunaan internal.

Perintah PowerShell dari mobile untuk pengujian dan reproduksi hasil.

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test -- --silent --no-verbose --testTimeout=30000
pwsh -NoProfile -File .\scripts\build-internal.ps1
pwsh -NoProfile -File .\scripts\verify-internal.ps1 -Apk .\dist\internal\Noto-Internal.apk
Get-FileHash .\dist\internal\Noto-Internal.apk -Algorithm SHA256
```

Build pertama dan kedua terhenti pada jalur objek Ninja untuk Worklets dan Gesture Handler. CMake dikonfigurasi dengan batas 240 pada pustaka dan 252 pada aplikasi serta direktori staging lebih pendek. Gradle dijalankan kembali pada salinan yang sama dengan `.\gradlew.bat :app:assembleRelease "-PreactNativeArchitectures=arm64-v8a,x86_64" --max-workers=2 --no-parallel --console=plain` dan berhasil dalam 7 menit 13 detik. Perbaikan disertakan di skrip. Verifikasi dan penyalinan hasil dijalankan terpisah setelah retry. Seluruh skrip dari awal dengan perubahan terakhir belum diulang.

- Typecheck dan lint mobile bersih. 129/129 tes lulus, termasuk domain, SQLite melalui node:sqlite, upgrade, pembukaan ulang, keadaan terkunci, percobaan PIN, deep link, backup/restore, duplikat, komponen dan aksesibilitas. Skrip test-sqlcipher.ps1 dengan SQLitePCLRaw.lib.e_sqlcipher 2.1.11 di Windows mengonfirmasi SQLCipher 4.5.2, penolakan kunci salah dan integrity_check. Web terisolasi lulus typecheck dan 54/54 tes dengan 23 peringatan lint lama, 0 kesalahan.
- Simulasi React Native Web di Chrome headless membandingkan Activity dengan visuals/activity.png. Ringkasan bertumpuk, navigasi bulan dan angka utuh berbeda dari contoh tiga kolom untuk mengakomodasi teks panjang. Tidak terdeteksi teks meluap pada 360 dp EN 100%, 412 dp ID 116% dan 360 dp ID 200%. Pada 1.000 transaksi tambahan dengan lebar 412, waktu sampai layar dan font siap sekitar 1.055 ms dan persentil 95 interval 60 frame gulir programatis sekitar 17 ms. Satu simulasi saat build berjalan, tanpa navigasi native. Daftar memakai ScrollView yang merender semua baris. Waktu cold start, penggunaan memori, TalkBack dan scroll di Android perlu diukur manual.
- apksigner, aapt dan pembacaan ZIP mengonfirmasi tanda tangan uji valid, non-debuggable, backup OS mati, widget dan pemindai terdaftar, bundel Hermes 3.240.000 byte dan pustaka native kedua ABI. Tanpa izin INTERNET, jaringan lokal, overlay, mikrofon dan penyimpanan luas. Ada izin kamera, notifikasi, deteksi screenshot, biometrik dan izin bawaan pustaka. Pemindaian terbatas nama file dan pola kredensial pada bundel tidak menemukan kecocokan. Pemeriksaan statis tidak menemukan pemanggilan log langsung di sumber aplikasi. Cache pemilih dan ekspor ditangani di finally, penghentian paksa tetap perlu diuji.
- Instalasi bersih, peluncuran mode pesawat tanpa Metro, privasi recent apps dan alur native APK ini belum diuji sesuai pilihan pemilik. Instruksi di README. Data pribadi tetap diblokir. Tunggu hasil manual dan persetujuan terpisah untuk fase berikutnya.

## Phase 16.1 · UI/UX Refinement & Localization

Implementasi revisi berdasarkan feedback pengguna pasca APK internal Phase 16. Seluruh perubahan berada di `mobile/` tanpa mengubah web, `shared/finance/`, skema SQLite, application ID, ataupun logika keuangan. Tidak ada emulator, build APK, commit, atau push. Rincian lengkap dan checklist review tersedia di [HANDOFF_16_1.md](HANDOFF_16_1.md).

- **Kalender offline**: `src/data/holidays.ts` memuat daftar resmi Hari Libur Nasional Indonesia dari SKB 3 Menteri (2025: 17 hari, 2026: 17 hari, 2027: 18 hari; cuti bersama dikecualikan). Jumat memakai hijau (`color.positive`), Sabtu/Minggu merah terracotta (`color.negative`), dan libur nasional merah (`color.holiday` `#B42318`) dengan penanda bar, nama libur pada catatan bulan/hari terpilih, serta label TalkBack. Indikator transaksi dan status terpilih tetap dipertahankan.
- **Jumat Berkah**: Pengaturan pengingat infak mingguan tiap Jumat ditambahkan pada `Reminders` (toggle default nonaktif, pilihan preset + waktu kustom `HH:mm WIB`). Dijadwalkan lokal melalui `jumatPlan` dan `expo-notifications` dengan prefix identifier terpisah (`noto.local.jumat.`) tanpa duplikasi, tanpa nominal keuangan, dan tanpa transaksi otomatis. Pemulihan backup menonaktifkan pengingat kembali.
- **Format nominal IDR**: Helper murni `src/ui/moneyInput.ts` (`formatIdrInput`, `parseIdrDigits`, `parseIdrInt`, `applyIdrEdit`) menjaga posisi cursor saat edit tengah, paste, dan backspace termasuk pada titik pemisah. Diterapkan lewat prop `formatIdr` pada `Field` (`WalletParts.tsx`) dan `QuickAdd.tsx` mencakup transaksi (fee, split, talangan), rekening/saldo awal/koreksi, alokasi, anggaran, kartu/cicilan, saham IDR, emas, jadwal berulang, dan struk OCR IDR. Input non-uang (lot, berat, persentase, tanggal, PIN, 4 digit kartu, USD) tetap tidak diformat rupiah dan nilai internal tetap integer.
- **Bahasa Indonesia default**: Default `DemoSession` dan `vault.options` diubah menjadi `"id"` sambil mempertahankan preferensi tersimpan pengguna. Pilihan bahasa di layar Welcome disimpan saat profil baru dibuat. Terminologi diperbarui (`Kewajiban`, `Koleksi`, `Dana Tersedia`, `Anggaran Bulanan`, `Kekayaan Bersih`, `Aset`, `Riwayat`, `Beranda`, `Aktivitas`, `Dompet`, `Analisis`).
- **Wallet Overview & Splash**: Kartu Kekayaan Bersih dirapikan menjadi dua kolom 50:50 (`Aset` kiri, `Kewajiban` kanan) dengan garis pemisah vertikal, ilustrasi sunrise dipertahankan, tinggi lebih ringkas, dan fallback vertikal hanya untuk layar sempit/font aksesibilitas besar. Splash cold-start 5 detik (`src/features/Splash.tsx`) menampilkan urutan ivory → dompet → `Noto.` → `Noto urip, noto finansial.` → transisi keluar sambil menjalankan inisialisasi di latar belakang, hanya sekali saat cold start, menghormati reduced motion, tanpa menampilkan saldo.
- **Nama aplikasi**: Launcher name diubah ke `Noto` di `app.json`, `scripts/build-internal.ps1`, dan `android/app/src/main/res/values/strings.xml` dengan mempertahankan package ID (`com.scoppergabbann.noto.demo` dan `com.scoppergabbann.noto.internal`).

Verifikasi aktual dari `mobile/`:

```powershell
npm.cmd run typecheck                          # EXIT 0
npm.cmd run lint                               # EXIT 0 (0 error, 0 warning)
npm.cmd test -- --silent --no-verbose          # EXIT 0 (11/11 suite, 138/138 tes lulus)
```

Suite baru `tests/phase16_1.test.tsx` (9 tes) menguji klasifikasi kalender & jumlah libur resmi 2025–2027, formatter IDR & posisi cursor, `jumatPlan`, notifikasi privat Jumat Berkah tanpa duplikasi, persistensi tanpa transaksi otomatis, default bahasa Indonesia & terminologi wajib, serta urutan splash 5 detik dengan reduced motion. Belum diuji di emulator/perangkat fisik atau build APK baru.

### Review Phase 16.1

- Memperbaiki nominal rupiah saat tempel dan edit, memadukan penanganan kursor Quick Add dengan form lain, serta menolak nominal tidak valid dan terlalu panjang tanpa pemotongan.
- Memperbaiki sakelar Jumat Berkah saat draf jam tidak valid, validasi waktu pemulihan, pembatalan notifikasi setelah pemulihan berhasil dan penjelasan privasi notifikasi. Menyesuaikan perhitungan lebar kolom Dompet dan pemeriksaan label Noto untuk APK internal.
- `npm.cmd run typecheck`, `npm.cmd run lint` dan `npm.cmd test -- --silent --no-verbose` lulus dari mobile. Hasil akhir 142/142 tes dalam 11 suite. Sintaks kedua skrip PowerShell dan metadata app.json diperiksa secara statis.
- Tanpa build APK atau emulator. Uji manual tersisa untuk kursor keyboard Android, notifikasi perangkat, tampilan Dompet pada font besar, splash dan label launcher.

## Phase 16.2 · Emas batangan

- Melanjutkan implementasi parsial Helium. Memisahkan kepemilikan awal dari pembelian, menambahkan Pegadaian dan Toko Emas Gadjah, serta menjaga modal dan laba yang tidak diketahui. Satu panel dipakai untuk Ringkasan, Koleksi dan Riwayat.
- Pengujian sintetis membuktikan kas Rp500.000 tetap sama saat menambah emas lama. Setelah penjualan bersih Rp1.290.000, kas menjadi Rp1.790.000. Pembelian baru Rp1.010.000 dari Rp2.000.000 menyisakan Rp990.000 tanpa konsumsi. Tes mencakup penguncian, profil lain, pemulihan dan bahasa Indonesia dengan font besar.

Dari `mobile/`, `npm.cmd run typecheck`, `npm.cmd run lint` dan `npm.cmd test -- --silent --no-verbose` lulus. Hasil mobile 151/151 tes dalam 12 suite. Regresi web pada salinan lokal terpisah dengan kode shared terbaru lulus typecheck dan 54/54 tes. Lint web menghasilkan 0 error dan 23 peringatan seperti baseline.

Tanpa build APK, ADB atau emulator. Kelancaran transisi, posisi gulir dan tampilan pada perangkat asli masih perlu uji manual. Langkah uji dan file terkait ada di [HANDOFF_16_2.md](HANDOFF_16_2.md).

## Phase 16.3 · Posisi saham IDX

Posisi awal per sekuritas mencatat jumlah lot dan harga rata-rata tanpa mendebit RDN. Pengujian dua lot pada Rp1.250,50 membuktikan modal Rp250.100. Setelah harga manual Rp1.400, nilai menjadi Rp280.000. Penjualan parsial, pembukuan terpisah lintas RDN, pengulangan ID, pemulihan backup serta penguncian diuji.

Dari `mobile/`, `npm.cmd run typecheck`, `npm.cmd run lint` dan `npm.cmd test -- --silent --no-verbose` lulus dengan 155/155 tes di 13 suite. Salinan web lokal terpisah dengan shared terbaru lulus typecheck dan 54/54 tes. Lint web tetap memiliki 23 peringatan dan 0 error. Tanpa build APK, ADB atau emulator.

Harga online belum aktif. Panduan uji visual dan kebijakan valuasi tersedia di [HANDOFF_16_3.md](HANDOFF_16_3.md).

## Phase 16.4 · Harga online opsional

Yahoo Finance untuk katalog tetap 40 kode IDX dan Logam Mulia API untuk buyback Galeri 24. Adaptor membaca 40 saham dan 29 produk pada uji langsung di komputer. Harga manual tetap diprioritaskan. Opsi jaringan per profil hanya tersedia pada versi yang mendukung internet dan profil di luar Explore Demo.

Typecheck dan lint mobile lulus. `npm.cmd test -- --silent --no-verbose` lulus 159/159 tes dalam 14 suite. Regresi web terpisah dengan shared terbaru lulus typecheck dan 54/54 tes, dengan 23 peringatan lint seperti baseline. Sintaks PowerShell dan dua konfigurasi izin diperiksa tanpa menjalankan build. Tanpa APK, ADB atau emulator.

[Catatan sumber, batasan, dan uji manual](HANDOFF_16_4.md).

## Phase 16.5 · Pindai pembayaran BCA Virtual Account

Parser membaca nama produk, rupiah, tanggal dan waktu. Pengguna wajib memilih rekening dan mengonfirmasi. Tes mencakup format Inggris dan Indonesia, konflik nominal, status gagal serta dampak pada saldo.

Typecheck, lint dan 163/163 tes mobile (14 suite) lulus. Build internal ARM64 dengan -OnlinePrices berhasil. APK Noto-Internal-Prices.apk (53.199.474 byte) lolos pemeriksaan paket, izin, bundle, tanda tangan dan SHA-256. Identitas paket dan sertifikat sama dengan APK Phase 16. Tanpa emulator atau ADB. OCR gambar asli belum diuji di perangkat.

[Panduan uji manual](HANDOFF_16_5.md).

## Revisi setelah 16.5 · Nonaktifkan pengelolaan saham dan emas

Menu dan navigasi portofolio disembunyikan, termasuk harga pasar, pembaruan harga otomatis dan pengingat target. Kepemilikan lama tetap dihitung dengan nilai terakhir yang tersedia. Riwayat dan ringkasan aset lama hanya bisa dibaca. Tidak ada migrasi data.

Typecheck dan lint lulus. Jest mobile lulus 164/164 dalam 14 suite, termasuk pengujian menu default dan tes lama dengan portofolio diaktifkan khusus dalam tes. Coba buka Beranda, tekan lama tombol tambah, lalu periksa Dompet → Aset. APK 16.5 sebelumnya belum memuat revisi ini. Tanpa build atau emulator.

## Phase 16.6 · Saham IDX

Dompet → Aset → Saham untuk IDR. Satu kartu per emiten, rincian per sekuritas, harga Yahoo opsional, pencatatan awal dan koreksi tanpa kas, beli/jual dengan biaya otomatis dan dividen. Rekening opsional. Tidak membuka kembali alur lama dan emas.

Typecheck dan lint mobile lulus. Jest 172/172 dalam 15 suite, termasuk SQLite, cache hari sebelumnya saat offline, koreksi per sekuritas, pembulatan biaya, pembelian melalui bank, timer dan pembatalan. Typecheck serta 54/54 tes web terpisah lulus dengan shared terbaru. Pratinjau React Native Web menggunakan data sintetis. Tanpa build APK, ADB, emulator atau pengujian Yahoo langsung.

[Uji manual, perhitungan dan batasan](HANDOFF_16_6.md).

## Phase 16.7 · Emas batangan dan ornamen

Dompet → Aset → Emas. Kartu per pembelian, modal dan jumlah keping, harga per gram atau total, buyback manual per merek dan otomatis per produk, grafik, penjualan sebagian, koreksi serta dokumentasi terenkripsi. Ornamen pegunungan Dompet, batangan Emas dan diagram Analisis. Ringkasan Dompet tanpa pemisah vertikal.

Typecheck dan lint mobile lulus. Jest 178/178 pada 16 suite, web terpisah lulus typecheck dan 54/54 tes. Pemeriksaan layout React Native Web 390 dp dan 360 dp dengan skala 1,3. Tanpa build APK, ADB atau emulator. [Pengujian manual dan batasan](HANDOFF_16_7.md).

### Build internal 16.7

APK arm64-v8a dengan `-OnlinePrices` berhasil dibuat (53.271.662 byte). Verifikasi paket, manifest, library, bundle JS dan tanda tangan lulus. Paket dan sertifikat sama dengan 16.5. Tanpa ADB atau emulator. Pengujian perangkat dilakukan manual oleh pengguna.

SHA-256 `1C91B65F975E2A4A2A2772EC2864CE4197CFB33786171AC47BA8C733AEF62884`

### Perbaikan transisi setelah build 16.7

Saham dan Emas memakai panel di dalam Activity Android agar dialog tidak dibuka ulang dengan efek pudar. Formulir penuh ini tidak lagi menggulir otomatis ke akhir saat keyboard mengubah ukuran layar. Typecheck dan lint lulus, Jest 180/180 termasuk navigasi kembali dari kedua formulir. Belum masuk APK di atas. Tanpa emulator. Uji manual melalui Dompet → Aset → Saham atau Emas → detail → kembali → tambah. Periksa kedipan dan posisi input saat keyboard dibuka dan ditutup. Panduan anti-slop eksternal tidak tersedia di checkout.

### Build internal 16.7 fix1

APK ARM64 dengan harga online dan perbaikan transisi berhasil dibuat (53.271.742 byte). Verifikasi bundle, manifest, library, tanda tangan dan checksum lulus. Paket dan sertifikat sama dengan 16.7. Uji transisi di perangkat masih menunggu pengujian manual. Tanpa emulator atau ADB.

SHA-256 068D3AA46D4A726F1FA01F0FF9EA85C567EC0F3BDE03FFCAD712840FB5BFBADE

### Penyesuaian input setelah 16.7 fix1

Tombol tambah Saham dan Emas memakai ikon vektor 19 dp dalam lingkaran 34 dp dengan target sentuh minimal 48 dp. Input lot dan keping menampilkan pemisah ribuan Indonesia. Formulir tanggal dan jam memakai papan angka dengan pemisah otomatis. Typecheck dan lint mobile lulus, Jest 181/181 termasuk simpan 10.000 lot dengan AVG Rp1.000 dan modal Rp1.000.000.000. Uji manual berikutnya mencakup posisi ikon, edit angka di tengah dan keyboard perangkat. Belum build ulang atau menjalankan emulator.

### 16.9 · Validasi harga online

Adapter mobile di Node pada 23 Desember 2026 WIB membaca 40 kode IDX dan 29 produk emas dari katalog publik. Respons HTTP 200 bukan jaminan harga real-time. Tanpa data portofolio, emulator, ADB atau APK baru.

Dua tes gagal sebelum perbaikan dan lulus sesudahnya untuk harga Jumat serta produk emas yang hilang dari respons. Posisi sintetis 2 lot dengan modal Rp240.000 dinilai Rp300.000 setelah kutipan Jumat diterima hari Minggu. Kekayaan bersih naik Rp60.000, kas tetap dan penyegaran ulang tidak menggandakan jurnal. Typecheck dan lint mobile lulus. Jest 184/184, Vitest web 54/54 di salinan sementara karena dependensi web tidak terpasang di root. [Batasan dan uji manual](docs/MARKET.md).

### 16.10 · Penyimpanan lokal, backup dan migrasi

Transaksi yang dikonfirmasi tetap memakai penyimpanan SQLite langsung. Koneksi utama SQLCipher meminta synchronous=FULL. Migrasi memeriksa quick_check dan foreign_key_check sebelum commit. Profil menampilkan waktu pemeriksaan file yang cocok dan perubahan sejak verifikasi. File identik tidak menawarkan penggantian. Tidak ada perubahan format backup atau kunci pemulihan yang disimpan.

Tiga kasus gagal sebelum perbaikan. Setelahnya tes mencakup pembukaan ulang file SQLite, isolasi profil, pemeriksaan lampiran, PIN, kegagalan migrasi dan tampilan verifikasi. Typecheck dan lint mobile lulus. Jest 187/187, web Vitest 54/54 di salinan terpisah. Tanpa APK, ADB atau emulator. Backup eksternal masih manual. Panduan anti-slop eksternal tidak tersedia di checkout. [Langkah uji dan batasan](HANDOFF_16_10.md).

### 17.1 · Skema SQL dan RLS lokal

[Kontrak dan panduan](../cloud/README.md) untuk proyek baru. Skema noto berisi 19 tabel, RLS per pemilik, jurnal berversi dan metadata sinkronisasi. Peran tulis API belum terhubung. PGlite dalam memori dengan dua identitas sintetis lulus 5/5 tes setelah npm ci di cloud. Auth hanya simulasi. Belum menguji Supabase staging, Google Login, Storage atau sinkronisasi perangkat. Tanpa perubahan skema web, akses Supabase, build APK, emulator atau ADB.

### 17.1.1 · Identitas noto_writer

Migrasi 0002 diterapkan ke noto-staging dan riwayat cocok dengan lokal. Fungsi noto.current_owner_id() memakai SECURITY INVOKER. Verifikasi katalog menunjukkan EXECUTE untuk penulis, tanpa akses anon dan authenticated ke fungsi. Skema auth tetap dibatasi. RLS paksa 19 tabel, 44 policy, tanpa izin tulis langsung authenticated. Enam tes lokal PGlite lulus termasuk sesi tanpa identitas dan dua pemilik. Sesi API nyata belum diuji. Tanpa build APK, ADB atau emulator.

### Phase 17.2.1 · Google Auth staging dan tamu lokal

Integrasi Android Credential Manager dan Supabase Auth SDK khusus opsi StagingAuth. PIN lokal, konfirmasi identitas, SecureStore per profil, pembaruan sesi dan keluar tanpa unggahan data keuangan. Explore Demo tetap terpisah. File konfigurasi publik lokal diabaikan Git. Google aktif, login anonim nonaktif dan email masih aktif di server saat cek baca saja.

Typecheck dan lint lulus. Jest mobile 194/194, PGlite 6/6, web terpisah 54/54. Kompilasi Kotlin modul Noto serta bundel Android dan pemeriksaan penanda sensitif lulus. Tidak membuat APK, menjalankan ADB, emulator atau login Google nyata. Uji perangkat dan batasan tersedia di [panduan](HANDOFF_17_2_1.md).

## 17.3 dan 17.4 · API dan sinkronisasi dua arah

Migrasi 0003 dan noto-api v1 aktif di noto-staging. JWT aktif, permintaan anonim mendapat 401. RLS dipaksa untuk sync_heads. Hak baca langsung dan eksekusi RPC ditolak bagi anon dan authenticated. Snapshot per UID, antrean SQLite v9, persetujuan per profil, retry idempoten serta penghentian saat konflik. Komponen profil memakai tema yang ada. Empat panduan UI eksternal tidak tersedia di .agents/skills.

Typecheck dan lint mobile lulus. Jest 200/200, backend 8/8, typecheck dan tes web terpisah 54/54. Simulasi dua perangkat lokal mencakup pengiriman ulang, alokasi, anggaran, saham, emas dan konflik. Belum ada login Google nyata atau tes dua ponsel. Tanpa APK, ADB atau emulator. Batas, risiko, cara mencoba dan penghentian uji ada di [panduan 17.3 dan 17.4](HANDOFF_17_3_4.md).

### APK internal 17.4 untuk uji manual

Build ARM64 dengan StagingAuth dan OnlinePrices berhasil. Hasil lokal dist/internal/Noto-Staging.apk berukuran 53.698.089 byte dengan SHA-256 F005B210968B32B4923BBC9ACCB1A7B94A7D44B1326DDBB9C0EF2B9803114247. Paket, versionCode 1 dan sertifikat debug sama dengan Noto-Internal-Prices.apk. Verifikasi tanda tangan, manifest, konfigurasi staging, penanda sinkronisasi dan checksum lulus. Belum diinstal, tanpa emulator atau ADB. Cadangkan data sebelum memperbarui dan uji dengan profil sintetis sesuai HANDOFF_17_3_4.md.

## 17.6 · Konflik dua perangkat

Milestone 17.4 sudah dikirim ke mobile-development pada 9092a3e. Pemilik melaporkan login, sinkronisasi, pemeriksaan data staging dan pemulihan setelah Clear Data berhasil. Backup historis 17.5 ditunda.

17.6 menambahkan pratinjau dan pilihan nominal untuk konflik sederhana, konfirmasi penggabungan koreksi pada ID berbeda serta pembacaan ulang saat pengiriman bersamaan ditolak. Riwayat koreksi dipertahankan dan hanya versi terakhir yang berlaku. Konflik kompleks tetap ditahan. Lihat [skenario dan batasan](HANDOFF_17_6.md).

Dari mobile, npm run typecheck dan npm run lint lulus. npm test lulus 206/206 termasuk 11 uji sinkronisasi. npm test di cloud lulus 8/8 dan baseline web terpisah 54/54. Tanpa migrasi server, build APK, ADB, emulator atau uji dua perangkat fisik. Komponen profil mengikuti tema dan komponen nominal terlindungi yang ada. Empat panduan UI eksternal tidak tersedia di checkout.

## 17.5 dan 17.7 · Cadangan terenkripsi dan lampiran

Cadangan manual, harian saat profil aktif, retensi mingguan, pratinjau dan pemulihan dengan PIN serta salinan pengaman. Lampiran yang cocok dapat dipulihkan terpisah tanpa mengganti transaksi. Default nonaktif. Pemulihan penuh berlaku lokal dan mematikan sinkronisasi serta cadangan otomatis. Kunci pemulihan diperlukan di perangkat baru.

noto-vault v1 aktif di noto-staging. Gateway JWT aktif dan tes anonim mendapat 401. RLS storage.objects aktif tanpa kebijakan akses langsung saat pemeriksaan. Bucket privat dibuat saat permintaan Google terverifikasi pertama. Belum ada uji unggah atau pemulihan dengan akun nyata. Tanpa APK, emulator atau ADB.

Typecheck, lint, Jest mobile 212/212, backend 11/11 dan baseline web terpisah 54/54 lulus. Uji sintetis meliputi PIN dan kunci salah, perubahan setelah pratinjau, pembatalan saat terkunci, kerusakan arsip, unggahan pengaman gagal, retensi serta dua pemilik. Panduan UI eksternal tidak tersedia di checkout. Lihat [langkah uji dan batasan](HANDOFF_17_5_7.md).

## 17.8 · Keamanan dan privasi

Pengujian regresi dan perbaikan mencakup pembatasan screenshot untuk menu cloud, siklus sesi dan token, logout bila SecureStore gagal, masa berlaku pratinjau 120 detik, pemberitahuan privasi dan pemeriksaan konfigurasi APK. Pemeriksaan metadata staging hanya baca. Tidak ada deploy atau perubahan server.

Typecheck dan lint lulus. Jest mobile 216/216, backend 11/11, baseline web terpisah 54/54. Dua APK internal lama dengan label Noto lulus pemeriksaan statis. APK lama berlabel Noto Internal ditolak. Belum ada build 17.8, ADB, emulator atau uji perangkat. Lihat [laporan audit dan syarat uji](HANDOFF_17_8.md). Perubahan tampilan menggunakan komponen yang sudah ada karena panduan UI eksternal tidak tersedia di checkout.

## Sesi PIN 15 menit setelah 17.8

Kembali dari aplikasi lain sebelum 15 menit sejak verifikasi PIN terakhir memulihkan akses untuk profil yang sama. Perpindahan aplikasi tidak memperpanjang batas. Layar tetap disembunyikan dan pekerjaan cloud dihentikan ketika Noto ditinggalkan. Kunci saldo, logout, ganti profil, atau proses dihentikan membatalkan sesi. Konfirmasi tindakan sensitif tetap menggunakan PIN.

Typecheck, lint dan Jest mobile 217/217 lulus. Uji sintetis mencakup 14:59, batas 15:00, jam mundur, pembukaan baru, penguncian manual, Google, pengingat dan hasil kamera yang terlambat. Coba di HP dengan berpindah aplikasi lalu kembali sebelum dan setelah batas waktu. Tanpa build APK, emulator, ADB atau push.

## 18A · Warna dan jarak

Tema bersama memakai latar #F7F7F5 untuk halaman utama, navigasi dan panel. Splash dan login tetap memakai gading. Jarak antarblok Page 20 dp, tepi halaman dan isi kartu standar 16 dp, jarak isi 12 dp, radius kartu 22 dp. Bayangan dibuat lebih lembut. Ukuran tombol dan logika transaksi tidak berubah. Acuan lokal DESIGN.md dan PHASE_18.md. Empat panduan eksternal anti-slop tidak ditemukan di repo.

Typecheck, lint empat berkas UI, Jest index.test.tsx 57/57 lulus. Kontras 15 pasangan teks pada latar paper, canvas dan sand minimal 4,60:1. Web tidak diubah. Tanpa APK dan emulator. Di HP cek jarak antarkartu Beranda, Aktivitas, Dompet dan Analisis, terutama pada font besar dan layar pendek karena konten bisa memerlukan gulir tambahan. Ikon dan perilaku tombol + belum diubah pada tahap ini.

## 18A.2 · Ikon, pintasan dan navigasi

Ketuk +, tekan lama dan aksi aksesibilitas membuka pemilih transaksi. Ikon pintasan berlatar pastel, label menyesuaikan lebar dan skala font. Navigasi memakai warna aktif karamel dan tombol tengah bersudut membulat. Saat terkunci hanya pemasukan dan pengeluaran tersedia. Setelah membuka saldo IDR, Investasi menuju Saham IDX dan Emas yang sama dengan Dompet. Fitur portofolio lama tetap nonaktif.

Typecheck, lint tujuh berkas dan Jest index.test.tsx 59/59 lulus. Uji mencakup akses terkunci, empat kombinasi lebar dan skala font, kedua pintasan investasi serta kembali ke tab asal. Tanpa build APK, emulator atau perubahan web. Saat uji HP nanti, periksa ikon, jarak label saat font besar serta TalkBack, lalu buka + dari Aktivitas dan tutup tanpa memilih untuk memastikan tab asal tetap aktif.


## 18B–18D · Beranda, transaksi, Dompet dan investasi

- 18B memperbarui kartu Beranda, indikator anggaran dan ikon Aktivitas. Keypad hanya angka, 000 dan hapus. Panel mengikuti kolom aktif. Form transaksi baru menyimpan isian per jenis selama pemilih tetap terbuka. Tinjauan menampilkan rincian dan total debit sebelum simpan.
- 18C memisahkan rekening dan investasi, menonjolkan tagihan terdekat serta progres cicilan. Target tabungan tersimpan di preferensi lokal per profil dan mata uang. Mengubah target tidak membuat transaksi. Alokasi tetap mengikuti jurnal. Target tidak ikut sinkronisasi jurnal.
- 18D menambah filter sekuritas pada ringkasan dan daftar saham. Detail emiten tetap menggabungkan semua sekuritas dengan rincian per sekuritas. Ada tab riwayat dan dividen. Emas memiliki tab koleksi, buyback per gram dan riwayat. Penjualan dimulai dari keping pilihan. Posisi gulir tiap tab investasi diingat selama panel aktif.

TypeScript, ESLint dan 221 tes Jest dalam 19 suite lulus. Regresi mencakup tinjauan sebelum simpan, pergantian jenis, target Rp3 juta dengan alokasi Rp750 ribu dan saldo rekening tetap, dua sekuritas, dividen, harga emas dan penjualan. Acuan lokal Dark Espresso dipakai karena empat panduan eksternal tidak tersedia. Web tidak diubah. Tanpa APK, emulator atau akses layanan produksi.

Uji HP berikutnya dengan font besar dan layar pendek. Cek visibilitas nominal dan catatan saat keyboard muncul, kembali dari tinjauan, perbandingan cicilan, kemudian buka detail saham dan emas dari daftar yang sudah digulir. Pemulihan draf terenkripsi sesudah pindah aplikasi atau proses Android berhenti belum tercakup.


## 18E–18G · Analisis, profil dan pemulihan sesi

- 18E menambahkan periode 1, 3 dan 6 bulan beserta rincian bulanan yang bisa diketuk. Hanya arus dan pengeluaran dijumlahkan. Kesehatan keuangan, kalender harian serta penyimpanan rekap memakai satu bulan. Anggaran menandai kategori mendekati batas atau melampaui batas. Kalender menyesuaikan lebar layar dan skala font.
- 18F mengelompokkan Profil, memperbarui tampilan PIN dan layar masuk, menyamakan slogan “Noto urip, noto financial.” serta memperjelas status sinkronisasi dan akses lokal saat offline.
- 18G menambahkan aksi pada Aktivitas kosong, tampilan pemuatan dan pesan galat, nominal dalam konfirmasi hapus, serta pemulihan tab, filter, gulir halaman utama dan sejumlah formulir. Draf yang sumbernya berubah versi tidak dapat menimpa transaksi baru.
- Migrasi SQLite lokal menambah tabel ui_resume. Satu catatan terenkripsi per profil berisi kontrol terpilih dan versi edit. Catatan diambil sekali setelah akses sah, dihapus saat keluar atau penggantian data profil, tidak masuk antrean sinkronisasi atau cadangan. PIN, token, foto, OCR mentah dan pratinjau pemulihan tidak didaftarkan. Tidak ada perubahan Supabase. Hindari menurunkan versi APK setelah migrasi karena kode lama menolak versi basis data yang lebih baru.

TypeScript, ESLint dan 223 tes Jest dari 19 suite lulus. Pengujian mencakup agregasi cicilan lintas bulan, kembali ke Dompet, draf pengeluaran dan emas, akses setelah pembuatan ulang objek aplikasi, logout dan pencatatan satu kali. Web tidak diubah. Acuan desain lokal dipakai karena empat panduan eksternal tidak tersedia. Tanpa APK, emulator, akses cloud langsung atau push.

Uji HP berikutnya dengan pilihan 3 dan 6 bulan, font besar, keyboard serta perpindahan ke aplikasi bank. Coba kembali sebelum dan sesudah 15 menit, matikan proses setelah masuk latar belakang, periksa jumlah transaksi lalu pindah profil. Draf membutuhkan peristiwa latar belakang dan ruang penyimpanan. Konfirmasi destruktif, koreksi posisi investasi dan beberapa panel lanjutan tidak dipulihkan. Alur eksternal yang diprioritaskan dapat menggantikan draf aktif. Uji visual dan lifecycle Android nyata masih diperlukan.


## 18H.1–18H.4 · Penyelarasan desain dan audit

Aktivitas memakai dua kartu ringkasan, filter satu ketukan, pencarian dan kalender di header serta grup transaksi per hari. Analisis menampilkan arus bersih, tren per minggu atau bulan dan diagram pengeluaran yang bisa dipilih. Profil menampilkan identitas, status sinkronisasi, keamanan, dua kontrol privasi, bahasa dan mata uang. Opsi samarkan saldo hanya untuk kartu saldo Beranda setelah akses dibuka.

Audit kode terhadap desain beserta perbedaan dan langkah uji HP ada di [HANDOFF_18H](docs/HANDOFF_18H.md). TypeScript, ESLint dan 224 tes Jest dalam 19 suite lulus. Uji meliputi pencarian dan transfer, pilihan grafik dan kategori, email tersamarkan, edit nama, sakelar terpisah dan penguncian PIN. Acuan lokal dipakai karena empat panduan desain eksternal tidak tersedia. Web, server dan perhitungan jurnal tidak diubah. Tanpa build APK, ADB atau emulator. Uji tampilan di perangkat belum dilakukan.

## 18I · Tindak lanjut audit 18H

Beranda menampilkan Saldo tersedia dan tombol untuk melihat Kekayaan Bersih. Ikon informasi membuka rincian, lalu Saldo Kas membuka daftar rekening. Empat pintasan tampil di versi internal yang mendukung Pindai. Input transaksi IDR berbahasa Indonesia menampilkan terbilang. Ornamen Beranda dan Saham memakai SVG dari desain lokal. Empat panduan desain eksternal tidak tersedia.

Anggaran dan Kalender berbagi pilihan bulan dan mata uang. Ringkasan memakai kategori induk sekali saja. Kalender memakai pengaturan Jumat Berkah yang sama dengan Pengingat. Profil membuka Data saya dengan tab Sinkronisasi dan Cadangan bila kedua layanan tersedia dan akun terhubung. Selama pemulihan, tab dan tombol keluar Google disembunyikan.

Tanggal beli, jual dan dividen IDX serta penjualan emas dapat dipilih sampai hari ini. Jurnal menolak penyisipan sebelum transaksi terakhir pada posisi sekuritas atau pembelian emas terkait, sebelum pembukaan rekening yang dipilih, atau melintasi pemecahan saham. Saldo awal dan koreksi tetap dicatat hari ini. Tanggal beli emas lama tetap terpisah dari tanggal jurnal.

TypeScript, ESLint dan 235 tes Jest dalam 20 suite lulus. Cakupan meliputi saldo terkunci, pintasan Pindai, tanggal tersimpan, biaya dan laba penjualan, kalender serta akses cadangan. Web dan server tidak diubah. Tanpa APK, emulator, ADB, cloud langsung atau push.

Uji manual berikutnya di HP dengan data sintetis. Coba font besar, keypad dan nominal panjang, kembali dari kamera, ganti bulan di kedua tab, lalu periksa izin pengingat Jumat. Bandingkan saldo dan riwayat setelah transaksi mundur. Pastikan tab Cadangan tidak dapat ditinggalkan saat kunci pemulihan ditampilkan melalui navigasi tab. Tampilan dan transisi perangkat belum diverifikasi.

## 18I · Perbaikan kalender setelah uji HP

Kalender Anggaran dan Aktivitas memakai baris tujuh kolom fleksibel tanpa lebar minimum atau gulir horizontal. TypeScript, ESLint dan 236 tes Jest lulus. Regresi dengan simulasi 320 dp dan skala font 2 memeriksa enam baris Mei 2027 serta pemilihan tanggal 30 dan 31. Tes komponen tidak mengukur hasil render Android. Pada APK berikutnya periksa tepi kanan dan baris terakhir di kedua layar. APK sebelumnya belum memuat perbaikan ini. Pengaturan kategori masih mengubah nama dan ikon kategori bawaan.

## 18I.1 · Kategori pribadi

Tambah kategori dari Profil dan kategori, transaksi pemasukan atau pengeluaran, dan Atur anggaran. Kategori pengeluaran mendukung satu tingkat subkategori. Nama, ikon dan warna dapat diubah. Arsip menyembunyikan pilihan tanpa mengubah ID pada riwayat. Batas induk mencakup pengeluaran anak satu kali. Label bawaan tetap preferensi lokal.

Format jurnal membawa metadata custom opsional. Perubahan nama dan arsip memicu sinkronisasi meski tidak ada transaksi baru. Perbedaan kategori pada perubahan serentak menghentikan penggabungan otomatis. Validator noto-api telah diperbarui di checkout lokal. Sebelum menguji sinkronisasi di staging, deploy fungsi noto-api dan gunakan klien baru di semua perangkat. Versi lama tidak memahami field custom. Tidak ada deployment, build APK atau emulator pada sesi ini.

TypeScript, lint, 239 tes mobile dan 11 tes cloud lokal lulus. Simulasi dua perangkat memeriksa kategori, batas, perubahan label dan arsip. Coba di HP dengan transaksi sintetis, ubah nama, periksa rincian, anggaran dan Analisis, lalu arsipkan dan pulihkan. Impor CSV masih memakai kode bawaan. Tampilan perangkat dan sinkronisasi staging belum diuji.

## 18I.2 · Mesin insight keuangan

Laporan periode menyediakan readSignals() untuk bulan terakhir yang dipilih, termasuk pada grafik 3 dan 6 bulan. Perhitungan lokal dijalankan ketika diminta. Hasil top berisi maksimal lima insight, all memuat seluruh hasil. Utamakan tunggakan, kekurangan cadangan, jatuh tempo dalam tujuh hari, pelanggaran anggaran dan arus kas negatif. ID sumber disediakan untuk penelusuran setelah akses dibuka. Nama rekening, merchant dan catatan bebas tidak disalin ke hasil.

Bulan berjalan dibandingkan hingga hari yang sama atau hari terakhir bulan yang lebih pendek. Dua bulan selesai dibandingkan penuh. Perbandingan ditahan jika riwayat tidak mencakup awal bulan sebelumnya. Transaksi kecil memakai nominal bersih di bawah Rp25.000. Proyeksi linier baru tersedia setelah tujuh hari dengan riwayat dari awal bulan. Jumat Berkah menghitung Jumat unik dengan tag infak atau infaq. Perubahan nilai investasi dipisah dari hasil penjualan dan dividen. Fitur portofolio tetap mengikuti portfolioEnabled() yang saat ini nonaktif.

TypeScript, ESLint dan 248 tes Jest dalam 21 suite lulus. Jalankan npm test -- --runTestsByPath tests/monthlySignals.test.ts untuk sembilan skenario sintetis termasuk refund, cicilan dan tahun kabisat. Belum ada tampilan baru atau skor. Uji perangkat setelah 18I.4 dengan mengganti bulan dan mata uang, membuka rincian serta mengunci aplikasi. Tanpa build APK, emulator, cloud langsung atau push.

## 18I.3 · Skor kesehatan keuangan

readHealth() menghitung skor bulan terpilih secara lokal pada saat diminta. Periode grafik 3 dan 6 bulan tetap memakai bulan terakhir. Skor dan selisih dikembalikan tanpa mengubah jurnal. Aturan awal versi 1 adalah asumsi produk yang dapat disesuaikan di src/data/healthScore.ts.

- Tabungan 25 poin, naik linier hingga rasio 20%. Anggaran 20 poin berdasarkan proporsi beban kategori positif di dalam batas. Terapkan batas anak lalu induk sekali.
- Cicilan 20 poin, turun linier menuju nol saat pembayaran ditambah sisa jatuh tempo bulan ini mencapai 50% pemasukan. Tunggakan memberi nol pada komponen ini dan memprioritaskan status Perlu perhatian.
- Dana darurat 20 poin untuk alokasi setara tiga bulan beban. Bulan berjalan memakai beban bulan lengkap sebelumnya. Arus kas 15 poin jika tidak negatif dan turun linier hingga nol saat defisit setara pemasukan.
- Poin dibulatkan per komponen. Sehat mulai 80, Cukup mulai 60, selebihnya Perlu perhatian. Skor sementara mulai tanggal 7 dengan riwayat dari awal bulan, pemasukan dan beban positif, batas anggaran positif serta acuan beban lengkap. Alasan kekurangan data dikembalikan bila skor belum tersedia. Perbandingan hanya untuk dua bulan penuh atau tanggal setara pada dua periode parsial.

TypeScript, lint dan 254 tes Jest dari 22 suite lulus. Enam skenario di tests/healthScore.test.ts mencakup batas, perbandingan, isolasi mata uang, dana darurat, subkategori dan cicilan parsial. Saat 18I.4 tersedia, uji kondisi data kosong, tunggakan, dan pergantian bulan. Hasil bergantung pada kelengkapan pencatatan. Belum ada UI skor, build APK, emulator atau akses cloud.

## 18I.4 · Kartu bulanan di Analisis

Bagian bawah Analisis menampilkan bulan terpilih, skor kesehatan dan rincian lima komponen, atau alasan data belum cukup. Grafik 3 dan 6 bulan memakai bulan terakhir untuk kedua kartu. Lima insight prioritas bisa diperluas. Ketuk baris untuk melihat nominal asli catatan terkait, membuka transaksi yang tersedia dan mengakses anggaran bulan yang sesuai. Angka sumber bisa berbeda dari nilai insight setelah refund, pembagian kategori dan cicilan. Pilihan sembunyikan saldo menutup seluruh kartu. Portofolio tetap mengikuti pengaturan fitur.

TypeScript, ESLint dan 256 tes Jest dalam 22 suite lulus. Uji mencakup skor demo 71, perluasan daftar, buka transaksi dan anggaran, ganti periode, mata uang, sembunyikan saldo dan kunci PIN. Simulasi komponen Indonesia pada 320 dp dengan font 200% belum membuktikan tampilan fisik. Saat uji HP periksa teks panjang, gulir, tombol kembali dan transisi. Belum build APK, menjalankan emulator, mengakses cloud atau push.

## 18I.5 · Integrasi dan APK staging

APK ARM64 dist/internal/Noto-Staging.apk dengan StagingAuth dan OnlinePrices berhasil dibuat. Ukuran 53.824.993 byte. SHA-256 E6B1FAC80CC1CE989970654D86754F97DAF667A9799055323A38475B8E07D5CD. Paket com.scoppergabbann.noto.internal, versionCode 1 dan sertifikat sama dengan APK sebelumnya yang disalin ke dist/internal/previous-E9FA2451D51991C2409D0190748683F8B8E9D4F76737D101B5448061B03F2FD8. Manifest, signature, library, checksum, penanda kalender, kategori, kartu skor dan rincian insight lulus pemeriksaan.

noto-api versi 2 aktif pada noto-staging dengan verifikasi JWT. SHA-256 hasil unduh cocok dengan bundle lokal B01F6F4E36C46EF8B0969FF1567D465501505120DC9C8CA7B154496929728319. Permintaan tanpa login mendapat HTTP 401. Fungsi noto-vault, skema dan RLS tidak diubah. TypeScript, lint, 256 tes mobile dan 12 tes cloud lokal lulus, termasuk kompatibilitas jurnal lama dan validasi kategori pada API. Tanpa emulator, instalasi atau push Git.

Uji manual memakai profil sintetis. Cadangkan data dahulu dan perbarui semua perangkat sebelum sinkronisasi kategori. Pastikan PIN dan data lama tetap tersedia, cek kalender Mei 2027, buat dan ubah kategori, uji sinkronisasi Google, lihat skor dan rincian transaksi, lalu sembunyikan saldo. Belum menguji sesi Google atau sinkronisasi terautentikasi pada perangkat.

## Analisis · Revisi setelah uji HP 18I.5

Skor dan insight mengikuti ringkasan kas sebelum grafik. Syarat skor, rincian kas, transaksi dan rumus dibuka saat diperlukan. Rincian kas menyembunyikan pos nol. Diagram menampilkan tiga kategori pertama dengan nominal dan persentase bila sesuai, lalu pilihan untuk membuka sisanya. Pilih kategori untuk membuka transaksi terkait. Aset dan kewajiban tetap dapat dibuka. Peringatan lama yang mengulang insight dihapus dari rekap. Tidak ada perubahan rumus atau jurnal.

Kategori terpilih di luar tiga besar tetap terlihat saat daftar diringkas. TypeScript, lint dan 257 tes Jest dalam 22 suite lulus. Uji HP berikutnya dengan font besar, saldo tersamarkan, skor belum tersedia, rincian kas, kategori lebih dari tiga dan kalender. Tanpa build APK atau emulator. APK 18I.5 sebelumnya belum memuat revisi ini.

### Profil dan masuk Google

Pembaruan sesi latar belakang tidak lagi membuka Data Saya. Pada konfigurasi Google, pengguna baru memilih Google atau demo. Pemilih Google mendahului PIN baru. Identitas sementara dibatalkan setelah dua menit dan penautan tetap perlu konfirmasi. Profil tersimpan tetap dapat dibuka dengan PIN. Mode tanpa provider tetap lokal.

TypeScript, lint dan 258 tes Jest di 22 suite lulus. Tanpa APK, emulator atau Google asli. Uji HP berikutnya dengan membuka Profil saat sesi diperbarui, membatalkan pemilih Google, kembali dari pemilih, mengonfirmasi PIN dan mencoba demo serta profil lama.

### Audit navigasi sebelum APK

Tinjauan kode tab Beranda, Aktivitas, Dompet, Analisis, portofolio dan Profil. Kategori, berkas dan pengingat memakai Sheet inline Android seperti Profil. Saat kembali ke sesi yang sama, Profil memulihkan halaman utama, bahasa atau keamanan. Penautan, arsip dan edit identitas tidak dipulihkan dari snapshot. Analisis mempertahankan pilihan periode, daftar kategori, skor, daftar insight dan prakiraan yang terbuka.

TypeScript, lint dan 258 tes dalam 22 suite lulus termasuk kembali ke Bahasa & mata uang dan kunci manual. Tanpa build atau emulator. Di HP periksa transisi saat sesi Google diperbarui, tombol kembali dari kategori/berkas/pengingat, serta kembali dari aplikasi lain ke Profil dan Analisis. Kelancaran visual belum diukur.

### Pengingat pencatatan dan sinkronisasi

Profil → Pengingat → Notifikasi. Dua sakelar per profil pribadi, aktif secara default dengan izin Android. Setelah lima hari penuh tanpa pencatatan pemasukan/pengeluaran atau tanpa sinkronisasi berhasil (jika sinkronisasi aktif), jadwalkan pukul 19.00 WIB setiap hari dalam jendela 31 hari. Gabungkan saat bersamaan. Ketuk untuk membuka pilihan tambah atau Profil melalui gerbang PIN. Demo dikecualikan. Akses cepat terkunci memperbarui jadwal pencatatan tanpa membaca saldo. Tidak ada panggilan penjaga server atau jaminan proyek Supabase tidak dijeda.

TypeScript dan lint lulus, 262 tes Jest dalam 22 suite lulus termasuk batas waktu, pembatalan, tujuan ketukan, akses cepat dan persistensi sakelar. Tanpa APK atau emulator. Di HP periksa izin, ketepatan pengiriman Android, ketukan saat terkunci dan jadwal ulang setelah pencatatan atau sinkronisasi berhasil.

### 18J.0 · Espresso Dinamis

Hanya navigasi bawah. Kapsul espresso, tab aktif dengan label dan tombol tambah bulat. Pada ruang sempit atau teks besar, tetap ada ikon, penanda aktif dan label pembaca layar. Hormati pengurangan gerakan. TypeScript dan lint lulus, 263 tes dalam 22 suite lulus. Tanpa APK atau emulator. Uji HP berikutnya dengan berpindah cepat antar tab, memperbesar teks, mengetuk dan menahan tombol tambah.

### 18J.1 · Profil, bahasa dan keamanan

Kartu identitas espresso dan kelompok akun, preferensi, privasi serta sesi. Pilihan bahasa dan mata uang terpisah, contoh nominal dinamis. Halaman Keamanan menyediakan kunci langsung dan penyamaran saldo. Sakelar penyamaran tersedia di luar mode pengembangan. Izin screenshot tetap khusus pengembangan. Profil terkunci tidak menampilkan identitas.

TypeScript, lint dan 264 tes dalam 22 suite lulus. Tes baru mencakup contoh USD, jurnal tetap sama, penyamaran dan kunci manual. Tanpa build APK atau emulator. Di HP periksa teks besar, bahasa, pergantian akun dan status terkunci. Pengujian visual dan sakelar pada build rilis belum dilakukan.

### 18J.2 · Kategori dan templat

Profil → Kategori & templat. Nama tampilan dikelola dari kartu identitas Profil. Kelompok pemasukan dan pengeluaran dengan anak di bawah induk, ikon dan warna dengan pratinjau, serta konfirmasi hapus templat di halaman pengelolaan. ID kategori dan jurnal tetap. Uji HP berikutnya dengan nama panjang, teks besar, arsip induk, pemulihan anak dan batal hapus templat.

TypeScript dan lint lulus. 266 tes Jest dalam 22 suite lulus termasuk persistensi ikon dan warna, subkategori, anggaran dan penghapusan templat tanpa menghapus transaksi. Tanpa APK atau emulator.

### 18J.3 · Pengingat dan transaksi berulang

Pisahkan notifikasi keuangan dan rekap, ringkas status jadwal aktif dan lipat jadwal yang dibatalkan. Formulir bertahap dalam satu layar dengan kategori pribadi, subkategori dan validasi sebelum konfirmasi otomatis. Draf dapat kembali dalam sesi yang sama. Persetujuan otomatis dan pembatalan tidak ikut dipulihkan. Tampilan bersama Jumat Berkah juga digunakan dalam anggaran.

TypeScript, lint dan 267 tes Jest dalam 22 suite lulus, termasuk pemulihan draf tanpa persetujuan otomatis. Tanpa build APK atau emulator. Uji HP berikutnya dengan izin Android, jadwal jatuh tempo, teks besar dan kembali dari aplikasi lain.

### 18J.4 · Berkas dan laporan

Kartu laporan bulanan dengan periode dan mata uang, pemetaan kolom CSV/XLSX per isian, pratinjau bertahap dan hitungan duplikat. Pencarian transaksi, pratinjau lampiran sebelum PIN dan daftar gambar tersimpan dapat dilipat. Detail teknis penyimpanan lokal dipindah ke detail keamanan. Validasi dan penulisan jurnal tetap melalui layanan yang sama.

TypeScript dan lint lulus. 271 tes Jest dalam 22 suite lulus termasuk pemetaan ganda, pratinjau CSV tanpa perubahan jurnal, PIN sebelum ekspor PDF/Excel dan pembatalan pratinjau lampiran. Tanpa APK atau emulator. Uji HP dengan pemilih file Android, gambar nyata, impor file uji dan pembagian laporan. Pengiriman dan kualitas tampilan berkas di perangkat belum diverifikasi.

### 18J.5 · Google, sinkronisasi dan cadangan cloud

Ringkasan akun Google terpisah dari tab sinkronisasi dan cadangan. Status, waktu WIB dan jumlah perubahan lokal/cloud lebih mudah dibaca. Riwayat cadangan diurutkan terbaru dahulu, lima per tampilan awal. Konfirmasi PIN menjelaskan operasi yang dipilih dan memperingatkan penggantian profil lokal. Tidak ada perubahan API atau skema data.

TypeScript, lint dan 271 tes Jest dalam 22 suite lulus. Skenario simulasi Google diperluas untuk urutan arsip, tampilkan lagi, pemulihan profil dan lampiran serta pembatalan tanpa restore. Tanpa build APK, emulator, Google atau Supabase asli. Uji HP berikutnya dengan akun uji, mode offline, teks besar, tampilan PIN dan riwayat cadangan.

### 18J.6 · Rekening, alokasi, anggaran dan target

Formulir Dompet memakai halaman inline dan kelompok isian. Ringkasan saldo bebas dan anggaran menggunakan kartu espresso, rincian saldo bisa dibuka, dan target menampilkan kekurangan serta konfirmasi hapus. Draf rekening, alokasi dan target ikut pemulihan sesi. Sumber alokasi dicocokkan berdasarkan tujuan, jenis dana dan rekening. Konfirmasi arsip dan hapus tidak dipulihkan.

TypeScript, lint dan 272 tes Jest dalam 22 suite lulus, termasuk tiga draf saat berpindah aplikasi serta pembatalan dan penghapusan target tanpa mengubah alokasi. Tanpa APK atau emulator. Uji HP berikutnya dengan nominal panjang, keyboard, peralihan aplikasi dan kalender anggaran.

### 18J.7 · Utang, cicilan dan proyeksi

Detail utang dan kartu, riwayat dan jadwal bertahap, formulir serta tinjauan pembayaran dalam layar inline. Pratinjau menonjolkan kas keluar dan sisa pokok. Rincian sebelum dan sesudah bisa diperluas. Proyeksi menampilkan tunggakan secara terpisah dan memulihkan bulan pilihan dalam sesi aktif. Tanpa perubahan mesin keuangan.

TypeScript dan lint lulus. 274 tes Jest dalam 22 suite lulus termasuk pemisahan pokok, bunga, biaya dan pemulihan bulan proyeksi. Tanpa build APK atau emulator. Uji HP berikutnya dengan font besar, grafik 12 bulan dan keyboard formulir cicilan.

### 18J.8 — Detail transaksi, scan bukti, dan formulir
- Kelompokkan detail, tindakan, dan riwayat dalam kartu. Ringkasan sebelum simpan dan tinjauan scan menonjolkan nominal. Pertahankan modal tambah untuk tombol kembali dan pengaturan minim animasi.
- Blokir konfirmasi scan saat masukan rupiah ditolak agar nominal sebelumnya tidak tersimpan. Tes mencakup koreksi nominal.
- Typecheck dan lint lulus. Jest 275 tes lulus dalam 22 suite. Tanpa build APK atau emulator.
- Uji manual berikutnya mencakup keyboard dan tombol kembali, scan BCA VA dan pilihan rekening, serta detail, edit dan hapus di layar kecil.

### 18J.9 — Dialog, status kosong dan pemuatan
- Status ringkas berikon untuk Beranda, Aktivitas, Analisis, kredit dan pengaturan. Indikator pemuatan untuk penyegaran dan proses berkas. Peringatan hapus transaksi dan reset demo lebih menonjol.
- Audit kode lokal mempertahankan dialog sistem sinkronisasi, navigasi Espresso dinamis dan pengamanan PIN. Panduan eksternal anti-slop tidak digunakan.
- Typecheck dan lint lulus, 276 tes lulus dalam 22 suite termasuk aksesibilitas pemuatan ke data kosong.
- Tanpa APK atau emulator. Cek manual berikutnya dengan font besar, TalkBack, periode kosong, refresh, dan batalkan dialog hapus/reset.

### Koreksi 18J.9 — Navigasi dan Analisis
- Lebar tab aktif langsung mengikuti pilihan tanpa animasi lebar. Kas masuk dan keluar berdampingan dengan nominal yang menyesuaikan ruang.
- Typecheck, lint dan 276 tes lulus. Regresi perpindahan tab dan dua kolom diuji pada lebar 360 dp dan skala font 1,1.
- Belum build atau uji perangkat. Cek perpindahan cepat Dompet–Analisis dan keterbacaan nominal panjang dengan font besar.

### 19.0 — Audit lokal stabilitas dan integritas
- Lingkup aplikasi pribadi dan bulan kalender. Audit Ledger.post, LocalAccess.save, prepareRestore, BookSync.exchange/ack dan AutoSync. Tidak mengubah perilaku aplikasi atau web.
- SQLite dalam memori dan server simulasi. Koreksi Rp200.000 menjadi Rp350.000 saat push tetap dalam antrean hingga terkirim. Saldo, arus kas dan kekayaan bersih Rp350.000. Transaksi lokal Rp50.000 saat pull awal Rp900.000 memicu konflik dan tetap utuh. Penghentian sinkronisasi setelah server menerima Rp750.000 lalu memulai sesi baru menghasilkan satu operasi dan satu transaksi.
- AutoSync menjadwalkan pemeriksaan setelah 2 detik dan setiap 60 detik pada kondisi yang memenuhi syarat. Perubahan totals atau panel menjadwalkan ulang. Evaluasi frekuensi saat 19.3. Belum mengukur lalu lintas, baterai atau kinerja Android.
- Typecheck dan lint lulus, Jest 279/279, cloud lokal 12/12. Tanpa APK, emulator atau Supabase nyata.
- Manual dengan profil sintetis pada build berikutnya. Catat saldo sebelum update, perbarui tanpa menghapus data, bandingkan riwayat dan saldo, uji kembali dari aplikasi bank dan kunci saat offline. Periksa waktu transisi dan konsumsi jaringan/baterai Android.

### 19.1A–E — Pencatatan transaksi
- A/B. Saat profil terbuka, cocokkan merchant persis setelah normalisasi spasi dan huruf, per jenis dan mata uang. Pilihan terbanyak tanpa seri, kategori tunggal dan rekening tersedia. Tanpa merchant, sarankan rekening setelah minimal dua pemakaian. Ketuk untuk menerapkan. Tidak mengirim data keluar.
- C. Tekan lama kategori untuk favorit. Templat sejenis di atas dengan nama rekening. Konfirmasi pelepasan templat. Tanggal asal terlihat saat duplikasi, rekening sumber yang tidak tersedia perlu dipilih kembali.
- D. Tinjauan transaksi manual baru menandai jenis, tanggal, nominal, mata uang, rekening dan merchant yang sama atau tujuan sama pada transfer. Boleh simpan transaksi lain secara eksplisit. Duplikat hasil scan tetap diblokir.
- E. QRIS berstatus sukses dengan label merchant dan nominal IDR, tanggal teks atau ISO, jam bila terbaca. Rekening wajib dipilih. Perbaiki hasil cepat yang tertinggal di pemilih. Jalur internal tetap mengikuti izin privasi.
- TypeScript dan lint bersih. Jest 285 tes dalam 23 suite lulus. Teks sintetis dan simulasi scanner saja. Tanpa APK, emulator maupun Supabase langsung. Panduan UI eksternal tidak tersedia dalam checkout.
- Manual berikutnya uji bukti kamera dan galeri yang disamarkan, merchant berulang, nominal bertentangan, tekan lama kategori, tutup draf duplikat, dan pastikan saldo hanya berubah setelah konfirmasi.

### 19.2A–E — Anggaran bulanan
- Salin batas bulan sebelumnya untuk mata uang yang sama melalui pratinjau. Lewati kategori arsip dan batas yang sudah ada. Validasi ulang dan simpan sekaligus dalam transaksi SQLite, tanpa mengubah jurnal. Pemicu antrean sinkronisasi anggaran tetap berlaku.
- Rekomendasi per kategori memakai rata-rata maksimal tiga bulan kalender penuh sebelum bulan pilihan dan sebelum bulan berjalan. Riwayat dimulai dari peristiwa nonkurs pertama per mata uang. Bulan tanpa beban setelah itu bernilai nol. Rekomendasi mengisi formulir dan masih perlu disimpan.
- Beranda dan Anggaran menampilkan sisa per hari termasuk hari ini dengan pembulatan ke bawah. Peringatan 80% dan 100% mengikuti pemakaian aktual dan jadwal pengingat yang sudah ada.
- Rollover opsional saat menyalin dari bulan yang sudah selesai. Batas efektif sebelumnya ditambah sisa positif sesuai transaksi tercatat. Salinan berikutnya memakai batas efektif tersebut. Tidak mengulang otomatis dan tidak menghitung ulang salinan jika riwayat lama diedit.
- Jest 290/290 dalam 23 suite, lint dan TypeScript lulus. Uji mencakup ambang, tahun kabisat, pergantian tahun, pemisahan mata uang, pembatalan atomik dan saldo tetap. Tanpa build APK, emulator atau cloud langsung.
- Manual berikutnya buka Anggaran Bulanan, pilih bulan dengan kategori belum diatur, tinjau hasil salinan, aktifkan Bawa sisa anggaran bila bulan sumber selesai. Cek jadwal notifikasi pada perangkat berizin dan bandingkan saldo sebelum/sesudah.

### 19.3 — Antrean, cadangan dan pemulihan perangkat
- Asumsi kombinasi kirim setelah perubahan dan pemeriksaan rutin. Saat sesi aktif dan layar mengizinkan (beranda/tab utama atau profil), tunggu 2 detik setelah perubahan terakhir, lalu jalankan antrean. Jika bersih periksa lagi dalam 5 menit. Pemeriksaan manual tetap tersedia. Tidak memakai layanan latar atau pendeteksi koneksi.
- Jeda kegagalan jaringan sinkronisasi mulai 5 detik, cadangan otomatis mulai 30 detik, keduanya maksimal 5 menit per sesi. Jika sinkronisasi aktif, tunggu jurnal tersinkron sebelum cadangan otomatis. Jika nonaktif, persetujuan cadangan tetap mandiri. Cadangan profil otomatis harian bila berubah, lampiran terpisah.
- Riwayat menandai cadangan manual/harian terbaru. Bandingkan jumlah catatan lokal dan arsip, peringatan antrean sebelum mengganti profil. Pemulihan penuh memerlukan PIN, kunci pemulihan terhubung, dan cadangan pengaman terverifikasi. Setelahnya sinkronisasi dan cadangan otomatis nonaktif.
- Typecheck dan lint lulus. Jest 294 tes dalam 23 suite dan 12 tes cloud lokal lulus. Jam simulasi, SQLite dan server tiruan menguji jeda, balasan hilang, edit offline, perangkat baru, penghentian dan izin cadangan. Tanpa Supabase aktual, APK atau emulator.
- Uji manual berikutnya dengan profil sintetis. Putus jaringan, simpan dua transaksi, kembali online saat tab utama terbuka, periksa status dan saldo di perangkat kedua. Tinjau cadangan sebelum memulihkan. Belum mengukur baterai atau lalu lintas Android.

### 19.3 — Pemilih tanggal formulir
- Kolom tanggal memakai kalender Aktivitas, navigasi bulan dan tahun, Hari ini serta opsi kosongkan tanggal beli emas. Format penyimpanan dan aturan tanggal tetap.
- TypeScript, lint dan 294 tes lulus. Tes pemilihan tanggal saham, cicilan, beli dan jual emas serta konfirmasi hapus. Tanpa APK atau emulator. Uji manual berikutnya dengan layar kecil dan font besar.

### 19.3 — Akses hapus emas
- Tombol Detail emas dan Hapus pada kartu Koleksi di luar mode jual. Hapus membuka konfirmasi, Batal kembali ke Koleksi. Pada detail, tombol hapus dipindah ke atas dokumen.
- TypeScript, lint dan 294 tes lulus termasuk batal dari kartu dan hapus sisa emas dari detail. Belum build atau uji perangkat.

### 19.3 — Samarkan saldo lintas tab
- Satu mode mata dalam sesi. Beranda menyembunyikan ringkasan finansial, Aktivitas dan Dompet menunggu tombol Tampilkan saldo, Analisis menyembunyikan nominal dan grafik. Panel investasi, cadangan dan detail privat memerlukan pilihan tampilkan. Input manual tetap menampilkan angka yang sedang dimasukkan. Kunci PIN tetap terpisah.
- Tes lintas tab, aksesibilitas dan pintasan investasi. Jest 295 tes lulus, TypeScript dan lint lulus. Belum build atau uji HP. Periksa juga tombol mata, kunci PIN dan kembali dari latar belakang pada layar kecil.
