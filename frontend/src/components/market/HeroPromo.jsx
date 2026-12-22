import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Container } from "../site/ui";
import { shortRupiah } from "../../lib/market";
import { monthlyInstallment } from "../../lib/format";

/* Hero beranda "A1 Promo Biru": banner biru dengan foto orang, kolom cari yang menumpang di tepi bawah,
   lalu baris kategori. Angka cicilan dihitung dari harga rumah baru termurah yang benar-benar tayang
   (data /api/market/home), bukan angka contoh. Tanpa data, judul memakai kalimat netral. */

const ICON = {
  shield: (
    <>
      <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15" r="4" />
      <path d="M11 12l8-8M16 7l2 2M14 9l2 2" />
    </>
  ),
  home: (
    <>
      <path d="M3 11l9-7 9 7" />
      <path d="M5 10v10h14V10" />
      <path d="M10 20v-6h4v6" />
    </>
  ),
  apartment: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="1.5" />
      <path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2" />
    </>
  ),
  shop: (
    <>
      <path d="M4 9l1.5-5h13L20 9" />
      <path d="M4 9h16v2a2.7 2.7 0 01-5.3 0 2.7 2.7 0 01-5.4 0A2.7 2.7 0 014 11z" />
      <path d="M5 12v8h14v-8" />
      <path d="M10 20v-5h4v5" />
    </>
  ),
  land: <path d="M3 19l6-12 4 7 3-4 5 9z" />,
  calc: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2M8 18h2M12 18h4" />
    </>
  ),
  megaphone: (
    <>
      <path d="M4 10v4h3l7 4V6L7 10z" />
      <path d="M17 9a4 4 0 010 6" />
    </>
  ),
};

const Svg = ({ name, size = 20, color = "#001DF3", width = 1.9 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICON[name]}
  </svg>
);

const CATEGORIES = [
  { label: "Rumah baru", icon: "home", to: "/cari-properti/kategori/rumah?condition=baru" },
  { label: "Apartemen", icon: "apartment", to: "/cari-properti/kategori/apartemen" },
  { label: "Ruko", icon: "shop", to: "/cari-properti/kategori/ruko" },
  { label: "Tanah kavling", icon: "land", to: "/cari-properti/kategori/tanah" },
  { label: "Simulasi KPR", icon: "calc", to: "/kpr" },
  { label: "Pasang iklan", icon: "megaphone", to: "/pasang-iklan" },
];

function Chip({ icon, tone, children, className = "" }) {
  return (
    <div className={`inline-flex items-center gap-2.5 rounded-2xl bg-white text-[#0A1240] py-2 pl-2 pr-3.5 text-[12.5px] lg:text-[13px] font-bold shadow-[0_14px_30px_rgba(10,18,64,0.18)] ${className}`}>
      <span className="w-8 h-8 lg:w-[34px] lg:h-[34px] rounded-[10px] flex items-center justify-center shrink-0" style={{ background: `${tone}1F` }}>
        <Svg name={icon} color={tone} />
      </span>
      {children}
    </div>
  );
}

