# Noto Android · 17.3 dan 17.4

## Mencoba dengan data sintetis

Gunakan versi internal dengan StagingAuth sesuai [panduan login](HANDOFF_17_2_1.md). APK lama tidak memuat perubahan ini. Belum ada pengujian Google pada perangkat nyata. Jangan memakai catatan pribadi di staging.

1. Buat profil baru pada perangkat A, buat PIN lalu hubungkan akun Google uji. Di profil, periksa bahwa sinkronisasi nonaktif. Tambah rekening dan transaksi sintetis.
2. Buka profil, pilih **Aktifkan sinkronisasi** lalu baca dan setujui konfirmasi. Periksa status dan waktu terakhir diperiksa. Jika gagal, gunakan **Sinkronkan sekarang**.
3. Buat profil kosong pada B dengan PIN lokal sendiri dan Google yang sama. Aktifkan sinkronisasi. Bandingkan transaksi, rekening, anggaran dan saldo dengan A. Coba akun Google uji lain pada profil terpisah untuk memeriksa isolasi.
4. Putus koneksi B, buat catatan, tutup lalu buka kembali. Sambungkan jaringan dan sinkronkan. Pastikan hanya satu transaksi diterima di A. Ulangi dengan koreksi dan pembatalan.
5. Dari revisi yang sama tambahkan transaksi berbeda di A dan B saat offline. Sinkronkan A lalu B. Tinjau catatan pada kedua perangkat sebelum memilih **Gabungkan transaksi**. Dua transaksi ekonomi yang sama bisa memiliki ID berbeda. Coba koreksi ID yang sama di kedua perangkat dan pastikan penggabungan diblokir.
6. Coba nonaktifkan sinkronisasi, kunci aplikasi dan keluar dari Google. Periksa bahwa tidak ada pengiriman baru. Nonaktif dan keluar tidak menghapus salinan yang sudah disimpan. Jika hanya keluar, preferensi sinkronisasi bisa aktif kembali saat akun yang sama masuk. Explore Demo tidak ikut.

## Cara kerja

- API staging menerima POST ke `/functions/v1/noto-api/v1/sync`. Gateway memeriksa JWT dan fungsi meminta identitas ke Supabase Auth. UID terverifikasi menjadi pemilik. Klien tidak menentukan UID. Kunci server tetap di Edge Function.
- v1 menyimpan satu snapshot per UID di `noto.sync_heads`. Hanya rekening, anggaran, jurnal lengkap beserta revisi, pembatalan, alokasi dan transaksi investasi. Saldo dihitung ulang melalui mesin bersama. Tabel jurnal terpisah pada rancangan 17.1 belum diisi. Belum ada integrasi web.
- Perubahan SQLite menandai antrean dalam transaksi yang sama. Sebelum mengirim, klien menyimpan ID operasi dan salinan yang dikirim. Server memeriksa revisi dan isi permintaan saat retry. Pengiriman ulang setelah respons hilang tidak menambah revisi kedua.
- Saat aplikasi terbuka dan profil tidak terkunci, pemeriksaan dijadwalkan sekitar dua detik setelah perubahan ringkasan dan setiap menit saat tidak membuka panel lain selain profil. Kegagalan jaringan memakai jeda ulang bertahap. Tidak ada sinkronisasi latar belakang saat aplikasi ditutup.
- PIN, lampiran, pengaturan, aturan pengulangan, pengingat dan arsip bulanan tetap lokal. Catatan teks di jurnal ikut tersinkron. Batas v1 adalah 5.000 revisi dan 1.500.000 byte per permintaan. Ini bukan pengganti cadangan terenkripsi. Salinan server dapat dibaca oleh backend.
- Jika profil yang sudah terisi berbeda dari cloud tanpa acuan bersama, atau ada koreksi yang bertabrakan, hentikan sinkronisasi dan simpan cadangan kedua sisi. Belum ada pemilih versi per transaksi. Jangan reset profil untuk menyelesaikan konflik.
- Jika perlu menghentikan uji, nonaktifkan sinkronisasi dan hentikan fungsi staging. Pertahankan tabel dan bukti revisi untuk pemeriksaan. Jangan reset proyek.
