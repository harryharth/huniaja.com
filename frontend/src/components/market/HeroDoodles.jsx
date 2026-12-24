import React, { useEffect, useRef, useState } from "react";

/* Ilustrasi dekoratif beranda, gaya line-art rapi + isian pastel (buatan sendiri, tanpa aset luar, tanpa teks).
   Garis navy #101828 1,75–2px, isian #E8ECFF / #FFE8A3 / #DDF5E1, aksen #001DF3 dan kuning.

   1) HeroDoodles: satu adegan utuh di tiap sisi banner, hanya di layar sangat lebar.
      Kiri: rumah dibangun, tukang di perancah memaku atap (gerak utama) + kilau jendela (mikro).
      Kanan: dinding dicat, rol cat naik turun (gerak utama) + kilau jendela (mikro).
      - Tampil hanya bila ruang sisi banner >= 200px (layar >= 1632px; banner 1232px). Di bawah itu disembunyikan.
      - Panel berhenti 92px sebelum tepi banner, jadi tidak menutupi tombol panah carousel (panah di -76px).
      - aria-hidden, pointer-events: none, posisi absolute sehingga tidak menggeser tata letak.
        Section beranda memakai overflow-x: clip, jadi tidak ada scroll horizontal.
   2) BannerDeco: hiasan kecil di dalam kartu banner biru (matahari, daun, bintang berkelip), di semua ukuran layar.
      Diletakkan di lapisan paling bawah slide (sebelum teks dan foto), jadi tidak pernah menutup teks, tombol, foto, atau chip.
      Di HP hanya daun + satu bintang.
   Semua animasi hanya transform/opacity, dijeda saat tidak terlihat atau tab tidak aktif (dan di slide yang tidak aktif).
   prefers-reduced-motion: semua statis. */

const CSS = `
.hjd{position:absolute;top:0;bottom:0;display:none;pointer-events:none;user-select:none}
@media (min-width:1632px){.hjd{display:flex;align-items:center}}
.hjd-l{right:calc(100% + 92px);width:calc((100vw - 1232px) / 2 - 104px);justify-content:flex-end}
.hjd-r{left:calc(100% + 92px);width:calc((100vw - 1232px) / 2 - 104px);justify-content:flex-start}
.hjd svg{display:block;width:100%;max-width:240px;height:auto;max-height:100%;overflow:visible}
.hjd *,.hjb *{transform-box:view-box}
.hjd-tap{transform-origin:190px 128px;transform:rotate(36deg);animation:hjdTap 2.6s cubic-bezier(.45,0,.25,1) infinite}
.hjd-hit{opacity:0;animation:hjdHit 2.6s ease-out infinite}
.hjd-roll{animation:hjdRoll 5.2s cubic-bezier(.45,0,.35,1) infinite}
.hjd-paint{transform-origin:72px 238px;animation:hjdPaint 5.2s cubic-bezier(.45,0,.35,1) infinite}
.hjd-tw,.hjb-tw{transform-box:fill-box;transform-origin:center;animation:hjdTw 3.2s ease-in-out infinite}
.hjd:not(.hjd-live) *,.hjb:not(.hjb-live) *,[aria-hidden="true"] .hjb *{animation-play-state:paused!important}
.hjb{position:absolute;inset:0;pointer-events:none;user-select:none;z-index:0}
.hjb svg{position:absolute;overflow:visible}
.hjb-sun{display:none;left:300px;top:8px;width:42px;height:42px}
.hjb-rays{transform-origin:0 0;animation:hjbSpin 36s linear infinite}
.hjb-leaf{left:12px;bottom:10px;width:30px;height:42px}
.hjb-leaf g{transform-origin:20px 56px;animation:hjbSway 4.2s ease-in-out infinite alternate}
.hjb-s1{right:138px;top:18px;width:12px;height:12px}
.hjb-s2,.hjb-s3{display:none}
.hjb-s2 .hjb-tw{animation-delay:1.1s}.hjb-s3 .hjb-tw{animation-delay:2.1s}
@media (min-width:1024px){
  .hjb-sun,.hjb-s2,.hjb-s3{display:block}
  .hjb-leaf{left:16px;bottom:12px;width:40px;height:56px}
  .hjb-s1{right:206px;top:22px;width:16px;height:16px}
  .hjb-s2{right:64px;bottom:22px;width:12px;height:12px}
  .hjb-s3{left:548px;bottom:58px;width:14px;height:14px}
}
@keyframes hjdTap{0%,38%{transform:rotate(36deg)}50%{transform:rotate(-2deg)}56%{transform:rotate(3deg)}72%,100%{transform:rotate(36deg)}}
@keyframes hjdHit{0%,49%{opacity:0}52%{opacity:1}64%,100%{opacity:0}}
@keyframes hjdRoll{0%{transform:translateY(0)}55%,78%{transform:translateY(-74px)}100%{transform:translateY(0)}}
@keyframes hjdPaint{0%{opacity:1;transform:scaleY(0)}55%,80%{opacity:1;transform:scaleY(1)}96%,100%{opacity:0;transform:scaleY(1)}}
@keyframes hjdTw{0%,100%{opacity:.25;transform:scale(.6)}50%{opacity:1;transform:scale(1)}}
@keyframes hjbSpin{to{transform:rotate(360deg)}}
@keyframes hjbSway{from{transform:rotate(-5deg)}to{transform:rotate(5deg)}}
@media (prefers-reduced-motion:reduce){.hjd *,.hjb *{animation:none!important}.hjd-tap{transform:none}.hjd-hit{opacity:0}}
`;

