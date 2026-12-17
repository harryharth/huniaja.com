import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, MessageCircle, Search, ChevronDown, User } from "lucide-react";
import Footer from "./Footer";
import ListingCard from "./ListingCard";
import { newListings, LOGO_BLUE } from "../mock";
import { useAuth } from "../context/AuthContext";
import { fetchProperties } from "../lib/publicApi";
import { WA_URL } from "./ChatWidget";
import { formatRupiah, monthlyInstallment, priceValueOf } from "../lib/format";
import { useContent } from "../content/SiteContent";
import LangSwitcher from "./LangSwitcher";

const Container = ({ className = "", children }) => (
  <div className={`max-w-7xl mx-auto px-4 md:px-6 ${className}`}>{children}</div>
);

const SectionTitle = ({ eyebrow, title, desc, align = "left" }) => (
  <div className={align === "center" ? "text-center max-w-2xl mx-auto" : "max-w-2xl"}>
    {eyebrow && (
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#1C3AC6]">{eyebrow}</p>
    )}
    <h2 className="mt-2 text-[26px] md:text-[38px] font-extrabold text-[#0D1650] leading-[1.1] tracking-[-0.03em]">
      {title}
    </h2>
    {desc && <p className="mt-3 text-slate-600 leading-relaxed">{desc}</p>}
  </div>
);

/* ------------------------- HEADER BIRU + BANNER BESAR ------------------------- */
const TOP_LINKS = [
  { to: "/cari-properti", label: "Beli Properti" },
  { to: "/titip-jual", label: "Titip Jual" },
  { to: "/kpr", label: "Simulasi KPR" },
  { to: "/berita", label: "Panduan" },
  { to: "/tentang-kami", label: "Tentang Kami" },
  { to: "/kontak", label: "Kontak" },
];

// Slide banner diatur dari dashboard (Banner beranda); bawaannya ada di content/defaults.js
function HeroBanner({ items }) {
  const home = useContent("home");
  const track = useRef(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const slides = (home.slides || [])
    .map((p, n) => ({ ...p, id: p.property_id, key: `${p.property_id}-${n}`, item: items.find((i) => i.id === p.property_id) }))
    .filter((p) => p.item && p.title);

  const goTo = (i) => {
    const el = track.current;
    if (!el || !el.children[i]) return;
    el.scrollTo({ left: el.children[i].offsetLeft - el.offsetLeft, behavior: "smooth" });
  };
  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    setActive(Math.min(slides.length - 1, Math.round(el.scrollLeft / el.clientWidth)));
  };

  // Geser otomatis tiap 6 detik (berhenti saat disentuh/hover, dan bila pengguna memilih kurangi animasi)
  useEffect(() => {
    if (paused || slides.length < 2) return undefined;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const t = setInterval(() => goTo((active + 1) % slides.length), 6000);
    return () => clearInterval(t);
  }, [active, paused, slides.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!slides.length) return null;
  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onTouchStart={() => setPaused(true)}>
      <div
        ref={track}
        onScroll={onScroll}
        className="flex overflow-x-auto snap-x snap-mandatory rounded-[24px] md:rounded-[36px] shadow-[0_30px_60px_-30px_rgba(13,22,80,0.55)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map(({ key, id, title, sub, image, item }) => (
          <Link
            key={key}
            to={`/properti/${id}`}
            className="snap-start shrink-0 w-full relative h-[190px] sm:h-[260px] md:h-[340px] overflow-hidden rounded-[24px] md:rounded-[36px] bg-[#0F1F7A] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-[-6px] focus-visible:outline-white"
          >
            <img src={image || item.image} alt="" className="absolute inset-0 w-full h-full object-cover" />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(90deg, rgba(10,16,51,0.94) 0%, rgba(13,22,80,0.8) 42%, rgba(28,58,198,0.2) 75%, rgba(28,58,198,0) 100%)",
              }}
            />
            <div className="relative h-full flex flex-col justify-center px-6 sm:px-10 md:px-20 max-w-[72%] md:max-w-[58%]">
              <p className="text-white text-[20px] sm:text-[30px] md:text-[46px] font-extrabold leading-[1.08] tracking-[-0.03em]">
                {title}
              </p>
              <p className="mt-2 md:mt-3 text-white/85 text-[13px] sm:text-base md:text-lg">{sub}</p>
              <span className="mt-4 md:mt-6">
                <span className="inline-flex items-center h-9 md:h-12 px-4 md:px-6 rounded-full bg-[#00B512] text-white text-[13px] md:text-[15px] font-bold">
                  {home.slide_button}
                </span>
              </span>
            </div>
          </Link>
        ))}
      </div>
      <div className="mt-4 flex justify-center gap-1.5">
        {slides.map((s, i) => (
          <button
            key={s.key}
            onClick={() => goTo(i)}
            aria-label={`Promo ${i + 1}`}
            aria-current={i === active}
            className={`h-2 rounded-full transition-all ${i === active ? "w-6 bg-[#1C3AC6]" : "w-2 bg-[#0D1650]/20 hover:bg-[#0D1650]/40"}`}
          />
        ))}
      </div>
    </div>
  );
}

