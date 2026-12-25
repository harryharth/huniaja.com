import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  Download,
  Check,
  Mail,
  Search,
  Network,
  Route,
  Store,
  LayoutDashboard,
  Users,
  Contact,
  CalendarCheck,
  Calculator,
  LineChart,
  Bot,
  Wallet,
  GraduationCap,
  Megaphone,
  Sparkles,
  Code2,
  Building2,
  Home,
  Handshake,
  HeartHandshake,
  TrendingUp,
  Rocket,
  Target,
  Layers,
  ShieldCheck,
  Lightbulb,
  Landmark,
  Briefcase,
  Cpu,
  FileText,
  Globe,
  Sprout,
  Compass,
  Workflow,
  Tag,
  Scale,
  Lock,
} from "lucide-react";
import { PageShell, Container, FaqList } from "../components/site/ui";
import { useSeo, SITE_URL } from "../lib/seo";
import { LOGO_WHITE, LOGO_WHITE_W, LOGO_WHITE_H } from "../mock";
import { BACKEND } from "../lib/market";

/* Halaman Investor Partnership (/investor-partnership), sesuai master prompt owner (2026-12-24).
   Aturan konten: tanpa angka/statistik yang belum terverifikasi, tanpa tanggal atau target roadmap,
   tanpa persentase penggunaan dana, tanpa janji imbal hasil. Status fitur mengikuti kode di repo.
   Istilah: "Mitra" (bukan Agen). Huniaja bukan bank, pemberi pinjaman, atau pemegang dana escrow.
   Visual: ilustrasi arsitektur dibuat dengan kode (tanpa foto stok), gaya mengikuti hero Tentang Kami.
   Inquiry investor: formulir hanya tampil bila server menjawab GET /api/investor-inquiry (endpoint aktif).
   Selama endpoint belum ada atau gagal, yang tampil tetap tombol email ke halo@huniaja.com. */

const PDF_URL = "/docs/huniaja-investor-presentation.pdf";
const IR_EMAIL = "halo@huniaja.com";

const STYLE = `
.ip-js .ip-rv{opacity:0;transform:translate3d(0,22px,0);transition:opacity .9s cubic-bezier(.22,1,.36,1) var(--d,0s),transform 1s cubic-bezier(.22,1,.36,1) var(--d,0s)}
.ip-js .ip-rv.ip-in{opacity:1;transform:none}
.ip-fade{opacity:0;animation:ipFade 1s cubic-bezier(.22,1,.36,1) forwards;animation-delay:var(--d,0s)}
.ip-rise{transform-box:fill-box;transform-origin:50% 100%;transform:scaleY(0);animation:ipRise 1.3s cubic-bezier(.22,1,.36,1) forwards;animation-delay:var(--d,0s)}
.ip-win{animation:ipWin 5s ease-in-out infinite alternate;animation-delay:var(--d,0s)}
.ip-pop{opacity:0;transform:scale(.7);animation:ipPop .8s cubic-bezier(.34,1.56,.64,1) forwards;animation-delay:var(--d,0s)}
.ip-float{animation:ipFloat 7s ease-in-out infinite alternate;animation-delay:var(--fd,0s)}
.ip-dash{stroke-dasharray:4 7;animation:ipDash 2.4s linear infinite}
.ip-card{transition:transform .5s cubic-bezier(.22,1,.36,1),box-shadow .5s ease,border-color .5s ease}
.ip-card:hover{transform:translateY(-4px);box-shadow:0 24px 48px -28px rgba(16,24,40,.35);border-color:rgba(0,29,243,.25)}
.ip-cta{transition:transform .35s cubic-bezier(.22,1,.36,1),background-color .3s ease,box-shadow .35s ease}
.ip-cta:hover{transform:translateY(-2px)}
@keyframes ipFade{from{opacity:0;transform:translate3d(0,12px,0)}to{opacity:1;transform:none}}
@keyframes ipRise{to{transform:none}}
@keyframes ipWin{from{opacity:.25}to{opacity:.9}}
@keyframes ipPop{to{opacity:1;transform:none}}
@keyframes ipFloat{from{transform:translate3d(0,0,0)}to{transform:translate3d(0,-10px,0)}}
@keyframes ipDash{to{stroke-dashoffset:-22}}
.ip-lite .ip-win,.ip-lite .ip-float,.ip-lite .ip-dash{animation:none}
@media (prefers-reduced-motion: reduce){
  .ip-fade,.ip-pop{animation:none;opacity:1;transform:none}
  .ip-rise{animation:none;transform:none}
  .ip-win,.ip-float,.ip-dash{animation:none}
  .ip-card,.ip-cta{transition:none}
  .ip-card:hover,.ip-cta:hover{transform:none}
}
`;

const d = (s) => ({ "--d": `${s}s` });

const TONES = {
  blue: "bg-[#E8ECFF] text-[#001DF3]",
  green: "bg-[#E3F8E6] text-[#00A010]",
  navy: "bg-[#EEF0F4] text-[#101828]",
  dark: "bg-white/[0.08] text-white ring-1 ring-white/15",
};
function IconTile({ Icon, tone = "blue", size = "md" }) {
  const box = size === "lg" ? "w-16 h-16 rounded-[22px]" : size === "sm" ? "w-10 h-10 rounded-[14px]" : "w-12 h-12 rounded-2xl";
  const ic = size === "lg" ? "w-8 h-8" : size === "sm" ? "w-5 h-5" : "w-6 h-6";
  return (
    <span className={`${box} ${TONES[tone]} inline-flex items-center justify-center shrink-0`} aria-hidden="true">
      <Icon className={ic} strokeWidth={2} />
    </span>
  );
}

function Kicker({ children, light = false }) {
  return <p className={`text-[12.5px] font-semibold tracking-[0.14em] uppercase ${light ? "text-white/55" : "text-[#001DF3]"}`}>{children}</p>;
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

/* Gulir halus ke bagian di halaman yang sama tanpa mengubah alamat (ScrollToTop menganggap perubahan hash sebagai navigasi). */
function scrollToId(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}
function JumpLink({ to, className, children, onClick }) {
  return (
    <a
      href={`#${to}`}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        if (onClick) onClick();
        scrollToId(to);
      }}
    >
      {children}
    </a>
  );
}

const btnPrimary =
  "ip-cta h-12 px-6 rounded-full bg-[#001DF3] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0017C4] shadow-[0_14px_30px_-14px_rgba(0,29,243,.8)]";
const btnGhost =
  "ip-cta h-12 px-6 rounded-full bg-white border border-slate-300 text-[#101828] text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:border-[#101828]";
const btnGhostDark =
  "ip-cta h-12 px-6 rounded-full bg-white/[0.06] border border-white/20 text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-white/[0.12]";

/* ---------- Ilustrasi arsitektur (dekoratif, dibuat dengan kode) ---------- */
function windows(x, y, w, h, cols, rows, padX, padY, gx, gy) {
  const ww = (w - padX * 2 - gx * (cols - 1)) / cols;
  const wh = (h - padY * 2 - gy * (rows - 1)) / rows;
  const out = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      out.push({ x: x + padX + c * (ww + gx), y: y + padY + r * (wh + gy), w: ww, h: wh, k: `${r}-${c}` });
    }
  }
  return out;
}
const TOWER_A = windows(150, 90, 110, 290, 4, 12, 14, 18, 8, 8);
const TOWER_B = windows(272, 170, 100, 210, 3, 8, 14, 16, 9, 9);
const BLOCK_C = windows(58, 240, 82, 140, 2, 4, 14, 16, 10, 12);

