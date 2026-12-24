import React from "react";

/* Doodle dekoratif di sisi kiri dan kanan banner beranda, hanya di layar sangat lebar.
   Kiri: rumah sedang dibangun (crane, bata, atap digambar). Kanan: renovasi (rol cat, tangga, palu).
   Gambar SVG buatan sendiri (tanpa aset luar, tanpa teks). Warna: #001DF3, #101828, #00B512, sedikit kuning.
   - Tampil hanya bila ruang sisi banner >= 200px (layar >= 1632px; banner 1232px). Di bawah itu disembunyikan.
   - Panel berhenti 92px sebelum tepi banner, jadi tidak menutupi tombol panah carousel (panah di -76px).
   - aria-hidden, pointer-events: none, tidak bisa difokus; posisi absolute sehingga tidak menggeser tata letak.
     Section beranda memakai overflow-x: clip, jadi tidak ada scroll horizontal.
   - prefers-reduced-motion: semua animasi berhenti (gambar statis). */

const CSS = `
.hjd{position:absolute;top:0;bottom:0;display:none;pointer-events:none;user-select:none}
@media (min-width:1632px){.hjd{display:flex;align-items:center}}
.hjd-l{right:calc(100% + 92px);width:calc((100vw - 1232px) / 2 - 104px);justify-content:flex-end}
.hjd-r{left:calc(100% + 92px);width:calc((100vw - 1232px) / 2 - 104px);justify-content:flex-start}
.hjd svg{display:block;width:100%;max-width:240px;height:auto;max-height:100%;overflow:visible}
.hjd *{transform-box:view-box}
.hjd-sun{transform-origin:58px 62px;animation:hjdSpin 14s linear infinite}
.hjd-swing{transform-origin:122px 96px;animation:hjdSwing 3.2s ease-in-out infinite alternate}
.hjd-roof{stroke-dasharray:1;animation:hjdDraw 4.8s ease-in-out infinite}
.hjd-brick{animation:hjdPop 4.8s ease-in-out infinite}
.hjd-brick.b2{animation-delay:.35s}.hjd-brick.b3{animation-delay:.7s}
.hjd-cloud{animation:hjdDrift 9s ease-in-out infinite alternate}
.hjd-leaf{transform-origin:46px 380px;animation:hjdSway 3.6s ease-in-out infinite alternate}
.hjd-paint{transform-origin:0 128px;animation:hjdPaint 4s ease-in-out infinite}
.hjd-roller{animation:hjdRoll 4s ease-in-out infinite}
.hjd-hammer{transform-origin:214px 372px;animation:hjdTap 1.1s ease-in-out infinite}
.hjd-spark{transform-origin:center;transform-box:fill-box;animation:hjdTwinkle 2.4s ease-in-out infinite}
.hjd-spark.s2{animation-delay:.8s}.hjd-spark.s3{animation-delay:1.6s}
@keyframes hjdSpin{to{transform:rotate(360deg)}}
@keyframes hjdSwing{from{transform:rotate(-5deg)}to{transform:rotate(5deg)}}
@keyframes hjdDraw{0%{stroke-dashoffset:1}45%,80%{stroke-dashoffset:0}100%{stroke-dashoffset:-1}}
@keyframes hjdPop{0%,10%{opacity:0;transform:translateY(-10px)}25%,85%{opacity:1;transform:none}100%{opacity:0;transform:none}}
@keyframes hjdDrift{from{transform:translateX(-8px)}to{transform:translateX(10px)}}
@keyframes hjdSway{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}
@keyframes hjdPaint{0%{transform:scaleY(0)}55%,85%{transform:scaleY(1)}100%{transform:scaleY(0)}}
@keyframes hjdRoll{0%{transform:translateY(0)}55%,85%{transform:translateY(190px)}100%{transform:translateY(0)}}
@keyframes hjdTap{0%,100%{transform:rotate(-28deg)}45%{transform:rotate(4deg)}55%{transform:rotate(0)}}
@keyframes hjdTwinkle{0%,100%{opacity:.15;transform:scale(.6)}50%{opacity:1;transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.hjd *{animation:none!important}}
`;

const B = "#001DF3";
const D = "#101828";
const G = "#00B512";
const Y = "#FFC928";
const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" };

