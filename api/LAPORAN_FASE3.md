# Laporan gate Fase 3: booking engine & transaksi terpusat

Tanggal: 18 Desember 2026. Kode: PR #32 (sudah digabung ke `redesign-agen`).

## Yang dibangun

| Kebutuhan | Status | Di mana |
|---|---|---|
| Alur booking: proyek → unit → harga & syarat → metode bayar → kirim → status | Selesai | `GET /api/units/:id/booking-quote`, dialog booking di halaman proyek (syarat wajib dicentang, layar status setelah kirim) |
| Booking langsung atau lewat referral agen | Selesai | `POST /api/tx` (pembeli sendiri, agen, developer, kode referral, prospek) |
| Atribusi agen (agen, pembeli, properti, waktu referral, sumber, bukti) | Selesai | `transactions.attribution`, terkunci, tanpa rute ubah |
| Atribusi tidak bisa diubah sepihak + persetujuan/sengketa | Selesai | sengketa atribusi: developer + agen tercatat setuju, atau admin memutus; versi + riwayat |
| Anti double booking: kunci unit atomik | Selesai | update bersyarat + transaksi database MongoDB + indeks unik "satu booking hidup per unit" |
| Booking kedaluwarsa + lepas otomatis | Selesai | default 48 jam (atur per proyek), sapuan tiap 5 menit dan saat data dibaca |
| Riwayat lengkap | Selesai | `transaction_events`, `property_availability`, `lead_activities`, `audit_logs` |
| Catatan transaksi pusat (ID, booking, pihak, unit, harga sepakat, tanggal, metode, status, snapshot) | Selesai | `transactions` + `price_snapshot`, `unit_snapshot`, `agreed_price`, `agreed_at` |
| Ruang transaksi: Ringkasan, Pihak, Properti, Timeline, Pembayaran, Dokumen, KPR, Legal, Akad, Aktivitas, Komunikasi | Selesai | tab lama + tab baru "Booking & tugas" (booking, atribusi, sengketa, tugas, catatan, peserta) |
| Alur bisa dikonfigurasi + status alternatif | Selesai (API) | 20 tahap (mencakup 17 di spesifikasi); Cancelled/Rejected/Expired/On Hold/Disputed; alur per KPR/cash/tanah/sekunder/in-house diatur super admin lewat `PUT /api/admin/tx-workflows/:type` |
| Visibilitas per pihak | Selesai | dokumen pribadi, komisi, email pembeli, bukti atribusi, catatan internal/pribadi, sengketa atribusi |
| Event (pelaku, aksi, waktu, status lama/baru, deskripsi, bukti, dokumen, sumber), append-only | Selesai | `transaction_events` |
| Tugas (nama, penanggung jawab, tenggat, status, bukti, tanggal selesai) | Selesai | `transaction_tasks`, otomatis per tahap |
| Koleksi baru | Selesai | bookings, booking_items, transaction_participants, transaction_statuses, transaction_tasks, transaction_notes, transaction_disputes, lead_sources, lead_assignments, lead_activities (leads, transactions, transaction_events sudah ada) |

## Dokumen pendukung

- Diagram alur: `api/WORKFLOW.md`
- ERD & struktur data: `api/DATABASE.md` (bagian Phase 3)
- Dokumentasi API: `api/API.md` (bagian Phase 3)

## Hasil uji (otomatis, `node test.js`)

353 pemeriksaan lulus (263 lama + 90 baru), termasuk:

- **Uji konkurensi:** 10 booking bersamaan untuk satu unit → tepat 1 berhasil, 9 ditolak (409), tidak ada transaksi/booking sisa dari yang kalah. Uji lama 2 booking bersamaan juga lulus.
- **Uji transaksi database:** booking berjalan di dalam transaksi database; jika server database tidak mendukung, otomatis memakai jalur cadangan yang tetap aman.
- **Kedaluwarsa:** booking lewat batas → status expired oleh "Sistem Huniaja", unit tersedia lagi, bisa dibooking ulang, konfirmasi ditolak.
- **Uji izin:** agen tidak bisa menolak/menahan, pembeli tidak bisa melanjutkan, agen lain tidak bisa membaca booking/prospek, agen tidak bisa menutup tugas developer, catatan internal tidak terlihat agen/pembeli, catatan pribadi hanya penulisnya, admin biasa tidak bisa mengubah alur, developer tidak bisa memutus sengketa.
- **Atribusi:** tidak berubah dengan satu persetujuan; berubah setelah developer + agen setuju; versi 2 + riwayat; agen lama kehilangan akses; komisi pindah ke agen baru; tercatat di audit.
- **Snapshot:** harga unit dinaikkan setelah booking → harga transaksi tetap.
- **Alur:** tahap wajib tidak bisa dihapus; transaksi baru memakai alur baru, yang berjalan tetap alur lama.

Build frontend di Vercel untuk PR #32: berhasil.

## Belum diuji / catatan jujur

- API baru sudah terpasang di Hostinger (18 Des 2026 10:49, api-phase3.zip). Log: MongoDB tersambung, tidak ada error indeks. `/api/meta` live sudah menampilkan 7 status dan 5 metode bayar dari Atlas. Beranda www.huniaja.com tampil normal.
- **Pengecekan di database Atlas sungguhan** (18 Des 2026 16:57, `GET /api/admin/system-check`, super admin, tanpa akun tes): penulisan berjalan di dalam **transaksi database** (bukan jalur cadangan); transaksi yang gagal **tidak meninggalkan data** (rollback bekerja); indeks `one_live_booking_per_unit` dan indeks booking lain sudah terbentuk; 5 alur dan 8 sumber prospek sudah tersimpan; sapuan kedaluwarsa jalan (0 booking menunggu). Hasil ini juga tercatat di log audit.
- **Uji booking langsung di website asli** (18 Des 2026 17:06, akun tes tanpa password dibuat lewat `POST /api/admin/test-accounts`, semua 19 pemeriksaan lulus):
  - 8 booking unit yang sama dikirim bersamaan: tepat 1 berhasil, 7 ditolak (409). Anti double booking terbukti di database asli.
  - Kode booking BK-…, batas waktu sesuai jam tahan proyek (24 jam), syarat booking tercatat.
  - Agen membuat booking untuk pembeli: atribusi terkunci dengan kode agen.
  - Hak akses: agen tidak bisa menolak booking; pembeli tidak melihat bukti atribusi dan komisi; catatan internal tersembunyi dari agen.
  - Tahan → tahap terkunci → lanjutkan; sengketa dibuka → tahap terkunci → ditolak admin.
  - Konfirmasi booking: harga sepakat tercatat, booking "Dikonfirmasi", komisi potensial terbentuk, tugas berpindah tahap.
  - Penolakan booking melepas unit kembali menjadi tersedia.
  - Tab "Booking & tugas" di dashboard admin (desktop) tampil lengkap tanpa error.
  - Semua data tes (3 akun, 2 transaksi, 1 proyek, unit, booking) sudah dihapus dan dicek kosong.
- **Belum diuji langsung:** tampilan tab "Booking & tugas" di ukuran HP (jendela Chrome tidak bisa dikecilkan), dan tampilan dari sisi akun pembeli/developer (yang diuji: tampilan admin dan API untuk tiap peran). Catatan: selama tes (±5 menit) proyek tes sempat terlihat di beranda publik.
- **Sebelumnya tercatat belum diuji (sudah selesai di atas):** booking sungguhan di Atlas (kunci unit di transaksi database, kedaluwarsa, sengketa) dan tampilan tab "Booking & tugas" di website. Marketplace live belum punya proyek terverifikasi, jadi uji ini butuh data tes (akun tes developer/pembeli + proyek "TES SISTEM - abaikan") yang dihapus lagi sesudahnya.
- Pengaturan alur saat ini lewat API (super admin); belum ada layar pengaturan di dashboard admin.
- Agen di luar transaksi belum bisa mengajukan klaim atribusi sendiri; klaim disampaikan lewat developer atau admin, yang membuka sengketa.
