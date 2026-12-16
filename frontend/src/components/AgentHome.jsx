import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, MessageCircle, Search, SlidersHorizontal, MapPin, Home, User } from "lucide-react";
import Header from "./Header";
import Footer from "./Footer";
import ListingCard from "./ListingCard";
import { newListings, LOGO_BLUE } from "../mock";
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

/* ------------------------ ATAS: SAPAAN, SEARCH, CHIP ------------------------ */
const PROMOS = [
  { id: "gp-z-hauz-limo-3", title: "DP cuma Rp5 juta, bebas semua biaya", sub: "Z Hauz Limo 3, Limo Depok" },
  { id: "gp-vertihauz-sawangan", title: "DP 0%, Rp5 juta langsung akad", sub: "Vertihauz Sawangan, Bojongsari Depok" },
  { id: "gp-z-hauz-limo-2", title: "Diskon cicilan sampai Rp5 juta/bln", sub: "Z Hauz Limo 2, Limo Depok" },
  { id: "gp-the-hauz-premiere", title: "Cluster 23 unit di Jakarta Selatan", sub: "The Hauz Premiere, Jagakarsa" },
];

function PromoBanner({ items }) {
  const track = useRef(null);
  const [active, setActive] = useState(0);
  const slides = PROMOS.map((p) => ({ ...p, item: items.find((i) => i.id === p.id) })).filter((p) => p.item);

  const onScroll = () => {
    const el = track.current;
    if (!el || !el.firstElementChild) return;
    const w = el.firstElementChild.getBoundingClientRect().width + 12;
    setActive(Math.min(slides.length - 1, Math.round(el.scrollLeft / w)));
  };
  const goTo = (i) => {
    const el = track.current;
    if (!el || !el.children[i]) return;
    el.scrollTo({ left: el.children[i].offsetLeft - el.offsetLeft, behavior: "smooth" });
  };

  if (!slides.length) return null;
  return (
    <div className="mt-5">
      <div
        ref={track}
        onScroll={onScroll}
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory -mx-4 px-4 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map(({ id, title, sub, item }) => (
          <Link
            key={id}
            to={`/properti/${id}`}
            className="snap-start shrink-0 w-[88%] sm:w-[62%] lg:w-[calc(50%-6px)] relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#3A57FF] via-[#001DF3] to-[#000A8A] p-5 md:p-7 min-h-[168px] md:min-h-[230px] flex focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#001DF3]"
          >
            <svg aria-hidden="true" viewBox="0 0 400 200" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-[0.18]">
              <path d="M-10 150 C 80 90, 160 200, 260 120 S 380 60, 420 90" fill="none" stroke="white" strokeWidth="18" />
              <path d="M-10 190 C 90 130, 170 230, 270 160 S 390 110, 420 130" fill="none" stroke="white" strokeWidth="8" />
            </svg>
            <div className="relative z-10 w-[56%] flex flex-col">
              <p className="text-white text-[18px] md:text-[26px] font-extrabold leading-[1.2] tracking-[-0.01em]">{title}</p>
              <p className="mt-1.5 text-white/80 text-[12.5px] md:text-[15px] leading-snug">{sub}</p>
              <span className="mt-auto pt-4">
                <span className="inline-flex items-center h-9 md:h-11 px-4 md:px-5 rounded-xl bg-white text-[#000066] text-[13px] md:text-sm font-bold shadow-[0_6px_16px_-6px_rgba(0,0,0,0.4)]">
                  Lihat rumahnya
                </span>
              </span>
            </div>
            <img
              src={item.image}
              alt=""
              loading="lazy"
              className="absolute right-[-5%] bottom-[10%] md:bottom-[12%] w-[48%] aspect-[4/3] object-cover rounded-2xl border-[3px] border-white/90 rotate-[-4deg] shadow-[0_16px_32px_-12px_rgba(0,0,40,0.6)]"
            />
          </Link>
        ))}
      </div>
      <div className="mt-3 flex justify-center gap-1.5 lg:hidden">
        {slides.map((s, i) => (
          <button
            key={s.id}
            onClick={() => goTo(i)}
            aria-label={`Promo ${i + 1}`}
            className={`h-2 rounded-full transition-all ${i === active ? "w-5 bg-[#001DF3]" : "w-2 bg-[#001DF3]/25"}`}
          />
        ))}
      </div>
    </div>
  );
}

