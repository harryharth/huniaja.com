# Huniaja: database (MongoDB Atlas)

Nama database diambil dari `DB_NAME` (`huniaja`). Indeks dibuat otomatis saat server menyala
(`ensureIndexes` di `app.js`). Semua id dibuat aplikasi (bukan `_id` Mongo) dan `_id` tidak pernah
dikirim ke website.

## Koleksi lama (website)

| Koleksi | Isi |
| --- | --- |
| `properties` | listing properti lama (Greenpark, dll.) |
| `submissions` | formulir konsultasi, kontak, karir, brosur |
| `articles`, `site_content` | artikel dan teks halaman |
| `file_blobs` | foto publik (listing, artikel, proyek) |
| `user_favorites` | favorit pengguna (`property_id` bisa listing atau proyek) |
| `admin_users`, `admin_sessions` | admin dan sesinya; `role: admin\|super_admin` |

## Pengguna dan peran

| Koleksi | Kolom penting |
| --- | --- |
| `users` | `user_id`, `email` (unik), `name`, `phone`, `password_hash` (bcrypt), `role: buyer\|agent\|developer`, `status: active\|pending\|rejected\|suspended`, `status_reason`, `consent` (persetujuan privasi & syarat: waktu dan IP), `verified_at`, `verified_by` |
| `user_sessions` | `session_token`, `user_id`, `expires_at` (7 hari) |
| `developers` | `user_id`, `company_name`, `nib`, `npwp`, `address`, `phone`, `website`, `bank_name`, `bank_account`, `bank_holder`, `verification_docs[]` |
| `agents` | `user_id`, `agent_code` (unik, `AGxxxxxx`), `agency`, `area`, `bank_*`, `verification_docs[]` |

## Listing

| Koleksi | Kolom penting |
| --- | --- |
| `projects` | `id`, `developer_id`, `developer_name`, `name`, `location`, `city`, `address`, `legal`, `images[]`, `facilities[]`, `payment_methods[]`, `commission_type: percent\|fixed`, `commission_value`, `booking_fee`, `open_to_agents`, `status: draft\|published\|archived`, `verification: pending\|verified\|rejected`, `unit_total`, `unit_available`, `price_from`, `price_to`, `views` |
| `property_units` | `id`, `project_id`, `code` (unik per proyek), `type`, `lt`, `lb`, `kt`, `km`, `facing`, `price`, `status: available\|reserved\|booked\|sold\|unavailable`, `transaction_id` |

## Penjualan

| Koleksi | Kolom penting |
| --- | --- |
| `leads` | `id`, `project_id`, `developer_id`, `agent_id`, `agent_code`, `name`, `phone`, `email`, `source: website\|referral\|agent\|developer`, `status`, `consent_at`, `history[]` |
| `transactions` | `id`, `code` (`HJ-YYYYMM-XXXXXX`, unik), `type`, `flow[]`, `stage`, `status: active\|completed\|cancelled`, `unit_id`, `project_id`, `buyer_id`, `buyer_name/email/phone`, `agent_id`, `developer_id`, `value`, `payment_status`, `paid_amount`, `outstanding`, `financing_status`, `legal_status`, `contract_status`, `handover_status`, `booking_date`, `completed_at`, `cancel_reason` |
| `transaction_events` | riwayat tahap dan status: `transaction_id`, `kind`, `from`, `to`, `note`, `actor_id`, `actor_name`, `actor_role`, `at` |
| `appointments` | `transaction_id`, `kind`, `at`, `place`, `notary`, `status` |

## Uang

| Koleksi | Kolom penting |
| --- | --- |
| `payments` | `id`, `transaction_id`, `kind`, `amount`, `due_date`, `reference` (`PAY-…`), `invoice_number` (`INV/…`), `status: pending\|submitted\|verified\|rejected\|cancelled`, `proof_doc_id`, `paid_at`, `verified_by`, `history[]` |
| `invoices` | salinan data invoice per pembayaran |
| `commissions` | `transaction_id`, `agent_id`, `developer_id`, `basis`, `rate`, `amount`, `status: potential\|approved\|paid\|cancelled`, `agreement`, `proof`, `history[]` |

Tidak ada saldo, dompet, atau rekening penampung: Huniaja tidak memegang dana.

## Dokumen

