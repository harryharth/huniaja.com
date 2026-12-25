import React, { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Building2,
  HeartHandshake,
  Home,
  Heart,
  Route,
  Layers,
  TrendingUp,
  Search,
  Megaphone,
  GraduationCap,
  Network,
  ShieldCheck,
  Sprout,
  LandPlot,
  Users,
  KeyRound,
  MapPin,
} from "lucide-react";
import { PageShell, Container } from "../components/site/ui";
import { useSeo, SITE_URL } from "../lib/seo";
import { LOGO_WHITE, LOGO_WHITE_W, LOGO_WHITE_H } from "../mock";

/* Halaman Tentang Kami: cerita editorial sesuai master prompt owner (2026-12-24).
   Urutan: Hero -> The Reality -> Our Belief -> Three Pillars -> One Ecosystem -> Mission -> Vision -> Founder -> Closing.
   Semua copy dipakai persis dari master prompt; tanpa angka, riwayat, atau janji penghasilan karangan.
   Label pilar memakai Pembeli / Developer / Mitra (bukan Agen/Partner).
   Motion: reveal saat digulir (IntersectionObserver), hero bertahap + zoom pelan, pilar mendekat ke logo Huniaja
   mengikuti guliran, founder reveal, penutup sinematik. Hanya transform/opacity/stroke-dashoffset.
   Revisi visual (owner, 2026-12-24): ikon rounded (set HjIcons/Streamline Flex) dalam wadah rounded-square lembut
   di Kenyataannya, Bagaimana jika, pilar, misi, dan penutup; hero memakai komposisi ikon terhubung.
   prefers-reduced-motion -> statis. Perangkat lemah / hemat data -> kelas tk-lite (tanpa zoom, drift, dan cahaya bergerak). */

const STYLE = `
.tk-js .tk-rv{opacity:0;transform:translate3d(0,22px,0);transition:opacity .9s cubic-bezier(.22,1,.36,1) var(--d,0s),transform 1s cubic-bezier(.22,1,.36,1) var(--d,0s)}
.tk-js .tk-rv.tk-in{opacity:1;transform:none}
.tk-js .tk-founder-img{opacity:0;transform:scale(.94);transition:opacity 1.1s ease,transform 1.4s cubic-bezier(.22,1,.36,1)}
.tk-js .tk-in .tk-founder-img{opacity:1;transform:none}
.tk-mask{display:block;overflow:hidden;padding-bottom:.1em;margin-bottom:-.1em}
.tk-word{display:inline-block;opacity:0;transform:translate3d(0,105%,0);animation:tkRise 1.1s cubic-bezier(.22,1,.36,1) forwards;animation-delay:var(--d,0s)}
.tk-fade{opacity:0;animation:tkFade 1s cubic-bezier(.22,1,.36,1) forwards;animation-delay:var(--d,0s)}
.tk-zoom{animation:tkZoom 24s ease-in-out infinite alternate}
.tk-drift{animation:tkDrift 14s ease-in-out infinite alternate}
.tk-glow{animation:tkGlow 18s ease-in-out infinite alternate}
.tk-progress{transform:scaleX(var(--sp,0));transform-origin:0 50%}
.tk-eco{--ep:1}
.tk-node{transform:translate(-50%,-50%) translate3d(calc((1 - var(--ep)) * var(--fx)),calc((1 - var(--ep)) * var(--fy)),0);opacity:calc(.35 + var(--ep) * .65)}
.tk-link{stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--ep))}
.tk-core{transform:translate(-50%,-50%) scale(calc(.82 + var(--ep) * .18));opacity:calc(.25 + var(--ep) * .75)}
.tk-ring{opacity:0;transform:translate(-50%,-50%)}
.tk-eco-done .tk-ring{animation:tkRing 3.2s ease-out infinite}
.tk-card{transition:transform .5s cubic-bezier(.22,1,.36,1),box-shadow .5s ease,border-color .5s ease}
.tk-card:hover{transform:translateY(-4px);box-shadow:0 24px 48px -28px rgba(16,24,40,.35);border-color:rgba(0,29,243,.25)}
.tk-cta{transition:transform .35s cubic-bezier(.22,1,.36,1),background-color .3s ease,box-shadow .35s ease}
.tk-cta:hover{transform:translateY(-2px)}
.tk-cta svg{transition:transform .35s cubic-bezier(.22,1,.36,1)}
.tk-cta:hover svg{transform:translateX(3px)}
.tk-pillar{transition:transform .5s cubic-bezier(.22,1,.36,1),box-shadow .5s ease}
.tk-pillar:hover{transform:translateY(-6px);box-shadow:0 30px 60px -32px var(--sh)}
.tk-js .tk-rv .tk-badge{opacity:0;transform:translate3d(-12px,12px,0) scale(.6);transition:opacity .7s ease .35s,transform .9s cubic-bezier(.34,1.56,.64,1) .35s}
.tk-js .tk-rv.tk-in .tk-badge{opacity:1;transform:none}
@keyframes tkRise{to{opacity:1;transform:none}}
@keyframes tkFade{from{opacity:0;transform:translate3d(0,12px,0)}to{opacity:1;transform:none}}
@keyframes tkZoom{from{transform:scale(1)}to{transform:scale(1.08)}}
@keyframes tkDrift{from{transform:translate3d(0,0,0)}to{transform:translate3d(-18px,14px,0)}}
@keyframes tkGlow{from{transform:translate3d(-6%,0,0) scale(1)}to{transform:translate3d(6%,-4%,0) scale(1.12)}}
@keyframes tkRing{0%{opacity:.5;transform:translate(-50%,-50%) scale(1)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.7)}}
.tk-float{animation:tkFloat 7s ease-in-out infinite alternate;animation-delay:var(--fd,0s)}
.tk-dash{stroke-dasharray:4 7;animation:tkDash 2.4s linear infinite}
.tk-pop{opacity:0;transform:scale(.7);animation:tkPop .8s cubic-bezier(.34,1.56,.64,1) forwards;animation-delay:var(--d,0s)}
@keyframes tkFloat{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,-10px,0)}}
@keyframes tkDash{to{stroke-dashoffset:-22}}
@keyframes tkPop{to{opacity:1;transform:none}}
.tk-lite .tk-zoom,.tk-lite .tk-drift,.tk-lite .tk-glow,.tk-lite .tk-eco-done .tk-ring,.tk-lite .tk-float,.tk-lite .tk-dash{animation:none}
@media (prefers-reduced-motion: reduce){
  .tk-word,.tk-fade{animation:none;opacity:1;transform:none}
  .tk-zoom,.tk-drift,.tk-glow,.tk-eco-done .tk-ring,.tk-float,.tk-dash{animation:none}
  .tk-pop{animation:none;opacity:1;transform:none}
  .tk-card,.tk-cta,.tk-cta svg,.tk-pillar{transition:none}
  .tk-pillar:hover{transform:none}
}
`;

