import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, MessageCircle, ChevronDown } from "lucide-react";
import Header from "./Header";
import Footer from "./Footer";
import ListingCard from "./ListingCard";
import { newListings } from "../mock";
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

/* ------------------------- KALIMAT PENCARIAN + HASIL ------------------------- */
const BUDGETS = [
  { value: "0", label: "berapa pun" },
  { value: "450", label: "di bawah 450 jt" },
  { value: "550", label: "di bawah 550 jt" },
  { value: "700", label: "di bawah 700 jt" },
  { value: "1000", label: "di bawah 1 M" },
];

// Kata biru di dalam kalimat: tampil sebagai teks, dipilih lewat <select> asli (aman untuk keyboard & HP)
function Blank({ value, options, onChange, label }) {
  const current = options.find((o) => o.value === value) || options[0];
  return (
    <span className="relative inline-flex items-center gap-[0.12em] whitespace-nowrap text-[#001DF3] border-b-[0.09em] border-[#001DF3]/30 hover:border-[#001DF3] focus-within:border-[#001DF3] focus-within:outline focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-[#001DF3] rounded-[2px] transition-colors">
      {current.label}
      <ChevronDown className="w-[0.42em] h-[0.42em] mt-[0.1em]" strokeWidth={3} aria-hidden="true" />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </span>
  );
}

function Finder() {
  const [items, setItems] = useState(newListings);
  const [city, setCity] = useState("Depok");
  const [budget, setBudget] = useState("550");

  useEffect(() => {
    let mounted = true;
    fetchProperties().then((data) => {
      if (mounted && Array.isArray(data) && data.length) setItems(data);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const cityOptions = useMemo(() => {
    const set = Array.from(new Set(items.map((i) => i.city).filter(Boolean)));
    return [{ value: "", label: "mana saja" }, ...set.map((c) => ({ value: c, label: c }))];
  }, [items]);

  // Kalau kota default tidak ada di data, pakai "mana saja"
  const cityValue = cityOptions.some((o) => o.value === city) ? city : "";

  const results = useMemo(() => {
    const max = Number(budget);
    const seen = new Set();
    return items
      .filter((i) => (seen.has(i.id) ? false : seen.add(i.id)))
      .filter((i) => !cityValue || i.city === cityValue)
      .filter((i) => !max || priceValueOf(i) / 1e6 <= max)
      .sort((a, b) => priceValueOf(a) - priceValueOf(b));
  }, [items, cityValue, budget]);

  const developers = Array.from(new Set(results.map((r) => r.developer).filter(Boolean)));
  const budgetLabel = (BUDGETS.find((b) => b.value === budget) || BUDGETS[0]).label;
  const criteria = `rumah di ${cityValue || "mana saja"} dengan harga ${budgetLabel}`;
  const searchUrl = `/cari-properti?${new URLSearchParams({
    ...(cityValue ? { q: cityValue } : {}),
    ...(Number(budget) ? { max: budget } : {}),
  }).toString()}`;

  return (
    <section className="bg-white pt-12 md:pt-20 pb-16 md:pb-24">
      <Container>
        <h1 className="max-w-[17ch] text-[clamp(1.875rem,6vw,4.5rem)] font-extrabold text-[#000066] leading-[1.18] tracking-[-0.03em]">
          Saya cari rumah di{" "}
          <Blank label="Pilih lokasi" value={cityValue} options={cityOptions} onChange={setCity} />, harga{" "}
          <Blank label="Pilih budget" value={budget} options={BUDGETS} onChange={setBudget} />.
        </h1>
        <p className="mt-6 md:mt-8 max-w-[52ch] text-[17px] md:text-lg text-slate-600 leading-relaxed">
          Klik kata yang biru untuk mengganti lokasi dan harga. Rumah yang cocok langsung muncul di bawah, dan agen
          Huniaja menemani Anda dari survei, KPR, sampai akad.
        </p>

        <div className="mt-12 md:mt-16 border-t-2 border-[#000066] pt-6" aria-live="polite">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
            <p className="text-xl md:text-2xl font-extrabold text-[#000066] tracking-tight">
              {results.length > 0 ? `${results.length} rumah cocok` : "Belum ada yang cocok"}
            </p>
            {developers.length > 0 && (
              <p className="text-sm text-slate-500">Proyek dari developer partner kami, {developers.join(", ")}</p>
            )}
          </div>

          {results.length > 0 ? (
            <>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
                {results.slice(0, 6).map((item) => (
                  <ListingCard key={item.id} item={item} />
                ))}
              </div>
              <Link
                to={searchUrl}
                className="mt-8 inline-flex h-12 items-center px-6 rounded-lg border-2 border-[#000066] text-[#000066] font-bold hover:bg-[#000066] hover:text-white transition-colors"
              >
                {results.length > 6 ? `Lihat semua ${results.length} rumah` : "Buka halaman pencarian"}
              </Link>
            </>
          ) : (
            <div className="mt-6 max-w-xl">
              <p className="text-slate-600 leading-relaxed">
                Coba ganti lokasi atau naikkan budget. Bisa juga minta agen kami mencarikan {criteria} dari jaringan
                developer dan pemilik.
              </p>
              <a
                href={WA_URL(`Halo Huniaja, saya cari ${criteria}. Bisa dibantu carikan?`)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex h-12 items-center gap-2 px-6 rounded-lg bg-[#00B512] text-white font-bold hover:bg-[#009E0F] transition-colors"
              >
                <MessageCircle className="w-5 h-5" /> Minta dicarikan agen
              </a>
            </div>
          )}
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
      className="fixed bottom-5 right-5 z-40 h-14 pl-4 pr-5 rounded-full bg-[#00B512] text-white font-semibold shadow-lg inline-flex items-center gap-2 hover:bg-[#009E0F] transition"
    >
      <MessageCircle className="w-6 h-6" />
      <span className="hidden sm:inline">Chat Agen</span>
    </a>
  );
}

export default function AgentHome() {
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <main>
        <Finder />
        <Journey />
        <Closing />
      </main>
      <Footer />
    </div>
  );
}
