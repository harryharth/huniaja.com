import axios from "axios";

/* Shared helpers for the marketplace (public pages, user dashboards, admin). */

export const BACKEND = process.env.REACT_APP_BACKEND_URL || "";

// Signed-in visitors (pembeli, agen, developer) use the session cookie.
export const userApi = axios.create({ baseURL: `${BACKEND}/api`, withCredentials: true });
// Jawaban 401: mungkin sesi habis. AuthContext lalu memeriksa /auth/me; hanya bila sesi memang habis,
// pengguna dianggap keluar dan halaman privat mengarahkan ke /login?next=... (tidak ada perubahan bila sesi masih aktif).
userApi.interceptors.response.use(undefined, (err) => {
  if (err && err.response && err.response.status === 401 && typeof window !== "undefined") {
    window.dispatchEvent(new Event("huniaja:session-check"));
  }
  return Promise.reject(err);
});

export const rupiah = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");

export const shortRupiah = (n) => {
  const v = Number(n) || 0;
  if (v >= 1e12) return `Rp ${(v / 1e12).toLocaleString("id-ID", { maximumFractionDigits: 1 })} T`;
  if (v >= 1e9) return `Rp ${(v / 1e9).toLocaleString("id-ID", { maximumFractionDigits: 2 })} M`;
  if (v >= 1e6) return `Rp ${(v / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`;
  return rupiah(v);
};

export function fmtDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return "";
  return d.toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
}

export function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
}

export const ROLE_LABEL = { buyer: "Pembeli", agent: "Mitra", developer: "Developer", admin: "Admin Huniaja" };

export const USER_STATUS = {
  active: { label: "Terverifikasi", tone: "green" },
  pending: { label: "Menunggu verifikasi", tone: "amber" },
  rejected: { label: "Ditolak", tone: "red" },
  suspended: { label: "Dinonaktifkan", tone: "red" },
};

export const UNIT_STATUS = {
  available: { label: "Tersedia", tone: "green" },
  reserved: { label: "Dipesan", tone: "amber" },
  booked: { label: "Booked", tone: "blue" },
  sold: { label: "Terjual", tone: "slate" },
  unavailable: { label: "Tidak tersedia", tone: "slate" },
};

export const TX_STATUS = {
  active: { label: "Berjalan", tone: "blue" },
  completed: { label: "Selesai", tone: "green" },
  cancelled: { label: "Dibatalkan", tone: "red" },
  on_hold: { label: "Ditahan", tone: "amber" },
  disputed: { label: "Dalam sengketa", tone: "red" },
  rejected: { label: "Ditolak developer", tone: "red" },
  expired: { label: "Kedaluwarsa", tone: "slate" },
};

export const PAY_STATUS = {
  pending: { label: "Belum dibayar", tone: "amber" },
  submitted: { label: "Menunggu verifikasi", tone: "blue" },
  verified: { label: "Terverifikasi", tone: "green" },
  rejected: { label: "Ditolak", tone: "red" },
  cancelled: { label: "Dibatalkan", tone: "slate" },
};

export const DOC_STATUS = {
  not_uploaded: { label: "Belum diunggah", tone: "slate" },
  uploaded: { label: "Diunggah", tone: "amber" },
  under_review: { label: "Sedang diperiksa", tone: "blue" },
  approved: { label: "Disetujui", tone: "green" },
  verified: { label: "Terverifikasi", tone: "green" },
  rejected: { label: "Ditolak", tone: "red" },
  expired: { label: "Kedaluwarsa", tone: "red" },
  revision_required: { label: "Perlu revisi", tone: "amber" },
  pending: { label: "Menunggu diperiksa", tone: "amber" },
};

// Opens a private transaction document through a short-lived signed link (no token in the URL bar for long).
export async function openDocLink(api, txId, docId, v) {
  const w = window.open("", "_blank");
  try {
    const { data } = await api.post(`/tx/${txId}/documents/${docId}/link`, v ? { v } : {});
    const url = `${BACKEND}${data.url}`;
    if (w) w.location.href = url;
    else window.location.href = url;
  } catch (e) {
    if (w) w.close();
    throw new Error(errText(e, "Dokumen gagal dibuka."));
  }
}

export const LEAD_STATUS = {
  new: { label: "Baru", tone: "blue" },
  contacted: { label: "Sudah dihubungi", tone: "slate" },
  survey: { label: "Survei", tone: "slate" },
  negotiation: { label: "Negosiasi", tone: "amber" },
  booked: { label: "Booking", tone: "green" },
  lost: { label: "Tidak lanjut", tone: "red" },
};

export const COMMISSION_STATUS = {
  potential: { label: "Potensial", tone: "slate" },
  eligible: { label: "Syarat terpenuhi", tone: "amber" },
  approved: { label: "Disetujui", tone: "blue" },
  partially_paid: { label: "Dibayar sebagian", tone: "blue" },
  paid: { label: "Dibayar", tone: "green" },
  cancelled: { label: "Dibatalkan", tone: "red" },
};

export const PROJECT_VERIFY = {
  pending: { label: "Menunggu verifikasi", tone: "amber" },
  verified: { label: "Terverifikasi", tone: "green" },
  rejected: { label: "Ditolak", tone: "red" },
  suspended: { label: "Dinonaktifkan", tone: "red" },
};

export const TX_TYPES = [
  { value: "kpr", label: "KPR" },
  { value: "cash", label: "Cash / tunai" },
  { value: "land", label: "Tanah / kavling" },
  { value: "secondary", label: "Properti sekunder" },
  { value: "inhouse", label: "Cicilan developer (in-house)" },
];

export const fileUrl = (u) => (u && u.startsWith("/api/") ? `${BACKEND}${u}` : u || "");

export const errText = (e, fallback = "Terjadi kesalahan. Coba lagi.") => {
  const d = e && e.response && e.response.data && e.response.data.detail;
  if (typeof d === "string") return d;
  if (e && e.code === "ERR_NETWORK") return "Server tidak dapat dihubungi. Periksa koneksi lalu coba lagi.";
  return fallback;
};

// Opens a protected file (document, invoice) in a new tab using the caller's credentials.
export async function openProtected(api, path) {
  const w = window.open("", "_blank");
  try {
    const res = await api.get(path, { responseType: "blob" });
    const url = URL.createObjectURL(res.data);
    if (w) w.location.href = url;
    else window.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) {
    if (w) w.close();
    let msg = "File gagal dibuka.";
    try {
      const t = await e.response.data.text();
      msg = JSON.parse(t).detail || msg;
    } catch (_) {
      /* keep default */
    }
    throw new Error(msg);
  }
}

export async function uploadTo(api, path, file) {
  const fd = new FormData();
  fd.append("file", file);
  const { data } = await api.post(path, fd);
  return data;
}

// Referral code from ?ref=AG... is remembered for 30 days.
export function rememberRef() {
  try {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref && /^AG[0-9A-Fa-f]{6}$/.test(ref)) {
      localStorage.setItem("huniaja_ref", JSON.stringify({ code: ref.toUpperCase(), at: Date.now() }));
    }
    const saved = JSON.parse(localStorage.getItem("huniaja_ref") || "null");
    if (saved && Date.now() - saved.at < 30 * 86400000) return saved.code;
  } catch (e) {
    /* storage unavailable */
  }
  return "";
}

// Simple annuity installment.
export function installment(principal, yearlyRate, years) {
  const n = years * 12;
  const r = yearlyRate / 100 / 12;
  if (!principal || !n) return 0;
  if (!r) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}
