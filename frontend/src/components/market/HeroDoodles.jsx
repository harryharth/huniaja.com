import React, { useEffect, useRef, useState } from "react";

/* Hiasan kecil di dalam kartu banner beranda (gaya gambar awal: matahari kuning, daun hijau, bintang, awan putih).
   Doodle besar di kiri-kanan banner sudah dihapus atas permintaan owner.
   - BannerDeco dipasang di setiap slide, jadi ikut berganti bersama slide.
   - Diletakkan di lapisan paling bawah slide (sebelum teks dan foto) dan di area kosong (pojok/tepi),
     jadi tidak pernah menutup pill, judul, teks, tombol, foto, chip, atau kolom cari.
   - Desktop: matahari, awan, daun, 3 bintang. HP: awan, daun, 1 bintang.
   - Gerak mikro halus: matahari berputar pelan, daun bergoyang, bintang berkelip bergantian, awan bergeser pelan.
   - Hanya transform/opacity; dijeda saat tidak terlihat, saat tab tidak aktif, dan di slide yang tidak aktif.
   - aria-hidden, pointer-events: none; prefers-reduced-motion: statis.
   Komponen default (HeroDoodles) hanya memasang CSS sekali untuk semua slide. */

const CSS = `
.hjb{position:absolute;inset:0;pointer-events:none;user-select:none;z-index:0}
.hjb svg{position:absolute;overflow:visible}
.hjb *{transform-box:fill-box}
.hjb-sun{display:none;left:300px;top:8px;width:42px;height:42px}
.hjb-rays{transform-origin:center;animation:hjbSpin 40s linear infinite}
.hjb-cloud{right:24px;top:110px;width:40px;height:20px}
.hjb-cloud path{animation:hjbDrift 9s ease-in-out infinite alternate}
.hjb-leaf{left:12px;bottom:10px;width:30px;height:42px}
.hjb-leaf g{transform-origin:50% 100%;animation:hjbSway 4.6s ease-in-out infinite alternate}
.hjb-s1{right:138px;top:18px;width:12px;height:12px}
.hjb-s2,.hjb-s3{display:none}
.hjb-tw{transform-origin:center;animation:hjbTw 3.6s ease-in-out infinite}
.hjb-s2 .hjb-tw{animation-delay:1.2s}.hjb-s3 .hjb-tw{animation-delay:2.4s}
@media (min-width:1024px){
  .hjb-sun,.hjb-s2,.hjb-s3{display:block}
  .hjb-cloud{right:200px;top:16px;width:56px;height:28px}
  .hjb-leaf{left:16px;bottom:12px;width:40px;height:56px}
  .hjb-s1{right:64px;top:auto;bottom:22px;width:12px;height:12px}
  .hjb-s2{left:548px;bottom:58px;width:16px;height:16px}
  .hjb-s3{left:352px;top:44px;width:10px;height:10px}
}
.hjb:not(.hjb-live) *,[aria-hidden="true"] .hjb *{animation-play-state:paused!important}
@keyframes hjbSpin{to{transform:rotate(360deg)}}
@keyframes hjbDrift{from{transform:translateX(-6px)}to{transform:translateX(8px)}}
@keyframes hjbSway{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}
@keyframes hjbTw{0%,100%{opacity:.3;transform:scale(.65)}50%{opacity:1;transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.hjb *{animation:none!important}}
`;

const Y = "#FFC928";
const G = "#4ADE6A";
const STAR = "M0 -8C1 -2.2 2.2 -1 8 0C2.2 1 1 2.2 0 8C-1 2.2 -2.2 1 -8 0C-2.2 -1 -1 -2.2 0 -8Z";

export function BannerDeco() {
  const ref = useRef(null);
  const [live, setLive] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return undefined;
    let seen = false;
    const update = () => setLive(seen && !document.hidden);
    const io = new IntersectionObserver(([en]) => {
      seen = en.isIntersecting;
      update();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  return (
    <div ref={ref} className={`hjb${live ? " hjb-live" : ""}`} aria-hidden="true">
      <svg className="hjb-sun" viewBox="-24 -24 48 48" focusable="false">
        <g className="hjb-rays">
          <path d="M0 -15v-6M0 15v6M-15 0h-6M15 0h6M-10.6 -10.6l-4 -4M10.6 10.6l4 4M10.6 -10.6l4 -4M-10.6 10.6l-4 4" stroke={Y} strokeWidth="2.6" strokeLinecap="round" />
        </g>
        <circle r="9" fill={Y} />
      </svg>
      <svg className="hjb-cloud" viewBox="0 0 56 28" focusable="false">
        <path d="M6 24c-5 0-6-6-2-8 0-7 8-10 13-6 3-7 15-8 19 0 7-1 12 4 10 10-1 3-3 4-6 4Z" fill="#FFFFFF" fillOpacity=".16" stroke="#FFFFFF" strokeOpacity=".75" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <svg className="hjb-leaf" viewBox="0 0 40 56" focusable="false">
        <g>
          <path d="M20 56C20 42 21 30 26 18" stroke={G} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M21 38c-10 0-15-7-15-14 9 0 15 6 15 14ZM22 30c2-9 9-13 15-12-1 8-7 12-15 12ZM25 20c-3-7-1-14 4-17 4 6 2 13-4 17Z" fill={G} fillOpacity=".3" stroke={G} strokeWidth="2" strokeLinejoin="round" />
        </g>
      </svg>
      <svg className="hjb-s1" viewBox="-9 -9 18 18" focusable="false">
        <path className="hjb-tw" d={STAR} fill="#FFFFFF" />
      </svg>
      <svg className="hjb-s2" viewBox="-9 -9 18 18" focusable="false">
        <path className="hjb-tw" d={STAR} fill={Y} />
      </svg>
      <svg className="hjb-s3" viewBox="-9 -9 18 18" focusable="false">
        <path className="hjb-tw" d={STAR} fill="#FFFFFF" />
      </svg>
    </div>
  );
}

export default function HeroDoodles() {
  return <style>{CSS}</style>;
}
