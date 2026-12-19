# Laporan Fase 5: Dokumen, Pembiayaan (KPR) & Legal

Huniaja adalah platform pengelolaan dan pemantauan transaksi. Sistem ini **tidak** menggantikan notaris, PPAT, bank, atau pejabat berwenang:
- draf dari template selalu bertanda "DRAF, BUKAN DOKUMEN HUKUM FINAL";
- PPJB/AJB baru bisa berstatus "Disetujui" setelah berkas final diunggah dan pengesahan notaris/PPAT dicatat;
- persetujuan KPR hanya bisa dicatat dengan SP3K dari bank yang diunggah ke transaksi;
- tanda tangan elektronik tersertifikasi belum aktif (belum ada penyedia PSrE yang dihubungkan), dan layar menyebutnya terus terang.

## 1. Yang dibangun

| Bagian | Isi |
|---|---|
| Pusat dokumen | 20 kategori dalam 9 grup (identitas, developer, properti, pembayaran, pemesanan, KPR, legal & kontrak, serah terima, lainnya). Kategori yang wajib untuk jenis pembelian tampil "Belum diunggah" |
| Unggah | Isi file dicek (PDF/JPG/PNG/WebP asli, bukan sekadar nama), maks 8 MB, versi, sidik SHA-256, tanggal berlaku, pengunggah + peran + waktu |
| Buka/unduh | Lewat tautan sementara 5 menit (token disimpan sebagai hash), setiap akses dicatat |
| Verifikasi | 7 status: Belum diunggah, Diunggah, Sedang diperiksa, Disetujui, Ditolak, Kedaluwarsa, Perlu revisi. Setiap perubahan mencatat pelaku dan alasan |
| KPR | Pengajuan per bank: jenis, tanggal, no. referensi, verifikasi bank, survei, plafon, tenor, info bunga, alasan ditolak, linimasa |
| Legal | 8 tahap dengan penanggung jawab, status, tenggat (tanda "lewat tenggat"), bukti, dokumen terkait, waktu selesai. Bisa disesuaikan per jenis pembelian |
| Kontrak | Template ber-versi, kontrak ber-versi, tinjauan pembeli & developer, pengesahan notaris/PPAT, riwayat |
| Tanda tangan | Persetujuan elektronik di Huniaja, tanda tangan basah tercatat, slot tersertifikasi (PSrE). Urutan penanda tangan, cek keaslian berkas |
| Akad | Bank, notaris/PPAT, tempat, waktu, dokumen yang dibawa, konfirmasi hadir tiap pihak, 5 status, bukti pelaksanaan |
| Serah terima | Status AJB, konfirmasi pelunasan, jadwal, daftar periksa, foto kondisi, kunci, konfirmasi pembeli, laporan cetak |
| Keamanan | Hak akses ketat, enkripsi file (AES-256-GCM, siap diaktifkan), tautan sementara, log akses, cek isi file, retensi data, persetujuan privasi |

## 2. Alur dokumen

```mermaid
stateDiagram-v2
  [*] --> BelumDiunggah
  BelumDiunggah --> Diunggah: pihak berwenang unggah
  Diunggah --> SedangDiperiksa: developer/admin mulai periksa
  Diunggah --> Disetujui
  SedangDiperiksa --> Disetujui
  SedangDiperiksa --> PerluRevisi: alasan wajib
  SedangDiperiksa --> Ditolak: alasan wajib
  PerluRevisi --> Diunggah: versi baru
  Ditolak --> Diunggah: versi baru
  Disetujui --> Kedaluwarsa: tanggal berlaku lewat (otomatis) / manual + alasan
  Kedaluwarsa --> Diunggah: versi baru
```

## 3. Alur legal

