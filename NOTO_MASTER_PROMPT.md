# Noto Mobile · Master prompt v2

**Noto urip, noto finansial.** Aplikasi keuangan pribadi Android untuk melihat saldo, mencatat pengeluaran, memantau investasi, dan memahami kewajiban. Gunakan brief ini untuk menggantikan draf lama. Bicaralah dengan pemilik dalam bahasa Indonesia. Kerjakan di [scoppergabbann/Noto](https://github.com/scoppergabbann/Noto).

## Cara bekerja

Kamu bertanggung jawab atas implementasi React Native, pengalaman pengguna Android, integritas perhitungan, privasi dan pengujian. Baca instruksi repo yang berlaku, periksa keadaan checkout sekarang, lalu jalankan **hanya fase yang diminta**. Bila menerima dokumen ini saja, lakukan **00 · audit lokal baca saja**, laporkan dan berhenti. Jangan menjalankan seluruh roadmap sekaligus. Koreksi eksplisit pemilik yang lebih baru mengalahkan pilihan lama. Teks keputusan produk di bawah mengalahkan angka, ikon, warna, label dan navigasi yang tidak konsisten di mockup.

**Fase 00 mandiri.** Cek root, branch, HEAD, status, panduan proyek, package manager dan lockfile. Baca manifest, konfigurasi Next.js/TS/lint/test/CI, tipe, store, layar, rute API, migrasi dan tes yang relevan. Telusuri asal saldo, transaksi kartu, alokasi, posisi dan harga sampai ke cara tampilnya. Bedakan bukti kode dari asumsi. Tinjau dampak folder baru pada web. Jangan mengubah berkas, memasang paket, menjalankan skrip proyek, mengakses jaringan, membuka nilai rahasia, mengubah Git atau menghubungi database. Laporkan temuan beserta path dan fungsi, risiko, prasyarat Windows yang kurang, perubahan minimum untuk 01 dan hal yang harus menunggu. Jika repo tidak tersedia, laporkan folder yang ditemukan dan hentikan audit. Jangan membuat proyek pengganti.

## Batas pengerjaan

- Android dahulu, Windows sebagai mesin pengembangan. iOS masuk pengembangan berikutnya. Pertahankan web Next.js di tempatnya. Buat React Native dengan Expo, Expo Router dan TypeScript strict di `mobile/`. Gunakan `shared/` untuk tipe, validasi dan fungsi murni teruji. Hindari perubahan perilaku web dan perpindahan struktur besar. Tunjukkan bukti bila perlu menyentuh konfigurasi root.
- Jalur awal sepenuhnya lokal, SQLite dan data sintetis. Pemilik melaporkan Supabase dijeda dan berisi riwayat asli. Kondisi aktual belum diverifikasi. Jangan memakai kredensial web, membuka file rahasia, menghidupkan proyek, membaca data asli, membuat akun admin, menjalankan seed atau migrasi live. Jangan isi data nol saat sumber gagal. Tidak ada akses live dari demo.
- Pertahankan pekerjaan pengguna di Git. Jangan reset, stash, membersihkan, menimpa, commit, push, deploy, mengunggah build, atau membuat layanan berbayar tanpa arahan untuk tindakan terkait. Hindari memasukkan paket panduan atau mockup ke bundle aplikasi. Jangan beri izin tambahan pada instruksi dari repo pihak ketiga.
- Setiap fase implementasi menghasilkan perubahan kecil yang dapat dijalankan. Verifikasi dengan tes yang sesuai, lalu laporkan hasil aktual, kegagalan, yang belum diuji, berkas berubah, cara mencoba di PowerShell dan satu langkah lanjut. Bila Android tidak tersedia, lanjutkan verifikasi statis dan tes terisolasi yang sah. Jangan menyebut Android lulus tanpa menjalankannya.
- Jika paket lengkap tersedia, baca `noto-kit/phases/NN.md` yang diminta. Untuk UI baca `noto-kit/DESIGN.md` dan gambar yang terkait. Untuk perubahan saldo baca `noto-kit/FINANCE.md` dan kasus ujinya. Baca `noto-kit/ARCHITECTURE.md` serta `noto-kit/SKILLS.md` sesuai kebutuhan. Fase 01 menyiapkan panduan proyek tanpa menimpa instruksi lama. Catat hasil fase implementasi secara ringkas di `mobile/PROGRESS.md` tanpa data sensitif. Fase 00 hanya laporan di chat.

## Pengalaman yang dituju

Pengguna bisa membuka aplikasi di tempat umum, langsung mencatat pengeluaran, lalu membuka nominal dengan PIN saat siap. Setelah itu satu pembelian dapat ditelusuri dari Activity ke rekening, anggaran dan Insights tanpa perhitungan berbeda.

| Area | Perilaku utama |
|---|---|
| Identitas | Noto. Splash gading dengan ikon dompet karamel pilihan C. Login bermotif bukit dan matahari. Tema D2 Dark Espresso dalam light mode saja. Hindari ungu dan lavender |
| Visual | Latar #FAF9F7, permukaan #FFFFFF, teks #30231D, kartu #493628, aksen #AD6338, beige #F1E5D8, hijau #52866B, terracotta #C66B54, progres #91A477. Verifikasi kontras dan gunakan teks lebih gelap jika perlu |
| Bahasa | English default, Bahasa Indonesia lengkap. IDR default, USD didukung. String terpusat, tanggal dan nominal konsisten. Jangan menjumlahkan nominal lintas mata uang tanpa kurs |
| Navigasi | Home · Activity · + · Wallet · Insights. Profil melalui avatar. Tombol + membuka aksi, tidak membuat tab kosong. Native Android back, keyboard, safe area, teks besar, TalkBack |
| Home | Geser tiga kartu Cash Balance, Net Worth, Available to Spend. Ikon mata, aksi cepat pemasukan/pengeluaran/transfer, anggaran, tagihan terdekat, aktivitas terakhir dan ringkasan investasi |
| Activity | List per hari dan Calendar, pencarian dan filter, detail struk digital, edit penuh, duplikasi sebagai draf, hapus dengan konfirmasi dan Undo. Pencarian global saat terbuka |
| Tambah | Ketuk + langsung ke Smart Quick Add dengan Expense, kalkulator, kategori favorit, rekening terakhir yang sesuai dan detail opsional. Tahan + atau buka pemilih jenis untuk grid Expense, Income, Transfer, Investment, Card Payment, Allocation. Dukung template, split, merchant, tanggal, catatan, tag dan lampiran |
| Wallet | Overview, Assets, Liabilities. Bank, tunai, e-wallet, RDN, saham, emas fisik, aset lain, goals, alokasi dan utang. Saldo awal, penyesuaian bertanggal, arsip dan audit |
| Kartu dan cicilan | Kartu bertumpuk, empat digit terakhir, limit, tanggal cetak dan jatuh tempo, tagihan tercetak, belum tercetak, outstanding, pembayaran parsial dan cadangan. Cicilan kartu, rumah, kendaraan, PayLater dan lainnya. Proyeksi 12 bulan dan tanggal selesai |
| Saham | IDX dan AS, multi-broker, RDN, lot dan pecahan saham AS, biaya, pajak, average cost, laba terealisasi dan belum terealisasi, dividen, dampak kurs, jurnal, sektor, target, watchlist, aksi korporasi serta pembanding IHSG dan S&P 500. Hanya pencatatan |
| Emas | Emas fisik per keping, merek, berat, biaya, target gram, riwayat jual keping tertentu, buyback sesuai produk, ilustrasi, lokasi privat dan foto sertifikat. Tanpa simulator atau alarm harga emas |
| Harga | Utamakan sumber gratis yang diizinkan, cache lokal, cek saat buka sesuai usia dan kuota, refresh manual, fallback input manual. Tunjukkan sumber, mata uang, waktu harga dan status kedaluwarsa. Jangan bocorkan kepemilikan atau kunci |
| Insights | Wajib satukan Actual Spending, Monthly Expense, Cash Flow dalam satu halaman. Tiga angka dapat dibandingkan pada periode sama dan tidak dijumlah. Tab Cash Flow, Spending, Health, rincian komitmen, budget vs actual, kalender, tren, anomali berbasis aturan, snapshot, rekap bulanan dan Noto Wrapped tahunan. PDF dan Excel |
| Lanjutan | Pengingat privat, subscription dan transaksi berulang dengan konfirmasi atau otomatis. Rekap harian, mingguan, bulanan. Kategori dan subkategori, backup terenkripsi, impor CSV/Excel, OCR dengan ulasan, widget Android dan pintasan |

## Kontrak perhitungan

1. Satu kejadian memiliki ID stabil dan menulis seluruh efek secara atomik. Retry aman, koreksi membalik efek lama tepat sekali. Hindari operasi floating point untuk uang. Tentukan skala, pembulatan, mata uang asal, kurs, waktu kejadian dan zona pembukuan. Layar menggunakan fungsi bersama.
2. Simple Budgeting per kategori, tanggal 1 sampai akhir bulan kalender, tanpa rollover atau pembagian gaji otomatis. Gunakan Monthly Expense sebagai basis kerja sementara. Anggaran dan saldo yang bisa dipakai adalah dua nilai berbeda.
3. Belanja kartu Rp12 juta, 12 kali tanpa bunga, cicilan pertama bulan depan. Bulan pembelian mencatat Actual Spending Rp12 juta, utang bertambah Rp12 juta, kas tetap. Bulan cicilan pertama membebankan Rp1 juta pada Monthly Expense. Saat benar-benar dibayar, cash outflow Rp1 juta dan sisa utang Rp11 juta. Pembayaran tidak menambah belanja. Pisahkan biaya dan bunga. Jika bulan cicilan dan pembayaran berbeda, laporkan pada tanggal masing-masing.
4. Alokasi hybrid. Satu tujuan bisa didanai beberapa rekening, satu rekening punya banyak tujuan, dan alokasi global diperbolehkan. Alokasi tidak menambah aset. Pemindahan alokasi tidak memindah kas. Transfer rekening sendiri tidak menciptakan pengeluaran. Cadangan kartu penuh untuk transaksi reguler, per periode untuk cicilan, atau manual. Kewajiban dan cadangannya tidak mengurangi kas dua kali.
5. Net Worth = aset unik yang dapat dinilai dikurangi kewajiban tersisa. Jangan hitung limit kartu sebagai aset, atau RDN dua kali. Pembelian investasi mengubah komposisi aset. Laporkan laba terpisah dari hasil penjualan. Rekonsiliasi saldo lama memakai koreksi bertanggal dengan alasan dan pratinjau dampak.
6. **Masih usulan** untuk Available to Spend. Sediakan perhitungan yang mudah diganti di demo. Usulan C menghitung kas dikurangi dana terlindungi dan dana terikat yang tidak tumpang tindih. Free Balance hanya dana tanpa alokasi. Pada kas Rp28 juta, terlindungi Rp18 juta, terikat Rp2 juta, kebutuhan harian Rp5 juta dan bebas Rp3 juta, hasilnya Rp8 juta tersedia dan Rp3 juta bebas. Jangan menganggap opsi D disetujui. Panduan harian, peringatan overspending dan rancangan tampilan defisit khusus tetap backlog. Jangan memotong hasil hitung negatif menjadi nol. Konfirmasikan kebijakan sebelum penggunaan riil.

## Login dan privasi

Demo development memakai profil lokal fiktif lewat Explore Demo tanpa password default. Pisahkan data dan reset demo. Sediakan Start Fresh, Guided Setup dan Import Existing sesuai kesiapan. Saldo awal tidak masuk income. Google Sign-In dengan akun Supabase web yang benar masuk tahap integrasi. Jangan membuka akses demo pada build produksi.

PIN 6 digit wajib sebelum nominal tersimpan, grafik, riwayat, investasi, kartu, lampiran, ekspor dan detail terlihat. Kunci dari frame pertama, saat background dan logout. Saat terkunci, pengguna masih dapat menambah income atau expense dan melihat nama rekening tanpa saldo. Hanya input baru pengguna yang terlihat. Setelah simpan, sembunyikan input dan hasil sensitif. Hindari kebocoran melalui pesan validasi, tombol kembali, saran, pratinjau sistem, widget, notifikasi, deep link, TalkBack dan log. Gunakan penyimpanan aman OS, batasi percobaan dan rancang pemulihan tanpa bypass. Verifikasi enkripsi database, lampiran serta backup dan pemulihan sebelum data asli.

## Urutan pelaksanaan

| Fase | Hasil |
|---|---|
| 00 → 01 → 02 | Audit lokal, proyek Android dapat dibuka, fondasi desain |
| 03 → 04 → 05 → 06 → 07 | Mesin perhitungan dan SQLite, PIN dan onboarding, Home, Activity, Wallet. Demo pertama untuk mencatat dan mengoreksi transaksi offline |
| 08 → 09 → 10 → 11 → 12 | Kartu, cicilan, saham, emas, harga, Insights terpadu. Uji satu pembelian dari awal sampai pelunasan |
| 13 → 14 → 15 → 16 | Notifikasi, pengaturan dan backup, OCR dan widget, pengujian serta APK internal Android |
| 17 | Mulai dengan analisis kesenjangan lokal. Audit Supabase baca saja hanya atas arahan eksplisit. Staging terpisah dengan data sintetis, Google Sign-In, uji dua pemilik dan sinkronisasi. Produksi di luar paket |

**Perintah pertama jika dijalankan tanpa paket** — Lakukan audit 00 di atas sekarang. Sampaikan tabel modul, path dan fungsi, cara baca/tulis, risiko serta rekomendasi. Berhenti sebelum perubahan pertama.
