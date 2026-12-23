# Handoff Phase 16.1 — UI/UX Refinement & Localization

## 1. Ringkasan Perubahan

Revisi difokuskan pada tujuh area feedback pengguna setelah pengujian APK internal Phase 16, tanpa mengubah aplikasi web, `shared/finance/`, skema SQLite (tetap v8), application ID, atau logika perhitungan keuangan:

1. **Kalender & Libur Nasional Indonesia (Offline)**:
   - Menambahkan dataset resmi Hari Libur Nasional Indonesia (SKB 3 Menteri) untuk tahun 2025 (17 hari), 2026 (17 hari), dan 2027 (18 hari). Cuti bersama tidak termasuk.
   - Hari Jumat berwarna hijau (`color.positive` `#397052`), Sabtu & Minggu merah terracotta (`color.negative` `#A9442F`), dan hari libur nasional merah (`color.holiday` `#B42318`) dengan penanda bar, catatan nama hari libur, serta pembacaan TalkBack.
   - Indikator transaksi dan tampilan tanggal terpilih tetap utuh.

2. **Pengingat Jumat Berkah**:
   - Menambahkan kartu **Jumat Berkah** pada tab **Notifikasi** di layar **Pengingat**.
   - Toggle aktif/nonaktif dengan default **nonaktif** dan waktu pengingat yang dapat diatur (preset `07:00`, `09:00`, `11:00`, `13:00` WIB atau input kustom `HH:mm WIB`).
   - Dijadwalkan lokal via `expo-notifications` dengan identifier terpisah `noto.local.jumat.<lang>.<timestamp>` agar tidak ganda dan mudah dibatalkan saat dinonaktifkan/logout/reset/restore.
   - Tidak membuat transaksi otomatis dan tidak menampilkan nominal keuangan pada notifikasi.

3. **Format Nominal Rupiah Otomatis**:
   - Menambahkan modul murni `src/ui/moneyInput.ts` (`formatIdrInput`, `parseIdrDigits`, `parseIdrInt`, `applyIdrEdit`) dengan pelestarian posisi cursor saat edit di tengah, paste, maupun backspace tepat setelah titik pemisah.
   - Mengaktifkan prop `formatIdr` pada `Field` (`WalletParts.tsx`) dan input numerik IDR di `QuickAdd.tsx` untuk seluruh form nominal IDR: transaksi (biaya transfer, split, talangan), rekening/saldo awal/rekonsiliasi, alokasi, anggaran bulanan, kartu & cicilan (limit, nominal, pokok, bunga, biaya), saham IDR (harga, target, pajak, biaya), emas (harga, biaya), jadwal berulang IDR, dan konfirmasi struk OCR IDR.
   - Nilai internal state tetap berupa string digit integer. Lot, berat gram, kurs desimal, indeks, persentase, tanggal, PIN, 4 digit kartu, dan input USD tidak diubah ke format titik ribuan IDR.

4. **Bahasa Indonesia sebagai Default & Audit Terminologi**:
   - Default instalasi baru diubah ke Bahasa Indonesia (`"id"`) pada `DemoSession` dan `vault.options()`, dengan tetap mempertahankan preferensi pengguna yang sudah tersimpan di `profile_options`.
   - Bahasa yang dipilih pengguna di layar `Welcome` sebelum membuat profil baru ikut disimpan saat `enroll`.
   - Menyelaraskan terminologi wajib: `Beranda`, `Aktivitas`, `Dompet`, `Analisis`, `Kekayaan Bersih`, `Aset`, `Kewajiban` (sebelumnya `Utang`), `Koleksi` (sebelumnya `Keping`), `Riwayat`, `Dana Tersedia` (sebelumnya `Tersedia untuk Belanja`), `Anggaran Bulanan`.
   - Memperbaiki string `badDate` (`JJ:mm` → `HH:mm`) dan `stockCheck` agar sesuai perilaku formatter IDR otomatis.

5. **Wallet Overview — Kartu Kekayaan Bersih 50:50**:
   - Menata ulang bagian bawah kartu hero menjadi dua kolom proporsi tepat 50:50 (`Aset` kiri, `Kewajiban` kanan) dengan garis pemisah vertikal, nominal di bawah label dengan `adjustsFontSizeToFit`, serta tinggi header hero lebih ringkas.
   - Ilustrasi `Sunrise` tetap dipertahankan.
   - Fallback ke layout vertikal hanya aktif jika ruang benar-benar sempit (`width / fontScale < 268`, `fontScale >= 1.65`, atau perkiraan lebar nominal melebihi setengah kartu).

