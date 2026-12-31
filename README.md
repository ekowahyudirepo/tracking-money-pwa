# KeuanganKu (versi web / PWA)

Aplikasi pencatat keuangan pribadi berbahasa Indonesia. Bisa dipasang di layar utama iPhone dan Android,
tetap berjalan tanpa internet, dan (opsional) menyinkronkan data ke semua perangkat lewat akun.

**Demo:** https://ekowahyudirepo.github.io/tracking-money-pwa/ (aktif jika GitHub Pages sudah dinyalakan, lihat bagian [Deploy](#deploy-ke-github-pages))

## Tampilan

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/login.png" width="220" alt="Layar masuk"><br><sub>Masuk atau daftar</sub></td>
    <td align="center"><img src="docs/screenshots/beranda.png" width="220" alt="Beranda"><br><sub>Beranda: saldo, anggaran, sisa hari dan batas harian</sub></td>
    <td align="center"><img src="docs/screenshots/tambah-transaksi.png" width="220" alt="Tambah transaksi"><br><sub>Tambah transaksi dengan peringatan batas harian</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/statistik.png" width="220" alt="Statistik"><br><sub>Statistik dan grafik 6 bulan</sub></td>
    <td align="center"><img src="docs/screenshots/pengaturan.png" width="220" alt="Pengaturan"><br><sub>Pengaturan: akun, anggaran, batas harian</sub></td>
    <td align="center"><img src="docs/screenshots/mode-gelap.png" width="220" alt="Mode gelap"><br><sub>Mode gelap</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/harian.png" width="220" alt="Tampilan harian"><br><sub>Tampilan harian: saldo awal/akhir dan progress anggaran harian</sub></td>
    <td align="center"><img src="docs/screenshots/statistik-harian.png" width="220" alt="Statistik harian"><br><sub>Statistik harian</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/kategori-kustom.png" width="220" alt="Kelola kategori"><br><sub>Kelola kategori</sub></td>
    <td align="center"><img src="docs/screenshots/anggaran.png" width="220" alt="Anggaran per kategori"><br><sub>Pembagian pemasukan ke anggaran</sub></td>
    <td align="center"><img src="docs/screenshots/statistik-pie.png" width="220" alt="Pie pengeluaran"><br><sub>Pie pengeluaran per kategori</sub></td>
  </tr>
</table>

Tangkapan layar memakai data contoh.

## Fitur

- **Transaksi:** tambah, ubah, hapus. Nominal dengan pemisah ribuan, kategori, tanggal, dan catatan.
- **Beranda:** pilih tampilan **Bulanan** atau **Harian**, pindah antar bulan atau antar hari, pencarian, filter pemasukan/pengeluaran, riwayat dikelompokkan per hari. Tampilan harian menampilkan progress anggaran harian (dari batas harian, atau otomatis dari anggaran bulanan bila batas harian belum diisi). Pilihan tampilan diingat.
- **Saldo berlanjut (tidak reset tiap bulan):** saldo akhir sebuah bulan (atau hari) otomatis menjadi saldo awal periode berikutnya. Isi **Saldo awal** di Pengaturan untuk uang yang sudah Anda punya sebelum mulai mencatat. Transaksi lama tidak diubah, hanya cara menghitung saldonya.
- **Batas harian untuk sisa bulan** (tampilan Bulanan, bulan berjalan): menampilkan sisa hari di bulan itu (termasuk hari ini), **rekomendasi anggaran harian** (saldo saat ini dibagi sisa hari), dan saldo cukup untuk berapa hari bila memakai batas harian dari Pengaturan (lengkap dengan tanggal saldo habis).
- **Anggaran per kategori (tab Anggaran):** bagi pemasukan bulan itu ke kategori pilihan, dengan nominal atau persen. Setiap pengeluaran langsung mengurangi anggaran kategorinya. Ada pie pembagian dana, progress per kategori, salin anggaran bulan lalu, dan opsi menyertakan saldo awal bulan.
- **Tabungan dari sisa anggaran:** mulai hari terakhir bulan, sisa anggaran bisa dijadikan tabungan atau dibiarkan di saldo. Tabungan dipisahkan dari saldo, tidak dihitung sebagai pengeluaran, dan bisa diambil lagi. Anggaran dan tabungan ikut tersinkron (di kolom `custom_categories`), tetapi tidak termasuk dalam ekspor CSV.
- **Target tabungan:** buat target (misalnya dana darurat) dengan nominal dan tenggat opsional, lalu isi dari sisa anggaran atau langsung dari saldo. Progres, kekurangan, dan jumlah yang perlu ditabung per bulan dihitung otomatis. Catatan tabungan lama bisa dipindahkan ke target.
- **Anggaran bulanan** (untuk bulan yang belum dibagi per kategori) dengan progress bar yang berubah warna saat mendekati batas.
- **Batas pengeluaran harian:** kartu "hari ini", petunjuk sisa batas saat mengisi transaksi, peringatan saat melewati batas, dan penanda hari yang melewati batas. Ada saran batas dari anggaran bulanan.
- **Kelola kategori (milik akun):** semua kategori, termasuk yang bawaan, bisa ditambah, diubah namanya, diurutkan, atau dihapus (pengeluaran dan pemasukan, minimal satu per jenis, maksimal 30 per jenis dan 20 karakter per nama). Mengubah nama ikut memperbarui transaksi lama; menghapus kategori tidak menghapus transaksi. Ada tombol untuk mengembalikan ke kategori bawaan. Daftar kategori disimpan per akun dan tersinkron antar perangkat; akun lain di perangkat yang sama tidak melihatnya.
- **Statistik bulanan dan harian:** pilih Bulanan atau Harian. Tampilan harian berisi ringkasan hari (saldo awal/akhir, jumlah transaksi, pengeluaran terbesar, perbandingan dengan rata-rata harian bulan itu, sisa batas harian), grafik 7 hari terakhir, dan pengeluaran per kategori hari itu. Tampilan bulanan: ringkasan bulan, rasio tabungan, jumlah hari melewati batas, grafik 6 bulan, dan pengeluaran per kategori. Keduanya memakai grafik pie yang bisa diketuk.
- **Data:** ekspor dan impor CSV (format sama dengan versi Android), bagikan ringkasan bulanan.
- **Tema:** terang, gelap, atau ikut sistem.
- **Offline:** semua fitur tetap jalan tanpa internet.
- **Akun dan sinkronisasi (opsional):** login email dan kata sandi, data tersinkron di semua perangkat.