function AppHome() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState(newListings);
  const [query, setQuery] = useState("");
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

  const cities = useMemo(() => ["Semua", ...Array.from(new Set(items.map((i) => i.city).filter(Boolean)))], [items]);
  const featured = useMemo(() => {
    const seen = new Set();
    return items
      .filter((i) => (seen.has(i.id) ? false : seen.add(i.id)))
      .filter((i) => city === "Semua" || i.city === city)
      .sort((a, b) => priceValueOf(a) - priceValueOf(b));
  }, [items, city]);

  const submit = (e) => {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/cari-properti?q=${encodeURIComponent(q)}` : "/cari-properti");
  };

  const firstName = (user?.name || "").split(" ")[0];
  const seeAll = city === "Semua" ? "/cari-properti" : `/cari-properti?q=${encodeURIComponent(city)}`;

  return (
    <section className="bg-[#F4F7FE] pt-4 lg:pt-10 pb-12 md:pb-16">
      <Container>
        {/* Baris sapaan (HP) */}
        <div className="lg:hidden flex items-center justify-between">
          <Link to="/" aria-label="Huniaja - Beranda">
            <img src={LOGO_BLUE} alt="Huniaja" className="h-8 w-auto" />
          </Link>
          <Link
            to={user ? "/akun" : "/login"}
            aria-label="Akun"
            className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-[#000066]"
          >
            <User className="w-5 h-5" />
          </Link>
        </div>

        <div className="mt-5 lg:mt-0">
          <p className="text-[13px] md:text-sm text-slate-500">
            {firstName ? `Halo, ${firstName} 👋` : "Selamat datang di Huniaja 👋"}
          </p>
          <h1 className="mt-0.5 text-[22px] md:text-[32px] font-extrabold text-[#000066] tracking-[-0.02em] leading-tight">
            Mau cari rumah di mana?
          </h1>
        </div>

        {/* Search + tombol filter */}
        <form onSubmit={submit} className="mt-4 flex gap-2.5 md:max-w-2xl">
          <label className="flex-1 h-12 md:h-14 flex items-center gap-2.5 px-4 rounded-2xl bg-white border border-slate-200 focus-within:border-[#001DF3] shadow-[0_6px_20px_-14px_rgba(0,0,102,0.4)]">
            <Search className="w-5 h-5 text-slate-400 shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari lokasi atau nama perumahan"
              aria-label="Cari lokasi atau nama perumahan"
              className="w-full bg-transparent outline-none text-[15px] text-slate-800 placeholder:text-slate-400"
            />
          </label>
          <button
            type="submit"
            aria-label="Cari dan filter properti"
            className="w-12 h-12 md:w-14 md:h-14 shrink-0 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-[#001DF3] hover:border-[#001DF3] shadow-[0_6px_20px_-14px_rgba(0,0,102,0.4)]"
          >
            <SlidersHorizontal className="w-5 h-5" />
          </button>
        </form>

        {/* Chip lokasi */}
        <div className="mt-4 -mx-4 px-4 md:mx-0 md:px-0 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {cities.map((c) => {
            const on = c === city;
            return (
              <button
                key={c}
                onClick={() => setCity(c)}
                aria-pressed={on}
                className={`shrink-0 h-10 px-3.5 rounded-xl inline-flex items-center gap-1.5 text-[13.5px] font-semibold border transition-colors ${
                  on
                    ? "bg-[#001DF3] text-white border-[#001DF3] shadow-[0_6px_14px_-6px_rgba(0,29,243,0.7)]"
                    : "bg-white text-slate-700 border-slate-200 hover:border-[#001DF3]"
                }`}
              >
                {c === "Semua" ? <Home className="w-4 h-4" /> : <MapPin className="w-4 h-4" />}
                {c === "Semua" ? "Semua lokasi" : c}
              </button>
            );
          })}
        </div>

        <PromoBanner items={items} />

        {/* Properti pilihan */}
        <div className="mt-8 md:mt-12 flex items-end justify-between gap-4">
          <h2 className="text-[19px] md:text-[26px] font-extrabold text-[#000066] tracking-[-0.01em]">
            {city === "Semua" ? "Properti pilihan" : `Rumah di ${city}`}
          </h2>
          <Link to={seeAll} className="shrink-0 text-[13.5px] md:text-[15px] font-bold text-[#001DF3] hover:text-[#000066]">
            Lihat semua ({featured.length})
          </Link>
        </div>

        <div className="mt-4 -mx-4 px-4 md:mx-0 md:px-0 flex md:grid md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {featured.slice(0, 8).map((item) => (
            <div key={item.id} className="snap-start shrink-0 w-[68%] sm:w-[45%] md:w-auto">
              <ListingCard item={item} />
            </div>
          ))}
        </div>
      </Container>
    </section>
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
      className="fixed bottom-24 lg:bottom-5 right-4 lg:right-5 z-40 h-14 pl-4 pr-5 rounded-full bg-[#00B512] text-white font-semibold shadow-lg inline-flex items-center gap-2 hover:bg-[#009E0F] transition"
    >
      <MessageCircle className="w-6 h-6" />
      <span className="hidden sm:inline">Chat Agen</span>
    </a>
  );
}

export default function AgentHome() {
  return (
    <div className="min-h-screen bg-white">
      <div className="hidden lg:block sticky top-0 z-50">
        <Header />
      </div>
      <main>
        <AppHome />
        <Journey />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