function HomeHeader({ items }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [mode, setMode] = useState("beli");
  const [query, setQuery] = useState("");

  const submit = (e) => {
    e.preventDefault();
    if (mode === "jual") return navigate("/titip-jual");
    const q = query.trim();
    navigate(q ? `/cari-properti?q=${encodeURIComponent(q)}` : "/cari-properti");
  };

  const home = useContent("home");
  const points = home.hero_points || [];

  return (
    <header className="hj-dots pb-10 md:pb-14">
      {/* Bar menu: logo kiri, menu tengah, tombol kanan */}
      <div className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200/70">
        <Container className="h-16 md:h-[72px] flex items-center gap-3 md:gap-6">
          <Link to="/" aria-label="Huniaja - Beranda" className="shrink-0">
            <img src={LOGO_BLUE} alt="Huniaja" className="h-8 md:h-9 w-auto" />
          </Link>

          <nav aria-label="Menu utama" className="hidden lg:block mx-auto">
            <ul className="flex items-center gap-1">
              {TOP_LINKS.map((l) => (
                <li key={l.to}>
                  <Link
                    to={l.to}
                    className="h-9 px-3.5 rounded-full inline-flex items-center text-[14px] font-semibold text-slate-700 hover:text-[#0D1650] hover:bg-slate-100 transition"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ml-auto lg:ml-0 flex items-center gap-2">
            <LangSwitcher />
            <Link
              to={user ? "/akun" : "/login"}
              className="hidden md:inline-flex h-10 px-4 rounded-full border border-slate-300 bg-white text-[#0D1650] text-sm font-bold items-center gap-1.5 hover:border-[#1C3AC6] hover:text-[#1C3AC6] transition"
            >
              <User className="w-4 h-4" />
              {user ? "Akun Saya" : "Masuk"}
            </Link>
            <Link
              to={user ? "/akun" : "/login"}
              aria-label="Akun"
              className="md:hidden w-10 h-10 rounded-full border border-slate-300 bg-white text-[#0D1650] flex items-center justify-center"
            >
              <User className="w-5 h-5" />
            </Link>
            <Link
              to="/titip-jual"
              className="hidden md:inline-flex h-10 px-5 rounded-full bg-[#0D1650] text-white text-sm font-bold items-center hover:bg-[#1C3AC6] transition"
            >
              Titip Jual Rumah
            </Link>
          </div>
        </Container>
      </div>

      {/* Hero tengah */}
      <Container className="pt-12 md:pt-20 text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#0D1650] shadow-[0_1px_2px_rgba(13,22,80,0.06)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00B512]" />
          {home.hero_badge}
        </span>
        <h1 className="hj-display mt-6 mx-auto max-w-4xl text-[36px] sm:text-[48px] md:text-[64px] font-extrabold text-[#0D1650]">
          {home.hero_title}
          <span className="block text-[#1C3AC6]">{home.hero_title_accent}</span>
        </h1>
        <p className="mt-5 mx-auto max-w-2xl text-[16px] md:text-[18px] text-slate-600 leading-relaxed">
          {home.hero_desc}
        </p>

        <form
          onSubmit={submit}
          role="search"
          className="mt-8 mx-auto max-w-2xl h-14 md:h-16 flex items-center rounded-full bg-white border border-slate-200 pl-2 pr-2 shadow-[0_18px_40px_-22px_rgba(13,22,80,0.45)] focus-within:border-[#1C3AC6]"
        >
          <label className="relative shrink-0">
            <span className="sr-only">Jenis pencarian</span>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              className="appearance-none h-10 md:h-11 pl-4 pr-8 rounded-full bg-[#1C3AC6]/[0.08] text-[#1C3AC6] text-[14px] font-bold cursor-pointer outline-none"
            >
              <option value="beli">Beli</option>
              <option value="jual">Jual</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#1C3AC6]" />
          </label>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={mode === "jual" ? "Titip jual rumah Anda lewat agen" : 'Cari "rumah di Depok"'}
            aria-label="Cari lokasi atau nama perumahan"
            className="flex-1 min-w-0 h-full px-3 bg-transparent outline-none text-[15px] md:text-[16px] text-slate-800 placeholder:text-slate-400"
          />
          <button
            type="submit"
            className="shrink-0 h-10 md:h-11 px-4 md:px-6 rounded-full bg-[#1C3AC6] text-white text-[14px] font-bold inline-flex items-center gap-2 hover:bg-[#152EA3] transition"
          >
            <Search className="w-4 h-4" />
            <span className="hidden sm:inline">Cari rumah</span>
          </button>
        </form>

        {points.length > 0 && (
          <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13.5px] font-medium text-slate-600">
            {points.map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#00B512]" />
                {t}
              </li>
            ))}
          </ul>
        )}
      </Container>

      <Container className="mt-10 md:mt-14">
        <HeroBanner items={items} />
      </Container>
    </header>
  );
}

