import React, { useEffect, useRef, useState } from "react";
import { UserRound, Contact, Building2, ShieldCheck, LifeBuoy, Users, ChevronDown, Loader2, CheckCircle2, Mail } from "lucide-react";
import { userApi, errText } from "../lib/market";
import { switchToRole, openOwnerAdmin, switchErrText } from "./DashboardSwitcher";

/* Lencana peran di dashboard (Pembeli / Mitra / Developer).
   - Akun biasa: lencana statis seperti sebelumnya.
   - Akun owner (email di OWNER_EMAILS dan sudah diverifikasi, user.owner dari server): lencana bisa ditekan dan
     membuka pilihan Pembeli, Mitra, Developer, Panel Admin, Live Desk, dan Master akun. Logikanya sama dengan
     "Ganti dashboard" di menu akun (DashboardSwitcher).
   - Email owner belum diverifikasi (user.owner_pending): menu menjelaskan langkahnya, tidak diam saja. */
const BADGE_LABEL = { buyer: "Pembeli", agent: "Mitra", developer: "Developer", admin: "Admin" };

const MENU_DASHBOARDS = [
  { role: "buyer", label: "Pembeli", note: "Favorit dan pembelian", Icon: UserRound },
  { role: "agent", label: "Mitra", note: "Prospek dan komisi", Icon: Contact },
  { role: "developer", label: "Developer", note: "Proyek dan unit", Icon: Building2 },
];
const MENU_ADMIN = [
  { next: "/admin/dashboard", label: "Panel Admin", note: "Pengguna, transaksi, dan keuangan", Icon: ShieldCheck },
  { next: "/admin/live-desk", label: "Live Desk", note: "Chat pelanggan dan petugas CS", Icon: LifeBuoy },
  { next: "/admin/dashboard?menu=account", label: "Master akun", note: "Akun admin dan hak akses", Icon: Users },
];

export default function RoleSwitchBadge({ user, align = "right" }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [sent, setSent] = useState("");
  const wrap = useRef(null);
  const label = BADGE_LABEL[user.role] || user.role_label || user.role;
  const roles = (user.roles || []).filter((r) => MENU_DASHBOARDS.some((d) => d.role === r));
  const owner = !!user.owner && roles.length > 1;
  const pending = !owner && !!user.owner_pending;

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => wrap.current && !wrap.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("touchstart", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("touchstart", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!owner && !pending)
    return <span className="ml-1 mt-0.5 rounded-full bg-[#001DF3]/[0.08] px-2 py-0.5 text-[11px] font-bold text-[#001DF3]">{label}</span>;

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
  const sendVerify = async () => {
    if (busy) return;
    setErr("");
    setBusy("verify");
    try {
      const { data } = await userApi.post("/auth/email/send-verification");
      setSent(data && data.already ? "Email sudah terverifikasi. Muat ulang halaman." : `Link verifikasi dikirim ke ${user.email}. Buka link itu, lalu muat ulang halaman ini.`);
    } catch (e) {
      setErr(errText(e));
    }
    setBusy("");
  };

  const row = "w-full min-h-[52px] px-3 py-2 rounded-2xl flex items-center gap-3 text-left transition hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:bg-[#F2F4F7] disabled:opacity-60";
  const tile = (on) => `w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${on ? "bg-[#001DF3] text-white" : "bg-[#001DF3]/[0.08] text-[#001DF3]"}`;

  return (
    <span ref={wrap} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Peran aktif: ${label}. Ganti peran`}
        data-testid="role-switch-badge"
        className={`ml-1 inline-flex h-8 items-center gap-1 rounded-full pl-3 pr-2 text-[12px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40 ${open ? "bg-[#001DF3] text-white" : "bg-[#001DF3]/[0.08] text-[#001DF3] hover:bg-[#001DF3]/[0.14]"}`}
      >
        {label}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Ganti peran"
          data-testid="role-switch-menu"
          className={`absolute top-full mt-2 ${align === "left" ? "left-0" : "right-0"} z-[70] w-[300px] max-w-[calc(100vw-24px)] rounded-[22px] border border-slate-200/80 bg-white p-2 text-[#101828] shadow-[0_24px_48px_-20px_rgba(16,24,40,0.45)]`}
        >
          {pending ? (
            <div className="p-3">
              <span className="w-10 h-10 rounded-2xl bg-[#001DF3]/[0.08] text-[#001DF3] flex items-center justify-center"><Mail className="w-5 h-5" /></span>
              <p className="mt-3 text-[14.5px] font-bold">Akses owner belum aktif</p>
              <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
                Email akun ini belum diverifikasi. Setelah diverifikasi, Anda bisa pindah ke Pembeli, Mitra, Developer, Admin, dan Master akun dari lencana ini.
              </p>
              {sent ? (
                <p role="status" className="mt-3 flex items-start gap-1.5 text-[12.5px] font-semibold"><CheckCircle2 className="w-4 h-4 mt-px shrink-0 text-[#00B512]" />{sent}</p>
              ) : (
                <button type="button" onClick={sendVerify} disabled={!!busy} className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-[#001DF3] px-5 text-[13px] font-bold text-white hover:bg-[#0017C4] disabled:opacity-60">
                  {busy === "verify" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />} Kirim link verifikasi
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="px-3 pt-2 pb-1 text-[12px] font-semibold text-slate-500">Dashboard</p>
              {MENU_DASHBOARDS.filter((d) => roles.includes(d.role)).map((d) => {
                const on = d.role === user.role;
                return (
                  <button key={d.role} type="button" role="menuitemradio" aria-checked={on} disabled={!!busy} onClick={() => (on ? setOpen(false) : run(d.role, () => switchToRole(user, d.role)))} className={row}>
                    <span className={tile(on)}>{busy === d.role ? <Loader2 className="w-[18px] h-[18px] animate-spin" /> : <d.Icon className="w-[18px] h-[18px]" />}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[14px] font-semibold">{d.label}</span>
                      <span className="block text-[12px] text-slate-500 truncate">{d.note}</span>
                    </span>
                    {on && <span className="flex items-center gap-1 text-[11.5px] font-bold text-[#001DF3]"><CheckCircle2 className="w-4 h-4" />Aktif</span>}
                  </button>
                );
              })}
              <div className="my-1.5 h-px bg-slate-100" />
              <p className="px-3 pt-1 pb-1 text-[12px] font-semibold text-slate-500">Admin</p>
              {MENU_ADMIN.map((a) => (
                <button key={a.next} type="button" role="menuitem" disabled={!!busy} onClick={() => run(a.next, () => openOwnerAdmin(a.next))} className={row}>
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${a.next === "/admin/live-desk" ? "bg-[#00B512]/10 text-[#00862A]" : "bg-[#101828]/[0.07] text-[#101828]"}`}>
                    {busy === a.next ? <Loader2 className="w-[18px] h-[18px] animate-spin" /> : <a.Icon className="w-[18px] h-[18px]" />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-semibold">{a.label}</span>
                    <span className="block text-[12px] text-slate-500 truncate">{a.note}</span>
                  </span>
                </button>
              ))}
              <p className="px-3 pt-2 pb-1.5 text-[11.5px] leading-snug text-slate-500">Admin, Live Desk, dan Master akun meminta kode 6 angka yang dikirim ke email Anda.</p>
            </>
          )}
          {err && (
            <p role="alert" className="mx-1 mb-1 rounded-xl bg-red-50 px-3 py-2 text-[12.5px] font-semibold text-red-700">
              {err}
            </p>
          )}
        </div>
      )}
    </span>
  );
}
