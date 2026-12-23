import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Share, SquarePlus, X, RefreshCw } from "lucide-react";
import { useInstall, promptInstall, applyUpdate } from "../pwa";

const LABEL = "Install Aplikasi Huniaja";

const Step = ({ n, children }) => (
  <li className="flex gap-3">
    <span className="w-7 h-7 shrink-0 rounded-full bg-[#001DF3]/[0.08] text-[#001DF3] font-bold flex items-center justify-center">{n}</span>
    <span>{children}</span>
  </li>
);

/* Petunjuk pasang manual: iPhone/iPad (Safari tidak punya tombol install otomatis) atau browser lain
   yang tidak memunculkan dialog install. Tidak ada tautan unduhan atau APK. */
function GuideDialog({ ios, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[2147483001] flex items-end sm:items-center justify-center bg-[#101828]/50 p-3" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hj-install-title"
        className="w-full max-w-sm rounded-[24px] bg-white p-5 text-[#101828] shadow-[0_24px_60px_-20px_rgba(16,24,40,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/icon-192.png" alt="" width="44" height="44" className="w-11 h-11 rounded-xl" />
            <h2 id="hj-install-title" className="text-[17px] font-bold leading-snug">
              {ios ? "Pasang Huniaja di layar utama" : "Pasang aplikasi Huniaja"}
            </h2>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="w-9 h-9 shrink-0 rounded-full border border-slate-200 flex items-center justify-center hover:border-[#001DF3]">
            <X className="w-4 h-4" />
          </button>
        </div>
        {ios ? (
          <ol className="mt-4 space-y-3 text-[14px] leading-relaxed">
            <Step n="1">
              Di Safari, ketuk tombol <b>Bagikan</b> <Share className="inline w-4 h-4 -mt-1 text-[#001DF3]" aria-label="ikon Bagikan" />.
            </Step>
            <Step n="2">
              Pilih <b>Tambah ke Layar Utama</b> <SquarePlus className="inline w-4 h-4 -mt-1 text-[#001DF3]" aria-hidden="true" />.
            </Step>
            <Step n="3">Ketuk <b>Tambah</b>. Ikon Huniaja akan muncul di layar utama.</Step>
          </ol>
        ) : (
          <ol className="mt-4 space-y-3 text-[14px] leading-relaxed">
            <Step n="1">
              Di <b>Chrome</b> atau <b>Edge</b>, buka menu browser <b>⋮</b> lalu pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.
            </Step>
            <Step n="2">
              Di <b>Samsung Internet</b>: menu <b>☰</b> → <b>Tambahkan halaman ke</b> → <b>Layar utama</b>.
            </Step>
            <Step n="3">
              Kalau pilihan itu tidak ada (misalnya di Firefox atau di dalam aplikasi lain), buka <b>www.huniaja.com</b> di Chrome atau Edge. Situs tetap bisa dipakai langsung dari browser.
            </Step>
          </ol>
        )}
        <p className="mt-4 text-[12px] text-slate-500 leading-relaxed">
          Ini aplikasi web dari situs huniaja.com, dipasang langsung dari browser, tanpa unduhan dari toko aplikasi.
          {ios && " Setelah terpasang, masuk (login) sekali lagi di aplikasi Huniaja."}
        </p>
      </div>
    </div>
  );
}
const STYLES = {
  header:
    "h-9 px-3.5 rounded-full border border-slate-200 bg-white text-[#101828] text-[13px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.04] transition",
  menu: "col-span-2 h-12 rounded-full bg-[#001DF3]/[0.08] text-[#001DF3] text-sm font-bold inline-flex items-center justify-center gap-2",
  footer:
    "inline-flex items-center gap-2 h-11 text-white/85 text-sm font-semibold whitespace-nowrap underline-offset-4 hover:text-white hover:underline transition",
};

/* Tombol disembunyikan kalau Huniaja sudah terpasang (dibuka sebagai aplikasi). */
export function InstallButton({ variant = "header", className = "" }) {
  const { mode } = useInstall();
  const [guide, setGuide] = useState(false);
  if (!mode) return null;
  const onClick = () => (mode === "prompt" ? promptInstall() : setGuide(true));
  return (
    <>
      <button type="button" onClick={onClick} className={`${STYLES[variant]} ${className}`} title={LABEL}>
        <Download className={variant === "header" ? "w-3.5 h-3.5 text-[#001DF3]" : "w-4 h-4"} aria-hidden="true" />
        {variant === "header" ? (
          <>
            <span className="hidden xl:inline">{LABEL}</span>
            <span className="xl:hidden">Install Aplikasi</span>
          </>
        ) : (
          LABEL
        )}
      </button>
      {/* Portal ke body: header memakai backdrop-blur, yang membuat posisi fixed di dalamnya ikut terkurung. */}
      {guide && createPortal(<GuideDialog ios={mode === "ios"} onClose={() => setGuide(false)} />, document.body)}
    </>
  );
}

/* Pemberitahuan versi baru: muncul setelah deploy baru, pengguna memilih kapan memuat ulang. */
export function UpdateToast() {
  const { updateReady } = useInstall();
  const [hidden, setHidden] = useState(false);
  if (!updateReady || hidden) return null;
  return (
    <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-24 md:bottom-6 z-[2147483000] w-[calc(100%-24px)] max-w-md">
      <div className="flex items-center gap-3 rounded-2xl bg-[#101828] text-white px-4 py-3 shadow-[0_20px_50px_-20px_rgba(16,24,40,0.6)]">
        <RefreshCw className="w-5 h-5 shrink-0 text-[#00B512]" aria-hidden="true" />
        <span className="text-[14px] font-semibold flex-1">Versi baru Huniaja tersedia.</span>
        <button onClick={applyUpdate} className="h-9 px-4 rounded-full bg-[#00B512] text-white text-sm font-bold hover:bg-[#009E0F]">
          Muat ulang
        </button>
        <button onClick={() => setHidden(true)} aria-label="Nanti saja" className="w-8 h-8 rounded-full text-white/70 hover:text-white flex items-center justify-center">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
