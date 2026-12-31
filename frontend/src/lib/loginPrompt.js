/* Ajakan masuk untuk pengunjung (audit navigasi 1 Jan 2027).
   Tombol hati (Favorit) dan Booking tetap tampil untuk pengunjung. Saat ditekan, muncul jendela
   "Masuk dulu" (components/LoginPrompt.jsx), bukan langsung pindah halaman. Setelah masuk/daftar,
   pengguna kembali ke halaman yang sama dan properti yang tadi ditekan hatinya otomatis disimpan. */

const FAV_KEY = "huniaja_fav_pending";
const MAX_AGE = 30 * 60 * 1000; // aksi tertunda berlaku 30 menit

// Tujuan "next" untuk /login: hanya alamat di situs ini (diawali satu "/"), bukan //domain-lain.
export const safeNext = (n, fallback = "/dashboard") =>
  typeof n === "string" && /^\/(?![/\\])/.test(n) ? n : fallback;

export const here = () =>
  typeof window === "undefined" ? "/" : window.location.pathname + window.location.search + window.location.hash;

export const loginUrl = (next, daftar = false) =>
  `/login?${daftar ? "daftar&" : ""}next=${encodeURIComponent(safeNext(next, "/"))}`;

/* Buka jendela ajakan masuk.
   kind: "favorite" | "booking" | "default"; fav: id properti/proyek yang hatinya ditekan. */
export function askLogin({ kind = "default", fav = "", next = here() } = {}) {
  if (fav) {
    try {
      sessionStorage.setItem(FAV_KEY, JSON.stringify({ id: String(fav), at: Date.now() }));
    } catch {
      /* mode privat: favorit tidak dilanjutkan otomatis */
    }
  }
  window.dispatchEvent(new CustomEvent("huniaja:login-prompt", { detail: { kind, next: safeNext(next, "/") } }));
}

export function cancelPendingFavorite() {
  try {
    sessionStorage.removeItem(FAV_KEY);
  } catch {
    /* abaikan */
  }
}

// Ambil (dan hapus) favorit yang tertunda; null bila tidak ada atau sudah kedaluwarsa.
export function takePendingFavorite() {
  let v = null;
  try {
    v = JSON.parse(sessionStorage.getItem(FAV_KEY) || "null");
    sessionStorage.removeItem(FAV_KEY);
  } catch {
    return null;
  }
  return v && v.id && Date.now() - v.at < MAX_AGE ? v.id : null;
}

// Daftar favorit berubah di luar komponen (mis. dilanjutkan setelah login): kartu dan halaman detail memuat ulang.
export const FAVORITES_CHANGED = "huniaja:favorites-changed";
export const announceFavorites = () => window.dispatchEvent(new Event(FAVORITES_CHANGED));