// Tiga pilar: judul + 1 kalimat inti + 3 poin + kutipan, panjang teks seimbang (owner, 2026-12-24).
const PILLARS = [
  {
    Icon: Home,
    Badge: KeyRound,
    label: "Pembeli",
    title: "Untuk Mereka yang Mencari Rumah",
    lead: "Perjalanan mencari rumah yang lebih mudah, jelas, dan nyaman.",
    points: ["Temukan berbagai pilihan properti", "Kenali dan bandingkan proyek", "Proses pembelian dalam satu ekosistem"],
    line: "Temukan tempat yang tepat untuk memulai cerita berikutnya.",
    accent: "#001DF3",
    ink: "#001DF3",
    soft: "#E8ECFF",
    shadow: "rgba(0,29,243,.45)",
  },
  {
    Icon: Building2,
    Badge: TrendingUp,
    label: "Developer",
    title: "Untuk Mereka yang Membangun Masa Depan",
    lead: "Setiap proyek memiliki visi dan potensi untuk dikenal lebih luas.",
    points: ["Perkenalkan proyek ke pasar lebih luas", "Terhubung dengan jaringan mitra", "Kelola penjualan secara terintegrasi"],
    line: "Setiap proyek layak mendapatkan kesempatan untuk dikenal lebih luas.",
    accent: "#101828",
    ink: "#101828",
    soft: "#EEF0F4",
    shadow: "rgba(16,24,40,.5)",
  },
  {
    Icon: Users,
    Badge: Network,
    label: "Mitra",
    title: "Untuk Mereka yang Ingin Bertumbuh",
    lead: "Peluang ekonomi seharusnya dapat dijangkau lebih banyak orang.",
    points: ["Pelajari industri properti dari awal", "Kembangkan kemampuan dan jaringan", "Bangun peluang dari transaksi properti"],
    line: "Bukan sekadar mencari penghasilan. Tetapi membangun kesempatan untuk masa depan.",
    accent: "#00B512",
    ink: "#008A0E",
    soft: "#E3F8E6",
    shadow: "rgba(0,181,18,.45)",
  },
];

const MITRA_NOTE =
  "Huniaja tidak menjanjikan pekerjaan atau penghasilan pasti. Penghasilan mitra bergantung pada aktivitas, kompetensi, transaksi yang berhasil, dan ketentuan program.";

const UNDERSTANDINGS = [
  { who: "Pembeli", text: "Akhirnya, mencari rumah bisa lebih mudah.", dot: "#8FA2FF" },
  { who: "Developer", text: "Ada ekosistem yang membantu proyek kami menjangkau pasar.", dot: "#FFFFFF" },
  { who: "Mitra", text: "Ada kesempatan untuk belajar, berkembang, dan membangun penghasilan.", dot: "#00B512" },
];

const MISSION = [
  { Icon: Search, tone: "blue", text: "Mempermudah masyarakat menemukan dan membeli properti." },
  { Icon: Megaphone, tone: "navy", text: "Membantu developer memperluas jangkauan pemasaran dan penjualan." },
  { Icon: GraduationCap, tone: "green", text: "Membuka akses pembelajaran serta peluang penghasilan bagi mitra." },
  { Icon: Network, tone: "blue", text: "Menghubungkan seluruh perjalanan properti melalui teknologi." },
  { Icon: ShieldCheck, tone: "green", text: "Membangun ekosistem yang transparan, terpercaya, dan berkelanjutan." },
];

// Kenyataannya: tiap paragraf masalah diberi ikon.
const REALITY = [
  { Icon: Heart, tone: "blue", text: "Bagi banyak orang, memiliki rumah adalah salah satu impian terbesar dalam hidup." },
  { Icon: Route, tone: "blue", text: "Namun menemukan rumah yang tepat bukan selalu perjalanan yang sederhana." },
  { Icon: Layers, tone: "blue", text: "Informasi tersebar dan pilihan begitu banyak, sehingga mencari dan membandingkan butuh waktu." },
  { Icon: Building2, tone: "navy", text: "Developer memiliki proyek dan visi, tetapi butuh cara lebih efektif menjangkau calon pembeli." },
  { Icon: TrendingUp, tone: "green", text: "Banyak orang juga ingin berkembang dan membangun masa depan yang lebih baik." },
];

