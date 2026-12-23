# Phase 16.5 · Bukti pembayaran BCA Virtual Account

## Perubahan

- Pindai struk membaca teks hasil OCR lokal dari bukti BCA Virtual Account berstatus berhasil. Nama produk menjadi merchant. Nama nasabah, rekening, nomor VA dan referensi tidak diperlukan untuk pencatatan.
- Tanggal Indonesia atau Inggris dan jam hingga menit bisa dikoreksi. Nilai Total Payment dapat mencakup biaya admin. Total tagihan dan nominal utama tidak dijumlahkan. Jika nominal utama dan total pembayaran berbeda atau format nominal meragukan, isian nominal dikosongkan.
- Pengguna memilih rekening sumber dan mengonfirmasi pengeluaran. Pemeriksaan duplikasi tetap berlaku. Mesin OCR Android tidak berubah.

## Uji manual di HP

1. Buka **Tambah transaksi → Pindai struk → Coba contoh pembayaran BCA Virtual Account**. Contoh memakai tanggal profil, pukul 09:12 dan nominal Rp166.500.
2. Periksa BIZNET HOME dan pastikan konfirmasi belum bisa dilakukan sebelum memilih rekening. Tutup tanpa menyimpan dan cek saldo tetap.
3. Pilih gambar bukti dari galeri. Untuk contoh tanggal 22 Desember 2026, periksa tanggal, jam 09:12, merchant dan nominal seperti di atas. Gunakan profil uji dengan tanggal yang sesuai. Koreksi hasil OCR sebelum menyimpan.
4. Pilih rekening rupiah, konfirmasi sekali dan cek saldo berkurang Rp166.500. Pindai lagi untuk mengecek peringatan duplikat.

## Verifikasi

Typecheck, lint dan 163 tes mobile dalam 14 suite lulus. Tes menggunakan teks sintetis dan komponen React Native. Pengenalan piksel gambar asli dengan ML Kit dan tampilan di perangkat masih perlu diuji manual. Pemindaian tetap lokal meskipun varian APK mendukung pembaruan harga online opsional.