```mermaid
flowchart LR
  A[1 Dokumen properti] --> B[2 Identitas para pihak] --> C[3 Sertifikat]
  C --> D[4 Persiapan PPJB] --> E[5 PPJB] --> F[6 Persiapan AJB] --> G[7 AJB] --> H[8 Legalitas selesai]
  C -. tiga tahap pertama .-> S{{Status legalitas: diperiksa / terverifikasi / ada masalah}}
  D -. hanya maju .-> K{{Status kontrak: PPJB diproses → PPJB ditandatangani → AJB diproses → AJB selesai}}
```
Properti sekunder: tahap 4–5 otomatis "Tidak berlaku". Tahap mana pun bisa ditandai "Tidak berlaku" dengan alasan. "Selesai" wajib bukti (catatan atau dokumen transaksi).

## 4. Alur KPR

```mermaid
stateDiagram-v2
  [*] --> Draf
  Draf --> Diajukan
  Diajukan --> DiperiksaBank
  Diajukan --> Survei
  DiperiksaBank --> Survei
  Survei --> DiperiksaBank
  DiperiksaBank --> Disetujui: wajib SP3K + plafon
  Survei --> Disetujui: wajib SP3K + plafon
  Diajukan --> Ditolak: alasan wajib
  DiperiksaBank --> Ditolak
  Survei --> Ditolak
  Draf --> Dibatalkan
  Diajukan --> Dibatalkan
  Disetujui --> Dibatalkan
```
Status KPR di transaksi mengikuti semua pengajuan: satu disetujui = disetujui; ada yang berjalan = diproses; semua ditolak = ditolak.

## 5. Perubahan database
Lihat `DATABASE.md` bagian Phase 5. Koleksi baru: `document_access_logs`, `document_approvals`, `document_links`, `privacy_consents`, `financing_applications`, `financing_status_events`, `legal_processes`, `contract_templates`, `contracts`, `contract_signatures`, `handover_records`. Diubah: `documents`, `document_versions`, `appointments`, `private_blobs`.

## 6. Matriks hak akses

| Tindakan | Pembeli | Agen | Developer | Admin |
|---|---|---|---|---|
| Lihat dokumen pribadi (KTP, NPWP, KK, slip gaji, dokumen KPR) | ya | **tidak** | ya | ya |
| Unggah dokumen pribadi | ya (setelah setuju privasi) | tidak | ya | ya |
| Unggah AJB, dokumen legal, dokumen developer/properti, foto unit | tidak | tidak | ya | ya |
| Periksa/setujui/tolak dokumen | tidak | tidak | ya | ya |
| Catat & perbarui pengajuan KPR | ya | tidak (lihat status saja, tanpa plafon/bunga/alasan) | ya | ya |
| Perbarui tahap legal | tidak | tidak | ya | ya |
| Kelola template kontrak | tidak | tidak | milik sendiri | semua |
| Buat/unggah/ajukan kontrak, catat pengesahan | tidak | tidak | ya | ya |
| Tinjau isi kontrak (setuju/revisi) | ya | tidak | ya | ya |
| Tanda tangan elektronik | sendiri | tidak | sendiri | tidak (catat tanda tangan basah saja) |
| Lihat bukti tanda tangan (IP, perangkat) | ya | tidak | ya | ya |
| Buat/ubah jadwal akad | tidak | tidak | ya | ya |
| Konfirmasi hadir | diri sendiri | diri sendiri | diri sendiri + bank/notaris | bank/notaris |
| Konfirmasi pelunasan | tidak | tidak | ya (tanpa sisa tagihan) | ya (boleh dengan alasan) |
| Terima unit | ya | tidak | tidak | tidak |
| Retensi data (hapus dokumen lama) | tidak | tidak | tidak | super admin |

## 7. Tanda tangan elektronik

| Metode | Status | Cara kerja | Kekuatan |
|---|---|---|---|
| Tersertifikasi (PSrE) | **Belum aktif** | Perlu kontrak dengan penyedia terdaftar Kominfo (contoh: Privy, VIDA, Peruri Sign, Digisign, TekenAja). Setelah dipilih: isi `SIGNATURE_PROVIDER` + kunci API, lalu adaptor dibuat dan diuji di sandbox penyedia | Tanda tangan elektronik tersertifikasi |
| Persetujuan elektronik di Huniaja | Aktif | Penanda tangan login, membuka berkas, mengetik nama, mencentang persetujuan. Dicatat: waktu, IP, perangkat, email akun, SHA-256 berkas | Tanda tangan elektronik **tidak** tersertifikasi; layar menyebut ini |
| Tanda tangan basah | Aktif | Ditandatangani langsung (mis. di depan notaris). Developer/admin mencatat dengan lampiran pindaian | Bukti pindaian |

