# Laporan Phase 4: Pembayaran, Invoice, Refund, Komisi

Gateway: **Midtrans** (Snap + Core API). Mode awal: **sandbox**. Produksi baru aktif bila `MIDTRANS_ENV=production` **dan** `PAYMENT_PRODUCTION_APPROVED=true`.

## 1. Arsitektur

```
Browser (pembeli)                    api.huniaja.com (Node)                         Midtrans
  │ Bayar online ───────────────▶ POST /tx/:id/payments/:pid/checkout
  │                                  ├─ kunci: satu order aktif per tagihan
  │                                  ├─ simpan payment_orders (pending) ───────▶ Snap /transactions
  │ ◀── redirect_url ─────────────── └─ X-Override-Notification = webhook URL ◀── token + redirect_url
  │ bayar di halaman Midtrans ─────────────────────────────────────────────────▶
  │                                  POST /payments/webhooks/midtrans ◀──────── notifikasi
  │                                  ├─ cek tanda tangan SHA512 (salah → 401, dicatat)
  │                                  ├─ dedupe (Midtrans mengirim ulang)
  │                                  ├─ GET /v2/{order}/status ────────────────▶ status asli
  │                                  └─ applyGatewayStatus (atomik)
  │                                       tagihan verified · alokasi · invoice paid
  │                                       timeline · notifikasi · cek syarat komisi
  │                                  Rekonsiliasi tiap 10 menit ───────────────▶ status order terbuka
```

File: `api/finance.js` (adapter Midtrans, order, webhook, rekonsiliasi, refund, perjanjian & pembayaran komisi, ringkasan keuangan). `api/marketplace.js` memanggilnya dari alur tagihan, booking, dan transaksi.

Adapter bisa diganti: semua logika memakai `gateway().adapter` dengan fungsi `createCharge`, `status`, `expire`, `refund`, `verifyNotification`, `normalize`. Gateway lain (Xendit, dll) cukup menambah adapter baru.

## 2. Keamanan dan integritas dana

- Kunci rahasia hanya di environment server; tidak pernah dikirim ke browser atau dicatat di log/audit.
- Webhook: tanda tangan diverifikasi dengan `timingSafeEqual`; isi notifikasi tidak dipercaya, status selalu diambil ulang dari API Midtrans.
- Idempotensi: kunci `Idempotency-Key` di checkout, indeks unik `order_id`, satu order aktif per tagihan, alokasi unik per order, webhook duplikat diabaikan, refund memakai `refund_key` = id refund.
- Order lunas tidak pernah turun status (kecuali refund). Nominal berbeda → `amount_mismatch`, tidak dihitung, admin diberi tahu.
- Uang masuk untuk tagihan yang sudah lunas/dibatalkan → `duplicate_payment`, tidak dihitung, admin & developer diminta refund.
- Huniaja tidak punya dompet/escrow. Tagihan transfer manual tetap ke rekening developer. Dana Midtrans dicairkan Midtrans ke rekening pemilik akun Midtrans (lihat catatan di bagian 7).
- Semua langkah tercatat di `audit_logs` dan timeline transaksi.

## 3. Diagram alur status

```
Tagihan:   pending ──(Midtrans lunas / developer verifikasi)──▶ verified ──(refund)──▶ verified + refunded_amount
              └──(dibatalkan)──▶ cancelled
Order:     created ▶ pending ▶ paid ▶ (partially_)refunded
                         ├▶ expired / failed / cancelled
                         └▶ amount_mismatch
Refund:    requested ▶ approved ▶ processing ▶ completed
               └▶ rejected / cancelled          └▶ failed
Komisi:    potential ▶ eligible ▶ approved ▶ partially_paid ▶ paid
               └──────────────▶ cancelled (sebelum ada pembayaran)
```

## 4. ERD ringkas

```
transactions 1─* payments(tagihan) 1─1 invoices
payments 1─* payment_orders 1─* payment_transactions
payment_orders 1─0..1 payment_allocations *─1 payments
payment_orders 1─* payment_webhook_events
payments 1─* payment_refunds
projects 1─* commission_agreements (standar berversi + khusus agen)
transactions *─1 commission_agreements (dikunci saat booking)
transactions 1─0..1 commissions 1─* commission_payouts
```

## 5. Hasil tes otomatis (lokal, `node test.js`)

**421 pemeriksaan lulus** (termasuk 65 baru untuk Phase 4), memakai Midtrans palsu di memori:

| Skenario | Hasil |
|---|---|
| Kunci rahasia di header Authorization, URL webhook dikirim per order, kunci tidak pernah ada di balasan | lulus |
| Checkout sama dua kali (kunci idempotensi sama / tanpa kunci) → satu order | lulus |
| Unggah bukti manual saat order online berjalan → ditolak | lulus |
| "Cek status" tanpa bayar → tetap belum lunas | lulus |
| Webhook tanda tangan salah → 401, dicatat, tidak ada perubahan | lulus |
| Webhook bertanda tangan benar tapi isinya "lunas" padahal API bilang pending → tidak lunas | lulus |
| Webhook lunas → tagihan verified, invoice paid, alokasi, transaksi gateway, timeline, notifikasi | lulus |
| Webhook yang sama dikirim ulang → tanpa efek ganda | lulus |
| Notifikasi "pending" terlambat setelah lunas → tetap lunas | lulus |
| Nominal tidak cocok → `amount_mismatch`, tidak dihitung | lulus |
| Order kedaluwarsa lewat rekonsiliasi → order baru bisa dibuat | lulus |
| Webhook hilang → rekonsiliasi menandai lunas | lulus |
| Midtrans tidak bisa dihubungi → 502, order ditutup rapi | lulus |
| Tagihan dibatalkan → order & invoice ikut batal; pembayaran terlambat ditandai perlu refund | lulus |
| Refund: agen tidak bisa; melebihi nominal ditolak; harus disetujui; konfirmasi wajib nomor referensi; nilai terbayar berkurang | lulus |
| Refund QRIS → lewat API Midtrans dengan `refund_key` | lulus |
| Ringkasan keuangan per peran; agen hanya persentase | lulus |
| Komisi 2% dari Rp500 jt = Rp10 jt; perjanjian dikunci saat booking walau developer mengubah jadi 3% | lulus |
| Syarat "pembayaran pertama" → eligible; sebelum syarat → tidak bisa disetujui | lulus |
| Pembayaran komisi bertahap Rp4 jt + Rp6 jt, konfirmasi agen, agen lain tidak bisa melihat | lulus |
| Perjanjian khusus agen (nominal tetap Rp7,5 jt) diusulkan → diterima agen → dipakai di booking berikutnya | lulus |

## 6. Uji sandbox Midtrans sungguhan (18 Des 2026, www.huniaja.com + api.huniaja.com)

Memakai akun tes tanpa kata sandi (developer, pembeli, agen), proyek "TES SISTEM - abaikan", unit Rp500 jt, komisi 2% dibayar setelah pembayaran pertama.

| Langkah | Hasil |
|---|---|
| Server membaca kunci sandbox, status gateway aktif (sandbox) | lulus (setelah perbaikan: kunci sandbox akun Midtrans baru tidak lagi berawalan `SB-`) |
| Checkout booking fee Rp1.000.000 → order dibuat di Midtrans, halaman Snap sandbox terbuka | lulus |
| Bayar lewat BCA VA di simulator Midtrans → webhook asli Midtrans masuk, tagihan lunas 0,3 detik kemudian | lulus |
| Invoice/kwitansi, timeline "dibayar lewat Midtrans", notifikasi | lulus |
| Komisi agen Rp10 jt otomatis "Syarat terpenuhi" setelah pembayaran pertama | lulus |
| Bayar tagihan kedua Rp250.000 lewat GoPay QRIS simulator → lunas otomatis | lulus |
| Refund QRIS Rp100.000 diproses lewat API refund Midtrans → selesai | lulus |
| Refund VA Rp200.000 lewat transfer manual (setujui → proses → konfirmasi dengan nomor referensi) | lulus |
| Nilai terbayar transaksi turun ke Rp950.000 | lulus |
| Agen tidak bisa mengajukan refund / menyetujui komisi; pembeli tidak bisa menyetujui refund | lulus |
| Rekonsiliasi manual oleh admin: 0 selisih, 0 galat | lulus |
| Komisi disetujui, dibayar sebagian Rp4 jt, agen konfirmasi diterima | lulus |
| Tampilan tab Pembayaran dan menu Keuangan dari akun pembeli | dicek, tampil benar |
| Data tes dihapus (3 akun, 1 transaksi, 1 proyek, order, refund) | lulus |

Catatan: akun Midtrans yang dipakai adalah milik Patnerku.com (mode sandbox). Notification URL di dashboard Midtrans tidak diubah; Huniaja mengirim alamat webhook-nya sendiri di setiap order (`X-Override-Notification`).

## 6b. Yang belum dites

- Tampilan di layar HP.
- Mode produksi Midtrans (sengaja dikunci).

## 7. Catatan bisnis yang perlu diputuskan sebelum produksi

Dengan satu akun Midtrans milik Huniaja, dana dari pembeli dicairkan Midtrans ke rekening Huniaja, lalu harus diteruskan ke developer. Itu berarti Huniaja ikut memegang dana. Pilihan yang aman sebelum produksi:
1. Tiap developer punya akun Midtrans sendiri (dana langsung ke developer), atau
2. Memakai fitur split/sub-account yang disediakan gateway, atau
3. Tetap transfer manual ke rekening developer untuk produksi, Midtrans hanya untuk biaya milik Huniaja.

Sandbox tidak memakai uang sungguhan, jadi keputusan ini bisa diambil setelah uji sandbox.
