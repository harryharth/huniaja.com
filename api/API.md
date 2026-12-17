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
