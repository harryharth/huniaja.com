# Huniaja API: marketplace

Alamat dasar: `https://api.huniaja.com`. Semua respons JSON kecuali file dan invoice.
Error selalu berbentuk `{ "detail": "pesan dalam bahasa Indonesia" }` dengan kode HTTP yang sesuai
(400 data salah, 401 belum masuk, 403 tidak berhak, 404 tidak ada, 409 bentrok, 413 file terlalu besar,
429 terlalu banyak percobaan).

## Autentikasi

| Siapa | Cara |
| --- | --- |
| Pembeli, agen, developer | cookie `session_token` (HttpOnly, Secure, SameSite=None, 7 hari) dari `/api/auth/login` atau `/api/auth/register`. Bisa juga header `Authorization: Bearer <token>` |
| Admin, super admin | header `Authorization: Bearer <token>` dari `/api/admin/login` |

Rute marketplace menerima keduanya: token admin dicek lebih dulu, lalu sesi pengguna.
Developer dan agen berstatus `pending` bisa masuk dan melengkapi profil, tetapi tidak bisa
membuat proyek, booking, atau transaksi sampai diverifikasi admin.

Login dibatasi: 10 percobaan gagal per email atau 30 per IP dalam 15 menit (respons 429).
Pendaftaran, prospek, booking, pesan, dan pengaduan juga dibatasi per jam.

## Akun

| Metode | Rute | Keterangan |
| --- | --- | --- |
| POST | `/api/auth/register` | `{ name, email, password, phone, role: buyer\|agent\|developer, company_name?, agency?, consent: true }`. Pembeli langsung aktif; agen dan developer `pending` |
| POST | `/api/auth/login` | `{ email, password }` |
| GET | `/api/auth/me` | profil singkat, termasuk `role`, `status`, `agent_code` (agen), `company_name` (developer) |
| POST | `/api/auth/logout` | keluar dari perangkat ini |
| POST | `/api/auth/logout-all` | keluar dari semua perangkat |
| GET/PUT | `/api/me/profile` | baca/ubah profil; developer mengirim `developer: {company_name, nib, npwp, address, phone, website, bank_name, bank_account, bank_holder, about}`, agen `agent: {agency, area, phone, bank_*}` |
| POST | `/api/me/verification-docs?kind=` | unggah dokumen verifikasi (multipart `file`, PDF/JPG/PNG/WebP, maks 8 MB). Disimpan privat |
| GET | `/api/verification-docs/:userId/:docId` | hanya pemilik dan admin |
| POST | `/api/me/upload-image` | foto listing (developer terverifikasi) |
| GET | `/api/me/stats` | angka dashboard sendiri |
| GET | `/api/notifications` | `{ unread, items }` |
| POST | `/api/notifications/read` | `{ ids: [...] }` atau kosong untuk semua |

## Proyek dan unit

| Metode | Rute | Siapa |
| --- | --- | --- |
| GET | `/api/projects?q=&city=` | publik; hanya proyek terverifikasi dan tayang |
| GET | `/api/projects/:id` | publik; termasuk `units` |
| GET | `/api/agents/:code` | publik; nama agen dari kode referral |
| GET | `/api/agent/catalog` | agen; proyek yang terbuka untuk agen, dengan komisi |
| GET/POST | `/api/dev/projects` | developer |
| PUT | `/api/dev/projects/:id` | developer pemilik / admin. Perubahan data penting mengembalikan verifikasi ke `pending` |
| GET/POST | `/api/dev/projects/:id/units` | POST menerima satu unit atau `{ units: [...] }` (bulk) |
| PUT/DELETE | `/api/dev/units/:id` | harga, spesifikasi, status `available`/`unavailable`. Unit yang sedang dipesan tidak bisa dihapus atau diubah statusnya |
| GET | `/api/admin/projects` | admin |
| PATCH | `/api/admin/projects/:id/verify` | admin; `{ verification: verified\|rejected\|pending, reason }` |

Status unit: `available`, `reserved` (dipesan), `booked`, `sold`, `unavailable`. Perubahan ke
`reserved` memakai update bersyarat `{ status: "available" }`, jadi dua booking bersamaan
untuk unit yang sama tidak mungkin berhasil keduanya (yang kedua mendapat 409).

## Prospek (leads)

| Metode | Rute | Keterangan |
| --- | --- | --- |
| POST | `/api/projects/:id/leads` | publik; `{ name, phone, email?, note?, consent: true, ref? }`. `ref` = kode agen dari link referral |
| POST | `/api/leads` | agen/developer mendaftarkan prospek |
| GET | `/api/leads` | milik sendiri (admin: semua) |
| PATCH | `/api/leads/:id` | `{ status, note, agent_code? }` (developer bisa menunjuk agen) |

## Transaksi

| Metode | Rute | Keterangan |
| --- | --- | --- |
| POST | `/api/tx` | `{ unit_id, type: kpr\|cash\|land\|secondary, note?, ref?, lead_id? }`. Agen/developer menambah `buyer_name, buyer_email, buyer_phone`. `lead_id` (agen/developer saja) harus prospek miliknya, untuk proyek yang sama, dan belum punya booking; prospek lalu berstatus `booked` dan terhubung ke transaksi |
| GET | `/api/tx?q=&stage=&status=` | daftar sesuai peran |
| GET | `/api/tx/:id` | detail lengkap: `flow` (tahap + waktu + pelaku), `events`, `payments`, `documents`, `appointments`, `commission`, pihak terlibat, `my_role`, `can` (hak akses) |
| POST | `/api/tx/:id/advance` | developer: satu tahap maju. Admin: `{ to, note, force }` boleh lompat/koreksi, wajib catatan |
| POST | `/api/tx/:id/cancel` | `{ reason }`; unit kembali tersedia, komisi dibatalkan |
| PATCH | `/api/tx/:id/status` | `{ field: financing_status\|legal_status\|contract_status\|handover_status, value, note, bank? }` |

