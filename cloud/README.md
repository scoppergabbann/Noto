# Noto Cloud · Phase 17.3 dan 17.4

Migrasi [0001](supabase/migrations/0001_noto.sql) dan [0002](supabase/migrations/0002_writer_identity.sql) sudah diterapkan di noto-staging. Skema web lama di `../supabase/schema.sql` tetap terpisah. Migrasi [0003](supabase/migrations/0003_sync_v1.sql) dan Edge Function noto-api v1 sudah aktif di staging. Lihat [alur uji perangkat](../mobile/HANDOFF_17_3_4.md).

## Identitas penulis

Untuk SQL baru yang berjalan sebagai `noto_writer`, gunakan `select noto.current_owner_id()`. Tolak operasi bila hasilnya NULL. Fungsi SQL SECURITY INVOKER mengikat referensi ke auth.uid() saat dibuat dan mengevaluasi identitas saat dipanggil. RLS dan default owner_id pada 0001 sudah mengikat referensi tersebut. Peran ini hanya memerlukan EXECUTE pada fungsi sumber serta USAGE pada skema noto. Akses langsung ke skema auth tetap dibatasi di staging.

Pemeriksaan staging mencakup hak efektif, jenis fungsi dan riwayat migrasi. Uji perilaku dua pemilik menggunakan sesi simulasi PGlite. Uji ujung ke ujung dengan token terverifikasi masih menunggu jalur API. Jangan menerima klaim identitas mentah dari klien.

## Uji lokal

