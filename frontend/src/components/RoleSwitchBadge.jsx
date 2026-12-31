import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Loader2, CheckCircle2, Mail } from "lucide-react";
import { userApi, errText } from "../lib/market";

/* Lencana peran di dashboard (Pembeli / Mitra / Developer).
   - Akun biasa dan akun owner: lencana statis. Owner berganti peran lewat pemilih ringkas di atas sidebar
     (RoleSegment), drawer dashboard HP, atau menu avatar (DashboardSwitcher). Audit menu 1 Jan 2027: menu
     melayang yang dulu dibuka lencana ini menimpa sidebar, jadi dihapus.
   - Email owner belum diverifikasi (user.owner_pending): lencana bisa ditekan dan menjelaskan langkahnya. */
const BADGE_LABEL = { buyer: "Pembeli", agent: "Mitra", developer: "Developer", admin: "Admin" };

export default function RoleSwitchBadge({ user, align = "right" }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [sent, setSent] = useState("");
  const wrap = useRef(null);
  const label = BADGE_LABEL[user.role] || user.role_label || user.role;
  const pending = !user.owner && !!user.owner_pending;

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

  if (!pending) return <span className="ml-1 mt-0.5 rounded-full bg-[#001DF3]/[0.08] px-2 py-0.5 text-[11px] font-bold text-[#001DF3]">{label}</span>;

  const sendVerify = async () => {
    if (busy) return;
    setErr("");
    setBusy(true);
    try {
      const { data } = await userApi.post("/auth/email/send-verification");
      setSent(data && data.already ? "Email sudah terverifikasi. Muat ulang halaman." : `Link verifikasi dikirim ke ${user.email}. Buka link itu, lalu muat ulang halaman ini.`);
    } catch (e) {
      setErr(errText(e));
    }
    setBusy(false);
  };

  return (
    <span ref={wrap} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Peran aktif: ${label}. Akses owner`}
        data-testid="role-switch-badge"
        className={`ml-1 inline-flex h-8 items-center gap-1 rounded-full pl-3 pr-2 text-[12px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40 ${open ? "bg-[#001DF3] text-white" : "bg-[#001DF3]/[0.08] text-[#001DF3] hover:bg-[#001DF3]/[0.14]"}`}
      >
        {label}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Akses owner"
          data-testid="role-switch-menu"
          className={`absolute top-full mt-2 ${align === "left" ? "left-0" : "right-0"} z-[70] w-[260px] max-w-[calc(100vw-24px)] rounded-[22px] border border-slate-200/80 bg-white p-3 text-[#101828] shadow-[0_24px_48px_-20px_rgba(16,24,40,0.45)]`}
        >
          <span className="w-10 h-10 rounded-2xl bg-[#001DF3]/[0.08] text-[#001DF3] flex items-center justify-center"><Mail className="w-5 h-5" /></span>
          <p className="mt-3 text-[14.5px] font-bold">Akses owner belum aktif</p>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-600">Verifikasi email akun ini dulu. Setelah itu pilihan ganti dashboard dan Admin muncul di menu akun.</p>
          {sent ? (
            <p role="status" className="mt-3 flex items-start gap-1.5 text-[12.5px] font-semibold"><CheckCircle2 className="w-4 h-4 mt-px shrink-0 text-[#00B512]" />{sent}</p>
          ) : (
            <button type="button" onClick={sendVerify} disabled={busy} className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-[#001DF3] px-5 text-[13px] font-bold text-white hover:bg-[#0017C4] disabled:opacity-60">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4" />} Kirim link verifikasi
            </button>
          )}
          {err && (
            <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-[12.5px] font-semibold text-red-700">
              {err}
            </p>
          )}
        </div>
      )}
    </span>
  );
}
