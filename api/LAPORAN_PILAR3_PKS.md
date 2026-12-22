# Laporan Pilar 3: Perjanjian Kerja Sama (PKS) Developer

Tanggal: 22 Desember 2026. Dasar: butir B5 daftar Pilar 6 (Permendag 33/2025), disetujui pengguna ("Ya, kerjakan").
Status: **kode selesai dan lulus uji lokal. Belum di-merge, belum di-deploy.**

## Yang dibuat

| Bagian | Isi |
|---|---|
| Template PKS | Admin membuat draf, mengubah, lalu menerbitkan. Ada versi; hanya satu yang berlaku; versi yang sudah terbit dikunci (diarsipkan, tidak dihapus). Penerbitan ditolak kalau teks tidak memuat 9 isian wajib (para pihak, ruang lingkup, objek, komisi, tempo bayar, pajak, jangka waktu, sengketa) atau identitas Huniaja belum lengkap |
| Teks bawaan | Draf 9 pasal berbahasa Indonesia. Menyebut Huniaja sebagai pengelola platform huniaja.com, **bukan** perantara properti berizin (KBLI 68200 belum ada). Developer menangani negosiasi dan pembayaran konsumen; Huniaja tidak menerima uang konsumen |
| PKS per developer | Admin mengisi syarat, lalu mengirim. Teks dikunci dengan sidik SHA-256. Developer membaca, lalu **menyetujui** (nama + jabatan penanda tangan, 2 centang pernyataan) atau **minta perubahan**. Persetujuan mencatat akun, waktu, IP, dan sidik teks |
| Batas komisi | Jual beli 2–5%, sewa 5–8% (0 = tidak mencakup sewa). Di luar batas ditolak |
| Pajak/potongan | PPN 0/11/12% (bawaan 0 = bukan PKP), PPh 23 yang dipotong developer (bawaan 2%), potongan lain. Contoh perhitungan otomatis untuk transaksi Rp1 miliar masuk ke teks |
| Objek | Semua proyek developer, atau proyek tertentu milik developer itu saja |
| Masa berlaku | 1–60 bulan sejak disetujui; lewat tanggal otomatis terbaca "Masa berlaku habis". Admin bisa mengakhiri (wajib alasan). PKS baru yang disetujui menggantikan yang lama |
| Cetak & tanda tangan basah | Versi cetak (HTML aman, ada blok persetujuan elektronik + sidik). Pindaian bertanda tangan bisa diunggah (PDF/JPG/PNG asli, disimpan terenkripsi bila kunci enkripsi aktif) |
| Syarat tayang | **Setelah template PKS terbit**, proyek hanya bisa disetujui tayang kalau developernya punya PKS aktif yang mencakup proyek itu. Sebelum template terbit, alur lama tidak berubah. Proyek yang sudah tayang tidak diturunkan otomatis |
| Layar | Developer: menu "Perjanjian kerja sama" (baca, setujui, minta perubahan, minta PKS, cetak, unggah pindaian). Admin: menu Marketplace → "PKS developer" (tab Perjanjian dan Template) |
| Jejak | Semua langkah tercatat di log audit; developer dan admin mendapat notifikasi |

## File
- Baru: `api/partners.js`, `api/test_partners.js`, `frontend/src/components/market/Partnership.jsx`
- Diubah sedikit: `api/marketplace.js` (2 tempat: daftar syarat tayang + pemasangan modul), `frontend/src/pages/market/DashboardPage.jsx` (menu developer), `frontend/src/pages/admin/AdminDashboardPage.jsx` (menu admin)
- **Zip deploy API sekarang juga harus berisi `partners.js`.**

## Alamat API
- Admin: `GET/POST /api/admin/partner-templates`, `PUT/DELETE /api/admin/partner-templates/:id`, `POST .../:id/publish`; `GET/POST /api/admin/partner-agreements`, `PUT /api/admin/partner-agreements/:id`, `POST .../:id/offer|cancel|terminate`
- Developer: `GET /api/dev/partner-agreements`, `POST /api/dev/partner-agreements/request`, `POST /api/dev/partner-agreements/:id/accept|request-changes`
- Keduanya: `GET /api/partner-agreements/:id/print`, `GET/POST /api/partner-agreements/:id/scan`
- Koleksi database baru: `partner_templates`, `partner_agreements` (tanpa migrasi; data lama tidak berubah)

## Uji
- `node test_partners.js`: **71 lulus** (batas komisi, izin akses, template wajib isi, alur kirim–minta perubahan–revisi–setujui, teks yang berbeda ditolak, gerbang tayang per proyek, penggantian, kedaluwarsa, pengakhiran, cetak, pindaian palsu ditolak, enkripsi, audit, hapus akun).
- Regresi: `node test.js` 663 lulus, `node test_academy.js` 299 lulus.
- **Belum diuji:** build frontend (jaringan npm diblokir di komputer ini; diuji lewat build pratinjau Vercel sebelum produksi), tampilan di browser, dan uji langsung di server.

## Perlu keputusan / tindakan pengguna
1. Teks bawaan adalah **draf**. Periksakan ke notaris/konsultan hukum sebelum dipakai dengan developer sungguhan.
2. Isi identitas Huniaja di template: alamat lengkap PT Woodoo Kreatif Digital dan nama penanda tangan (direktur). Penerbitan ditolak sampai ini diisi.
3. PPN: biarkan 0% kecuali Huniaja sudah PKP.
4. Begitu template diterbitkan, proyek baru dari developer yang belum punya PKS tidak bisa disetujui tayang. Siapkan PKS untuk developer aktif lebih dulu.

## Tambahan (permintaan Pilar 4, B6)
- Form proyek developer (`ProjectManager.jsx`): kolom komisi agen diberi label "(perjanjian lama)" dan keterangan bahwa komisi agen baru dibayarkan lewat Huniaja sesuai PKS. Kolom tetap tampil karena masih dipakai perjanjian agen lama.

## Di luar file Pilar 3 (catatan untuk pilar lain)
- Batas komisi developer di `academy.js` (Pilar 2: 0,01–20%) dan komisi proyek di `marketplace.js` (maks 10%, skema komisi agen Pilar 4) belum mengikuti 2–5% / 5–8%. Tidak diubah di sini.
- PKS ini belum tersambung ke perhitungan komisi Pilar 4 (tagihan komisi ke developer memakai skema lama). Usulan: Pilar 4 membaca `partner_agreements` aktif (persentase + pajak) saat menghitung komisi Huniaja.
