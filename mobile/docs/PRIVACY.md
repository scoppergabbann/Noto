# Batas akses dan pemulihan

## Demo Android saat ini

Expo Go menyimpan data sintetis di SQLite biasa. Build development native membuka database SQLCipher tersendiri. Jangan memasukkan data riil. Setiap profil memiliki ID acak. Kode mengakses modul database hanya pada mode development. Label profil, bahasa, mata uang input dan nama rekening boleh terlihat saat terkunci.

`Gate` menahan tampilan saat aplikasi dimulai, menghapus isi panel dan mencabut akses ketika aplikasi masuk latar belakang. Aktivitas, Wallet dan Insights hanya didaftarkan ketika sesi terbuka. Panel input saat terkunci dibatasi pada pemasukan dan pengeluaran. Pembacaan nominal melalui `LocalAccess.summary` memerlukan izin yang hanya ada di memori. Komponen jumlah menyamarkan angka sebelum membuat teks untuk TalkBack.

Noto meminta [Expo ScreenCapture](https://docs.expo.dev/versions/latest/sdk/screen-capture/) memblokir tangkapan layar sebelum mengaktifkan profil. Pada mode development, pengguna yang sudah membuka sesi dapat mengaktifkan **Profil → Izinkan screenshot** untuk merekam bug. Izin ini juga memungkinkan rekaman layar dan dapat memengaruhi pratinjau aplikasi terbaru. Gunakan data sintetis saja. File yang sudah diambil tetap ada setelah izin dimatikan.

Aplikasi meminta pemblokiran kembali saat sakelar dimatikan, layar dikunci, pengguna keluar, berganti profil atau aplikasi masuk latar belakang. Status hanya disimpan dalam memori. Jika perubahan izin gagal, Noto mencoba memblokir kembali dan menutup akses bila perlindungan tidak dapat dipulihkan. Perilaku screenshot, perekaman, pratinjau sistem dan TalkBack tetap perlu diuji langsung di Android. Jangan memasukkan nominal, catatan, PIN atau data verifikasi ke log, tautan atau notifikasi.

[Expo SecureStore](https://docs.expo.dev/versions/latest/sdk/securestore/) menyimpan profil aktif, nilai verifikasi HMAC-SHA256 beserta kunci acak per profil, penghitung percobaan dan waktu tunggu. PIN utuh hanya digunakan sementara untuk input dan verifikasi. Lima kesalahan memicu jeda 60 detik berdasarkan jam perangkat. Pembatasan lokal ini khusus demo. Kompromi perangkat, pembacaan seluruh isi penyimpanan aman atau perubahan jam berada di luar jaminan pengujian. PIN tidak berfungsi sebagai kunci SQLite.

## Lupa PIN dan penggunaan riil

- Explore Demo dapat dihapus dengan konfirmasi dan PIN yang benar. Transaksi database menghapus jurnal, alokasi, anggaran dan rekening pemilik demo sebelum pencabutan data verifikasi. Profil baru memakai ID baru. Penghapusan tidak membuka riwayat lama.
- Start Fresh dan Guided Setup dapat ditinggalkan dengan penggantian profil. Tidak ada PIN induk, pemulihan otomatis atau jalur membuka ulang data lama tanpa verifikasi.
- Sebelum mendukung pengguna riil, verifikasi identitas pemilik melalui layanan resmi dan faktor pemulihan independen, cabut sesi lama lalu otorisasi ulang perangkat. Pemulihan akun hanya boleh mengakses data dengan kunci pemulihan yang sah. Bila kunci hilang, pertahankan data terkunci dan jelaskan batas pemulihan. Jangan menghapus data diam-diam.
- Gunakan kunci database acak yang dilindungi OS. Uji SQLCipher pada build native, penolakan kunci salah, perlindungan lampiran, backup dan pemulihan. Jika syarat gagal, blokir penggunaan riil.
- Untuk input terkunci dengan database terenkripsi, hanya gunakan sesi khusus tulis yang sah atau antrean terenkripsi per pemilik dengan ID unik. Tampilkan status tertunda sampai pencatatan berhasil dan lakukan validasi sensitif setelah akses dibuka. Jika kedua mekanisme tidak tersedia, blokir penyimpanan. Tidak ada fallback plaintext.

## Emas fisik dalam demo

Phase 16.7 memisahkan foto dan nomor sertifikat dari jurnal. Noto menyegel dokumentasi dengan AES-GCM menggunakan kunci lampiran per profil dan mengikatnya ke ID pembelian. Foto JPG/PNG maksimal 512.000 byte. Berkas yang dipilih dapat memuat metadata asli. Salinan cache pemilih dibersihkan dan berkas sumber tidak diubah. Dokumentasi tidak dibagikan ke layanan harga.

Lampiran tersimpan ikut dalam cadangan terenkripsi. Batas isi cadangan sebelum enkripsi adalah 6.000.000 byte termasuk representasi heksadesimal lampiran. Hapus kepemilikan juga menghapus dokumentasinya, sedangkan penjualan tetap menyimpan riwayat. Cadangan lama tidak berubah. Setelah pemilih berkas memicu kunci, buka kembali dengan PIN dan konfirmasi Simpan dokumentasi. Pilihan sementara berlaku dua menit. Gunakan data sintetis untuk pengujian. Expo Go tidak mengenkripsi seluruh basis data, walau lampiran tetap disegel.

## Phase 14 · Penyimpanan dan pemulihan sintetis

- Build development memakai kunci acak 256 bit di SecureStore, terpisah dari profil Expo Go. Pembukaan memeriksa versi SQLCipher, membaca skema, mencoba kunci salah pada koneksi terpisah dan memeriksa integritas dengan kunci benar. Kegagalan memblokir akses. Android belum terverifikasi. Data riil tetap dilarang, termasuk pada impor dan saat input terkunci.
- AES-256-GCM memakai nonce acak 96 bit dan konteks format. Kunci lampiran disimpan per pemilik. File backup `NotoDemo/v1` memakai kunci acak tersendiri yang ditampilkan sekali sesudah PIN. Simpan terpisah dari backup. Siapa pun yang memiliki keduanya dapat membaca isi. PIN, kunci perangkat dan cache harga tidak ikut disalin.
- Pemulihan memerlukan profil tujuan terbuka, file dan kunci. Uji di SQLite baru dalam memori, lalu periksa ulang sidik data tujuan sebelum mengganti dalam satu transaksi. PIN tujuan dipertahankan. Profil lain tetap terpisah. Jika semua profil lokal terkunci, gunakan instalasi uji baru dan backup dengan kuncinya.
- Matikan izin screenshot sebelum membuka menu file. Pemilih sistem memakai salinan cache. Seleksi dari pemilih dapat dibuka kembali oleh profil yang sama selama dua menit setelah kembali ke aplikasi. File sementara dihapus di blok finally. Penghentian paksa proses, salinan di aplikasi penerima, clipboard dan perilaku berbagi vendor Android belum tercakup oleh bukti ini.

## Phase 15 · Struk dan pintasan Android

- Pemindai memerlukan sesi terbuka dan perlindungan screenshot. Aktivitas kamera privat memakai FLAG_SECURE. CameraX mengirim frame memori ke model OCR lokal. Galeri meminta satu URI lokal lewat ACTION_OPEN_DOCUMENT dan tidak menyimpan izin baca permanen. Noto tidak membuat salinan foto atau menyimpan teks OCR dalam jurnal. File yang dipilih tetap milik sumbernya.
- Noto menyembunyikan tampilan saat beralih aktivitas. Hasil sementara hanya berisi kandidat yang bisa ditinjau saat sesi terbuka. Hasil hanya dapat diambil sekali, kedaluwarsa setelah dua menit dan dibuang saat keluar atau berganti profil. Draf yang sedang ditinjau hilang saat aplikasi masuk latar belakang. Pemindaian tidak menambah lampiran otomatis.
- Widget tidak membaca penyimpanan. Intent eksplisit hanya mengirim aksi pengeluaran atau pemasukan. PendingIntent widget bersifat immutable. Keduanya mengunci sesi, mengabaikan detail tambahan dan hanya membuka Quick Add untuk profil aktif. API 33 ke atas juga menonaktifkan snapshot layar terbaru pada build debug. Uji lagi pada launcher dan perangkat fisik sebelum membuka akses non-demo.

## Harga online Phase 16.4

Pilihan disimpan di SecureStore per profil perangkat, mati secara default dan tidak ikut dalam file backup. Setelah diaktifkan, penyedia Yahoo Finance dan Logam Mulia API dapat melihat alamat IP, waktu akses dan permintaan katalog tetap. Kode portofolio tidak dipakai untuk menyusun permintaan. Pencocokan produk terjadi di perangkat. Noto tidak mengirim jumlah saham, berat milik pengguna, saldo, PIN, nama sekuritas atau ID profil ke kedua penyedia.

Penguncian dan penonaktifan menghentikan pengambilan harga. Observasi yang sudah dipakai tetap di jurnal beserta sumber dan waktu, termasuk di backup terenkripsi. Cache tidak disertakan. APK internal offline tetap memblokir izin internet.

## 17.8 · Profil staging dengan Google

Login Google bersifat opsional. Sinkronisasi dan cadangan otomatis memerlukan persetujuan terpisah. Jurnal yang disinkronkan, termasuk catatan transaksi, bisa dibaca backend. Cadangan serta lampiran cloud dienkripsi pada perangkat dengan kunci pemulihan terpisah. Server tetap melihat identitas pemilik, jenis, ukuran, waktu, sidik kunci dan sidik arsip. Simpan kunci pemulihan di luar perangkat. Menonaktifkan fitur dan keluar tidak menghapus data di server.

Profil menyembunyikan akses Google dan cadangan saat izin screenshot aktif atau sedang berubah. Menutup cadangan diperlukan sebelum pengguna bisa mengubah izin. Pratinjau pemulihan lokal dan cloud berlaku dua menit. Penguncian mencabut akses ke pekerjaan sinkronisasi dan cadangan lama. Token akses sesi aktif dilepas dari memori aplikasi saat terkunci. SecureStore menyimpan pengenal akun, email, masa berlaku dan token penyegaran agar sesi bisa dilanjutkan setelah PIN.

Bila logout gagal menyimpan perubahan, akses cloud dijeda dalam proses ini. Coba keluar lagi sebelum menutup aplikasi. Gangguan jaringan dapat menunda atau menggagalkan pencabutan di server. Batas pengujian dan daftar uji perangkat ada di [audit 17.8](../HANDOFF_17_8.md).

## Kembali ke Noto dalam 15 menit

Setelah membuat PIN atau berhasil memasukkan PIN untuk profil yang aktif, pengguna bisa kembali dari aplikasi lain tanpa mengetik ulang PIN selama kurang dari 15 menit. Kembali ke Noto tidak mengulang hitungan. Batas waktu diperiksa ketika kembali, sehingga aktivitas yang sedang berlangsung di layar tidak diputus pada menit ke-15.

Saat aplikasi berada di latar belakang, tampilan disembunyikan, akses data dicabut, izin screenshot dimatikan dan pekerjaan cloud aktif dihentikan. Hanya penanda sesi sementara dalam memori untuk profil yang sama yang memungkinkan pembukaan kembali. Draf dan panel pribadi tidak dipertahankan. Kunci saldo, keluar, ganti profil atau Android menghentikan proses akan menghapus penanda ini. Pemulihan dan pembukaan kunci cadangan tetap perlu PIN tersendiri.

Siapa pun yang memegang HP dalam keadaan terbuka selama jendela ini dapat kembali ke Noto. Pilih Kunci saldo sebelum meminjamkan HP.