Aturan tahap:
- Alur dipilih dari jenis transaksi: cash dan tanah melewati `financing_process`, sekunder melewati `ppjb`.
- Keluar dari `payment_verification` butuh booking fee terverifikasi.
- `akad_completed` butuh jadwal akad.
- `handover` butuh status pembayaran `paid_off`.
- Admin bisa melewati pengecekan dengan `force` dan catatan; tercatat di log.
- `booking_confirmed` membuat unit `booked` dan komisi potensial; `completed` membuat unit `sold`.

## Pembayaran

Huniaja tidak menerima atau menahan dana. Pembeli mentransfer ke rekening developer, lalu
developer atau admin memverifikasi. Status lunas tidak pernah berubah hanya karena bukti diunggah.

| Metode | Rute | Keterangan |
| --- | --- | --- |
| POST | `/api/tx/:id/payments` | developer/admin membuat tagihan `{ kind: booking_fee\|dp\|dp_installment\|final\|other, amount, due_date?, description? }`. Nomor referensi `PAY-...` dan invoice `INV/...` dibuat otomatis |
| POST | `/api/tx/:id/payments/:pid/proof?paid_at=` | pembeli unggah bukti (multipart `file`) → `submitted` |
| PATCH | `/api/tx/:id/payments/:pid` | `{ action: verify\|reject\|cancel, reason }` |
| GET | `/api/tx/:id/payments/:pid/invoice` | invoice / kwitansi HTML |

Status pembayaran: `pending`, `submitted`, `verified`, `rejected`, `cancelled`.
Status pembayaran transaksi dihitung ulang: `unpaid`, `waiting`, `partial`, `paid_off`.

## Dokumen

| Metode | Rute | Keterangan |
| --- | --- | --- |
| POST | `/api/tx/:id/documents?category=&note=` | multipart `file`. Kategori yang sama → versi baru |
| GET | `/api/tx/:id/documents/:did/versions` | daftar versi dan riwayat akses |
| GET | `/api/tx/:id/documents/:did/download?v=` | unduh (tercatat di log) |
| PATCH | `/api/tx/:id/documents/:did` | `{ action: verify\|reject, reason }` |

Kategori pribadi (`ktp`, `npwp`, `kk`, `slip_gaji`, `dokumen_kpr`) tidak terlihat oleh agen.

## Jadwal, komisi, pesan, pengaduan

| Metode | Rute | Keterangan |
| --- | --- | --- |
| POST | `/api/tx/:id/appointments` | `{ kind: survey\|akad\|handover\|notary\|other, at, place, notary?, note? }` |
| PATCH | `/api/tx/:id/appointments/:aid` | `{ status: scheduled\|done\|cancelled, at?, place? }` |
| GET | `/api/commissions` | sesuai peran |
| PATCH | `/api/commissions/:id` | developer/admin: `{ action: set_amount\|approve\|pay\|cancel, amount?, reason }`. Ubah nominal dan batal wajib alasan |
| POST/GET | `/api/commissions/:id/proof` | bukti bayar komisi |
| GET/POST | `/api/tx/:id/messages?channel=` | kanal `all`, `buyer_agent`, `buyer_developer`, `agent_developer`, `support`. Hanya pihak kanal itu (dan admin) yang bisa membaca |
| POST/GET | `/api/complaints` | pengaduan pengguna |
| POST | `/api/complaints/:id/replies` | balasan |
| PATCH | `/api/complaints/:id` | admin: `{ status: open\|in_progress\|resolved\|closed }` |

## Admin

| Metode | Rute | Keterangan |
| --- | --- | --- |
| GET | `/api/admin/users?q=&role=&status=` | termasuk profil developer/agen dan dokumen verifikasi |
| PATCH | `/api/admin/users/:id/verify` | `{ status: active\|rejected\|suspended\|pending, reason }` |
| GET | `/api/admin/analytics?from=&to=&city=&developer=&agent=&status=` | ringkasan, per developer/agen/kota/proyek/jenis, transaksi tertahan |
| GET | `/api/admin/audit-logs?entity=&entity_id=&actor_id=&action=&q=&limit=` | super admin saja. Tidak ada rute ubah atau hapus (405) |
| DELETE | `/api/admin/tx/:id` body `{confirm: "<kode transaksi>"}` | super admin saja. Hapus permanen transaksi beserta pembayaran, invoice, dokumen (termasuk file), pesan, jadwal, komisi, riwayat, dan notifikasinya. Unit kembali `available`. Tercatat di log aktivitas |
| DELETE | `/api/admin/projects/:id` body `{confirm: "<nama proyek>"}` | super admin saja. Ditolak (409) jika proyek masih punya transaksi. Unit, prospek, dan favorit proyek ikut terhapus |
| DELETE | `/api/admin/users/:id` | super admin saja. Ditolak (409) jika akun masih terkait transaksi atau punya proyek. Profil developer/agen, favorit, notifikasi, pengaduan, dan file verifikasinya ikut terhapus |
| GET/POST/DELETE | `/api/admin/admins` | tambah/hapus admin: super admin saja. `role: admin\|super_admin` |
| GET | `/api/meta` | daftar tahap, jenis transaksi, kategori dokumen, label status |