Dari folder `cloud`, gunakan Node.js 26 seperti pada pengujian lokal.

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd test
npm.cmd run bundle
```

Instalasi mengambil PGlite sesuai lockfile. Tes menjalankan migrasi sekali pada PostgreSQL baru di memori dengan dua ID sintetis. [Fixture pengujian](tests/rls.test.mjs) membuat tiruan minimal `auth.users`, `auth.uid()`, peran dan klaim sesi. Fixture hanya untuk tes. Tidak memerlukan file lingkungan atau kunci layanan. Untuk mengulang dari nol cukup jalankan tes lagi.

## Akses

Semua 20 tabel berada di skema `noto` dengan RLS aktif dan dipaksa. Skema belum diekspos lewat Data API. Setiap baris terkait dengan satu `owner_id`. Referensi lintas tabel menyertakan pemilik sehingga ID lokal seperti `cash` boleh dipakai dua pengguna secara independen.

| Peran | Baca | Tulis |
|---|---|---|
| Publik dan anon | Tidak | Tidak |
| authenticated | Hanya baris sendiri, kecuali audit_logs, sync_operations dan sync_heads | Tidak |
| noto_writer | Baris sendiri berdasarkan identitas sesi | Tambah baris sendiri. Perubahan hanya pada preferences, accounts, devices, financial_goals, budgets dan recurring_rules |
| Tamu lokal dan Jelajahi Demo | Tetap di SQLite | Tidak ada sinkronisasi |

`noto_writer` adalah peran NOLOGIN tanpa anggota. Jalur v1 memakai fungsi public.noto_sync_v1 khusus service_role. Edge Function memverifikasi identitas lewat Auth dan memeriksa data dengan shared/finance. Fungsi SQL SECURITY DEFINER membatasi semua operasi berdasarkan UID dari server, mengunci per pengguna dan menulis secara atomik. Jangan memberikan peran server kepada klien. Jangan mengandalkan RLS dengan superuser atau peran BYPASSRLS. Pengujian sengaja mengganti session authorization supaya hak admin fixture tidak terbawa.

## Kontrak data

- **Akun** memakai profiles, devices dan preferences. Satu akun Google di proyek baru akan dipetakan ke ID Auth yang terverifikasi. Jangan menggabungkan data berdasarkan email atau menyamakan ID lokal dengan ID Auth. PIN dan kunci pemulihan tetap lokal.
- **Jurnal** memakai accounts, journal, allocations, financial_goals dan budgets. Simpan jumlah IDR dalam rupiah bulat dan USD dalam sen. Pecahan satuan terkecil ditolak. Transfer satu kejadian dengan dua rekening berbeda dan mata uang sama. Koreksi menambah versi. Proyeksi membaca versi tertinggi per kejadian dahulu, lalu mengecualikan status reversed. Menjumlah semua versi akan menggandakan saldo.
- **Kewajiban dan investasi** memakai liabilities, installments, instruments dan market_quotes. Jadwal dan harga acuan tidak menambah arus kas. Kepemilikan saham, lot per sekuritas, berat emas serta laba dihitung dari jurnal. Detail khusus jenis transaksi di `details` tetap memerlukan validasi API, termasuk referensi di JSON, tanggal, pembulatan dan saldo. Kode saham atau merek tidak dipakai sebagai ID pengguna.
- **Pengulangan** memakai recurring_rules dan occurrences. Satu aturan hanya boleh mempunyai satu hasil per tanggal jatuh tempo.
- **Sinkronisasi** memakai sync_operations dan sync_changes. Gunakan ID operasi stabil saat mencoba ulang. Alokasikan revisi berurutan per pemilik dalam transaksi yang sama dengan jurnal dan daftar perubahan. Jika ID pernah dipakai, API harus memeriksa apakah permintaan identik sebelum mengembalikan hasil lama. Konflik versi perlu rekonsiliasi. Gunakan penanda deleted untuk penghapusan logis. Versi pertama menyimpan snapshot jurnal di sync_heads dan antrean SQLite. Tabel per entitas di atas masih berupa rancangan untuk integrasi berikutnya.
- **File** memakai attachments dan backups untuk metadata. Gunakan pasangan owner_id dan id sebagai identitas objek. Konten terenkripsi di Storage privat serta kebijakan akses objek perlu diuji tersendiri. Hanya nama aksi terbatas yang boleh masuk audit_logs.

## Pemeriksaan lingkungan baru dan integrasi lanjutan

1. Pastikan target proyek baru kosong dan izin pembuatan peran tersedia. Migrasi dibungkus transaksi dan dirancang sekali jalan. Tidak ada perintah reset atau penghapusan skema web.
2. Uji ulang dengan dua akun Google sintetis, sesi kedaluwarsa, pergantian perangkat dan token nyata dari lingkungan staging. Cek hak bawaan, paparan skema, akses API dan Storage secara terpisah.
3. Validasi pencatatan dan konflik menggunakan mesin keuangan bersama. Uji dua perangkat serentak, operasi berulang dan pemulihan setelah kegagalan. Tes lokal belum mensimulasikan konkurensi jaringan.
4. Verifikasi kebijakan retensi dan penghapusan sebelum data nyata. Rancangan memakai ON DELETE CASCADE dari auth.users ke profil dan baris miliknya. Penghapusan objek Storage memerlukan prosedur terpisah. Tidak ada izin DELETE untuk tiga peran aplikasi.

## Penyimpanan privat 17.5 dan 17.7

Fungsi noto-vault terpisah dari noto-api. Jalankan npm run bundle:vault dari cloud sebelum deploy. Kode sumber berada di vault.mjs dan vault-edge.mjs. Berkas index.ts keluaran esbuild diabaikan Git. Proyek yang diizinkan hanya noto-staging. Fungsi memakai autentikasi JWT gateway, memeriksa identitas Google via Auth dan membatasi nama objek ke folder UID terverifikasi. Akses Storage langsung dari aplikasi tidak diperlukan. Jangan memberikan akses publik atau kebijakan Storage umum ke bucket ini.

Bucket privat noto-vault-v1 dibuat melalui Storage API saat permintaan Google terverifikasi pertama jika belum ada. Fungsi menolak bucket publik. Operasi list, write, read dan trim hanya menerima nama tervalidasi. Tidak ada operasi overwrite atau hapus bebas. Retensi berjalan per jenis setelah perangkat mengunduh dan memverifikasi salinan baru. Tabel metadata 17.1 belum dipakai oleh jalur ini. Sebelum rilis verifikasi bucket dan pemulihan dua akun sintetis nyata, ukur pemakaian, uji kegagalan jaringan serta siapkan prosedur penghapusan objek akun. Lihat [panduan](../mobile/HANDOFF_17_5_7.md).