const B = "#001DF3";
const D = "#101828";
const SKY = "#E8ECFF";
const SUN = "#FFE8A3";
const MINT = "#DDF5E1";
const HAT = "#FFC928";
const SKIN = "#F4D9C6";
const line = { fill: "none", stroke: D, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
const STAR = "M0 -8C1 -2.2 2.2 -1 8 0C2.2 1 1 2.2 0 8C-1 2.2 -2.2 1 -8 0C-2.2 -1 -1 -2.2 0 -8Z";

/* Jeda animasi saat elemen tidak terlihat atau tab tidak aktif. */
function useLive() {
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
  return [ref, live];
}

function Ground() {
  return (
    <>
      <ellipse cx="120" cy="268" rx="100" ry="7" fill={D} opacity=".06" />
      <path d="M18 264H222" {...line} />
    </>
  );
}

function Window({ x, y, w = 24, h = 24 }) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx="5" fill={SKY} stroke={D} strokeWidth="2" />
      <path d={`M${x + w / 2} ${y}v${h}M${x} ${y + h / 2}h${w}`} {...line} strokeWidth="1.75" />
      <path d={`M${x + 4} ${y + h / 2 - 4}l4 -4`} stroke="#fff" strokeWidth="1.75" strokeLinecap="round" />
    </>
  );
}

/* Tukang kecil: kaki di (fx, fy), tinggi sekitar 46px. Tangan digambar terpisah oleh pemakai. */
function Worker({ fx, fy }) {
  return (
    <>
      <path d={`M${fx - 3} ${fy}v-14M${fx + 3} ${fy}v-14`} {...line} />
      <rect x={fx - 8} y={fy - 36} width="16" height="24" rx="7" fill={B} stroke={D} strokeWidth="2" />
      <circle cx={fx} cy={fy - 44} r="6.5" fill={SKIN} stroke={D} strokeWidth="2" />
      <path d={`M${fx - 7.5} ${fy - 46}a7.5 7.5 0 0 1 15 0Z`} fill={HAT} stroke={D} strokeWidth="2" strokeLinejoin="round" />
      <path d={`M${fx - 9} ${fy - 46}h18`} {...line} />
    </>
  );
}

