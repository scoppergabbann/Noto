# Mulai Noto Android di Codex

**Hasil sesi pertama** berupa laporan kondisi repo. **Hasil sesi kedua** berupa proyek Expo di folder `mobile/` dan layar Noto yang bisa diuji di Android bila tool lokal siap. Demo tidak memerlukan Supabase, Google Sign-In atau saldo asli.

## 1 · Siapkan Windows

Untuk audit, cukup siapkan Git, salinan [repo Noto](https://github.com/scoppergabbann/Noto), paket ZIP dan [aplikasi desktop](https://learn.chatgpt.com/docs/quickstart). Gunakan Codex dalam mode [Local / This computer](https://learn.chatgpt.com/docs/environments/modes) agar checkout dan file panduan terbaca bersama. Kamu juga bisa memakai ekstensi Codex di VS Code pada folder yang sama.

**Jika sudah ada checkout**, buka PowerShell di folder itu. Jangan clone ulang atau menjalankan pull otomatis. Cek lokasi dan perubahan lokal.

```powershell
git rev-parse --show-toplevel
git branch --show-current
git status --short
```

**Jika belum punya checkout**, buka PowerShell di folder induk pilihanmu.

```powershell
git clone https://github.com/scoppergabbann/Noto.git
Set-Location .\Noto
git status --short
```

Bila Git belum dikenali, pasang [Git for Windows](https://git-scm.com/downloads/win) dan buka terminal baru. Jika akses repo diminta, gunakan autentikasi GitHub resmi. Jangan tempel token di prompt.

## 2 · Letakkan paket di root repo

Ekstrak ZIP satu kali. Pindahkan **folder noto-kit** ke direktori utama Noto, sejajar dengan package.json web. Jangan mengganti berkas repo yang sudah ada. Jika Windows membuat folder tambahan saat ekstraksi, ambil folder terdalam yang berisi NOTO_MASTER_PROMPT.md.

Alternatif PowerShell berikut berlaku jika ZIP masih ada di Downloads, nama asli tidak berubah dan terminal berada di root checkout. Pilih cara manual atau perintah ini sekali saja.

```powershell
$zipPath = Join-Path $HOME 'Downloads\Noto_Android_Codex_Kit.zip'
if (-not (Test-Path -LiteralPath '.git')) { throw 'Buka root repo Noto dahulu.' }
if (Test-Path -LiteralPath '.\noto-kit') { throw 'Folder noto-kit sudah ada. Periksa isinya dahulu.' }
Expand-Archive -LiteralPath $zipPath -DestinationPath .
```

Periksa hasil di root repo.

```powershell
Test-Path .\noto-kit\NOTO_MASTER_PROMPT.md
Test-Path .\noto-kit\phases\00.md
(Get-ChildItem .\noto-kit\phases -Filter '*.md' -File).Count
(Get-ChildItem .\noto-kit\visuals -Filter '*.png' -File).Count
```

Hasil yang diharapkan berturut-turut **True, True, 18, 12**. Jika folder muncul sebagai `?? noto-kit/` di Git, itu bahan kerja lokal. Hindari `git add .`. Jangan commit ZIP, gambar referensi, rahasia, data keuangan atau APK.

## 3 · Buka Codex dan kirim prompt pertama

Pilih **Codex**, pilih **Local**, lalu buka root **Noto** yang memuat `.git`, `package.json` dan `noto-kit/`. Jangan pilih folder kit saja. Gunakan izin standar. Tempel teks berikut ke **chat Codex**, bukan PowerShell.

```text
Baca noto-kit/NOTO_MASTER_PROMPT.md dan noto-kit/phases/00.md dari root repo Noto.
Kerjakan hanya fase 00, audit lokal baca saja. Jangan edit file, install paket atau skill,
menjalankan skrip proyek, membuka rahasia, mengakses jaringan atau menyentuh Supabase.
Laporkan bukti path dan fungsi, risiko terhadap web dan data lama, kesiapan Windows/Android,
serta rencana minimum fase 01. Jawab dalam bahasa Indonesia lalu berhenti.
```

Periksa apakah laporan menyebut branch dan commit yang benar, cara cash dan kartu tersimpan, celah data, package manager dan risiko konfigurasi web. Jika Codex hanya melihat kit, buka ulang direktori root yang benar. Jika sesi menggunakan Cloud atau worktree berbeda, file lokal yang belum dilacak mungkin tidak ada di sana.

## 4 · Jalankan setup setelah laporan

Gunakan branch pengembangan terpisah bila sesuai dengan alur kerjamu. Untuk membuat branch baru di checkout bersih selain kit, jalankan `git switch -c feat/noto-android` hanya sekali. Jika branch kerja sudah tersedia, lanjutkan di sana. Bila ada pekerjaan lain, pertahankan perubahan tersebut dan jangan memaksa pergantian branch.

Sebelum menjalankan Android, siapkan [Node.js LTS](https://nodejs.org/en/download) yang kompatibel dengan checkout dan SDK yang dipilih, [Android Studio](https://developer.android.com/studio), Android SDK Platform Tools, JDK yang sesuai dan emulator atau HP uji. Ikuti [panduan lingkungan Android](https://docs.expo.dev/get-started/set-up-your-environment/) untuk versi yang cocok. Untuk emulator, jalankan satu perangkat virtual di Device Manager. Untuk HP uji, aktifkan USB debugging dan izinkan hanya komputer milikmu. Periksa dari PowerShell setelah fase 00.

```powershell
node --version
java -version
adb devices
```

Jika adb belum dikenali, periksa lokasi SDK di Android Studio dan tambahkan direktori platform-tools yang sesuai ke PATH pengguna. Buka kembali PowerShell. Jika perangkat berstatus unauthorized, periksa permintaan izin di HP. Jangan kirim serial perangkat di chat.

**Prompt kedua** untuk chat Codex yang sama.

```text
Lanjut fase 01 saja. Baca noto-kit/NOTO_MASTER_PROMPT.md, noto-kit/phases/01.md
dan noto-kit/SKILLS.md. Gunakan audit tadi. Siapkan React Native + Expo Router +
TypeScript strict di mobile/ dan template noto-financial-engine pada lingkup repo.
Jaga web dan semua perubahan saya. Tanpa data asli, Supabase, push atau deploy.
Uji sebanyak yang tersedia. Beri perintah PowerShell yang sudah disesuaikan dengan
package manager repo, hasil pengujian dan cara membuka layar pertama di Android.
Berhenti setelah fase 01.
```

Untuk empat panduan desain eksternal, gunakan prompt opsional di SKILLS.md setelah 01 dan sebelum 02. Template finansial sudah disertakan. Mulai sesi baru bila perlu agar instruksi dan skill proyek ditemukan. Bila ada kendala pemasangan, panduan desain tetap dapat dibaca langsung.

## 5 · Lihat layar pertama

Utamakan perintah yang ditulis Codex di `mobile/README.md` setelah audit. Contoh berikut untuk proyek npm yang dependensinya sudah terpasang, dari root repo dengan satu emulator atau HP uji siap. Jalankan setelah fase 01 dan hanya bila belum dijalankan oleh Codex.

```powershell
Set-Location .\mobile
npx expo run:android
```

Perintah ini dapat membuat proyek native Android dan mengompilasi aplikasi. Jika development build berisi expo-dev-client sudah terpasang dan hanya JS yang berubah, mulai ulang Metro dari folder mobile dengan `npx expo start --dev-client`. Jika dependensi atau konfigurasi native berubah, build ulang sesuai petunjuk proyek. [Panduan build lokal Expo](https://docs.expo.dev/guides/local-app-development/).

**Expo Go tidak mendukung SQLCipher.** Uji enkripsi pada native development build, termasuk pengecekan cipher dan penolakan kunci salah. [Panduan SQLCipher](https://docs.expo.dev/versions/latest/sdk/sqlite/#sqlcipher). Tetap gunakan data fiktif sampai proteksi dan pemulihan benar-benar diuji.

## 6 · Lanjutkan satu fase per sesi

```text
Kerjakan hanya fase 02. Baca noto-kit/NOTO_MASTER_PROMPT.md, noto-kit/phases/02.md,
mobile/AGENTS.md, mobile/PROGRESS.md dan dokumen desain yang berlaku.
Lihat referensi visual fase ini. Uji hasilnya, catat yang belum terbukti dan berhenti.
```

Ganti kedua angka 02 dengan nomor berikutnya sampai 16, dan pilih dokumen sesuai modul. Di sesi baru, minta Codex membaca progres dan status Git sebelum melanjutkan. Jika fase belum lulus, gunakan prompt perbaikan ini.

```text
Tetap di fase sekarang. Reproduksi kegagalan terakhir dengan data sintetis.
Temukan penyebabnya, tambah tes regresi, perbaiki sekecil mungkin dan uji ulang.
Jangan membuka fase baru. Beri hasil sebelum dan sesudah serta sisa blocker.
```

| Fase | Target yang bisa kamu periksa |
|---|---|
| 00 | Laporan audit di chat saja |
| 01 | Proyek Expo dan layar awal |
| 02 | Dark Espresso D2 dan navigasi |
| 03 | Mesin transaksi dan SQLite berikut tes |
| 04 | Onboarding dan PIN 6 digit |
| 05 | Home dengan tiga kartu geser |
| 06 | Catat, cari, edit dan Undo |
| 07 | Wallet dan alokasi hybrid, demo offline pertama |
| 08 | Kartu dan cicilan |
| 09 | Saham IDX dan AS |
| 10 | Emas per keping |
| 11 | Harga saham, buyback dan kurs |
| 12 | Tiga metrik berdampingan di Insights |
| 13 | Pengingat dan transaksi berulang |
| 14 | Backup terenkripsi, impor dan ekspor |
| 15 | OCR, widget dan pintasan Android |
| 16 | QA dan APK internal yang berjalan tanpa Metro |
| 17A | Peta integrasi dari repo lokal saja |

**Uji pribadi setelah 07.** Buat akun sintetis dengan saldo awal Rp10 juta. Saat terkunci, catat kopi Rp28.000. Buka nominal dengan PIN dan cek Rp9.972.000. Edit belanja menjadi Rp30.000. Tutup aplikasi, buka lagi dan pastikan nominal tersembunyi. Setelah PIN, saldo harus Rp9.970.000. Coba hapus dan Undo.

**Fase 17 terpisah.** Gunakan perintah “Jalankan hanya 17A dari noto-kit/phases/17.md berdasarkan berkas lokal, tanpa akses layanan.” Audit Supabase baca saja dan staging punya batas terpisah. Tidak ada perintah di kit ini yang meminta reaktivasi, migrasi produksi atau reset data asli.
