import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, ArrowLeftRight, BarChart3, BadgeCheck, Bell, Boxes, Building2, Check, ChevronDown, ClipboardCheck,
  Contact, Eye, FileSignature, FileText, Handshake, Inbox, LayoutDashboard, Loader2, Lock, MapPin, Megaphone,
  MessageCircle, Network, Route, Search, ShieldCheck, Sparkles, Target, TrendingUp, UserRound, Users, Wallet, Workflow,
} from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import { Eyebrow } from "../../components/market/Brand";
import { useAuth } from "../../context/AuthContext";
import { useSeo } from "../../lib/seo";
import { userApi, errText } from "../../lib/market";
import { track, trackCustom } from "../../lib/pixel";
import { WA_URL } from "../../components/ChatWidget";

/* Huniaja Developer Partnership: pintu masuk kerja sama B2B untuk developer.
   Aturan isi: hanya fitur yang sudah berjalan di dashboard developer; sebutan publik "mitra", bukan "agen"
   (Permendag 33/2025); tanpa angka komisi/biaya (diatur di PKS tertulis); data dashboard dan kartu proyek
   adalah contoh tampilan yang diberi label jelas; tanpa klaim jumlah mitra, pembeli, proyek, atau transaksi.
   Huniaja = pengelola platform huniaja.com (bukan broker); pembeli membayar langsung ke developer. */

const PATH = "/developer-partnership";
const WA_MSG = "Halo tim Huniaja, saya ingin berdiskusi tentang Huniaja Developer Partnership.";

/* ---------- pelacakan klik dan UTM ---------- */
function utm() {
  try {
    return JSON.parse(sessionStorage.getItem("huniaja_utm") || "{}");
  } catch {
    return {};
  }
}
function rememberUtm() {
  try {
    const q = new URLSearchParams(window.location.search);
    const u = {};
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach((k) => {
      if (q.get(k)) u[k] = q.get(k).slice(0, 80);
    });
    if (Object.keys(u).length) sessionStorage.setItem("huniaja_utm", JSON.stringify(u));
  } catch {
    /* abaikan */
  }
}
function trackCta(cta, where) {
  try {
    const p = { cta, where, page: PATH, ...utm() };
    trackCustom("DeveloperPartnershipCTA", p);
    (window.dataLayer = window.dataLayer || []).push({ event: "dev_partnership_cta", ...p });
  } catch {
    /* abaikan */
  }
}

/* ---------- animasi muncul saat digulir (ringan, mengikuti prefers-reduced-motion) ---------- */
function useReveal() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll("[data-reveal]"));
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) {
      els.forEach((e) => e.classList.add("hj-in"));
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("hj-in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -8% 0px" }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);
}

const STYLE = `
[data-reveal]{opacity:0;transform:translateY(18px);transition:opacity .7s ease,transform .7s ease}
[data-reveal].hj-in{opacity:1;transform:none}
@media (prefers-reduced-motion: reduce){[data-reveal]{opacity:1;transform:none;transition:none}}
.hj-dp-card{transition:transform .25s ease,box-shadow .25s ease,border-color .25s ease}
.hj-dp-card:hover{transform:translateY(-3px);box-shadow:0 28px 60px -40px rgba(16,24,40,.55);border-color:rgba(0,29,243,.25)}
/* kartu contoh tampilan: entrance sekali, jendela menyala, awan pelan, paralaks hover */
.hj-sc[data-reveal]{opacity:1;transform:none;transition:none}
.hj-sc-card{opacity:0;transform:translateY(26px)}
.hj-sc.hj-in .hj-sc-card{animation:hj-sc-up .8s cubic-bezier(.34,1.56,.64,1) var(--cd,0s) both}
.hj-sc-bld{transform-box:fill-box;transform-origin:50% 100%;transform:translateY(60px);opacity:0}
.hj-sc.hj-in .hj-sc-bld{animation:hj-sc-up .9s cubic-bezier(.34,1.56,.64,1) calc(var(--cd,0s) + var(--bd,0s)) both}
.hj-sc-win{opacity:.22}
.hj-sc.hj-in .hj-sc-win{animation:hj-sc-lit 7s ease-in-out calc(1.2s + var(--wd,0s)) infinite}
.hj-sc-cloud{animation:hj-sc-drift var(--cdur,28s) ease-in-out infinite alternate}
.hj-sc-light{transform-box:fill-box;transform-origin:center;animation:hj-sc-breathe 9s ease-in-out infinite alternate}
.hj-sc-far,.hj-sc-near{transition:transform .5s cubic-bezier(.22,1,.36,1)}
.hj-sc-far{transform:translateX(calc(var(--mx,0) * -7px))}
.hj-sc-near{transform:translateX(calc(var(--mx,0) * 5px))}
.hj-sc-info{opacity:0;transform:translateY(6px)}
.hj-sc.hj-in .hj-sc-info{animation:hj-sc-up .5s ease-out calc(var(--cd,0s) + var(--id,0s)) both}
.hj-sc-price{color:#94A3B8;background:linear-gradient(100deg,#94A3B8 40%,#001DF3 50%,#94A3B8 60%) 100% 0/260% 100% no-repeat;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.hj-sc.hj-in .hj-sc-price{animation:hj-sc-shine 1.6s ease-in-out calc(var(--cd,0s) + 1.2s) both}
@keyframes hj-sc-up{to{opacity:1;transform:none}}
@keyframes hj-sc-lit{0%,100%{opacity:.22}40%,62%{opacity:.95}}
@keyframes hj-sc-drift{from{transform:translateX(var(--cx,-14px))}to{transform:translateX(34px)}}
@keyframes hj-sc-breathe{from{opacity:.7;transform:translate(-6px,2px) scale(.94)}to{opacity:1;transform:translate(6px,-2px) scale(1.06)}}
@keyframes hj-sc-shine{from{background-position:100% 0}to{background-position:0 0}}
/* siteplan hero bergerak (lihat SitePlan): peta perumahan top-down, kamera pelan mendekat lalu kembali, status atap berubah */
.hj-sp-cam{transform-box:view-box;transform-origin:0 0;transform:translate(0px,0px) scale(.6571)}
.hj-sp-m .hj-sp-cam{animation:hj-sp-cam 12s linear infinite;animation-play-state:paused}
.hj-sp-live .hj-sp-cam{animation-play-state:running}
.hj-sp-still .hj-sp-cam{transform:translate(-575px,-245px) scale(1.5333)}
.hj-sp-fill{transform-box:fill-box;transform-origin:50% 100%;transform:scaleY(0);transition:transform 1s cubic-bezier(.65,0,.35,1)}
.hj-sp-fill.hj-sp-in{transform:none;transition-duration:.9s;transition-timing-function:cubic-bezier(.22,1,.36,1)}
.hj-sp-ring{transform-box:fill-box;transform-origin:center;opacity:0;animation:hj-sp-ring 1.2s cubic-bezier(.22,1,.36,1) both}
.hj-sp-card{transition:opacity .7s ease,transform .8s cubic-bezier(.22,1,.36,1)}
.hj-sp-m .hj-sp-card{opacity:0;transform:translate(var(--sx,0),var(--sy,0))}
.hj-sp-m .hj-sp-card.hj-sp-on{opacity:1;transform:none}
@keyframes hj-sp-cam{0%,16%{transform:translate(0px,0px) scale(.6571);animation-timing-function:cubic-bezier(.65,0,.35,1)}40%,76%{transform:translate(-575px,-245px) scale(1.5333);animation-timing-function:cubic-bezier(.65,0,.35,1)}96%,100%{transform:translate(0px,0px) scale(.6571)}}
@keyframes hj-sp-ring{0%{opacity:0;transform:scale(.97)}30%{opacity:.8}100%{opacity:0;transform:scale(1.12)}}
@media (prefers-reduced-motion: reduce){.hj-sp,.hj-sp *{animation:none!important;transition:none!important}}
@media (prefers-reduced-motion: reduce){
.hj-sc-card,.hj-sc-bld,.hj-sc-info{opacity:1!important;transform:none!important;animation:none!important}
.hj-sc-win{animation:none!important;opacity:.55}
.hj-sc-cloud,.hj-sc-light{animation:none!important}
.hj-sc-far,.hj-sc-near{transform:none!important;transition:none}
.hj-sc-price{animation:none!important;background:none;-webkit-text-fill-color:#94A3B8}
}
`;

/* ---------- potongan kecil ---------- */
function SectionTitle({ Icon, eyebrow, title, desc, dark = false, center = true }) {
  return (
    <div className={center ? "text-center flex flex-col items-center" : ""} data-reveal>
      <Eyebrow Icon={Icon} label={eyebrow} dark={dark} />
      <h2 className={`mt-4 text-[28px] sm:text-[36px] md:text-[42px] font-bold hj-display leading-[1.1] max-w-4xl ${dark ? "text-white" : "text-[#101828]"}`}>{title}</h2>
      {desc && <p className={`mt-4 text-[15.5px] md:text-[17px] leading-relaxed max-w-2xl ${dark ? "text-white/70" : "text-slate-500"}`}>{desc}</p>}
    </div>
  );
}

function DemoBadge({ dark = false, className = "" }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] ${dark ? "bg-white/10 text-white/80 border border-white/15" : "bg-[#FFF6DB] text-[#8A6100] border border-[#F5D27A]"} ${className}`}>
      <Eye className="w-3 h-3" aria-hidden="true" />
      Contoh Tampilan
    </span>
  );
}

function PrimaryBtn({ href, children, where, cta, className = "" }) {
  return (
    <a
      href={href}
      onClick={() => trackCta(cta, where)}
      className={`group h-12 pl-5 pr-2 rounded-xl bg-[#00B512] text-white text-[15px] font-semibold inline-flex items-center gap-3 whitespace-nowrap shadow-[0_12px_28px_-12px_rgba(0,181,18,0.85)] hover:bg-[#009A10] transition ${className}`}
    >
      {children}
      <span className="w-8 h-8 rounded-lg bg-white text-[#00B512] inline-flex items-center justify-center">
        <ArrowRight className="w-4 h-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </a>
  );
}

function GhostBtn({ href, children, where, cta, dark = false, external = false }) {
  return (
    <a
      href={href}
      onClick={() => trackCta(cta, where)}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`h-12 px-5 rounded-xl text-[15px] font-semibold inline-flex items-center gap-2 whitespace-nowrap border transition ${
        dark ? "border-white/25 text-white hover:bg-white hover:text-[#0A1033]" : "border-slate-300 text-[#101828] hover:border-[#001DF3] hover:text-[#001DF3]"
      }`}
    >
      {children}
    </a>
  );
}

