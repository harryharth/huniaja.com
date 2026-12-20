import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  GraduationCap, BookOpen, ClipboardCheck, Handshake, Sprout, Smartphone, Share2, MessagesSquare, BadgeCheck,
  Trophy, Award, Gift, Star, TrendingUp, Repeat, Sparkles, Users, Search, Laptop, Home, Briefcase, Megaphone,
  LayoutGrid, Image as ImageIcon, FileText, PenLine, Link2, Inbox, Wallet, Bot, LifeBuoy, Check, Info, ChevronRight,
  PlayCircle, ListChecks, FileCheck2, Target, ArrowDown, Route, ShieldCheck, Building2,
} from "lucide-react";
import { PageShell, Container, FaqList } from "../../components/site/ui";
import { Heading, CtaPrimary, CtaLink } from "../../components/market/Brand";
import { useAuth } from "../../context/AuthContext";
import { useSeo } from "../../lib/seo";
import { userApi } from "../../lib/market";
import "./AgentCareerPage.css";

/* Halaman agen Huniaja: "Dari Nol Menjadi Profesional Properti".
   Urutan sengaja: cerita kesempatan dan pengembangan diri dulu, baru pendidikan, komisi, reward, dan leaderboard.
   Angka program (nilai lulus, usia minimal, level affiliate, nama jenjang) diambil dari server Academy.
   Tidak ada statistik, nama pemenang, atau nominal fiktif; pratinjau leaderboard diberi label "Ilustrasi". */

const PATH = "/untuk-agen";
const JOIN = "/akademi-agen#daftar";

const FALLBACK_COURSES = [
  { level: 1, name: "Starter", summary: "Mengenal Huniaja dan dasar profesi agen properti." },
  { level: 2, name: "Basic Agent", summary: "Memahami properti, harga, lokasi, dan spesifikasi." },
  { level: 3, name: "Junior Agent", summary: "Promosi lewat WhatsApp dan media sosial." },
  { level: 4, name: "Intermediate Agent", summary: "Komunikasi, kebutuhan pembeli, dan follow-up." },
  { level: 5, name: "Advanced Agent", summary: "Negosiasi, closing, booking, dan proses transaksi." },
  { level: 6, name: "Professional Agent", summary: "Strategi penjualan dan pengelolaan calon pembeli secara profesional." },
];
const STAGE_FOCUS = [
  "Mengenal Huniaja dan dasar profesi agen",
  "Properti, harga, lokasi, dan spesifikasi",
  "Promosi lewat WhatsApp dan media sosial",
  "Komunikasi, kebutuhan pembeli, dan follow-up",
  "Negosiasi, closing, booking, dan proses transaksi",
  "Strategi penjualan dan pengelolaan calon pembeli",
];

/* ---------------- motion helpers ---------------- */

function useInView(options) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === "undefined") { setInView(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setInView(true); io.disconnect(); } }, { rootMargin: "0px 0px -12% 0px", ...options });
    io.observe(el);
    return () => io.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return [ref, inView];
}