| Koleksi | Isi |
| --- | --- |
| `documents` | satu baris per kategori per transaksi: `category`, `title`, `current_version`, `status: uploaded\|verified\|rejected`, `uploaded_by*`, `reject_reason` |
| `document_versions` | setiap versi file: `document_id`, `version`, `path`, `filename`, `size`, `uploaded_by`, `at` |
| `private_blobs` | isi file privat (dokumen transaksi, bukti bayar, dokumen verifikasi). Tidak pernah disajikan lewat `/api/files` |

## Komunikasi dan pengawasan

| Koleksi | Isi |
| --- | --- |
| `notifications` | `user_id` (atau `"admin"`), `title`, `body`, `link`, `transaction_id`, `read`, `at` |
| `messages` | `transaction_id`, `channel`, `body`, `document_id`, `sender_*`, `at` |
| `complaints` | `user_id`, `subject`, `body`, `category`, `transaction_id`, `status`, `replies[]` |
| `audit_logs` | `at`, `actor_kind`, `actor_id`, `actor_email`, `actor_role`, `action`, `entity`, `entity_id`, `before`, `after`, `ip`, `user_agent`. Password, token, dan isi file dibuang sebelum disimpan. Tidak ada rute ubah/hapus |

## Keamanan dan penyimpanan

- Password di-hash dengan bcrypt; token sesi acak 32 byte.
- File privat hanya bisa diunduh lewat rute yang mengecek peran dan dicatat di `audit_logs`.
- Agen tidak bisa melihat dokumen pribadi pembeli (KTP, KK, NPWP, slip gaji, dokumen KPR).
- **Cadangan data:** Atlas paket gratis (M0) tidak punya backup otomatis. Sebelum transaksi nyata
  berjalan, sebaiknya naik ke paket berbayar (M10 ke atas) yang punya backup, atau ekspor rutin.
- **Kapasitas:** file disimpan di MongoDB (batas 16 MB per dokumen, file dibatasi 8 MB). Paket M0
  hanya 512 MB total, jadi dokumen transaksi akan cepat memenuhi kuota. Untuk skala besar, pindahkan
  file ke penyimpanan objek (misalnya S3 / Cloudflare R2).
- **Retensi:** belum ada penghapusan otomatis. Data transaksi dan log disimpan sampai dihapus
  manual oleh admin database. Kebijakan retensi perlu ditetapkan pemilik bisnis.

## Belum terhubung (perlu akun milik Huniaja)

- Payment gateway (Midtrans / Xendit): pembayaran saat ini transfer manual + verifikasi.
- Tanda tangan elektronik (Privy / VIDA / PrivyID): dokumen ditandatangani di notaris lalu diunggah.
- Email transaksi: notifikasi hanya di dalam website.
- WhatsApp Business API: tombol WhatsApp membuka chat biasa.

## Phase 2 (marketplace & listing)

Tabel di spesifikasi dipetakan ke koleksi yang sudah ada agar tidak ada data ganda:

| Spesifikasi | Koleksi MongoDB |
|---|---|
| property_projects / developer_projects | `projects` (+ field `category`, `slug`, `featured`, `brochure_url`, `marketing_materials`) |
| property_units | `property_units` (+ `specification`) |
| property_media | `projects.images` |
| property_facilities | `projects.facilities` |
| property_locations | `projects.location`, `city`, `address`, `map_url` |
| wishlists / wishlist_items | `user_favorites` (proyek dan listing) |

Koleksi baru:

| Koleksi | Isi | Indeks |
|---|---|---|
| `property_categories` | id, slug (unik, tetap), name, description, active, order | slug unik, id unik |
| `property_documents` | dokumen legal proyek (privat), status uploaded/verified/rejected, alasan, pemeriksa | id unik, project_id |
| `property_prices` | riwayat harga unit: old_price, new_price, by, note, at | unit_id+at, project_id |
| `property_availability` | riwayat status unit: from, to, by, note, transaction_id, at | unit_id+at, project_id |
| `agent_developer_partnerships` | proyek yang dipasarkan agen (status active/removed) | agent_id+project_id unik |
| `agent_referrals` | klik link referral per agen/proyek/hari | agent_id+project_id+day unik |

Migrasi: tidak perlu skrip. Kategori bawaan dibuat otomatis saat pertama dibaca; indeks dibuat saat server mulai. Proyek lama tanpa `category` tetap tampil; kategorinya diturunkan dari `property_type`, tetapi proyek baru wajib memilih kategori sebelum diverifikasi.

## Phase 3 (booking engine & transaksi terpusat)

Semua koleksi baru dibuat otomatis saat pertama dipakai; indeks dibuat saat server mulai (`INDEXES` di `app.js`).