Keaslian berkas: saat permintaan dibuat, SHA-256 berkas disimpan. Sebelum tiap tanda tangan, sidik dihitung ulang; bila berbeda, tanda tangan ditolak. Tombol "Cek keaslian berkas" membandingkan berkas sekarang dengan yang ditandatangani. Bila enkripsi aktif, perubahan berkas juga gagal di pemeriksaan GCM.

## 8. Keamanan
- **Hak akses**: dicek di server pada setiap rute; agen tidak bisa melihat, mengunduh, atau meminta tautan dokumen pribadi.
- **Isi file**: dicek dari byte awal (PDF/JPEG/PNG/WebP). File HTML/skrip ditolak. Draf HTML buatan sistem dikirim dengan CSP `default-src 'none'`.
- **Tautan sementara**: acak 256-bit, berlaku 5 menit, disimpan sebagai hash SHA-256, setiap pembukaan dicatat atas nama peminta.
- **Enkripsi**: AES-256-GCM untuk file baru bila `DOC_ENCRYPTION_KEY` diisi. **Saat ini belum diisi di server**, jadi file masih tersimpan tanpa enkripsi aplikasi (MongoDB Atlas sudah mengenkripsi disk). Bila diaktifkan, kunci wajib disimpan aman; kehilangan kunci = file terenkripsi tidak bisa dibuka.
- **Log akses**: `document_access_logs` + `audit_logs`.
- **Retensi**: dokumen pribadi transaksi batal/ditolak/kedaluwarsa boleh dihapus super admin setelah 365 hari (bisa diubah lewat `DOC_RETENTION_DAYS`). Transaksi berjalan/selesai tidak dihapus otomatis.
- **Persetujuan privasi**: pembeli wajib menyetujui sebelum mengunggah dokumen pribadi; bisa ditarik (unggahan pribadi baru ditolak, admin diberi tahu).

## 9. Hasil uji lokal (`node test.js`)
**533 pemeriksaan lulus** (sebelumnya 421; 112 pemeriksaan baru untuk Fase 5 dan penyesuaian). Yang diuji antara lain:
- pusat dokumen menampilkan dokumen wajib sebagai "Belum diunggah"; agen tidak melihat kategori pribadi;
- PDF palsu ditolak; pembeli tidak bisa unggah AJB; foto unit harus gambar;
- alur periksa → revisi → versi 2 → disetujui → kedaluwarsa, semuanya tercatat dengan pelaku;
- file tersimpan terenkripsi; tautan sementara membuka file asli; tautan kedaluwarsa/asal ditolak; token hanya tersimpan sebagai hash;
- unggah dokumen pribadi tanpa persetujuan privasi ditolak (428); setelah ditarik, ditolak lagi;
- KPR: draf tidak bisa loncat ke disetujui; disetujui tanpa SP3K ditolak; dengan dokumen non-SP3K ditolak; dengan SP3K berhasil dan status transaksi ikut; agen tidak melihat plafon/bunga; bank kedua ditolak tidak membatalkan persetujuan bank pertama;
- legal: pembeli tidak bisa mengubah; selesai tanpa bukti ditolak; bukti dari transaksi lain ditolak; tenggat lewat ditandai; status legalitas dan kontrak mengikuti;
- kontrak: draf template di-escape (tag script tidak lolos), bertanda DRAF, ber-CSP; PPJB menunggu pengesahan; draf template tidak bisa disahkan; versi baru mereset persetujuan; tanda tangan sebelum disetujui ditolak; PSrE 503;
- tanda tangan: urutan dipatuhi; tidak bisa menandatangani untuk orang lain; berkas diubah → tanda tangan ditolak dan cek keaslian gagal; dikembalikan → lulus; tanda tangan basah wajib pindaian;
- akad: peserta otomatis; tolak hadir wajib alasan; pembeli tidak bisa mengonfirmasi untuk bank; semua hadir → dikonfirmasi; jadwal ulang meminta konfirmasi ulang; selesai wajib bukti;
- serah terima: tidak bisa diterima sebelum pelunasan; sisa tagihan memblokir; hanya admin boleh dengan alasan; kunci wajib penerima; poin belum beres memblokir; catatan pembeli; diterima → laporan BAST-HJ;
- retensi: hanya super admin, hanya transaksi lama yang batal, butuh konfirmasi "HAPUS";
- hapus transaksi ikut menghapus semua data Fase 5.