## Notifikasi "real-time"

Notifikasi dan pesan disimpan di database dan diambil ulang oleh website setiap 8–30 detik
(polling). Belum ada push/WebSocket, email, atau WhatsApp otomatis.

## Phase 2: marketplace, pencarian, SEO, moderasi listing

Satu sumber data: proyek developer (`projects` + `property_units`) dan listing Huniaja (`properties`) digabung jadi satu bentuk listing saat dibaca. Tidak ada salinan data.

### Kategori
- `GET /api/categories`: kategori aktif + jumlah listing tayang. Sembilan kategori bawaan dibuat otomatis (rumah, tanah, apartemen, ruko, rukan, villa, gudang, komersial, lainnya).
- `GET|POST /api/admin/categories`, `PUT|DELETE /api/admin/categories/:id` (admin). Slug tidak bisa diubah. Hapus ditolak (409) jika masih dipakai proyek; gunakan `active: false`.

### Pencarian dan beranda
- `GET /api/search`: proyek + listing Huniaja. `GET /api/search/projects`: proyek saja.
  Parameter: `q, city` (nama atau slug), `category, developer, kind` (project|listing), `condition` (baru|second|lelang), `price_min, price_max, lt_min, lt_max, lb_min, lb_max, kt_min, available=1, sort` (newest|price_asc|price_desc|popular), `page, per_page` (maks 48).
  Hasil: `{items, total, page, pages, per_page, facets:{cities, categories}}`. Filter luas/kamar/harga dicocokkan per unit; unit tanpa data luas tidak lolos filter luas.
- `GET /api/market/home`: `featured, recommended, latest, featured_projects, categories, locations, developers, totals`. Semua dihitung dari database.
- `GET /api/sitemap.xml`: halaman statis, `/proyek/<slug>-<id>`, `/properti/<id>`, `/cari-properti/lokasi/<kota>`, `/cari-properti/kategori/<slug>`. Dirujuk dari `robots.txt`.
- `GET /api/projects/:id` menerima id biasa atau URL SEO `nama-proyek-prj_xxx`. Data publik tidak memuat komisi, materi pemasaran, atau catatan moderasi.

### Proyek (developer)
- Field baru: `category` (wajib untuk tayang), `brochure_url`, `marketing_materials: [{title, url}]` (hanya https atau file Huniaja), `slug` (otomatis), `featured` (admin).
- Unit: `specification`. `PUT /api/dev/units/:id` menerima `reason` untuk catatan perubahan harga.
- `GET /api/dev/units/:id/history`: `{unit, prices, availability}`. Perubahan status dari booking, konfirmasi, batal, dan selesai ikut tercatat (dengan `transaction_id`).
- `GET /api/dev/projects/:id/stats`: kunjungan, wishlist, prospek, booking, selesai, batal, nilai penjualan, konversi, agen pemasar, klik referral, unit per status.
- `GET /api/dev/projects` kini menyertakan `publish_check` (daftar syarat tayang).
- Dokumen legal proyek (privat, pemilik + admin): `GET|POST /api/dev/projects/:id/documents?type=sertifikat|pbg|izin_lokasi|siteplan|akta_perusahaan|lainnya`, `GET .../documents/:did/download` (dicatat di audit log).

### Agen
- `GET /api/agent/catalog`: menyertakan `in_marketing`, kebijakan komisi.
- `GET /api/agent/marketing`, `POST|DELETE /api/agent/marketing/:projectId`: daftar pemasaran pribadi, klik referral, prospek, materi (hanya saat proyek tayang).
- Agen tidak bisa mengubah harga atau status unit (403).
- `POST /api/referrals/hit {code, project_id}`: dipanggil halaman proyek saat dibuka dengan `?ref=`. Dibatasi 60/jam per IP.

### Moderasi (admin)
- `GET /api/admin/projects`: `publish_check`, `documents_pending`, `category`.
- `PATCH /api/admin/projects/:id/verify {verification, reason}`: `verified | rejected | pending | suspended`. Alasan wajib untuk `rejected` dan `suspended`. `verified` ditolak (422) bila syarat tayang belum lengkap. Proyek yang ditolak kembali ke `pending` saat developer menyimpan perbaikan; `suspended` hanya bisa dibuka admin.
- `PATCH /api/admin/projects/:id/feature {featured}`.
- `PATCH /api/admin/projects/:id/documents/:did {action: verify|reject, reason}`.

### Koleksi baru
`property_categories, property_documents, property_prices, property_availability, agent_developer_partnerships, agent_referrals`. Indeks dibuat otomatis saat server mulai (`app.js`, daftar INDEXES).

## Phase 3: booking engine, atribusi, sengketa, tugas, catatan, alur

Diagram alur ada di `WORKFLOW.md`; struktur data dan ERD di `DATABASE.md`.

### Booking

