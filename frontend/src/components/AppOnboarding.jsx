import React, { useEffect, useRef, useState } from "react";
import { LOGO_WHITE, LOGO_WHITE_W, LOGO_WHITE_H } from "../mock";

/* Layar pembuka aplikasi (onboarding v3): 3 slide, hanya tampil saat aplikasi PWA yang sudah terpasang
   dibuka pertama kali (display-mode: standalone). Tidak tampil di website biasa.
   Sudah dilihat = localStorage "hj_onboarding_v3". Untuk pratinjau: tambahkan ?onboarding=1 di alamat.
   Gambar 3D dari 3dicons.co (CC0), diwarnai ulang ke palet Huniaja; sumber di frontend/ONBOARDING-CREDITS.md. */

const KEY = "hj_onboarding_v3";

const SLIDES = [
  {
    img: "/onboarding-1.webp",
    h: "Cari rumah baru langsung dari developer",
    p: <>Jelajahi proyek dari developer yang datanya diperiksa tim Huniaja, lengkap dengan tipe unit, harga, dan lokasi.</>,
  },
  {
    img: "/onboarding-2.webp",
    h: "Hitung cicilan dan urus KPR bersama tim Huniaja",
    p: (
      <>
        Simulasikan cicilan sebelum memilih unit. Tim Huniaja membantu menyiapkan berkas; <b className="font-bold text-[#101828]">keputusan kredit tetap di bank</b>.
      </>
    ),
  },
  {
    img: "/onboarding-3.webp",
    h: "Pantau proses sampai serah terima kunci",
    p: <>Booking, pembayaran langsung ke developer, dan jadwal serah terima tercatat rapi di akun Anda.</>,
  },
];

function shouldShow() {
  try {
    if (new URLSearchParams(window.location.search).get("onboarding") === "1") return true;
    if (window.location.pathname.startsWith("/admin")) return false;
    const standalone =
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
    if (!standalone) return false;
    return !window.localStorage.getItem(KEY);
  } catch (e) {
    return false;
  }
}