const HERO_CHIPS = [
  { label: "Pembeli", Icon: Home, tone: "blue", x: 16, y: 44, fd: "0s" },
  { label: "Developer", Icon: Building2, tone: "navy", x: 82, y: 28, fd: "-2.5s" },
  { label: "Mitra", Icon: Users, tone: "green", x: 82, y: 58, fd: "-4.5s" },
];

function HeroArchitecture() {
  return (
    <div className="relative w-full max-w-[480px] aspect-[8/7] mx-auto" aria-hidden="true">
      <div className="absolute inset-[10%] rounded-full bg-[#001DF3]/[0.07] blur-2xl" />
      <svg viewBox="0 0 480 420" className="absolute inset-0 w-full h-full" fill="none">
        <defs>
          <linearGradient id="ipTowerA" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#1D2A4D" />
            <stop offset="1" stopColor="#101828" />
          </linearGradient>
          <linearGradient id="ipTowerB" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2A44FF" />
            <stop offset="1" stopColor="#001DF3" />
          </linearGradient>
        </defs>
        <path d="M20 380H460" stroke="#101828" strokeOpacity=".12" strokeWidth="2" strokeLinecap="round" />
        {/* gedung samping */}
        <g className="ip-rise" style={d(0.35)}>
          <rect x="58" y="240" width="82" height="140" rx="6" fill="#E8ECFF" stroke="#001DF3" strokeOpacity=".25" />
          {BLOCK_C.map((w) => (
            <rect key={w.k} x={w.x} y={w.y} width={w.w} height={w.h} rx="2" fill="#001DF3" fillOpacity=".18" />
          ))}
        </g>
        {/* menara utama */}
        <g className="ip-rise" style={d(0.15)}>
          <rect x="150" y="90" width="110" height="290" rx="8" fill="url(#ipTowerA)" />
          <rect x="196" y="70" width="18" height="20" rx="3" fill="#101828" />
          {TOWER_A.map((w, i) => (
            <rect
              key={w.k}
              className={i % 5 === 0 ? "ip-win" : undefined}
              style={i % 5 === 0 ? d((i % 7) * -0.7) : undefined}
              x={w.x}
              y={w.y}
              width={w.w}
              height={w.h}
              rx="2"
              fill="#8FA2FF"
              fillOpacity={i % 3 === 0 ? 0.55 : 0.22}
            />
          ))}
        </g>
        {/* menara kedua */}
        <g className="ip-rise" style={d(0.25)}>
          <rect x="272" y="170" width="100" height="210" rx="8" fill="url(#ipTowerB)" />
          {TOWER_B.map((w, i) => (
            <rect
              key={w.k}
              className={i % 4 === 1 ? "ip-win" : undefined}
              style={i % 4 === 1 ? d((i % 5) * -0.9) : undefined}
              x={w.x}
              y={w.y}
              width={w.w}
              height={w.h}
              rx="2"
              fill="#FFFFFF"
              fillOpacity={i % 3 === 1 ? 0.6 : 0.22}
            />
          ))}
        </g>
        {/* rumah tapak */}
        <g className="ip-rise" style={d(0.45)}>
          <path d="M386 318L420 288L454 318V380H386Z" fill="#FFFFFF" stroke="#101828" strokeOpacity=".15" />
          <path d="M378 322L420 284L462 322" stroke="#00B512" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="410" y="346" width="20" height="34" rx="3" fill="#00B512" fillOpacity=".85" />
        </g>
        {/* garis penghubung dari Huniaja ke tiga pihak */}
        {HERO_CHIPS.map(({ x, y, tone }, i) => (
          <path
            key={tone}
            className="ip-dash"
            d={`M240 55L${x * 4.8} ${y * 4.2}`}
            stroke={tone === "green" ? "#00B512" : "#001DF3"}
            strokeOpacity=".45"
            strokeWidth="2"
            strokeLinecap="round"
            style={{ animationDelay: `${-i * 0.8}s` }}
          />
        ))}
      </svg>
      <div className="absolute" style={{ left: "50%", top: "13%", transform: "translate(-50%,-50%)" }}>
        <div className="ip-pop" style={d(0.6)}>
          <div className="w-[76px] h-[76px] sm:w-[92px] sm:h-[92px] rounded-[26px] bg-[#001DF3] inline-flex items-center justify-center ring-4 ring-white shadow-[0_24px_50px_-18px_rgba(0,29,243,.75)]">
            <img src={LOGO_WHITE} width={LOGO_WHITE_W} height={LOGO_WHITE_H} alt="" className="w-[66%] h-auto" />
          </div>
        </div>
      </div>
      {HERO_CHIPS.map(({ label, Icon, tone, x, y, fd }, i) => (
        <div key={label} className="absolute" style={{ left: `${x}%`, top: `${y}%`, transform: "translate(-50%,-50%)" }}>
          <div className="ip-pop" style={d(0.8 + i * 0.15)}>
            <div className="ip-float flex items-center gap-2 rounded-2xl bg-white pl-1.5 pr-3 py-1.5 shadow-[0_18px_36px_-20px_rgba(16,24,40,.55)] ring-1 ring-slate-100" style={{ "--fd": fd }}>
              <span className={`w-9 h-9 rounded-xl ${TONES[tone]} inline-flex items-center justify-center`}>
                <Icon className="w-5 h-5" strokeWidth={2} />
              </span>
              <span className="text-[13px] font-semibold text-[#101828] whitespace-nowrap">{label}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Data konten ---------- */
const PROBLEMS = [
  {
    Icon: Search,
    tone: "blue",
    title: "Fragmented Property Discovery",
    text: "Informasi proyek tersebar di banyak tempat, sehingga pembeli sulit menemukan dan membandingkan pilihan dengan jelas.",
  },
  {
    Icon: Network,
    tone: "navy",
    title: "Disconnected Sales Ecosystem",
    text: "Developer, mitra pemasar, dan calon pembeli sering bekerja di saluran yang berbeda dan tidak saling terhubung.",
  },
  {
    Icon: Route,
    tone: "green",
    title: "Complex Transaction Journey",
    text: "Dari booking sampai serah terima, tahapan transaksi melibatkan banyak pihak dan dokumen yang sulit dipantau.",
  },
];

const VISION = [
  { label: "Buyer", id: "Pembeli", Icon: Home, tone: "blue", text: "Menemukan, membandingkan, dan menjalani proses pembelian properti." },
  { label: "Developer", id: "Developer", Icon: Building2, tone: "navy", text: "Memasarkan proyek dan mengelola aktivitas penjualan." },
  { label: "Partner", id: "Mitra", Icon: HeartHandshake, tone: "green", text: "Membantu pemasaran, membangun jaringan, dan mengembangkan peluang bisnis." },
];

const STATUS = {
  ready: { label: "Tersedia", cls: "bg-[#E3F8E6] text-[#007A0C]" },
  early: { label: "Tersedia · versi awal", cls: "bg-[#E8ECFF] text-[#001DF3]" },
  dev: { label: "Dalam pengembangan", cls: "bg-[#FFF4DB] text-[#8A5A00]" },
  road: { label: "Roadmap", cls: "bg-[#EEF0F4] text-[#475467]" },
};

const FEATURES = [
  { Icon: Store, title: "Property Marketplace", status: "ready", text: "Cari properti dan proyek baru, bandingkan pilihan, simpan favorit, dan buka direktori developer." },
  {
    Icon: LayoutDashboard,
    title: "Developer Management Dashboard",
    status: "ready",
    text: "Kelola proyek dan unit, prospek, mitra pemasar, komisi mitra, perjanjian kerja sama, dan laporan penjualan.",
  },
  {
    Icon: Users,
    title: "Mitra & Partner Management",
    status: "ready",
    text: "Dashboard mitra dengan katalog proyek, daftar pemasaran, link referral, komisi, dan profil mitra publik.",
  },
  { Icon: Contact, title: "CRM & Lead Management", status: "early", text: "Prospek tercatat dari link referral mitra dan input langsung, lengkap dengan status tindak lanjut." },
  {
    Icon: CalendarCheck,
    title: "Booking & Transaction Room",
    status: "dev",
    text: "Permintaan booking unit dan ruang transaksi bersama untuk tahapan, tugas, pesan, dokumen, dan jadwal. Sedang dikembangkan dan diuji.",
  },
  {
    Icon: Calculator,
    title: "Property Financing Journey",
    status: "ready",
    text: "Simulasi KPR dan cicilan DP yang dibayarkan langsung ke developer. Huniaja tidak memberikan pinjaman.",
  },
  { Icon: GraduationCap, title: "Mitra Academy", status: "ready", text: "Materi belajar, level, dan sertifikat untuk mitra yang ingin memahami industri properti." },
  {
    Icon: Bot,
    title: "AI-powered Operational Automation",
    status: "dev",
    text: "Otomatisasi berbasis aturan (pengingat dan eskalasi) sudah tersedia. Otomatisasi berbasis AI sedang dikembangkan.",
  },
  {
    Icon: LineChart,
    title: "Business Intelligence",
    status: "road",
    text: "Laporan penjualan dasar untuk developer sudah tersedia. Analitik bisnis yang lebih lengkap masuk roadmap.",
  },
  {
    Icon: Wallet,
    title: "Pembayaran & Rekonsiliasi",
    status: "road",
    text: "Integrasi dengan penyedia pembayaran resmi. Huniaja tidak menyimpan dana pengguna.",
  },
];

const REVENUE = [
  { Icon: Handshake, title: "Property Transaction Commission", text: "Komisi dari transaksi yang berhasil melalui platform, sesuai kesepakatan tertulis dengan developer." },
  { Icon: Building2, title: "Developer Partnership Packages", text: "Paket kerja sama pemasaran dan penjualan untuk proyek developer." },
  { Icon: Megaphone, title: "Property Marketing Services", text: "Kampanye digital dan konten untuk memperkenalkan proyek ke calon pembeli." },
  { Icon: Tag, title: "Premium Listings & Promotion", text: "Posisi tampil lebih menonjol untuk proyek atau listing di Huniaja." },
  { Icon: Code2, title: "Technology Services", text: "Fitur lanjutan dan layanan teknologi untuk developer dan tim penjualan." },
  { Icon: GraduationCap, title: "Education & Partner Development", text: "Program belajar dan pengembangan mitra melalui Mitra Academy." },
];

const STRATEGY = [
  { Icon: Building2, text: "Memperluas jaringan developer dan proyek." },
  { Icon: Users, text: "Membangun jaringan mitra yang terlatih." },
  { Icon: Megaphone, text: "Menjangkau pembeli melalui pemasaran digital." },
  { Icon: Workflow, text: "Meningkatkan konversi lewat pengelolaan prospek dan transaksi." },
  { Icon: Compass, text: "Memperluas layanan sesuai kebutuhan pasar." },
  { Icon: Cpu, text: "Memperkuat teknologi dan otomatisasi." },
];

const PHASES = [
  { key: "BUILD", Icon: Layers, text: "Membangun fondasi produk dan ekosistem." },
  { key: "GROW", Icon: Sprout, text: "Memperluas pasar dan memvalidasi model bisnis." },
  { key: "SCALE", Icon: Rocket, text: "Memperkuat monetisasi dan ekspansi berkelanjutan." },
];

const REASONS = [
  { Icon: Building2, tone: "blue", title: "Pasar yang butuh digitalisasi", text: "Perjalanan properti masih banyak berjalan di saluran terpisah dan manual." },
  { Icon: Layers, tone: "navy", title: "Beberapa potensi sumber pendapatan", text: "Nilai bisnis dapat dibangun dari berbagai titik dalam ekosistem." },
  { Icon: Users, tone: "green", title: "Tiga kelompok pengguna", text: "Pembeli, developer, dan mitra bertemu di platform yang sama." },
  { Icon: Cpu, tone: "blue", title: "Peluang teknologi & otomatisasi", text: "Proses yang berulang dapat dibuat lebih rapi dan terukur." },
  { Icon: Handshake, tone: "navy", title: "Potensi kolaborasi industri", text: "Ruang kerja sama dengan developer, lembaga pembiayaan, dan penyedia layanan." },
  { Icon: TrendingUp, tone: "green", title: "Pengembangan bertahap", text: "Fitur dan layanan ditambah sesuai validasi pasar." },
];

const INVEST_TYPES = [
  { Icon: Lightbulb, title: "Angel Investment", text: "Untuk individu yang ingin mendukung perusahaan pada tahap awal." },
  { Icon: Rocket, title: "Venture Capital", text: "Untuk modal ventura yang berfokus pada teknologi dan pertumbuhan." },
  { Icon: Target, title: "Strategic Investment", text: "Untuk investor yang membawa nilai strategis bagi ekosistem properti." },
  { Icon: Briefcase, title: "Corporate Partnership", text: "Untuk perusahaan yang ingin berkolaborasi dalam bisnis properti." },
  { Icon: Code2, title: "Technology & Business Partnership", text: "Untuk mitra teknologi dan bisnis yang memperkuat platform." },
];

const STRATEGIC = [
  { Icon: Building2, text: "Developer dan pemilik proyek" },
  { Icon: Landmark, text: "Perbankan dan lembaga pembiayaan" },
  { Icon: Scale, text: "Notaris, PPAT, dan konsultan" },
  { Icon: Sparkles, text: "Mitra teknologi dan pemasaran" },
];

const FUNDS = [
  { Icon: Code2, title: "Product & Technology Development" },
  { Icon: Megaphone, title: "Marketing & Customer Acquisition" },
  { Icon: Handshake, title: "Developer & Partner Acquisition" },
  { Icon: Users, title: "Team & Operational Development" },
  { Icon: ShieldCheck, title: "Security, Legal & Compliance" },
];

const FOUNDER_IMG = { x1: "/tentang/harry-harth-192.webp", x2: "/tentang/harry-harth-320.webp" };

const FAQ = [
  {
    q: "Apa itu Huniaja.com?",
    a: "Huniaja.com adalah Property Ecosystem: ekosistem digital properti yang menghubungkan pembeli, developer, dan mitra dalam satu perjalanan, dari menemukan properti sampai memantau transaksi. Huniaja.com dikelola oleh Haotian Group.",
  },
  {
    q: "Bagaimana model bisnis Huniaja?",
    a: "Huniaja membangun nilai bisnis dari beberapa titik dalam ekosistem: komisi transaksi, paket kerja sama developer, layanan pemasaran, listing premium, layanan teknologi, serta edukasi dan pengembangan mitra. Model ini terus divalidasi bersama pasar.",
  },
  {
    q: "Siapa target pengguna Huniaja?",
    a: "Tiga kelompok yang saling membutuhkan: pembeli yang mencari hunian, developer yang memasarkan proyek, dan mitra yang membantu pemasaran.",
  },
  {
    q: "Bagaimana Huniaja menghasilkan pendapatan?",
    a: "Melalui sumber pendapatan pada bagian Business Model di halaman ini. Layanan yang memerlukan izin dijalankan setelah perizinan sesuai regulasi terpenuhi. Detail tarif dan proyeksi dibahas langsung bersama tim, berdasarkan data dan asumsi yang jelas.",
  },
  {
    q: "Apakah Huniaja sedang membuka peluang investasi?",
    a: "Huniaja terbuka untuk berdiskusi dengan angel investor, venture capital, investor strategis, dan mitra korporasi. Kebutuhan pendanaan, valuasi, instrumen, dan ketentuan lainnya dibahas sesuai kondisi perusahaan dan kesepakatan resmi. Halaman ini bukan penawaran efek.",
  },
  {
    q: "Bagaimana cara mendapatkan investor presentation?",
    a: "Unduh langsung di bagian Investor Presentation pada halaman ini (PDF).",
  },
  {
    q: "Bagaimana proses diskusi dengan tim Huniaja?",
    a: "Hubungi tim Huniaja lewat bagian Investor Inquiry di halaman ini, atau email langsung ke halo@huniaja.com, berisi nama, institusi, tipe investor, dan rencana kolaborasi Anda. Tim Huniaja meninjau setiap inquiry, lalu menghubungi Anda untuk menjadwalkan diskusi.",
  },
  {
    q: "Apakah investor mendapatkan jaminan keuntungan?",
    a: "Tidak. Setiap investasi mengandung risiko. Huniaja tidak menjanjikan atau menjamin keuntungan, imbal hasil, maupun nilai investasi. Setiap keputusan sebaiknya didasarkan pada kajian dan penasihat Anda sendiri.",
  },
];

/* ---------- Investor inquiry lewat email (tampil selama formulir server belum aktif) ---------- */
const INQUIRY_SUBJECT = "Inquiry Investor — Huniaja";
const INQUIRY_FIELDS = [
  "Nama lengkap:",
  "Nama perusahaan / institusi:",
  "Email:",
  "Tipe investor / mitra (Angel Investor, Venture Capital, Strategic Investor, Corporate Partner, Technology Partner, atau lainnya):",
  "Negara:",
  "Nomor WhatsApp:",
  "Kisaran minat investasi (opsional):",
  "Rencana kolaborasi:",
];
const INQUIRY_MAILTO = `mailto:${IR_EMAIL}?subject=${encodeURIComponent(INQUIRY_SUBJECT)}&body=${encodeURIComponent(
  `Halo tim Huniaja,\n\n${INQUIRY_FIELDS.join("\n\n")}\n\nTerima kasih.`
)}`;
const INQUIRY_TIPS = [
  { Icon: Users, text: "Nama Anda dan perusahaan atau institusi yang Anda wakili." },
  { Icon: Target, text: "Tipe investor atau mitra: angel, venture capital, strategis, korporasi, atau teknologi." },
  { Icon: Handshake, text: "Rencana atau bentuk kolaborasi yang ingin dibicarakan." },
  { Icon: Mail, text: "Alamat email dan nomor WhatsApp yang bisa dihubungi." },
  { Icon: Globe, text: "Negara asal Anda atau institusi Anda." },
];

function InquiryEmailCard() {
  return (
    <div className="rounded-[24px] bg-white border border-slate-200 p-6 sm:p-8 shadow-[0_40px_80px_-50px_rgba(16,24,40,0.6)]">
      <p className="text-[15px] font-semibold text-[#101828]">Yang sebaiknya Anda tulis di email:</p>
      <ul className="mt-5 space-y-3">
        {INQUIRY_TIPS.map(({ Icon, text }) => (
          <li key={text} className="flex items-start gap-3.5">
            <IconTile Icon={Icon} tone="blue" size="sm" />
            <span className="pt-2 text-[15px] leading-snug text-slate-700">{text}</span>
          </li>
        ))}
      </ul>
      <a href={INQUIRY_MAILTO} className={`${btnPrimary} mt-8 w-full`}>
        <Mail className="w-4 h-4" aria-hidden="true" /> Kirim email ke tim Huniaja
      </a>
      <p className="mt-3 text-center text-[13px] text-slate-500">
        Tombol ini membuka aplikasi email Anda dengan kerangka isian yang sudah disiapkan. Alamat:{" "}
        <span className="font-semibold text-[#101828] select-all">{IR_EMAIL}</span>
      </p>
    </div>
  );
}

/* ---------- Formulir inquiry (hanya bila endpoint server aktif) ---------- */
// null = belum diketahui, belum ada, atau gagal: halaman tetap menampilkan tombol email.
function useInquiryOptions() {
  const [opts, setOpts] = useState(null);
  useEffect(() => {
    if (!BACKEND) return undefined;
    let live = true;
    fetch(`${BACKEND}/api/investor-inquiry`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (live && d && d.enabled === true && Array.isArray(d.investor_types) && d.investor_types.length) setOpts(d);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return opts;
}

const fieldCls =
  "mt-1.5 w-full h-12 rounded-xl border border-slate-300 bg-white px-4 text-[15px] text-[#101828] outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15";
const labelCls = "block text-[14px] font-semibold text-[#101828]";
const EMPTY_INQUIRY = { name: "", company: "", email: "", investor_type: "", country: "", whatsapp: "", range: "", plan: "" };

function InquiryForm({ opts }) {
  const [f, setF] = useState(EMPTY_INQUIRY);
  const [consent, setConsent] = useState(false);
  const [hp, setHp] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const r = await fetch(`${BACKEND}/api/investor-inquiry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, consent, _hp: hp }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) setDone(true);
      else setError(r.status < 500 && d && typeof d.detail === "string" ? d.detail : "Inquiry belum terkirim. Coba lagi, atau kirim lewat email.");
    } catch {
      setError("Koneksi gagal. Coba lagi, atau kirim lewat email.");
    } finally {
      setSending(false);
    }
  };

  const card = "rounded-[24px] bg-white border border-slate-200 p-6 sm:p-8 shadow-[0_40px_80px_-50px_rgba(16,24,40,0.6)]";
  if (done) {
    return (
      <div className={card} role="status">
        <IconTile Icon={Check} tone="green" />
        <p className="mt-5 text-[20px] font-semibold text-[#101828]">Terima kasih, inquiry Anda sudah terkirim.</p>
        <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
          Tim Huniaja akan meninjaunya dan menghubungi Anda lewat email atau WhatsApp yang Anda cantumkan.
        </p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className={`${card} relative`}>
      {/* kolom jebakan untuk bot: tidak terlihat dan tidak bisa difokus */}
      <div aria-hidden="true" className="absolute -left-[9999px] top-0 w-px h-px overflow-hidden">
        <label>
          Jangan isi kolom ini
          <input type="text" name="_hp" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
        </label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
        <label className={labelCls}>
          Nama lengkap
          <input className={fieldCls} required minLength={2} maxLength={120} autoComplete="name" value={f.name} onChange={set("name")} />
        </label>
        <label className={labelCls}>
          Nama perusahaan / institusi
          <input className={fieldCls} required minLength={2} maxLength={160} autoComplete="organization" value={f.company} onChange={set("company")} />
        </label>
        <label className={labelCls}>
          Email
          <input className={fieldCls} type="email" required maxLength={200} autoComplete="email" value={f.email} onChange={set("email")} />
        </label>
        <label className={labelCls}>
          Nomor WhatsApp
          <input className={fieldCls} type="tel" required maxLength={30} autoComplete="tel" placeholder="+62…" value={f.whatsapp} onChange={set("whatsapp")} />
        </label>
        <label className={labelCls}>
          Tipe investor / mitra
          <select className={fieldCls} required value={f.investor_type} onChange={set("investor_type")}>
            <option value="" disabled>
              Pilih tipe
            </option>
            {opts.investor_types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className={labelCls}>
          Negara
          <input className={fieldCls} required minLength={2} maxLength={80} autoComplete="country-name" value={f.country} onChange={set("country")} />
        </label>
        {Array.isArray(opts.ranges) && opts.ranges.length > 0 && (
          <label className={`${labelCls} sm:col-span-2`}>
            Kisaran minat investasi <span className="font-normal text-slate-500">(opsional)</span>
            <select className={fieldCls} value={f.range} onChange={set("range")}>
              <option value="">Tidak diisi</option>
              {opts.ranges.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className={`${labelCls} sm:col-span-2`}>
          Rencana kolaborasi
          <textarea
            className={`${fieldCls} h-auto min-h-[132px] py-3 leading-relaxed`}
            required
            minLength={20}
            maxLength={3000}
            rows={5}
            placeholder="Ceritakan bentuk kolaborasi yang ingin dibicarakan."
            value={f.plan}
            onChange={set("plan")}
          />
        </label>
      </div>
      <label className="mt-5 flex items-start gap-3 text-[14px] leading-snug text-slate-600 min-h-[44px] cursor-pointer">
        <input type="checkbox" required className="mt-0.5 w-5 h-5 shrink-0 accent-[#001DF3]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>
          Saya setuju data ini dipakai tim Huniaja untuk menindaklanjuti inquiry saya, sesuai{" "}
          <Link to="/kebijakan-privasi" className="font-semibold text-[#001DF3] hover:underline">
            Kebijakan Privasi
          </Link>
          .
        </span>
      </label>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-[14px] text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={sending} className={`${btnPrimary} mt-6 w-full disabled:opacity-60 disabled:cursor-wait`}>
        {sending ? "Mengirim…" : "Kirim inquiry"} {!sending && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
      </button>
      <p className="mt-3 text-center text-[13px] text-slate-500">
        Lebih suka email?{" "}
        <a href={INQUIRY_MAILTO} className="font-semibold text-[#001DF3] hover:underline">
          Kirim ke {IR_EMAIL}
        </a>
      </p>
    </form>
  );
}

/* ---------- Halaman ---------- */
export default function InvestorPartnershipPage() {
  const inquiry = useInquiryOptions();
  useSeo({
    title: "Investor Partnership Huniaja | Membangun Masa Depan Properti yang Lebih Terhubung",
    description:
      "Kenali visi, platform, model bisnis, dan strategi pertumbuhan Huniaja. Pintu resmi bagi calon investor dan mitra strategis untuk memulai diskusi dengan tim Huniaja.",
    path: "/investor-partnership",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      url: `${SITE_URL}/investor-partnership`,
      mainEntity: FAQ.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
  });

  const rootRef = useRef(null);
  const location = useLocation();

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const conn = navigator.connection || {};
    const lite =
      conn.saveData === true ||
      (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
    if (lite) root.classList.add("ip-lite");
    if (reduce || !("IntersectionObserver" in window)) return undefined;
    root.classList.add("ip-js");
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("ip-in");
            io.unobserve(en.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    root.querySelectorAll(".ip-rv").forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      root.classList.remove("ip-js");
    };
  }, []);

  // Tautan dengan hash (mis. footer "Kemitraan Strategis" -> #kemitraan): gulir setelah halaman tampil.
  useEffect(() => {
    const id = (location.hash || "").replace("#", "");
    if (!id) return undefined;
    const t = setTimeout(() => scrollToId(id), 80);
    return () => clearTimeout(t);
  }, [location.hash, location.key]);

  return (
    <PageShell>
      <style>{STYLE}</style>
      <div ref={rootRef} className="relative overflow-x-clip">
        {/* 1. Hero */}
        <section className="relative overflow-hidden bg-white">
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            <div className="absolute -right-24 -top-24 w-[520px] h-[520px] rounded-full bg-[#E8ECFF]/70 blur-3xl" />
            <div className="absolute -left-32 bottom-0 w-[380px] h-[380px] rounded-full bg-[#E3F8E6]/60 blur-3xl" />
          </div>
          <Container className="relative pt-12 pb-16 md:pt-24 md:pb-28 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-10 lg:gap-8 items-center">
            <div>
              <p className="ip-fade text-[12.5px] font-semibold tracking-[0.14em] uppercase text-[#001DF3]" style={d(0)}>
                Investor Partnership
              </p>
              <h1 className="ip-fade mt-6 max-w-3xl text-[36px] sm:text-[50px] lg:text-[58px] font-semibold leading-[1.05] tracking-[-0.04em] text-[#101828]" style={d(0.1)}>
                Membangun Masa Depan Properti yang <span className="text-[#001DF3]">Lebih Terhubung.</span>
              </h1>
              <div className="ip-fade mt-8 max-w-xl text-[17px] md:text-[18px] leading-relaxed text-slate-600 space-y-3" style={d(0.35)}>
                <p className="text-[#101828]">Hunian bukan sekadar produk.</p>
                <p>
                  Di balik setiap transaksi properti, ada pembeli yang mencari masa depan, developer yang membangun peluang, dan mitra yang
                  menggerakkan industri. Huniaja hadir untuk menghubungkan seluruh perjalanan tersebut dalam satu ekosistem digital.
                </p>
              </div>
              <div className="ip-fade mt-10 flex flex-col sm:flex-row sm:flex-wrap gap-3" style={d(0.55)}>
                <JumpLink to="peluang" className={btnPrimary}>
                  Jelajahi Peluang Investasi <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </JumpLink>
                <a href={PDF_URL} download="Huniaja-Investor-Presentation.pdf" className={btnGhost}>
                  <Download className="w-4 h-4" aria-hidden="true" /> Unduh Investor Presentation
                </a>
              </div>
              <p className="ip-fade mt-12 text-[14px] font-medium tracking-[0.02em] text-slate-400" style={d(0.75)}>
                One Ecosystem. Every Property Journey.
              </p>
            </div>
            <div className="order-first lg:order-none max-w-[340px] sm:max-w-[440px] w-full mx-auto lg:max-w-none">
              <HeroArchitecture />
            </div>
          </Container>
        </section>

        {/* 2. The Opportunity */}
        <section className="bg-white border-t border-slate-100 py-20 md:py-32">
          <Container className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start">
            <div className="ip-rv lg:sticky lg:top-28">
              <Kicker>The Opportunity</Kicker>
              <Title className="max-w-xl">Industri Besar Membutuhkan Ekosistem yang Lebih Terintegrasi.</Title>
              <div className="mt-8 space-y-4 text-[17px] leading-relaxed text-slate-600 max-w-xl">
                <p>
                  Industri properti memiliki banyak pihak yang saling membutuhkan. Namun, perjalanan pembelian, pemasaran, pencarian proyek,
                  pengelolaan mitra, hingga proses transaksi sering berjalan melalui sistem yang terpisah.
                </p>
                <p>
                  Pembeli membutuhkan informasi yang jelas. Developer membutuhkan jaringan pemasaran yang efektif. Mitra membutuhkan akses
                  produk dan sistem kerja yang terstruktur.
                </p>
                <p className="text-[#101828] font-semibold">Huniaja ingin menyatukan kebutuhan tersebut dalam satu perjalanan digital.</p>
              </div>
            </div>
            <ol className="space-y-4">
              {PROBLEMS.map(({ Icon, tone, title, text }, i) => (
                <li key={title} className="ip-rv ip-card flex gap-5 rounded-[26px] border border-slate-200 bg-white p-6 md:p-7" style={d(i * 0.08)}>
                  <div className="flex flex-col items-center gap-3">
                    <IconTile Icon={Icon} tone={tone} size="lg" />
                    <span className="text-[12px] font-semibold tabular-nums text-slate-400">0{i + 1}</span>
                  </div>
                  <div>
                    <h3 className="text-[20px] md:text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[#101828]">{title}</h3>
                    <p className="mt-2 text-[15.5px] leading-relaxed text-slate-600">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Container>
        </section>

        {/* 3. Our Vision */}
        <section className="bg-[#101828] text-white py-20 md:py-32 overflow-hidden">
          <Container>
            <div className="ip-rv max-w-3xl">
              <Kicker light>Our Vision</Kicker>
              <Title light>One Ecosystem. Every Property Journey.</Title>
              <p className="mt-6 text-[17px] leading-relaxed text-white/70">
                Tiga pihak dengan kebutuhan berbeda, terhubung melalui satu platform: Huniaja.
              </p>
            </div>
            <div className="mt-14 grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-5 lg:gap-6 items-stretch">
              <div className="grid grid-cols-1 gap-5">
                {VISION.slice(0, 2).map((v, i) => (
                  <VisionCard key={v.label} {...v} delay={i * 0.1} />
                ))}
              </div>
              <div className="ip-rv flex lg:flex-col items-center justify-center gap-4 py-2" style={d(0.15)} aria-hidden="true">
                <span className="hidden lg:block w-px h-16 bg-gradient-to-b from-transparent to-[#8FA2FF]/60" />
                <span className="w-[96px] h-[96px] rounded-full bg-[#001DF3] inline-flex items-center justify-center shadow-[0_0_60px_-6px_rgba(0,29,243,.9)]">
                  <img src={LOGO_WHITE} width={LOGO_WHITE_W} height={LOGO_WHITE_H} alt="" className="w-[68%] h-auto" />
                </span>
                <span className="hidden lg:block w-px h-16 bg-gradient-to-t from-transparent to-[#00B512]/60" />
              </div>
              <div className="grid grid-cols-1 gap-5">
                <VisionCard {...VISION[2]} delay={0.2} />
                <div className="ip-rv rounded-[26px] bg-white/[0.04] border border-white/10 p-6 md:p-7 flex items-center" style={d(0.3)}>
                  <p className="text-[17px] leading-relaxed text-white/80">
                    Ketiganya saling melengkapi: pembeli menemukan hunian, developer menjangkau pasar, dan mitra menghubungkan keduanya.
                  </p>
                </div>
              </div>
            </div>
          </Container>
        </section>

        {/* 4. Our Platform */}
        <section className="bg-white py-20 md:py-32">
          <Container>
            <div className="ip-rv max-w-3xl">
              <Kicker>Our Platform</Kicker>
              <Title>Lebih dari Marketplace. Satu Ekosistem untuk Setiap Perjalanan Properti.</Title>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">
                Status setiap fitur kami tampilkan apa adanya: sudah tersedia, dalam pengembangan, atau masih dalam roadmap.
              </p>
            </div>
            <div className="ip-rv mt-8 flex flex-wrap gap-2" aria-label="Keterangan status">
              {Object.values(STATUS).map((s) => (
                <span key={s.label} className={`rounded-full px-3 py-1 text-[12.5px] font-semibold ${s.cls}`}>
                  {s.label}
                </span>
              ))}
            </div>
            <ul className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-4">
              {FEATURES.map(({ Icon, title, status, text }, i) => (
                <li key={title} className="ip-rv ip-card h-full flex gap-4 rounded-[24px] border border-slate-200 bg-white p-5 md:p-6" style={d((i % 2) * 0.08)}>
                  <IconTile Icon={Icon} tone={status === "ready" || status === "early" ? "blue" : "navy"} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <h3 className="text-[17px] md:text-[18px] font-semibold leading-snug text-[#101828]">{title}</h3>
                      <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap ${STATUS[status].cls}`}>{STATUS[status].label}</span>
                    </div>
                    <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="ip-rv mt-6 max-w-3xl text-[12.5px] leading-relaxed text-slate-500">
              <span className="font-semibold text-slate-600">Catatan:</span> Huniaja bukan bank, pemberi pinjaman, atau pemegang dana escrow.
              Pembayaran ditangani langsung oleh developer atau penyedia pembayaran resmi.
            </p>
          </Container>
        </section>

        {/* 5. Business Model */}
        <section className="bg-[#F2F4F7] py-20 md:py-32">
          <Container>
            <div className="ip-rv max-w-3xl">
              <Kicker>Business Model</Kicker>
              <Title>Membangun Nilai Bisnis dari Berbagai Titik dalam Ekosistem.</Title>
            </div>
            <ol className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {REVENUE.map(({ Icon, title, text }, i) => (
                <li key={title} className="ip-rv ip-card h-full flex flex-col rounded-[26px] border border-slate-200/70 bg-white p-6 md:p-7" style={d((i % 3) * 0.08)}>
                  <div className="flex items-center justify-between">
                    <IconTile Icon={Icon} tone={i % 3 === 1 ? "navy" : i % 3 === 2 ? "green" : "blue"} />
                    <span className="text-[13px] font-semibold tabular-nums text-slate-300">0{i + 1}</span>
                  </div>
                  <h3 className="mt-5 text-[18px] font-semibold leading-snug text-[#101828]">{title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{text}</p>
                </li>
              ))}
            </ol>
            <p className="ip-rv mt-6 max-w-3xl text-[12.5px] leading-relaxed text-slate-500">
              Seluruh sumber pendapatan di atas adalah model bisnis yang terus divalidasi bersama pasar. Halaman ini tidak memuat angka
              pendapatan, margin, atau proyeksi. Layanan yang memerlukan izin dijalankan setelah perizinan sesuai regulasi terpenuhi.
            </p>
          </Container>
        </section>

        {/* 6. Growth Strategy */}
        <section className="bg-white py-20 md:py-32">
          <Container>
            <div className="ip-rv max-w-3xl">
              <Kicker>Growth Strategy</Kicker>
              <Title>Bertumbuh dengan Ekosistem yang Saling Menguatkan.</Title>
            </div>
            <ul className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {STRATEGY.map(({ Icon, text }, i) => (
                <li key={text} className="ip-rv flex items-center gap-4 min-h-[88px] rounded-[22px] bg-[#F7F8FB] p-4 md:p-5" style={d((i % 3) * 0.06)}>
                  <IconTile Icon={Icon} tone={i % 2 ? "green" : "blue"} />
                  <p className="text-[16px] leading-snug text-[#101828]">{text}</p>
                </li>
              ))}
            </ul>
            <div className="mt-16">
              <p className="ip-rv text-[13px] font-semibold tracking-[0.12em] uppercase text-slate-500">Tiga fase pertumbuhan</p>
              <ol className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                {PHASES.map(({ key, Icon, text }, i) => (
                  <li key={key} className="ip-rv relative overflow-hidden rounded-[26px] bg-[#101828] text-white p-6 md:p-7" style={d(i * 0.1)}>
                    <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-[#001DF3]/25 blur-2xl" aria-hidden="true" />
                    <div className="relative flex items-center gap-3">
                      <IconTile Icon={Icon} tone="dark" size="sm" />
                      <span className="text-[12px] font-semibold tabular-nums text-white/50">Fase {i + 1}</span>
                    </div>
                    <p className="relative mt-5 text-[26px] font-semibold tracking-[0.04em]">{key}</p>
                    <p className="relative mt-2 text-[15.5px] leading-relaxed text-white/75">{text}</p>
                  </li>
                ))}
              </ol>
              <p className="ip-rv mt-5 text-[12.5px] text-slate-500">Fase di atas adalah arah strategi, bukan jadwal, target, atau pencapaian.</p>
            </div>
          </Container>
        </section>

        {/* 7. Why Invest */}
        <section className="bg-[#F2F4F7] py-20 md:py-32">
          <Container>
            <div className="ip-rv max-w-3xl">
              <Kicker>Why Invest With Huniaja</Kicker>
              <Title>Kami Tidak Hanya Membangun Platform. Kami Membangun Ekosistem.</Title>
            </div>
            <ul className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {REASONS.map(({ Icon, tone, title, text }, i) => (
                <li key={title} className="ip-rv ip-card h-full rounded-[26px] border border-slate-200/70 bg-white p-6 md:p-7" style={d((i % 3) * 0.08)}>
                  <IconTile Icon={Icon} tone={tone} />
                  <h3 className="mt-5 text-[18px] font-semibold leading-snug text-[#101828]">{title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{text}</p>
                </li>
              ))}
            </ul>
            <p className="ip-rv mt-6 max-w-3xl text-[12.5px] leading-relaxed text-slate-500">
              Investasi pada perusahaan tahap awal mengandung risiko. Huniaja tidak menjamin keuntungan, imbal hasil, maupun nilai investasi.
            </p>
          </Container>
        </section>

        {/* 8. Investment Opportunity + Kemitraan Strategis */}
        <section id="peluang" className="bg-white py-20 md:py-32 scroll-mt-20">
          <Container>
            <div className="ip-rv max-w-3xl">
              <Kicker>Investment Opportunity</Kicker>
              <Title>Mari Membicarakan Peluang Pertumbuhan Bersama.</Title>
              <p className="mt-6 text-[17px] leading-relaxed text-slate-600">Huniaja terbuka untuk menjajaki kerja sama dalam bentuk:</p>
            </div>
            <ul className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {INVEST_TYPES.map(({ Icon, title, text }, i) => (
                <li key={title} className="ip-rv ip-card h-full flex flex-col rounded-[24px] border border-slate-200 bg-white p-5 md:p-6" style={d(i * 0.06)}>
                  <IconTile Icon={Icon} tone={i % 2 ? "green" : "blue"} />
                  <h3 className="mt-4 text-[17px] font-semibold leading-snug text-[#101828]">{title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-slate-600">{text}</p>
                </li>
              ))}
            </ul>
            <div className="ip-rv mt-6 rounded-[22px] bg-[#F7F8FB] p-5 md:p-6 flex gap-4 items-start">
              <IconTile Icon={Lock} tone="navy" size="sm" />
              <p className="text-[15px] leading-relaxed text-slate-600">
                Kebutuhan pendanaan, valuasi, penggunaan dana, instrumen investasi, kepemilikan saham, hak investor, dan ketentuan lainnya dibahas
                sesuai kondisi perusahaan dan kesepakatan resmi. Halaman ini bukan penawaran efek.
              </p>
            </div>

            <div id="kemitraan" className="mt-20 md:mt-24 scroll-mt-24 grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-10 lg:gap-16 items-start">
              <div className="ip-rv">
                <Kicker>Kemitraan Strategis</Kicker>
                <h3 className="mt-4 text-[26px] sm:text-[32px] font-semibold leading-[1.15] tracking-[-0.025em] text-[#101828]">
                  Membangun Ekosistem Bersama Mitra Industri.
                </h3>
                <p className="mt-5 text-[16.5px] leading-relaxed text-slate-600">
                  Selain pendanaan, Huniaja membuka kolaborasi dengan pihak yang memperkuat perjalanan properti. Bentuk kerja sama disesuaikan
                  dengan peran dan kebutuhan setiap mitra.
                </p>
                <JumpLink to="inquiry" className={`${btnPrimary} mt-8`}>
                  Diskusikan Kemitraan <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </JumpLink>
              </div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {STRATEGIC.map(({ Icon, text }, i) => (
                  <li key={text} className="ip-rv flex items-center gap-4 min-h-[92px] rounded-[22px] border border-slate-200 bg-white p-5" style={d(i * 0.06)}>
                    <IconTile Icon={Icon} tone={i % 2 ? "green" : "blue"} />
                    <p className="text-[16px] font-medium leading-snug text-[#101828]">{text}</p>
                  </li>
                ))}
              </ul>
            </div>
          </Container>
        </section>

        {/* 9. Use of Funds */}
        <section className="bg-[#101828] text-white py-20 md:py-28">
          <Container>
            <div className="ip-rv max-w-3xl">
              <Kicker light>Use of Funds</Kicker>
              <Title light>Rencana Penggunaan Dana.</Title>
              <p className="mt-6 text-[17px] leading-relaxed text-white/70">
                Area prioritas penggunaan dana. Porsi untuk setiap area ditetapkan setelah disetujui manajemen dan dibahas dalam kesepakatan resmi.
              </p>
            </div>
            <ul className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {FUNDS.map(({ Icon, title }, i) => (
                <li key={title} className="ip-rv h-full flex flex-col gap-4 rounded-[24px] bg-white/[0.05] ring-1 ring-white/10 p-5 md:p-6" style={d(i * 0.06)}>
                  <IconTile Icon={Icon} tone="dark" />
                  <p className="text-[16px] font-semibold leading-snug">{title}</p>
                </li>
              ))}
            </ul>
          </Container>
        </section>

        {/* 10. Founder & Company */}
        <section className="bg-white py-20 md:py-32">
          <Container>
            <div className="ip-rv grid grid-cols-1 md:grid-cols-[180px_minmax(0,680px)] gap-10 md:gap-16 items-start">
              <div className="flex md:block items-center gap-5">
                <div className="w-[132px] h-[132px] md:w-[180px] md:h-[180px] rounded-[28px] overflow-hidden bg-[#F2F4F7] shrink-0 shadow-[0_24px_50px_-28px_rgba(16,24,40,.6)]">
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
                <Kicker>Founder &amp; Company</Kicker>
                <Title>Dibangun dengan Visi untuk Menghubungkan Lebih Banyak Peluang.</Title>
                <blockquote className="mt-8 space-y-4 text-[17px] md:text-[18px] leading-[1.75] text-slate-600">
                  <p>
                    &ldquo;Huniaja lahir dari keyakinan bahwa teknologi seharusnya mampu mendekatkan manusia pada lebih banyak kesempatan.
                  </p>
                  <p>
                    Saya percaya, mencari rumah harus bisa menjadi lebih mudah, developer perlu memiliki ruang untuk berkembang, dan setiap orang
                    layak mendapatkan kesempatan untuk membangun masa depan yang lebih baik.
                  </p>
                  <p className="text-[#101828]">Melalui Huniaja, kami ingin menyatukan ketiganya dalam satu ekosistem.&rdquo;</p>
                </blockquote>
                <p className="mt-5 text-[14px] font-medium text-slate-500">— Harry Harth, Founder, Huniaja</p>
                <p className="mt-6 text-[15px] text-slate-600">
                  Huniaja.com dikelola oleh Haotian Group.{" "}
                  <Link to="/tentang-kami" className="font-semibold text-[#001DF3] hover:underline underline-offset-4">
                    Baca cerita lengkap di Tentang Kami
                  </Link>
                </p>
              </div>
            </div>
          </Container>
        </section>

        {/* 11. Investor Presentation */}
        <section className="bg-[#F2F4F7] py-20 md:py-28">
          <Container>
            <div className="ip-rv grid grid-cols-1 lg:grid-cols-[1.3fr_0.7fr] gap-8 items-center rounded-[32px] bg-white border border-slate-200/70 p-7 md:p-12">
              <div>
                <Kicker>Investor Presentation</Kicker>
                <h2 className="mt-4 text-[28px] sm:text-[36px] font-semibold leading-[1.1] tracking-[-0.03em] text-[#101828]">Get to Know Huniaja Better.</h2>
                <p className="mt-5 max-w-2xl text-[16.5px] leading-relaxed text-slate-600">
                  Pelajari lebih lanjut tentang visi, model bisnis, ekosistem, strategi pertumbuhan, dan peluang kolaborasi Huniaja melalui
                  investor presentation resmi.
                </p>
                <a href={PDF_URL} download="Huniaja-Investor-Presentation.pdf" className={`${btnPrimary} mt-8`}>
                  <Download className="w-4 h-4" aria-hidden="true" /> Download Investor Presentation (PDF)
                </a>
                <p className="mt-4 text-[12.5px] text-slate-500">Dokumen untuk diskusi. Bukan penawaran efek dan tidak menjanjikan keuntungan.</p>
              </div>
              <div className="hidden lg:flex justify-center" aria-hidden="true">
                <div className="relative w-[200px] h-[264px]">
                  <div className="absolute inset-0 translate-x-5 translate-y-5 rounded-[18px] bg-[#E8ECFF]" />
                  <div className="absolute inset-0 rounded-[18px] bg-[#101828] p-5 flex flex-col justify-between shadow-[0_30px_60px_-30px_rgba(16,24,40,.7)]">
                    <img src={LOGO_WHITE} width={LOGO_WHITE_W} height={LOGO_WHITE_H} alt="" className="w-[96px] h-auto" />
                    <div>
                      <p className="text-[18px] font-semibold leading-tight text-white">One Ecosystem. Every Property Journey.</p>
                      <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.1em] uppercase text-[#8FA2FF]">
                        <FileText className="w-3.5 h-3.5" /> Investor Presentation · PDF
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Container>
        </section>

        {/* 12. Investor Inquiry Form */}
        <section id="inquiry" className="bg-white py-20 md:py-32 scroll-mt-20">
          <Container className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5 ip-rv">
              <Kicker>Investor Inquiry</Kicker>
              <Title>Let&apos;s Explore the Opportunity Together.</Title>
              <p className="mt-6 text-[16.5px] leading-relaxed text-slate-600">
                {inquiry
                  ? "Ceritakan siapa Anda dan kolaborasi yang ingin dibicarakan. Tim Huniaja meninjau setiap inquiry dan menghubungi Anda melalui kontak yang Anda cantumkan."
                  : "Ceritakan siapa Anda dan kolaborasi yang ingin dibicarakan melalui email. Tim Huniaja meninjau setiap email dan menghubungi Anda melalui kontak yang Anda cantumkan."}
              </p>
              <ul className="mt-8 space-y-3">
                {(inquiry
                  ? ["Inquiry Anda ditinjau langsung oleh tim Huniaja.", "Mengirim inquiry tidak menimbulkan kewajiban apa pun."]
                  : ["Email Anda ditinjau langsung oleh tim Huniaja.", "Mengirim email tidak menimbulkan kewajiban apa pun."]
                ).map((t) => (
                  <li key={t} className="flex items-start gap-3 text-[15px] text-[#101828]">
                    <span className="w-6 h-6 rounded-full bg-[#E3F8E6] text-[#00A010] inline-flex items-center justify-center shrink-0" aria-hidden="true">
                      <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                    </span>
                    <span className="pt-0.5">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:col-span-7 ip-rv">
              {inquiry ? <InquiryForm opts={inquiry} /> : <InquiryEmailCard />}
            </div>
          </Container>
        </section>

        {/* 13. FAQ */}
        <section className="bg-[#F2F4F7] py-20 md:py-28">
          <Container className="grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-10 lg:gap-16 items-start">
            <div className="ip-rv">
              <Kicker>FAQ Investor</Kicker>
              <Title>Pertanyaan yang Sering Diajukan.</Title>
            </div>
            <div className="ip-rv">
              <FaqList items={FAQ} />
            </div>
          </Container>
        </section>

        {/* 14. Closing */}
        <section className="relative overflow-hidden bg-[#0A1033] text-white">
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            <div className="absolute -top-1/3 left-[10%] w-[70%] h-[120%] rounded-full" style={{ background: "radial-gradient(closest-side, rgba(0,29,243,.45), rgba(0,29,243,0))" }} />
            <div className="absolute -bottom-1/3 right-0 w-[50%] h-[90%] rounded-full" style={{ background: "radial-gradient(closest-side, rgba(0,181,18,.18), rgba(0,181,18,0))" }} />
          </div>
          <Container className="relative py-20 md:py-32">
            <div className="ip-rv max-w-4xl">
              <h2 className="text-[34px] sm:text-[46px] lg:text-[56px] font-semibold leading-[1.05] tracking-[-0.035em]">
                The Future of Property <span className="text-[#8FA2FF]">Is Connected.</span>
              </h2>
              <div className="mt-8 max-w-2xl space-y-4 text-[17px] md:text-[18px] leading-relaxed text-white/75">
                <p>
                  Kami percaya masa depan industri properti tidak hanya ditentukan oleh bangunan yang dibangun, tetapi juga oleh bagaimana orang,
                  peluang, informasi, dan transaksi saling terhubung.
                </p>
                <p>Huniaja ingin menjadi bagian dari perjalanan tersebut.</p>
                <p className="text-white font-semibold">Mari membangun ekosistem properti yang lebih terintegrasi bersama.</p>
              </div>
              <div className="mt-10 flex flex-col sm:flex-row sm:flex-wrap gap-3">
                <JumpLink to="peluang" className={btnPrimary}>
                  Explore Investment Opportunity <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </JumpLink>
                <JumpLink to="inquiry" className={btnGhostDark}>
                  <Mail className="w-4 h-4" aria-hidden="true" /> Contact Investor Relations
                </JumpLink>
              </div>
              <p className="mt-12 text-[14px] font-semibold tracking-[0.02em] text-white/50 inline-flex items-center gap-2">
                <Globe className="w-4 h-4" aria-hidden="true" /> Huniaja. One Ecosystem. Every Property Journey.
              </p>
            </div>
          </Container>
        </section>
      </div>
    </PageShell>
  );
}

function VisionCard({ label, id, Icon, tone, text, delay }) {
  return (
    <article className="ip-rv h-full rounded-[26px] bg-white text-[#101828] p-6 md:p-7 flex gap-5" style={d(delay)}>
      <IconTile Icon={Icon} tone={tone} size="lg" />
      <div>
        <p className="text-[13px] font-semibold tracking-[0.12em] uppercase text-[#001DF3]">
          {label} <span className="text-slate-400 normal-case tracking-normal font-medium">· {id}</span>
        </p>
        <p className="mt-2 text-[17px] leading-relaxed text-slate-700">{text}</p>
      </div>
    </article>
  );
}
