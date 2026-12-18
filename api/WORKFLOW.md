# Huniaja: alur booking dan transaksi (Phase 3)

## 1. Booking sampai transaksi

```mermaid
sequenceDiagram
  actor P as Pembeli / Agen
  participant W as Website
  participant API as API Huniaja
  participant DB as MongoDB (transaksi database)
  P->>W: pilih proyek → unit
  W->>API: GET /api/units/:id/booking-quote
  API-->>W: harga, booking fee, syarat, batas waktu, metode bayar
  P->>W: pilih metode, setujui syarat, kirim
  W->>API: POST /api/tx
  API->>DB: mulai transaksi database
  DB->>DB: unit available → reserved (gagal bila sudah dikunci)
  DB->>DB: tulis bookings + booking_items + transactions (+ prospek booked)
  API->>DB: commit
  API-->>W: kode booking BK-…, kode transaksi HJ-…, batas waktu
  Note over API: pihak lain yang menekan bersamaan → 409 "unit baru saja dipesan"
```

## 2. Status booking

```mermaid
stateDiagram-v2
  [*] --> requested: booking dibuat (unit reserved)
  requested --> confirmed: developer konfirmasi sebelum batas waktu
  requested --> rejected: developer menolak (unit dilepas)
  requested --> expired: lewat batas waktu, oleh sistem (unit dilepas)
  requested --> cancelled: dibatalkan
  confirmed --> cancelled: transaksi dibatalkan (unit dilepas)
  confirmed --> [*]: transaksi selesai (unit sold)
```

Saat transaksi ditahan (`on_hold`) jam booking berhenti dan sisa waktunya dikembalikan ketika dilanjutkan.

## 3. Status transaksi (di samping tahap)

```mermaid
stateDiagram-v2
  [*] --> active
  active --> on_hold: tahan (developer/admin)
  on_hold --> active: lanjutkan
  active --> disputed: sengketa dibuka (pihak mana pun)
  on_hold --> disputed
  disputed --> active: semua sengketa ditutup (kembali ke status sebelumnya)
  active --> rejected: booking ditolak
  active --> expired: booking lewat waktu
  active --> cancelled
  on_hold --> cancelled
  active --> completed: tahap terakhir
  completed --> [*]
  cancelled --> [*]
  rejected --> [*]
  expired --> [*]
```

Hanya `active` yang bisa maju tahap, menerima tagihan, atau mengubah sub-status.

## 4. Tahap (20 tahap; mencakup 17 tahap di spesifikasi)

```mermaid
flowchart LR
  A[Pertanyaan masuk] --> B[Calon pembeli terdaftar] --> C[Agen ditunjuk] --> D[Pemilihan unit]
  D --> E[Pengajuan booking] --> F[Booking dikonfirmasi] --> G[Verifikasi data pembeli]
  G --> H[Pembayaran booking fee] --> I[Verifikasi pembayaran] --> J[Proses KPR di bank]
  J --> K[Persetujuan KPR / konfirmasi cash] --> L[Kelengkapan dokumen] --> M[Verifikasi legalitas]
  M --> N[PPJB] --> O[Penjadwalan akad] --> P[Akad selesai] --> Q[AJB / notaris]
  Q --> R[Pelunasan] --> S[Serah terima] --> T[Selesai]
```

Gerbang: keluar dari *Verifikasi pembayaran* butuh booking fee terverifikasi; *Akad selesai* butuh jadwal akad; *Serah terima* butuh lunas. Admin bisa melewati gerbang dengan catatan (tercatat).

### Alur per metode (bisa diubah super admin di `transaction_statuses`)

| Metode | Tahap yang dilewati (bawaan) |
|---|---|
| KPR | – |
| Cash | Proses KPR di bank |
| Tanah / kavling | Proses KPR di bank |
| Properti sekunder | PPJB |
| Cicilan developer (in-house) | Proses KPR di bank |

Tahap wajib di semua alur: Pengajuan booking, Booking dikonfirmasi, Selesai. Transaksi yang sudah berjalan tidak berubah alurnya.

## 5. Atribusi agen

```mermaid
flowchart TD
  S[Booking dibuat] --> A{Agen?}
  A -- agen membuat booking --> R[Catat atribusi: agent_booking]
  A -- dari prospek agen / referral --> R2[Catat atribusi: lead_referral / lead_agent / lead_assignment]
  A -- kode referral di link --> R3[Catat atribusi: referral_link]
  R & R2 & R3 --> L[Atribusi terkunci: agen, pembeli, properti, waktu referral, sumber, bukti]
  L --> D{Ada keberatan?}
  D -- tidak --> K[Komisi untuk agen tercatat]
  D -- ya --> X[Sengketa atribusi: transaksi disputed]
  X -- developer + agen tercatat setuju --> C[Atribusi versi baru + riwayat]
  X -- admin memutus --> C
  X -- admin menolak / ditarik --> L
  C --> K
```

Tidak ada rute untuk mengubah atribusi sepihak.
