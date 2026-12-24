import React, { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  Check,
  EyeOff,
  FileWarning,
  HeartHandshake,
  Home,
  Inbox,
  KeyRound,
  Landmark,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { PageShell, Container, WaButton } from "../components/site/ui";
import { useSeo } from "../lib/seo";

/* Halaman Tentang Kami, dibuat sebagai cerita bergulir: misi -> masalah -> titik balik -> solusi -> cara kerja -> pendiri -> ajakan.
   Hanya berisi fakta yang benar-benar ada di platform dan di halaman Huniaja lain (developer, Mitra, FAQ); tanpa angka karangan.
   Sesuai arahan Permendag 33/2025: Huniaja tidak disebut agen/perantara berizin; pemasar disebut Mitra.
   Motion: teks pembuka naik halus, kartu muncul berurutan saat digulir (IntersectionObserver), parallax ringan di pembuka,
   garis "masalah -> solusi" dan garis progres cara kerja terisi mengikuti guliran. Hanya transform/opacity/stroke-dashoffset.
   prefers-reduced-motion: semua langsung tampil statis. */

const STYLE = `
.tk-js .tk-rv{opacity:0;transform:translate3d(0,26px,0);transition:opacity .8s cubic-bezier(.22,1,.36,1) var(--d,0s),transform .9s cubic-bezier(.22,1,.36,1) var(--d,0s)}
.tk-js .tk-rv.tk-in{opacity:1;transform:none}
.tk-mask{display:block;overflow:hidden;padding-bottom:.08em}
.tk-line{display:block;opacity:0;transform:translate3d(0,100%,0);animation:tkRise 1s cubic-bezier(.22,1,.36,1) forwards;animation-delay:var(--d,0s)}
.tk-pop{opacity:0;animation:tkPop .8s cubic-bezier(.22,1,.36,1) forwards;animation-delay:var(--d,0s)}
.tk-par{transform:translate3d(0,calc(var(--tk-y,0px) * var(--k,0)),0)}
.tk-turn{--tp:1}
.tk-mess{opacity:calc(1 - var(--tp))}
.tk-clean{stroke-dasharray:1;stroke-dashoffset:calc(1 - var(--tp))}
.tk-cp{opacity:clamp(0,calc((var(--tp) - var(--at)) * 6),1)}
.tk-steps{--prog:1}
.tk-fill-x{transform:scaleX(var(--prog));transform-origin:0 50%}
.tk-fill-y{transform:scaleY(var(--prog));transform-origin:50% 0}
.tk-on{opacity:clamp(0,calc((var(--prog) - var(--at)) * 8),1)}
@keyframes tkRise{to{opacity:1;transform:none}}
@keyframes tkPop{from{opacity:0;transform:translate3d(0,14px,0) scale(.98)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.tk-line,.tk-pop{animation:none;opacity:1;transform:none}.tk-par{transform:none}}
`;

const STEPS = [
  { Icon: Search, title: "Cari", desc: "Bandingkan rumah berdasarkan lokasi, harga, luas, dan jumlah kamar." },
  { Icon: Home, title: "Survey gratis", desc: "Jadwalkan kunjungan ke lokasi sebelum memutuskan." },
  { Icon: CalendarCheck, title: "Booking online", desc: "Unit yang Anda booking langsung dikunci agar tidak dipesan orang lain." },
  { Icon: Landmark, title: "Dibantu urus KPR", desc: "Simulasikan cicilan, siapkan dokumen, dan ajukan KPR dengan pendampingan." },
  { Icon: KeyRound, title: "Pantau sampai serah terima", desc: "Ikuti pembayaran, dokumen, akad, sampai kunci diserahkan, langsung dari HP." },
];

const PROBLEM_GROUPS = [
  {
    who: "Pembeli rumah",
    Icon: Users,
    items: [
      { Icon: FileWarning, title: "Legalitas yang belum jelas", desc: "Banyak pembeli baru tahu ada masalah dokumen setelah uang muka dibayar." },
      { Icon: EyeOff, title: "Proses yang tidak terlihat", desc: "Setelah booking, pembeli sering hanya bisa menunggu kabar tanpa tahu sudah sampai tahap mana." },
      {
        Icon: Wallet,
        title: "KPR, dokumen, dan uang yang membuat cemas",
        desc: "Booking fee, uang muka, dan KPR melibatkan uang besar dan banyak dokumen, sementara kepastiannya baru datang di akhir.",
      },
    ],
  },
  {
    who: "Developer",
    Icon: Building2,
    items: [
      { Icon: MapPin, title: "Menjangkau pembeli yang tepat", desc: "Proyek perlu tampil di depan calon pembeli yang memang sedang mencari rumah." },
      { Icon: Inbox, title: "Prospek yang tidak tercatat", desc: "Setiap prospek perlu tercatat dan ditindaklanjuti, bukan hilang di percakapan." },
      { Icon: Building2, title: "Data unit dan penjualan tercecer", desc: "Informasi unit, harga, ketersediaan, dan perkembangan penjualan sulit dijaga tetap teratur." },
    ],
  },
  {
    who: "Calon Mitra",
    Icon: HeartHandshake,
    items: [
      { Icon: Search, title: "Ingin mulai, tetapi bingung dari mana", desc: "Banyak orang ingin berkembang di properti, tetapi belum punya pengalaman." },
      { Icon: ShieldCheck, title: "Butuh produk yang jelas", desc: "Pemasar perlu proyek resmi dengan harga dan ketersediaan unit yang benar." },
      { Icon: Check, title: "Hasil kerja yang tercatat", desc: "Rekomendasi kepada calon pembeli perlu tercatat agar komisi mengikuti ketentuan yang jelas." },
    ],
  },
];

const AUDIENCES = [
  {
    Icon: Users,
    who: "Untuk pembeli",
    title: "Membeli rumah dengan tenang",
    desc: "Cari, survey, booking, dan pantau setiap tahap pembelian di satu akun.",
    cta: { to: "/cari-properti", label: "Cari properti" },
  },
  {
    Icon: Building2,
    who: "Untuk developer",
    title: "Proyek tampil di depan pembeli",
    desc: "Tampilkan proyek dan unit yang tersedia, terima prospek, dan kelola booking secara rapi.",
    cta: { to: "/untuk-developer", label: "Pelajari untuk developer" },
  },
  {
    Icon: HeartHandshake,
    who: "Untuk Mitra",
    title: "Rekomendasikan, komisi tercatat",
    desc: "Bagikan link proyek kepada calon pembeli. Komisi referral mengikuti ketentuan program Mitra Huniaja.",
    cta: { to: "/untuk-agen", label: "Jadi Mitra" },
  },
];

const FEATURES = [
  { Icon: ShieldCheck, label: "Developer diperiksa sebelum proyek tampil" },
  { Icon: Home, label: "Survey lokasi gratis" },
  { Icon: CalendarCheck, label: "Booking online, unit langsung dikunci" },
  { Icon: Landmark, label: "Bantuan simulasi dan pengajuan KPR" },
  { Icon: KeyRound, label: "Pantau transaksi sampai serah terima" },
];

const COMMITMENTS = [
  { Icon: ShieldCheck, title: "Developer kami periksa", desc: "Developer kami periksa sebelum proyeknya tampil di Huniaja." },
  { Icon: Check, title: "Terbuka di setiap tahap", desc: "Status transaksi bisa Anda lihat sendiri, bukan hanya diceritakan." },
  { Icon: Lock, title: "Data pribadi dijaga", desc: "Data pribadi Anda kami kelola sesuai Kebijakan Privasi Huniaja." },
  { Icon: HeartHandshake, title: "Didampingi sampai selesai", desc: "Kami menemani dari pencarian pertama sampai kunci ada di tangan Anda." },
];

const FOUNDER = {
  name: "Harry Harth",
  role: "Founder",
  photo: "/tentang/harry-harth-96.webp",
  photo2x: "/tentang/harry-harth-192.webp",
};

function Kicker({ children, light = false }) {
  return (
    <p className={`text-[13px] font-semibold tracking-[0.08em] uppercase ${light ? "text-white/70" : "text-[#001DF3]"}`}>
      {children}
    </p>
  );
}

function H2({ children, light = false, className = "" }) {
  return (
    <h2
      className={`mt-3 text-[28px] md:text-[40px] font-semibold leading-[1.12] tracking-[-0.025em] ${
        light ? "text-white" : "text-[#101828]"
      } ${className}`}
    >
      {children}
    </h2>
  );
}

const d = (s) => ({ "--d": `${s}s` });

export default function TentangKamiPage() {
  useSeo({
    title: "Tentang Huniaja | One Ecosystem. Every Property Journey.",
    description:
      "Huniaja menyatukan pencarian rumah, survey gratis, booking online, bantuan KPR, dan pemantauan transaksi sampai serah terima kunci dalam satu ekosistem.",
    path: "/tentang-kami",
  });

  const rootRef = useRef(null);
  const turnRef = useRef(null);
  const stepsRef = useRef(null);

  // useLayoutEffect: kelas tk-js dipasang sebelum layar dilukis, jadi kartu tidak berkedip tampil lalu hilang.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!root || reduce || !("IntersectionObserver" in window)) return undefined;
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

    const clamp01 = (v) => Math.min(1, Math.max(0, v));
    // Elemen garis yang sedang tampil (versi desktop atau HP).
    const shown = (sel) => [...root.querySelectorAll(sel)].find((el) => el.offsetParent !== null);
    let raf = 0;
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      root.style.setProperty("--tk-y", `${Math.min(window.scrollY, 900)}px`);
      // Titik balik: garis berubah dari kusut ke lurus saat garisnya bergerak dari 90% ke 45% tinggi layar.
      const line = shown(".tk-turn-line");
      if (turnRef.current && line) {
        const r = line.getBoundingClientRect();
        turnRef.current.style.setProperty("--tp", clamp01((vh * 0.9 - r.top) / (vh * 0.45)).toFixed(3));
      }
      // Cara kerja: garis horizontal terisi saat barisnya bergerak dari 85% ke 40% layar;
      // garis vertikal (HP) terisi mengikuti batas 60% tinggi layar.
      const track = shown(".tk-track");
      if (stepsRef.current && track) {
        const r = track.getBoundingClientRect();
        const p = r.height > r.width ? (vh * 0.6 - r.top) / r.height : (vh * 0.85 - r.top) / (vh * 0.45);
        stepsRef.current.style.setProperty("--prog", clamp01(p).toFixed(3));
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
      <div ref={rootRef} className="overflow-x-clip">
        {/* 1. Pembuka: misi */}
        <section className="relative overflow-hidden bg-[#0A1033] text-white">
          <div
            className="tk-par absolute -top-48 -right-40 w-[620px] h-[620px] rounded-full pointer-events-none"
            style={{ "--k": 0.22, background: "radial-gradient(circle, rgba(0,29,243,0.55), rgba(0,29,243,0) 68%)" }}
            aria-hidden="true"
          />
          <div
            className="tk-par absolute -bottom-56 -left-40 w-[520px] h-[520px] rounded-full pointer-events-none"
            style={{ "--k": -0.12, background: "radial-gradient(circle, rgba(0,181,18,0.22), rgba(0,181,18,0) 68%)" }}
            aria-hidden="true"
          />
          <div
            className="tk-par absolute right-[8%] top-16 w-32 h-24 opacity-40 pointer-events-none"
            style={{ "--k": 0.35, backgroundImage: "radial-gradient(rgba(255,255,255,.5) 2px, transparent 2.4px)", backgroundSize: "14px 14px" }}
            aria-hidden="true"
          />
          <Container className="relative py-16 md:py-28 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-12 lg:gap-16 items-center">
            <div>
              <span className="tk-pop inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-[13px] font-medium" style={d(0)}>
                <span className="w-1.5 h-1.5 rounded-full bg-[#00B512]" aria-hidden="true" />
                Tentang Huniaja
              </span>
              <h1 className="mt-6 text-[34px] sm:text-[48px] lg:text-[58px] font-semibold leading-[1.06] tracking-[-0.035em]">
                <span className="tk-mask">
                  <span className="tk-line" style={d(0.1)}>Membuat setiap langkah</span>
                </span>
                <span className="tk-mask">
                  <span className="tk-line" style={d(0.22)}>membeli rumah</span>
                </span>
                <span className="tk-mask">
                  <span className="tk-line text-[#7C93FF]" style={d(0.34)}>terlihat jelas.</span>
                </span>
              </h1>
              <p className="tk-pop mt-6 text-[17px] md:text-[18px] leading-relaxed text-white/75 max-w-xl" style={d(0.5)}>
                Huniaja menyatukan seluruh perjalanan membeli rumah dalam satu tempat: dari mencari, survey, booking, KPR,
                sampai kunci diserahkan. Semua langkahnya bisa Anda lihat sendiri.
              </p>
              <p className="tk-pop mt-4 text-[14px] font-medium text-white/55" style={d(0.6)}>
                One Ecosystem. Every Property Journey.
              </p>
              <div className="tk-pop mt-8 flex flex-col sm:flex-row gap-3" style={d(0.7)}>
                <Link
                  to="/cari-properti"
                  className="h-12 px-6 rounded-full bg-[#001DF3] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0017C4] transition"
                >
                  Cari properti <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/konsultasi"
                  className="h-12 px-6 rounded-full bg-white/10 border border-white/25 text-white text-[15px] font-semibold inline-flex items-center justify-center hover:bg-white/15 transition"
                >
                  Konsultasi gratis
                </Link>
              </div>
            </div>

            {/* Panel perjalanan dalam satu layar */}
            <div className="relative rounded-[28px] bg-white/[0.06] border border-white/10 p-5 sm:p-7 backdrop-blur-sm">
              <p className="text-[13px] font-medium text-white/70">Perjalanan Anda di Huniaja</p>
              <ol className="mt-5 space-y-3">
                {STEPS.map(({ Icon, title }, i) => (
                  <li
                    key={title}
                    className="tk-pop flex items-center gap-3 rounded-2xl bg-white text-[#101828] px-4 py-3 shadow-[0_10px_24px_-14px_rgba(0,0,0,.6)]"
                    style={d(0.45 + i * 0.1)}
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#001DF3]/10 text-[#001DF3] inline-flex items-center justify-center shrink-0">
                      <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                    </span>
                    <span className="text-[15px] font-medium">{title}</span>
                    <span
                      className={`ml-auto w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 ${
                        i === STEPS.length - 1 ? "bg-[#00B512] text-white" : "bg-slate-100 text-slate-500"
                      }`}
                      aria-hidden="true"
                    >
                      {i === STEPS.length - 1 ? <Check className="w-3.5 h-3.5" /> : <span className="text-[11px] font-semibold">{i + 1}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </Container>
        </section>

        {/* 2. Masalah */}
        <section className="py-16 md:py-24 bg-white">
          <Container>
            <div className="max-w-2xl tk-rv">
              <Kicker>Masalahnya</Kicker>
              <H2>Membeli, memasarkan, dan merekomendasikan rumah masih terasa berat.</H2>
              <p className="mt-4 text-[16px] leading-relaxed text-slate-600">
                Rumah adalah pembelian terbesar bagi banyak keluarga. Di sekitarnya ada developer yang ingin proyeknya ditemukan,
                dan orang-orang yang ingin membantu sebagai Mitra. Masing-masing punya kesulitannya sendiri.
              </p>
            </div>
            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-6">
              {PROBLEM_GROUPS.map(({ who, Icon: GroupIcon, items }, g) => (
                <div key={who}>
                  <div className="tk-rv flex items-center gap-2.5" style={d(g * 0.08)}>
                    <span className="w-9 h-9 rounded-xl bg-[#101828] text-white inline-flex items-center justify-center">
                      <GroupIcon className="w-[18px] h-[18px]" aria-hidden="true" />
                    </span>
                    <h3 className="text-[16px] font-semibold text-[#101828]">{who}</h3>
                  </div>
                  <ul className="mt-4 space-y-3">
                    {items.map(({ Icon, title, desc }, i) => (
                      <li key={title} className="tk-rv rounded-2xl border border-slate-200 bg-white p-5" style={d(g * 0.08 + (i + 1) * 0.12)}>
                        <div className="flex items-start gap-3">
                          <span className="w-9 h-9 rounded-xl bg-[#F2F4F7] text-[#101828] inline-flex items-center justify-center shrink-0">
                            <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-[15.5px] font-semibold text-[#101828]">{title}</p>
                            <p className="mt-1 text-[14.5px] leading-relaxed text-slate-600">{desc}</p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Container>
        </section>

        {/* 3. Titik balik: dari masalah ke solusi */}
        <section ref={turnRef} className="tk-turn relative overflow-hidden bg-[#0A1033] text-white py-16 md:py-28">
          <Container className="relative max-w-4xl text-center">
            <div className="tk-rv">
              <Kicker light>Titik balik</Kicker>
              <H2 light>Kenapa Huniaja lahir</H2>
              <p className="mt-6 text-[19px] md:text-[24px] leading-snug font-medium text-white/90 max-w-3xl mx-auto">
                Masalah terbesar dalam membeli rumah bukan kurangnya pilihan, tetapi kurangnya kejelasan.
              </p>
            </div>
            <div className="tk-turn-line mt-10 md:mt-14" aria-hidden="true">
              <svg viewBox="0 0 800 120" className="w-full h-auto overflow-visible">
                <path
                  className="tk-mess"
                  d="M80 60C120 10 150 110 200 60S280 0 320 70S390 120 430 50S520 10 560 80S640 110 680 40S710 60 720 60"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.35"
                  strokeWidth="2.5"
                  strokeDasharray="6 8"
                  strokeLinecap="round"
                />
                <path className="tk-clean" pathLength="1" d="M80 60H720" fill="none" stroke="#00B512" strokeWidth="4" strokeLinecap="round" />
                {/* titik tepat di tengah tiap kolom label (10%, 30%, 50%, 70%, 90%) */}
                {[80, 240, 400, 560, 720].map((x, i) => (
                  <g key={x} className="tk-cp" style={{ "--at": 0.08 + i * 0.2 }}>
                    <circle cx={x} cy="60" r="13" fill="#0A1033" stroke="#00B512" strokeWidth="3" />
                    <circle cx={x} cy="60" r="5" fill={i === 4 ? "#00B512" : "#FFFFFF"} />
                  </g>
                ))}
              </svg>
              <ol className="mt-3 grid grid-cols-5 text-[11px] sm:text-[13px] text-white/70">
                {STEPS.map(({ title }, i) => (
                  <li key={title} className="tk-cp px-0.5" style={{ "--at": 0.08 + i * 0.2 }}>
                    {title}
                  </li>
                ))}
              </ol>
            </div>
            <p className="tk-rv mt-10 text-[16px] md:text-[17px] leading-relaxed text-white/70 max-w-2xl mx-auto">
              Karena itu Huniaja dibuat sebagai satu ekosistem: pembeli, developer, dan Mitra bekerja di sistem yang sama,
              dengan status transaksi yang tercatat dan bisa dipantau, sampai serah terima kunci.
            </p>
          </Container>
        </section>

        {/* 4. Solusi: tiga peran dalam satu platform */}
        <section className="py-16 md:py-24 bg-[#F5F7FC]">
          <Container>
            <div className="max-w-2xl tk-rv">
              <Kicker>Solusinya</Kicker>
              <H2>Satu platform untuk pembeli, developer, dan Mitra.</H2>
            </div>
            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
              {AUDIENCES.map(({ Icon, who, title, desc, cta }, i) => (
                <div key={who} className="tk-rv flex flex-col rounded-3xl bg-white border border-slate-200 p-6 md:p-7" style={d(i * 0.12)}>
                  <div className="flex items-center gap-3">
                    <span className="w-11 h-11 rounded-2xl bg-[#001DF3] text-white inline-flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="text-[14px] font-medium text-[#001DF3]">{who}</span>
                  </div>
                  <h3 className="mt-5 text-[19px] font-semibold text-[#101828]">{title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-slate-600 flex-1">{desc}</p>
                  <Link
                    to={cta.to}
                    className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#001DF3] hover:underline underline-offset-4"
                  >
                    {cta.label} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
            <ul className="mt-8 flex flex-wrap gap-2.5">
              {FEATURES.map(({ Icon, label }, i) => (
                <li
                  key={label}
                  className="tk-rv inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 pl-2 pr-4 py-2 text-[14px] font-medium text-[#101828]"
                  style={d(0.1 + i * 0.08)}
                >
                  <span className="w-7 h-7 rounded-full bg-[#00B512]/10 text-[#00B512] inline-flex items-center justify-center">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </Container>
        </section>

        {/* 5. Cara kerja: garis progres terisi saat digulir */}
        <section ref={stepsRef} className="tk-steps py-16 md:py-24 bg-white">
          <Container>
            <div className="max-w-2xl tk-rv">
              <Kicker>Cara kerjanya</Kicker>
              <H2>Lima langkah, satu akun.</H2>
            </div>
            <div className="relative mt-10">
              <div className="tk-track hidden lg:block absolute left-[10%] right-[10%] top-[22px] h-[3px] rounded-full bg-slate-200" aria-hidden="true">
                <div className="tk-fill-x absolute inset-0 rounded-full bg-[#001DF3]" />
              </div>
              <div className="tk-track lg:hidden absolute left-[21px] top-2 bottom-2 w-[3px] rounded-full bg-slate-200" aria-hidden="true">
                <div className="tk-fill-y absolute inset-0 rounded-full bg-[#001DF3]" />
              </div>
              <ol className="relative grid grid-cols-1 lg:grid-cols-5 gap-6 lg:gap-4">
                {STEPS.map(({ Icon, title, desc }, i) => (
                  <li key={title} className="tk-rv flex lg:flex-col items-start lg:items-center gap-4 lg:text-center" style={d(i * 0.1)}>
                    <span className="relative w-11 h-11 shrink-0 rounded-full bg-white border-2 border-slate-200 text-slate-500 inline-flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                      <span
                        className="tk-on absolute -inset-[2px] rounded-full bg-[#001DF3] text-white inline-flex items-center justify-center"
                        style={{ "--at": i * 0.2 }}
                        aria-hidden="true"
                      >
                        <Icon className="w-5 h-5" />
                      </span>
                    </span>
                    <div>
                      <p className="text-[13px] font-medium text-slate-400">{String(i + 1).padStart(2, "0")}</p>
                      <h3 className="mt-0.5 text-[17px] font-semibold text-[#101828]">{title}</h3>
                      <p className="mt-1.5 text-[14.5px] leading-relaxed text-slate-600 lg:max-w-[220px] lg:mx-auto">{desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </Container>
        </section>

        {/* 6. Komitmen */}
        <section className="py-16 md:py-24 bg-[#101828]">
          <Container>
            <div className="max-w-2xl tk-rv">
              <Kicker light>Komitmen kami</Kicker>
              <H2 light>Yang kami jaga di setiap transaksi.</H2>
            </div>
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {COMMITMENTS.map(({ Icon, title, desc }, i) => (
                <div key={title} className="tk-rv rounded-3xl bg-white/[0.04] border border-white/10 p-6" style={d(i * 0.1)}>
                  <span className="w-11 h-11 rounded-2xl bg-[#00B512] text-white inline-flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 text-[17px] font-semibold text-white">{title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-white/70">{desc}</p>
                </div>
              ))}
            </div>
          </Container>
        </section>

        {/* 7. Pendiri */}
        <section className="py-16 md:py-24 bg-white">
          <Container className="max-w-3xl">
            <div className="tk-rv text-center">
              <Kicker>Di balik Huniaja</Kicker>
            </div>
            <div className="tk-rv mt-6 mx-auto max-w-xl flex flex-col sm:flex-row items-center sm:items-center gap-5 rounded-[28px] border border-slate-200 bg-[#F5F7FC] p-6 md:p-8 text-center sm:text-left" style={d(0.1)}>
              <img
                src={FOUNDER.photo}
                srcSet={`${FOUNDER.photo} 1x, ${FOUNDER.photo2x} 2x`}
                width="88"
                height="88"
                loading="lazy"
                decoding="async"
                alt="Harry Harth, Founder Huniaja"
                className="w-[88px] h-[88px] rounded-full object-cover ring-4 ring-white shadow-[0_12px_30px_-12px_rgba(10,18,64,.45)] shrink-0"
              />
              <div>
                <p className="text-[20px] font-semibold text-[#101828]">
                  {FOUNDER.name} <span className="font-normal text-slate-500">— {FOUNDER.role}</span>
                </p>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-600">Huniaja.com dikelola oleh PT Woodoo Kreatif Digital.</p>
              </div>
            </div>
          </Container>
        </section>

        {/* 8. Ajakan */}
        <section className="bg-white pb-16 md:pb-20">
          <Container>
            <div className="tk-rv relative overflow-hidden rounded-[28px] md:rounded-[36px] bg-gradient-to-br from-[#0A3BFF] via-[#001DF3] to-[#0016C4] px-6 py-12 md:px-14 md:py-16">
              <div
                className="absolute right-8 bottom-6 w-36 h-24 opacity-40"
                style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.5) 2px, transparent 2.4px)", backgroundSize: "14px 14px" }}
                aria-hidden="true"
              />
              <div className="relative max-w-2xl">
                <h2 className="text-[26px] md:text-[36px] font-semibold leading-[1.12] tracking-[-0.025em] text-white">
                  Mulai perjalanan Anda bersama Huniaja.
                </h2>
                <p className="mt-3 text-[16px] text-white/80">
                  Cari rumah, jadi Mitra, atau tayangkan proyek Anda. Konsultasi gratis tanpa komitmen.
                </p>
              </div>
              <div className="relative mt-8 flex flex-col sm:flex-row flex-wrap gap-3">
                <Link
                  to="/cari-properti"
                  className="h-12 px-6 rounded-full bg-white text-[#001DF3] text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-white/90 transition"
                >
                  Cari properti <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/untuk-agen"
                  className="h-12 px-6 rounded-full bg-white/10 border border-white/30 text-white text-[15px] font-semibold inline-flex items-center justify-center hover:bg-white/15 transition"
                >
                  Jadi Mitra
                </Link>
                <Link
                  to="/untuk-developer"
                  className="h-12 px-6 rounded-full bg-white/10 border border-white/30 text-white text-[15px] font-semibold inline-flex items-center justify-center hover:bg-white/15 transition"
                >
                  Untuk developer
                </Link>
                <WaButton message="Halo Huniaja, saya ingin berkenalan dan konsultasi properti." />
              </div>
            </div>
          </Container>
        </section>
      </div>
    </PageShell>
  );
}