/* ---------- SECTION 1: HERO ---------- */
/* Siteplan bergerak (contoh tampilan): peta perumahan dilihat lurus dari atas, ilustrasi vektor flat tanpa garis luar,
   palet monokrom biru-navy Huniaja + aksen status. Gaya terinspirasi klip explainer top-down; semua bentuk digambar sendiri.
   Cerita kamera berulang 12 dtk (posisi awal = akhir, jadi tidak patah):
   tampilan kawasan (mobil berjalan) -> kamera pelan mendekat ke satu blok kavling -> atap unit berubah
   (Tersedia -> Dipesan -> Terjual) dengan isi lembut + kartu "Prospek baru masuk" lalu "Mitra membagikan proyek"
   -> kamera pelan kembali ke tampilan kawasan.
   Kamera = transform translate/scale pada satu grup (CSS animation, GPU). Mobil = SVG animateMotion di sepanjang jalan.
   Jeda saat panel tidak terlihat atau tab tidak aktif (kamera, mobil, dan jam cerita berhenti; dilanjutkan dari awal).
   prefers-reduced-motion: gambar statis tampilan dekat dengan status contoh. */
const LOT_FILL = { a: "#5D75F2", b: "#F5B942", s: "#00B512" };

const SP_W = 700; // ukuran dunia peta; panel 460x270 = 700x411 x 0,657
const SP_H = 411;
const SP_UNITS = (() => {
  const u = [];
  const add = (x, y, w, h) => u.push({ x, y, w, h });
  for (let c = 0; c < 11; c += 1) add(160 + c * 45, 44, 38, 40); // 0-10 baris luar atas
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 2; c += 1) add(16 + c * 44, 136 + r * 52, 34, 40); // 11-16 kiri luar
  for (let c = 0; c < 5; c += 1) add(150 + c * 45, 138, 38, 40); // 17-21 dalam kiri atas
  for (let c = 0; c < 5; c += 1) add(150 + c * 45, 318, 38, 40); // 22-26 dalam kiri bawah
  for (let r = 0; r < 4; r += 1) for (let c = 0; c < 5; c += 1) add(418 + c * 45, 138 + r * 58, 38, 46); // 27-46 blok yang didekati kamera
  return u;
})();
const SP_BASE = (() => {
  const s = SP_UNITS.map(() => "a");
  [3, 8, 14, 20, 30, 40, 44].forEach((i) => { s[i] = "b"; });
  [1, 5, 12, 19, 24, 28, 37, 43].forEach((i) => { s[i] = "s"; });
  return s;
})();
// Unit yang berubah saat kamera dekat: A tersedia->dipesan, B dipesan->terjual, C tersedia->dipesan.
const SP_A = 33;
const SP_B = 40;
const SP_C = 35;
const SP_STAGES = [{}, { [SP_A]: "b" }, { [SP_A]: "b", [SP_B]: "s" }, { [SP_A]: "b", [SP_B]: "s", [SP_C]: "b" }];
const SP_RING = [-1, SP_A, SP_B, SP_C];
const SP_LOOP = 12000;
const spStage = (t) => (t < 5200 ? 0 : t < 6400 ? 1 : t < 8600 ? 2 : t < 10200 ? 3 : 0);
const spCard = (t) => (t >= 5000 && t < 7400 ? "p" : t >= 7600 && t < 9800 ? "m" : null);

const SP_RING_ROAD = "M170 110H610Q660 110 660 160V330Q660 380 610 380H170Q120 380 120 330V160Q120 110 170 110Z";
const SP_LOOP_ROAD = "M390 110H610Q660 110 660 160V330Q660 380 610 380H390Z"; // searah jarum jam, naik lewat jalan tengah
const SP_ROADS = [SP_RING_ROAD, "M390 110V380", "M-10 330H120"];
// [jalur, durasi, mulai, lajur, warna]
const SP_CARS = [
  [SP_RING_ROAD, 16, 0, -1, "#FFFFFF"],
  [SP_RING_ROAD, 16, -8, -1, "#C9D3FF"],
  [SP_LOOP_ROAD, 12.5, -2, 1, "#FFE08A"],
  [SP_LOOP_ROAD, 12.5, -8.25, 1, "#FFFFFF"],
];
// posisi mobil saat gambar statis (reduced motion): [x, y, sudut]
const SP_CARS_STILL = [[300, 106, 0], [660, 230, 90], [520, 384, 180], [386, 250, -90]];
const SP_TREES = [
  [30, 40, 8], [62, 52, 7], [92, 38, 6], [118, 64, 7], [684, 60, 7], [686, 120, 6], [682, 190, 8], [686, 262, 6], [683, 330, 7],
  [30, 372, 8], [64, 392, 6], [98, 370, 7], [160, 402, 5], [250, 403, 6], [340, 401, 5], [460, 403, 6], [560, 402, 5], [640, 401, 6],
  [210, 205, 7], [318, 205, 6], [205, 292, 6], [322, 290, 7], [228, 248, 5], [300, 248, 5],
];

function SitePlan() {
  const ref = useRef(null);
  const svgRef = useRef(null);
  const [mode, setMode] = useState("init"); // init | still | motion
  const [live, setLive] = useState(false);
  const [run, setRun] = useState(0);
  const [stage, setStage] = useState(0);
  const [card, setCard] = useState(null);

  useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window) || !ref.current) {
      setMode("still");
      setStage(3);
      return undefined;
    }
    setMode("motion");
    let seen = false;
    const update = () => setLive(seen && !document.hidden);
    const io = new IntersectionObserver(([en]) => {
      seen = en.isIntersecting;
      update();
    });
    io.observe(ref.current);
    document.addEventListener("visibilitychange", update);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  useEffect(() => {
    const svg = svgRef.current;
    if (mode !== "motion") return undefined;
    if (!live) {
      if (svg && svg.pauseAnimations) svg.pauseAnimations();
      return undefined;
    }
    if (svg && svg.unpauseAnimations) svg.unpauseAnimations();
    // Mulai cerita dari awal agar kamera (CSS) dan perubahan status (JS) selalu sejalan.
    setRun((r) => r + 1);
    const t0 = performance.now();
    const tick = () => {
      const t = (performance.now() - t0) % SP_LOOP;
      setStage(spStage(t));
      setCard(spCard(t));
    };
    tick();
    const id = setInterval(tick, 150);
    return () => clearInterval(id);
  }, [live, mode]);

  const st = SP_UNITS.map((_, i) => SP_STAGES[stage][i] || SP_BASE[i]);
  const ringAt = SP_RING[stage];
  const count = { a: 0, b: 0, s: 0 };
  for (const x of st) count[x] += 1;
  const moving = mode === "motion";
  const showP = !moving || card === "p";
  const showM = !moving || card === "m";

  return (
    <div
      ref={ref}
      className={`relative hj-sp${moving ? " hj-sp-m" : ""}${mode === "still" ? " hj-sp-still" : ""}${live ? " hj-sp-live" : ""}`}
    >
      <div className="relative rounded-[28px] bg-white/[0.06] border border-white/10 p-4 sm:p-5 backdrop-blur-sm shadow-[0_40px_90px_-40px_rgba(0,0,0,0.8)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-white/10 text-white inline-flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-white truncate">Siteplan proyek Anda</p>
              <p className="text-[11.5px] text-white/55">Status unit diperbarui dari dashboard</p>
            </div>
          </div>
          <DemoBadge dark />
        </div>
        <svg
          ref={svgRef}
          viewBox="0 0 460 270"
          className="mt-4 w-full h-auto rounded-[18px] overflow-hidden bg-[#13227A]"
          role="img"
          aria-label="Ilustrasi peta perumahan dari atas dengan status unit tersedia, dipesan, dan terjual"
        >
          <defs>
            <clipPath id="hj-sp-clip">
              <rect x="0" y="0" width="460" height="270" rx="18" />
            </clipPath>
          </defs>
          <g clipPath="url(#hj-sp-clip)">
            <g key={run} className="hj-sp-cam">
              <rect x="-40" y="-40" width={SP_W + 80} height={SP_H + 80} fill="#13227A" />
              {/* taman dan kolam bulat */}
              <circle cx="264" cy="248" r="58" fill="#182B90" />
              <circle cx="264" cy="248" r="42" fill="#1E36B8" />
              <circle cx="264" cy="248" r="27" fill="#3653E6" />
              <circle cx="256" cy="240" r="8" fill="#5D75F2" opacity="0.55" />
              {/* jalan: trotoar terang, aspal gelap, marka putus-putus */}
              <g fill="none" strokeLinecap="round" strokeLinejoin="round">
                {SP_ROADS.map((d) => (
                  <path key={`t${d}`} d={d} stroke="#24389F" strokeWidth="32" />
                ))}
                {SP_ROADS.map((d) => (
                  <path key={`r${d}`} d={d} stroke="#0A1447" strokeWidth="24" />
                ))}
                {SP_ROADS.map((d) => (
                  <path key={`m${d}`} d={d} stroke="#8FA2FF" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="7 9" />
                ))}
              </g>
              {/* gerbang perumahan */}
              <rect x="90" y="310" width="8" height="8" rx="2" fill="#8FA2FF" />
              <rect x="90" y="342" width="8" height="8" rx="2" fill="#8FA2FF" />
              <rect x="93" y="318" width="2" height="24" fill="#8FA2FF" opacity="0.6" />
              {/* kavling dan atap rumah */}
              {SP_UNITS.map((u, i) => {
                const s = st[i];
                return (
                  <g key={i}>
                    <rect x={u.x - 3} y={u.y - 3} width={u.w + 6} height={u.h + 6} rx="5" fill="#182B90" />
                    <rect x={u.x} y={u.y} width={u.w} height={u.h} rx="4" fill={LOT_FILL.a} />
                    <rect x={u.x} y={u.y} width={u.w} height={u.h / 2} rx="4" fill="#7389FF" />
                    <rect className={`hj-sp-fill${s !== "a" ? " hj-sp-in" : ""}`} x={u.x} y={u.y} width={u.w} height={u.h} rx="4" fill={LOT_FILL.b} />
                    <rect className={`hj-sp-fill${s === "s" ? " hj-sp-in" : ""}`} x={u.x} y={u.y} width={u.w} height={u.h} rx="4" fill={LOT_FILL.s} />
                    <rect x={u.x} y={u.y + u.h / 2} width={u.w} height={u.h / 2} rx="4" fill="#000" opacity="0.1" />
                    <rect x={u.x + 3} y={u.y + u.h / 2 - 0.75} width={u.w - 6} height="1.5" rx="0.75" fill="#FFFFFF" opacity="0.35" />
                    {ringAt === i && (
                      <rect
                        key={`${run}-${stage}`}
                        className="hj-sp-ring"
                        x={u.x - 5}
                        y={u.y - 5}
                        width={u.w + 10}
                        height={u.h + 10}
                        rx="8"
                        fill="none"
                        stroke={LOT_FILL[s]}
                        strokeWidth="2.5"
                      />
                    )}
                  </g>
                );
              })}
              {/* pohon */}
              {SP_TREES.map(([x, y, r]) => (
                <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#0B1758" />
              ))}
              {/* mobil */}
              {moving
                ? SP_CARS.map(([path, dur, begin, lane, color]) => (
                    <g key={`${path.length}-${begin}`}>
                      <rect x="-8" y={lane < 0 ? -10 : 2} width="16" height="8" rx="3" fill={color} />
                      <animateMotion dur={`${dur}s`} begin={`${begin}s`} repeatCount="indefinite" rotate="auto" path={path} />
                    </g>
                  ))
                : SP_CARS_STILL.map(([x, y, a], i) => (
                    <rect
                      key={i}
                      x="-8"
                      y="-4"
                      width="16"
                      height="8"
                      rx="3"
                      fill={i === 2 ? "#FFE08A" : "#FFFFFF"}
                      transform={`translate(${x} ${y}) rotate(${a})`}
                    />
                  ))}
            </g>
          </g>
        </svg>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-white/70">
          {[["a", "Tersedia"], ["b", "Dipesan"], ["s", "Terjual"]].map(([k, l]) => (
            <li key={k} className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[4px]" style={{ background: LOT_FILL[k] }} aria-hidden="true" />
              {l}
              <span className="inline-block min-w-[2ch] tabular-nums text-white/45">{count[k]}</span>
            </li>
          ))}
        </ul>
      </div>
      <div
        aria-hidden={!showP}
        style={{ "--sx": "-16px", "--sy": "0px" }}
        className={`hj-sp-card${showP ? " hj-sp-on" : ""} hidden sm:flex absolute -left-6 top-[34%] items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_20px_40px_-16px_rgba(0,0,0,0.55)]`}
      >
        <span className="w-8 h-8 rounded-lg bg-[#F5B942]/15 text-[#B7791F] inline-flex items-center justify-center">
          <Inbox className="w-4 h-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[12.5px] font-bold text-[#101828]">Prospek baru masuk</p>
          <p className="text-[11px] text-slate-500">dari halaman proyek</p>
        </div>
      </div>
      {/* kartu mitra di kanan tengah, jauh dari tombol "Chat Tim Huniaja" di pojok kanan bawah layar */}
      <div
        aria-hidden={!showM}
        style={{ "--sx": "16px", "--sy": "0px" }}
        className={`hj-sp-card${showM ? " hj-sp-on" : ""} hidden sm:flex absolute -right-5 top-[52%] items-center gap-2.5 rounded-2xl bg-white px-3.5 py-2.5 shadow-[0_20px_40px_-16px_rgba(0,0,0,0.55)]`}
      >
        <span className="w-8 h-8 rounded-lg bg-[#001DF3]/10 text-[#001DF3] inline-flex items-center justify-center">
          <Users className="w-4 h-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[12.5px] font-bold text-[#101828]">Mitra membagikan proyek</p>
          <p className="text-[11px] text-slate-500">lewat link referral</p>
        </div>
      </div>
    </div>
  );
}
function Hero() {
  return (
    <section className="relative overflow-hidden bg-[#0A1033] text-white">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true" style={{ background: "radial-gradient(70% 90% at 85% 10%, rgba(0,29,243,0.45), transparent 60%)" }} />
      <div className="absolute inset-0 pointer-events-none opacity-[0.18] [background-image:radial-gradient(rgba(255,255,255,0.6)_1px,transparent_1.2px)] [background-size:22px_22px]" aria-hidden="true" />
      <Container className="relative py-16 md:py-24 lg:py-28 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
        <div className="lg:col-span-6" data-reveal>
          <Eyebrow Icon={Handshake} label="Huniaja Developer Partnership" dark />
          <h1 className="mt-5 text-[36px] sm:text-[48px] lg:text-[56px] font-bold hj-display leading-[1.04] tracking-[-0.035em]">
            Proyek Hebat Layak Mendapatkan <span className="text-[#8FA0FF]">Pasar yang Lebih Luas.</span>
          </h1>
          <p className="mt-5 text-[16px] md:text-[18px] text-white/75 leading-relaxed max-w-xl">
            Jadikan Huniaja mitra ekosistem pemasaran dan penjualan properti Anda. Hubungkan proyek dengan jaringan mitra, calon pembeli, dan sistem pengelolaan penjualan dalam satu platform.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <PrimaryBtn href="#daftar" cta="jadilah_partner" where="hero">Jadilah Partner Huniaja</PrimaryBtn>
            <GhostBtn href="#cara-kerja" cta="pelajari_cara_kerja" where="hero" dark>Pelajari Cara Kerjanya</GhostBtn>
          </div>
          <p className="mt-6 text-[13.5px] text-white/55 inline-flex items-center gap-2">
            <Building2 className="w-4 h-4 text-white/45" aria-hidden="true" />
            Untuk developer, pemilik proyek, dan perusahaan pengembang properti.
          </p>
        </div>
        <div className="lg:col-span-6 lg:pl-6" data-reveal>
          <SitePlan />
        </div>
      </Container>
      <div className="relative border-t border-white/10">
        <Container className="py-4 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-[13px] text-white/60">
          {["Pendaftaran akun gratis", "Diverifikasi tim Huniaja", "Kerja sama tertulis (PKS)", "One Ecosystem. Every Property Journey."].map((t) => (
            <span key={t} className="inline-flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-[#00B512]" aria-hidden="true" />
              {t}
            </span>
          ))}
        </Container>
      </div>
    </section>
  );
}