function Build() {
  return (
    <svg viewBox="0 0 240 300" focusable="false" aria-hidden="true">
      <circle cx="114" cy="166" r="100" fill={SKY} opacity=".55" />
      <Ground />
      {/* semak */}
      <path d="M20 264c-5-13 5-22 14-16 3-11 19-10 20 2 8-1 11 8 7 14Z" fill={MINT} stroke={D} strokeWidth="2" strokeLinejoin="round" />
      {/* rumah */}
      <rect x="138" y="104" width="14" height="28" rx="2" fill="#fff" stroke={D} strokeWidth="2" />
      <rect x="44" y="150" width="122" height="114" rx="3" fill="#fff" stroke={D} strokeWidth="2" />
      <path d="M52 250h18M78 250h18M62 236h18M52 222h10" {...line} strokeWidth="1.75" opacity=".22" />
      <path d="M34 154L105 98L176 154Z" fill={SUN} stroke={D} strokeWidth="2" strokeLinejoin="round" />
      <path d="M62 140L105 106L148 140" {...line} strokeWidth="1.75" opacity=".25" />
      <Window x={58} y={172} />
      <Window x={128} y={172} />
      <path d="M92 264V226a13 13 0 0 1 26 0V264Z" fill={B} stroke={D} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="112" cy="246" r="1.8" fill="#fff" />
      {/* perancah */}
      <path d="M182 264V158M212 264V158" {...line} />
      <path d="M182 264L212 214M182 214L212 164" {...line} strokeWidth="1.75" opacity=".3" />
      <rect x="176" y="208" width="42" height="7" rx="2.5" fill={SUN} stroke={D} strokeWidth="1.75" />
      <rect x="176" y="158" width="42" height="7" rx="2.5" fill={SUN} stroke={D} strokeWidth="1.75" />
      {/* tukang memaku atap */}
      <path d="M201 132l5 12" {...line} />
      <Worker fx={196} fy={158} />
      <g className="hjd-tap">
        <path d="M190 128l-11 11" {...line} />
        <path d="M179 139l-7 -6" {...line} strokeWidth="2.4" />
        <rect x="166" y="127" width="11" height="6" rx="1.6" fill={D} transform="rotate(42 171.5 130)" />
      </g>
      <path className="hjd-hit" d="M166 120l-3 -6M160 126l-6 -2M170 116l1 -6" {...line} strokeWidth="1.75" />
      {/* kilau jendela */}
      <g transform="translate(160 164) scale(.7)">
        <path className="hjd-tw" d={STAR} fill={SUN} stroke={D} strokeWidth="2" />
      </g>
    </svg>
  );
}

function Renovate() {
  return (
    <svg viewBox="0 0 240 300" focusable="false" aria-hidden="true">
      <defs>
        <clipPath id="hjd-above-ground">
          <rect x="0" y="0" width="240" height="263" />
        </clipPath>
      </defs>
      <circle cx="126" cy="166" r="100" fill={SKY} opacity=".55" />
      <Ground />
      {/* rumah */}
      <rect x="70" y="146" width="124" height="118" rx="3" fill="#fff" />
      <rect className="hjd-paint" x="72" y="150" width="26" height="88" fill={MINT} />
      <rect x="70" y="146" width="124" height="118" rx="3" fill="none" stroke={D} strokeWidth="2" />
      <path d="M60 150L132 96L204 150Z" fill={SKY} stroke={D} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="132" cy="128" r="9" fill="#fff" stroke={D} strokeWidth="2" />
      <path d="M127 126a6 6 0 0 1 4 -4" stroke={B} strokeWidth="1.75" strokeLinecap="round" fill="none" opacity=".6" />
      <Window x={144} y={168} w={36} h={26} />
      <path d="M150 264V228a13 13 0 0 1 26 0V264Z" fill={B} stroke={D} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="170" cy="247" r="1.8" fill="#fff" />
      {/* tanaman pot */}
      <path d="M206 264l-3 -16h22l-3 16Z" fill={SUN} stroke={D} strokeWidth="2" strokeLinejoin="round" />
      <path d="M214 248c-8-6-10-16-6-24 7 4 9 14 6 24ZM214 248c6-8 14-10 20-7-3 7-11 10-20 7Z" fill={MINT} stroke={D} strokeWidth="2" strokeLinejoin="round" />
      {/* rol cat: gagang melewati tangan tukang, jadi bergerak lurus naik turun */}
      <g clipPath="url(#hjd-above-ground)">
        <g className="hjd-roll">
          <path d="M66 227h-6v110" {...line} />
          <rect x="64" y="222" width="36" height="10" rx="5" fill={SUN} stroke={D} strokeWidth="2" />
        </g>
      </g>
      <Worker fx={44} fy={264} />
      <path d="M50 228l10 6M50 236l10 8" {...line} />
      {/* kilau jendela */}
      <g transform="translate(188 160) scale(.7)">
        <path className="hjd-tw" d={STAR} fill={SUN} stroke={D} strokeWidth="2" />
      </g>
    </svg>
  );
}

