# Laporan Fase 6: Analitik, transparansi, otomasi, keamanan

Tanggal: 20 Desember 2026. PR #37 (merge `f4ea9a1`) ke `redesign-agen`. Server: Hostinger, paket `api-fase6.zip`.

## 1. Fitur

| Fitur | Di mana | Status |
|---|---|---|
| Log aktivitas berantai (nomor urut + hash SHA-256 ke catatan sebelumnya), tombol "Cek keutuhan" | Admin > Log aktivitas, Kesehatan sistem | Selesai, diuji lokal dan langsung |
| Filter tanggal log aktivitas | Admin > Log aktivitas | Selesai |
| Header keamanan di semua jawaban API (nosniff, DENY frame, no-referrer, HSTS, no-store) | Server | Selesai (diuji lokal; browser tidak bisa membaca header lintas domain) |
| Statistik kecepatan per alamat API (rata-rata, p95, galat) + 50 galat server terakhir tanpa data pribadi | Admin > Kesehatan sistem | Selesai |
| Pengaturan notifikasi per kategori; lonceng selalu aktif; email (Resend) per kategori; WhatsApp tampil "belum tersedia" | Dasbor pengguna > Notifikasi | Selesai; email aktif sejak 20 Des 2026 |
| Log pengiriman email (terkirim/gagal/dilewati) | Admin > Otomasi pengingat | Selesai |
| Pemantau kesehatan transaksi (13 jenis tanda bahaya, 3 tingkat), hanya membaca | Admin > Kesehatan transaksi; kotak "Perlu perhatian" di ringkasan transaksi | Selesai |
| Otomasi pengingat: 7 aturan, tiap 15 menit, idempoten, bisa dimatikan per aturan, jalankan manual | Admin > Otomasi pengingat | Selesai |
| Kesehatan sistem: database, server, jumlah data, layanan luar (hanya terpasang/belum), catatan cadangan | Admin > Kesehatan sistem (super admin) | Selesai |
| Pusat komunikasi: sengketa, pengaduan, chat transaksi menunggu admin | Admin > Pusat komunikasi | Selesai |
| Analitik: tertunda, bermasalah, corong 5 tahap, tren 12 bulan | Admin > Analitik | Selesai |

Tidak ada fitur lama yang dihapus. Tidak ada data contoh; semua angka dari database.

## 2. Migrasi database

Tidak perlu migrasi manual. Koleksi baru (`notification_preferences`, `notification_deliveries`, `automation_runs`, `automation_logs`) dan indeks dibuat otomatis saat server menyala. `audit_logs` lama (196 catatan) tetap ada tanpa rantai dan dihitung "legacy"; catatan baru mulai dari nomor 1. Rincian: `DATABASE.md` bagian Fase 6.

## 3. Uji API (otomatis)

`node test.js`: **584 uji lulus** (533 lama + 51 baru). Yang baru:
- rantai audit utuh; catatan yang diubah terdeteksi ("modified"), catatan yang dihapus terdeteksi ("missing"), utuh lagi setelah dipulihkan; tidak ada API untuk mengubah/menghapus log; filter tanggal;
- pengaturan notifikasi: bawaan hanya lonceng, nilai tidak sah diabaikan, admin ditolak;
- email: terkirim lewat penyedia dengan isi aman (HTML di-escape), gagal kirim tercatat tanpa membatalkan aksi, dimatikan = tidak terkirim, akun tes dilewati;
- kesehatan transaksi: tagihan telat dan transaksi diam terdeteksi; data transaksi tidak berubah;
- otomasi: pengingat terkirim sekali, jalan kedua tidak mengirim lagi; aturan mati dilewati; hanya super admin yang menjalankan/mengubah;
- kesehatan sistem tidak memuat nilai kunci (Midtrans, email);
- pusat komunikasi dan analitik (corong, tren, filter developer);
- pembersihan akun tes menghapus data Fase 6.

## 4. Uji keamanan dan izin

- Matriks izin (lokal): 10 alamat admin × 4 peran (pembeli, developer, agen, tanpa login) = 40/40 ditolak; 5 alamat super admin ditolak untuk admin biasa; 8 bagian transaksi × 2 orang luar (pembeli lain, agen lain) = 16/16 ditolak.
- Langsung di produksi: 8 alamat admin × (akun tes pembeli, tanpa login) = **16/16 ditolak**; orang luar dan agen tak terkait membuka kesehatan transaksi = 403; admin membuka pengaturan notifikasi pengguna = 403; pembeli menjalankan otomasi = 401.
- Agen tidak melihat peringatan dokumen pribadi pembeli.
- Kesehatan sistem hanya menampilkan "terpasang/belum", tidak pernah isi kunci.
- Log aktivitas tetap tidak punya API ubah/hapus; kini perubahan langsung di database pun ketahuan.

## 5. Uji performa

Lokal (database di memori, 3.000 transaksi tambahan): analitik ~80-100 ms, kesehatan transaksi ~40 ms. Produksi (data sangat sedikit): p95 terlambat `POST /api/tx` 599 ms, `POST /api/admin/automation/run` 505 ms, `GET /api/search` 471 ms; cek keutuhan 15 catatan 77 ms. **Belum diuji dengan data besar di MongoDB Atlas sungguhan.**

## 6. Uji tampilan