/* ---------- SECTION 2: STORY ---------- */
function Story() {
  const steps = [
    { Icon: MapPin, t: "Lahan dipilih", d: "dengan pertimbangan matang" },
    { Icon: FileText, t: "Rencana disusun", d: "siteplan, tipe unit, perizinan" },
    { Icon: Building2, t: "Proyek dibangun", d: "tenaga, waktu, dan investasi" },
    { Icon: Target, t: "Bertemu pembeli yang tepat", d: "perjalanan berikutnya dimulai", hot: true },
  ];
  return (
    <section className="py-20 md:py-28">
      <Container className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6" data-reveal>
          <Eyebrow Icon={Sparkles} label="Perjalanan sebuah proyek" />
          <h2 className="mt-4 text-[28px] sm:text-[36px] md:text-[42px] font-bold hj-display leading-[1.1] text-[#101828]">
            Setiap Proyek Besar Dimulai dari <span className="text-[#001DF3]">Sebuah Keyakinan.</span>
          </h2>
          <div className="mt-6 space-y-4 text-[16px] md:text-[17px] text-slate-600 leading-relaxed max-w-xl">
            <p>Di balik setiap kawasan hunian, ada visi yang ingin diwujudkan. Ada lahan yang dikembangkan, perencanaan yang disusun, sumber daya yang dikerahkan, dan harapan untuk menghadirkan tempat tinggal yang bernilai bagi banyak orang.</p>
            <p>Namun perjalanan tidak berhenti ketika bangunan mulai berdiri. Sebuah proyek juga perlu dikenal, dipercaya, ditemukan, dan dipilih oleh pembeli yang tepat.</p>
            <p className="font-semibold text-[#101828]">Di sinilah perjalanan berikutnya dimulai.</p>
          </div>
        </div>
        <ol className="lg:col-span-6 relative space-y-3" data-reveal>
          <span className="absolute left-[27px] top-6 bottom-6 w-px bg-slate-200" aria-hidden="true" />
          {steps.map(({ Icon, t, d, hot }) => (
            <li key={t} className={`relative flex items-center gap-4 rounded-2xl border p-4 ${hot ? "bg-[#001DF3] border-[#001DF3] text-white shadow-[0_24px_50px_-24px_rgba(0,29,243,0.7)]" : "bg-white border-slate-200"}`}>
              <span className={`relative w-[22px] h-[22px] ml-[5px] rounded-full shrink-0 inline-flex items-center justify-center ${hot ? "bg-white" : "bg-slate-100 border border-slate-200"}`}>
                <span className={`w-2 h-2 rounded-full ${hot ? "bg-[#001DF3]" : "bg-slate-400"}`} />
              </span>
              <span className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 ${hot ? "bg-white/15" : "bg-[#001DF3]/[0.07] text-[#001DF3]"}`}>
                <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className={`text-[15.5px] font-bold ${hot ? "text-white" : "text-[#101828]"}`}>{t}</p>
                <p className={`text-[13.5px] ${hot ? "text-white/75" : "text-slate-500"}`}>{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

/* ---------- SECTION 3: TANTANGAN ---------- */
const CHALLENGES = [
  { Icon: Target, t: "Jangkauan pasar", q: "Bagaimana memperluas jangkauan proyek kepada calon pembeli potensial?" },
  { Icon: Network, t: "Jaringan penjualan", q: "Bagaimana membangun dan mengelola jaringan pemasar yang produktif?" },
  { Icon: Inbox, t: "Pengelolaan prospek", q: "Bagaimana memastikan setiap prospek tercatat dan ditindaklanjuti?" },
  { Icon: Boxes, t: "Kontrol stok unit", q: "Bagaimana menjaga informasi unit, harga, dan ketersediaan tetap teratur?" },
  { Icon: BarChart3, t: "Visibilitas penjualan", q: "Bagaimana memantau aktivitas pemasaran dan perkembangan penjualan?" },
  { Icon: Workflow, t: "Koordinasi transaksi", q: "Bagaimana menghubungkan pihak-pihak yang terlibat dalam perjalanan transaksi?" },
];
function Challenges() {
  return (
    <section className="py-20 md:py-28 bg-[#F2F4F7]">
      <Container>
        <SectionTitle
          Icon={Search}
          eyebrow="Tantangan berikutnya"
          title={<>Membangun Properti Adalah Satu Perjalanan. <span className="text-[#001DF3]">Memasarkannya Adalah Tantangan Berikutnya.</span></>}
          desc="Setiap developer punya cara dan kekuatannya sendiri. Namun pertanyaan-pertanyaan ini hampir selalu muncul ketika proyek mulai dipasarkan."
        />
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {CHALLENGES.map(({ Icon, t, q }, i) => (
            <article key={t} className="hj-dp-card rounded-[22px] bg-white border border-slate-200 p-6" data-reveal>
              <div className="flex items-center justify-between">
                <span className="w-11 h-11 rounded-xl bg-[#001DF3]/[0.07] text-[#001DF3] inline-flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="text-[13px] font-bold text-slate-300 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <h3 className="mt-5 text-[18px] font-bold text-[#101828]">{t}</h3>
              <p className="mt-2 text-[14.5px] text-slate-500 leading-relaxed">{q}</p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ---------- SECTION 4: EKOSISTEM + TRANSFORMASI ---------- */
function Node({ Icon, title, desc, hub = false }) {
  return (
    <div className={`rounded-[22px] p-5 text-center flex flex-col items-center ${hub ? "bg-[#001DF3] text-white shadow-[0_30px_60px_-28px_rgba(0,29,243,0.8)] lg:scale-105" : "bg-white/[0.06] border border-white/10 text-white"}`}>
      <span className={`w-12 h-12 rounded-2xl inline-flex items-center justify-center ${hub ? "bg-white text-[#001DF3]" : "bg-white/10"}`}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </span>
      <p className="mt-3 text-[16px] font-bold">{title}</p>
      <p className={`mt-1 text-[13px] leading-snug ${hub ? "text-white/80" : "text-white/60"}`}>{desc}</p>
    </div>
  );
}
function Link2() {
  return (
    <div className="flex items-center justify-center text-white/45 py-1 lg:py-0" aria-hidden="true">
      <ArrowLeftRight className="w-5 h-5 rotate-90 lg:rotate-0" />
    </div>
  );
}
function Ecosystem() {
  const from = ["Pemasaran berjalan sendiri-sendiri", "Prospek tersebar di banyak tempat", "Informasi stok sulit diperbarui", "Tindak lanjut tidak terpantau", "Laporan penjualan terpisah"];
  const to = ["Proyek tampil di marketplace Huniaja", "Terhubung dengan jaringan mitra Huniaja", "Prospek tercatat dalam satu sistem", "Unit, harga, dan stok dikelola dari dashboard", "Booking sampai serah terima lebih terstruktur"];
  return (
    <section className="py-20 md:py-28 bg-[#0A1033] text-white">
      <Container>
        <SectionTitle
          dark
          Icon={Network}
          eyebrow="Kenalkan Huniaja"
          title={<>Kenalkan Huniaja. <span className="text-[#8FA0FF]">Ekosistem yang Menghubungkan Perjalanan Properti.</span></>}
          desc="Kami percaya masa depan bisnis properti tidak hanya ditentukan oleh bagaimana proyek dibangun, tetapi juga oleh bagaimana semua pihak di dalamnya saling terhubung: dari penemuan properti, pemasaran proyek, pengelolaan prospek, sampai pemantauan proses transaksi."
        />
        <div className="mt-14 grid grid-cols-1 lg:grid-cols-[1fr_auto_1.1fr_auto_1fr_auto_1fr] items-center gap-3 lg:gap-4 max-w-5xl mx-auto" data-reveal>
          <Node Icon={Building2} title="Developer" desc="Proyek, unit, harga, dan stok" />
          <Link2 />
          <Node hub Icon={LayoutDashboard} title="Huniaja" desc="Marketplace, prospek, dan alur transaksi" />
          <Link2 />
          <Node Icon={Users} title="Mitra Huniaja" desc="Membagikan proyek lewat link referral" />
          <Link2 />
          <Node Icon={UserRound} title="Calon pembeli" desc="Menemukan, bertanya, dan booking" />
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-5xl mx-auto" data-reveal>
          <div className="rounded-[24px] border border-white/10 bg-white/[0.04] p-6 md:p-7">
            <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-white/45">Dari</p>
            <ul className="mt-4 space-y-3">
              {from.map((x) => (
                <li key={x} className="flex gap-3 text-[15px] text-white/65">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-white/35 shrink-0" aria-hidden="true" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[24px] bg-white text-[#101828] p-6 md:p-7 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)]">
            <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#001DF3]">Menjadi</p>
            <ul className="mt-4 space-y-3">
              {to.map((x) => (
                <li key={x} className="flex gap-3 text-[15px] font-medium">
                  <Check className="w-4 h-4 mt-1 text-[#00B512] shrink-0" aria-hidden="true" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}

/* ---------- SECTION 5: MANFAAT ---------- */
const BENEFITS = [
  { Icon: Megaphone, t: "Eksposur proyek", d: "Proyek tampil di marketplace Huniaja agar calon pembeli dapat menemukan dan mempelajarinya: foto, lokasi, fasilitas, legalitas, dan brosur." },
  { Icon: Users, t: "Jaringan mitra", d: "Buka peluang distribusi melalui mitra Huniaja yang membagikan proyek lewat link referral, mengikuti ketentuan kemitraan dan PKS." },
  { Icon: Contact, t: "Prospek terpusat", d: "Prospek dari halaman proyek dan dari mitra masuk ke satu tempat, lengkap dengan status, catatan, dan riwayat tindak lanjut." },
  { Icon: Boxes, t: "Inventori unit", d: "Pantau stok semua unit per proyek, dari Tersedia, Dipesan, Booked, sampai Terjual. Ubah harga dan status dari satu tabel; setiap perubahan tersimpan dalam riwayat." },
  { Icon: TrendingUp, t: "Dashboard perusahaan", d: "Proyek, stok unit, prospek, transaksi, kinerja Mitra, dan aktivitas terbaru dalam satu layar, dihitung dari data yang tercatat." },
  { Icon: Route, t: "Alur transaksi terhubung", d: "Konfirmasi booking, verifikasi pembayaran yang masuk langsung ke rekening developer, dan lanjutkan tahapan transaksi sampai serah terima dalam satu alur." },
];
function Benefits() {
  return (
    <section className="py-20 md:py-28">
      <Container>
        <SectionTitle
          Icon={BadgeCheck}
          eyebrow="Manfaat untuk developer"
          title={<>Lebih dari Sekadar Listing. <span className="text-[#001DF3]">Bangun Sistem Penjualan yang Lebih Terhubung.</span></>}
          desc="Semua yang tercantum di bawah ini adalah fitur yang sudah berjalan di dashboard developer Huniaja."
        />
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {BENEFITS.map(({ Icon, t, d }, i) => (
            <article key={t} className={`hj-dp-card rounded-[22px] border p-6 md:p-7 ${i === 0 ? "bg-[#001DF3] border-[#001DF3] text-white lg:row-span-1" : "bg-white border-slate-200"}`} data-reveal>
              <div className="flex items-center justify-between">
                <span className={`w-11 h-11 rounded-xl inline-flex items-center justify-center ${i === 0 ? "bg-white/15 text-white" : "bg-[#001DF3]/[0.07] text-[#001DF3]"}`}>
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className={`text-[28px] font-bold hj-display tabular-nums ${i === 0 ? "text-white/35" : "text-slate-200"}`}>{String(i + 1).padStart(2, "0")}</span>
              </div>
              <h3 className={`mt-5 text-[19px] font-bold ${i === 0 ? "text-white" : "text-[#101828]"}`}>{t}</h3>
              <p className={`mt-2 text-[14.5px] leading-relaxed ${i === 0 ? "text-white/80" : "text-slate-500"}`}>{d}</p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ---------- SECTION 5B: RUANG KERJA PERUSAHAAN (Developer Management Ecosystem fase 1) ---------- */
const WORKSPACE = [
  { Icon: LayoutDashboard, t: "Dashboard perusahaan", d: "Ringkasan proyek, stok unit, prospek, transaksi, dan kinerja Mitra. Angka penjualan hanya tampil untuk peran yang berwenang." },
  { Icon: Building2, t: "Profil perusahaan", d: "Logo, alamat, kontak, dan legalitas perusahaan. Nama perusahaan otomatis dipakai di semua proyek Anda." },
  { Icon: Users, t: "Tim & peran", d: "Undang staf kantor dengan akun masing-masing, tetapkan perannya, dan nonaktifkan akses kapan saja." },
  { Icon: Boxes, t: "Inventori unit", d: "Satu tabel stok untuk semua proyek. Siapa yang boleh mengubah harga atau status diatur per peran." },
];
const ROLE_NAMES = ["Company Owner", "Director", "Project Manager", "Sales Manager", "Sales Admin", "Finance", "Legal", "Construction Manager", "Marketing", "Staff"];
function CompanyWorkspace() {
  return (
    <section className="py-20 md:py-28 bg-[#0A1033] text-white">
      <Container>
        <SectionTitle
          Icon={Users}
          eyebrow="Ruang kerja perusahaan"
          dark
          title={<>Satu Akun Perusahaan. <span className="text-[#8FA0FF]">Seluruh Tim Bekerja Bersama.</span></>}
          desc="Developer tidak bekerja sendirian. Ajak tim kantor ke dashboard yang sama, dengan hak akses sesuai peran masing-masing."
        />
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {WORKSPACE.map(({ Icon, t, d }) => (
            <article key={t} className="hj-dp-card rounded-[22px] border border-white/10 bg-white/[0.04] p-6" data-reveal>
              <span className="w-11 h-11 rounded-xl bg-white/10 text-white inline-flex items-center justify-center"><Icon className="w-5 h-5" aria-hidden="true" /></span>
              <h3 className="mt-5 text-[18px] font-bold text-white">{t}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-white/70">{d}</p>
            </article>
          ))}
        </div>
        <div className="mt-10 rounded-[22px] border border-white/10 bg-white/[0.04] p-6 md:p-7" data-reveal>
          <p className="flex items-center gap-2 text-[15px] font-bold"><ShieldCheck className="w-5 h-5 text-[#4ADE80]" aria-hidden="true" /> 10 peran siap pakai</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {ROLE_NAMES.map((r) => <li key={r} className="h-9 px-3.5 rounded-full border border-white/15 bg-white/[0.06] text-[13.5px] font-semibold text-white/85 inline-flex items-center">{r}</li>)}
          </ul>
          <p className="mt-4 text-[13.5px] leading-relaxed text-white/60">Hak akses diperiksa di server, bukan hanya disembunyikan di layar. Setiap perubahan harga, status unit, dan anggota tim tercatat beserta nama pelakunya. Akun Mitra tidak dapat merangkap sebagai staf developer.</p>
        </div>
      </Container>
    </section>
  );
}

/* ---------- SECTION 6: CARA KERJA ---------- */
const STEPS = [
  { Icon: ClipboardCheck, t: "Daftar", d: "Daftarkan perusahaan atau profil developer lewat formulir singkat." },
  { Icon: ShieldCheck, t: "Verifikasi", d: "Tim Huniaja meninjau data dan dokumen usaha yang Anda unggah." },
  { Icon: Building2, t: "Masukkan proyek", d: "Isi informasi proyek, tipe unit, harga, spesifikasi, dan ketersediaan." },
  { Icon: Megaphone, t: "Aktivasi pasar", d: "Setelah akun diverifikasi, PKS tertulis disiapkan dan ditandatangani secara elektronik. Proyek tayang setelah lolos pemeriksaan." },
  { Icon: TrendingUp, t: "Pantau dan kembangkan", d: "Kelola prospek, aktivitas mitra, booking, dan penjualan dari dashboard." },
];
function HowItWorks() {
  return (
    <section id="cara-kerja" className="py-20 md:py-28 bg-[#F2F4F7] scroll-mt-20">
      <Container>
        <SectionTitle Icon={Route} eyebrow="Cara kerja" title={<>Mulai dari Bergabung, <span className="text-[#001DF3]">Hingga Proyek Anda Terhubung dengan Pasar.</span></>} />
        <ol className="mt-14 relative grid grid-cols-1 lg:grid-cols-5 gap-4 lg:gap-5">
          <span className="hidden lg:block absolute top-[27px] left-[10%] right-[10%] h-px bg-gradient-to-r from-[#001DF3]/10 via-[#001DF3]/40 to-[#001DF3]/10" aria-hidden="true" />
          {STEPS.map(({ Icon, t, d }, i) => (
            <li key={t} className="relative flex lg:flex-col gap-4 lg:gap-0 lg:text-center lg:items-center" data-reveal>
              <span className="relative z-10 w-14 h-14 rounded-2xl bg-white border border-slate-200 text-[#001DF3] inline-flex items-center justify-center shrink-0 shadow-[0_14px_30px_-18px_rgba(16,24,40,0.5)]">
                <Icon className="w-6 h-6" aria-hidden="true" />
              </span>
              <div className="lg:mt-5">
                <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#001DF3]">Langkah {i + 1}</p>
                <h3 className="mt-1 text-[17px] font-bold text-[#101828]">{t}</h3>
                <p className="mt-1.5 text-[14px] text-slate-500 leading-relaxed">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-12 flex justify-center">
          <PrimaryBtn href="#daftar" cta="daftarkan_developer" where="cara_kerja">Daftarkan Developer</PrimaryBtn>
        </div>
      </Container>
    </section>
  );
}

/* ---------- SECTION 7: DASHBOARD (contoh tampilan) ---------- */
const KPI = [
  ["Total proyek", "3"],
  ["Total unit", "248"],
  ["Unit tersedia", "131"],
  ["Unit terbooking", "64"],
  ["Prospek masuk", "182"],
  ["Prospek diproses", "47"],
];
const BARS = [32, 44, 38, 56, 49, 68, 61, 74];
const BOOKINGS = [
  ["Tipe 45 · Blok B-12", "Menunggu pembayaran", "bg-[#FFF6DB] text-[#8A6100]"],
  ["Tipe 36 · Blok A-03", "Pembayaran terverifikasi", "bg-[#E7F8EA] text-[#0B7A1B]"],
  ["Tipe 54 · Blok C-07", "Proses KPR", "bg-[#EEF1FF] text-[#001DF3]"],
  ["Tipe 36 · Blok A-09", "Serah terima", "bg-slate-100 text-slate-600"],
];
const MENU = [
  [LayoutDashboard, "Dashboard perusahaan", true],
  [Boxes, "Inventori unit"],
  [Users, "Tim & peran"],
  [Building2, "Proyek & unit"],
  [FileSignature, "Perjanjian kerja sama"],
  [Contact, "Prospek"],
  [Users, "Mitra"],
  [UserRound, "Pembeli"],
  [Wallet, "Komisi mitra"],
  [BarChart3, "Laporan"],
];
function DashboardMock() {
  return (
    <div className="rounded-[24px] bg-white border border-slate-200 shadow-[0_50px_100px_-50px_rgba(16,24,40,0.6)] overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100 bg-slate-50">
        <span className="w-2.5 h-2.5 rounded-full bg-[#FF5F57]" />
        <span className="w-2.5 h-2.5 rounded-full bg-[#FEBC2E]" />
        <span className="w-2.5 h-2.5 rounded-full bg-[#28C840]" />
        <span className="ml-3 text-[12px] text-slate-400 truncate">huniaja.com/dashboard</span>
        <DemoBadge className="ml-auto" />
      </div>
      <div className="flex">
        <aside className="hidden md:block w-52 shrink-0 border-r border-slate-100 p-3">
          {MENU.map(([I, l, on]) => (
            <div key={l} className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-[12.5px] ${on ? "bg-[#001DF3] text-white font-semibold" : "text-slate-500"}`}>
              <I className="w-4 h-4" aria-hidden="true" />
              <span className="truncate">{l}</span>
            </div>
          ))}
        </aside>
        <div className="flex-1 min-w-0 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[15px] font-bold text-[#101828] truncate">Ringkasan penjualan</p>
              <p className="text-[11.5px] text-slate-400">Data ilustrasi, bukan data nyata Huniaja</p>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11.5px] text-slate-500 border border-slate-200 rounded-lg px-2.5 py-1.5">
              <Bell className="w-3.5 h-3.5" aria-hidden="true" /> 3 notifikasi
            </span>
          </div>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
            {KPI.map(([l, v]) => (
              <div key={l} className="rounded-xl border border-slate-200 p-3">
                <p className="text-[11px] text-slate-500 truncate">{l}</p>
                <p className="mt-1 text-[20px] font-bold text-[#101828] tabular-nums">{v}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-1 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-3 rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between">
                <p className="text-[12.5px] font-bold text-[#101828]">Prospek per bulan</p>
                <p className="text-[11px] text-slate-400">8 bulan</p>
              </div>
              <div className="mt-4 h-28 flex items-end gap-2" aria-hidden="true">
                {BARS.map((h, i) => (
                  <div key={i} className="flex-1 rounded-t-md bg-[#001DF3]" style={{ height: `${h}%`, opacity: 0.35 + i * 0.08 }} />
                ))}
              </div>
            </div>
            <div className="lg:col-span-2 rounded-xl border border-slate-200 p-4">
              <p className="text-[12.5px] font-bold text-[#101828]">Aktivitas mitra</p>
              <ul className="mt-3 space-y-2.5 text-[12px] text-slate-600">
                <li className="flex justify-between gap-2"><span className="truncate">Klik link referral</span><b className="tabular-nums text-[#101828]">326</b></li>
                <li className="flex justify-between gap-2"><span className="truncate">Prospek dari mitra</span><b className="tabular-nums text-[#101828]">58</b></li>
                <li className="flex justify-between gap-2"><span className="truncate">Survei terjadwal</span><b className="tabular-nums text-[#101828]">14</b></li>
                <li className="flex justify-between gap-2"><span className="truncate">Booking dari mitra</span><b className="tabular-nums text-[#101828]">9</b></li>
              </ul>
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-slate-200 overflow-hidden">
            <p className="px-4 pt-3 text-[12.5px] font-bold text-[#101828]">Riwayat booking</p>
            <ul className="mt-2 divide-y divide-slate-100">
              {BOOKINGS.map(([u, s, c]) => (
                <li key={u} className="px-4 py-2.5 flex items-center justify-between gap-3 text-[12px]">
                  <span className="text-slate-600 truncate">{u}</span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 font-semibold ${c}`}>{s}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
function PhoneMock() {
  return (
    <div className="w-[240px] rounded-[38px] bg-[#0A1033] p-2.5 shadow-[0_40px_80px_-30px_rgba(16,24,40,0.7)]">
      <div className="rounded-[30px] bg-white overflow-hidden">
        <div className="px-4 pt-4 pb-3 bg-[#001DF3] text-white">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-bold">Prospek</p>
            <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wide">Contoh</span>
          </div>
          <p className="mt-2 text-[22px] font-bold tabular-nums">47</p>
          <p className="text-[10.5px] text-white/75">sedang ditindaklanjuti</p>
        </div>
        <ul className="divide-y divide-slate-100">
          {[
            ["Prospek #1042", "Survei Sabtu", "bg-[#EEF1FF] text-[#001DF3]"],
            ["Prospek #1039", "Simulasi KPR", "bg-[#FFF6DB] text-[#8A6100]"],
            ["Prospek #1031", "Booking", "bg-[#E7F8EA] text-[#0B7A1B]"],
            ["Prospek #1027", "Dihubungi", "bg-slate-100 text-slate-600"],
          ].map(([n, s, c]) => (
            <li key={n} className="px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11.5px] font-semibold text-[#101828] truncate">{n}</p>
                <p className="text-[10px] text-slate-400">dari mitra</p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${c}`}>{s}</span>
            </li>
          ))}
        </ul>
        <div className="h-6" />
      </div>
    </div>
  );
}
function DashboardPreview() {
  return (
    <section className="py-20 md:py-28 overflow-hidden">
      <Container>
        <SectionTitle
          Icon={LayoutDashboard}
          eyebrow="Dashboard developer"
          title={<>Semua Informasi Proyek <span className="text-[#001DF3]">dalam Satu Dashboard.</span></>}
          desc="Proyek, unit, prospek, aktivitas mitra, booking, dan laporan dalam satu layar, di laptop maupun HP. Angka di bawah hanya ilustrasi."
        />
        <div className="mt-12 relative" data-reveal>
          <div className="lg:mr-[150px]">
            <DashboardMock />
          </div>
          <div className="hidden lg:block absolute right-0 -bottom-10">
            <PhoneMock />
          </div>
        </div>
      </Container>
    </section>
  );
}