/* --------------------------- LISTING BARU & POPULER --------------------------- */
// Tanggal tayang: pakai created_at dari backend; kalau belum ada, dari folder upload foto (…/uploads/2026/10/…)
const listedAt = (i) => {
  if (i.created_at) return String(i.created_at);
  const m = String(i.image || "").match(/uploads\/(\d{4})\/(\d{2})\//);
  return m ? `${m[1]}-${m[2]}` : "";
};

// Angka DP dari teks promo, mis. "DP Rp5 juta" -> 5 (juta). Tidak ada -> tak terhingga
const dpOf = (i) => {
  const txt = (i.highlights || []).join(" ");
  if (/DP 0%/i.test(txt)) return 0;
  const m = txt.match(/DP\s*Rp\s?(\d+)\s*juta/i);
  return m ? Number(m[1]) : Infinity;
};

// Judul berupa gambar logo-teks dari tim desain (public/img)
function SectionHeading({ src, label }) {
  return (
    <h2 className="flex items-center">
      <img src={src} alt={label} className="h-6 md:h-8 w-auto" />
    </h2>
  );
}

function CardRow({ list }) {
  return (
    <div className="mt-5 -mx-4 px-4 md:mx-0 md:px-0 flex md:grid md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {list.map((item) => (
        <div key={item.id} className="snap-start shrink-0 w-[68%] sm:w-[45%] md:w-auto">
          <ListingCard item={item} />
        </div>
      ))}
    </div>
  );
}