6. **Splash Screen Cold Start 5 Detik**:
   - Membuat komponen `src/features/Splash.tsx` dengan urutan: `0–1 dtk` ivory (`#FAF9F7`) → `1–2 dtk` ikon dompet (`assets/wallet.png`) → `2–3 dtk` tulisan `Noto.` → `3–4 dtk` tagline `Noto urip, noto finansial.` → `4–5 dtk` transisi keluar.
   - Berjalan hanya sekali saat cold start di `Gate.tsx` (tidak diulang saat kembali dari background).
   - Inisialisasi database & keamanan (`connect()`) berjalan paralel selama splash.
   - Menghormati `reducedMotion` dan tidak menampilkan saldo atau data sensitif.

7. **Nama Aplikasi di Launcher**:
   - Diubah menjadi `Noto` pada `app.json`, `scripts/build-internal.ps1`, dan `android/app/src/main/res/values/strings.xml`.
   - Package ID tetap dipertahankan: `com.scoppergabbann.noto.demo` dan `com.scoppergabbann.noto.internal`.

---

## 2. Daftar File yang Diubah / Ditambahkan

### File baru
- `mobile/src/data/holidays.ts`
- `mobile/src/ui/moneyInput.ts`
- `mobile/src/features/Splash.tsx`
- `mobile/tests/phase16_1.test.tsx`
- `mobile/HANDOFF_16_1.md`

### File diubah
- `mobile/src/ui/theme.ts`
- `mobile/src/ui/copy.ts`
- `mobile/src/ui/session.tsx`
- `mobile/src/data/routines.ts`
- `mobile/src/data/alerts.ts`
- `mobile/src/data/localAlerts.ts`
- `mobile/src/data/vault.ts`
- `mobile/src/data/access.ts`
- `mobile/src/features/Activity.tsx`
- `mobile/src/features/Reminders.tsx`
- `mobile/src/features/WalletParts.tsx`
- `mobile/src/features/Wallet.tsx`
- `mobile/src/features/WalletSheet.tsx`
- `mobile/src/features/QuickAdd.tsx`
- `mobile/src/features/CreditForm.tsx`
- `mobile/src/features/StockForm.tsx`
- `mobile/src/features/GoldForm.tsx`
- `mobile/src/features/ReceiptPanel.tsx`
- `mobile/src/features/Gate.tsx`
- `mobile/app/_layout.tsx`
- `mobile/app.json`
- `mobile/scripts/build-internal.ps1`
- `mobile/android/app/src/main/res/values/strings.xml`
- `mobile/tests/index.test.tsx`
- `mobile/PROGRESS.md`

---

## 3. Keputusan Implementasi

- **Tanpa migrasi SQLite baru**: Pengaturan Jumat Berkah disimpan sebagai field opsional `jumatBerkah` di dalam JSON `reminder_state.data` (skema tetap v8), sehingga profil lama tetap kompatibel 100% dan default tetap nonaktif saat field belum ada.
- **Sumber libur nasional offline**: Menggunakan daftar resmi Hari Libur Nasional SKB 3 Menteri (2025–2027) yang disematkan langsung di `holidays.ts` agar kalender tetap bekerja 100% offline. Cuti bersama sengaja dipisahkan/tidak diwarnai sebagai libur nasional.
- **Pemisahan identifier notifikasi Jumat Berkah**: Prefix `noto.local.jumat.` dipakai agar pesan Jumat Berkah dapat tampil jelas tanpa nominal keuangan sambil tetap memakai kanal privat `noto-private` dan pembersihan terpadu saat sync/logout/reset/restore.
- **Kontras warna kalender**: Jumat memakai `color.positive` (`#397052`), akhir pekan memakai `color.negative` (`#A9442F`), dan libur nasional memakai `color.holiday` (`#B42318`) agar ketiganya jelas dibedakan dan lulus kontras AA pada permukaan `#FFFFFF`.
- **Cursor formatter IDR**: `applyIdrEdit` menghitung ulang posisi cursor berbasis jumlah digit sebelum cursor (termasuk kasus backspace tepat setelah `.`). Pada `Field`, prop `selection` hanya dikendalikan saat cursor berada di tengah string untuk meminimalkan konflik dengan IME Android saat mengetik normal di akhir.
- **Splash & timer ref**: `Animated.Value` diinisialisasi via `useState(() => ...)` (sesuai aturan ESLint React Compiler `react-hooks/refs`) dan `reducedMotion`/`onFinish` disimpan pada ref yang disinkronkan di `useEffect` agar perubahan async `isReduceMotionEnabled()` tidak mereset durasi 5 detik.