## 10. Uji langsung di www.huniaja.com (19 Des 2026)
Akun tes "TES SISTEM - abaikan" (pembeli, developer, agen), proyek dan transaksi tes HJ-202612-69453E. Semua dihapus setelah uji (3 akun, 1 transaksi, 1 proyek; dicek: transaksi 404, tidak ada proyek tes tersisa).

| Uji | Hasil |
|---|---|
| Pusat dokumen: 7 grup, 15 dokumen wajib "Belum diunggah", perlu persetujuan privasi | Lulus |
| Unggah KTP tanpa persetujuan privasi → 428; setelah setuju → berhasil | Lulus |
| File HTML berlabel PDF ditolak; pembeli unggah AJB ditolak (403) | Lulus |
| Periksa → tolak tanpa alasan ditolak → setujui; riwayat status & akses tercatat; SHA-256 ada | Lulus |
| Tautan sementara membuka file asli (PNG utuh); token asal → 410; agen bukan pihak → 403; pembukaan tercatat | Lulus |
| KPR: draf langsung disetujui ditolak; disetujui tanpa SP3K ditolak; dengan SP3K berhasil; status KPR transaksi "approved" | Lulus |
| Legal: pembeli tidak bisa mengubah (403); selesai tanpa bukti ditolak; dengan catatan berhasil | Lulus |
| Template → kontrak → minta tanda tangan sebelum disetujui ditolak → ajukan → disetujui pembeli & developer | Lulus |
| PSrE → 503 dengan pesan jelas | Lulus |
| Tanda tangan: developer sebelum gilirannya ditolak; pembeli menandatangani untuk developer ditolak; keduanya tanda tangan → "Ditandatangani"; cek keaslian utuh | Lulus |
| Akad: tolak hadir tanpa alasan ditolak; pembeli konfirmasi untuk bank ditolak; 4 pihak hadir → selesai dengan bukti; status kontrak "akad selesai" | Lulus (keadaan akhir dicek) |
| Serah terima: pelunasan dengan alasan admin, kunci, 10 poin, catatan kekurangan lalu diterima → "Sudah diserahterimakan", nomor BAST-HJ | Lulus (keadaan akhir dicek; penolakan di tengah jalan tidak terbaca karena keluaran uji terpotong, sudah dicek di uji lokal) |
| Layar pembeli: tab Dokumen, KPR, Legal & kontrak, Akad & serah terima tampil dengan data | Lulus |
| Layar developer: menu Template kontrak; layar admin: menu Retensi dokumen | Lulus |

Temuan dan perbaikan: pembeli melihat email admin sebagai nama yang mengonfirmasi pelunasan. Diperbaiki: admin tanpa nama kini tampil sebagai "Admin Huniaja" (app.js), 533 uji lokal tetap lulus.

## 11. Yang belum dites / belum ada
- Tanda tangan elektronik tersertifikasi: belum ada penyedia, jadi belum bisa diuji. Kriteria "diuji jika sudah tersedia" belum berlaku.
- Integrasi resmi bank (status KPR otomatis dari bank): tidak ada; status dicatat manual dengan bukti.
- Enkripsi file di server produksi: kode siap, tetapi kunci belum dipasang.
- Tampilan di layar HP.