export default function HeroPromo({ home }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [photo, setPhoto] = useState(true);

  // Rumah baru (dijual) dengan harga termurah yang sedang tayang.
  const all = home ? [...(home.latest || []), ...(home.featured || []), ...(home.recommended || [])] : [];
  const fresh = all.filter((l) => l && l.offer_type !== "rent" && String(l.condition || "").toLowerCase() === "baru" && Number(l.price_from) > 0);
  const cheapest = fresh.reduce((m, l) => (!m || l.price_from < m ? l.price_from : m), 0);
  const monthly = cheapest ? monthlyInstallment(cheapest) : 0;
  const monthlyLabel = monthly ? `Rp${(Math.round(monthly / 1e5) / 10).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt/bln` : "";
  const verified = fresh.some((l) => l.verified);

  const submit = (e) => {
    e.preventDefault();
    const s = q.trim();
    navigate(s ? `/cari-properti?q=${encodeURIComponent(s)}` : "/cari-properti");
  };

  return (
    <section className="bg-[#F5F7FC] pt-6 lg:pt-14 pb-10 lg:pb-14 [overflow-x:clip]">
      <Container>
        {/* Banner biru */}
        <div className="relative rounded-[24px] lg:rounded-[32px] bg-[linear-gradient(120deg,#0A3BFF,#001DF3_55%,#0016C4)] text-white lg:h-[400px]">
          <div
            className="absolute right-6 top-6 lg:right-10 lg:top-[30px] w-[110px] h-[80px] lg:w-[150px] lg:h-[110px] bg-[radial-gradient(rgba(255,255,255,0.5)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="hidden lg:block absolute left-[330px] bottom-6 w-[150px] h-[110px] bg-[radial-gradient(rgba(255,255,255,0.28)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none"
            aria-hidden="true"
          />

          {/* Teks */}
          <div className="relative z-10 px-6 pt-8 sm:px-10 sm:pt-10 lg:absolute lg:left-14 lg:top-14 lg:p-0 lg:w-[520px]">
            <span className="inline-block rounded-full bg-[#FFC928] text-[#0A1240] text-[12.5px] lg:text-[13px] font-extrabold px-3.5 py-[7px]">
              {verified ? "Developer terverifikasi" : "Rumah baru"}
            </span>
            <h1 className="mt-4 lg:mt-[18px] text-[32px] sm:text-[40px] lg:text-[46px] leading-[1.05] tracking-[-0.04em] font-extrabold">
              Rumah baru,
              <br />
              {monthlyLabel ? (
                <>
                  cicilan mulai <span className="whitespace-nowrap">{monthlyLabel}*</span>
                </>
              ) : (
                "langsung dari developer."
              )}
            </h1>
            <p className="mt-3.5 text-[15px] lg:text-[16px] text-white/85 max-w-[440px] leading-relaxed">
              Listing langsung dari developer, dengan dokumen yang dicek tim Huniaja.
            </p>
            <Link
              to="/cari-properti?condition=baru&sort=price_asc"
              className="inline-flex mt-6 rounded-full bg-white text-[#001DF3] font-extrabold text-[15px] px-[26px] py-3.5 hover:bg-white/90 transition"
            >
              Lihat rumah baru
            </Link>
            {monthlyLabel && (
              <p className="mt-3 text-[11.5px] text-white/65 max-w-[440px] leading-snug">
                *Estimasi dari harga rumah baru termurah {shortRupiah(cheapest)}: DP 20%, tenor 15 tahun, bunga 7,5% per tahun. Angka pasti mengikuti bank.
              </p>
            )}
            {/* Keunggulan, versi HP */}
            <div className="lg:hidden mt-5 flex flex-wrap gap-2">
              <Chip icon="shield" tone="#19C24A">Dokumen dicek</Chip>
              <Chip icon="key" tone="#001DF3">Dipantau sampai serah terima</Chip>
            </div>
          </div>

          {/* Foto orang: kepala sedikit keluar dari banner di desktop */}
          {photo ? (
          <img
            onError={() => setPhoto(false)}
            src="/hero-a1.webp"
            alt="Perempuan tersenyum mengacungkan jempol"
            width="992"
            height="781"
            fetchpriority="high"
            className="relative block mx-auto mt-4 h-[240px] sm:h-[300px] w-auto lg:absolute lg:mt-0 lg:right-[110px] lg:bottom-0 lg:h-[430px] pointer-events-none select-none"
          />
          ) : (
            <div className="h-10 lg:hidden" aria-hidden="true" />
          )}

          {/* Keunggulan, versi desktop */}
          <div className="hidden lg:block absolute right-[500px] top-[60px] z-10">
            <Chip icon="shield" tone="#19C24A">Dokumen dicek</Chip>
          </div>
          <div className="hidden lg:block absolute right-10 bottom-[60px] z-10">
            <Chip icon="key" tone="#001DF3">Dipantau sampai serah terima</Chip>
          </div>

          {/* Kolom cari, menumpang di tepi bawah banner */}
          <form
            onSubmit={submit}
            role="search"
            className="relative z-20 -mb-7 mx-3 sm:mx-auto sm:max-w-[760px] lg:absolute lg:left-1/2 lg:bottom-0 lg:mb-0 lg:mx-0 lg:w-[760px] lg:-translate-x-1/2 lg:translate-y-1/2 flex items-center gap-2 rounded-full bg-white pl-4 sm:pl-5 pr-1.5 py-1.5 shadow-[0_18px_40px_rgba(10,18,64,0.16)] focus-within:ring-2 focus-within:ring-[#001DF3]/30"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#001DF3" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true" className="shrink-0">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <label className="flex-1 min-w-0 px-1.5">
              <span className="sr-only">Cari lokasi atau nama proyek</span>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari kota, kawasan, atau nama proyek"
                className="w-full bg-transparent border-0 outline-none text-[14px] font-medium text-[#0A1240] placeholder:text-[#8A90A8]"
              />
            </label>
            <button type="submit" className="shrink-0 rounded-full bg-[#001DF3] text-white text-[14px] font-bold px-5 sm:px-6 py-[13px] hover:bg-[#0016C4] transition">
              Cari
            </button>
          </form>
        </div>

        {/* Kategori */}
        <nav aria-label="Kategori properti" className="mt-14 lg:mt-[84px] -mx-4 md:-mx-6 lg:mx-[72px]">
          <ul className="flex gap-2 overflow-x-auto px-4 md:px-6 lg:px-0 pb-1 snap-x lg:justify-between lg:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {CATEGORIES.map((c) => (
              <li key={c.label} className="snap-start shrink-0">
                <Link to={c.to} className="group flex w-[88px] lg:w-[104px] flex-col items-center gap-2 text-[#0A1240]">
                  <span className="w-[60px] h-[60px] rounded-[18px] bg-white flex items-center justify-center shadow-[0_1px_2px_rgba(10,18,64,0.06)] transition group-hover:-translate-y-0.5 group-hover:shadow-[0_10px_24px_rgba(10,18,64,0.12)]">
                    <Svg name={c.icon} size={26} />
                  </span>
                  <span className="text-[13px] font-semibold text-center">{c.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </section>
  );
}
