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

## 9. Pembayaran online & refund (Phase 4)

1. Developer membuat tagihan (booking fee, DP, cicilan DP, pelunasan, biaya lain). Invoice terbit.
2. Pembeli menekan **Bayar online** → server membuat order Midtrans Snap → pembeli memilih VA, QRIS, e-wallet, dll di halaman Midtrans.
3. Midtrans mengirim notifikasi ke `/api/payments/webhooks/midtrans`. Server memeriksa tanda tangan, lalu menanyakan status asli ke API Midtrans.
4. Bila lunas dan nominal cocok: tagihan `verified`, invoice `paid`, alokasi dicatat, timeline transaksi bertambah, developer & pembeli diberi notifikasi, syarat komisi dicek.
5. Notifikasi yang hilang ditangkap rekonsiliasi tiap 10 menit. Order yang lewat 24 jam menjadi `expired`; pembeli bisa membuat order baru.
6. Refund: diajukan → disetujui developer/admin → diproses (otomatis lewat Midtrans untuk kartu/QRIS/e-wallet, atau transfer manual) → dikonfirmasi dengan nomor referensi. Nilai terbayar transaksi berkurang.

## 10. Komisi (Phase 4)

`potential` (dicatat saat booking dikonfirmasi, memakai perjanjian yang dikunci saat booking) → `eligible` (syarat terjadi: booking dikonfirmasi / pembayaran pertama / DP lunas / akad / transaksi selesai) → `approved` (developer/admin) → `partially_paid` → `paid` (developer mencatat transfer, bisa bertahap) → agen mengonfirmasi atau melaporkan masalah. `cancelled` hanya sebelum ada pembayaran.

## Phase 5: alur dokumen, KPR, legal, akad, serah terima

**Dokumen:** Belum diunggah → Diunggah → Sedang diperiksa → Disetujui / Perlu revisi / Ditolak. Disetujui bisa menjadi Kedaluwarsa (otomatis saat tanggal berlaku lewat, atau manual dengan alasan). Unggah ulang = versi baru, kembali Diunggah.

**KPR:** Draf → Diajukan → Diperiksa bank ⇄ Survei → Disetujui (wajib SP3K) / Ditolak (wajib alasan). Dibatalkan bisa dari mana saja sebelum selesai. Status KPR transaksi mengikuti: ada yang disetujui = disetujui; ada yang berjalan = diproses; semua ditolak = ditolak.

**Legal:** 8 tahap berurutan (dokumen properti, identitas, sertifikat, persiapan PPJB, PPJB, persiapan AJB, AJB, selesai). Properti sekunder: tahap PPJB otomatis "tidak berlaku". Tiga tahap pemeriksaan menentukan status legalitas; tahap PPJB/AJB menggerakkan status kontrak (hanya maju).

**Kontrak:** Draf → Ditinjau → (Perlu revisi → Draf) → Disetujui → Proses tanda tangan → Ditandatangani. PPJB/AJB/addendum hanya bisa Disetujui setelah berkas final diunggah dan pengesahan notaris/PPAT dicatat. Draf dari template tidak bisa disahkan.

**Akad:** Terjadwal → (Dijadwal ulang) → Dikonfirmasi (semua pihak hadir) → Selesai (wajib bukti) / Dibatalkan (wajib alasan).

**Serah terima:** Persiapan → Dijadwalkan → Siap (pelunasan dikonfirmasi + kunci + semua poin beres) → Diterima pembeli. Pembeli bisa memberi catatan kekurangan; developer memperbaiki lalu pembeli konfirmasi lagi.


## Fase 6: pemantauan dan pengingat

**Kesehatan transaksi:** setiap transaksi berjalan diperiksa: sengketa, ditahan, tidak bergerak 14 hari, tagihan lewat jatuh tempo, dokumen kedaluwarsa atau ditolak, tahap legal lewat tenggat atau bermasalah, jadwal lewat belum ditutup, pihak belum/tidak bisa hadir, kekurangan unit saat serah terima, semua KPR ditolak. Tingkat: Tinggi, Sedang, Perlu dicek. Hanya tanda; orang yang memutuskan.

**Pengingat otomatis:** tagihan (3 hari sebelum dan saat lewat), dokumen (14 hari sebelum kedaluwarsa), jadwal (24 jam sebelum), konfirmasi kehadiran (3 hari sebelum), tahap legal lewat tenggat, transaksi diam 14 hari. Satu pengingat untuk satu hal hanya sekali. Super admin bisa mematikan aturan atau menjalankannya manual.

**Email:** pengguna memilih kategori di Notifikasi > Pengaturan notifikasi. Email dikirim di belakang layar; gagal kirim tidak membatalkan aksi dan tercatat di log pengiriman.

**Log aktivitas:** setiap catatan terkunci ke catatan sebelumnya. "Cek keutuhan" memberi tahu bila ada yang diubah, dihapus, atau disisipkan langsung di database.