function Build() {
  return (
    <svg viewBox="0 0 240 400" focusable="false" aria-hidden="true">
      {/* matahari */}
      <g className="hjd-sun">
        <circle cx="58" cy="62" r="15" fill={Y} />
        <path d="M58 36v-8M58 96v-8M32 62h-8M92 62h-8M40 44l-6-6M82 86l-5-5M76 44l6-6M40 80l-6 6" stroke={Y} strokeWidth="3.2" {...line} />
      </g>
      {/* awan */}
      <path className="hjd-cloud" d="M14 130c-1-9 9-14 16-9 3-10 18-11 22-1 8-2 13 6 9 11-2 3-6 3-9 3H22c-5 0-8-1-8-4z" stroke={D} strokeOpacity=".35" strokeWidth="2.4" {...line} />
      {/* crane: menara, lengan, kabel berayun membawa bata */}
      <path d="M196 384V94M212 384V94M196 120l16 26-16 26 16 26-16 26 16 26-16 26 16 26-16 26 16 26-16 26" stroke={D} strokeWidth="3" {...line} />
      <path d="M86 92c40-1 92-1 140 1M206 94l-16-22M206 94l-20 0M186 74l40 18" stroke={D} strokeWidth="3" {...line} />
      <rect x="216" y="94" width="16" height="12" rx="2" fill={D} />
      <g className="hjd-swing">
        <path d="M122 96v62" stroke={D} strokeWidth="2.2" strokeDasharray="2 5" {...line} />
        <path d="M122 158c-6 0-7 8-1 9" stroke={D} strokeWidth="2.6" {...line} />
        <rect x="104" y="166" width="36" height="20" rx="3" fill={B} />
        <path d="M110 176h24M122 166v10" stroke="#fff" strokeWidth="2" {...line} />
      </g>
      {/* rumah yang sedang dibangun */}
      <path className="hjd-roof" pathLength="1" d="M30 270l66-52 68 54" stroke={B} strokeWidth="4.5" {...line} />
      <path d="M40 384V268M154 384V270M30 384h146" stroke={D} strokeWidth="3.4" {...line} />
      <g className="hjd-brick">
        <rect x="46" y="352" width="30" height="16" rx="2.5" fill={B} fillOpacity=".9" />
        <rect x="80" y="352" width="30" height="16" rx="2.5" fill={B} fillOpacity=".9" />
        <rect x="114" y="352" width="34" height="16" rx="2.5" fill={B} fillOpacity=".9" />
      </g>
      <g className="hjd-brick b2">
        <rect x="46" y="332" width="46" height="16" rx="2.5" fill={B} fillOpacity=".55" />
        <rect x="96" y="332" width="52" height="16" rx="2.5" fill={B} fillOpacity=".55" />
      </g>
      <g className="hjd-brick b3">
        <rect x="62" y="312" width="38" height="16" rx="2.5" fill={B} fillOpacity=".3" />
        <rect x="104" y="312" width="38" height="16" rx="2.5" fill={B} fillOpacity=".3" />
      </g>
      <path d="M86 296h22v16H86z" stroke={D} strokeWidth="2.6" {...line} />
      {/* tanaman kecil */}
      <g className="hjd-leaf">
        <path d="M14 384c0-20 4-34 12-44M14 360c-10-2-14-10-12-18 8 0 13 6 12 18zM20 350c4-10 12-12 18-10-1 9-8 13-18 10z" {...line} stroke={G} strokeWidth="3" fill={G} fillOpacity=".2" />
      </g>
    </svg>
  );
}

function Renovate() {
  return (
    <svg viewBox="0 0 240 400" focusable="false" aria-hidden="true">
      {/* bintang kecil */}
      <path className="hjd-spark" d="M196 52l4 10 10 4-10 4-4 10-4-10-10-4 10-4z" fill={Y} />
      <path className="hjd-spark s2" d="M34 86l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill={Y} />
      <path className="hjd-spark s3" d="M218 158l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill={G} />
      {/* dinding dan jendela */}
      <path d="M60 120c40-2 82-2 128 1l-1 226c-42 1-84 1-127-1z" stroke={D} strokeWidth="3.2" {...line} />
      <rect className="hjd-paint" x="64" y="128" width="58" height="214" rx="4" fill={B} fillOpacity=".22" />
      <path d="M138 168h34v40h-34zM155 168v40M138 188h34" stroke={D} strokeWidth="2.6" {...line} />
      {/* rol cat turun naik */}
      <g className="hjd-roller">
        <rect x="64" y="112" width="58" height="18" rx="9" fill={B} />
        <path d="M122 121h16c6 0 8 4 8 9v14c0 4-3 6-7 6h-21v26" stroke={D} strokeWidth="3.2" {...line} />
        <rect x="113" y="174" width="10" height="34" rx="4" fill={D} />
      </g>
      {/* tangga */}
      <path d="M16 384l20-170M52 384l18-170M24 350h34M28 316h34M32 282h33M36 248h33" stroke={D} strokeWidth="3" {...line} />
      {/* ember cat hijau */}
      <path d="M86 366l4 22h40l4-22z" fill={G} fillOpacity=".85" />
      <path d="M84 366c8-5 44-5 52 0M90 366c2-16 38-16 40 0" stroke={D} strokeWidth="2.6" {...line} />
      <path d="M98 362c8 4 18 4 26 0" stroke={B} strokeWidth="3" {...line} />
      {/* palu mengetuk paku */}
      <path d="M210 386v-12" stroke={D} strokeWidth="3" {...line} />
      <g className="hjd-hammer">
        <path d="M214 372l-44-26" stroke={D} strokeWidth="5" {...line} />
        <path d="M206 352l18 10-8 14-18-10z" fill={B} />
      </g>
      <path d="M150 388h84" stroke={D} strokeWidth="3" {...line} />
    </svg>
  );
}

export default function HeroDoodles() {
  return (
    <>
      <style>{CSS}</style>
      <div className="hjd hjd-l" aria-hidden="true">
        <Build />
      </div>
      <div className="hjd hjd-r" aria-hidden="true">
        <Renovate />
      </div>
    </>
  );
}
