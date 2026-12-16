import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, MessageCircle, Search, ChevronDown, User, Zap, Flame } from "lucide-react";
import Footer from "./Footer";
import ListingCard from "./ListingCard";
import { newListings, LOGO_WHITE } from "../mock";
import { useAuth } from "../context/AuthContext";
import { fetchProperties } from "../lib/publicApi";
import { WA_URL } from "./ChatWidget";
import { formatRupiah, monthlyInstallment, priceValueOf } from "../lib/format";

const Container = ({ className = "", children }) => (
  <div className={`max-w-7xl mx-auto px-4 md:px-6 ${className}`}>{children}</div>
);

const SectionTitle = ({ eyebrow, title, desc, align = "left" }) => (
  <div className={align === "center" ? "text-center max-w-2xl mx-auto" : "max-w-2xl"}>
    {eyebrow && (
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#001DF3]">{eyebrow}</p>
    )}
    <h2 className="mt-2 text-2xl md:text-[34px] font-extrabold text-[#000066] leading-tight tracking-tight">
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

const PROMOS = [
  { id: "gp-z-hauz-limo-3", title: "DP cuma Rp5 juta, bebas semua biaya", sub: "Z Hauz Limo 3, Limo Depok" },
  { id: "gp-vertihauz-sawangan", title: "DP 0%, Rp5 juta langsung akad", sub: "Vertihauz Sawangan, Bojongsari Depok" },
  { id: "gp-z-hauz-limo-2", title: "Diskon cicilan sampai Rp5 juta/bln", sub: "Z Hauz Limo 2, Limo Depok" },
  { id: "gp-the-hauz-premiere", title: "Cluster 23 unit di Jakarta Selatan", sub: "The Hauz Premiere, Jagakarsa" },
];

function HeroBanner({ items }) {
  const track = useRef(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const slides = PROMOS.map((p) => ({ ...p, item: items.find((i) => i.id === p.id) })).filter((p) => p.item);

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
        className="flex overflow-x-auto snap-x snap-mandatory rounded-[28px] md:rounded-[72px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map(({ id, title, sub, item }) => (
          <Link
            key={id}
            to={`/properti/${id}`}
            className="snap-start shrink-0 w-full relative h-[190px] sm:h-[260px] md:h-[340px] overflow-hidden rounded-[28px] md:rounded-[72px] bg-[#000A8A] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-[-6px] focus-visible:outline-white"
          >
            <img src={item.image} alt="" className="absolute inset-0 w-full h-full object-cover" />
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(90deg, rgba(0,0,102,0.95) 0%, rgba(0,29,243,0.78) 45%, rgba(0,29,243,0.15) 75%, rgba(0,29,243,0) 100%)",
              }}
            />
            <div className="relative h-full flex flex-col justify-center px-6 sm:px-10 md:px-20 max-w-[72%] md:max-w-[58%]">
              <p className="text-white text-[20px] sm:text-[30px] md:text-[46px] font-extrabold leading-[1.1] tracking-[-0.02em]">
                {title}
              </p>
              <p className="mt-2 md:mt-3 text-white/85 text-[13px] sm:text-base md:text-lg">{sub}</p>
              <span className="mt-4 md:mt-6">
                <span className="inline-flex items-center h-9 md:h-12 px-4 md:px-6 rounded-full bg-[#00B512] text-white text-[13px] md:text-[15px] font-bold">
                  Lihat rumahnya
                </span>
              </span>
            </div>
          </Link>
        ))}
      </div>
      <div className="mt-4 flex justify-center gap-1.5">
        {slides.map((s, i) => (
          <button
            key={s.id}
            onClick={() => goTo(i)}
            aria-label={`Promo ${i + 1}`}
            aria-current={i === active}
            className={`h-2 rounded-full transition-all ${i === active ? "w-6 bg-white" : "w-2 bg-white/40 hover:bg-white/70"}`}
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

  return (
    <header className="bg-[#001DF3] text-white pb-8 md:pb-10">
      <h1 className="sr-only">Huniaja, agen properti untuk beli dan jual rumah</h1>
      {/* Link kecil di atas (desktop) */}
      <nav aria-label="Menu cepat" className="hidden md:block border-b border-white/10">
        <ul className="max-w-7xl mx-auto px-6 h-9 flex items-center justify-center gap-7 text-[12.5px] text-white/80">
          {TOP_LINKS.map((l) => (
            <li key={l.to}>
              <Link to={l.to} className="hover:text-white">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Container>
        {/* Logo + search + tombol */}
        <div className="pt-4 md:pt-5 flex flex-wrap md:flex-nowrap items-center gap-3 md:gap-5">
          <Link to="/" aria-label="Huniaja - Beranda" className="shrink-0">
            <img src={LOGO_WHITE} alt="Huniaja" className="h-8 md:h-9 w-auto" />
          </Link>

          <Link
            to={user ? "/akun" : "/login"}
            aria-label="Akun"
            className="md:hidden ml-auto w-10 h-10 rounded-full border border-white/40 flex items-center justify-center"
          >
            <User className="w-5 h-5" />
          </Link>

          <form
            onSubmit={submit}
            role="search"
            className="order-last md:order-none basis-full md:basis-auto md:flex-1 h-12 flex items-center rounded-full bg-white pl-1.5 pr-1.5 focus-within:ring-4 focus-within:ring-white/40"
          >
            <label className="relative shrink-0">
              <span className="sr-only">Jenis pencarian</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="appearance-none h-9 pl-4 pr-8 rounded-full bg-[#001DF3] text-white text-[13px] font-bold cursor-pointer outline-none"
              >
                <option value="beli">Beli</option>
                <option value="jual">Jual</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white" />
            </label>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={mode === "jual" ? "Titip jual rumah Anda lewat agen" : 'Cari "rumah di Depok"'}
              aria-label="Cari lokasi atau nama perumahan"
              className="flex-1 min-w-0 h-full px-3 bg-transparent outline-none text-[15px] text-slate-800 placeholder:text-slate-400"
            />
            <button
              type="submit"
              aria-label="Cari"
              className="shrink-0 w-9 h-9 rounded-full text-[#000066] flex items-center justify-center hover:bg-slate-100"
            >
              <Search className="w-5 h-5" />
            </button>
          </form>

          <Link
            to="/titip-jual"
            className="hidden md:inline-flex shrink-0 h-11 px-5 rounded-full bg-[#00B512] text-white text-sm font-bold items-center hover:bg-[#009E0F] transition-colors"
          >
            Titip Jual Rumah
          </Link>
          <Link
            to={user ? "/akun" : "/login"}
            className="hidden md:inline-flex shrink-0 h-11 px-5 rounded-full border-2 border-white/80 text-white text-sm font-bold items-center hover:bg-white hover:text-[#001DF3] transition-colors"
          >
            {user ? "Akun Saya" : "Daftar / Masuk"}
          </Link>
        </div>

        <div className="mt-5 md:mt-7">
          <HeroBanner items={items} />
        </div>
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

// Judul bergaya referensi: miring, kapital, dengan ikon
function SectionHeading({ children, Icon, iconClass }) {
  return (
    <h2 className="flex items-center gap-1.5 text-[20px] md:text-[26px] font-extrabold italic uppercase tracking-[-0.01em] text-[#001DF3]">
      {children}
      <Icon className={`w-6 h-6 md:w-7 md:h-7 ${iconClass}`} aria-hidden="true" />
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
            <SectionHeading Icon={Zap} iconClass="text-[#00B512] fill-[#00B512]">
              Listing baru
            </SectionHeading>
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
                        ? "bg-[#001DF3] text-white border-[#001DF3]"
                        : "bg-white text-slate-700 border-slate-200 hover:border-[#001DF3]"
                    }`}
                  >
                    {c === "Semua" ? "Semua lokasi" : c}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="mt-1 text-sm text-slate-500">Proyek yang baru dipasarkan developer partner kami.</p>

          <CardRow list={newest.slice(0, 4)} />

          <div className="mt-5 flex justify-end">
            <Link to={seeAll} className="text-[14px] font-bold text-[#001DF3] hover:text-[#000066]">
              Lihat semua listing ({newest.length})
            </Link>
          </div>
        </Container>
      </section>

      {/* POPULER */}
      <section className="bg-white pt-8 md:pt-10 pb-12 md:pb-16">
        <Container>
          <div className="rounded-[28px] md:rounded-[36px] bg-[#EEF1FF] p-4 md:p-7">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <SectionHeading Icon={Flame} iconClass="text-orange-500 fill-orange-400">
                Populer
              </SectionHeading>
              <div className="flex items-center justify-between md:justify-end gap-4">
                <p className="text-sm text-slate-600">Rumah dengan DP paling ringan untuk mulai punya rumah</p>
                <Link
                  to="/cari-properti"
                  className="shrink-0 h-9 px-4 rounded-full bg-[#00B512] text-white text-[13px] font-bold inline-flex items-center hover:bg-[#009E0F] transition-colors"
                >
                  Lihat semua
                </Link>
              </div>
            </div>
            <CardRow list={popular} />
          </div>
        </Container>
      </section>
    </>
  );
}

/* --------------------------- ALUR: CHAT SAMPAI KUNCI --------------------------- */
const STEPS = [
  { title: "Ceritakan kebutuhan", text: "Chat agen lewat WhatsApp: lokasi, budget, dan jumlah kamar yang Anda cari." },
  { title: "Survei bareng agen", text: "Kami atur jadwal dan menemani Anda melihat rumahnya langsung." },
  { title: "Urus KPR & dokumen", text: "Kami bandingkan program bank dan cek legalitas rumah sebelum Anda membayar." },
  { title: "Akad & terima kunci", text: "Kami dampingi sampai tanda tangan akad dan serah terima kunci." },
];

function Journey() {
  return (
    <section className="bg-[#F2F4FB] py-16 md:py-24">
      <Container>
        <h2 className="max-w-[20ch] text-[28px] md:text-[40px] font-extrabold text-[#000066] leading-tight tracking-[-0.02em]">
          Dari chat pertama sampai terima kunci
        </h2>
        <ol className="mt-10 md:mt-14 grid grid-cols-1 md:grid-cols-4 gap-8 md:gap-6">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative md:pr-4">
              {/* garis penghubung antar langkah */}
              <span
                aria-hidden="true"
                className={`absolute left-5 top-10 bottom-[-2rem] w-0.5 bg-[#000066]/15 md:left-10 md:top-5 md:bottom-auto md:right-[-1.5rem] md:w-auto md:h-0.5 ${
                  i === STEPS.length - 1 ? "hidden" : ""
                }`}
              />
              <div className="flex md:block gap-4">
                <span className="relative z-10 shrink-0 w-10 h-10 rounded-full bg-[#000066] text-white font-extrabold inline-flex items-center justify-center">
                  {i + 1}
                </span>
                <div className="md:mt-5">
                  <h3 className="text-lg font-extrabold text-[#000066]">{s.title}</h3>
                  <p className="mt-1.5 text-[15px] text-slate-600 leading-relaxed">{s.text}</p>
                  {i === 2 && (
                    <Link
                      to="/kpr"
                      className="mt-2 inline-block text-[15px] font-bold text-[#001DF3] underline underline-offset-4 decoration-2 hover:text-[#000066]"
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
  return (
    <section className="bg-[#000066] py-16 md:py-20">
      <Container className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-8">
        <div className="max-w-xl">
          <h2 className="text-[28px] md:text-[40px] font-extrabold text-white leading-tight tracking-[-0.02em]">
            Belum ketemu yang pas?
          </h2>
          <p className="mt-3 text-[17px] text-white/75 leading-relaxed">
            Ceritakan rumah yang Anda cari. Agen kami carikan dari jaringan developer dan pemilik, konsultasinya gratis.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 shrink-0">
          <a
            href={WA_URL("Halo Huniaja, saya ingin konsultasi cari rumah.")}
            target="_blank"
            rel="noopener noreferrer"
            className="h-12 px-6 rounded-lg bg-[#00B512] text-white font-bold inline-flex items-center justify-center gap-2 hover:bg-[#009E0F] transition-colors"
          >
            <MessageCircle className="w-5 h-5" /> Chat agen di WhatsApp
          </a>
          <Link
            to="/titip-jual"
            className="text-white font-semibold underline underline-offset-4 decoration-white/40 hover:decoration-white"
          >
            Mau jual rumah? Titip jual
          </Link>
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
      <span className="font-bold text-[#000066]">{value}</span>
    </div>
    <div className="mt-2">{children}</div>
  </div>
);

export function KprCalculator() {
  const [price, setPrice] = useState(750); // juta
  const [dp, setDp] = useState(20);
  const [years, setYears] = useState(15);
  const [rate, setRate] = useState(7.5);

  const priceRp = price * 1e6;
  const monthly = monthlyInstallment(priceRp, { dpPercent: dp, years, rate });
  const dpRp = (priceRp * dp) / 100;
  const range = "w-full accent-[#001DF3] cursor-pointer";

  return (
    <section className="py-16 md:py-24 bg-[#F6F7F9]">
      <Container className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
        <div>
          <SectionTitle
            eyebrow="Simulasi KPR"
            title="Hitung perkiraan cicilan sebelum survei"
            desc="Gunakan simulasi ini untuk menentukan budget yang nyaman. Agen kami akan membantu membandingkan program KPR dari beberapa bank sesuai profil Anda."
          />
          <ul className="mt-6 space-y-3">
            {[
              "Bantu cek kelayakan dan kelengkapan dokumen KPR",
              "Bandingkan suku bunga dan program dari beberapa bank",
              "Dampingi sampai akad kredit dan serah terima",
            ].map((t) => (
              <li key={t} className="flex items-start gap-3 text-[15px] text-slate-700">
                <CheckCircle2 className="w-5 h-5 text-[#00B512] shrink-0 mt-0.5" />
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm">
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

          <div className="mt-8 rounded-xl bg-[#000066] text-white p-5">
            <p className="text-sm text-slate-300">Perkiraan cicilan per bulan</p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight">{formatRupiah(monthly)}</p>
            <p className="mt-1 text-xs text-slate-400">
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
            className="mt-4 h-12 w-full rounded-lg bg-[#00B512] text-white font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#009E0F] transition"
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
