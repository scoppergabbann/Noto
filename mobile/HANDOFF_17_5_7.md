# 17.5 dan 17.7 · Cadangan historis dan lampiran

Fitur tersedia pada build internal berikutnya dengan StagingAuth. APK 17.4 lama tidak memuat menu ini. Gunakan data sintetis di noto-staging. Jangan menghapus profil utama untuk menguji.

## Menyiapkan perangkat A

1. Masuk ke profil uji dengan PIN dan Google. Buka **Profil → Cadangan dan lampiran → Buka cadangan cloud**.
2. Pilih **Buat kunci pemulihan**, masukkan PIN lalu simpan 64 karakter di pengelola kata sandi di luar HP. Jangan kirim kunci lewat chat dan jangan ambil tangkapan layar kunci. Konfirmasi penyimpanan dengan PIN. Kunci bisa dilihat kembali dengan PIN pada perangkat yang sudah terhubung.
3. Pilih **Cadangkan sekarang** dan masukkan PIN. Pastikan riwayat menampilkan waktu dan ukuran. Buka arsip untuk melihat pratinjau. Coba tutup tanpa memulihkan.
4. Aktifkan cadangan otomatis jika diinginkan. Saat aplikasi terbuka, profil tidak terkunci dan tidak ada konflik sinkronisasi, Noto memeriksa perubahan saat membuka halaman utama atau profil dan berkala sekitar satu menit. Cadangan harian hanya dibuat bila isi berubah, maksimal sekali per hari per perangkat menurut tanggal Jakarta. Profil baru yang kosong dilewati. Ubah transaksi setelah cadangan harian jika ingin menguji cadangan hari berikutnya.
5. Tambah lampiran ke transaksi yang sudah ada. Cadangan penuh menyertakan lampiran. Bila lampiran berubah setelah cadangan harian, Noto juga menyimpan arsip lampiran terpisah. Muat ulang riwayat untuk memeriksanya.

## Pindah HP dan menguji pemulihan

1. Gunakan profil kosong pada perangkat B dengan Google yang sama. Jika hanya ingin lampiran, sinkronkan transaksi dahulu.
2. Buka cadangan cloud, masukkan kunci dari A dan konfirmasi PIN lokal B. Kunci Google dan PIN perangkat tidak menggantikan kunci pemulihan. Bila seluruh salinan kunci hilang, Noto tidak dapat membuka arsip.
3. Untuk memulihkan struk, pilih arsip yang berisi lampiran lalu **Pulihkan lampiran yang hilang saja**. Periksa jumlah kecocokan dan konfirmasi PIN. ID, waktu pencatatan asli dan isi transaksi harus cocok. Dokumen yang sudah ada tidak diganti. Periksa saldo dan transaksi terbaru tetap sama.
4. Untuk pemulihan penuh, pilih arsip penuh dan periksa tanggal, jumlah transaksi, jumlah lampiran dan kas IDR/USD. Pilih **Ganti profil lokal** dan masukkan PIN. Noto memverifikasi cadangan pengaman sebelum menulis apa pun ke jurnal. Jika jaringan putus, profil berubah atau aplikasi terkunci sebelum verifikasi selesai, pemulihan dihentikan.
5. Pemulihan penuh mengganti data lokal, mempertahankan PIN lokal dan akun Google, serta menghentikan sinkronisasi dan cadangan otomatis. Jurnal cloud dan perangkat lain tidak ikut dimundurkan. Riwayat berbeda dapat memicu konflik saat sinkronisasi diaktifkan kembali. Jangan menghapus data untuk mengatasi konflik. Bila salah memilih arsip, gunakan arsip **Sebelum pemulihan**.
6. Uji akun Google B yang berbeda di profil terpisah. Riwayat A tidak boleh terlihat. Jangan menggunakan akun atau data produksi.

## Batas versi ini

- Arsip dienkripsi di perangkat dengan AES-GCM, konteks UID dan jenis arsip. Kunci ada di SecureStore per profil dan UID. Server menerima arsip terenkripsi, sidik kunci, ukuran, waktu dan jenis arsip. Jurnal sinkronisasi 17.4 tetap terpisah dan masih dapat dibaca backend.
- Batas 6.000.000 byte per arsip sebelum enkripsi termasuk pengodean lampiran. Foto berukuran 512 KB memerlukan sekitar 1 MB dalam arsip. Arsip besar ditolak, tidak dipotong. Pemulihan cloud memerlukan ruang dan jaringan untuk cadangan pengaman. Impor arsip lokal lama tetap menggunakan alur offline terpisah.
- Retensi per akun menyimpan hingga 7 hari berbeda dan 4 minggu lebih lama dari cadangan harian, 7 manual, 2 pengaman dan 2 arsip lampiran. Rotasi per jenis setelah unggahan terverifikasi. Mematikan fitur atau keluar tidak menghapus riwayat cloud. Siapkan perangkat kedua setelah cadangan pertama berhasil di A.
- Versi pertama belum memiliki rotasi kunci atau pemulihan bila kunci hilang. Pemulihan lampiran dilakukan atas permintaan. Tidak ada layanan terjadwal saat aplikasi ditutup.
