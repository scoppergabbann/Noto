# Noto Android

Panduan lokal checkout ini berada di root Git. Mulai dari `NOTO_MASTER_PROMPT.md`, lalu `phases/NN.md`, `mobile/PROGRESS.md` dan dokumen terkait di `mobile/docs/`. Bila brief menyebut `noto-kit/`, gunakan lokasi kit yang tersedia. Referensi gambar ada di `visuals/` pada root Git.

Jalankan npm dari `mobile/` untuk Android. Jaga dependensi, lockfile dan pengujian web terpisah. Minta persetujuan pemilik sebelum memulai fase berikutnya.

- Baca brief dan fase yang diminta. Kerjakan hanya fase itu, gunakan bahasa Indonesia untuk laporan. Ikuti instruksi repo yang berlaku dan jaga perubahan pengguna.
- Android dahulu. React Native, Expo Router, TypeScript strict. Pertahankan web. Gunakan panduan arsitektur, desain dan keuangan di mobile/docs/ saat tersedia, atau noto-kit/.
- Untuk saldo, transaksi, laporan, import dan sync, terapkan noto-financial-engine. Untuk UI gunakan empat panduan anti-slop yang tersedia dan acuan Dark Espresso. Catat jika panduan eksternal tidak tersedia.
- Demo lokal hanya dengan data sintetis. Tanpa akses Supabase asli, rahasia, akun default, unggahan atau publikasi. Semua nominal dan jalur detail dilindungi PIN. Jangan menampilkan nominal dari log, grafik atau notifikasi saat terkunci.
- Uji perilaku yang berubah, amankan integritas dan bandingkan dengan baseline web. Perbarui mobile/PROGRESS.md dengan bukti, risiko dan cara mencoba. Untuk audit baca saja, cukup laporkan di chat.