const QUESTIONS = [
  { Icon: Search, tone: "blue", text: "Bagaimana jika mencari rumah menjadi lebih mudah?" },
  { Icon: Megaphone, tone: "navy", text: "Bagaimana jika developer bisa menjangkau lebih banyak calon pembeli?" },
  { Icon: GraduationCap, tone: "green", text: "Bagaimana jika siapa pun bisa membangun penghasilan dari properti?" },
];

const CLOSING = [
  { Icon: Home, text: "Satu rumah, awal sebuah keluarga." },
  { Icon: LandPlot, text: "Satu proyek, awal sebuah kawasan." },
  { Icon: Sprout, text: "Satu peluang, awal perubahan hidup." },
];

// Wadah ikon rounded-square berwarna lembut.
const TONES = {
  blue: "bg-[#E8ECFF] text-[#001DF3]",
  green: "bg-[#E3F8E6] text-[#00A010]",
  navy: "bg-[#EEF0F4] text-[#101828]",
  dark: "bg-white/[0.08] text-white ring-1 ring-white/15",
};
function IconTile({ Icon, tone = "blue", size = "md", className = "" }) {
  const box = size === "lg" ? "w-16 h-16 rounded-[22px]" : size === "sm" ? "w-10 h-10 rounded-[14px]" : "w-12 h-12 rounded-2xl";
  const ic = size === "lg" ? "w-8 h-8" : size === "sm" ? "w-5 h-5" : "w-6 h-6";
  return (
    <span className={`${box} ${TONES[tone]} inline-flex items-center justify-center shrink-0 ${className}`} aria-hidden="true">
      <Icon className={ic} strokeWidth={2} />
    </span>
  );
}

const ECO_NODES = [
  { label: "Pembeli", sub: "menemukan rumah", Icon: Home, x: 20, y: 30, fx: "-46px", fy: "-18px", color: "#001DF3" },
  { label: "Developer", sub: "menjangkau pasar", Icon: Building2, x: 80, y: 30, fx: "46px", fy: "-18px", color: "#001DF3" },
  { label: "Mitra", sub: "menghubungkan", Icon: HeartHandshake, x: 50, y: 82, fx: "0px", fy: "40px", color: "#00B512" },
];

const CTAS = {
  properti: "/cari-properti",
  mitra: "/mitra-academy#daftar",
  developer: "/developer-partnership",
};

const FOUNDER_IMG = { x1: "/tentang/harry-harth-192.webp", x2: "/tentang/harry-harth-320.webp" };

const d = (s) => ({ "--d": `${s}s` });

function Kicker({ children, light = false }) {
  return (
    <p className={`text-[12.5px] font-semibold tracking-[0.14em] uppercase ${light ? "text-white/55" : "text-[#001DF3]"}`}>{children}</p>
  );
}

function Title({ children, light = false, className = "" }) {
  return (
    <h2
      className={`mt-4 text-[30px] sm:text-[38px] lg:text-[46px] font-semibold leading-[1.1] tracking-[-0.03em] ${
        light ? "text-white" : "text-[#101828]"
      } ${className}`}
    >
      {children}
    </h2>
  );
}

/* Judul yang muncul per kata. */
function Staggered({ lines, start = 0, step = 0.07, accentLine = -1, accentClass = "" }) {
  let n = 0;
  return lines.map((line, li) => (
    <span key={line} className="tk-mask">
      {line.split(" ").map((w) => {
        const delay = start + n * step;
        n += 1;
        return (
          <span key={`${w}-${n}`} className={`tk-word ${li === accentLine ? accentClass : ""}`} style={d(delay)}>
            {w}&nbsp;
          </span>
        );
      })}
    </span>
  ));
}

