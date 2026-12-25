# Huniaja API (Node.js)

Backend untuk website Huniaja. Berjalan di Hostinger (Web Apps, paket Business)
di alamat **https://api.huniaja.com**, dengan database MongoDB Atlas.

Rute dan respons sama dengan backend Python lama di `backend/`, jadi frontend
tidak perlu diubah. Frontend membaca alamat ini dari variabel Vercel
`REACT_APP_BACKEND_URL`.

## File

- `server.js`: file utama. Langsung menyala (Hostinger mewajibkan server
  siap dalam 3 detik), lalu menyambung ke database di belakang dan mencoba lagi
  setiap 15 detik kalau gagal.
- `app.js`: rute website lama, login, admin, dan pengguna.
- `marketplace.js`: marketplace (proyek, unit, prospek, transaksi, pembayaran,
  dokumen, komisi, notifikasi, pesan, pengaduan, analitik, log aktivitas).
- `API.md` dan `DATABASE.md`: dokumentasi rute dan isi database.
- `greenpark_seed.json`: 14 listing Greenpark, dimasukkan otomatis kalau
  database masih kosong.
- `test.js`: tes lokal dengan database tiruan (`node test.js`, tanpa npm install).

## Variabel environment (diisi di hPanel, bukan di kode)

| Nama | Isi |
| --- | --- |
| `MONGO_URL` | alamat koneksi MongoDB Atlas (berisi password, jangan dibagikan) |
| `DB_NAME` | `huniaja` |
| `ADMIN_EMAIL` | email login admin pertama |
| `ADMIN_PASSWORD` | password awal admin pertama |
| `ADMIN_PASSWORD_RESET` | isi `true` hanya kalau lupa password (lihat di bawah), lalu hapus lagi |
| `CORS_ORIGINS` | alamat website yang boleh memakai API, dipisah koma |
| `CORS_PREVIEW_PATTERN` | opsional. Bawaan: semua link preview Vercel proyek ini boleh. Isi kosong untuk menutup |
| `TRUST_PROXY_HOPS` | opsional. Jumlah proxy Hostinger di depan server, dipakai untuk membaca IP pengunjung pada batas laju. Kosong = cara lama. Lihat baris "Alamat IP pengunjung" di dashboard admin, Kesehatan sistem. |
| `ADMIN_LOGIN_CODE` | opsional, hanya untuk darurat. Isi `off` untuk mematikan sementara kode login admin (misalnya bila layanan email bermasalah dan tidak ada perangkat admin yang diingat). Kosongkan lagi setelah email normal. Selama `EMAIL_API_KEY`/`EMAIL_FROM` kosong, kode login admin dan syarat verifikasi email otomatis tidak dipakai. |

## Admin dan password

- Admin lain ditambah dan dihapus dari dashboard (menu Akun admin).
- Setelah password diganti dari dashboard, `ADMIN_PASSWORD` tidak lagi menimpanya
  saat server menyala ulang.
- Lupa password: isi `ADMIN_PASSWORD` dengan password baru, tambahkan
  `ADMIN_PASSWORD_RESET=true`, deploy ulang, masuk, lalu hapus
  `ADMIN_PASSWORD_RESET` dan deploy ulang lagi.

## Isi halaman

Teks halaman yang diubah dari dashboard disimpan di koleksi `site_content`
(satu dokumen per halaman). Kalau kosong, website memakai teks bawaannya.

## Cara update backend

1. Zip isi folder ini: `package.json`, `server.js`, `app.js`, `marketplace.js`, `greenpark_seed.json`.
2. hPanel, lalu api.huniaja.com, lalu Penempatan, lalu Membangun ulang.
3. Pilih "Upload file baru", pilih zip-nya, lalu klik "Simpan dan deploy ulang".

Setelan build: Node 22.x, package manager npm, tanpa build command,
entry file `server.js`.

## Belum tersedia

- Payment gateway, tanda tangan elektronik, email transaksi, dan WhatsApp
  Business API (perlu akun milik Huniaja; lihat `DATABASE.md`).
- Backup otomatis database (Atlas paket gratis tidak punya backup).

- Login Google untuk pengunjung (dulu lewat layanan Emergent). Login email dan
  password tetap jalan.
- Chat AI: chat menjawab dari daftar FAQ bawaan.