| Metode | Rute | Keterangan |
|---|---|---|
| GET | `/api/units/:id/booking-quote` | publik: harga, booking fee, syarat proyek + syarat standar, batas waktu konfirmasi (`hold_hours`), metode bayar yang diterima beserta alurnya |
| POST | `/api/tx` | seperti sebelumnya, ditambah `accept_terms` dan `type: inhouse`. Dalam satu transaksi database: kunci unit (`available → reserved`), buat `bookings` + `booking_items` + `transactions` (snapshot harga & spesifikasi, atribusi agen), tandai prospek. Respons memuat `booking: { id, code, status, expires_at }`. 409 bila unit sudah dikunci. **Sejak 22 Des 2026 (Permendag 33/2025) agen ditolak (409)**: agen memakai permintaan booking di bawah. Developer dan pembeli tidak berubah |
| POST | `/api/booking-requests` | agen aktif: `{ unit_id, type, buyer_name, buyer_email, buyer_phone?, lead_id?, note?, buyer_consent: true }` (`buyer_consent` wajib, UU PDP; disimpan sebagai `buyer_consent_at`; email menyebut data diberikan oleh mitra). Unit **tidak** dikunci. Email berisi tautan `/permintaan-booking/:id?kode=…` (kode sekali pakai, hanya hash yang disimpan, tidak pernah tampil ke agen) dikirim ke pembeli lewat `ops.sendDirect` (tidak tergantung pengaturan notifikasi). Berlaku 72 jam. 409 bila unit tidak tersedia atau permintaan sama masih menunggu |
| GET | `/api/booking-requests` | agen: miliknya; developer: proyeknya; pembeli: yang ditujukan ke email akunnya; admin: semua |
| GET | `/api/booking-requests/:id` | pihak di atas. Memuat `quote` (harga, booking fee, syarat) dan `is_buyer` |
| POST | `/api/booking-requests/:id/approve` | pembeli dengan email tujuan: `{ kode, accept_terms: true }`. Booking dibuat oleh pembeli (`created_by` = pembeli), agen tercatat dengan atribusi `agent_request` + bukti; unit baru dikunci saat ini. Unit keburu diambil orang → 409, status `unavailable` |
| POST | `/api/booking-requests/:id/decline` · `/cancel` · `/resend` | pembeli menolak · agen membatalkan · agen kirim ulang email dengan kode baru (kode lama mati, maks 3/jam) |
| GET | `/api/bookings?status=` | booking sesuai peran |
| GET | `/api/bookings/:id` | detail + `items`; hanya pihak transaksi |
| POST | `/api/tx/:id/reject` | developer/admin, hanya saat `booking_request`: `{ reason }`. Booking & transaksi `rejected`, unit kembali tersedia |

Kedaluwarsa: booking `requested` yang lewat `expires_at` (default 48 jam, atur per proyek lewat `booking_hold_hours`) otomatis menjadi `expired` oleh sistem (dicek tiap 5 menit dan sebelum daftar/detail/advance dibaca). Unit dilepas hanya bila masih dikunci oleh transaksi itu. Mengonfirmasi booking yang sudah lewat waktu ditolak.

### Status alternatif

| Metode | Rute | Keterangan |
|---|---|---|
| POST | `/api/tx/:id/hold` | developer/admin `{ reason }` → `on_hold`. Tahap terkunci, jam booking berhenti |
| POST | `/api/tx/:id/resume` | developer/admin `{ note? }` → `active`; sisa waktu booking dikembalikan |
| POST | `/api/tx/:id/cancel` | sekarang juga menutup booking, tugas, dan mengembalikan prospek ke `lost` |

Status transaksi: `active`, `on_hold`, `disputed`, `completed`, `cancelled`, `rejected`, `expired`. Hanya `active` yang bisa maju tahap.

### Atribusi agen dan sengketa

`tx.attribution` dicatat saat booking dan **tidak punya rute ubah**. Perubahan hanya lewat sengketa atribusi:

| Metode | Rute | Keterangan |
|---|---|---|
| POST | `/api/tx/:id/disputes` | pihak transaksi: `{ kind: attribution\|price\|document\|other, reason (≥10 huruf), evidence[], proposed_agent_code? }`. Atribusi tidak bisa diajukan pembeli. Transaksi menjadi `disputed` |
| PATCH | `/api/tx/:id/disputes/:did` | `{ action: approve }` developer / agen yang tercatat (atribusi; berlaku bila keduanya setuju) · `{ action: resolve\|reject, note }` admin · `{ action: withdraw }` pengaju |

Bila atribusi berubah: versi naik, versi lama masuk `attribution_history`, peserta agen diganti, komisi yang belum dibayar pindah ke agen baru, log audit `transaction.attribution_changed`. Setelah semua sengketa ditutup status kembali ke sebelumnya. Developer tidak bisa lagi mengganti agen di prospek yang sudah dibooking (409).

### Tugas dan catatan

| Metode | Rute | Keterangan |
|---|---|---|
| POST | `/api/tx/:id/tasks` | developer/admin: `{ title, responsible_role, due_at?, description?, visibility? }` |
| PATCH | `/api/tx/:id/tasks/:tid` | `{ action: done\|evidence\|reopen\|cancel, note?, doc_id? }`. Pihak hanya menutup tugasnya sendiri |
| POST | `/api/tx/:id/notes` | `{ body, visibility: all\|internal\|private }`. `internal` hanya developer/admin. Tidak bisa diubah/dihapus |

Tugas otomatis dibuat saat tahap dimulai (mis. konfirmasi unit dengan tenggat = batas booking) dan ditutup otomatis saat tahap berlanjut.

### Ruang transaksi (`GET /api/tx/:id`)

Tambahan: `status_label`, `booking`, `attribution` (pembeli hanya melihat kode agen dan sumber), `attribution_history`, `participants`, `tasks` (dengan `overdue`), `notes` (sesuai visibilitas), `disputes`, `sections` (financing, legal, akad, handover, payment), `can.{reject, hold, resume, dispute, resolve_dispute, add_task, add_note, note_visibility}`. Event memuat `action`, `previous_status`, `new_status`, `description`, `evidence`, `related_document`, `source`.

### Alur yang bisa diatur