---

## 4. Hasil Pengujian Aktual

Dijalankan dari `C:\Fawwaz\Noto\mobile`:

| Perintah | Hasil |
|---|---|
| `npm.cmd run typecheck` | Lulus (`EXIT 0`) |
| `npm.cmd run lint` | Lulus (`EXIT 0`, 0 error, 0 warning) |
| `npm.cmd test -- --silent --no-verbose` | Lulus (`EXIT 0`, 11/11 suite, 138/138 tes lulus) |

Temuan selama verifikasi & perbaikan yang sudah diterapkan:
- `StyleSheet.absoluteFillObject` tidak tersedia pada tipe RN 0.88.2 → diganti posisi absolut eksplisit.
- `react-hooks/refs` error pada `Splash.tsx` → diperbaiki dengan `useState(() => new Animated.Value(...))` dan sinkronisasi ref di `useEffect`.
- Warning `@typescript-eslint/array-type` di `holidays.ts` → diubah ke `{ date: string; name: string }[]`.
- `tests/index.test.tsx` disesuaikan agar mencerminkan default Bahasa Indonesia yang baru (helper pindah ke bahasa Inggris lewat Profil untuk tes EN eksisting, serta pengujian `Utang` diperbarui ke `Kewajiban`).
- Tidak dilakukan: emulator Android, build APK, commit, atau push.

---

## 5. Risiko yang Masih Tersisa

- **Perilaku IME Android untuk `formatIdr`**: Pelestarian posisi cursor di tengah string dan backspace pada titik pemisah baru terverifikasi lewat unit test; perilaku aktual pada keyboard Gboard/Samsung/SwiftKey perlu diuji langsung di HP.
- **Cakupan tahun libur nasional**: Dataset offline mencakup 2025–2027. Perlu diperbarui tiap tahun saat SKB 3 Menteri tahun berikutnya terbit, serta divalidasi ulang setelah sidang isbat hari besar Islam.
- **Notifikasi Jumat Berkah di Android**: Penjadwalan tepat waktu di mode Doze / pembatasan baterai OEM dan tampilan layar kunci perlu diuji pada perangkat fisik.
- **Splash & `app/_layout.tsx`**: Urutan visual 0–5 detik dan transisi fade-out belum diuji pada Android fisik (hanya lewat Jest fake timers). `app/_layout.tsx` menampilkan ivory polos selama font dimuat agar tidak ada double splash.
- **Audit string hardcoded sekunder**: Teks `"Noto Wrapped "`, kode mata uang (`IDR`/`USD`), `"WIB"`, serta kode tanggal/jam (`YYYY-MM-DD`, `HH:mm`) tetap dipertahankan sebagai label standar. Audit visual layar penuh di perangkat fisik masih direkomendasikan untuk memastikan tidak ada label minor terlewat.
- **Bundle release marker check**: Belum dilakukan ekspor ulang bundle release/dev Metro pada Phase 16.1.

---

## 6. Checklist Manual Testing (Perangkat Android)

