# 17.6 · Konflik antarperangkat

## Uji manual setelah APK berikutnya

Gunakan akun Google uji yang sama di dua profil sintetis. APK 17.4 lama belum memuat tampilan baru. Gunakan data uji dan simpan cadangan terlebih dahulu.

1. Pada A, masukkan pemasukan Rp1.000 dan pengeluaran satu kategori Rp100. Sinkronkan A lalu B. Saldo keduanya harus Rp900.
2. Saat offline, ubah pengeluaran tadi menjadi Rp200 pada A dan Rp300 pada B. Jangan buat transaksi baru. Sambungkan dan sinkronkan A lebih dahulu, lalu B.
3. Buka Profil di B. Periksa tanggal, rekening, nominal sebelumnya, perangkat ini dan cloud. Batalkan konfirmasi pertama dan pastikan nominal B tetap Rp300.
4. Pilih nominal cloud dan konfirmasi. Setelah sinkronisasi B lalu A, keduanya harus memiliki saldo Rp800. Jika memilih perangkat B pada percobaan terpisah, saldo keduanya harus Rp700.
5. Coba edit dua transaksi dengan ID berbeda. Periksa jumlah perubahan di kedua sisi, kemudian gabungkan. Pastikan pembatalan tidak menghidupkan kembali transaksi dan pengiriman ulang tidak menggandakan saldo.
6. Coba batalkan transaksi pada A dan ubah nominalnya pada B. Kedua sisi harus tetap terpisah. Jangan hapus data aplikasi. Simpan cadangan lokal dari kedua perangkat untuk pemeriksaan.

## Cakupan

- Perangkat memakai riwayat bersama dan protokol v1 yang sama. Tidak perlu migrasi server. Saat server menolak pengiriman karena revisi berubah, aplikasi langsung membaca ulang satu kali.
- Penggabungan memerlukan persetujuan. Revisi transaksi berbeda dapat digabung bila rekening dan anggaran sama serta hasil gabungan valid. Dua transaksi ekonomi yang sama dengan ID berbeda tetap bisa duplikat. Periksa catatan terlebih dahulu.
- Pemilihan nominal hanya tersedia untuk satu transaksi bersama yang dikoreksi sekali per sisi, berupa pemasukan atau pengeluaran satu kategori. Selain nominal, detail harus sama. Jika nominal sama, cukup konfirmasi penggabungan. Jumlah perubahan mencakup setiap revisi sejak sinkronisasi bersama.
- Riwayat cloud menjadi awalan. Koreksi lokal disimpan sebagai versi berikutnya. Jika memilih cloud, nominal cloud ditegaskan kembali sebagai koreksi terbaru. Hanya versi aktif terakhir yang dihitung. Perubahan lokal setelah pratinjau membatalkan pilihan lama. Jika server berubah saat mengirim, pemeriksaan revisi server tetap berlaku.
- Konflik rekening, anggaran, koreksi berulang pada ID yang sama, pembatalan lawan koreksi, dan profil tanpa riwayat bersama tetap ditahan. Tidak ada pemulihan historis atau pemilihan seluruh profil.

## Bukti dengan data sintetis

Dalam uji pengeluaran di atas, kas, kekayaan bersih dan arus kas bersih berubah dari Rp900 menjadi Rp700 atau Rp800 sesuai pilihan. Belanja aktual dan beban periode berubah dari Rp100 menjadi Rp300 atau Rp200. Utang dan cadangan wajib tetap nol. Hasil kedua perangkat sama setelah sinkronisasi. Uji otomatis memakai dua basis data SQLite lokal dan transport simulasi. Uji layar memakai konfirmasi simulasi.
