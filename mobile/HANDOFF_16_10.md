# 16.10 · Penyimpanan lokal dan pemeriksaan backup

Perubahan ini baru bisa diuji di HP setelah APK berikutnya dibuat. APK 16.7 Fix 1 belum memuatnya. Gunakan data sintetis dan profil percobaan.

## Uji setelah pembaruan

1. Di versi sebelumnya, catat saldo dan jumlah transaksi. Simpan backup terenkripsi beserta kuncinya di lokasi terpisah. Pertahankan instalasi dan data aplikasi.
2. Pasang pembaruan dengan paket dan sertifikat yang sama. Buka profil dengan PIN lama. Periksa saldo, transaksi, lot, keping dan lampiran.
3. Konfirmasi satu transaksi percobaan. Tutup paksa aplikasi lalu buka kembali. Transaksi harus muncul tepat sekali. Isian formulir yang belum dikonfirmasi tidak disimpan otomatis.
4. Nonaktifkan screenshot. Di Profil → Backup, impor dan ekspor, pilih **Buat backup terenkripsi**. Simpan kunci pemulihan terpisah. Pilih **Simpan file backup** dan pastikan file tersimpan di luar aplikasi. Membatalkan menu berbagi tidak boleh mengubah waktu verifikasi.
5. Pilih **Periksa atau pulihkan backup**, buka file tadi, masukkan kunci dan pilih **Periksa di database sementara**. Jika isinya cocok, waktu verifikasi muncul setelah kembali. Tombol penggantian data tidak muncul. Kunci yang keliru harus ditolak.
6. Tambah transaksi baru dan buka kembali halaman backup. Status harus menyatakan data berubah. File lama dapat diperiksa tanpa mengganti data. Batalkan pemulihan.
7. Uji pemulihan hanya di profil uji terpisah yang boleh ditimpa. Bandingkan pratinjau lalu konfirmasi dengan PIN tujuan. Periksa kembali saldo dan lampiran. PIN tujuan tetap berlaku. Periksa ulang pengingat sebelum mengaktifkannya.

## Batasan

Waktu verifikasi menunjukkan kapan isi file terakhir terbukti cocok. Noto tidak memantau apakah file dihapus atau dipindahkan setelah pemeriksaan. Backup eksternal masih manual. Kehilangan perangkat beserta satu-satunya salinan file atau kuncinya dapat membuat data tidak bisa dipulihkan.

Status memakai waktu perangkat dan sidik data lokal per profil di SecureStore. Kunci pemulihan tidak disimpan bersama status. Cache pasar dan izin perangkat tidak ikut dihitung. Perubahan pada catatan harga di jurnal ikut dihitung. Format backup tetap NotoDemo/v1.

Koneksi SQLCipher utama meminta synchronous=FULL. Saat versi skema berubah, migrasi memeriksa struktur dan referensi SQLite sebelum commit. Bila gagal, perubahan migrasi dibatalkan. Uji SQLite lokal tidak membuktikan ketahanan terhadap mati daya, perilaku Android saat update, atau akses file dari aplikasi berbagi.
