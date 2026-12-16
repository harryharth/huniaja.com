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
- `app.js`: semua rute API.
- `greenpark_seed.json`: 14 listing Greenpark, dimasukkan otomatis kalau
  database masih kosong.
- `test.js`: tes lokal dengan database tiruan (`node test.js`, tanpa npm install).

## Variabel environment (diisi di hPanel, bukan di kode)

| Nama | Isi |
| --- | --- |
| `MONGO_URL` | alamat koneksi MongoDB Atlas (berisi password, jangan dibagikan) |
| `DB_NAME` | `huniaja` |
| `ADMIN_EMAIL` | email login admin |
| `ADMIN_PASSWORD` | password login admin |
| `CORS_ORIGINS` | alamat website yang boleh memakai API, dipisah koma |

## Cara update backend

1. Zip isi folder ini: `package.json`, `server.js`, `app.js`, `greenpark_seed.json`.
2. hPanel, lalu api.huniaja.com, lalu Penempatan, lalu Membangun ulang.
3. Pilih "Upload file baru", pilih zip-nya, lalu klik "Simpan dan deploy ulang".

Setelan build: Node 22.x, package manager npm, tanpa build command,
entry file `server.js`.

## Belum tersedia

- Login Google untuk pengunjung (dulu lewat layanan Emergent). Login email dan
  password tetap jalan.
- Chat AI: chat menjawab dari daftar FAQ bawaan.