const Arrow = () => (
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

const GREEN_BTN = {
  background: "linear-gradient(145deg,#22C93A 0%,#00B512 55%,#009A0F 100%)",
  boxShadow: "0 10px 22px -6px rgba(0,181,18,.7), inset 0 2px 0 rgba(255,255,255,.35)",
};
// Lekukan di bawah kartu, tempat tombol bulat duduk.
const NOTCH = "radial-gradient(circle 47px at 50% 100%, transparent 46px, #000 47px)";

export default function AppOnboarding() {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const touch = useRef(null);
  const btn = useRef(null);

  useEffect(() => {
    if (shouldShow()) setOpen(true);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    SLIDES.forEach((s) => {
      const im = new Image();
      im.src = s.img;
    });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (open && btn.current) btn.current.focus({ preventScroll: true });
  }, [open, i]);

  if (!open) return null;

  const last = i === SLIDES.length - 1;
  const s = SLIDES[i];
  const finish = () => {
    try {
      window.localStorage.setItem(KEY, String(Date.now()));
    } catch (e) {
      /* penyimpanan penuh atau diblokir: tetap tutup */
    }
    setOpen(false);
  };
  const next = () => (last ? finish() : setI(i + 1));
  const onKey = (e) => {
    if (e.key === "ArrowRight") next();
    else if (e.key === "ArrowLeft" && i > 0) setI(i - 1);
    else if (e.key === "Escape") finish();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pengenalan aplikasi Huniaja"
      onKeyDown={onKey}
      onTouchStart={(e) => {
        touch.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touch.current == null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (dx < -40) next();
        else if (dx > 40 && i > 0) setI(i - 1);
      }}
      className="fixed inset-0 z-[1000] flex flex-col overflow-hidden text-[#101828] select-none"
      style={{ background: "radial-gradient(120% 70% at 80% 0%, #3C55FF 0%, #001DF3 45%, #0016C4 100%)" }}
    >
      <style>{`@keyframes hjOnbIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}.hj-onb-in{animation:hjOnbIn .4s ease-out both}@media (prefers-reduced-motion: reduce){.hj-onb-in{animation:none}}`}</style>

      {/* hiasan latar */}
      <span className="absolute rounded-full bg-white/[0.12] w-[120px] h-[120px] -left-10 top-[150px]" aria-hidden="true" />
      <span className="absolute rounded-full bg-white/[0.12] w-[26px] h-[26px] right-11 top-[120px]" aria-hidden="true" />
      <span
        className="absolute rounded-full border-2 border-white/[0.14] border-t-transparent border-r-transparent w-[520px] h-[520px] -right-[300px] -top-[180px] rotate-[-20deg]"
        aria-hidden="true"
      />

      {/* atas: logo + lewati */}
      <div className="relative z-10 flex items-center justify-between px-6 pt-[max(18px,env(safe-area-inset-top))] h-[calc(64px+env(safe-area-inset-top))]">
        <img src={LOGO_WHITE} alt="Huniaja" width={LOGO_WHITE_W} height={LOGO_WHITE_H} className="h-[26px] w-auto" />
        {!last && (
          <button type="button" onClick={finish} className="rounded-full bg-white/[0.14] px-3.5 py-2 text-[14px] font-semibold text-white/90 hover:bg-white/20">
            Lewati
          </button>
        )}
      </div>

      {/* gambar 3D */}
      <div className="relative z-[1] flex-1 min-h-0 flex items-center justify-center px-2">
        <span
          className="absolute left-1/2 top-1/2 w-[330px] h-[330px] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: "radial-gradient(circle, rgba(255,255,255,.28), rgba(255,255,255,0) 68%)" }}
          aria-hidden="true"
        />
        <img
          key={s.img}
          src={s.img}
          alt=""
          width="750"
          height="800"
          className="hj-onb-in relative w-full h-full max-w-[375px] max-h-[400px] object-contain"
          style={{ filter: "drop-shadow(0 18px 30px rgba(0,8,90,.35))" }}
        />
      </div>

      {/* kartu teks */}
      <div className="relative z-[2] mx-4 mb-[calc(44px+env(safe-area-inset-bottom))] max-w-[480px] sm:mx-auto sm:w-[480px]">
        <div
          className="rounded-[30px] bg-white px-[26px] pt-[30px] text-center min-h-[280px] shadow-[0_24px_40px_-24px_rgba(10,16,51,.45)]"
          style={last ? { paddingBottom: 26 } : { paddingBottom: 72, WebkitMask: NOTCH, mask: NOTCH }}
        >
          <div className="flex justify-center gap-1.5 mb-[18px]" aria-hidden="true">
            {SLIDES.map((_, k) => (
              <i key={k} className={`h-[7px] rounded-full transition-all ${k === i ? "w-6 bg-[#001DF3]" : "w-[7px] bg-[#D5DBFF]"}`} />
            ))}
          </div>
          <div key={i} className="hj-onb-in" aria-live="polite">
            <h1 className="text-[25px] leading-[1.22] font-extrabold tracking-[-0.02em] text-[#0A1033]">{s.h}</h1>
            <p className="mt-3 text-[14px] leading-[1.6] font-medium text-[#5B6476]">{s.p}</p>
            <p className="sr-only">
              Langkah {i + 1} dari {SLIDES.length}
            </p>
          </div>
          {last && (
            <button
              ref={btn}
              type="button"
              onClick={finish}
              className="mt-6 w-full h-14 rounded-full inline-flex items-center justify-center gap-2 text-white text-[16px] font-extrabold"
              style={GREEN_BTN}
            >
              Mulai sekarang <Arrow />
            </button>
          )}
        </div>
        {!last && (
          <button
            ref={btn}
            type="button"
            onClick={next}
            aria-label="Berikutnya"
            className="absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 w-[66px] h-[66px] rounded-full inline-flex items-center justify-center"
            style={GREEN_BTN}
          >
            <Arrow />
          </button>
        )}
      </div>
    </div>
  );
}