Vercel membangun PR #37 dan produksi (`f4ea9a1`) dengan sukses. Lint bersih. Di www.huniaja.com (admin): menu Kesehatan transaksi, Pusat komunikasi, Analitik (corong penjualan), Otomasi pengingat (riwayat jalan), Kesehatan sistem (database tersambung, log "Utuh"), dan Log aktivitas (tombol Cek keutuhan → "Utuh") terbuka tanpa galat. Di dasbor pembeli (akun tes): tabel Pengaturan notifikasi tampil, kolom Email nonaktif karena email belum diaktifkan, WhatsApp nonaktif. Tampilan ponsel belum dicek.

## 7. Regresi

Seluruh 533 uji Fase 1-5 tetap lulus. Notifikasi lama tetap jalan; email hanya tambahan di belakang layar dan tidak bisa menggagalkan aksi.

## 8. Uji langsung di produksi (20 Des 2026)

| Langkah | Hasil |
|---|---|
| Server baru menyala, database tersambung (ping 18 ms) | OK |
| Cek keutuhan pertama: 0 catatan berantai, 196 legacy | OK (sesuai: rantai mulai dari nol) |
| 4 akun tes + proyek + unit + transaksi KPR "TES SISTEM - abaikan F6" | OK |
| Pengaturan notifikasi pembeli: 7 kategori, email "belum diaktifkan", WhatsApp belum tersedia; simpan email Pembayaran = ya | OK |
| Tagihan jatuh tempo 1 Des 2026 → kesehatan transaksi "Tinggi: tagihan lewat jatuh tempo" (pembeli & admin) | OK |
| Otomasi `payment_overdue` jalan 1: 1 terkirim; jalan 2: 0 terkirim, 1 sudah pernah | OK (idempoten) |
| Analitik: corong [0,1,0,0,0], tren 12 bulan, risiko tinggi 1 | OK |
| Log hari ini: 15 catatan, semuanya bernomor dan ber-hash; cek keutuhan: utuh, 15 diperiksa | OK |
| Kesehatan sistem: 0 galat server | OK |
| Hapus semua akun tes: 5 akun, 1 transaksi, 1 proyek; sisa transaksi/proyek/unit = 0 | OK |
| Akun tes pembeli untuk cek layar notifikasi, lalu dihapus (1 akun) | OK |

## 9. Yang belum diuji / keterbatasan (jujur)

- Email notifikasi sungguhan ke pengguna (bukan email tes) belum terjadi karena belum ada pengguna asli yang menyalakan email.
- **WhatsApp otomatis tidak ada** (belum ada penyedia resmi). Ditampilkan jujur sebagai "belum tersedia".
- **Realtime** tetap polling 8-30 detik, bukan push.
- Pusat komunikasi dengan sengketa/chat sungguhan hanya diuji lokal (uji langsung menunjukkan angka nol yang benar).
- Pengingat jadwal, dokumen kedaluwarsa, kehadiran, legal, transaksi diam hanya diuji lokal.
- Performa dengan ribuan data hanya diuji di database memori.
- Header keamanan hanya diuji lokal.
- Ketahanan rantai log terhadap dua proses server bersamaan dijaga indeks unik, tetapi Hostinger menjalankan satu proses; belum diuji dengan banyak proses.

## 10. Keputusan bisnis yang perlu Anda ambil

1. **Cadangan data (backup).** MongoDB Atlas paket gratis (M0) tidak punya cadangan otomatis. Rekomendasi: naik ke paket berbayar dengan backup harian (Atlas M10 atau Flex) sebelum transaksi sungguhan berjalan. Alternatif murah: ekspor manual mingguan.
2. **Email.** Selesai: Resend aktif (lihat bagian 12).
3. **WhatsApp.** Butuh WhatsApp Business API resmi (Meta atau mitra seperti Qontak/Wati), berbayar per pesan. Belum dipasang sampai Anda memilih.
4. **Enkripsi dokumen** (dari Fase 5): `DOC_ENCRYPTION_KEY` masih kosong.

## 11. Status

Fase 6 lulus gerbang untuk fitur yang diuji di atas. **Belum bisa disebut "siap produksi penuh"** sampai backup dipasang dan uji beban di Atlas dilakukan.


## 12. Email notifikasi diaktifkan (20 Des 2026)

- Resend: domain huniaja.com **Verified** (4 catatan DNS di Hostinger: DKIM `resend._domainkey`, `send` MX/SPF, `rsend`, `_dmarc`). Kunci `huniaja-api-2` (hanya kirim, hanya domain huniaja.com) diisi pemilik sendiri sebagai `EMAIL_API_KEY`; `EMAIL_FROM` = `Huniaja <notifikasi@huniaja.com>`. Kunci lama `huniaja-api` tidak dipakai dan boleh dihapus di Resend.
- Baru: tombol **Kirim email tes** di Admin > Kesehatan sistem (super admin; `POST /api/admin/notification-test`, PR #38). Tercatat di log pengiriman dan log aktivitas.
- Desain email: pilihan pemilik **"Simpel"** (kartu putih, logo biru, judul semibold, tombol biru kapsul, pesan keamanan, versi teks). Logo disajikan dari `www.huniaja.com/email/logo-huniaja.png` dengan cadangan teks.
- Uji langsung: email tes ke huniajamaster@gmail.com diterima Resend (status *sent*) dan dikonfirmasi pemilik. 588 uji otomatis lulus.