function Reveal({ as: Tag = "div", delay = 0, className = "", children, ...rest }) {
  const [ref, inView] = useInView();
  return (
    <Tag ref={ref} className={`ac-reveal ${inView ? "is-in" : ""} ${className}`} style={{ "--ac-delay": `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

/* ---------------- shared bits ---------------- */

function IlustrasiTag({ dark = false }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] font-semibold uppercase tracking-wide ${dark ? "bg-white/10 text-white/70 border border-white/15" : "bg-amber-50 text-amber-800 border border-amber-200"}`}>
      Ilustrasi
    </span>
  );
}

function AnchorCta({ href, children, dark = false }) {
  return (
    <a href={href} className={`h-12 px-2 text-[15px] font-semibold inline-flex items-center gap-1.5 hover:underline underline-offset-4 ${dark ? "text-white" : "text-[#001DF3]"}`}>
      {children} <ArrowDown className="w-4 h-4" aria-hidden="true" />
    </a>
  );
}

/* ---------------- 1. Hero ---------------- */

function HeroVisual({ courses }) {
  return (
    <div className="relative mx-auto w-full max-w-[520px] aspect-[1/0.92]" aria-hidden="true">
      {/* Calon agen: sosok sederhana memegang ponsel */}
      <svg viewBox="0 0 320 300" className="absolute inset-x-[14%] bottom-0 w-[72%] h-auto">
        <defs>
          <linearGradient id="acShirt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#001DF3" /><stop offset="1" stopColor="#0017C4" /></linearGradient>
        </defs>
        <ellipse cx="160" cy="292" rx="110" ry="8" fill="#101828" opacity="0.08" />
        <path d="M70 290c4-62 38-100 90-100s86 38 90 100z" fill="url(#acShirt)" />
        <path d="M138 190h44l-6 26h-32z" fill="#F1C7A5" />
        <circle cx="160" cy="146" r="44" fill="#F1C7A5" />
        <path d="M116 142c0-30 20-48 46-48 25 0 42 15 42 40-14-4-26-12-34-24-10 16-30 28-54 32z" fill="#101828" />
        <circle cx="146" cy="150" r="3.5" fill="#101828" /><circle cx="176" cy="150" r="3.5" fill="#101828" />
        <path d="M150 168c6 5 14 5 20 0" stroke="#101828" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M110 250c12-20 34-30 56-26" stroke="#0017C4" strokeWidth="22" strokeLinecap="round" fill="none" />
        <rect x="160" y="200" width="44" height="76" rx="9" fill="#101828" transform="rotate(-12 182 238)" />
        <rect x="165" y="207" width="34" height="58" rx="5" fill="#E8ECFF" transform="rotate(-12 182 238)" />
        <circle cx="168" cy="226" r="9" fill="#F1C7A5" />
      </svg>

      {/* Kartu-kartu perjalanan */}
      <div className="ac-float absolute left-0 top-[8%] w-[46%] rounded-2xl bg-white border border-slate-200 p-3 shadow-[0_24px_50px_-30px_rgba(16,24,40,0.55)]">
        <div className="flex items-center gap-2 text-[12px] font-semibold text-[#101828]"><BookOpen className="w-4 h-4 text-[#001DF3]" />Materi hari ini</div>
        <p className="mt-1 text-[11.5px] text-slate-500 leading-snug">Mengenal jenis properti dan dokumen dasar</p>
        <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="ac-skill h-full rounded-full bg-[#00B512]" style={{ "--ac-to": "78%" }} /></div>
      </div>
      <div className="ac-float-slow absolute right-0 top-[2%] w-[44%] rounded-2xl bg-white border border-slate-200 p-3 shadow-[0_24px_50px_-30px_rgba(16,24,40,0.55)]">
        <div className="flex items-center gap-2 text-[12px] font-semibold text-[#101828]"><Home className="w-4 h-4 text-[#001DF3]" />Katalog proyek</div>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {[0, 1, 2].map((i) => <span key={i} className="h-8 rounded-md bg-gradient-to-br from-[#E8ECFF] to-[#C9D2FF]" />)}
        </div>
      </div>
      <div className="ac-float absolute right-[2%] top-[42%] w-[40%] rounded-2xl bg-white border border-slate-200 p-3 shadow-[0_24px_50px_-30px_rgba(16,24,40,0.55)]" style={{ animationDelay: "1.5s" }}>
        <div className="flex items-center gap-2 text-[12px] font-semibold text-[#101828]"><Share2 className="w-4 h-4 text-[#00B512]" />Konten siap dibagikan</div>
        <div className="mt-2 space-y-1"><span className="block h-1.5 w-full rounded bg-slate-100" /><span className="block h-1.5 w-3/4 rounded bg-slate-100" /></div>
      </div>
      <div className="ac-float-slow absolute left-[2%] top-[48%] w-[36%] rounded-2xl bg-[#101828] text-white p-3 shadow-[0_24px_50px_-30px_rgba(16,24,40,0.8)]" style={{ animationDelay: "0.8s" }}>
        <div className="flex items-center gap-2 text-[12px] font-semibold"><BadgeCheck className="w-4 h-4 text-[#8FA0FF]" />Kemampuan</div>
        {[["Komunikasi", "70%"], ["Pemasaran", "55%"]].map(([k, v]) => (
          <div key={k} className="mt-1.5">
            <span className="text-[10.5px] text-white/60">{k}</span>
            <div className="h-1 rounded-full bg-white/10 overflow-hidden"><div className="ac-skill h-full rounded-full bg-[#8FA0FF]" style={{ "--ac-to": v }} /></div>
          </div>
        ))}
      </div>

      {/* Garis perjalanan Starter → Professional */}
      <div className="absolute inset-x-0 -bottom-2 rounded-2xl bg-white/90 backdrop-blur border border-slate-200 px-4 pt-3 pb-3.5 shadow-[0_24px_50px_-34px_rgba(16,24,40,0.55)]">
        <div className="flex justify-between text-[11px] font-semibold text-slate-500"><span>Pemula</span><span>Profesional</span></div>
        <div className="relative mt-2 h-7">
          <div className="absolute left-3 right-3 top-1/2 -translate-y-1/2 h-1 rounded-full bg-slate-200 overflow-hidden"><div className="ac-journey-fill h-full bg-[#001DF3]" /></div>
          <div className="absolute inset-0 flex justify-between">
            {courses.map((c, i) => (
              <span key={c.level} className="ac-journey-dot relative w-7 h-7 rounded-full border-2 bg-white text-[11px] font-bold inline-flex items-center justify-center" style={{ animationDelay: `${0.4 + i * 0.85}s` }}>{c.level}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Hero({ primary, courses }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return undefined;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => el.style.setProperty("--ac-scroll", String(Math.min(window.scrollY, 800))));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);
  return (
    <section ref={ref} className="hj-dots relative overflow-hidden border-b border-slate-200/70">
      <div className="ac-hero-glow pointer-events-none absolute -top-40 -right-32 w-[520px] h-[520px] rounded-full bg-[#001DF3]/10 blur-3xl" aria-hidden="true" />
      <div className="ac-hero-glow pointer-events-none absolute -bottom-48 -left-24 w-[420px] h-[420px] rounded-full bg-[#00B512]/10 blur-3xl" aria-hidden="true" />
      <Container className="relative py-12 md:py-20">
        <div className="grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-10 items-center">
          <div className="text-center lg:text-left">
            <Reveal>
              <span className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3 py-1.5 text-[12.5px] font-semibold text-slate-600">
                <Sprout className="w-4 h-4 text-[#00B512]" aria-hidden="true" />Huniaja Agent Academy & Affiliate Career Program
              </span>
            </Reveal>
            <Reveal delay={80}>
              <h1 className="mt-5 text-[38px] sm:text-[50px] lg:text-[58px] font-bold hj-display text-[#101828]">
                Semua Orang Punya Kesempatan untuk <span className="text-[#001DF3]">Berkembang.</span>
              </h1>
            </Reveal>
            <Reveal delay={160}>
              <p className="mt-5 text-[16.5px] md:text-[18px] text-slate-600 leading-relaxed max-w-xl mx-auto lg:mx-0">
                Tidak harus punya pengalaman jualan properti. Bersama Huniaja, kamu bisa belajar dari nol, mengembangkan kemampuan, dan membangun peluang penghasilan melalui industri properti.
              </p>
            </Reveal>
            <Reveal delay={240} className="mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-3">
              <CtaPrimary to={primary.to}>{primary.label}</CtaPrimary>
              <AnchorCta href="#program">Pelajari Program</AnchorCta>
            </Reveal>
            <Reveal delay={300}>
              <ul className="mt-6 flex flex-wrap justify-center lg:justify-start gap-x-5 gap-y-2 text-[13px] text-slate-500">
                {["Gratis untuk mulai", "Terbuka untuk pemula", "Belajar dari HP"].map((t) => (
                  <li key={t} className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#00B512]" aria-hidden="true" />{t}</li>
                ))}
              </ul>
            </Reveal>
          </div>
          <Reveal delay={200}><HeroVisual courses={courses} /></Reveal>
        </div>
      </Container>
    </section>
  );
}

/* ---------------- 2. Cerita ---------------- */

const SCENES = [
  { Icon: Smartphone, title: "Seseorang yang belum punya pengalaman.", desc: "Membuka ponsel, mencari peluang baru yang bisa dimulai sekarang." },
  { Icon: Search, title: "Ingin berkembang, tetapi belum tahu harus mulai dari mana.", desc: "Banyak pilihan pekerjaan, banyak keterampilan yang belum dimiliki." },
  { Icon: GraduationCap, title: "Bagaimana kalau ada tempat untuk belajar dari nol?", desc: "Masuk ke Huniaja Agent Academy, gratis, mulai dari jenjang pertama." },
  { Icon: BookOpen, title: "Belajar, praktik, dan mulai mengenal dunia properti.", desc: "Materi bertahap, kuis, ujian, dan simulasi melayani calon pembeli." },
  { Icon: Handshake, title: "Bangun kemampuan. Dapatkan kesempatan. Raih pencapaian.", desc: "Membantu calon pembeli menemukan rumah yang tepat, sampai transaksi selesai." },
];

function Story() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return undefined;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const vh = window.innerHeight;
        const p = Math.max(0, Math.min(1, (vh * 0.6 - r.top) / r.height));
        el.style.setProperty("--ac-progress", p.toFixed(3));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => { window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);
  return (
    <section className="py-16 md:py-24 bg-white">
      <Container>
        <Reveal><Heading Icon={Sparkles} eyebrow="Cerita di balik program" title="Setiap Orang Punya Potensi." accent="Tinggal Bagaimana Mengembangkannya." /></Reveal>
        <div ref={ref} className="relative mt-14 max-w-3xl mx-auto">
          <div className="absolute left-[23px] md:left-1/2 top-2 bottom-2 w-0.5 bg-slate-200 md:-translate-x-1/2" aria-hidden="true">
            <div className="ac-story-line absolute inset-0 bg-[#001DF3]" />
          </div>
          <ol className="space-y-10 md:space-y-14">
            {SCENES.map((s, i) => (
              <Reveal as="li" key={s.title} className="relative pl-16 md:pl-0 md:grid md:grid-cols-2 md:gap-14">
                <span className="absolute left-0 md:left-1/2 md:-translate-x-1/2 top-0 w-12 h-12 rounded-2xl bg-white border-2 border-[#001DF3] text-[#001DF3] inline-flex items-center justify-center shadow-[0_10px_24px_-12px_rgba(0,29,243,0.6)]">
                  <s.Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className={i % 2 ? "md:col-start-2" : "md:text-right md:pr-4"}>
                  <span className="text-[12px] font-bold uppercase tracking-wider text-[#001DF3]">Babak {i + 1}</span>
                  <h3 className="mt-1 text-[20px] md:text-[22px] font-bold text-[#101828] leading-snug">{s.title}</h3>
                  <p className="mt-1.5 text-[15px] text-slate-500 leading-relaxed">{s.desc}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
        <Reveal className="mt-14 text-center">
          <p className="text-[22px] md:text-[28px] font-bold hj-display text-[#101828]">Perjalanan besar bisa dimulai dari <span className="text-[#00B512]">satu langkah kecil.</span></p>
          <p className="mt-3 text-[15.5px] text-slate-500 max-w-xl mx-auto">Mulai dari nol tidak masalah. Yang penting mau belajar, berani mencoba, dan terus berkembang.</p>
        </Reveal>
      </Container>
    </section>
  );
}

/* ---------------- 3. Learn · Practice · Earn ---------------- */

const PILLARS = [
  { key: "LEARN", Icon: BookOpen, tone: "#001DF3", title: "Belajar dari nol", items: ["Materi properti", "Komunikasi", "Pemasaran", "Teknik penjualan"] },
  { key: "PRACTICE", Icon: ClipboardCheck, tone: "#0EA5E9", title: "Latih dan buktikan", items: ["Ujian", "Simulasi", "Tugas praktik", "Evaluasi kemampuan"] },
  { key: "EARN", Icon: Handshake, tone: "#00B512", title: "Pasarkan properti resmi", items: ["Link referral pribadi", "Proyek dari developer terverifikasi", "Komisi dari transaksi yang memenuhi syarat"] },
];

function Pillars() {
  return (
    <section id="program" className="hj-dots py-16 md:py-24 border-y border-slate-200/70 scroll-mt-20">
      <Container>
        <Reveal><Heading Icon={GraduationCap} eyebrow="Apa itu Huniaja Agent Academy?" title="Bukan Sekadar Program Affiliate." accent="Ini Tempat Kamu Bertumbuh." /></Reveal>
        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-4 max-w-5xl mx-auto">
          {PILLARS.map((p, i) => (
            <Reveal key={p.key} delay={i * 120} className="ac-lift rounded-[24px] bg-white border border-slate-200 p-6 md:p-7 shadow-[0_24px_60px_-48px_rgba(16,24,40,0.5)]">
              <div className="flex items-center justify-between">
                <span className="w-12 h-12 rounded-2xl inline-flex items-center justify-center text-white" style={{ background: p.tone }}><p.Icon className="w-5 h-5" aria-hidden="true" /></span>
                <span className="text-[13px] font-extrabold tracking-[0.18em]" style={{ color: p.tone }}>{p.key}</span>
              </div>
              <h3 className="mt-5 text-[20px] font-bold text-[#101828]">{p.title}</h3>
              <ul className="mt-3 space-y-2">
                {p.items.map((it) => <li key={it} className="flex gap-2.5 text-[14.5px] text-slate-600"><Check className="w-4 h-4 mt-0.5 shrink-0" style={{ color: p.tone }} aria-hidden="true" />{it}</li>)}
              </ul>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ---------------- 4. Enam tahap ---------------- */

const STAGE_PARTS = [
  { Icon: BookOpen, label: "Materi bertahap" },
  { Icon: PlayCircle, label: "Video edukasi (bila tersedia)" },
  { Icon: ListChecks, label: "Kuis tiap modul" },
  { Icon: FileCheck2, label: "Ujian akhir" },
  { Icon: ClipboardCheck, label: "Tugas praktik dinilai" },
  { Icon: BadgeCheck, label: "Status kelulusan" },
  { Icon: Award, label: "Sertifikat jika memenuhi syarat" },
];

function Stages({ courses, passScore }) {
  const [active, setActive] = useState(0);
  const c = courses[active] || courses[0];
  const onKey = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(courses.length - 1, a + 1)); }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
  };
  return (
    <section className="py-16 md:py-24 bg-white">
      <Container>
        <Reveal><Heading Icon={Route} eyebrow="Belajar dari nol hingga pro" title="Enam Tahap untuk" accent="Mengembangkan Kemampuanmu." desc={`Setiap tahap dibuka setelah tahap sebelumnya lulus dengan nilai minimal ${passScore}.`} /></Reveal>
        <Reveal className="mt-12 max-w-5xl mx-auto">
          <div className="relative">
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
              <div className="h-full rounded-full bg-gradient-to-r from-[#001DF3] to-[#00B512] transition-[width] duration-500" style={{ width: `${((active + 1) / courses.length) * 100}%` }} />
            </div>
            <div role="tablist" aria-label="Enam tahap Academy" onKeyDown={onKey} className="mt-4 grid grid-cols-3 md:grid-cols-6 gap-2">
              {courses.map((s, i) => (
                <button key={s.level} type="button" role="tab" id={`ac-tab-${i}`} aria-selected={active === i} aria-controls="ac-stage-panel" tabIndex={active === i ? 0 : -1}
                  onClick={() => setActive(i)}
                  className={`rounded-xl border px-2.5 py-2.5 text-left transition ${active === i ? "border-[#001DF3] bg-[#001DF3] text-white shadow-[0_14px_30px_-16px_rgba(0,29,243,0.8)]" : i < active ? "border-[#001DF3]/30 bg-[#001DF3]/[0.06] text-[#101828]" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}>
                  <span className={`block text-[11px] font-bold ${active === i ? "text-white/70" : "text-[#001DF3]"}`}>Tahap {s.level}</span>
                  <span className="block text-[13.5px] font-bold leading-tight">{s.name}</span>
                </button>
              ))}
            </div>
          </div>
          <div id="ac-stage-panel" role="tabpanel" aria-labelledby={`ac-tab-${active}`} className="mt-6 rounded-[24px] border border-slate-200 bg-white p-6 md:p-8 shadow-[0_24px_60px_-48px_rgba(16,24,40,0.5)] grid md:grid-cols-[1.1fr_1fr] gap-8">
            <div key={c.level} style={{ animation: "hj-rise 0.4s ease" }}>
              <span className="text-[13px] font-semibold text-[#001DF3]">Tahap {c.level} dari {courses.length}</span>
              <h3 className="mt-1 text-[26px] font-bold hj-display text-[#101828]">{c.name}</h3>
              <p className="mt-2 text-[15px] text-slate-600 leading-relaxed">{STAGE_FOCUS[c.level - 1] ? `${STAGE_FOCUS[c.level - 1]}.` : ""} {c.summary && c.summary !== STAGE_FOCUS[c.level - 1] ? c.summary : ""}</p>
              {(c.modules || c.lessons) ? (
                <p className="mt-4 text-[13.5px] text-slate-500">{c.modules ? `${c.modules} modul` : ""}{c.modules && c.lessons ? " · " : ""}{c.lessons ? `${c.lessons} materi` : ""}</p>
              ) : null}
              <p className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#00B512]/[0.08] px-3 py-1.5 text-[13px] font-semibold text-[#00860D]">
                <Target className="w-4 h-4" aria-hidden="true" />Lulus minimal {passScore} untuk lanjut ke tahap berikutnya
              </p>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {STAGE_PARTS.map((p) => (
                <li key={p.label} className="flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 text-[14px] text-slate-700">
                  <p.Icon className="w-4 h-4 text-[#001DF3] shrink-0" aria-hidden="true" />{p.label}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-8 flex justify-center"><CtaLink to="/akademi-agen">Pelajari Kurikulum Academy</CtaLink></div>
        </Reveal>
      </Container>
    </section>
  );
}

/* ---------------- 5. Ujian & sertifikasi ---------------- */

const EXAM_STEPS = ["Pelajari materi", "Kerjakan kuis", "Ikuti ujian", "Selesaikan tugas praktik", "Evaluasi oleh tim Huniaja", "Lulus dan lanjut"];

function Exams({ passScore }) {
  const [ref, inView] = useInView();
  return (
    <section className="hj-dots py-16 md:py-24 border-y border-slate-200/70">
      <Container>
        <Reveal><Heading Icon={ClipboardCheck} eyebrow="Ujian & sertifikasi" title="Belajar Bukan Sekadar Menonton." accent="Kamu Harus Bisa Membuktikan Kemampuan." /></Reveal>
        <div className="mt-12 grid lg:grid-cols-2 gap-10 items-center max-w-5xl mx-auto">
          <ol ref={ref} className="space-y-3">
            {EXAM_STEPS.map((s, i) => (
              <li key={s} className={`ac-reveal ${inView ? "is-in" : ""} flex items-center gap-4 rounded-2xl bg-white border border-slate-200 px-4 py-3.5`} style={{ "--ac-delay": `${i * 110}ms` }}>
                <span className={`w-9 h-9 rounded-xl inline-flex items-center justify-center text-[14px] font-bold ${i === EXAM_STEPS.length - 1 ? "bg-[#00B512] text-white" : "bg-[#001DF3]/[0.08] text-[#001DF3]"}`}>{i + 1}</span>
                <span className="text-[15px] font-semibold text-[#101828]">{s}</span>
              </li>
            ))}
          </ol>
          <Reveal delay={150}>
            <div className="rounded-[24px] bg-white border border-slate-200 p-6 shadow-[0_30px_70px_-45px_rgba(16,24,40,0.6)]">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-slate-500">Standar kelulusan</span>
                <span className="text-[12px] text-slate-400">nilai minimal</span>
              </div>
              <div className="mt-3 flex items-end gap-2"><span className="text-[52px] font-bold hj-display text-[#001DF3] tabular-nums">{passScore}</span><span className="mb-2 text-[16px] text-slate-500">/ 100</span></div>
              <div className="mt-2 h-2.5 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full bg-[#00B512] transition-[width] duration-[1400ms] ease-out`} style={{ width: inView ? `${passScore}%` : "0%" }} /></div>
              <div className="mt-6 rounded-2xl border-2 border-dashed border-[#001DF3]/25 bg-[#001DF3]/[0.03] p-5 text-center">
                <Award className="w-9 h-9 mx-auto text-[#001DF3]" aria-hidden="true" />
                <p className="mt-2 text-[12px] font-semibold uppercase tracking-wider text-slate-500">Contoh sertifikat digital <IlustrasiTag /></p>
                <p className="mt-1 text-[17px] font-bold text-[#101828]">Huniaja Agent Academy · Starter</p>
                <p className="mt-1 font-mono text-[13px] text-slate-500">HJA-XXXX-XXXX-XXXX</p>
              </div>
              <p className="mt-4 text-[13px] text-slate-500 leading-relaxed">
                Setiap sertifikat punya nomor unik yang bisa dicek siapa saja di <Link to="/sertifikat" className="text-[#001DF3] font-semibold underline">halaman cek sertifikat</Link>. Sertifikat Academy adalah bukti kelulusan program pelatihan Huniaja, <b>bukan lisensi profesi resmi</b>.
              </p>
            </div>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}

/* ---------------- 6. Komisi bertingkat ---------------- */

const LEVEL_TONES = ["#94A3B8", "#B45309", "#64748B", "#CA8A04", "#0EA5E9", "#001DF3"];

// Level datang dari server setelah halaman tampil; komponen dalam baru dipasang saat datanya ada,
// supaya pengamat gulir (useInView) melekat ke tangga yang benar-benar ada.
function Commission({ levels }) {
  if (!levels.length) return null;
  return <CommissionLadder levels={levels} />;
}

function CommissionLadder({ levels }) {
  const [ref, inView] = useInView();
  return (
    <section id="komisi" className="py-16 md:py-24 bg-white scroll-mt-20">
      <Container>
        <Reveal><Heading Icon={TrendingUp} eyebrow="Komisi bertingkat" title="Semakin Berkembang Kemampuanmu," accent="Semakin Besar Peluang Komisimu." /></Reveal>
        <div ref={ref} className={`mt-12 max-w-5xl mx-auto ${inView ? "is-in" : ""}`}>
          <div className="flex items-end gap-2 sm:gap-3 h-[260px] sm:h-[300px]">
            {levels.map((l, i) => (
              <div key={l.key} className="flex-1 flex flex-col items-center justify-end h-full">
                <span className="mb-2 w-10 h-10 sm:w-12 sm:h-12 rounded-full inline-flex items-center justify-center text-white shadow-[0_10px_24px_-10px_rgba(16,24,40,0.6)]" style={{ background: LEVEL_TONES[i] || "#001DF3" }}>
                  <Award className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="ac-step w-full rounded-t-2xl bg-gradient-to-b from-[#001DF3] to-[#0017C4] text-white flex flex-col items-center justify-start pt-3"
                  style={{ height: `${30 + (i / Math.max(1, levels.length - 1)) * 70}%`, "--ac-delay": `${i * 120}ms`, opacity: 0.55 + (i / levels.length) * 0.45 }}>
                  <span className="text-[18px] sm:text-[24px] font-bold tabular-nums">{l.share_pct}%</span>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 grid gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${levels.length}, minmax(0, 1fr))` }}>
            {levels.map((l) => (
              <div key={l.key} className="text-center">
                <p className="text-[13.5px] sm:text-[15px] font-bold text-[#101828]">{l.name}</p>
                <p className="text-[11.5px] sm:text-[12.5px] text-slate-500 leading-snug">{String(l.range_label || "").replace(/\s*selesai per bulan$/, "")}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-[12.5px] text-slate-500">Rentang = jumlah transaksi selesai yang tervalidasi dalam satu bulan. Level dihitung ulang tiap bulan.</p>
          <div className="mt-8 grid md:grid-cols-2 gap-3">
            <p className="flex gap-2.5 rounded-2xl bg-[#001DF3]/[0.05] border border-[#001DF3]/15 px-4 py-3 text-[14px] text-slate-700 leading-relaxed">
              <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#001DF3]" aria-hidden="true" />
              <span>Persentase adalah <b>bagian agen dari komisi bersih Huniaja yang dapat dibagikan</b>, bukan dari harga jual properti.</span>
            </p>
            <p className="flex gap-2.5 rounded-2xl bg-slate-50 border border-slate-200 px-4 py-3 text-[14px] text-slate-600 leading-relaxed">
              <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0 text-slate-500" aria-hidden="true" />
              <span>Target dan persentase mengikuti ketentuan proyek, perjanjian, dan program yang berlaku. Penghasilan tidak dijamin.</span>
            </p>
          </div>
          <div className="mt-8 flex justify-center"><CtaLink to="/akademi-agen#komisi">Lihat Sistem Komisi</CtaLink></div>
        </div>
      </Container>
    </section>
  );
}

/* ---------------- 7. Cara kerja ---------------- */

const HOW = [
  { Icon: LayoutGrid, title: "Pilih properti dari katalog", desc: "Proyek resmi dari developer terverifikasi, dengan harga dan ketersediaan unit terbaru." },
  { Icon: Share2, title: "Bagikan lewat WhatsApp dan media sosial", desc: "Pakai link referral pribadi dan materi promosi yang sudah disiapkan." },
  { Icon: MessagesSquare, title: "Follow-up dan hubungkan dengan tim", desc: "Bantu calon pembeli memahami pilihan, lalu hubungkan dengan tim Huniaja dan developer." },
  { Icon: Wallet, title: "Komisi setelah transaksi memenuhi syarat", desc: "Dihitung setelah transaksi sah selesai dan komisi dari developer diterima Huniaja." },
];

function PhoneSim() {
  const msgs = [
    { me: true, text: "Halo Kak, ini info proyek perumahan yang sesuai budget Kakak 🏡", d: "0s" },
    { me: false, text: "Wah, boleh lihat detail unitnya?", d: "1.6s" },
    { me: true, text: "Tentu, ini linknya. Harga dan stok langsung dari developer.", d: "3.2s" },
  ];
  return (
    <div className="relative mx-auto w-[260px]" aria-hidden="true">
      <div className="rounded-[36px] bg-[#101828] p-2.5 shadow-[0_40px_80px_-40px_rgba(16,24,40,0.8)]">
        <div className="rounded-[28px] bg-[#F5F6FA] overflow-hidden h-[460px] flex flex-col">
          <div className="bg-[#001DF3] text-white px-4 pt-6 pb-3">
            <p className="text-[11px] text-white/70">Dashboard agen</p>
            <p className="text-[14px] font-bold">Link referral saya</p>
            <div className="mt-2 flex items-center gap-2 rounded-lg bg-white/15 px-2.5 py-1.5 text-[11px]"><Link2 className="w-3.5 h-3.5" />huniaja.com/proyek/…?ref=KODEMU</div>
          </div>
          <div className="flex-1 px-3 py-4 space-y-2.5">
            {msgs.map((m, i) => (
              <div key={i} className={`ac-msg max-w-[85%] rounded-2xl px-3 py-2 text-[12px] leading-snug ${m.me ? "ml-auto bg-[#DCF8C6] text-slate-800" : "bg-white text-slate-700 border border-slate-200"}`} style={{ "--ac-delay": m.d }}>{m.text}</div>
            ))}
          </div>
          <div className="mx-3 mb-3 rounded-2xl bg-white border border-slate-200 p-3">
            <div className="flex items-center justify-between text-[11px] text-slate-500"><span>Status komisi</span><IlustrasiTag /></div>
            <div className="mt-2 flex items-center gap-1.5 text-[11px]">
              {["Estimasi", "Validasi", "Disetujui", "Dibayar"].map((s, i) => (
                <React.Fragment key={s}>
                  <span className={`rounded-md px-1.5 py-0.5 font-semibold ${i < 2 ? "bg-[#001DF3]/10 text-[#001DF3]" : "bg-slate-100 text-slate-400"}`}>{s}</span>
                  {i < 3 && <ChevronRight className="w-3 h-3 text-slate-300" />}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function HowItWorks() {
  return (
    <section className="hj-dots py-16 md:py-24 border-y border-slate-200/70">
      <Container>
        <Reveal><Heading Icon={Smartphone} eyebrow="Cara kerja agen" title="Mulai dari Smartphone," accent="Bangun Peluang dari Mana Saja." desc="Tanpa modal, tanpa stok properti, tanpa beli paket." /></Reveal>
        <div className="mt-12 grid lg:grid-cols-[1fr_auto] gap-10 items-center max-w-5xl mx-auto">
          <ol className="space-y-3">
            {HOW.map((h, i) => (
              <Reveal as="li" key={h.title} delay={i * 110} className="ac-lift flex gap-4 rounded-2xl bg-white border border-slate-200 p-5">
                <span className="w-11 h-11 shrink-0 rounded-xl bg-[#001DF3] text-white inline-flex items-center justify-center"><h.Icon className="w-5 h-5" aria-hidden="true" /></span>
                <div>
                  <h3 className="text-[16.5px] font-bold text-[#101828]"><span className="text-[#001DF3] mr-1.5 tabular-nums">{i + 1}.</span>{h.title}</h3>
                  <p className="mt-1 text-[14px] text-slate-500 leading-relaxed">{h.desc}</p>
                </div>
              </Reveal>
            ))}
          </ol>
          <Reveal delay={200}><PhoneSim /></Reveal>
        </div>
      </Container>
    </section>
  );
}

/* ---------------- 8. Leaderboard & reward ---------------- */

const BOARDS = [
  { Icon: Trophy, label: "Top Affiliate of The Month" },
  { Icon: Star, label: "Top Sales" },
  { Icon: TrendingUp, label: "Top Revenue" },
  { Icon: Sprout, label: "Newbie of The Month" },
  { Icon: Repeat, label: "Most Consistent Agent" },
  { Icon: Sparkles, label: "Fastest Growing Agent" },
];
const REWARDS = ["Bonus", "Voucher", "Smartphone", "Merchandise", "Penghargaan", "Wisata", "Sertifikat pencapaian"];

function Recognition() {
  const podium = [{ place: 2, h: "h-24" }, { place: 1, h: "h-32" }, { place: 3, h: "h-20" }];
  return (
    <section className="py-16 md:py-24 bg-white">
      <Container>
        <Reveal><Heading Icon={Trophy} eyebrow="Leaderboard & reward" title="Setiap Pencapaian" accent="Layak Mendapat Apresiasi." /></Reveal>
        <div className="mt-12 grid lg:grid-cols-2 gap-6 max-w-5xl mx-auto">
          <Reveal className="hj-dark-panel relative overflow-hidden rounded-[28px] p-6 md:p-8 text-white">
            <div className="hj-grid-floor" aria-hidden="true" />
            <div className="relative">
              <div className="flex items-center justify-between">
                <p className="text-[15px] font-bold">Leaderboard bulanan</p>
                <IlustrasiTag dark />
              </div>
              <p className="mt-1 text-[12.5px] text-white/60">Contoh tampilan. Bukan data atau pemenang sebenarnya.</p>
              <div className="mt-8 flex items-end justify-center gap-3">
                {podium.map((p) => (
                  <div key={p.place} className="flex flex-col items-center w-24">
                    <span className="w-12 h-12 rounded-full bg-white/15 border border-white/25 inline-flex items-center justify-center"><Users className="w-5 h-5 text-white/80" aria-hidden="true" /></span>
                    <span className="mt-2 h-2 w-16 rounded bg-white/20" aria-hidden="true" />
                    <div className={`mt-3 w-full ${p.h} rounded-t-xl ${p.place === 1 ? "bg-[#00B512]" : "bg-[#4D63FF]"} flex items-start justify-center pt-2 text-[20px] font-bold`}>{p.place}</div>
                  </div>
                ))}
              </div>
              <ul className="mt-6 grid grid-cols-2 gap-2">
                {BOARDS.map((b) => (
                  <li key={b.label} className="flex items-center gap-2 rounded-xl bg-white/[0.07] border border-white/10 px-3 py-2 text-[12.5px] text-white/85">
                    <b.Icon className="w-4 h-4 text-[#8FA0FF] shrink-0" aria-hidden="true" />{b.label}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={150} className="rounded-[28px] border border-slate-200 bg-white p-6 md:p-8">
            <p className="text-[15px] font-bold text-[#101828] flex items-center gap-2"><Gift className="w-5 h-5 text-[#00B512]" aria-hidden="true" />Contoh bentuk reward</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {REWARDS.map((r) => <li key={r} className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-[13.5px] text-slate-700">{r}</li>)}
            </ul>
            <ul className="mt-6 space-y-2.5 text-[14px] text-slate-600 leading-relaxed">
              {[
                "Peringkat dihitung otomatis dari transaksi yang sudah tervalidasi.",
                "Leaderboard publik hanya memakai nama tampilan agen, tanpa data pribadi pembeli.",
                "Jenis, syarat, periode, dan anggaran reward diumumkan per periode. Tidak setiap periode pasti ada reward.",
                "Reward dibiayai dari anggaran program Huniaja, tidak pernah dari uang pelanggan.",
              ].map((t) => <li key={t} className="flex gap-2.5"><Check className="w-4 h-4 mt-0.5 shrink-0 text-[#00B512]" aria-hidden="true" />{t}</li>)}
            </ul>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}

/* ---------------- 9. Tools ---------------- */

const TOOLS = [
  { Icon: LayoutGrid, label: "Katalog siap promosi" },
  { Icon: ImageIcon, label: "Foto & video proyek" },
  { Icon: FileText, label: "Template konten" },
  { Icon: PenLine, label: "Contoh copywriting" },
  { Icon: Link2, label: "Link referral pribadi" },
  { Icon: Inbox, label: "Dashboard leads" },
  { Icon: Wallet, label: "Tracking komisi" },
  { Icon: Bot, label: "AI Agent Mentor", soon: true },
  { Icon: BookOpen, label: "Materi pelatihan" },
  { Icon: LifeBuoy, label: "Dukungan tim Huniaja" },
];

function Tools() {
  return (
    <section className="hj-dots py-16 md:py-24 border-y border-slate-200/70">
      <Container>
        <Reveal><Heading Icon={Building2} eyebrow="Perlengkapan agen" title="Kamu Tidak Harus" accent="Melakukan Semuanya Sendirian." desc="Semua tersedia di dashboard agen, bisa dibuka dari HP." /></Reveal>
        <ul className="mt-12 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 max-w-5xl mx-auto">
          {TOOLS.map((t, i) => (
            <Reveal as="li" key={t.label} delay={(i % 5) * 70} className="ac-lift relative rounded-2xl bg-white border border-slate-200 p-4 text-center">
              <span className="w-11 h-11 mx-auto rounded-xl bg-[#001DF3]/[0.07] text-[#001DF3] inline-flex items-center justify-center"><t.Icon className="w-5 h-5" aria-hidden="true" /></span>
              <p className="mt-2.5 text-[13.5px] font-semibold text-[#101828] leading-snug">{t.label}</p>
              {t.soon && <span className="mt-1.5 inline-block rounded-md bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800">Segera aktif</span>}
            </Reveal>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/* ---------------- 10. Siapa yang bisa bergabung ---------------- */

const PERSONAS = [
  { Icon: GraduationCap, title: "Fresh graduate", desc: "Bangun pengalaman pertama di dunia profesional.", bg: "#E8ECFF", fg: "#001DF3", hair: "#101828" },
  { Icon: Search, title: "Pencari kerja", desc: "Asah keterampilan baru sambil membuka peluang.", bg: "#E6F8E8", fg: "#00860D", hair: "#3B2A20" },
  { Icon: Laptop, title: "Freelancer", desc: "Tambah keahlian pemasaran di sela proyekmu.", bg: "#E0F2FE", fg: "#0369A1", hair: "#101828" },
  { Icon: Home, title: "Ibu rumah tangga", desc: "Belajar dan berkarya dengan waktu yang fleksibel.", bg: "#FCE7F3", fg: "#BE185D", hair: "#4B2E2A", hijab: true },
  { Icon: Briefcase, title: "Karyawan", desc: "Kembangkan kemampuan di luar jam kerja.", bg: "#F1F5F9", fg: "#334155", hair: "#1F2937" },
  { Icon: Megaphone, title: "Sales & content creator", desc: "Bawa keahlianmu ke industri properti.", bg: "#FEF3C7", fg: "#B45309", hair: "#101828" },
];

function Avatar({ p }) {
  return (
    <svg viewBox="0 0 64 64" className="w-16 h-16" aria-hidden="true">
      <circle cx="32" cy="32" r="32" fill={p.bg} />
      <path d="M12 60c2-13 10-20 20-20s18 7 20 20" fill={p.fg} />
      <circle cx="32" cy="27" r="11" fill="#F1C7A5" />
      {p.hijab
        ? <path d="M19 30c0-10 6-17 13-17s13 7 13 17v6c-3-3-6-4-7-4 2-3 2-7 1-10-2 2-5 3-7 3s-5-1-7-3c-1 3-1 7 1 10-1 0-4 1-7 4z" fill={p.fg} opacity="0.85" />
        : <path d="M21 26c0-8 5-12 11-12s11 4 11 11c-5-1-9-3-11-6-2 4-6 6-11 7z" fill={p.hair} />}
      <circle cx="28" cy="28" r="1.4" fill="#101828" /><circle cx="36" cy="28" r="1.4" fill="#101828" />
      <path d="M29 32.5c2 1.5 4 1.5 6 0" stroke="#101828" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function WhoCanJoin({ minAge }) {
  return (
    <section className="py-16 md:py-24 bg-white">
      <Container>
        <Reveal><Heading Icon={Users} eyebrow="Siapa yang bisa bergabung?" title="Kesempatan Terbuka untuk Siapa Saja" accent="yang Mau Belajar." desc={`Tidak perlu pengalaman properti. Syaratnya: usia minimal ${minAge} tahun, punya KTP untuk verifikasi, dan mau mengikuti ketentuan program.`} /></Reveal>
        <ul className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl mx-auto">
          {PERSONAS.map((p, i) => (
            <Reveal as="li" key={p.title} delay={(i % 3) * 100} className="ac-lift flex gap-4 rounded-2xl border border-slate-200 bg-white p-5">
              <Avatar p={p} />
              <div>
                <h3 className="flex items-center gap-1.5 text-[16.5px] font-bold text-[#101828]"><p.Icon className="w-4 h-4" style={{ color: p.fg }} aria-hidden="true" />{p.title}</h3>
                <p className="mt-1 text-[14px] text-slate-500 leading-relaxed">{p.desc}</p>
              </div>
            </Reveal>
          ))}
        </ul>
        <Reveal className="mt-10 text-center">
          <p className="text-[18px] md:text-[20px] font-semibold text-[#101828] max-w-2xl mx-auto">“Tidak harus langsung ahli. Mulai dari kemampuan yang kamu punya, lalu kembangkan bersama Huniaja.”</p>
        </Reveal>
      </Container>
    </section>
  );
}

/* ---------------- 11. FAQ ---------------- */

function faqItems(passScore, minAge) {
  return [
    { q: "Apakah saya harus punya pengalaman sales?", a: "Tidak. Program ini dirancang untuk pemula. Pengalaman sales akan membantu, tetapi bukan syarat." },
    { q: "Apakah saya bisa mulai dari nol?", a: `Bisa. Kamu mulai dari Tahap 1 (Starter) yang menjelaskan dasar-dasar Huniaja dan profesi agen. Syarat pendaftaran: usia minimal ${minAge} tahun dan bersedia memverifikasi identitas (KTP).` },
    { q: "Apakah ada biaya pendaftaran?", a: "Tidak. Pendaftaran, materi Academy, dan ujian gratis. Kamu juga tidak wajib membeli paket, stok properti, atau keanggotaan apa pun." },
    { q: "Bagaimana proses pendidikannya?", a: "Ada enam tahap, dari Starter sampai Professional Agent. Setiap tahap berisi materi bertahap, kuis per modul, ujian akhir, dan tugas praktik yang dinilai tim Huniaja. Semua bisa dikerjakan dari HP." },
    { q: "Apakah setiap tahap ada ujiannya?", a: `Ya. Setiap tahap punya kuis per modul, ujian akhir, dan tugas praktik. Nilai minimal lulus ${passScore}. Sebelum ujian, identitasmu perlu diverifikasi terlebih dulu.` },
    { q: "Bagaimana cara mendapatkan komisi?", a: "Bagikan link referral dari proyek yang tersedia untuk program affiliate. Jika pembeli dari link-mu menyelesaikan transaksi yang sah, dan komisi dari developer sudah diterima Huniaja, bagianmu dihitung sesuai level affiliate-mu. Untuk menerima komisi, kamu perlu sudah lulus tahap Starter." },
    { q: "Bagaimana cara naik level?", a: "Level affiliate ditentukan dari jumlah transaksi selesai yang tervalidasi dalam satu bulan, mulai dari Newbie sampai Diamond. Level dihitung ulang setiap bulan." },
    { q: "Apakah bisa bekerja dari rumah?", a: "Belajar, promosi, dan follow-up bisa dilakukan dari HP di mana saja. Untuk survei lokasi atau proses transaksi, kamu berkoordinasi dengan tim Huniaja dan developer." },
    { q: "Apakah saya harus punya stok properti?", a: "Tidak. Kamu memasarkan proyek resmi dari developer terverifikasi yang ada di katalog Huniaja." },
    { q: "Kapan komisi dibayarkan?", a: "Setelah transaksi selesai, komisi dari developer diterima Huniaja, lalu divalidasi dan disetujui. Statusnya (estimasi, menunggu validasi, disetujui, siap dibayar, dibayar) bisa kamu pantau di dashboard. Tidak ada tanggal pembayaran yang dijanjikan sebelum dana diterima." },
    { q: "Apakah ada target penjualan?", a: "Tidak ada target wajib. Target transaksi hanya dipakai untuk menentukan level affiliate dan persentase bagianmu." },
    { q: "Apakah penghasilan dijamin?", a: "Tidak. Ini adalah peluang kemitraan berbasis kompetensi dan hasil, bukan pekerjaan bergaji tetap. Pendapatan bergantung pada aktivitas, kemampuan, transaksi yang benar-benar selesai, dan ketentuan komisi yang berlaku." },
    { q: "Bagaimana jika saya belum berhasil menjual?", a: "Tidak apa-apa. Kamu tetap bisa terus belajar, mengulang materi, dan memperbaiki cara promosi. Tidak ada denda atau kewajiban membayar apa pun." },
    { q: "Bagaimana cara ikut leaderboard?", a: "Otomatis. Setiap transaksi yang tervalidasi dihitung ke leaderboard bulanan. Yang tampil hanya nama tampilanmu, tanpa data pribadi pembeli." },
  ];
}

/* ---------------- 12. Final CTA ---------------- */

function FinalCta({ primary, learn, courses }) {
  return (
    <section className="py-16 md:py-24 bg-white">
      <Container>
        <Reveal className="hj-dark-panel relative overflow-hidden max-w-5xl mx-auto rounded-[28px] px-6 py-12 md:px-14 md:py-16 text-center shadow-[0_40px_80px_-40px_rgba(0,29,243,0.55)]">
          <div className="hj-grid-floor" aria-hidden="true" />
          <div className="relative">
            <h2 className="text-[28px] sm:text-[38px] md:text-[44px] font-bold hj-display text-white max-w-3xl mx-auto">
              Perjalananmu Tidak Harus Dimulai dengan Pengalaman. <span className="text-[#8FA0FF]">Cukup Dimulai dengan Kemauan.</span>
            </h2>
            <p className="mt-4 text-[15.5px] text-white/70 max-w-xl mx-auto">Belajar dari nol, kembangkan kemampuan, dan bangun peluang bersama ekosistem properti Huniaja.</p>
            <ol className="mt-8 flex flex-wrap justify-center gap-2" aria-label="Perjalanan Starter sampai Professional">
              {courses.map((c, i) => (
                <li key={c.level} className="flex items-center gap-2">
                  <span className="rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[12.5px] text-white/85">{c.name}</span>
                  {i < courses.length - 1 && <ChevronRight className="w-3.5 h-3.5 text-white/40" aria-hidden="true" />}
                </li>
              ))}
            </ol>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <CtaPrimary to={primary.to}>{primary.final}</CtaPrimary>
              <CtaLink to={learn.to} dark>{learn.label}</CtaLink>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

function StickyCta({ primary }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      const nearEnd = window.innerHeight + window.scrollY > document.body.scrollHeight - 520;
      setShow(window.scrollY > 640 && !nearEnd);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    // Duduk tepat di atas menu bawah situs (MobileTabBar, tinggi 4rem, tampil di bawah lebar lg).
    <div className={`lg:hidden fixed inset-x-0 z-30 px-4 pb-2 pt-2 transition-all duration-300 ${show ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"}`} style={{ bottom: "calc(4rem + env(safe-area-inset-bottom))" }} aria-hidden={!show}>
      <Link to={primary.to} tabIndex={show ? 0 : -1} className="h-12 w-full rounded-xl bg-[#00B512] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-[0_12px_28px_-12px_rgba(0,181,18,0.85)]">
        {primary.label} <ChevronRight className="w-4 h-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

/* ---------------- page ---------------- */

export default function AgentCareerPage() {
  const { user } = useAuth();
  const [program, setProgram] = useState(null);
  useEffect(() => {
    let alive = true;
    userApi.get("/academy/program").then(({ data }) => { if (alive) setProgram(data); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const passScore = (program && program.pass_score) || 80;
  const minAge = (program && program.min_age) || 18;
  const courses = program && program.courses && program.courses.length ? program.courses : FALLBACK_COURSES;
  const levels = (program && program.affiliate_levels) || [];
  const faq = faqItems(passScore, minAge);

  const isAgent = user && user.role === "agent";
  const primary = isAgent
    ? { to: "/dashboard?menu=akademi", label: "Lanjutkan Perjalananmu", final: "Buka Academy saya" }
    : { to: JOIN, label: "Mulai Perjalananmu", final: "Daftar Jadi Agen" };
  const learn = isAgent ? { to: "/dashboard?menu=akademi", label: "Mulai Belajar" } : { to: "/akademi-agen", label: "Mulai Belajar" };

  useSeo({
    title: "Huniaja Agent Academy & Affiliate Career Program | Belajar Jadi Agen Properti dari Nol",
    description: "Belajar jadi pemasar properti dari nol sampai profesional bersama Huniaja: enam tahap pendidikan gratis, ujian dan sertifikat yang bisa diverifikasi, lalu pasarkan proyek resmi lewat link referral.",
    path: PATH,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "EducationalOccupationalProgram",
          name: "Huniaja Agent Academy & Affiliate Career Program",
          description: "Program pendidikan dan kemitraan affiliate properti: enam tahap dari Starter sampai Professional Agent, dengan ujian dan tugas praktik.",
          provider: { "@type": "Organization", name: "Huniaja", url: "https://www.huniaja.com" },
          url: `https://www.huniaja.com${PATH}`,
          isAccessibleForFree: true,
          numberOfCredits: courses.length,
          educationalProgramMode: "online",
        },
        { "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
      ],
    },
  });

  return (
    <PageShell>
      <Hero primary={primary} courses={courses} />
      <Story />
      <Pillars />
      <Stages courses={courses} passScore={passScore} />
      <Exams passScore={passScore} />
      <Commission levels={levels} />
      <HowItWorks />
      <Recognition />
      <Tools />
      <WhoCanJoin minAge={minAge} />
      <section className="hj-dots py-16 md:py-24 border-y border-slate-200/70">
        <Container>
          <div className="max-w-3xl mx-auto">
          <Reveal><Heading Icon={Info} eyebrow="Pertanyaan umum" title="Yang sering ditanyakan" accent="calon agen." /></Reveal>
          <Reveal className="mt-10"><FaqList items={faq} /></Reveal>
          <p className="mt-6 text-center text-[13.5px] text-slate-500">
            Ketentuan lengkap ada di <Link to="/akademi-agen#ketentuan-program" className="text-[#001DF3] underline">ketentuan program</Link>, <Link to="/syarat-ketentuan" className="text-[#001DF3] underline">Syarat & Ketentuan</Link>, dan <Link to="/kebijakan-privasi" className="text-[#001DF3] underline">Kebijakan Privasi</Link>. Sudah punya akun? <Link to="/login" className="text-[#001DF3] font-semibold">Masuk</Link>.
          </p>
          </div>
        </Container>
      </section>
      <FinalCta primary={primary} learn={learn} courses={courses} />
      <StickyCta primary={primary} />
    </PageShell>
  );
}
