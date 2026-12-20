# Panduan penggunaan skill di Codex

Paket menyertakan template proyek Noto. Empat panduan anti-slop dan sumber engineering eksternal dicantumkan sebagai rujukan untuk dipasang atau dibaca sesuai kebutuhan. Paket ini tidak menjalankan installer. Gunakan sumber asli, cek nama, lisensi, dependensi dan kompatibilitas terlebih dahulu. Jangan menginstal semua paket secara global.

## Penyiapan proyek pada fase 01

1. Setelah audit, salin template `templates/noto-financial-engine/SKILL.md` ke `.agents/skills/noto-financial-engine/SKILL.md` di root Git jika belum ada. Bila ada versi lain, bandingkan dan pertahankan aturan pengguna. Salin DESIGN.md, ARCHITECTURE.md dan FINANCE.md ke `mobile/docs/` bila aman. Setelah itu gunakan versi proyek sebagai rujukan terbaru untuk aturan tersebut.
2. Terapkan isi `templates/AGENTS.mobile.md` secara terbatas di `mobile/AGENTS.md`. Gabungkan dengan instruksi lama yang relevan. Hindari mengubah aturan web. Saat sesi dimulai dari root, minta Codex membaca berkas mobile itu secara eksplisit karena direktori kerja memengaruhi penemuan aturan.
3. Buka sesi baru dari root jika diperlukan. Minta Codex menyebut sumber aturan yang terbaca dan mencontohkan uji cicilan. Jika skill belum dikenali, minta baca file secara eksplisit. Tidak perlu mengulang instalasi.
4. Catat sumber, commit yang ditinjau dan nama skill eksternal yang benar-benar tersedia. Jangan menyebut sudah terpasang jika hanya membaca dokumentasinya.

## Kapan menggunakannya

| Sumber | Penggunaan |
|---|---|
| [Anti-slop](https://github.com/miqdadbadjuber/anti-slop) | Baca aturan inti terkait. Gunakan antislop-copywriting untuk teks EN/ID, antislop-ui untuk hierarki visual, antislop-human untuk interaksi dan aksesibilitas, antislop-layoutmobile untuk ruang, keyboard dan adaptasi layar. Terjemahkan aturan web ke perilaku React Native |
| [Expo](https://github.com/expo/skills) | Struktur, Router, native UI, development build, fetching dan upgrade sesuai fase |
| [Callstack](https://github.com/callstackincubator/agent-skills) | react-native-best-practices untuk rendering, list, animasi dan pengukuran performa |
| [Expo SQLite](https://github.com/expo/expo/tree/main/packages/expo-sqlite/skills/expo-sqlite) | Database lokal, transaksi dan migrasi. Cocokkan dengan versi SDK proyek |
| noto-financial-engine | Setiap perubahan nilai, posting, budget, investasi, kartu, ekspor, migrasi dan rekonsiliasi |
| [Superpowers](https://github.com/obra/superpowers) | Gunakan test-driven-development, systematic-debugging dan verification-before-completion bila tersedia dan relevan |
| [OWASP MASVS](https://mas.owasp.org/MASVS/) | Checklist review penyimpanan, autentikasi, platform, jaringan dan privasi. Verifikasi native Android dan JS secara terpisah |
| [Supabase](https://github.com/supabase/agent-skills) | supabase-postgres-best-practices saat menyiapkan integrasi. Uji isolasi pemilik dan RLS di staging |
| Arsitektur, Git dan QA | Gunakan panduan proyek. Jaga diff kecil, tes regresi, periksa staged files. Tidak perlu memasang tool tambahan untuk setiap kebiasaan engineering |

## Prompt opsional untuk empat skill desain, setelah audit

> Siapkan hanya empat skill desain dari https://github.com/miqdadbadjuber/anti-slop di lingkup repo Noto. Periksa struktur terkini dan kebutuhan aturan inti untuk antislop-copywriting, antislop-ui, antislop-human dan antislop-layoutmobile. Baca manifest, dependensi, lisensi dan isi yang akan dipakai. Jika diizinkan dan kompatibel, salin file panduan beserta referensi wajib ke .agents/skills/ sesuai struktur Codex. Jangan menimpa skill lama, menjalankan skrip pihak ketiga, mengubah konfigurasi global, menambahkan hook atau memasang integrasi lain. Jika akses jaringan atau izin distribusi tidak tersedia, catat kendala dan gunakan DESIGN.md. Laporkan commit sumber, lokasi, dan mana yang benar-benar dikenali. Jangan mengubah kode aplikasi.

Dokumentasi [skill Codex](https://developers.openai.com/codex/skills/) dan [instruksi AGENTS.md](https://developers.openai.com/codex/guides/agents-md/).
