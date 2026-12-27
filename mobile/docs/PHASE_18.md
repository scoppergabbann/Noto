# Phase 18 · Review desain Android

Tabel berikut mencatat persetujuan desain. Implementasi 18A–18D mencakup fondasi visual dan navigasi, Beranda dan Aktivitas, Dompet, lalu Saham dan Emas. Tahap 18E mencakup Anggaran, Kalender dan Analisis. Tahap 18F mencakup Profil, pengaturan, akses dan status sinkronisasi. Tahap 18G mencakup kondisi kosong, pemuatan, kesalahan dan pemulihan konteks aplikasi. Huruf sesi desain berbeda dari urutan implementasi. Lihat PROGRESS.md untuk cakupan dan pengujian. Uji visual manual di HP masih diperlukan.

| Sesi | Layar | Keputusan |
|---|---|---|
| 01 | Beranda | Disetujui. Latar terang, espresso, ikon pastel, jarak antarkartu sekitar 20 dp, bayangan lembut. |
| 02 | Input | Disetujui. Keypad rupiah 0–9, 000 dan hapus, tanpa operator. Pemisah ribuan otomatis. Nominal, kolom aktif dan tombol lanjut harus terlihat di atas keyboard. |
| 03 | Aktivitas | Disetujui. Grup per tanggal, filter dan pencarian, ikon pastel, nominal rata kanan. |
| 04 | Detail dan edit transaksi | Disetujui. Pertahankan konteks Aktivitas dan perubahan yang belum disimpan. |
| 05 | Ringkasan dompet | Disetujui. Aset dan kewajiban berdampingan tanpa garis vertikal. |
| 06 | Aset dan rekening | Disetujui. Pisahkan saldo rekening dari investasi, dengan akses langsung ke Saham dan Emas. |
| 07 | Kewajiban | Disetujui. Tagihan terdekat, progres cicilan, pengingat dan pencatatan pembayaran. |
| 08 | Saham | Disetujui. Nilai portofolio, filter sekuritas, lot, harga rata-rata dan terkini, laba/rugi, riwayat dan dividen. |
| 09 | Emas batangan | Disetujui. Kartu per pembelian, buyback per merek dan harga manual, bedakan koleksi lama dari pembelian baru. |
| 10 | Anggaran dan kalender | Disetujui. Batas per kategori, transaksi per tanggal, Jumat hijau, akhir pekan merah dan pengingat infak opsional. |
| 11 | Analisis | Disetujui. Arus kas bersih, tren dan komposisi pengeluaran interaktif untuk 1, 3 atau 6 bulan. |
| 12 | Profil dan pengaturan | Disetujui. Akun dan data, privasi, preferensi serta pengingat. |
| 13 | Akses aplikasi | Splash dan layar masuk memakai “Noto urip, noto financial.” Splash 5 detik saat peluncuran awal, masuk Google atau demo, PIN dan pemulihan draf. Jangan ulangi splash saat kembali dari aplikasi lain. |
| 14 · A | Sinkronisasi dan pemulihan | Disetujui. Bedakan perubahan lokal dan cloud, pilihan nominal saat konflik, cadangan terenkripsi, pratinjau dan konfirmasi dampak pemulihan. |
| 15–16 · B | Form transaksi | Disetujui. Buka jenis dari pintasan +, pertahankan isian tiap jenis. Keypad angka, detail opsional, tinjau sebelum simpan. Pisahkan biaya admin dari pokok transfer dan cegah rekening asal sama dengan tujuan. |
| 17–18 · C | Pemindaian dan pilihan | Disetujui. Periksa hasil OCR sebelum simpan, pilih kategori dan rekening, koreksi nominal, tanggal dan waktu. Jangan menentukan rekening dari nomor tersamarkan. Peringatkan bila terdeteksi duplikat. |
| 19–21 · D | Dompet | Disetujui. Mutasi dan koreksi saldo, target dan alokasi dana, pembayaran kartu kredit serta proyeksi 12 bulan. |
| 22–23 · E | Investasi | Disetujui. Beli dan jual per saham dan sekuritas, fee 0,15% dan 0,25%, dividen bersih, jual emas per keping dengan harga aktual dan potongan. Rekening opsional. Tinjau hasil bersih, laba/rugi dan sisa kepemilikan sebelum menyimpan. |
| 24–26 · F | Transaksi lanjutan, pengingat dan keamanan | Disetujui. Refund kategori asal, penggantian talangan parsial, templat sebagai draf, pengingat tanpa nominal, Jumat Berkah, lupa PIN dan pemisahan profil. |
| 27–28 · G | Penyelesaian | Dalam review. Aktivitas kosong, kerangka saat memuat, error dengan coba lagi, offline dengan data lokal, konfirmasi hapus dan opsi urungkan, pemberitahuan singkat, transisi ringan dan kurangi animasi. |