| Koleksi | Isi | Indeks |
|---|---|---|
| `bookings` | satu booking per transaksi: `id` (`bk_…`), `code` (`BK-YYYYMM-XXXXXX`), `transaction_id`, `unit_id`, `project_id`, `developer_id`, `buyer_id`, `agent_id`, `lead_id`, `payment_method`, `status: requested\|confirmed\|rejected\|expired\|cancelled`, `active_lock`, `requested_at`, `expires_at`, `hold_hours`, `on_hold`, `terms_accepted`, `terms_snapshot`, `price_snapshot`, `attribution`, `confirmed_at`, `agreed_price`, `closed_at`, `close_reason` | id unik, code unik, transaction_id, status+expires_at, **unit_id unik bila `active_lock: true`** (satu booking hidup per unit) |
| `booking_items` | unit di dalam booking: `booking_id`, `unit_id`, `unit_code`, `price`, `unit_snapshot` | booking_id, unit_id |
| `transaction_participants` | pihak di transaksi: `transaction_id`, `role: buyer\|agent\|developer`, `user_id`, `name`, `agent_code`, `active`, `joined_at`, `left_at`, `left_reason` | transaction_id+role, user_id |
| `transaction_statuses` | konfigurasi alur: baris `kind: stage` (20 tahap, `required`), `kind: status` (status alternatif), `kind: workflow` (per metode: `skip[]`, `enabled`, `label`) | kind+key unik |
| `transaction_tasks` | tugas: `title`, `responsible_role`, `responsible_id`, `due_at`, `status: open\|done\|cancelled`, `evidence[]`, `completed_at`, `completed_by`, `stage`, `auto`, `auto_key`, `visibility` | id unik, transaction_id+status, responsible_id+status |
| `transaction_notes` | catatan append-only: `body`, `visibility: all\|internal\|private`, `author_*`, `at`. Tidak ada rute ubah/hapus | transaction_id+at |
| `transaction_disputes` | sengketa: `code` (`DSP-…`), `kind: attribution\|price\|document\|other`, `reason`, `evidence[]`, `status: open\|resolved\|rejected\|withdrawn`, `approvals[]`, `proposed_agent_*`, `current_agent_*`, `resolution`, `resolved_by`, `applied` | id unik, transaction_id+status |
| `lead_sources` | katalog sumber prospek (website, referral, agent, developer, walk_in, social_media, event, other) | key unik |
| `lead_assignments` | riwayat agen yang menangani prospek: `lead_id`, `agent_id`, `assigned_by*`, `reason`, `active`, `at`, `ended_at` | lead_id+at, agent_id+active |
| `lead_activities` | setiap perubahan prospek: `kind` (created, status, note, assigned, booked, booking_expired, …), `from`, `to`, `note`, `actor_*`, `at` | lead_id+at |

Kolom baru di koleksi lama:

- `transactions`: `status` kini `active|on_hold|disputed|completed|cancelled|rejected|expired`; `booking_id`, `booking_code`, `booking_expires_at`, `payment_method`, `price_snapshot`, `unit_snapshot`, `attribution` (agent_id, agent_code, buyer_id, property_id, project_id, unit_id, referred_at, source, source_ref, evidence[], recorded_at, locked, version), `attribution_history[]`, `agreed_price`, `agreed_at`, `status_before_dispute`, `hold_reason`, `held_at`.
- `transaction_events`: `action`, `previous_status`, `new_status`, `description`, `evidence[]`, `related_document`, `source: web_app|admin_dashboard|system`. Tetap append-only.
- `projects`: `booking_terms`, `booking_hold_hours` (default 48 jam).
- `property_units.transaction_id` diisi saat unit dikunci.

Pemetaan nama di spesifikasi: `leads`, `transactions`, `transaction_events` memakai koleksi yang sudah ada.

### ERD (ringkas)

```mermaid
erDiagram
  users ||--o{ transactions : "buyer/agent/developer"
  projects ||--o{ property_units : has
  projects ||--o{ leads : receives
  leads ||--o{ lead_activities : logs
  leads ||--o{ lead_assignments : "assigned to"
  lead_sources ||--o{ leads : "source"
  property_units ||--o{ booking_items : "booked as"
  bookings ||--|{ booking_items : contains
  bookings ||--|| transactions : opens
  leads |o--o| transactions : "converts to"
  transactions ||--o{ transaction_participants : has
  transactions ||--o{ transaction_events : "timeline"
  transactions ||--o{ transaction_tasks : has
  transactions ||--o{ transaction_notes : has
  transactions ||--o{ transaction_disputes : has
  transactions ||--o{ payments : has
  transactions ||--o{ documents : has
  transactions ||--o{ appointments : has
  transactions ||--o| commissions : earns
  transaction_statuses ||--o{ transactions : "workflow (copied into flow[])"
```