| Metode | Rute | Keterangan |
|---|---|---|
| GET | `/api/admin/tx-workflows` | admin: tahap (dengan `required`), status, alur per metode (kpr, cash, land, secondary, inhouse) |
| PUT | `/api/admin/tx-workflows/:type` | super admin: `{ skip[], enabled?, label? }`. Tahap wajib (`booking_request`, `booking_confirmed`, `completed`) tidak bisa dilewati. Transaksi yang sedang berjalan memakai alur saat dibuat |

### Pengecekan sistem

| Metode | Rute | Keterangan |
|---|---|---|
| POST | `/api/admin/test-accounts` | super admin: buat akun tes `{role}` (buyer/developer/agent) tanpa password yang diketahui siapa pun, email `tes-…@huniaja.test`, aktif; balikan `token` Bearer berlaku 3 jam |
| POST | `/api/admin/test-accounts/:id/login` | super admin: login-kan browser sebagai akun tes (cookie 3 jam). Hanya untuk akun bertanda `test_account` |
| GET | `/api/admin/test-accounts` | super admin: daftar akun tes |
| DELETE | `/api/admin/test-accounts` | super admin: hapus semua akun tes beserta transaksi, booking, proyek, unit, dan prospeknya |
| GET | `/api/admin/system-check` | super admin: uji tulis di dalam transaksi database, uji rollback, daftar indeks booking, jalankan sapuan kedaluwarsa, hitung data. Tidak mengubah data (data uji langsung dihapus). Tercatat di audit |

### Prospek

| Metode | Rute | Keterangan |
|---|---|---|
| GET | `/api/lead-sources` | katalog sumber prospek |
| GET | `/api/leads/:id` | detail + `activities` + `assignments` (developer pemilik, agen yang ditunjuk, admin) |
| POST | `/api/leads` | kini menerima `source` (walk_in, social_media, event, other) |
## Phase 4: Pembayaran (Midtrans), refund, komisi

Semua rute butuh login kecuali webhook. Kunci Midtrans hanya di environment server (`MIDTRANS_SERVER_KEY`, `MIDTRANS_ENV=sandbox|production`, `PAYMENT_PRODUCTION_APPROVED=true` untuk produksi, `PUBLIC_API_URL`, `PUBLIC_SITE_URL`) dan tidak pernah dikirim ke browser.

| Metode | Rute | Siapa | Keterangan |
|---|---|---|---|
| GET | `/api/payment-gateway` | publik | `{enabled, sandbox, provider, reason}` |
| POST | `/api/tx/:id/payments/:pid/checkout` | pembeli, admin | Buat/ambil order Midtrans Snap untuk satu tagihan. Header `Idempotency-Key` opsional. Order terbuka dipakai ulang (satu order aktif per tagihan). Balikan `redirect_url`. Berlaku 24 jam. |
| POST | `/api/payment-orders/:id/check` | pembeli, developer, admin | Tanya status ke API Midtrans lalu terapkan (tidak percaya kiriman browser). |
| POST | `/api/payments/webhooks/midtrans` | Midtrans | Tanda tangan SHA512 diverifikasi; salah → 401 dan dicatat. Status diambil ulang dari API Midtrans. Duplikat diabaikan (`duplicate:true`). |
| POST | `/api/admin/payments/reconcile` | admin | Cek semua order terbuka ke Midtrans; juga jalan otomatis tiap 10 menit. Laporan di `payment_reconciliations`. |
| POST | `/api/tx/:id/payments/:pid/refunds` | pembeli, developer, admin | `{amount, reason}`. Maks = terbayar − sudah direfund. Metode otomatis: `gateway` (kartu, QRIS, GoPay, ShopeePay, dll) atau `transfer` (VA/bank). |
| PATCH | `/api/tx/:id/refunds/:rid` | developer, admin (pemohon: cancel) | `approve` (admin wajib `note`), `reject` (wajib `note`), `process` (gateway: panggil API refund Midtrans dengan `refund_key` = id refund), `confirm` (transfer: wajib `transfer_reference`), `cancel`. |
| GET | `/api/finance/summary` | semua peran | Pembeli: tagihan, refund. Developer: + per proyek, per unit, settlement, per bulan. Admin: + `gateway_status`, `orders`. Agen: hanya persentase terbayar per transaksi. |
| GET | `/api/commission-agreements` | developer, agen, admin | Perjanjian standar (per proyek, berversi) dan khusus agen. |
| POST | `/api/dev/projects/:id/commission-agreements` | developer proyek, admin | **Ditutup sejak 22 Des 2026 (Permendag 33/2025): selalu 403.** Dulu: `{agent_code, basis: percent|fixed, rate, trigger, note}` → status `proposed`. |
| PATCH | `/api/commission-agreements/:id` | agen (decline), developer/admin (end) | `accept` untuk tawaran yang belum dijawab → 409 (ditutup). Perjanjian aktif yang sudah ada tetap berlaku dan bisa diakhiri. |

Catatan Permendag 33/2025: booking baru oleh agen tidak lagi mendapat perjanjian/komisi langsung developer→agen, dan perubahan syarat komisi proyek tidak membuat versi perjanjian baru. Transaksi yang sudah mengunci perjanjian sebelum perubahan ini tetap mendapat komisinya (persetujuan, pembayaran bertahap, konfirmasi agen seperti biasa). Komisi agen untuk transaksi baru lewat program mitra Huniaja (`academy.js`).

