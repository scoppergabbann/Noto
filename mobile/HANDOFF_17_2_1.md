# 17.2.1 · Google dan profil tanpa akun

Hanya untuk pengguna uji dan data sintetis di noto-staging. Belum ada unggahan profil keuangan, sinkronisasi, pemulihan cloud, penggabungan akun atau integrasi Web v2. Memilih Google dan memberi izin dapat membuat identitas di Supabase Auth sebelum pengguna mengonfirmasi hubungan dengan profil lokal.

## Konfigurasi

- Proyek Google memerlukan client Android yang cocok dengan package `com.scoppergabbann.noto.internal` dan SHA-1 sertifikat yang dipakai saat pengujian. Credential Manager menggunakan ID client Web sebagai server client ID. Gunakan kunci signing terpisah dan klien OAuth terpisah untuk produksi.
- Jalankan `pwsh -NoProfile -File scripts/setup-staging.ps1` dari mobile setelah CLI terhubung ke noto-staging. Skrip membaca publishable key tanpa opsi reveal dan ID client Web dari pengalihan publik Google. File lokal `.env.staging.json` diabaikan Git. Tidak memerlukan Client Secret atau kredensial admin di aplikasi.
- Login hanya diaktifkan dengan opsi `-StagingAuth` di salinan internal Android terenkripsi. Opsi `-OnlinePrices` terpisah. APK 16.7 yang sudah ada belum menyediakan fitur ini.
- Pemeriksaan tanpa membuat APK menggunakan `pwsh -NoProfile -File scripts/build-internal.ps1 -CheckOnly -StagingAuth -OnlinePrices`. Skrip menyiapkan salinan sementara dan menjalankan kompilasi Kotlin modul Noto serta pengemasan JavaScript. Tidak memanggil assemble atau instalasi.

## Perilaku

Profil Mulai dari nol dipakai untuk tombol Lanjut dengan Google dari onboarding. Noto meminta pembuatan atau verifikasi PIN lokal dahulu. Profil Panduan awal dapat menghubungkan Google dari Profil. Profil Jelajahi Demo tidak memiliki akses Google. Masuk melalui Google tidak menggantikan PIN.

Sesudah pemilih akun, Noto dapat terkunci kembali. Buka dengan PIN untuk melihat email dan tekan Hubungkan akun ini dalam dua menit. Jika panel sudah ditutup, buka Profil. Pembatalan tidak menghapus identitas yang mungkin telah dibuat di Supabase Auth. Keterkaitan mengikuti ID pengguna Supabase per profil perangkat. Akun berbeda tidak dapat mengambil alih profil yang sudah terhubung. Untuk akun lain gunakan profil lokal terpisah. Belum ada pemindahan hubungan ke akun lain atau pemulihan PIN melalui Google.

SecureStore menyimpan identitas dan refresh token setelah persetujuan. Token akses tidak disimpan permanen. Saat PIN dibuka, sesi yang mendekati kedaluwarsa dicoba diperbarui. Jika jaringan gagal, data lokal tetap tersedia. Keluar menghapus sesi perangkat sambil mempertahankan hubungan ID. Pencabutan sesi server bergantung pada jaringan. Operasi ini tidak menghapus akun Google atau profil keuangan. Kunci dan sesi tidak ikut backup lokal.

## Uji perangkat berikutnya

1. Gunakan tanpa akun pada instalasi uji, buat PIN dan masukkan transaksi fiktif. Pastikan mode pesawat tidak menghalangi akses.
2. Masuk dari Profil, batalkan pemilih akun dan periksa jurnal tetap utuh. Ulangi dan konfirmasi akun uji A. Cek identitas di Authentication → Users di staging.
3. Kunci aplikasi, periksa email tersembunyi. Buka ulang dengan PIN dan periksa hubungan akun masih tersimpan.
4. Keluar dari Google, coba akun B pada profil A. Periksa penolakan tanpa perubahan jurnal. Masuk kembali dengan A.
5. Beralih ke Jelajahi Demo dan pastikan tidak ada kontrol Google. Uji profil Panduan awal secara terpisah.

Pemeriksaan perangkat masih diperlukan untuk kecocokan SHA-1, pemilih akun, token Google asli, penyimpanan Android dan pencabutan sesi server. Pengaturan publik staging saat pemeriksaan mengizinkan Google dan email. Antarmuka aplikasi hanya menawarkan Google untuk login online.