function CtaButtons({ dark = false }) {
  const ghost = dark
    ? "bg-white/[0.06] border border-white/20 text-white hover:bg-white/[0.12]"
    : "bg-white border border-slate-300 text-[#101828] hover:border-[#101828]";
  return (
    <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3">
      <Link
        to={CTAS.properti}
        className="tk-cta h-12 px-6 rounded-full bg-[#001DF3] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0017C4] shadow-[0_14px_30px_-14px_rgba(0,29,243,.8)]"
      >
        Jelajahi Properti <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </Link>
      <Link
        to={CTAS.mitra}
        className={`tk-cta h-12 px-6 rounded-full text-[15px] font-semibold inline-flex items-center justify-center gap-2 ${ghost}`}
      >
        Bergabung Menjadi Mitra <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </Link>
      <Link to={CTAS.developer} className={`tk-cta h-12 px-6 rounded-full text-[15px] font-semibold inline-flex items-center justify-center gap-2 ${ghost}`}>
        Daftarkan Proyek Anda <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

/* Komposisi hero: ikon rounded (rumah, gedung, mitra) yang terhubung ke Huniaja dan melayang pelan (dekoratif). */
const HERO_TILES = [
  { Icon: Home, tone: "blue", x: 18, y: 22, label: "Pembeli", fd: "0s" },
  { Icon: Building2, tone: "navy", x: 82, y: 24, label: "Developer", fd: "-2.5s" },
  { Icon: Users, tone: "green", x: 50, y: 86, label: "Mitra", fd: "-4.5s" },
];
const HERO_SMALL = [
  { Icon: KeyRound, x: 12, y: 66, fd: "-1s" },
  { Icon: MapPin, x: 88, y: 66, fd: "-3.5s" },
  { Icon: HeartHandshake, x: 50, y: 8, fd: "-5.5s" },
];
function HeroComposition({ dark = false }) {
  return (
    <div className="relative w-full max-w-[460px] aspect-square mx-auto" aria-hidden="true">
      <div className={`absolute inset-[12%] rounded-full blur-2xl ${dark ? "bg-[#001DF3]/30" : "bg-[#001DF3]/[0.07]"}`} />
      <div className={`absolute inset-[16%] rounded-full border-2 border-dashed ${dark ? "border-white/15" : "border-[#001DF3]/15"}`} />
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" fill="none">
        {HERO_TILES.map(({ x, y, tone }, i) => (
          <path
            key={i}
            className="tk-dash"
            d={`M50 50L${x} ${y}`}
            stroke={tone === "green" ? "#00B512" : dark ? "#8FA2FF" : "#001DF3"}
            strokeOpacity=".45"
            strokeWidth="1.6"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            style={{ animationDelay: `${-i * 0.8}s` }}
          />
        ))}
      </svg>
      <div className="absolute left-1/2 top-1/2" style={{ transform: "translate(-50%,-50%)" }}>
        <div className="tk-pop w-[96px] h-[96px] sm:w-[116px] sm:h-[116px] rounded-[30px]" style={d(0.3)}><div className="w-full h-full rounded-[30px] bg-[#001DF3] inline-flex items-center justify-center shadow-[0_24px_50px_-18px_rgba(0,29,243,.75)]">
          <img src={LOGO_WHITE} width={LOGO_WHITE_W} height={LOGO_WHITE_H} alt="" className="w-[66%] h-auto" />
        </div></div>
      </div>
      {HERO_TILES.map(({ Icon, tone, x, y, label, fd }, i) => (
        <div key={label} className="absolute" style={{ left: `${x}%`, top: `${y}%`, transform: "translate(-50%,-50%)" }}>
          <div className="tk-pop" style={d(0.5 + i * 0.15)}>
            <div className="tk-float flex flex-col items-center gap-1.5" style={{ "--fd": fd }}>
              <span className={`w-[64px] h-[64px] sm:w-[76px] sm:h-[76px] rounded-[22px] ${TONES[tone]} inline-flex items-center justify-center ring-4 ring-white shadow-[0_18px_36px_-20px_rgba(16,24,40,.55)]`}>
                <Icon className="w-8 h-8 sm:w-9 sm:h-9" strokeWidth={2} />
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[12px] font-semibold text-[#101828] shadow-sm">{label}</span>
            </div>
          </div>
        </div>
      ))}
      {HERO_SMALL.map(({ Icon, x, y, fd }, i) => (
        <div key={i} className="absolute" style={{ left: `${x}%`, top: `${y}%`, transform: "translate(-50%,-50%)" }}>
          <div className="tk-pop" style={d(0.95 + i * 0.1)}>
            <span className="tk-float flex w-10 h-10 rounded-[14px] bg-white text-[#001DF3] inline-flex items-center justify-center shadow-[0_12px_26px_-16px_rgba(16,24,40,.6)] ring-1 ring-slate-100" style={{ "--fd": fd }}>
              <Icon className="w-5 h-5" strokeWidth={2} />
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function TentangKamiPage() {
  useSeo({
    title: "Tentang Huniaja | One Ecosystem. Every Property Journey.",
    description:
      "Huniaja adalah satu ekosistem yang menghubungkan pembeli, developer, dan mitra: membuat perjalanan properti lebih mudah dan membuka peluang untuk lebih banyak orang.",
    path: "/tentang-kami",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "AboutPage",
      name: "Tentang Huniaja",
      url: `${SITE_URL}/tentang-kami`,
      about: {
        "@type": "Organization",
        name: "Huniaja",
        url: SITE_URL,
        slogan: "One Ecosystem. Every Property Journey.",
        founder: { "@type": "Person", name: "Harry Harth", jobTitle: "Founder" },
      },
    },
  });

  const rootRef = useRef(null);
  const ecoRef = useRef(null);
  const barRef = useRef(null);

  // useLayoutEffect: kelas dipasang sebelum layar dilukis, jadi isi tidak berkedip tampil lalu hilang.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const conn = navigator.connection || {};
    const lite =
      conn.saveData === true ||
      (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
    if (lite) root.classList.add("tk-lite");
    if (reduce || !("IntersectionObserver" in window)) return undefined;

    root.classList.add("tk-js");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("tk-in");
            io.unobserve(en.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    root.querySelectorAll(".tk-rv").forEach((el) => io.observe(el));

    const eco = ecoRef.current;
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const max = document.documentElement.scrollHeight - vh;
      if (barRef.current) barRef.current.style.setProperty("--sp", max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : "0");
      if (eco) {
        // Tiga pilar bergerak mendekat saat diagram naik dari 95% ke 40% tinggi layar.
        const r = eco.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (vh * 0.95 - r.top) / (vh * 0.55)));
        eco.style.setProperty("--ep", p.toFixed(3));
        eco.classList.toggle("tk-eco-done", p >= 1);
      }
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
      root.classList.remove("tk-js");
    };
  }, []);

  return (
    <PageShell>
      <style>{STYLE}</style>
      <div ref={rootRef} className="relative overflow-x-clip">
        {/* Indikator progres baca */}
        <div className="fixed left-0 right-0 top-0 h-[3px] z-[60] pointer-events-none" aria-hidden="true">
          <div ref={barRef} className="tk-progress h-full bg-gradient-to-r from-[#001DF3] to-[#00B512]" />
        </div>

        {/* 1. Hero */}
        <section className="relative overflow-hidden bg-white">
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            <div className="absolute -right-24 -top-24 w-[520px] h-[520px] rounded-full bg-[#E8ECFF]/70 blur-3xl" />
            <div className="absolute -left-32 bottom-0 w-[380px] h-[380px] rounded-full bg-[#E3F8E6]/60 blur-3xl" />
          </div>
          <div className="tk-drift absolute right-[12%] top-24 w-3 h-3 rounded-full bg-[#00B512] pointer-events-none" aria-hidden="true" />
          <div
            className="tk-drift absolute right-[30%] bottom-28 w-2 h-2 rounded-full bg-[#001DF3]/60 pointer-events-none"
            style={{ animationDelay: "-6s" }}
            aria-hidden="true"
          />
          <Container className="relative pt-12 pb-16 md:pt-24 md:pb-28 grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-10 lg:gap-6 items-center">
            <div>
            <p className="tk-fade text-[12.5px] font-semibold tracking-[0.14em] uppercase text-[#001DF3]" style={d(0)}>
              Tentang Huniaja
            </p>
            <h1 className="mt-6 max-w-4xl text-[38px] sm:text-[54px] lg:text-[64px] font-semibold leading-[1.03] tracking-[-0.04em] text-[#101828]">
              <Staggered
                lines={["Satu Ekosistem untuk Rumah", "dan Peluang yang Lebih Baik."]}
                start={0.1}
                accentLine={1}
                accentClass="text-[#001DF3]"
              />
            </h1>
            <div className="tk-fade mt-8 max-w-xl text-[17px] md:text-[18px] leading-relaxed text-slate-600 space-y-3" style={d(0.85)}>
              <p>Huniaja dibangun dari sebuah keyakinan sederhana:</p>
              <p className="text-[#101828]">
                Mencari rumah seharusnya lebih mudah. Mengembangkan properti seharusnya memiliki jangkauan yang lebih luas. Dan
                setiap orang seharusnya memiliki kesempatan untuk tumbuh melalui peluang yang tersedia.
              </p>
            </div>
            <div className="tk-fade mt-10" style={d(1.1)}>
              <CtaButtons />
            </div>
            <p className="tk-fade mt-12 text-[14px] font-medium tracking-[0.02em] text-slate-400" style={d(1.3)}>
              One Ecosystem. Every Property Journey.
            </p>
            </div>
            <div className="order-first lg:order-none max-w-[320px] sm:max-w-[420px] w-full mx-auto lg:max-w-none">
              <HeroComposition />
            </div>
          </Container>
        </section>

        {/* 2. The Reality */}
        <section className="bg-white border-t border-slate-100 py-20 md:py-32">
          <Container className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start">
            <div className="tk-rv lg:sticky lg:top-28">
              <Kicker>Kenyataannya</Kicker>
              <Title className="max-w-xl">Rumah Adalah Impian. Namun Menemukannya Tidak Selalu Mudah.</Title>
            </div>
            <div>
              <ul className="space-y-3">
                {REALITY.map(({ Icon, tone, text }, i) => (
                  <li key={text} className="tk-rv flex items-center gap-4 min-h-[92px] rounded-[24px] bg-[#F7F8FB] p-4 md:p-5" style={d(i * 0.06)}>
                    <IconTile Icon={Icon} tone={tone} />
                    <p className="text-[16px] md:text-[17px] leading-[1.6] text-slate-600">{text}</p>
                  </li>
                ))}
              </ul>
              <p className="tk-rv pt-8 text-[20px] md:text-[24px] leading-snug font-semibold tracking-[-0.015em] text-[#101828]">
                Tiga kebutuhan yang berbeda. <span className="text-[#00B512]">Satu peluang untuk saling terhubung.</span>
              </p>
            </div>
          </Container>
        </section>

        {/* 3. Our Belief */}
        <section className="bg-[#F2F4F7] py-20 md:py-32">
          <Container>
            <div className="tk-rv max-w-3xl">
              <Kicker>Keyakinan kami</Kicker>
              <Title>Kami Percaya, Semuanya Bisa Menjadi Lebih Terhubung.</Title>
            </div>
            <ul className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-5">
              {QUESTIONS.map(({ Icon, tone, text }, i) => (
                <li
                  key={text}
                  className="tk-rv tk-card h-full flex flex-col gap-6 rounded-[28px] bg-white border border-slate-200/70 p-7 md:p-8 text-[19px] md:text-[21px] leading-snug font-medium tracking-[-0.015em] text-[#101828]"
                  style={d(i * 0.12)}
                >
                  <IconTile Icon={Icon} tone={tone} size="lg" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
            <div className="tk-rv mt-14 text-[17px] md:text-[18px] leading-relaxed text-slate-600 max-w-2xl">
              <p>Kami percaya, jawabannya bukan sekadar menambah platform baru.</p>
              <p className="mt-2 text-[#101828] font-semibold">
                Tetapi membangun sebuah <span className="text-[#001DF3]">ekosistem</span> yang menyatukan semuanya.
              </p>
            </div>
          </Container>
        </section>

        {/* 4. Three Pillars: kartu berwarna lembut per pilar, ikon kecil muncul saat kartu terlihat lalu melayang pelan. */}
        <section className="bg-white py-20 md:py-32">
          <Container>
            <div className="tk-rv max-w-3xl">
              <Kicker>Solusi Huniaja</Kicker>
              <Title>Mempertemukan Tiga Pilar. Membuka Lebih Banyak Kemungkinan.</Title>
            </div>
            <div className="mt-14 grid grid-cols-1 lg:grid-cols-3 gap-5">
              {PILLARS.map(({ Icon, Badge, label, title, lead, points, line, accent, ink, soft, shadow }, i) => (
                <div key={label} className="tk-rv h-full" style={d(i * 0.12)}>
                  <article className="tk-pillar h-full flex flex-col overflow-hidden rounded-[28px] border border-slate-200 bg-white" style={{ "--sh": shadow }}>
                    <div className="relative h-[150px] overflow-hidden" style={{ backgroundColor: soft }} aria-hidden="true">
                      <div className="absolute -right-12 -top-14 w-48 h-48 rounded-full bg-white/50" />
                      <div className="absolute right-10 bottom-6 w-16 h-16 rounded-full border-2 border-dashed" style={{ borderColor: `${accent}40` }} />
                      <span
                        className="absolute left-7 md:left-8 bottom-7 w-20 h-20 rounded-[26px] inline-flex items-center justify-center text-white shadow-[0_18px_36px_-20px_rgba(16,24,40,.6)]"
                        style={{ backgroundColor: accent }}
                      >
                        <Icon className="w-10 h-10" strokeWidth={2} />
                      </span>
                      <span className="tk-badge absolute left-[100px] md:left-[104px] bottom-[78px]">
                        <span
                          className="tk-float w-11 h-11 rounded-[15px] bg-white inline-flex items-center justify-center shadow-[0_12px_26px_-14px_rgba(16,24,40,.55)]"
                          style={{ color: ink, "--fd": `${-i * 1.5}s` }}
                        >
                          <Badge className="w-5 h-5" strokeWidth={2} />
                        </span>
                      </span>
                    </div>
                    <div className="flex-1 flex flex-col p-7 md:p-8">
                      <p className="text-[13px] font-semibold tracking-[0.12em] uppercase" style={{ color: ink }}>
                        {label}
                      </p>
                      <h3 className="mt-2 text-[21px] md:text-[23px] font-semibold leading-tight tracking-[-0.02em] text-[#101828]">{title}</h3>
                      <p className="mt-3 text-[15.5px] leading-relaxed text-slate-600">{lead}</p>
                      <ul className="mt-5 space-y-3">
                        {points.map((pt) => (
                          <li key={pt} className="flex items-start gap-3 text-[15px] leading-snug text-[#101828]">
                            <span
                              className="w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0"
                              style={{ backgroundColor: soft, color: ink }}
                              aria-hidden="true"
                            >
                              <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                            </span>
                            <span className="pt-0.5">{pt}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-auto pt-7">
                        <p
                          className="flex items-center min-h-[96px] rounded-[20px] px-5 py-4 text-[15.5px] leading-snug font-medium italic text-[#101828]"
                          style={{ backgroundColor: soft }}
                        >
                          &ldquo;{line}&rdquo;
                        </p>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </div>
            <p className="tk-rv mt-6 max-w-3xl text-[12.5px] leading-relaxed text-slate-500">
              <span className="font-semibold text-slate-600">Catatan untuk Mitra:</span> {MITRA_NOTE}
            </p>
          </Container>
        </section>

        {/* 5. One Ecosystem */}
        <section className="bg-[#101828] text-white py-20 md:py-32 overflow-hidden">
          <Container>
            <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-12 lg:gap-16 items-center">
              <div>
                <div className="tk-rv">
                  <Kicker light>Satu ekosistem</Kicker>
                  <Title light>Ketika Semua Terhubung, Lebih Banyak Hal Bisa Terwujud.</Title>
                </div>
                <div className="mt-8 space-y-2 text-[17px] leading-relaxed text-white/70">
                  <p className="tk-rv">Pembeli menemukan rumah yang tepat.</p>
                  <p className="tk-rv" style={d(0.08)}>Developer bertemu dengan pasar yang lebih luas.</p>
                  <p className="tk-rv" style={d(0.16)}>
                    Mitra mendapatkan ruang untuk belajar, berkembang, dan membangun peluang penghasilan.
                  </p>
                  <p className="tk-rv pt-4 text-white" style={d(0.24)}>
                    Ketiganya bukan bagian yang berdiri sendiri. Mereka saling melengkapi dalam satu perjalanan.
                  </p>
                  <p className="tk-rv" style={d(0.3)}>Itulah yang ingin kami bangun melalui Huniaja.</p>
                </div>
                <p className="tk-rv mt-8 text-[15px] font-semibold tracking-[0.02em] text-[#8FA2FF]">One Ecosystem. Every Property Journey.</p>
              </div>

              {/* Diagram: Pembeli <-> Huniaja <-> Developer, Mitra sebagai penghubung */}
              <div
                ref={ecoRef}
                className="tk-eco relative w-full max-w-[560px] mx-auto aspect-[4/5] sm:aspect-[5/4]"
                role="img"
                aria-label="Pembeli dan Developer terhubung melalui Huniaja, dengan Mitra sebagai penghubung yang mempertemukan kebutuhan, proyek, dan calon pembeli."
              >
                <div className="absolute inset-[6%] rounded-full bg-[#001DF3]/10 blur-3xl" aria-hidden="true" />
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden="true">
                  <g fill="none" strokeLinecap="round">
                    <path className="tk-link" pathLength="1" d="M20 30L50 50" stroke="#8FA2FF" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
                    <path className="tk-link" pathLength="1" d="M80 30L50 50" stroke="#8FA2FF" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
                    <path className="tk-link" pathLength="1" d="M50 82L50 50" stroke="#00B512" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
                    <path className="tk-link" pathLength="1" d="M20 30Q50 4 80 30" stroke="#FFFFFF" strokeOpacity="0.22" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
                  </g>
                </svg>
                <span
                  className="tk-ring absolute left-1/2 top-1/2 w-[92px] h-[92px] sm:w-[112px] sm:h-[112px] rounded-full border border-[#8FA2FF]/50"
                  aria-hidden="true"
                />
                <div
                  className="tk-core absolute left-1/2 top-1/2 w-[92px] h-[92px] sm:w-[112px] sm:h-[112px] rounded-full bg-[#001DF3] inline-flex items-center justify-center shadow-[0_0_60px_-6px_rgba(0,29,243,.9)]"
                  aria-hidden="true"
                >
                  <img src={LOGO_WHITE} width={LOGO_WHITE_W} height={LOGO_WHITE_H} alt="" className="w-[68%] h-auto" />
                </div>
                {ECO_NODES.map(({ label, sub, Icon, x, y, fx, fy, color }) => (
                  <div key={label} className="tk-node absolute" style={{ left: `${x}%`, top: `${y}%`, "--fx": fx, "--fy": fy }} aria-hidden="true">
                    <div className="flex items-center gap-2.5 rounded-2xl bg-white text-[#101828] pl-2 pr-3.5 py-2 shadow-[0_18px_40px_-18px_rgba(0,0,0,.7)] whitespace-nowrap">
                      <span className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-white" style={{ backgroundColor: color }}>
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="leading-tight">
                        <span className="block text-[14px] font-semibold">{label}</span>
                        <span className="hidden sm:block text-[11.5px] text-slate-500">{sub}</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Tiga pemahaman yang dibawa pulang pengunjung */}
            <div className="mt-16 md:mt-24 grid grid-cols-1 md:grid-cols-3 gap-4">
              {UNDERSTANDINGS.map(({ who, text, dot }, i) => (
                <figure key={who} className="tk-rv rounded-3xl bg-white/[0.04] border border-white/10 p-6 md:p-7" style={d(i * 0.12)}>
                  <figcaption className="flex items-center gap-2 text-[13px] font-semibold tracking-[0.1em] uppercase text-white/60">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: dot }} aria-hidden="true" />
                    {who}
                  </figcaption>
                  <blockquote className="mt-3 text-[18px] md:text-[19px] leading-snug font-medium text-white">&ldquo;{text}&rdquo;</blockquote>
                </figure>
              ))}
            </div>
          </Container>
        </section>

        {/* 6. Mission */}
        <section className="bg-white py-20 md:py-32">
          <Container>
            <div className="tk-rv max-w-3xl">
              <Kicker>Misi kami</Kicker>
              <Title>Membuat Perjalanan Properti Lebih Mudah. Membuka Peluang untuk Lebih Banyak Orang.</Title>
            </div>
            <ol className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {MISSION.map(({ Icon, tone, text }, i) => (
                <li key={text} className="tk-rv tk-card h-full flex flex-col rounded-[26px] border border-slate-200 bg-white p-5 md:p-6" style={d(i * 0.08)}>
                  <IconTile Icon={Icon} tone={tone} />
                  <p className="mt-4 text-[16px] leading-relaxed text-[#101828]">{text}</p>
                </li>
              ))}
            </ol>
          </Container>
        </section>

        {/* 7. Vision */}
        <section className="bg-[#F2F4F7] py-20 md:py-32">
          <Container>
            <div className="max-w-3xl mx-auto text-center" style={{ textWrap: "balance" }}>
            <div className="tk-rv">
              <Kicker>Visi kami</Kicker>
              <Title className="mx-auto">Menjadi Ekosistem Properti yang Menghubungkan Lebih Banyak Kehidupan dan Peluang.</Title>
            </div>
            <p className="tk-rv mt-8 text-[17px] md:text-[18px] leading-relaxed text-slate-600">
              Kami ingin Huniaja tumbuh menjadi bagian dari perjalanan masyarakat dalam menemukan hunian, mengembangkan bisnis
              properti, dan membangun kesempatan ekonomi.
            </p>
            <p className="tk-rv mt-8 text-[20px] md:text-[24px] leading-snug font-semibold tracking-[-0.02em] text-[#101828]">
              Bukan hanya tentang properti yang diperjualbelikan.
              <br />
              <span className="text-[#001DF3]">Tetapi tentang manusia, harapan, dan masa depan yang saling terhubung.</span>
            </p>
            </div>
          </Container>
        </section>

        {/* 8. Founder Story */}
        <section className="bg-white py-20 md:py-32">
          <Container>
            <div className="tk-rv grid grid-cols-1 md:grid-cols-[180px_minmax(0,680px)] gap-10 md:gap-16 items-start">
              <div className="flex md:block items-center gap-5">
                <div className="tk-founder-img w-[132px] h-[132px] md:w-[180px] md:h-[180px] rounded-[28px] overflow-hidden bg-[#F2F4F7] shrink-0 shadow-[0_24px_50px_-28px_rgba(16,24,40,.6)]">
                  <img
                    src={FOUNDER_IMG.x1}
                    srcSet={`${FOUNDER_IMG.x1} 192w, ${FOUNDER_IMG.x2} 320w`}
                    sizes="(min-width: 768px) 180px, 132px"
                    width="180"
                    height="180"
                    loading="lazy"
                    decoding="async"
                    alt="Harry Harth, Founder Huniaja"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="md:mt-6">
                  <p className="text-[18px] font-semibold text-[#101828]">Harry Harth</p>
                  <p className="mt-0.5 text-[14px] text-slate-500">Founder of Huniaja</p>
                </div>
              </div>
              <div>
                <Kicker>Founder story</Kicker>
                <Title>Berawal dari Sebuah Keyakinan.</Title>
                <blockquote className="mt-8 space-y-4 text-[17px] md:text-[18px] leading-[1.75] text-slate-600">
                  <p className="tk-rv">
                    &ldquo;Huniaja lahir dari keyakinan bahwa teknologi seharusnya mampu mendekatkan manusia pada lebih banyak
                    kesempatan.
                  </p>
                  <p className="tk-rv" style={d(0.08)}>
                    Saya percaya, mencari rumah harus bisa menjadi lebih mudah, developer perlu memiliki ruang untuk berkembang, dan
                    setiap orang layak mendapatkan kesempatan untuk membangun masa depan yang lebih baik.
                  </p>
                  <p className="tk-rv" style={d(0.16)}>Melalui Huniaja, kami ingin menyatukan ketiganya dalam satu ekosistem.</p>
                  <p className="tk-rv text-[#101828]" style={d(0.24)}>
                    Sebuah perjalanan yang tidak hanya tentang properti, tetapi juga tentang peluang, pertumbuhan, dan
                    kehidupan.&rdquo;
                  </p>
                </blockquote>
                <p className="tk-rv mt-5 text-[14px] font-medium text-slate-500" style={d(0.3)}>
                  — Harry Harth, Founder, Huniaja
                </p>
                <p
                  className="tk-rv mt-10 pl-5 border-l-[3px] border-[#00B512] text-[20px] md:text-[24px] leading-snug font-semibold tracking-[-0.015em] text-[#101828]"
                  style={d(0.36)}
                >
                  &ldquo;Kami tidak hanya menghubungkan orang dengan properti. Kami menghubungkan manusia dengan peluang dan masa
                  depan.&rdquo;
                </p>
              </div>
            </div>
          </Container>
        </section>

        {/* 9. Final Closing: dua kolom (teks + CTA, visual ekosistem), lalu tiga kartu selebar kontainer. */}
        <section className="relative overflow-hidden bg-[#0A1033] text-white">
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            <div
              className="tk-glow absolute -top-1/3 left-[10%] w-[70%] h-[120%] rounded-full"
              style={{ background: "radial-gradient(closest-side, rgba(0,29,243,.45), rgba(0,29,243,0))" }}
            />
            <div
              className="tk-glow absolute -bottom-1/3 right-0 w-[50%] h-[90%] rounded-full"
              style={{ background: "radial-gradient(closest-side, rgba(0,181,18,.18), rgba(0,181,18,0))", animationDelay: "-9s" }}
            />
          </div>
          <Container className="relative py-20 md:py-32">
            <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-12 lg:gap-12 items-center">
              <div>
                <div className="tk-rv">
                  <h2 className="text-[32px] sm:text-[44px] lg:text-[52px] font-semibold leading-[1.06] tracking-[-0.035em]">
                    Lebih dari Sekadar Menemukan Rumah. <span className="text-[#8FA2FF]">Kami Ingin Menghubungkan Masa Depan.</span>
                  </h2>
                </div>
                <p className="tk-rv mt-6 text-[15px] font-semibold tracking-[0.02em] text-white/60" style={d(0.1)}>
                  Huniaja. One Ecosystem. Every Property Journey.
                </p>
                <div className="tk-rv mt-10" style={d(0.2)}>
                  <CtaButtons dark />
                </div>
              </div>
              <div className="tk-rv hidden lg:block" style={d(0.2)}>
                <HeroComposition dark />
              </div>
            </div>
            <ul className="mt-14 md:mt-20 grid grid-cols-1 md:grid-cols-3 gap-4">
              {CLOSING.map(({ Icon, text }, i) => (
                <li key={text} className="tk-rv h-full flex items-center gap-4 rounded-[24px] bg-white/[0.05] ring-1 ring-white/10 p-5 md:p-6" style={d(i * 0.12)}>
                  <IconTile Icon={Icon} tone="dark" />
                  <p className="text-[17px] md:text-[18px] leading-snug font-medium text-white">{text}</p>
                </li>
              ))}
            </ul>
            <p className="tk-rv mt-8 text-[17px] md:text-[19px] leading-relaxed text-white/80" style={d(0.36)}>
              Dan ketika semuanya terhubung, lebih banyak masa depan dapat dibangun bersama.
            </p>
            <p className="tk-rv mt-6 text-[14px] text-white/60" style={d(0.42)}>
              Investor atau mitra strategis?{" "}
              <Link to="/investor-partnership" className="font-semibold text-white underline underline-offset-4 hover:text-[#8FA2FF]">
                Kerja Sama Investor
              </Link>
            </p>
          </Container>
        </section>
        </div>
    </PageShell>
  );
}
