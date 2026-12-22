import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Share, SquarePlus, X, RefreshCw } from "lucide-react";
import { useInstall, promptInstall, applyUpdate } from "../pwa";

const LABEL = "Install Aplikasi Huniaja";

/* Petunjuk pasang di iPhone/iPad: Safari tidak punya tombol install otomatis. */
function IosDialog({ onClose }) {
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
        aria-labelledby="hj-ios-title"
        className="w-full max-w-sm rounded-[24px] bg-white p-5 text-[#101828] shadow-[0_24px_60px_-20px_rgba(16,24,40,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="/icon-192.png" alt="" width="44" height="44" className="w-11 h-11 rounded-xl" />
            <h2 id="hj-ios-title" className="text-[17px] font-bold leading-snug">Pasang Huniaja di layar utama</h2>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="w-9 h-9 shrink-0 rounded-full border border-slate-200 flex items-center justify-center hover:border-[#001DF3]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <ol className="mt-4 space-y-3 text-[14px] leading-relaxed">
          <li className="flex gap-3">
            <span className="w-7 h-7 shrink-0 rounded-full bg-[#001DF3]/[0.08] text-[#001DF3] font-bold flex items-center justify-center">1</span>
            <span>
              Di Safari, ketuk tombol <b>Bagikan</b> <Share className="inline w-4 h-4 -mt-1 text-[#001DF3]" aria-label="ikon Bagikan" />.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="w-7 h-7 shrink-0 rounded-full bg-[#001DF3]/[0.08] text-[#001DF3] font-bold flex items-center justify-center">2</span>
            <span>
              Pilih <b>Tambah ke Layar Utama</b> <SquarePlus className="inline w-4 h-4 -mt-1 text-[#001DF3]" aria-hidden="true" />.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="w-7 h-7 shrink-0 rounded-full bg-[#001DF3]/[0.08] text-[#001DF3] font-bold flex items-center justify-center">3</span>
            <span>
              Ketuk <b>Tambah</b>. Ikon Huniaja akan muncul di layar utama.
            </span>
          </li>
        </ol>
        <p className="mt-4 text-[12px] text-slate-500 leading-relaxed">
          Ini aplikasi web dari situs huniaja.com, dipasang langsung dari browser. Tidak perlu mengunduh dari App Store.
        </p>
      </div>
    </div>
  );
}

const STYLES = {
  header:
    "h-10 px-3 xl:px-4 rounded-full border border-slate-300 text-[#101828] text-sm font-bold inline-flex items-center gap-2 hover:border-[#001DF3] hover:text-[#001DF3] transition",
  menu: "col-span-2 h-12 rounded-full bg-[#001DF3]/[0.08] text-[#001DF3] text-sm font-bold inline-flex items-center justify-center gap-2",
  footer:
    "inline-flex items-center gap-2 h-11 px-5 rounded-full border border-white/30 text-white text-sm font-semibold hover:bg-white hover:text-[#001DF3] transition",
};

/* Tombol tampil hanya kalau bisa dipasang (Chrome/Edge) atau di iPhone/iPad, dan belum terpasang. */
export function InstallButton({ variant = "header", className = "" }) {
  const { mode } = useInstall();
  const [ios, setIos] = useState(false);
  if (!mode) return null;
  const onClick = () => (mode === "ios" ? setIos(true) : promptInstall());
  return (
    <>
      <button type="button" onClick={onClick} className={`${STYLES[variant]} ${className}`} title={LABEL}>
        <Download className="w-4 h-4" aria-hidden="true" />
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
      {ios && createPortal(<IosDialog onClose={() => setIos(false)} />, document.body)}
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