Satu jalur komisi (keputusan pemilik 22 Des 2026): bila transaksi juga punya komisi program mitra (`agent_commissions`) berstatus `pending_validation`, `approved`, `ready` atau `paid`, komisi langsung lama untuk transaksi itu tidak bisa disetujui (`PATCH /api/commissions/:id` `approve`) atau dibayar (`pay`, `POST /api/commissions/:id/payouts`) → 409. Sebaliknya `academy.js` menahan komisi mitra bila komisi langsung sudah disetujui/dibayar. Riwayat tidak dihapus.

| Metode | Rute | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/admin/commissions/legacy-report` | admin | Hanya baca: jumlah perjanjian & komisi skema lama per status, sisa belum dibayar, pembayaran yang disengketakan, transaksi yang masih membawa perjanjian lama tanpa komisi (`pipeline`), dan transaksi yang punya dua komisi (`overlap`). |
| GET | `/api/commissions/:id/detail` | agen penerima, developer, admin | + `agreement`, `payouts`. |
| POST | `/api/commissions/:id/payouts` | developer, admin | `{amount, paid_at, reference, method, note}`; boleh bertahap. Status jadi `partially_paid` / `paid`. |
| POST/GET | `/api/commission-payouts/:id/proof` | developer (unggah); agen, developer, admin (lihat) | Bukti transfer komisi. |
| PATCH | `/api/commission-payouts/:id` | agen penerima | `confirm` atau `dispute` (wajib `note`). |

Perubahan rute lama:
- `PATCH /api/commissions/:id` `approve` hanya untuk komisi `eligible` (syarat perjanjian sudah terjadi). `pay` sekarang mencatat payout sebesar sisa. Nominal tidak bisa diubah/dibatalkan setelah ada pembayaran.
- `POST /api/tx/:id/payments/:pid/proof` ditolak (409) bila ada order online yang masih berjalan.
- `GET /api/tx/:id` menambah `finance` (`gateway`, `orders`, `refunds`; agen tidak menerima order/refund) dan `can.refund_request`, `can.refund_decide`.
- `PUT /api/dev/projects/:id` menerima `commission_trigger` (`booking_confirmed`, `first_payment`, `dp_paid`, `akad_completed`, `completed`; bawaan `completed`). Perubahan syarat komisi membuat versi perjanjian baru; booking lama tetap memakai versinya.

## Phase 5: Dokumen, KPR, legal, kontrak, tanda tangan, akad, serah terima

Semua rute di bawah `/api/tx/:id/...` hanya untuk pihak transaksi (pembeli, agen, developer, admin). Agen tidak pernah melihat dokumen pribadi.

| Metode | Rute | Siapa | Keterangan |
|---|---|---|---|
| GET | `/api/privacy-notice` | publik | Isi pemberitahuan privasi + versi |
| POST/DELETE | `/api/tx/:id/privacy-consent` | pihak | Setuju (`{agree:true}`) / tarik. Pembeli wajib setuju sebelum unggah dokumen pribadi (428) |
| GET | `/api/tx/:id/document-center` | pihak | Semua kategori per grup, status (termasuk `not_uploaded`), ringkasan, status persetujuan privasi |
| POST | `/api/tx/:id/documents?category=&expires_at=&note=` | sesuai kategori | Unggah (multipart `file`). Isi file dicek (PDF/JPG/PNG/WebP asli), maks 8 MB, versi baru bila kategori sama |
| PATCH | `/api/tx/:id/documents/:did` | developer/admin | `action`: `review`, `approve`, `reject`, `revision`, `expire` (alasan wajib untuk tolak/revisi/kedaluwarsa dan untuk mengubah yang sudah disetujui), `set_expiry` |
| GET | `/api/tx/:id/documents/:did/versions` | pihak | Versi (+SHA-256), riwayat status (`document_approvals`), riwayat akses (`document_access_logs`) |
| POST | `/api/tx/:id/documents/:did/link` | pihak | Tautan bertanda tangan sekali pakai-waktu (5 menit). Token hanya disimpan sebagai hash |
| GET | `/api/doc-links/:token` | siapa pun yang memegang tautan | Membuka file (didekripsi bila terenkripsi). 410 bila kedaluwarsa |
| GET/POST | `/api/tx/:id/financing` | pihak / pembeli, developer, admin | Pengajuan KPR per bank. Agen hanya melihat status |
| PATCH | `/api/tx/:id/financing/:fid` | pembeli, developer, admin | Status `draft → submitted → under_review/survey → approved/rejected`, `cancelled`. `approved` wajib `approval_doc_id` = dokumen SP3K + plafon. `rejected`/`cancelled` wajib alasan |
| GET | `/api/tx/:id/legal` | pihak | 8 tahapan legal (dibuat otomatis sesuai jenis pembelian) |
| PATCH | `/api/tx/:id/legal/:key` | developer/admin | `status`, `responsible_name`, `due_date`, `evidence_note`, `doc_ids`. `done` wajib bukti; `issue`/`not_applicable` wajib alasan |
| GET/POST | `/api/contract-templates` | developer (milik sendiri + Huniaja), admin | Template ber-versi dengan isian `{{nama_pembeli}}` dll |
| PATCH | `/api/contract-templates/:id` | pemilik / admin | Ubah isi = versi baru |
| GET/POST | `/api/tx/:id/contracts` | pihak / developer, admin | Buat kontrak (opsional dari template → draf HTML bertanda DRAF) |
| POST | `/api/tx/:id/contracts/:cid/versions` | developer/admin | Unggah berkas (versi baru, persetujuan direset) |
| POST | `/api/tx/:id/contracts/:cid/submit` | developer/admin | Ajukan untuk ditinjau |
| POST | `/api/tx/:id/contracts/:cid/review` | pembeli, developer, admin | `decision: approve | revision` (+`note`) |
| POST | `/api/tx/:id/contracts/:cid/validate` | developer/admin | Catat pengesahan notaris/PPAT (hanya untuk berkas unggahan, bukan draf template). Wajib untuk PPJB/AJB/addendum |
| POST | `/api/tx/:id/contracts/:cid/cancel` | developer/admin | Wajib alasan |
| POST | `/api/tx/:id/contracts/:cid/signature-requests` | developer/admin | `method`: `electronic_approval`, `wet_ink`, `certified` (503 sampai penyedia PSrE terhubung). `signers` dengan urutan |
| POST | `/api/tx/:id/contracts/:cid/signatures/:sid/sign` | penanda tangan sendiri | `{typed_name, agree:true}`; sidik berkas dicek ulang (409 bila berubah) |
| POST | `/api/tx/:id/contracts/:cid/signatures/:sid/record` | developer/admin | Tanda tangan basah dengan pindaian (`evidence_doc_ids`) |
| POST | `/api/tx/:id/contracts/:cid/signatures/:sid/decline` | penanda tangan | Wajib alasan → kontrak `revision_required` |
| GET | `/api/tx/:id/contracts/:cid/verify` | pihak | Bandingkan SHA-256 berkas sekarang dengan yang ditandatangani |
| POST/PATCH | `/api/tx/:id/appointments[/:aid]` | developer/admin | Akad: `bank`, `notary`, `required_docs`, peserta otomatis. Status `scheduled, rescheduled, confirmed, completed, cancelled`. Selesai akad wajib bukti; batal wajib alasan; ganti jam → `rescheduled` dan konfirmasi ulang |
| POST | `/api/tx/:id/appointments/:aid/attendance` | pihak (diri sendiri); staf untuk `party: bank/notary` | `confirmed`/`declined` (+alasan). Semua hadir → `confirmed` |
| GET/PATCH | `/api/tx/:id/handover` | pihak / developer, admin | Daftar periksa, kunci, catatan |
| POST | `/api/tx/:id/handover/final-payment` | developer/admin | Ditolak bila masih ada sisa tagihan, kecuali admin dengan alasan |
| POST | `/api/tx/:id/handover/confirm` | pembeli | `accept` (butuh pelunasan, kunci, semua poin beres) atau `issues` (+catatan) |
| GET | `/api/tx/:id/handover/report` | pihak | Laporan serah terima (HTML, bisa dicetak) |
| GET/POST | `/api/admin/documents/retention[/apply]` | super admin | Daftar & hapus dokumen pribadi transaksi batal yang lewat masa simpan (`confirm: "HAPUS"`) |
| GET | `/api/legal/meta` | publik | Label status dan jenis |

Variabel lingkungan baru (opsional): `DOC_ENCRYPTION_KEY` (32 byte base64/hex, enkripsi file baru), `DOC_RETENTION_DAYS` (default 365), `SIGNATURE_PROVIDER` (belum dipakai sampai penyedia PSrE dipilih).


## Fase 6: pemantauan, notifikasi, otomasi, keamanan

| Metode | Alamat | Siapa | Keterangan |
|---|---|---|---|
| GET | `/api/admin/audit-logs` | super admin | + filter `from`, `to` (YYYY-MM-DD, WIB) |
| GET | `/api/admin/audit-logs/verify` | super admin | Periksa rantai hash log: `{ok, checked, chained, legacy, last_seq, problem:{seq, kind: missing/broken_link/modified, detail}}`. Pemeriksaan ikut dicatat |
| GET/PUT | `/api/notification-preferences` | pengguna (bukan admin) | Kategori `transaction, payment, document, schedule, message, commission, account`. `email.<kategori>` boolean; WhatsApp disimpan tapi belum dikirim. Lonceng selalu aktif |
| GET | `/api/admin/notification-deliveries` | admin | Log email: `sent/failed/skipped/queued` + jumlah |
| POST | `/api/admin/notification-test` | super admin | `{to}`: kirim satu email tes lewat Resend, menunggu hasil: `{ok, status, error, provider_id}`. Dicatat di log pengiriman dan log aktivitas |
| GET | `/api/admin/transaction-health` | admin | Transaksi berjalan dengan tanda bahaya. Filter `level` (high/medium/low), `developer`, `agent`. Hanya membaca |
| GET | `/api/tx/:id/health` | pihak transaksi | Tanda bahaya satu transaksi. Agen tidak melihat peringatan dokumen pribadi pembeli |
| GET | `/api/admin/automation` | admin | Aturan, status aktif, jalan terakhir, riwayat 50 jalan |
| PATCH | `/api/admin/automation/:rule` | super admin | `{enabled}` |
| POST | `/api/admin/automation/run` | super admin | `{rule?}`; kosong = semua aturan aktif |
| GET | `/api/admin/system-health` | super admin | Database (ping), server, jumlah data, statistik permintaan (rata-rata, p95), galat terakhir, status log, layanan luar (hanya "terpasang/belum", tanpa nilai kunci) |
| GET | `/api/admin/communications` | admin | Sengketa terbuka, pengaduan terbuka, percakapan 30 hari (chat bantuan menunggu admin di atas) |
| GET | `/api/admin/analytics` | admin | + `pending`, `problems`, `funnel` (5 tahap), `trend` (12 bulan) |

Aturan otomasi: `payment_due` (3 hari sebelum jatuh tempo), `payment_overdue`, `document_expiring` (14 hari), `appointment_reminder` (24 jam), `attendance_pending` (3 hari), `legal_overdue`, `stuck_transaction` (14 hari tanpa perubahan). Semua hanya mengirim notifikasi; tidak ada yang mengubah status. Tiap pengingat punya kunci unik di `automation_runs`, jadi tidak pernah terkirim dua kali. Berjalan tiap 15 menit.

Semua jawaban API kini membawa header `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Strict-Transport-Security`, dan `Cache-Control: no-store` untuk JSON.

Variabel lingkungan baru (opsional): `EMAIL_API_KEY` + `EMAIL_FROM` (Resend; email mati sampai keduanya diisi), `AUTOMATION=off` (mematikan pengatur waktu otomasi).

Realtime: notifikasi dan chat tetap memakai polling 8-30 detik. Push (WebSocket/SSE) tidak dipasang karena hosting Node di Hostinger belum terbukti mendukung koneksi panjang.

## Fase 2 lanjutan: sewa, filter wilayah, riwayat, bandingkan, laporan listing

| Metode | Alamat | Siapa | Keterangan |
|---|---|---|---|
| GET | `/api/search`, `/api/search/projects` | publik | + filter `offer` (sale/rent), `province`, `district` (nama atau slug), `km_min`; `sort=relevant` (bawaan jika ada `q`); semua kata di `q` harus cocok. Facet baru: `provinces`, `districts` (mengikuti provinsi/kota terpilih), `offers`. Tiap item membawa `offer_type`, `rent_period`, `relevance` |
| POST/PUT | `/api/dev/projects`, `/api/dev/projects/:id` | developer | + `offer_type` (sale/rent; nilai lain ditolak 400), `rent_period` (bulan/tahun), `province`, `district`. Mengubah `offer_type` mengirim proyek ke peninjauan ulang |
| GET/POST/DELETE | `/api/me/search-history` | pengguna | POST `{params, label}`: hanya kunci filter yang dikenal yang disimpan; pencarian sama digabung (`count`); 20 terakhir. DELETE semua |
| DELETE | `/api/me/search-history/:id` | pemilik | Hapus satu baris |
| POST | `/api/me/viewed` | pengguna | `{item_id}` proyek/listing yang tayang; id lain 404 |
| GET/DELETE | `/api/me/viewed` | pengguna | 30 terakhir sebagai kartu publik + `viewed_at`, `view_count` |
| GET/PUT | `/api/me/compare` | pengguna | `{ids}` maks. 3; id yang tidak tayang dibuang |
| POST | `/api/listing-reports` | publik (10/jam per IP) | `{item_id, reason, note, email?}`. Alasan: `sold, wrong_price, wrong_info, fake, duplicate, other` (`other` wajib keterangan ≥10 huruf). Satu laporan terbuka per orang per listing (409) |
| GET | `/api/admin/listing-reports` | admin | `?status=open/reviewing/resolved/dismissed`; `{items, counts, reasons, statuses}` |
| PATCH | `/api/admin/listing-reports/:id` | admin | `{status: reviewing/resolved/dismissed, resolution}`; menutup wajib tindak lanjut; laporan tertutup tidak bisa diubah (409). Pelapor berakun diberi notifikasi |
| GET | `/api/admin/duplicates` | admin | Kelompok kemungkinan listing ganda: nama+kota sama, atau titik peta (4 desimal)+kategori sama. Hanya membaca |

## Keamanan login (25-12-2026, `authsec.js`)

Semua email lewat Resend (`EMAIL_API_KEY` + `EMAIL_FROM`). Token dan kode disimpan hanya sebagai hash SHA-256 (koleksi `auth_tokens`, `admin_login_challenges`, `admin_devices`; tidak ikut cadangan).

| Metode | Path | Akses | Isi |
|---|---|---|---|
| POST | `/api/auth/email/send-verification` | pengguna | kirim ulang link verifikasi (24 jam), maks 3 per jam; link lama tidak berlaku |
| POST | `/api/auth/email/verify` | publik | `{ token }` → `email_verified: true`; sekali pakai |
| POST | `/api/auth/password/forgot` | publik | `{ email }` → selalu `{ ok, message }` yang sama; link 60 menit, maks 3 per email per jam (diam-diam) |
| POST | `/api/auth/password/reset` | publik | `{ token, password }` → password baru, semua sesi keluar, email ikut terverifikasi |
| POST | `/api/admin/login` | publik | password benar + perangkat belum diingat → `{ code_required, challenge_id, email_hint, expires_in }` (kode 6 digit ke email admin, 10 menit) |
| POST | `/api/admin/login/verify` | publik | `{ challenge_id, code, remember }` → `{ token, device_token? }`; 5 kali salah = kode hangus; `device_token` diingat 30 hari |
| GET | `/api/admin/login-security` | admin | status + `warnings` untuk banner admin |

- `register` membalas `verify_email: sent|failed|disabled`; `publicUser` punya `email_verified` (akun lama: `false`, tidak dikunci).
- Syarat email terverifikasi (hanya bila email aktif): `POST /api/tx` (booking), admin menyetujui mitra/developer (`PATCH /api/admin/users/:id/verify` ke `active`), dan proyek tayang (`PATCH /api/admin/projects/:id/verify` ke `verified`). Menyetujui permintaan booking dengan kode dari email ikut menandai email terverifikasi.
- Login admin: `device_token` dikirim di body `/api/admin/login`. Email belum aktif → kode dilewati (ada peringatan). Email aktif tetapi gagal kirim → 503 dengan petunjuk. Darurat: `ADMIN_LOGIN_CODE=off`. Ganti password admin menghapus perangkat yang diingat.