- [ ] **Splash Screen**: Tutup paksa lalu buka aplikasi (cold start). Verifikasi `0–1 dtk` ivory, `1–2 dtk` ikon dompet, `2–3 dtk` `Noto.`, `3–4 dtk` `Noto urip, noto finansial.`, `4–5 dtk` masuk aplikasi tanpa saldo terlihat. Minimize & buka kembali: splash tidak berulang. Aktifkan *Remove animations* di Android dan pastikan tetap rapi.
- [ ] **Nama Launcher**: Pastikan label di app drawer & home screen tampil `Noto` (bukan `Noto Demo` / `Noto Internal`) dan data lama tidak hilang saat pembaruan paket yang sama.
- [ ] **Bahasa Indonesia Default**: Pada instalasi baru/profil baru, verifikasi tab bawah `Beranda · Aktivitas · Dompet · Analisis`, serta istilah `Kekayaan Bersih`, `Aset`, `Kewajiban`, `Koleksi`, `Riwayat`, `Dana Tersedia`, `Anggaran Bulanan`, dan format `Rp1.500.000`. Uji ganti ke English lalu tutup & buka ulang: preferensi harus tetap tersimpan.
- [ ] **Kalender**: Buka `Aktivitas → Kalender` pada bulan yang memiliki hari Jumat, Sabtu, Minggu, dan libur nasional (mis. Jan 2027: 1 Jan & 5 Jan, atau Mar 2027). Pastikan Jumat hijau, Sabtu/Minggu merah terracotta, libur nasional merah beserta keterangan nama hari libur, dan indikator titik transaksi serta tanggal terpilih tetap terbaca jelas.
- [ ] **Jumat Berkah**: Buka `Profil → Pengingat → Notifikasi`. Pastikan default nonaktif. Aktifkan, pilih preset dan waktu kustom `HH:mm WIB`, izinkan notifikasi perangkat. Pastikan notifikasi muncul tanpa nominal dan tidak membuat transaksi otomatis. Matikan kembali dan pastikan jadwal notifikasi dibatalkan.
- [ ] **Format Nominal IDR**: Uji ketik `1000`, `150000`, `12500000`, paste angka/teks berformat `Rp 1.500.000`, edit digit di tengah, dan backspace tepat setelah titik di: Quick Add (fee/split/talangan), Tambah/Koreksi Rekening, Alokasi, Anggaran, Kartu/Cicilan, Saham IDR, Emas, Jadwal Berulang, dan Review Struk OCR. Pastikan lot, berat gram, kurs, tanggal, PIN, 4 digit kartu, dan USD tetap normal.
- [ ] **Wallet Overview**: Buka `Dompet → Ringkasan`. Verifikasi kartu Kekayaan Bersih menampilkan `Aset` (kiri) dan `Kewajiban` (kanan) 50:50 dengan nominal di bawah label, ilustrasi sunrise tetap terlihat, dan tinggi kartu ringkas. Uji dengan font sistem diperbesar (150%–200%) dan nominal miliaran: tidak terpotong dan otomatis vertikal bila ruang tidak cukup.

---

## 7. Bagian yang Perlu Direview Codex

1. **`mobile/src/ui/moneyInput.ts` & `WalletParts.tsx` (`Field`)**: Pastikan heuristik estimasi cursor `estNext` + `selection` terkendali aman pada berbagai IME Android dan tidak menimbulkan glitch cursor.
2. **`mobile/src/data/localAlerts.ts` & `alerts.ts` (`jumatPlan`)**: Tinjau pemisahan prefix `noto.local.jumat.` terhadap pembersihan notifikasi saat `plan === null` atau saat izin dicabut, serta konsistensi status `alertsReady` ketika hanya Jumat Berkah yang aktif.
3. **`mobile/src/features/Gate.tsx`**: Tinjau perubahan `ready={(profile, created) => { if (created) device.preferences({ language }); ... }}` dan urutan `splashDone` terhadap intent widget/shortcut saat cold start.
4. **`mobile/src/features/Splash.tsx`**: Verifikasi penanganan `reducedMotion` dan transisi unmount di `Gate.tsx`.
5. **`mobile/src/data/holidays.ts`**: Cross-check kembali daftar tanggal libur nasional SKB 3 Menteri 2025–2027 (terutama tanggal keagamaan yang bisa bergeser pasca sidang isbat).
6. **`mobile/src/features/Wallet.tsx`**: Tinjau ambang `stackPair` untuk lebar layar 360–412 dp, font scale besar, dan angka USD/IDR panjang.
7. **`mobile/scripts/build-internal.ps1`**: Pastikan perubahan `$config.expo.name = 'Noto'` selaras dengan checklist verifikasi sebelum build internal berikutnya.

## Tinjauan lanjutan Phase 16.1

- Form dan Quick Add memakai `IdrInput` yang sama. Tempel `Rp1.500,00` dan `IDR 1,500.00` menghasilkan 1500 rupiah. Input negatif, pecahan nonnol, format rusak atau nominal lebih dari 15 digit ditolak dan nilai sebelumnya dipertahankan.
- Mematikan Jumat Berkah membuang draf waktu dan mempertahankan jam terakhir yang valid. Setelah pemulihan berhasil, Noto meminta pembatalan antrean notifikasi lama. Pemulihan gagal tidak mengubah antrean.
- Perhitungan ruang dua kolom Dompet memperhitungkan jarak dari garis pembatas. Skrip verifikasi APK internal memeriksa label launcher `Noto`.
- Tanggal libur dicocokkan dengan daftar [Setkab 2025](https://setkab.go.id/pemerintah-tetapkan-hari-libur-nasional-dan-cuti-bersama-tahun-2025/), [Setneg 2026](https://www.setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2026) dan [Setneg 2027](https://setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2027).