Migrasi: tidak perlu skrip. Transaksi lama tanpa `booking_id`/`attribution` tetap terbaca; ruang transaksi menampilkan bagian booking dan atribusi kosong.
## Phase 4 (pembayaran, refund, komisi)

| Koleksi | Isi | Indeks penting |
|---|---|---|
| `payment_orders` | Satu percobaan bayar online untuk satu tagihan (`payment_id`). `order_id` = `<ref tagihan>-<acak>`, status `created/pending/paid/expired/failed/cancelled/amount_mismatch/refunded/partially_refunded`, `active_lock` | `order_id` unik, `id` unik, `{payment_id}` unik parsial bila `active_lock:true` (satu order aktif per tagihan) |
| `payment_transactions` | Catatan transaksi dari Midtrans (id Midtrans, metode, status, waktu) | `{provider, provider_txn_id}` unik |
| `payment_webhook_events` | Semua notifikasi masuk, tanda tangan valid/tidak, hasil proses | `dedupe_key` unik parsial (signature valid) |
| `payment_allocations` | Uang dari satu order dialokasikan ke satu tagihan | `payment_order_id` unik |
| `payment_refunds` | Pengajuan sampai selesai refund + riwayat | `id` unik, `transaction_id` |
| `payment_reconciliations` | Laporan rekonsiliasi (dicek, berubah, selisih, galat) | `at` |
| `invoices` | Ditambah `status` (`issued/paid/cancelled`) dan `events` (riwayat terbit/lunas/batal) | |
| `payments` (tagihan) | Ditambah `method: gateway_midtrans`, `gateway_order_id`, `refunded_amount` | |
| `commission_agreements` | Perjanjian komisi: `scope standard|agent`, `basis`, `rate`, `trigger`, `version`, `status active/proposed/declined/ended/superseded` | `{project_id, agent_id, status}` |
| `commissions` | Ditambah `agreement_id`, `agreement_version`, `basis`, `rate`, `trigger`, `base_value`, `paid_amount`, status `potential/eligible/approved/partially_paid/paid/cancelled` | |
| `commission_payouts` | Tiap pembayaran komisi (bertahap), bukti, konfirmasi agen | `commission_id` |

Aturan integritas: Huniaja tidak punya dompet atau rekening penampung. Uang Midtrans dicairkan Midtrans ke rekening pemilik akun Midtrans; transfer manual langsung ke rekening developer. Tagihan hanya `verified` lewat (1) status Midtrans yang sudah dicek ke API atau (2) verifikasi developer. Uang yang masuk untuk tagihan yang sudah lunas/dibatalkan ditandai `duplicate_payment` dan tidak dihitung.

## Phase 5: koleksi baru dan perubahan

| Koleksi | Isi |
|---|---|
| `documents` (diubah) | + `group`, `sha256`, `expires_at`, `checked_by_role`, `retention_deleted`. Status: `uploaded, under_review, approved, rejected, expired, revision_required` (lama `verified` dibaca sebagai `approved`) |
| `document_versions` (diubah) | + `sha256`, `encrypted`, `uploaded_by_role`, `note` |
| `document_access_logs` | Setiap unggah, unduh, pembuatan dan pembukaan tautan: dokumen, versi, aksi, pelaku, peran, IP, waktu |
| `document_approvals` | Setiap perubahan status dokumen: dari, ke, alasan, pelaku, peran, waktu, versi |
| `document_links` | Tautan sementara: `token_hash` (SHA-256), dokumen, versi, berlaku sampai, jumlah dibuka |
| `privacy_consents` | Persetujuan privasi per pengguna per transaksi: versi, waktu, IP, perangkat, `withdrawn_at` |
| `financing_applications` | Pengajuan KPR: bank, jenis, tanggal, no. referensi, status, verifikasi bank, survei, plafon, tenor, info bunga, alasan ditolak, `approval_doc_id` (SP3K) |
| `financing_status_events` | Linimasa KPR: dari, ke, catatan, bukti, pelaku, waktu |
| `legal_processes` | Satu baris per tahap legal per transaksi: penanggung jawab, status, tenggat, catatan bukti, `doc_ids`, selesai kapan/oleh siapa, riwayat |
| `contract_templates` | Template: pemilik (`huniaja` atau developer), jenis, isi, versi, riwayat isi, aktif |
| `contracts` | Kontrak per transaksi: jenis, status, `document_id`, versi (sumber template/unggah, SHA-256), persetujuan per pihak per versi, pengesahan, riwayat |
| `contract_signatures` | Permintaan tanda tangan: metode, penanda tangan, urutan, status, SHA-256 berkas saat diminta, bukti (nama diketik, IP, perangkat, waktu, atau pindaian) |
| `appointments` (diubah) | + `bank`, `required_docs`, `attendees` (status hadir per pihak), `evidence_doc_ids`, `evidence_note`, `history`. Status `done` lama dibaca `completed` |
| `handover_records` | Serah terima: status, daftar periksa, pelunasan (+alasan admin), kunci, konfirmasi pembeli, no. laporan, riwayat |
| `private_blobs` (diubah) | + `sha256`; bila `DOC_ENCRYPTION_KEY` diisi: `enc`, `iv`, `tag` (AES-256-GCM) |