function AppHome() {
  const [items, setItems] = useState(newListings);
  const [city, setCity] = useState("Semua");

  useEffect(() => {
    let mounted = true;
    fetchProperties().then((data) => {
      if (mounted && Array.isArray(data) && data.length) setItems(data);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const unique = useMemo(() => {
    const seen = new Set();
    return items.filter((i) => (seen.has(i.id) ? false : seen.add(i.id)));
  }, [items]);

  const cities = useMemo(() => ["Semua", ...Array.from(new Set(unique.map((i) => i.city).filter(Boolean)))], [unique]);

  const newest = useMemo(
    () =>
      unique
        .filter((i) => city === "Semua" || i.city === city)
        .sort((a, b) => listedAt(b).localeCompare(listedAt(a)) || priceValueOf(a) - priceValueOf(b)),
    [unique, city]
  );

  const popular = useMemo(
    () => [...unique].sort((a, b) => dpOf(a) - dpOf(b) || priceValueOf(a) - priceValueOf(b)).slice(0, 4),
    [unique]
  );

  const seeAll = city === "Semua" ? "/cari-properti" : `/cari-properti?q=${encodeURIComponent(city)}`;

  return (
    <>
      <HomeHeader items={unique} />

      {/* LISTING BARU */}
      <section className="bg-white pt-10 md:pt-14">
        <Container>
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <SectionHeading src="/judul-listing-baru.png" label="Listing baru" />
            <div className="-mx-4 px-4 md:mx-0 md:px-0 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {cities.map((c) => {
                const on = c === city;
                return (
                  <button
                    key={c}
                    onClick={() => setCity(c)}
                    aria-pressed={on}
                    className={`shrink-0 h-9 px-3.5 rounded-full inline-flex items-center gap-1.5 text-[13px] font-semibold border transition-colors ${
                      on
                        ? "bg-[#1C3AC6] text-white border-[#1C3AC6]"
                        : "bg-white text-slate-700 border-slate-200 hover:border-[#1C3AC6]"
                    }`}
                  >
                    {c === "Semua" ? "Semua lokasi" : c}
                  </button>
                );
              })}
            </div>
          </div>
          <CardRow list={newest.slice(0, 4)} />

          <div className="mt-5 flex justify-end">
            <Link to={seeAll} className="text-[14px] font-bold text-[#1C3AC6] hover:text-[#0D1650]">
              Lihat semua listing ({newest.length})
            </Link>
          </div>
        </Container>
      </section>

      {/* POPULER */}
      <section className="bg-white pt-8 md:pt-10 pb-12 md:pb-16">
        <Container>
          <div className="flex items-center justify-between gap-3">
            <SectionHeading src="/judul-populer.png" label="Populer" />
            <Link
              to="/cari-properti"
              className="shrink-0 h-9 px-4 rounded-full bg-[#00B512] text-white text-[13px] font-bold inline-flex items-center hover:bg-[#009E0F] transition-colors"
            >
              Lihat semua
            </Link>
          </div>
          <CardRow list={popular} />
        </Container>
      </section>
    </>
  );
}

/* --------------------------- ALUR: CHAT SAMPAI KUNCI --------------------------- */
function Journey() {
  const home = useContent("home");
  const STEPS = home.steps || [];
  return (
    <section className="hj-dots border-y border-slate-200/70 py-16 md:py-24">
      <Container>
        <h2 className="mx-auto text-center max-w-[22ch] text-[30px] md:text-[44px] font-extrabold text-[#0D1650] leading-[1.08] tracking-[-0.035em]">
          {home.journey_title}
        </h2>
        <ol className="mt-10 md:mt-14 grid grid-cols-1 md:grid-cols-4 gap-8 md:gap-6">
          {STEPS.map((s, i) => (
            <li key={`${i}-${s.title}`} className="relative rounded-[22px] bg-white border border-slate-200/80 p-5 md:p-6 shadow-[0_8px_24px_-18px_rgba(13,22,80,0.35)]">
              {/* garis penghubung antar kartu (desktop) */}
              <span
                aria-hidden="true"
                className={`hidden md:block absolute top-11 right-[-1.5rem] w-6 h-0.5 bg-[#1C3AC6]/25 ${
                  i === STEPS.length - 1 ? "md:hidden" : ""
                }`}
              />
              <div className="flex md:block gap-4">
                <span className="relative z-10 shrink-0 w-10 h-10 rounded-full bg-[#1C3AC6] text-white font-extrabold inline-flex items-center justify-center">
                  {i + 1}
                </span>
                <div className="md:mt-5">
                  <h3 className="text-lg font-extrabold text-[#0D1650]">{s.title}</h3>
                  <p className="mt-1.5 text-[15px] text-slate-600 leading-relaxed">{s.text}</p>
                  {/KPR/i.test(s.title || "") && (
                    <Link
                      to="/kpr"
                      className="mt-2 inline-block text-[15px] font-bold text-[#1C3AC6] underline underline-offset-4 decoration-2 hover:text-[#0D1650]"
                    >
                      Hitung simulasi KPR
                    </Link>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

/* --------------------------------- PENUTUP --------------------------------- */
function Closing() {
  const home = useContent("home");
  return (
    <section className="bg-white py-16 md:py-20">
      <Container>
       <div className="hj-dark-panel rounded-[28px] md:rounded-[36px] px-6 py-12 md:px-14 md:py-16 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8 shadow-[0_30px_60px_-30px_rgba(13,22,80,0.6)]">
        <div className="max-w-xl">
          <h2 className="text-[30px] md:text-[44px] font-extrabold text-white leading-[1.08] tracking-[-0.035em]">
            {home.closing_title}
          </h2>
          <p className="mt-3 text-[17px] text-white/75 leading-relaxed">{home.closing_text}</p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 shrink-0">
          <a
            href={WA_URL("Halo Huniaja, saya ingin konsultasi cari rumah.")}
            target="_blank"
            rel="noopener noreferrer"
            className="h-12 px-6 rounded-full bg-[#00B512] text-white font-bold inline-flex items-center justify-center gap-2 hover:bg-[#009E0F] transition-colors"
          >
            <MessageCircle className="w-5 h-5" /> {home.closing_button}
          </a>
          <Link
            to="/titip-jual"
            className="text-white font-semibold underline underline-offset-4 decoration-white/40 hover:decoration-white"
          >
            Mau jual rumah? Titip jual
          </Link>
        </div>
       </div>
      </Container>
    </section>
  );
}

/* ------------------------------ SIMULASI KPR ------------------------------ */
// Dipakai di halaman /kpr
const Row = ({ label, value, children }) => (
  <div>
    <div className="flex items-center justify-between text-sm">
      <span className="font-semibold text-slate-700">{label}</span>
      <span className="font-bold text-[#0D1650]">{value}</span>
    </div>
    <div className="mt-2">{children}</div>
  </div>
);

export function KprCalculator() {
  const kpr = useContent("kpr");
  const [price, setPrice] = useState(750); // juta
  const [dp, setDp] = useState(20);
  const [years, setYears] = useState(15);
  const [rate, setRate] = useState(() => {
    const r = parseFloat(String(kpr.default_rate).replace(",", "."));
    return Number.isFinite(r) && r >= 3 && r <= 13 ? r : 7.5;
  });

  const priceRp = price * 1e6;
  const monthly = monthlyInstallment(priceRp, { dpPercent: dp, years, rate });
  const dpRp = (priceRp * dp) / 100;
  const range = "w-full accent-[#1C3AC6] cursor-pointer";

  return (
    <section className="py-16 md:py-24 bg-[#F6F7F9]">
      <Container className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        <div>
          <SectionTitle
            eyebrow="Simulasi KPR"
            title={kpr.calc_title}
            desc={kpr.calc_desc}
          />
          <ul className="mt-6 space-y-3">
            {(kpr.calc_points || []).map((t) => (
              <li key={t} className="flex items-start gap-3 text-[15px] text-slate-700">
                <CheckCircle2 className="w-5 h-5 text-[#00B512] shrink-0 mt-0.5" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white rounded-[28px] border border-slate-200 p-6 md:p-8 shadow-[0_24px_50px_-30px_rgba(13,22,80,0.45)]">
          <div className="space-y-6">
            <Row label="Harga properti" value={formatRupiah(priceRp)}>
              <input
                type="range"
                min={200}
                max={3000}
                step={50}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className={range}
                aria-label="Harga properti"
              />
            </Row>
            <Row label="Uang muka (DP)" value={`${dp}% · ${formatRupiah(dpRp)}`}>
              <input
                type="range"
                min={0}
                max={50}
                step={5}
                value={dp}
                onChange={(e) => setDp(Number(e.target.value))}
                className={range}
                aria-label="Uang muka"
              />
            </Row>
            <div className="grid grid-cols-2 gap-6">
              <Row label="Tenor" value={`${years} th`}>
                <input
                  type="range"
                  min={5}
                  max={30}
                  step={1}
                  value={years}
                  onChange={(e) => setYears(Number(e.target.value))}
                  className={range}
                  aria-label="Tenor"
                />
              </Row>
              <Row label="Bunga" value={`${rate.toLocaleString("id-ID")}%`}>
                <input
                  type="range"
                  min={3}
                  max={13}
                  step={0.25}
                  value={rate}
                  onChange={(e) => setRate(Number(e.target.value))}
                  className={range}
                  aria-label="Suku bunga per tahun"
                />
              </Row>
            </div>
          </div>

          <div className="mt-8 rounded-2xl hj-dark-panel text-white p-5">
            <p className="text-sm text-white/85">Perkiraan cicilan per bulan</p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight">{formatRupiah(monthly)}</p>
            <p className="mt-1 text-xs text-white/75">
              Pokok pinjaman {formatRupiah(priceRp - dpRp)} · bunga tetap, hanya estimasi
            </p>
          </div>

          <a
            href={WA_URL(
              `Halo Huniaja, saya ingin konsultasi KPR untuk properti sekitar ${formatRupiah(
                priceRp
              )} dengan DP ${dp}% dan tenor ${years} tahun.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 h-12 w-full rounded-full bg-[#00B512] text-white font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#009E0F] transition"
          >
            <MessageCircle className="w-4 h-4" /> Konsultasikan KPR dengan agen
          </a>
        </div>
      </Container>
    </section>
  );
}

/* --------------------------- TOMBOL WA MELAYANG --------------------------- */
export function FloatingWhatsApp() {
  return (
    <a
      href={WA_URL("Halo Huniaja, saya ingin bertanya tentang properti.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat WhatsApp dengan agen Huniaja"
      className="fixed bottom-5 right-5 z-40 h-14 pl-4 pr-5 rounded-full bg-[#00B512] text-white font-semibold shadow-lg hidden lg:inline-flex items-center gap-2 hover:bg-[#009E0F] transition"
    >
      <MessageCircle className="w-6 h-6" />
      <span className="hidden sm:inline">Chat Agen</span>
    </a>
  );
}

export default function AgentHome() {
  return (
    <div className="min-h-screen bg-white">
      <main>
        <AppHome />
        <Journey />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
