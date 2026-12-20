# Laporan Fase 2 lanjutan: Property Marketplace Core

Tanggal: 20 Desember 2026. Terpasang di produksi: api.huniaja.com (Hostinger) dan www.huniaja.com (Vercel, PR #39).

## 1. Hasil audit

Fase 2 sudah dipasang pada 18 Desember 2026 (PR #15): katalog proyek dan listing, pencarian dengan filter harga, luas tanah, luas bangunan, kamar tidur, kota, dan kategori, halaman detail, favorit, bandingkan, kategori, riwayat harga dan stok unit, dokumen legal listing, moderasi admin, referral agen, dan SEO.

Audit ulang terhadap prompt Fase 2 menemukan 6 kekurangan:

| # | Kekurangan | Status sekarang |
|---|---|---|
| 1 | Tidak ada jenis transaksi "Disewakan" | Selesai |
| 2 | Filter provinsi, kecamatan, kamar mandi; urutan "paling relevan" | Selesai |
| 3 | Riwayat pencarian dan riwayat dilihat pembeli | Selesai |
| 4 | Bandingkan hanya tersimpan di perangkat | Selesai: tersimpan di akun |
| 5 | Admin belum bisa menerima laporan listing dan mengecek listing ganda | Selesai |
| 6 | Tampilan HP fitur baru belum dicek | Selesai (lihat bagian 6) |

## 2. Modul yang dibuat

**Backend**
- `api/discovery.js` (baru): riwayat pencarian, terakhir dilihat, bandingkan di akun, laporan listing, cek listing ganda.
- `api/marketplace.js`:
  - field `offer_type`, `rent_period`, `province`, `district` pada proyek;
  - filter `offer`, `province`, `district`, `km_min`;
  - urutan `relevant`;
  - facet provinsi, kecamatan, dan jenis transaksi.
- `api/app.js`: field yang sama untuk listing Huniaja, dan indeks baru.

**Tampilan**
- **Pencarian:**
  - tombol Semua, Dijual, dan Disewakan;
  - filter provinsi, kota, kecamatan, dan kamar mandi;
  - harga sewa memakai rentang sendiri;
  - urutan "Paling relevan";
  - pencarian tersimpan otomatis untuk pengguna yang masuk.
- **Kartu listing:** label "Disewakan" dan harga "/bulan" atau "/tahun".
- **Detail proyek:**
  - label Dijual atau Disewakan, "Sewa mulai ... / tahun", kecamatan, kota, dan provinsi;
  - simulasi KPR disembunyikan untuk sewa;
  - tombol "Laporkan listing";
  - tercatat di "Terakhir dilihat".
- **Detail listing Huniaja:** tombol "Laporkan listing" dan catatan "Terakhir dilihat".
- **Form proyek developer:** jenis transaksi, harga sewa per bulan atau tahun, provinsi (38 provinsi), kecamatan.
- **Dasbor pembeli:** menu baru "Riwayat pencarian", berisi pencarian terakhir dan properti terakhir dilihat. Bisa dihapus per baris atau semuanya.
- **Bandingkan:**
  - daftar tersimpan di akun dan ikut ke perangkat lain;
  - pengunjung tanpa akun tetap bisa memakai daftar di perangkatnya;
  - tabel bandingkan menampilkan baris Jenis dan Kamar mandi.
- **Admin:**
  - menu "Laporan listing": status Baru, Diperiksa, Ditindaklanjuti, Ditolak;
  - menu "Listing ganda".

## 3. Struktur database / ERD

Detail lengkap ada di `DATABASE.md`, bagian "Fase 2 lanjutan".

| Koleksi | Isi |
|---|---|
| `search_history` | `user_id`, `params`, `label`, `count`, `at` (20 terakhir per akun) |
| `property_views` | `user_id`, `item_id`, `count`, `first_at`, `last_at` |
| `user_compare` | `user_id` (unik), `ids` (maksimal 3) |
| `listing_reports` | listing, alasan, keterangan, pelapor, status, tindak lanjut, admin |

```
users 1──* search_history
users 1──* property_views *──1 projects | properties
users 1──1 user_compare ──> projects | properties (maks. 3)
projects | properties 1──* listing_reports *──0..1 users
```

**Migrasi aman:**
- Tidak ada data lama yang ditulis ulang.
- Proyek dan listing lama tanpa `offer_type` dibaca sebagai "Dijual".
- Indeks baru dibuat otomatis saat server menyala.
- Listing ganda tidak disimpan; daftarnya dihitung saat admin membuka menu.

## 4. Daftar API baru

Detail lengkap ada di `API.md`, bagian "Fase 2 lanjutan".

| Metode | Alamat | Siapa |
|---|---|---|
| GET | `/api/search` dan `/api/search/projects` (+ `offer`, `province`, `district`, `km_min`, `sort=relevant`) | publik |
| GET, POST, DELETE | `/api/me/search-history`, `/api/me/search-history/:id` | pengguna |
| GET, POST, DELETE | `/api/me/viewed` | pengguna |
| GET, PUT | `/api/me/compare` | pengguna |
| POST | `/api/listing-reports` | publik (10 per jam per IP) |
| GET, PATCH | `/api/admin/listing-reports`, `/api/admin/listing-reports/:id` | admin |
| GET | `/api/admin/duplicates` | admin |

## 5. Hasil uji per peran

Ada dua jenis uji:
- **Uji otomatis:** `node test.js`, **633 cek lulus** (45 cek baru).
- **Uji langsung di produksi:** memakai akun tes "TES SISTEM - abaikan", **32 cek lulus**. Semua data tes sudah dihapus.

| Peran | Yang diuji | Hasil |
|---|---|---|
| Developer | Membuat proyek sewa per tahun dengan provinsi dan kecamatan, menambah unit dengan kamar mandi, lalu tayang | Lulus |
| Developer | Jenis transaksi tidak dikenal ditolak (400) | Lulus |
| Developer | Mengubah Dijual/Disewakan mengirim proyek ke peninjauan ulang | Lulus (uji otomatis) |
| Developer | Tidak bisa membuka laporan listing admin (401) | Lulus |
| Pembeli | Riwayat pencarian tersimpan bersih (kunci asing dibuang), digabung jika sama, dibatasi 20, bisa dihapus | Lulus |
| Pembeli | Terakhir dilihat tercatat dengan jumlah lihat; id yang tidak ada ditolak (404); data internal tidak ikut | Lulus |
| Pembeli | Bandingkan maksimal 3 (400), id yang tidak tayang dibuang, tersimpan di akun | Lulus |
| Pembeli | Melaporkan listing; laporan kedua untuk listing yang sama ditolak (409); mendapat notifikasi hasil | Lulus |
| Pembeli lain | Tidak melihat riwayat, terakhir dilihat, atau bandingkan milik pembeli pertama | Lulus |
| Pengunjung | Riwayat dan bandingkan akun perlu masuk (401); melapor tanpa akun bisa | Lulus |
| Admin | Melihat laporan tanpa kunci internal pelapor; menutup laporan wajib menulis tindak lanjut (400); laporan tertutup tidak bisa diubah (409) | Lulus |
| Admin | Listing ganda (nama dan kota sama) terdeteksi | Lulus |

## 6. Hasil uji pencarian, filter, dan tampilan

| Uji | Hasil |
|---|---|
| Filter Disewakan hanya menampilkan sewa; Dijual tidak menampilkan sewa | Lulus |
| Filter provinsi (slug), kecamatan, dan kamar mandi (unit yang cocok, harga termurah yang cocok) | Lulus |
| Gabungan filter: sewa + provinsi + kota + kecamatan + kamar mandi + harga maksimal + luas bangunan | Lulus |
| Pencarian kata kunci: semua kata harus cocok; hasil paling relevan di urutan pertama | Lulus |
| Facet provinsi, kecamatan (mengikuti wilayah terpilih), dan jenis transaksi | Lulus |
| Tampilan HP (lebar 390 px): pencarian, panel filter, kartu sewa, detail proyek, jendela laporan, dasbor riwayat, menu admin laporan dan listing ganda. Tidak ada yang melebar keluar layar | Lulus |

## 7. Hasil uji keamanan

- Semua data pribadi (`/api/me/*`) hanya bisa dibaca pemiliknya.
- Menu admin menolak developer dan pembeli.
- Laporan publik dibatasi 10 per jam per IP, dan satu laporan terbuka per orang per listing.
- Teks laporan disimpan sebagai teks biasa dan ditampilkan React tanpa HTML, jadi skrip tidak jalan.
- Kunci internal pelapor (IP) tidak dikirim ke admin.
- Riwayat pencarian hanya menyimpan kunci filter yang dikenal (maks. 120 huruf per nilai).
- Penghapusan akun dan pembersihan akun tes ikut menghapus riwayat, terakhir dilihat, dan bandingkan.

## 8. Bug dan catatan

- Ditemukan dan diperbaiki saat uji otomatis: penghapusan riwayat lama memakai perintah yang tidak tersedia di database uji, dan penyimpanan bandingkan diganti ke cara yang aman (`replaceOne` dengan upsert).
- **Catatan perangkat bersama:** saat seseorang masuk, daftar bandingkan di perangkat digabung ke akunnya. Jika satu perangkat dipakai bergantian oleh dua akun, pilihan bandingkan orang sebelumnya bisa ikut masuk (maksimal 3 proyek; bukan data pribadi).
- Listing Huniaja lama belum punya provinsi dan kecamatan. Admin perlu mengisinya supaya listing itu ikut muncul di filter provinsi dan kecamatan.
- Uji tampilan HP dilakukan dengan bingkai selebar 390 px di Chrome desktop, bukan di HP sungguhan.

## 9. Yang belum dikerjakan

- Form admin untuk listing Huniaja lama belum punya isian provinsi, kecamatan, dan Dijual/Disewakan. API-nya sudah menerima field ini.
- Alur booking unit sewa masih sama dengan unit jual (booking fee). Kontrak sewa khusus belum ada.
- Mengisi provinsi dan kecamatan proyek yang sudah ada dilakukan oleh developer atau admin; tidak diisi otomatis supaya tidak ada data karangan.