## Cara memakai

1. Buka alamat aplikasi.
2. Pilih **Daftar** untuk membuat akun, atau **Lanjut tanpa akun** untuk memakai data lokal saja.
3. Pasang di layar utama:
   - **iPhone:** buka di Safari, ketuk Bagikan, pilih "Tambah ke Layar Utama".
   - **Android:** buka di Chrome, menu titik tiga, pilih "Instal aplikasi".

Tanpa akun, data hanya ada di browser perangkat itu. Menghapus data situs akan menghapus transaksi,
jadi lakukan **Ekspor CSV** secara berkala sebagai cadangan.

## Mengaktifkan sinkronisasi (Supabase, gratis)

Aplikasi berjalan dalam mode lokal selama `config.js` kosong. Untuk mengaktifkan akun:

1. Buat proyek di [supabase.com](https://supabase.com), lalu jalankan `supabase/schema.sql` di **SQL Editor**.
2. **Authentication > Sign In / Providers > Email:** matikan "Confirm email" (opsional, untuk pemakaian pribadi).
3. Isi `config.js` dengan **Project URL** dan kunci **anon/publishable**.
4. Commit dan push. Aplikasi akan menampilkan layar login.

**Database sudah dibuat sebelumnya?** Daftar kategori per akun dan saldo awal butuh dua kolom tambahan (kolom `custom_categories` menyimpan seluruh daftar kategori akun). Jalankan di SQL Editor:

```sql
alter table public.user_settings add column if not exists custom_categories jsonb not null default '{}'::jsonb;
alter table public.user_settings add column if not exists opening_balance bigint not null default 0;
```

Tanpa kolom ini aplikasi tetap jalan, hanya daftar kategori dan saldo awal tidak tersinkron antar perangkat. Data kategori versi lama (kategori tambahan saja) otomatis dimigrasi.

**Cara kerja:** offline-first. Aplikasi selalu membaca dari data di perangkat. Setiap perubahan masuk ke antrean
dan dikirim saat online, lalu data terbaru ditarik dari server. Perubahan yang belum terkirim tidak tertimpa.

**Keamanan:**
- Tiap akun hanya bisa membaca dan menulis datanya sendiri (Row Level Security di database).
- Kunci anon/publishable memang publik dan aman ada di aplikasi web. **Jangan pernah** memasukkan kunci
  `service_role` atau `secret` ke repo ini.
- Keluar dari akun menghapus data di perangkat itu. Data tetap aman di akun.

**Proyek gratis di-pause setelah sekitar 7 hari tanpa aktivitas.** Workflow `.github/workflows/keepalive.yml`
memanggil fungsi `ping()` tiap 3 hari supaya proyek tetap aktif. GitHub menonaktifkan workflow terjadwal di repo
publik yang tidak ada aktivitasnya selama 60 hari. Jika itu terjadi, aktifkan lagi dari tab Actions.

## Struktur proyek

```
index.html              halaman utama
app.js                  logika aplikasi, antrean sinkronisasi, login
budget.js               anggaran per kategori, tabungan, grafik pie
styles.css              tampilan (terang dan gelap)
config.js               konfigurasi Supabase (URL dan kunci publik)
sw.js                   service worker (offline)
manifest.webmanifest    pengaturan PWA
vendor/supabase.js      klien supabase-js (disimpan lokal agar bisa offline)
icons/                  ikon aplikasi
supabase/schema.sql     skema database dan aturan keamanan
docs/screenshots/       tangkapan layar untuk README
.github/workflows/      keepalive Supabase
```

Tanpa langkah build: hanya HTML, CSS, dan JavaScript statis.

## Pengembangan lokal

```
python3 -m http.server 8000
```

Lalu buka http://localhost:8000. Service worker aktif di localhost maupun HTTPS.

## Deploy ke GitHub Pages

1. Buka repo di GitHub: **Settings > Pages**.
2. Pada **Build and deployment**, pilih **Source: Deploy from a branch**.
3. Pilih branch `main` dan folder `/ (root)`, lalu **Save**.
4. Tunggu 1-2 menit. Alamatnya: `https://<username>.github.io/<nama-repo>/`.

Alternatif: import repo ini di Vercel atau Netlify (tanpa build command, output directory `.`).

## Versi Android

Aplikasi Android (Kotlin dan Jetpack Compose) ada di repo
[tracking-money](https://github.com/ekowahyudirepo/tracking-money). Data bisa dipindah antara Android dan web
lewat ekspor/impor CSV. Login dan sinkronisasi serta batas pengeluaran harian baru ada di versi web.
