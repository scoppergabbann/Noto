# 17.8 · Audit keamanan dan privasi Noto Android

**Keputusan · lanjut uji staging dengan data sintetis. Belum siap produksi.** Audit mencakup kode lokal sampai 17.7, pengujian otomatis, pemeriksaan APK yang tersedia dan metadata izin pada noto-staging. Tidak ada akses isi jurnal pengguna, perubahan database, deploy, build APK, ADB atau emulator selama audit ini.

## Temuan dan perbaikan

| Area | Bukti sebelum perbaikan | Hasil dan batas |
|---|---|---|
| Screenshot | Menu Google dan cadangan tetap dapat dibuka saat perekaman diizinkan | Sembunyikan menu saat izin aktif atau masih berubah. Sakelar tidak tersedia ketika riwayat cadangan terbuka. Uji UI lulus. Perilaku native masih perlu diuji pada HP. |
| Sesi | Referensi lama ke cadangan bisa aktif lagi sesudah buka kunci. Objek sesi dengan properti tambahan ikut tersimpan | Putuskan objek cadangan dan sinkronisasi lama. Lepaskan referensi token akses ketika terkunci. Simpan hanya ID, email, masa berlaku dan token penyegaran di SecureStore. Persetujuan Google yang tertunda tetap memerlukan PIN setelah kembali. |
| Keluar | Gagal menulis SecureStore masih menyisakan identitas yang aktif | Jeda pekerjaan cloud dan tampilkan tombol coba lagi. Status gagal bersifat sementara dalam proses aplikasi. Penyimpanan dan pencabutan sesi di server belum tentu berhasil saat perangkat bermasalah atau offline. |
| Pemulihan | Pratinjau bisa dipakai selama profil terbuka tanpa batas waktu | Batasi 120 detik, tolak bila jam mundur sebelum waktu pembuatan, cek lagi setelah cadangan pengaman. Perubahan target dan PIN salah tetap membatalkan pemulihan. |
| Informasi pengguna | Profil staging memakai label lokal. Penjelasan sinkronisasi tidak membedakan lampiran cloud | Persetujuan menerangkan server dapat membaca jurnal dan lampiran ikut arsip terenkripsi tersendiri. |
| Paket | Pemeriksaan berkas aplikasi belum membedakan StagingAuth dari izin harga online | Verifikator membandingkan konfigurasi Expo, flag jaringan, paket, izin backup Android dan kolom konfigurasi publik yang diizinkan. Pemeriksaan pola rahasia hanya pemeriksaan awal. |

## Bukti pemeriksaan

- Dari mobile, npm run typecheck dan npm run lint lulus. npm test lulus 216/216. Pengujian regresi mencakup akun Google, pembatasan screenshot, akses setelah kunci, kegagalan logout, pemulihan yang kedaluwarsa serta perubahan saat unggahan berlangsung.
- npm test pada cloud lulus 11/11 dengan PGlite dan transport tiruan. Baseline web terpisah lulus 54/54.
- Pemeriksaan metadata staging baca saja menemukan 20 dari 20 tabel noto memaksa RLS. Tidak ditemukan izin SELECT, INSERT, UPDATE atau DELETE untuk anon maupun izin mutasi langsung bagi authenticated pada tabel tersebut. Keduanya tidak memiliki EXECUTE pada RPC sinkronisasi. Gateway JWT aktif untuk noto-api dan noto-vault.
- Tidak ada kebijakan Storage langsung pada storage.objects atau bucket noto-vault-v1 berstatus publik saat diperiksa. Hal ini tidak membuktikan alur unggah nyata. Fungsi menggunakan identitas Google terverifikasi dan akses server. Pemisahan UID di fungsi tetap penting karena hak server berbeda dari hak klien.
- Noto-Staging.apk 17.4 dan Noto-Internal-Prices.apk lulus pemeriksaan statis dengan opsi yang sesuai. Pengujian negatif terhadap opsi staging yang hilang ditolak. Noto-Internal.apk lama masih berlabel Noto Internal dan ditolak. Tidak ada APK baru. Konfigurasi lokal, APK dan hasil bundle Edge tetap diabaikan Git.
- Referensi perilaku platform tersedia di [Expo ScreenCapture](https://docs.expo.dev/versions/latest/sdk/screen-capture/), [Supabase Sessions](https://supabase.com/docs/guides/auth/sessions) dan [Supabase Storage](https://supabase.com/docs/guides/storage/security/access-control).

## Uji sebelum rilis

1. Gunakan build staging baru. Aktifkan screenshot, pastikan email, menu cadangan, perbandingan konflik dan kunci tidak terlihat. Matikan screenshot dan buka cadangan. Coba merekam layar dan periksa tampilan Recent Apps. Tutup riwayat dan pastikan izin tetap mati.
2. Coba kunci saat pratinjau, saat Google meminta persetujuan dan saat unggahan. Buka kembali dengan PIN. Pastikan pengguna harus membuka ulang pratinjau. Ulangi setelah menunggu lebih dari dua menit dan pastikan saldo serta jurnal tetap sama.
3. Ikuti [uji dua perangkat](HANDOFF_17_6.md) dan [uji pemulihan dua akun sintetis](HANDOFF_17_5_7.md). Pastikan akun kedua tidak melihat arsip pertama. Uji keluar online, offline dan setelah membuka kembali aplikasi.
4. Sebelum data nyata, sediakan signing produksi terpisah, pastikan pencabutan sesi pada server, uji penghapusan arsip dan akun, dan tentukan kebijakan retensi serta akses operator. APK internal masih memakai sertifikat debug. Backup terenkripsi tidak memberi enkripsi ujung ke ujung pada jurnal sinkronisasi.
