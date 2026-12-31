import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Icon from "./Icon";

/* Ganti dashboard untuk akun owner (api: OWNER_EMAILS di hPanel, POST /api/auth/switch-role).
   Tampil hanya bila server mengirim user.roles berisi lebih dari satu peran, jadi pengguna biasa dan
   server lama tidak melihat apa pun. Owner juga mendapat grup Admin (Panel Admin, Live Desk, Master akun):
   server mengirim kode 6 digit ke email owner (POST /api/auth/owner/admin), lalu halaman /admin/login meminta kodenya.
   Dua bentuk (audit menu 1 Jan 2027, permintaan owner "lebih rapi dan clean"):
   - DashboardSwitcher: menu akun (avatar) dan drawer dashboard HP. Satu baris peran + satu baris Admin, tanpa deskripsi panjang.
   - RoleSegment: pemilih ringkas di atas sidebar dashboard desktop. Tidak membuka menu yang menimpa sidebar. */
const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const CHALLENGE_KEY = "huniaja_admin_challenge";
const NEXT_KEY = "huniaja_admin_next";

const SWITCH_ROLES = {
  buyer: { label: "Pembeli", icon: "home" },
  agent: { label: "Mitra", icon: "handshake" },
  developer: { label: "Developer", icon: "domain" },
};

const ADMIN_LINKS = [
  { next: "/admin/dashboard", label: "Panel Admin", icon: "verified_user" },
  { next: "/admin/live-desk", label: "Live Desk", icon: "support_agent" },
  { next: "/admin/dashboard?menu=account", label: "Master akun", icon: "family_restroom" },
];

export const switchErrText = (e) => {
  const d = e && e.response && e.response.data && e.response.data.detail;
  return typeof d === "string" ? d : "Gagal. Periksa koneksi lalu coba lagi.";
};

// Pindah peran DI TEMPAT (permintaan owner 1 Jan 2027: "ribet keluar masuk dashboard"). Server mencatat peran baru
// (users.role + audit log, izin tetap dicek di server), lalu data akun dimuat ulang lewat /auth/me dan aplikasi
// pindah ke /dashboard tanpa muat ulang halaman. DashboardPage memakai key=peran, jadi dashboard peran baru mulai bersih.
// Peran aktif tersimpan di server, jadi saat masuk lagi pengguna langsung mendapat dashboard peran terakhir.
// Tanpa refresh/navigate (pemanggil lama): jatuh ke muat ulang penuh seperti sebelumnya.
export async function switchToRole(user, role, opts = {}) {
  if (role !== user.role) await axios.post(`${API}/auth/switch-role`, { role }, { withCredentials: true });
  if (opts.refresh && opts.navigate) {
    await opts.refresh();
    opts.navigate("/dashboard");
    window.scrollTo(0, 0);
    return;
  }
  window.location.assign("/dashboard");
}

const go = (navigate, path) => (navigate ? navigate(path) : window.location.assign(path));

// Buka panel admin owner. Sesi admin (12 jam) yang masih berlaku langsung dipakai, tanpa kode lagi. Sesi diperiksa
// dulu ke server (GET /api/admin/me): sesi yang sudah habis tidak lagi melempar owner ke halaman password admin,
// tetapi langsung meminta kode baru ke email owner, lalu halaman /admin/login memintanya dan membuka `next`.
export async function openOwnerAdmin(next, navigate) {
  try {
    sessionStorage.setItem(NEXT_KEY, next);
  } catch (e) {
    /* mode privat */
  }
  const token = localStorage.getItem("huniaja_admin_token");
  if (token) {
    let valid = true;
    try {
      await axios.get(`${API}/admin/me`, { headers: { Authorization: `Bearer ${token}` } });
    } catch (e) {
      // Hanya 401 (sesi habis/dicabut) yang membuang token; galat jaringan tetap mencoba membuka panel.
      if (e && e.response && e.response.status === 401) valid = false;
    }
    if (valid) {
      go(navigate, next);
      return;
    }
    localStorage.removeItem("huniaja_admin_token");
  }
  const { data } = await axios.post(`${API}/auth/owner/admin`, {}, { withCredentials: true });
  if (data && data.challenge_id) {
    sessionStorage.setItem(CHALLENGE_KEY, JSON.stringify({ challenge_id: data.challenge_id, email_hint: data.email_hint || "" }));
  }
  go(navigate, "/admin/login");
}

// Logika bersama untuk pemilih ringkas (sidebar) dan menu avatar/drawer: satu klik, pindah di tempat.
function useSwitch() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  return {
    toRole: (user, role) => switchToRole(user, role, { refresh, navigate }),
    toAdmin: (next) => openOwnerAdmin(next, navigate),
  };
}