Tombol + di navigasi utama membuka pemilih jenis transaksi dengan satu ketukan, sama seperti tekan lama. Pertahankan jenis yang tersedia sesuai profil, tanpa memilih otomatis. Perbarui petunjuk aksesibilitas. Menutup panel harus mengembalikan layar terakhir tanpa mencatat transaksi.

## Cakupan pemulihan pada 18G

Draf lokal dibuat saat Android mengirim peristiwa pindah ke latar belakang dalam profil terbuka. Fokus uji pada formulir transaksi, tab dan filter Aktivitas, Analisis, anggaran, kredit, pembelian saham dan emas. Periksa pula input setelah sesi PIN berakhir. Pembukaan dari pintasan sistem, berkas, pengingat, kamera atau login dapat mendahului pemulihan biasa. Konfirmasi penghapusan dan koreksi posisi investasi tidak dipulihkan. Daftar di bawah tetap menjadi kriteria penerimaan untuk pengujian HP dan penyempurnaan.

## Syarat lintas layar · Berpindah aplikasi tanpa kehilangan pekerjaan

- Saat pengguna membuka aplikasi lain lalu kembali, pulihkan tab, subtab, panel, langkah form, filter, pencarian, posisi gulir dan pilihan terakhir. Pulihkan nominal yang masih diketik, kategori, rekening, tanggal, catatan dan perubahan lain yang belum disimpan. Jangan mengandalkan state komponen yang dilepas Gate saat masuk latar belakang.
- Sembunyikan layar dan hentikan akses aktif saat ditinggalkan. Dalam sesi 15 menit yang valid kembalikan konteks tanpa PIN tambahan. Sesudah kedaluwarsa atau proses Android dibuat ulang, tampilkan kembali hanya setelah PIN benar untuk profil yang sama. Waktu sesi tidak bertambah saat kembali.
- Simpan draf terpisah dari jurnal di penyimpanan lokal terenkripsi per profil dan per transaksi, termasuk versi dasar untuk edit. Jangan simpan PIN, kunci, token, pratinjau pemulihan, teks OCR mentah atau foto sementara. Jangan kirim draf ke cloud, log atau cadangan. Pergantian profil atau logout tidak boleh membawa draf ke profil lain.
- Kembali ke aplikasi tidak boleh memicu Simpan, mengubah saldo, atau membuat transaksi kedua. Jika transaksi sumber berubah di perangkat lain, pertahankan isian dan minta pengguna meninjau konflik. Bersihkan draf setelah simpan sukses atau pengguna memilih buang. Jangan memulihkan draf lama setelah penggantian data profil.
- Uji penerimaan di Android dengan nominal belum selesai, rekening dan kategori nondefault serta catatan. Pindah ke aplikasi bank, kembali sebelum dan sesudah 15 menit, coba penghentian proses, lalu simpan satu kali. Pastikan satu versi baru saja dan daftar Aktivitas kembali ke filter serta posisi semula. Ulangi saat offline, saat membatalkan, saat ada konflik dan dengan profil berbeda.