/* Hiasan kecil di dalam kartu banner biru. Warna putih transparan dan kuning lembut, terbaca di semua slide biru. */
export function BannerDeco() {
  const [ref, live] = useLive();
  return (
    <div ref={ref} className={`hjb${live ? " hjb-live" : ""}`} aria-hidden="true">
      <svg className="hjb-sun" viewBox="-24 -24 48 48" focusable="false">
        <g className="hjb-rays">
          <path d="M0 -15v-5M0 15v5M-15 0h-5M15 0h5M-10.6 -10.6l-3.5 -3.5M10.6 10.6l3.5 3.5M10.6 -10.6l3.5 -3.5M-10.6 10.6l-3.5 3.5" stroke={SUN} strokeWidth="2" strokeLinecap="round" opacity=".85" />
        </g>
        <circle r="9" fill={SUN} fillOpacity=".95" />
        <path d="M-4 -3a5 5 0 0 1 4 -3" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </svg>
      <svg className="hjb-leaf" viewBox="0 0 40 56" focusable="false">
        <g>
          <path d="M20 56C20 42 21 30 26 18" stroke="#fff" strokeOpacity=".7" strokeWidth="1.75" strokeLinecap="round" fill="none" />
          <path d="M21 38c-10 0-15-7-15-14 9 0 15 6 15 14ZM22 30c2-9 9-13 15-12-1 8-7 12-15 12ZM25 20c-3-7-1-14 4-17 4 6 2 13-4 17Z" fill={MINT} fillOpacity=".28" stroke="#fff" strokeOpacity=".75" strokeWidth="1.75" strokeLinejoin="round" />
        </g>
      </svg>
      <svg className="hjb-s1" viewBox="-9 -9 18 18" focusable="false">
        <path className="hjb-tw" d={STAR} fill={SUN} />
      </svg>
      <svg className="hjb-s2" viewBox="-9 -9 18 18" focusable="false">
        <path className="hjb-tw" d={STAR} fill="#fff" fillOpacity=".9" />
      </svg>
      <svg className="hjb-s3" viewBox="-9 -9 18 18" focusable="false">
        <path className="hjb-tw" d={STAR} fill={SUN} />
      </svg>
    </div>
  );
}

export default function HeroDoodles() {
  const [refL, liveL] = useLive();
  const [refR, liveR] = useLive();
  return (
    <>
      <style>{CSS}</style>
      <div ref={refL} className={`hjd hjd-l${liveL ? " hjd-live" : ""}`} aria-hidden="true">
        <Build />
      </div>
      <div ref={refR} className={`hjd hjd-r${liveR ? " hjd-live" : ""}`} aria-hidden="true">
        <Renovate />
      </div>
    </>
  );
}