Penghapusan transaksi (super admin) dan pembersihan akun tes ikut menghapus semua koleksi di atas.


## Fase 6: koleksi baru dan perubahan

| Koleksi | Isi |
|---|---|
| `audit_logs` (diubah) | + `seq` (nomor urut, unik), `prev_hash`, `hash` (SHA-256 dari isi catatan + hash sebelumnya), `source` (`api`/`system`). Catatan lama tanpa `seq` dihitung "legacy" |
| `notification_preferences` | `user_id` (unik), `email{kategori:bool}`, `whatsapp{kategori:bool}`, `updated_at` |
| `notification_deliveries` | `id, notification_id, user_id, channel, category, to, subject, status (queued/sent/failed/skipped), provider_id, error, attempts, created_at, sent_at` |
| `notifications` (diubah) | + `category` (opsional) |
| `automation_runs` | `key` (unik, kunci idempoten), `rule`, `transaction_id`, `at`, `recipients` |
| `automation_logs` | `id, rule, trigger (timer/manual), found, sent, already, errors, error, ms, at` |
| `settings` key `automation` | `enabled{rule:bool}` |

Indeks baru: `audit_logs.seq` (unik, parsial), `automation_runs.key` (unik), `automation_logs.at`, `notification_preferences.user_id` (unik), `notification_deliveries.created_at`, `notification_deliveries.user_id`. Dibuat otomatis saat server menyala; tidak perlu migrasi manual.

Pembersihan akun tes ikut menghapus preferensi, log pengiriman, notifikasi, dan `automation_runs` transaksinya. `audit_logs` tidak pernah dihapus.

## Fase 2 lanjutan: koleksi baru dan perubahan

| Koleksi | Isi |
|---|---|
| `projects` (diubah) | + `offer_type` (`sale`/`rent`, bawaan `sale`), `rent_period` (`bulan`/`tahun`), `province`, `district`. Proyek lama tanpa field ini dibaca sebagai "dijual"; tidak ada data yang ditulis ulang |
| `properties` (diubah) | + `offer_type`, `rent_period`, `province`, `district` (opsional, diisi admin) |
| `search_history` | `id, user_id, params` (query string bersih), `label, count, at` |
| `property_views` | `id, user_id, item_id, count, first_at, last_at` |
| `user_compare` | `user_id` (unik), `ids` (maks. 3), `updated_at` |
| `listing_reports` | `id, item_id, item_kind, item_title, item_url, developer_id, reason, reason_label, note, reporter_key` (internal, tidak dikirim ke admin), `reporter_id, reporter_name, reporter_email, status (open/reviewing/resolved/dismissed), resolution, handled_by, created_at, updated_at` |

Indeks baru: `search_history` (user_id+params unik, user_id+at), `property_views` (user_id+item_id unik, user_id+last_at), `user_compare.user_id` (unik), `listing_reports` (id unik, status+created_at, item_id+reporter_key+status), `projects` (province+city+district, offer_type). Dibuat otomatis saat server menyala.

Listing ganda tidak disimpan; dihitung saat admin membuka menu.

ERD tambahan (ringkas):

```
users 1──* search_history
users 1──* property_views *──1 projects | properties (item_id)
users 1──1 user_compare ──(ids)──> projects | properties
projects | properties 1──* listing_reports *──0..1 users (reporter_id)
```

Penghapusan akun dan pembersihan akun tes ikut menghapus `search_history`, `property_views`, `user_compare`; pembersihan akun tes juga menghapus laporan dari/terhadap akun tes.
