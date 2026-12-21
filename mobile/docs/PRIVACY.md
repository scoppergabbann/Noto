# Batas akses dan pemulihan

## Demo Android saat ini

Data sintetis berada di SQLite biasa. Jangan memasukkan data riil. Setiap profil memiliki ID acak. Kode mengakses modul database hanya pada mode development. Label profil, bahasa, mata uang input dan nama rekening boleh terlihat saat terkunci.

`Gate` menahan tampilan saat aplikasi dimulai, menghapus isi panel dan mencabut akses ketika aplikasi masuk latar belakang. Aktivitas, Wallet dan Insights hanya didaftarkan ketika sesi terbuka. Panel input saat terkunci dibatasi pada pemasukan dan pengeluaran. Pembacaan nominal melalui `LocalAccess.summary` memerlukan izin yang hanya ada di memori. Komponen jumlah menyamarkan angka sebelum membuat teks untuk TalkBack.

Noto meminta [Expo ScreenCapture](https://docs.expo.dev/versions/latest/sdk/screen-capture/) memblokir tangkapan layar sebelum mengaktifkan profil. Pada mode development, pengguna yang sudah membuka sesi dapat mengaktifkan **Profil → Izinkan screenshot** untuk merekam bug. Izin ini juga memungkinkan rekaman layar dan dapat memengaruhi pratinjau aplikasi terbaru. Gunakan data sintetis saja. File yang sudah diambil tetap ada setelah izin dimatikan.

Aplikasi meminta pemblokiran kembali saat sakelar dimatikan, layar dikunci, pengguna keluar, berganti profil atau aplikasi masuk latar belakang. Status hanya disimpan dalam memori. Jika perubahan izin gagal, Noto mencoba memblokir kembali dan menutup akses bila perlindungan tidak dapat dipulihkan. Perilaku screenshot, perekaman, pratinjau sistem dan TalkBack tetap perlu diuji langsung di Android. Jangan memasukkan nominal, catatan, PIN atau data verifikasi ke log, tautan atau notifikasi.

[Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/) menyimpan profil aktif, nilai verifikasi HMAC-SHA256 beserta kunci acak per profil, penghitung percobaan dan waktu tunggu. PIN utuh hanya digunakan sementara untuk input dan verifikasi. Lima kesalahan memicu jeda 60 detik berdasarkan jam perangkat. Pembatasan lokal ini khusus demo. Kompromi perangkat, pembacaan seluruh isi penyimpanan aman atau perubahan jam berada di luar jaminan pengujian. PIN tidak berfungsi sebagai kunci SQLite.

## Lupa PIN dan penggunaan riil

- Explore Demo dapat dihapus dengan konfirmasi. Transaksi database menghapus jurnal, alokasi, anggaran dan rekening pemilik demo sebelum pencabutan data verifikasi. Profil baru memakai ID baru. Penghapusan tidak membuka riwayat lama.
- Start Fresh dan Guided Setup dapat ditinggalkan dengan penggantian profil. Tidak ada PIN induk, pemulihan otomatis atau jalur membuka ulang data lama tanpa verifikasi.
- Sebelum mendukung pengguna riil, verifikasi identitas pemilik melalui layanan resmi dan faktor pemulihan independen, cabut sesi lama lalu otorisasi ulang perangkat. Pemulihan akun hanya boleh mengakses data dengan kunci pemulihan yang sah. Bila kunci hilang, pertahankan data terkunci dan jelaskan batas pemulihan. Jangan menghapus data diam-diam.
- Gunakan kunci database acak yang dilindungi OS. Uji SQLCipher pada build native, penolakan kunci salah, perlindungan lampiran, backup dan pemulihan. Jika syarat gagal, blokir penggunaan riil.
- Untuk input terkunci dengan database terenkripsi, hanya gunakan sesi khusus tulis yang sah atau antrean terenkripsi per pemilik dengan ID unik. Tampilkan status tertunda sampai pencatatan berhasil dan lakukan validasi sensitif setelah akses dibuka. Jika kedua mekanisme tidak tersedia, blokir penyimpanan. Tidak ada fallback plaintext.

## Emas fisik dalam demo

Pembacaan dan pencatatan emas melalui sesi yang sudah dibuka dengan PIN. Formulir emas hanya memakai merek yang tersedia dan bidang transaksi terstruktur. Lokasi penyimpanan, nomor sertifikat, foto, catatan bebas dan lampiran tidak diterima pada entri emas. SQLite demo belum terenkripsi. Biarkan input privat nonaktif sampai penyimpanan terenkripsi dan perlindungan lampiran diuji di Android.