/* ---------- SECTION 8: JARINGAN MITRA ---------- */
function PartnerNetwork() {
  const items = [
    { Icon: Megaphone, t: "Mitra memperkenalkan proyek", d: "Proyek yang sudah tayang bisa ditambahkan mitra ke daftar pemasarannya." },
    { Icon: MessageCircle, t: "Calon pembeli bertanya", d: "Prospek dari link referral mitra tercatat otomatis di dashboard Anda." },
    { Icon: MapPin, t: "Survei lokasi", d: "Jadwal survei dan tindak lanjut tercatat pada prospek yang sama." },
    { Icon: Network, t: "Distribusi terpantau", d: "Klik, prospek, dan booking dari tiap mitra terlihat per proyek." },
  ];
  return (
    <section className="py-20 md:py-28 bg-[#F2F4F7]">
      <Container className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-5" data-reveal>
          <Eyebrow Icon={Users} label="Jaringan mitra" />
          <h2 className="mt-4 text-[28px] sm:text-[36px] md:text-[40px] font-bold hj-display leading-[1.1] text-[#101828]">
            Perluas Peluang Penjualan <span className="text-[#001DF3]">Melalui Jaringan Mitra.</span>
          </h2>
          <p className="mt-5 text-[16px] text-slate-600 leading-relaxed">
            Setiap mitra memiliki jaringan, pengalaman, dan cara tersendiri dalam menjangkau calon pembeli. Melalui ekosistem Huniaja, developer berkesempatan menghubungkan proyek dengan mitra yang membantu memperluas aktivitas pemasaran.
          </p>
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 flex gap-3">
            <FileSignature className="w-5 h-5 text-[#001DF3] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-[13.5px] text-slate-600 leading-relaxed">
              Distribusi proyek, bagi hasil mitra, atribusi referral, dan hak pemasaran mengikuti kebijakan Huniaja serta Perjanjian Kerja Sama (PKS) yang disepakati. Mitra Huniaja bukan broker properti berlisensi; penawaran harga dan transaksi ditangani developer dan tim Huniaja.
            </p>
          </div>
        </div>
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {items.map(({ Icon, t, d }) => (
            <article key={t} className="hj-dp-card rounded-[22px] bg-white border border-slate-200 p-6" data-reveal>
              <span className="w-11 h-11 rounded-xl bg-[#00B512]/10 text-[#00B512] inline-flex items-center justify-center">
                <Icon className="w-5 h-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[17px] font-bold text-[#101828]">{t}</h3>
              <p className="mt-1.5 text-[14px] text-slate-500 leading-relaxed">{d}</p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ---------- SECTION 9: CONTOH KARTU PROYEK (ilustrasi bergerak, hanya CSS + SVG) ---------- */
// Jendela dalam grid: [x, y, lebar, tinggi]
const winGrid = (x, y, cols, rows, w, h, gx, gy) => {
  const a = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) a.push([x + c * (w + gx), y + r * (h + gy), w, h]);
  return a;
};
const SHOWCASE = [
  {
    type: "Rumah tapak",
    bg: "linear-gradient(160deg,#4A62FF 0%,#001DF3 72%)",
    body: "#101828",
    roof: "#0A1033",
    blds: [
      { x: 34, y: 84, w: 86, h: 48, roof: "26,86 77,50 128,86", wins: [[46, 96, 16, 13], [92, 96, 16, 13]], door: [69, 106, 16, 26] },
      { x: 160, y: 92, w: 74, h: 40, roof: "152,94 197,63 242,94", wins: [[171, 102, 13, 11], [210, 102, 13, 11]], door: [190, 112, 14, 20] },
    ],
    tree: [268, 106],
  },
  {
    type: "Townhouse",
    bg: "linear-gradient(160deg,#2B3A9E 0%,#0A1033 75%)",
    body: "#001DF3",
    roof: "#0016C4",
    blds: [0, 1, 2, 3].map((i) => {
      const x = 28 + 62 * i;
      const y = i % 2 ? 64 : 56;
      return { x, y, w: 58, h: 132 - y, cap: [x - 3, y - 6, 64, 8], wins: winGrid(x + 9, y + 12, 2, 2, 14, 14, 12, 12), door: [x + 22, 114, 14, 18] };
    }),
  },
  {
    type: "Ruko / komersial",
    bg: "linear-gradient(160deg,#1FCB33 0%,#00800D 80%)",
    body: "#101828",
    roof: "#0A1033",
    blds: [0, 1, 2].map((i) => {
      const x = 44 + 74 * i;
      return { x, y: 40, w: 68, h: 92, cap: [x - 3, 34, 74, 8], wins: winGrid(x + 8, 50, 3, 2, 12, 14, 8, 10), awning: [x - 2, 93, 72, 7], shop: [x + 7, 105, 54, 27] };
    }),
  },
];

function ShowcaseScene({ s }) {
  let w = 0;
  return (
    <svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id={`hj-sc-glow-${s.type.length}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* lapisan jauh: cahaya dan awan */}
      <g className="hj-sc-far">
        <circle className="hj-sc-light" cx="236" cy="34" r="46" fill={`url(#hj-sc-glow-${s.type.length})`} />
        <g className="hj-sc-cloud" style={{ "--cdur": "26s" }} fill="#fff" opacity=".22">
          <ellipse cx="62" cy="36" rx="26" ry="9" />
          <ellipse cx="78" cy="30" rx="16" ry="10" />
        </g>
        <g className="hj-sc-cloud" style={{ "--cdur": "34s", "--cx": "-28px" }} fill="#fff" opacity=".16">
          <ellipse cx="170" cy="22" rx="22" ry="7" />
          <ellipse cx="183" cy="17" rx="12" ry="8" />
        </g>
      </g>
      {/* lapisan dekat: bangunan naik bertahap, jendela menyala bergantian */}
      <g className="hj-sc-near">
        <rect x="0" y="132" width="300" height="18" fill={s.roof} opacity=".35" />
        {s.blds.map((b, i) => (
          <g key={i} className="hj-sc-bld" style={{ "--bd": `${0.2 + i * 0.12}s` }}>
            {b.roof && <polygon points={b.roof} fill={s.roof} />}
            {b.cap && <rect x={b.cap[0]} y={b.cap[1]} width={b.cap[2]} height={b.cap[3]} rx="2" fill={s.roof} />}
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="2" fill={s.body} />
            {b.awning && <rect x={b.awning[0]} y={b.awning[1]} width={b.awning[2]} height={b.awning[3]} rx="2" fill="#fff" opacity=".85" />}
            {[...b.wins, ...(b.shop ? [b.shop] : [])].map((r, k) => {
              w += 1;
              return (
                <rect key={k} className="hj-sc-win" style={{ "--wd": `${((w * 1.37) % 6.5).toFixed(2)}s` }} x={r[0]} y={r[1]} width={r[2]} height={r[3]} rx="1.5" fill="#fff" />
              );
            })}
            {b.door && <rect x={b.door[0]} y={b.door[1]} width={b.door[2]} height={b.door[3]} rx="1.5" fill="#fff" opacity=".18" />}
          </g>
        ))}
        {s.tree && (
          <g className="hj-sc-bld" style={{ "--bd": "0.5s" }}>
            <rect x={s.tree[0] - 2} y={s.tree[1] + 8} width="4" height={132 - s.tree[1] - 8} fill={s.roof} />
            <circle cx={s.tree[0]} cy={s.tree[1]} r="15" fill="#00B512" />
          </g>
        )}
      </g>
    </svg>
  );
}

// Paralaks ringan, hanya untuk mouse (desktop)
const scMove = (e) => {
  if (e.pointerType !== "mouse") return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
};
const scLeave = (e) => e.currentTarget.style.setProperty("--mx", "0");

function Showcase() {
  return (
    <section className="py-20 md:py-28">
      <Container>
        <SectionTitle
          Icon={Building2}
          eyebrow="Tampilan proyek"
          title={<>Setiap Proyek Memiliki Cerita. <span className="text-[#001DF3]">Saatnya Lebih Banyak Orang Mengenalnya.</span></>}
          desc="Seperti inilah proyek Anda tampil di marketplace. Kartu di bawah adalah contoh tampilan, bukan proyek partner."
        />
        <div className="hj-sc mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" data-reveal>
          {SHOWCASE.map((s, n) => (
            <div key={s.type} className="hj-sc-card" style={{ "--cd": `${n * 0.16}s` }}>
              <article className="hj-dp-card h-full rounded-[22px] bg-white border border-slate-200 overflow-hidden" onPointerMove={scMove} onPointerLeave={scLeave}>
                <div className="relative h-44 overflow-hidden" style={{ background: s.bg }}>
                  <ShowcaseScene s={s} />
                  <DemoBadge className="absolute left-3 top-3" />
                </div>
                <div className="p-5">
                  <p className="hj-sc-info text-[12px] font-semibold text-[#001DF3]" style={{ "--id": "0.55s" }}>{s.type}</p>
                  <h3 className="hj-sc-info mt-1 text-[17px] font-bold text-[#101828]" style={{ "--id": "0.67s" }}>Nama Proyek Anda</h3>
                  <p className="hj-sc-info mt-1 text-[13.5px] text-slate-500 flex items-center gap-1.5" style={{ "--id": "0.79s" }}>
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />Lokasi proyek
                  </p>
                  <p className="hj-sc-info mt-0.5 text-[13.5px] text-slate-500 flex items-center gap-1.5" style={{ "--id": "0.91s" }}>
                    <Building2 className="w-3.5 h-3.5" aria-hidden="true" />Nama perusahaan Anda
                  </p>
                  <p className="hj-sc-info mt-3 text-[13px]" style={{ "--id": "1.03s" }}>
                    <span className="hj-sc-price">Kisaran harga tampil setelah diverifikasi</span>
                  </p>
                </div>
              </article>
            </div>
          ))}
        </div>
        <div className="mt-8 text-center">
          <Link to="/proyek" onClick={() => trackCta("lihat_proyek", "showcase")} className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#001DF3] hover:underline underline-offset-4">
            Lihat proyek yang sudah tayang di marketplace <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </Container>
    </section>
  );
}

/* ---------- SECTION 10 + 11: KEMITRAAN DAN KEPERCAYAAN ---------- */
const PRINCIPLES = [
  "Transparansi informasi proyek",
  "Kejelasan hak dan tanggung jawab",
  "Pengelolaan prospek bersama",
  "Ketentuan pemasaran yang jelas",
  "Ketentuan distribusi mitra",
  "Bagi hasil berdasarkan kesepakatan tertulis",
  "Pelaporan dan evaluasi berkala",
  "Perlindungan data dan informasi",
];
const TRUST = [
  { Icon: ShieldCheck, t: "Verifikasi developer dan proyek", d: "Dokumen usaha dan legalitas proyek diperiksa tim Huniaja sebelum tayang." },
  { Icon: Boxes, t: "Informasi properti terorganisasi", d: "Harga dan status unit diperbarui dari satu dashboard." },
  { Icon: Lock, t: "Data dikelola bertanggung jawab", d: "Dokumen legal diunggah secara privat; data pribadi mengikuti Kebijakan Privasi." },
  { Icon: FileSignature, t: "Kerja sama tertulis", d: "Hak, kewajiban, dan bagi hasil dituangkan dalam PKS." },
  { Icon: FileText, t: "Aktivitas terdokumentasi", d: "Perubahan harga, status unit, dan tahapan transaksi tercatat." },
  { Icon: MessageCircle, t: "Dukungan koordinasi", d: "Tim kemitraan Huniaja membantu komunikasi dan koordinasi." },
];
function Partnership() {
  return (
    <section className="py-20 md:py-28 bg-[#0A1033] text-white">
      <Container>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5" data-reveal>
            <Eyebrow Icon={Handshake} label="Model kemitraan" dark />
            <h2 className="mt-4 text-[28px] sm:text-[36px] md:text-[40px] font-bold hj-display leading-[1.1]">
              Kemitraan yang Dibangun untuk <span className="text-[#8FA0FF]">Tumbuh Bersama.</span>
            </h2>
            <p className="mt-5 text-[16px] text-white/70 leading-relaxed">
              Setiap kerja sama dituangkan dalam Perjanjian Kerja Sama (PKS) tertulis dengan Huniaja sebagai pengelola platform huniaja.com. PKS disiapkan dan ditandatangani secara elektronik setelah akun diverifikasi; ketentuan biaya, bagi hasil, dan cakupan proyek dibahas bersama tim kemitraan sebelum proyek tayang.
            </p>
            <ul className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {PRINCIPLES.map((p) => (
                <li key={p} className="flex gap-2.5 text-[14.5px] text-white/85">
                  <Check className="w-4 h-4 mt-0.5 text-[#00B512] shrink-0" aria-hidden="true" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-7" data-reveal>
            <p className="text-[12px] font-bold uppercase tracking-[0.1em] text-white/45">Kepercayaan dibangun dari sistem yang jelas</p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TRUST.map(({ Icon, t, d }) => (
                <div key={t} className="rounded-[20px] border border-white/10 bg-white/[0.04] p-5">
                  <Icon className="w-5 h-5 text-[#8FA0FF]" aria-hidden="true" />
                  <p className="mt-3 text-[15px] font-bold">{t}</p>
                  <p className="mt-1 text-[13.5px] text-white/60 leading-relaxed">{d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}

/* ---------- SECTION 12: FAQ ---------- */
const FAQ = [
  ["Apa itu Huniaja Developer Partnership?", "Program kerja sama bagi developer untuk menayangkan proyek di marketplace Huniaja, menghubungkannya dengan mitra Huniaja, serta mengelola unit, prospek, booking, dan laporan penjualan dari dashboard developer."],
  ["Siapa yang dapat bergabung?", "Developer, perusahaan pengembang, dan pemilik proyek properti yang dapat menunjukkan dokumen usaha dan legalitas proyek untuk diverifikasi tim Huniaja."],
  ["Apakah developer harus memiliki banyak proyek?", "Tidak. Anda bisa mulai dari satu proyek dan menambahkan proyek lain kapan saja."],
  ["Bagaimana proses pendaftaran developer?", "Isi formulir singkat di halaman ini. Akun Anda langsung dibuat dengan status menunggu verifikasi. Setelah itu lengkapi profil dan dokumen usaha di dashboard, lalu tim Huniaja meninjau dan menghubungi Anda. Setelah akun diverifikasi, PKS tertulis disiapkan dan ditandatangani secara elektronik."],
  ["Dokumen apa saja yang dibutuhkan?", "Untuk verifikasi akun: NIB atau izin usaha, akta perusahaan, NPWP perusahaan, dan KTP direktur. Dokumen legal proyek diunggah secara privat saat Anda menambahkan proyek."],
  ["Bagaimana cara memasukkan proyek?", "Di menu Proyek & unit pada dashboard: isi foto, lokasi, kategori, fasilitas, legalitas, dan brosur, lalu tambahkan unit beserta harganya. Setelah lengkap, ajukan untuk tayang."],
  ["Apakah proyek akan dipasarkan oleh mitra?", "Proyek yang sudah tayang dapat dimasukkan mitra Huniaja ke daftar pemasaran mereka dan dibagikan lewat link referral, sesuai pengaturan dan PKS. Mitra bukan broker properti berlisensi; penawaran harga dan transaksi ditangani developer dan tim Huniaja."],
  ["Bagaimana sistem bagi hasil mitra?", "Kebijakan bagi hasil mitra diatur per proyek di dashboard dan mengikuti PKS yang disepakati. Besarannya dibahas bersama tim kemitraan; kami tidak menampilkan angka umum di halaman ini."],
  ["Apakah ada biaya bergabung?", "Pendaftaran akun developer gratis. Ketentuan biaya layanan atas transaksi dituangkan tertulis dalam PKS, yang disiapkan setelah akun diverifikasi dan dibahas bersama tim kemitraan sebelum proyek tayang."],
  ["Bagaimana developer memantau prospek?", "Melalui menu Prospek: setiap prospek dari halaman proyek dan dari mitra tercatat lengkap dengan status, catatan, riwayat aktivitas, dan mitra yang menangani."],
  ["Bagaimana jika proyek memiliki banyak tipe unit?", "Setiap unit dapat diisi harga, luas, jumlah kamar, spesifikasi, dan status masing-masing: Tersedia, Dipesan, Booked, Terjual, atau Tidak tersedia."],
  ["Bagaimana proses pembaruan harga dan stok?", "Ubah langsung di dashboard. Perubahan harga dan status unit tersimpan dalam riwayat dan tampil di marketplace serta katalog mitra."],
  ["Apakah developer dapat mengelola beberapa proyek?", "Ya. Satu akun developer dapat mengelola beberapa proyek sekaligus."],
  ["Apakah tim kantor bisa ikut memakai dashboard?", "Bisa. Pemilik akun developer (Company Owner) mengundang staf lewat menu Tim & peran dan memilih perannya, misalnya Director, Project Manager, Sales Admin, Finance, atau Legal. Setiap staf masuk dengan akun Huniaja sendiri dan email terverifikasi, lalu hanya melihat dan mengubah yang diizinkan perannya."],
  ["Bagaimana proses booking dan transaksi?", "Pembeli mengajukan booking unit, developer mengonfirmasi dan memverifikasi pembayaran, lalu transaksi berlanjut per tahap sampai serah terima, semuanya tercatat di dashboard. Pembeli membayar langsung kepada developer; Huniaja tidak memegang dana pembeli. Komisi Huniaja dibayarkan developer sesuai PKS."],
  ["Siapa yang dapat dihubungi jika membutuhkan bantuan?", "Tim kemitraan Huniaja melalui WhatsApp atau halaman Kontak. Developer yang sudah terdaftar juga dapat memakai menu Bantuan di dashboard."],
];
function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section className="py-20 md:py-28">
      <Container>
        <SectionTitle Icon={MessageCircle} eyebrow="Pertanyaan umum" title={<>Yang Sering Ditanyakan <span className="text-[#001DF3]">Developer.</span></>} />
        <div className="mt-12 max-w-3xl mx-auto divide-y divide-slate-200 border-y border-slate-200">
          {FAQ.map(([q, a], i) => {
            const on = open === i;
            return (
              <div key={q}>
                <h3>
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-controls={`dp-faq-${i}`}
                    onClick={() => setOpen(on ? -1 : i)}
                    className="w-full flex items-center justify-between gap-4 py-5 text-left text-[16px] font-semibold text-[#101828] hover:text-[#001DF3] transition"
                  >
                    {q}
                    <ChevronDown className={`w-5 h-5 shrink-0 text-slate-400 transition ${on ? "rotate-180 text-[#001DF3]" : ""}`} aria-hidden="true" />
                  </button>
                </h3>
                <div id={`dp-faq-${i}`} hidden={!on} className="pb-5 pr-8 text-[15px] text-slate-600 leading-relaxed">
                  {a}
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-6 text-center text-[14px] text-slate-500">
          Pertanyaan lain?{" "}
          <a href={WA_URL(WA_MSG)} target="_blank" rel="noopener noreferrer" onClick={() => trackCta("konsultasi", "faq")} className="font-semibold text-[#001DF3] hover:underline underline-offset-4">
            Tanyakan ke tim kemitraan
          </a>
        </p>
      </Container>
    </section>
  );
}

/* ---------- FORMULIR PENDAFTARAN ---------- */
const EMPTY = { company_name: "", name: "", email: "", phone: "", city: "", website: "", password: "", consent: false, hp: "" };
function Field({ label, optional, children, hint }) {
  return (
    <label className="block">
      <span className="text-[13px] font-semibold text-[#101828]">
        {label} {optional && <span className="font-normal text-slate-400">(opsional)</span>}
      </span>
      <div className="mt-1.5">{children}</div>
      {hint && <span className="mt-1 block text-[12px] text-slate-400">{hint}</span>}
    </label>
  );
}
const inputCls = "w-full h-12 rounded-xl border border-slate-300 bg-white px-4 text-[15px] text-[#101828] placeholder:text-slate-400 focus:outline-none focus:border-[#001DF3] focus:ring-4 focus:ring-[#001DF3]/10 transition";

function RegisterForm() {
  const { user, refresh } = useAuth();
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const started = useRef(false);
  const set = (k) => (e) => {
    if (!started.current) {
      started.current = true;
      trackCta("mulai_isi_form", "form");
    }
    setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (f.hp) return; // isian jebakan bot
    const email = f.email.trim().toLowerCase();
    if (f.company_name.trim().length < 2) return setErr("Isi nama perusahaan atau developer.");
    if (f.name.trim().length < 2) return setErr("Isi nama penanggung jawab.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setErr("Email belum benar.");
    if (f.phone.replace(/\D/g, "").length < 9) return setErr("Nomor WhatsApp belum benar.");
    if (f.city.trim().length < 2) return setErr("Isi kota operasional.");
    if (f.password.length < 8) return setErr("Kata sandi minimal 8 karakter.");
    if (!f.consent) return setErr("Centang persetujuan Kebijakan Privasi dan Syarat & Ketentuan.");
    setBusy(true);
    setErr("");
    try {
      await userApi.post("/auth/register", {
        role: "developer",
        company_name: f.company_name.trim(),
        name: f.name.trim(),
        email,
        phone: f.phone.trim(),
        address: `Kota operasional: ${f.city.trim()}`,
        website: f.website.trim(),
        password: f.password,
        consent: true,
      });
      setDone(true);
      try {
        const p = { page: PATH, ...utm() };
        track("CompleteRegistration", { content_name: "developer_partnership" });
        trackCustom("DeveloperPartnershipSubmit", p);
        (window.dataLayer = window.dataLayer || []).push({ event: "dev_partnership_submit", ...p });
      } catch {
        /* abaikan */
      }
      refresh();
    } catch (ex) {
      setErr(errText(ex, "Pendaftaran gagal. Coba lagi."));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-[24px] bg-white border border-slate-200 p-7 md:p-9 text-center shadow-[0_40px_80px_-50px_rgba(16,24,40,0.6)]" role="status">
        <span className="mx-auto w-14 h-14 rounded-2xl bg-[#00B512]/10 text-[#00B512] inline-flex items-center justify-center">
          <Check className="w-7 h-7" aria-hidden="true" />
        </span>
        <h3 className="mt-5 text-[22px] font-bold text-[#101828]">Terima kasih telah tertarik menjadi partner Huniaja.</h3>
        <p className="mt-3 text-[15px] text-slate-600 leading-relaxed">
          Data Anda telah kami terima. Tim kemitraan akan melakukan peninjauan dan menghubungi Anda melalui kontak yang diberikan.
        </p>
        <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#FFF6DB] text-[#8A6100] px-3 py-1.5 text-[13px] font-semibold">Status akun: menunggu verifikasi</p>
        <div className="mt-6">
          <Link to="/dashboard?menu=profil" className="inline-flex items-center gap-2 h-12 px-5 rounded-xl bg-[#001DF3] text-white text-[15px] font-semibold hover:bg-[#0016C2] transition">
            Lengkapi profil & dokumen <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  if (user) {
    const isDev = user.role === "developer";
    return (
      <div className="rounded-[24px] bg-white border border-slate-200 p-7 md:p-9 shadow-[0_40px_80px_-50px_rgba(16,24,40,0.6)]">
        <h3 className="text-[20px] font-bold text-[#101828]">{isDev ? "Akun developer Anda sudah terdaftar." : "Anda sedang masuk dengan akun lain."}</h3>
        <p className="mt-2 text-[15px] text-slate-600 leading-relaxed">
          {isDev
            ? "Lanjutkan dari dashboard: lengkapi dokumen, tambahkan proyek, dan pantau status verifikasi."
            : "Pendaftaran developer memakai akun tersendiri. Keluar dulu dari akun saat ini, lalu kembali ke halaman ini, atau hubungi tim kemitraan."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {isDev ? (
            <Link to="/dashboard?menu=proyek" className="inline-flex items-center gap-2 h-12 px-5 rounded-xl bg-[#001DF3] text-white text-[15px] font-semibold">
              Buka dashboard <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          ) : (
            <a href={WA_URL(WA_MSG)} target="_blank" rel="noopener noreferrer" onClick={() => trackCta("konsultasi", "form_signed_in")} className="inline-flex items-center gap-2 h-12 px-5 rounded-xl bg-[#00B512] text-white text-[15px] font-semibold">
              <MessageCircle className="w-4 h-4" aria-hidden="true" /> Konsultasikan Kemitraan
            </a>
          )}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="rounded-[24px] bg-white border border-slate-200 p-6 sm:p-8 shadow-[0_40px_80px_-50px_rgba(16,24,40,0.6)]">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <Field label="Nama perusahaan / developer">
            <input className={inputCls} value={f.company_name} onChange={set("company_name")} autoComplete="organization" placeholder="PT Contoh Properti" required maxLength={150} />
          </Field>
        </div>
        <Field label="Nama penanggung jawab">
          <input className={inputCls} value={f.name} onChange={set("name")} autoComplete="name" required maxLength={120} />
        </Field>
        <Field label="Kota operasional">
          <input className={inputCls} value={f.city} onChange={set("city")} autoComplete="address-level2" placeholder="Bekasi" required maxLength={80} />
        </Field>
        <Field label="Email bisnis">
          <input className={inputCls} type="email" inputMode="email" value={f.email} onChange={set("email")} autoComplete="email" required maxLength={150} />
        </Field>
        <Field label="Nomor WhatsApp">
          <input className={inputCls} type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" placeholder="08xxxxxxxxxx" required maxLength={20} />
        </Field>
        <Field label="Website perusahaan" optional>
          <input className={inputCls} type="url" inputMode="url" value={f.website} onChange={set("website")} autoComplete="url" placeholder="https://" maxLength={200} />
        </Field>
        <Field label="Buat kata sandi" hint="Minimal 8 karakter, untuk masuk ke dashboard developer.">
          <input className={inputCls} type="password" value={f.password} onChange={set("password")} autoComplete="new-password" required minLength={8} />
        </Field>
        {/* Isian jebakan untuk bot: tidak terlihat oleh pengguna. */}
        <div className="hidden" aria-hidden="true">
          <label>
            Jangan diisi
            <input tabIndex={-1} autoComplete="off" value={f.hp} onChange={set("hp")} />
          </label>
        </div>
      </div>
      <label className="mt-5 flex items-start gap-3 text-[13.5px] text-slate-600 leading-relaxed">
        <input type="checkbox" checked={f.consent} onChange={set("consent")} className="mt-0.5 w-5 h-5 rounded border-slate-300 accent-[#001DF3] shrink-0" />
        <span>
          Saya menyetujui{" "}
          <Link to="/kebijakan-privasi" target="_blank" className="font-semibold text-[#001DF3] hover:underline">Kebijakan Privasi</Link> dan{" "}
          <Link to="/syarat-ketentuan" target="_blank" className="font-semibold text-[#001DF3] hover:underline">Syarat & Ketentuan</Link> Huniaja.
        </span>
      </label>
      {err && (
        <p className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-[14px] text-red-700" role="alert">
          {err}{" "}
          {/terdaftar/i.test(err) && <Link to="/login" className="font-semibold underline">Masuk</Link>}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="mt-6 w-full h-12 rounded-xl bg-[#00B512] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#009A10] disabled:opacity-60 transition"
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : null}
        {busy ? "Mengirim..." : "Daftarkan Developer Anda"}
      </button>
      <p className="mt-3 text-center text-[12.5px] text-slate-400">Akun ditinjau tim Huniaja sebelum proyek dapat tayang. Pendaftaran tidak otomatis disetujui.</p>
    </form>
  );
}

function RegisterSection() {
  const next = [
    ["Kirim formulir", "Akun developer dibuat dengan status menunggu verifikasi."],
    ["Lengkapi dokumen", "Unggah NIB, akta, NPWP, dan KTP direktur dari dashboard."],
    ["Diskusi kemitraan", "Tim Huniaja meninjau data dan menghubungi Anda. Setelah akun diverifikasi, PKS tertulis disiapkan dan ditandatangani secara elektronik."],
  ];
  return (
    <section id="daftar" className="py-20 md:py-28 bg-[#F2F4F7] scroll-mt-20">
      <Container className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <div className="lg:col-span-5" data-reveal>
          <Eyebrow Icon={ClipboardCheck} label="Pendaftaran developer" />
          <h2 className="mt-4 text-[28px] sm:text-[36px] md:text-[40px] font-bold hj-display leading-[1.1] text-[#101828]">
            Daftarkan Developer Anda. <span className="text-[#001DF3]">Hanya Butuh Dua Menit.</span>
          </h2>
          <p className="mt-4 text-[16px] text-slate-600 leading-relaxed">Isi data awal di sini. Detail proyek dan dokumen bisa dilengkapi nanti dari dashboard.</p>
          <ol className="mt-8 space-y-4">
            {next.map(([t, d], i) => (
              <li key={t} className="flex gap-4">
                <span className="w-9 h-9 rounded-xl bg-[#001DF3] text-white text-[14px] font-bold inline-flex items-center justify-center shrink-0 tabular-nums">{i + 1}</span>
                <div>
                  <p className="text-[15.5px] font-bold text-[#101828]">{t}</p>
                  <p className="text-[14px] text-slate-500 leading-relaxed">{d}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-[14px] text-slate-500">
            Ingin berdiskusi dulu?{" "}
            <a href={WA_URL(WA_MSG)} target="_blank" rel="noopener noreferrer" onClick={() => trackCta("konsultasi", "form_side")} className="font-semibold text-[#001DF3] hover:underline underline-offset-4">
              Konsultasikan kemitraan lewat WhatsApp
            </a>
          </p>
        </div>
        <div className="lg:col-span-7" data-reveal>
          <RegisterForm />
        </div>
      </Container>
    </section>
  );
}

/* ---------- SECTION 13: PENUTUP ---------- */
function FinalCta() {
  return (
    <section className="py-20 md:py-28">
      <Container>
        <div className="relative overflow-hidden rounded-[32px] bg-[#0A1033] px-6 py-14 md:px-14 md:py-20 text-center text-white" data-reveal>
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true" style={{ background: "radial-gradient(60% 80% at 50% 0%, rgba(0,29,243,0.5), transparent 65%)" }} />
          <div className="relative flex flex-col items-center">
            <h2 className="text-[30px] sm:text-[40px] md:text-[48px] font-bold hj-display leading-[1.08] max-w-3xl">
              Jangan Biarkan Proyek Hebat Berhenti pada <span className="text-[#8FA0FF]">Sebuah Rencana.</span>
            </h2>
            <p className="mt-5 text-[16px] md:text-[18px] text-white/70 max-w-2xl leading-relaxed">
              Bangun peluang berikutnya bersama ekosistem yang menghubungkan proyek, mitra, dan calon pembeli.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <PrimaryBtn href="#daftar" cta="daftarkan_developer" where="penutup">Daftarkan Developer Anda</PrimaryBtn>
              <GhostBtn href={WA_URL(WA_MSG)} cta="konsultasi" where="penutup" dark external>
                <MessageCircle className="w-4 h-4" aria-hidden="true" /> Konsultasikan Kemitraan
              </GhostBtn>
            </div>
            <p className="mt-10 text-[14px] text-white/55 max-w-xl leading-relaxed">
              Setiap proyek punya potensi. Setiap kemitraan punya peluang. Mari tumbuh bersama Huniaja.
            </p>
            <p className="mt-2 text-[12px] font-bold uppercase tracking-[0.16em] text-white/40">One Ecosystem. Every Property Journey.</p>
            <p className="mt-6 text-[14px] text-white/60">
              Investor atau mitra strategis?{" "}
              <Link to="/investor-partnership" className="font-semibold text-white underline underline-offset-4 hover:text-[#8FA0FF]">
                Kerja Sama Investor
              </Link>
            </p>
          </div>
        </div>
      </Container>
    </section>
  );
}

/* ---------- tombol melayang (desktop), tidak menutupi formulir ---------- */
function StickyCta() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      const form = document.getElementById("daftar");
      const r = form ? form.getBoundingClientRect() : null;
      const nearForm = r && r.top < window.innerHeight && r.bottom > 0;
      setShow(window.scrollY > 700 && !nearForm);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div className={`hidden lg:flex fixed left-1/2 -translate-x-1/2 bottom-6 z-40 items-center gap-4 rounded-2xl bg-[#0A1033]/95 backdrop-blur px-5 py-3 text-white shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)] transition-all duration-300 ${show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"}`} aria-hidden={!show}>
      <span className="text-[14px] font-semibold whitespace-nowrap">Huniaja Developer Partnership</span>
      <a href="#daftar" tabIndex={show ? 0 : -1} onClick={() => trackCta("jadilah_partner", "sticky")} className="h-10 px-4 rounded-xl bg-[#00B512] text-white text-[14px] font-semibold inline-flex items-center gap-2 whitespace-nowrap hover:bg-[#009A10] transition">
        Jadilah Partner <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </a>
    </div>
  );
}

export default function DeveloperPartnershipPage() {
  useSeo({
    title: "Huniaja Developer Partnership | Proyek Hebat Layak Mendapatkan Pasar yang Lebih Luas",
    description:
      "Kerja sama developer di Huniaja: tayangkan proyek di marketplace, hubungkan dengan jaringan mitra, kelola unit, prospek, booking, dan laporan penjualan dalam satu dashboard. Pendaftaran gratis.",
    path: PATH,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  });
  useEffect(() => {
    rememberUtm();
  }, []);
  useReveal();
  return (
    <PageShell>
      <style>{STYLE}</style>
      <Hero />
      <Story />
      <Challenges />
      <Ecosystem />
      <Benefits />
      <CompanyWorkspace />
      <HowItWorks />
      <DashboardPreview />
      <PartnerNetwork />
      <Showcase />
      <Partnership />
      <Faq />
      <RegisterSection />
      <FinalCta />
      <StickyCta />
    </PageShell>
  );
}
