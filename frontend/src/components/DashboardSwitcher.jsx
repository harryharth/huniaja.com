import React, { useState } from "react";
import axios from "axios";
import Icon from "./Icon";

/* Ganti dashboard untuk akun owner (api: OWNER_EMAILS di hPanel, POST /api/auth/switch-role).
   Tampil hanya bila server mengirim user.roles berisi lebih dari satu peran, jadi pengguna biasa dan
   server lama tidak melihat apa pun. Owner juga mendapat tombol Panel Admin dan Live Desk: server mengirim
   kode 6 digit ke email owner (POST /api/auth/owner/admin), lalu halaman /admin/login meminta kodenya.
   Logika pindah peran dan buka panel admin juga dipakai lencana peran di halaman Profil (RoleSwitchBadge). */
const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const CHALLENGE_KEY = "huniaja_admin_challenge";
const NEXT_KEY = "huniaja_admin_next";

const SWITCH_ROLES = {
  buyer: { label: "Pembeli", icon: "home" },
  agent: { label: "Mitra", icon: "handshake" },
  developer: { label: "Developer", icon: "domain" },
};

export const switchErrText = (e) => {
  const d = e && e.response && e.response.data && e.response.data.detail;
  return typeof d === "string" ? d : "Gagal. Periksa koneksi lalu coba lagi.";
};

// Pindah ke dashboard peran lain lalu muat ulang penuh: menu, data, dan cache tiap dashboard ikut berganti.
export async function switchToRole(user, role) {
  if (role !== user.role) await axios.post(`${API}/auth/switch-role`, { role }, { withCredentials: true });
  window.location.assign("/dashboard");
}

// Buka panel admin owner. Sesi admin yang masih ada langsung dipakai; kalau belum ada, server mengirim
// kode ke email owner dan halaman /admin/login memintanya, lalu membuka `next`.
export async function openOwnerAdmin(next) {
  try {
    sessionStorage.setItem(NEXT_KEY, next);
  } catch (e) {
    /* mode privat */
  }
  if (localStorage.getItem("huniaja_admin_token")) {
    window.location.assign(next);
    return;
  }
  const { data } = await axios.post(`${API}/auth/owner/admin`, {}, { withCredentials: true });
  if (data && data.challenge_id) {
    sessionStorage.setItem(CHALLENGE_KEY, JSON.stringify({ challenge_id: data.challenge_id, email_hint: data.email_hint || "" }));
  }
  window.location.assign("/admin/login");
}

export default function DashboardSwitcher({ user, onPick }) {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const roles = ((user && user.roles) || []).filter((r) => SWITCH_ROLES[r]);
  if (roles.length < 2) return null;

  const run = async (key, fn) => {
    if (busy) return;
    setErr("");
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      setErr(switchErrText(e));
      setBusy("");
    }
  };
  const pick = (role) => {
    if (role === user.role && onPick) onPick();
    run(role, () => switchToRole(user, role));
  };
  const openAdmin = (next) => run(next, () => openOwnerAdmin(next));

  const btn =
    "relative flex items-center justify-center gap-1.5 rounded-xl text-[12px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40 disabled:opacity-60";

  return (
    <div className="py-3 border-b border-slate-100" data-testid="dashboard-switcher">
      <p className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Ganti dashboard</p>
      <div className="grid grid-cols-3 gap-1.5 px-1" role="group" aria-label="Ganti dashboard">
        {roles.map((r) => {
          const on = r === user.role;
          return (
            <button
              key={r}
              type="button"
              onClick={() => pick(r)}
              disabled={!!busy}
              aria-pressed={on}
              className={`${btn} h-[60px] flex-col gap-1 ${on ? "bg-[#001DF3] text-white shadow-[0_8px_18px_-10px_rgba(0,29,243,0.8)]" : "bg-[#001DF3]/[0.06] text-[#101828] hover:bg-[#001DF3]/[0.12]"}`}
            >
              <Icon name={busy === r ? "refresh" : SWITCH_ROLES[r].icon} size={20} className={busy === r ? "animate-spin" : on ? "" : "text-[#001DF3]"} />
              {SWITCH_ROLES[r].label}
              {on && <span className="sr-only">(aktif)</span>}
            </button>
          );
        })}
      </div>
      {user.owner && (
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 px-1">
          <button type="button" onClick={() => openAdmin("/admin/dashboard")} disabled={!!busy} className={`${btn} h-11 bg-[#101828] text-white hover:bg-[#001DF3]`}>
            <Icon name={busy === "/admin/dashboard" ? "refresh" : "verified_user"} size={18} className={busy === "/admin/dashboard" ? "animate-spin" : ""} />
            Panel Admin
          </button>
          <button type="button" onClick={() => openAdmin("/admin/live-desk")} disabled={!!busy} className={`${btn} h-11 bg-[#00B512] text-white hover:bg-[#009e0f]`}>
            <Icon name={busy === "/admin/live-desk" ? "refresh" : "support_agent"} size={18} className={busy === "/admin/live-desk" ? "animate-spin" : ""} />
            Live Desk
          </button>
        </div>
      )}
      {user.owner && <p className="mt-2 px-2.5 text-[11.5px] leading-snug text-slate-500">Panel Admin dan Live Desk meminta kode 6 angka yang dikirim ke email Anda.</p>}
      {err && (
        <p role="alert" className="mt-2 mx-1 rounded-xl bg-red-50 px-2.5 py-2 text-[12px] font-semibold text-red-700">
          {err}
        </p>
      )}
    </div>
  );
}
