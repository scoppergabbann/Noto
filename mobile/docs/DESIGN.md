# Noto · Panduan visual Android

**Noto urip, noto finansial.** Tampilkan nominal utama dengan jelas, aksi yang sering dipakai dekat ibu jari dan detail saat diminta. Satu layar menjawab satu pertanyaan utama. Sediakan cukup ruang untuk angka rupiah panjang. Hindari kartu bersarang, hiasan berulang dan grafik dekoratif.

## Acuan terpilih

Buka hanya gambar yang sesuai fase. Semua PNG asli dipertahankan sebagai referensi. Bangun ulang dengan komponen native, aset vektor dan teks hidup. Jangan salin data gambar ke kode, memakai PNG sebagai layar, atau menyertakan folder referensi di APK.

| Gambar | Bagian yang digunakan |
|---|---|
| [Home](../../visuals/home.png) | **Kiri, D2**. Kartu espresso bermotif garis bukit dan matahari. Ganti navigasi lama dengan Home, Activity, +, Wallet, Insights |
| [Brand](../../visuals/brand.png) | **Kanan, C Wallet**. Ikon dompet karamel, splash gading. Sunrise dipakai untuk login |
| [Privacy](../../visuals/privacy.png) | Login, PIN dan avatar profil. Demo development tanpa login Google aktif |
| [Quick Add](../../visuals/quick-add.png) | **18A.2**. Ketuk +, tekan lama dan TalkBack membuka pemilih jenis. Form terbuka setelah pengguna memilih pintasan. |
| [Activity](../../visuals/activity.png) | List dan Calendar. Tampilan tanggal, pencarian dan filter |
| [Detail](../../visuals/detail.png) | Struk digital dan formulir edit. Konfirmasi simpan hanya setelah berhasil |
| [Wallet](../../visuals/wallet.png) | Overview, Assets, Liabilities. Buka detail dari baris |
| [Kartu](../../visuals/cards.png) | Kartu bertumpuk, detail dan dana cadangan. Jangan tampilkan nomor penuh atau CVV |
| [Cicilan](../../visuals/installments.png) | Aktif, selesai, perkiraan dan jadwal per kewajiban |
| [Saham](../../visuals/stocks.png) | Portofolio, kepemilikan, detail instrumen |
| [Emas](../../visuals/gold.png) | Keping, ringkasan gram dan detail perolehan |
| [Insights](../../visuals/insights.png) | Cash Flow, Spending, Health. Tambahkan ringkasan tiga metrik wajib di atas tab agar tetap terlihat bersama |

## Token dan perilaku

| Peran | Nilai |
|---|---|
| Latar, permukaan, teks | #FAF9F7 · #FFFFFF · #30231D |
| Kartu utama, aksen, beige | #493628 · #AD6338 · #F1E5D8 |
| Positif, negatif, progres | #52866B · #C66B54 · #91A477 |
| Kandidat teks positif dan negatif pada putih | #397052 · #A9442F |
| Tipografi usulan | Plus Jakarta Sans untuk UI, Manrope untuk angka jika terbaca dan lisensinya sesuai. Utamakan angka sejajar dan fallback font sistem |

Light mode saja untuk tahap sekarang. Pertahankan gradasi espresso halus, ikon garis konsisten, tombol + karamel, sudut membulat, bayangan ringan dan haptics seperlunya. Tanpa ungu atau lavender. Gunakan grid 4 dp dan margin 16–20 dp sebagai titik awal. Target sentuh minimal 48 dp, kontras teks normal 4,5 banding 1 atau lebih. Uji tombol dalam keadaan fokus, disabled dan loading. Tanda, ikon dan label menyertai perubahan warna.

**Uji visual.** Bandingkan tangkapan layar demo pada lebar 360 dan 412 dp, bahasa EN/ID, font besar, keyboard aktif, angka panjang, state terkunci, kosong, offline, stale dan error. Pastikan tombol + tidak menimpa baris terakhir. Grafik punya ringkasan teks saat terbuka. Saat dikunci, jangan sisakan nilai pada grafik, label aksesibilitas, animasi, notifikasi atau layar aplikasi terbaru.

## Contoh copy

| Situasi | English | Indonesia |
|---|---|---|
| Belum ada transaksi | Add your first transaction | Catat transaksi pertama |
| Nominal terkunci | Enter PIN to view amounts | Masukkan PIN untuk melihat nominal |
| Harga belum tersedia | Price unavailable | Harga belum tersedia |
| Belum direkonsiliasi | Balance not yet verified | Saldo belum dicocokkan |
| Penyimpanan gagal | Couldn’t save. Try again. | Gagal menyimpan. Coba lagi. |
| Tombol transaksi | Save expense | Simpan pengeluaran |

Gunakan istilah yang sama untuk satu konsep. Tampilkan waktu dan sumber jika ada harga. Jangan mengklaim data terkini, tersinkron atau terenkripsi tanpa bukti.