export const ownerRoles = (user) => ((user && user.roles) || []).filter((r) => SWITCH_ROLES[r]);

// Status sibuk + pesan galat bersama untuk kedua bentuk pemilih.
function useRun() {
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const run = async (key, fn) => {
    if (busy) return;
    setErr("");
    setBusy(key);
    try {
      await fn();
    } catch (e) {
      if (alive.current) setErr(switchErrText(e));
    }
    // Pindah di tempat: pemilih tetap tampil, jadi status sibuk harus dilepas lagi.
    if (alive.current) setBusy("");
  };
  return { busy, err, run };
}

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40";

const ErrNote = ({ err }) =>
  err ? (
    <p role="alert" className="mt-2 rounded-xl bg-red-50 px-2.5 py-2 text-[12px] font-semibold text-red-700">
      {err}
    </p>
  ) : null;

// Baris segmen peran: Pembeli | Mitra | Developer. Peran aktif berwarna putih di atas latar abu.
function Segment({ user, roles, busy, onPick, size = "md" }) {
  return (
    <div className="flex rounded-full bg-[#F2F4F7] p-1" role="group" aria-label="Ganti dashboard">
      {roles.map((r) => {
        const on = r === user.role;
        return (
          <button
            key={r}
            type="button"
            onClick={() => onPick(r)}
            disabled={!!busy}
            aria-pressed={on}
            className={`flex-1 min-w-0 ${size === "sm" ? "h-8 text-[12px]" : "h-9 text-[12.5px]"} rounded-full px-1 inline-flex items-center justify-center gap-1 font-bold whitespace-nowrap transition disabled:opacity-60 ${FOCUS} ${
              on ? "bg-white text-[#001DF3] shadow-[0_2px_8px_-3px_rgba(16,24,40,0.3)]" : "text-slate-600 hover:text-[#101828]"
            }`}
          >
            {busy === r && <Icon name="refresh" size={14} className="animate-spin" />}
            {SWITCH_ROLES[r].label}
          </button>
        );
      })}
    </div>
  );
}

// Pemilih ringkas di atas sidebar dashboard (desktop). Akun biasa: tidak tampil.
export function RoleSegment({ user }) {
  const { busy, err, run } = useRun();
  const sw = useSwitch();
  const roles = ownerRoles(user);
  if (roles.length < 2) return null;
  return (
    <div data-testid="role-segment">
      <Segment user={user} roles={roles} busy={busy} size="sm" onPick={(r) => r !== user.role && run(r, () => sw.toRole(user, r))} />
      <ErrNote err={err} />
    </div>
  );
}

export default function DashboardSwitcher({ user, onPick }) {
  const { busy, err, run } = useRun();
  const sw = useSwitch();
  const roles = ownerRoles(user);
  if (roles.length < 2) return null;

  // onPick menutup menu avatar / drawer sesudah pindah peran atau membuka Admin.
  const pick = (role) => {
    if (role === user.role) {
      if (onPick) onPick();
      return;
    }
    run(role, async () => {
      await sw.toRole(user, role);
      if (onPick) onPick();
    });
  };

  return (
    <div className="py-3 border-b border-slate-100 space-y-3" data-testid="dashboard-switcher">
      <div>
        <p className="mb-1.5 px-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">Ganti dashboard</p>
        <Segment user={user} roles={roles} busy={busy} onPick={pick} />
      </div>
      {user.owner && (
        <div>
          <p className="mb-1.5 px-2.5 flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
            Admin
            <span className="normal-case tracking-normal font-semibold text-slate-400">· kode email hanya bila sesi admin habis</span>
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {ADMIN_LINKS.map((a) => (
              <button
                key={a.next}
                type="button"
                onClick={() =>
                  run(a.next, async () => {
                    await sw.toAdmin(a.next);
                    if (onPick) onPick();
                  })
                }
                disabled={!!busy}
                className={`h-[54px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-[11.5px] font-bold whitespace-nowrap transition disabled:opacity-60 ${FOCUS} ${
                  a.next === "/admin/live-desk" ? "bg-[#00B512]/10 text-[#00862A] hover:bg-[#00B512]/[0.16]" : "bg-[#101828]/[0.06] text-[#101828] hover:bg-[#101828]/[0.1]"
                }`}
              >
                <Icon name={busy === a.next ? "refresh" : a.icon} size={18} className={busy === a.next ? "animate-spin" : ""} />
                {a.label}
              </button>
            ))}
          </div>
        </div>
      )}
      <ErrNote err={err} />
    </div>
  );
}
