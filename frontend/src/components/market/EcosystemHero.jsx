import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Container } from "../site/ui";
import { useLang } from "../../lib/i18n";
import { L } from "../../pages/ecosystem/EcosystemShared";

/* Hero beranda Property Ecosystem (P1-7, keputusan K3/K4).
   - Judul EN sesuai master prompt, subjudul Indonesia, 2 tombol: Explore Properties dan Explore the Ecosystem.
   - Foto: "Aerial Photography of Buildings", Tom Fisk / Pexels (Pexels License, bebas komersial).
     Bukti lisensi: D:\BRAND FOKUS\HUNIAJA.COM\05 Foto\hero ekosistem\ATRIBUSI DAN LISENSI.md.
     Foto hanya ilustrasi suasana, BUKAN proyek yang dijual di Huniaja: jangan beri klaim proyek di atasnya.
   - Kolom cari tetap ada (dipindah dari banner promo).
   - P1-9: judul dan tombol tetap EN (K4); subjudul, kolom cari, dan kredit ikut pemilih bahasa. */
const IMG_DESKTOP = "/images/hero-ekosistem-1280.jpg";
const IMG_MOBILE = "/images/hero-ekosistem-828.jpg";

export default function EcosystemHero() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const { lang } = useLang() || { lang: "id" };
  const submit = (e) => {
    e.preventDefault();
    const s = q.trim();
    navigate(s ? `/cari-properti?q=${encodeURIComponent(s)}` : "/cari-properti");
  };

  return (
    <section translate="no" className="notranslate relative isolate overflow-hidden bg-[#0A1240] text-white">
      <picture>
        <source media="(max-width: 767px)" srcSet={IMG_MOBILE} width="828" height="1104" />
        <img
          src={IMG_DESKTOP}
          width="1280"
          height="720"
          alt=""
          fetchpriority="high"
          decoding="async"
          className="absolute inset-0 -z-20 h-full w-full object-cover"
        />
      </picture>
      {/* Lapisan gelap supaya teks putih terbaca (kontras AA) */}
      <div
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(6,12,48,0.72)_0%,rgba(6,12,48,0.55)_45%,rgba(6,12,48,0.82)_100%)] md:bg-[linear-gradient(90deg,rgba(6,12,48,0.86)_0%,rgba(6,12,48,0.62)_55%,rgba(6,12,48,0.35)_100%)]"
        aria-hidden="true"
      />

      <Container className="relative pt-14 pb-16 md:pt-24 md:pb-24 lg:pt-28 lg:pb-28">
        <div className="max-w-[720px]">
          <span className="inline-flex items-center rounded-full bg-white/10 ring-1 ring-white/25 backdrop-blur px-3.5 py-[7px] text-[12.5px] font-bold tracking-wide">
            Huniaja Property Ecosystem
          </span>
          <h1 className="mt-5 text-[34px] sm:text-[46px] lg:text-[58px] leading-[1.04] tracking-[-0.04em] font-extrabold">
            Everything About Property.{" "}
            <span className="text-[#9DB2FF]">Connected in One Ecosystem.</span>
          </h1>
          <p className="mt-4 text-[15.5px] lg:text-[17px] text-white/85 leading-relaxed max-w-[600px]">
            {L(
              lang,
              "Cari rumah langsung dari developer, gabung sebagai Mitra, simulasikan KPR, dan pantau prosesnya sampai serah terima, semuanya terhubung di Huniaja.",
              "Find homes directly from developers, join as a Mitra, simulate your mortgage and track every step to handover, all connected in Huniaja."
            )}
          </p>
          <div className="mt-7 flex flex-col sm:flex-row gap-3">
            <Link
              to="/cari-properti"
              className="inline-flex justify-center items-center rounded-full bg-[#001DF3] text-white font-extrabold text-[15px] px-7 py-3.5 shadow-[0_12px_28px_-10px_rgba(0,29,243,0.9)] hover:bg-[#0017C4] transition"
            >
              Explore Properties
            </Link>
            <Link
              to="/ekosistem"
              className="inline-flex justify-center items-center rounded-full border border-white/50 bg-white/5 text-white font-bold text-[15px] px-7 py-3.5 hover:bg-white/15 transition"
            >
              Explore the Ecosystem
            </Link>
          </div>
        </div>

        <form
          onSubmit={submit}
          role="search"
          className="mt-9 md:mt-12 max-w-[680px] flex items-center gap-2 rounded-full bg-white pl-4 sm:pl-5 pr-1.5 py-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.25)] focus-within:ring-2 focus-within:ring-[#9DB2FF]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#001DF3" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true" className="shrink-0">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <label className="flex-1 min-w-0 px-1.5">
            <span className="sr-only">{L(lang, "Cari lokasi atau nama proyek", "Search a location or project name")}</span>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={L(lang, "Cari kota, kawasan, atau nama proyek", "Search a city, area or project name")}
              className="w-full bg-transparent border-0 outline-none text-[14px] font-medium text-[#0A1240] placeholder:text-[#8A90A8]"
            />
          </label>
          <button type="submit" className="shrink-0 rounded-full bg-[#001DF3] text-white text-[14px] font-bold px-5 sm:px-6 py-[13px] hover:bg-[#0016C4] transition">
            {L(lang, "Cari", "Search")}
          </button>
        </form>
      </Container>

      <p className="absolute right-3 bottom-2 text-[10.5px] text-white/60">
        {L(lang, "Foto ilustrasi:", "Illustrative photo:")}{" "}
        <a href="https://www.pexels.com/photo/aerial-photography-of-buildings-1685162/" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
          Tom Fisk / Pexels
        </a>
      </p>
    </section>
  );
}
