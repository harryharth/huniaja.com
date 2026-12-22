import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Container } from "../site/ui";
import { shortRupiah, fileUrl } from "../../lib/market";
import { monthlyInstallment } from "../../lib/format";
import { WA_URL } from "../ChatWidget";
import { useContent } from "../../content/SiteContent";

const BLUE = "linear-gradient(120deg,#0A3BFF,#001DF3 55%,#0016C4)";
const BLUE_DEEP = "linear-gradient(120deg,#001DF3,#0016C4 55%,#000F8F)";

// Tanggal hari ini di Jakarta, format YYYY-MM-DD (untuk jadwal tayang slide promo).
const todayJakarta = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/* Slide promo dari dashboard super admin ("Banner beranda" > Slide promo), disimpan di konten situs home.promo_slides.
   Hanya yang aktif, punya judul dan tautan, dan sedang dalam jadwal tayang. */
function promoSlides(list, listings) {
  const today = todayJakarta();
  return (Array.isArray(list) ? list : [])
    .filter((p) => p && p.active !== false && String(p.title || "").trim())
    .filter((p) => (!p.start || p.start <= today) && (!p.end || p.end >= today))
    .map((p, n) => {
      const pid = String(p.property_id || "").trim();
      const item = pid ? listings.find((l) => l && (l.id === pid || String(l.url || "").endsWith(`/${pid}`))) : null;
      // Hanya tautan internal (/...) atau https://; selain itu diabaikan.
      const link = String(p.cta_link || "").trim();
      const safe = /^\/(?!\/)/.test(link) || /^https:\/\//i.test(link) ? link : "";
      const to = safe || (pid ? (item && item.url) || `/properti/${encodeURIComponent(pid)}` : "");
      const own = String(p.image || "").trim();
      const img = (/^(https:\/\/|\/api\/)/i.test(own) ? own : "") || (item && item.image) || "";
      return {
        key: `promo-${n}-${pid || p.title}`,
        pill: String(p.pill || "").trim() || "Promo",
        title: [String(p.title).trim()],
        desc: String(p.text || "").trim(),
        cta: { label: String(p.cta_label || "").trim() || "Lihat detail", to },
        note: String(p.note || "").trim(),
        image: img ? fileUrl(img) : "",
        bg: n % 2 ? BLUE_DEEP : BLUE,
      };
    })
    .filter((s) => s.cta.to);
}

/* Hero beranda "A1 Promo Biru": banner biru bergeser (slide promo dari dashboard + 6 slide tetap), kolom cari tetap di bawahnya.
   Semua isi slide nyata: angka cicilan dihitung dari harga rumah baru termurah yang tayang
   (data /api/market/home); slide lain menjelaskan layanan yang memang ada, dengan tautan yang berfungsi.
   Tidak ada promo karangan. Kalimat mengikuti Permendag 33/2025 (Huniaja bukan perantara). */

const SLIDE_MS = 6000;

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
  calc: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2M8 18h2M12 18h4" />
    </>
  ),
  doc: (
    <>
      <path d="M7 3h7l5 5v13H7z" />
      <path d="M14 3v5h5M10 13h6M10 17h4" />
    </>
  ),
  bank: (
    <>
      <path d="M3 10l9-6 9 6" />
      <path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4" />
    </>
  ),
  megaphone: (
    <>
      <path d="M4 10v4h3l7 4V6L7 10z" />
      <path d="M17 9a4 4 0 010 6" />
    </>
  ),
  phone: (
    <>
      <path d="M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.6 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.6 3.6a1 1 0 01-.25 1z" />
    </>
  ),
  building: (
    <>
      <path d="M4 21V5l8-3v19M12 9h8v12" />
      <path d="M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2M2 21h20" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V4M4 20h16" />
      <path d="M8 16l4-5 3 3 5-6" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 7M18 13.5a6 6 0 013.5 6.5" />
    </>
  ),
  cap: (
    <>
      <path d="M2 9l10-5 10 5-10 5z" />
      <path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6" />
    </>
  ),
  arrowL: <path d="M15 5l-7 7 7 7" />,
  arrowR: <path d="M9 5l7 7-7 7" />,
};

const Svg = ({ name, size = 20, color = "#001DF3", width = 1.9 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICON[name]}
  </svg>
);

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

/* Visual kanan untuk slide tanpa foto: kartu putih berisi ikon layanan (tanpa angka karangan). */
function IconStack({ items }) {
  return (
    <div className="relative mx-auto lg:mx-0 w-[260px] sm:w-[300px]" aria-hidden="true">
      <div className="absolute -inset-6 rounded-[40px] bg-white/10 blur-2xl" />
      <div className="relative rounded-[28px] bg-white/10 border border-white/20 p-4 backdrop-blur-sm space-y-3">
        {items.map((it, i) => (
          <div key={it.label} className="flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 shadow-[0_14px_30px_rgba(10,18,64,0.18)]" style={{ marginLeft: i % 2 ? 24 : 0 }}>
            <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${it.tone || "#001DF3"}1F` }}>
              <Svg name={it.icon} size={22} color={it.tone || "#001DF3"} />
            </span>
            <span className="text-[14px] font-bold text-[#0A1240]">{it.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Cta({ to, children }) {
  const cls = "inline-flex mt-6 rounded-full bg-white text-[#001DF3] font-extrabold text-[15px] px-[26px] py-3.5 hover:bg-white/90 transition";
  if (/^https?:/.test(to)) {
    return (
      <a href={to} target="_blank" rel="noopener noreferrer" className={cls}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to} className={cls}>
      {children}
    </Link>
  );
}

function Slide({ s, active, index, total, photoOk, onPhotoError }) {
  return (
    <div
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} dari ${total}: ${s.pill}`}
      aria-hidden={!active}
      className={`[grid-area:1/1] relative rounded-[24px] lg:rounded-[32px] text-white lg:h-[400px] pb-12 lg:pb-0 transition-[opacity,visibility] duration-500 motion-reduce:transition-none ${
        active ? "opacity-100 visible z-10" : "opacity-0 invisible z-0"
      }`}
      style={{ background: s.bg }}
    >
      <div
        className="absolute right-6 top-6 lg:right-10 lg:top-[30px] w-[110px] h-[80px] lg:w-[150px] lg:h-[110px] bg-[radial-gradient(rgba(255,255,255,0.5)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="hidden lg:block absolute left-[330px] bottom-6 w-[150px] h-[110px] bg-[radial-gradient(rgba(255,255,255,0.28)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none"
        aria-hidden="true"
      />

      {/* Teks */}
      <div className={`relative z-10 px-6 pt-8 sm:px-10 sm:pt-10 lg:absolute lg:left-14 lg:top-11 lg:p-0 ${s.image ? "lg:w-[calc(100%-580px)] xl:w-[560px]" : "lg:w-[580px]"}`}>
        <span className="inline-block rounded-full bg-[#FFC928] text-[#0A1240] text-[12.5px] lg:text-[13px] font-extrabold px-3.5 py-[7px]">{s.pill}</span>
        <h2 className={`mt-4 lg:mt-[18px] text-[27px] sm:text-[38px] font-extrabold leading-[1.06] tracking-[-0.04em] ${s.image ? "lg:text-[36px] line-clamp-3" : "lg:text-[42px]"}`}>
          {s.title[0]}
          {s.title[1] && <br />}
          {s.title[1]}
          {s.title[2] && <span className="whitespace-nowrap">{s.title[2]}</span>}
        </h2>
        {s.desc && <p className="mt-3 text-[15px] lg:text-[16px] text-white/85 max-w-[460px] leading-relaxed line-clamp-3">{s.desc}</p>}
        <Cta to={s.cta.to}>{s.cta.label}</Cta>
        {s.note && <p className="mt-3 text-[11.5px] text-white/65 max-w-[460px] leading-snug">{s.note}</p>}
      </div>

      {/* Visual kanan */}
      {s.image ? (
        <div className="relative mt-6 mx-6 sm:mx-10 lg:absolute lg:m-0 lg:right-12 lg:top-1/2 lg:-translate-y-1/2 lg:w-[440px]">
          <img
            src={s.image}
            alt=""
            loading={index === 0 ? "eager" : "lazy"}
            className="block w-full h-[180px] sm:h-[240px] lg:h-[300px] object-cover rounded-[20px] lg:rounded-[24px] border-4 border-white/20 shadow-[0_24px_50px_rgba(10,18,64,0.35)]"
          />
        </div>
      ) : s.photo && photoOk ? (
        <img
          onError={onPhotoError}
          src="/hero-a1.webp"
          alt=""
          width="992"
          height="781"
          loading={index === 0 ? "eager" : "lazy"}
          className="relative block mx-auto mt-2 -mb-12 h-[200px] sm:h-[280px] w-auto lg:absolute lg:mt-0 lg:mb-0 lg:right-[110px] lg:bottom-0 lg:h-[430px] pointer-events-none select-none"
        />
      ) : s.stack ? (
        <>
          {/* HP: versi ringkas supaya tinggi slide tidak berlebihan */}
          <ul className="sm:hidden relative mt-5 px-6 flex flex-wrap gap-2" aria-hidden="true">
            {s.stack.map((it) => (
              <li key={it.label} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/20 pl-1.5 pr-3 py-1.5 text-[12.5px] font-semibold">
                <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center">
                  <Svg name={it.icon} size={14} color={it.tone || "#001DF3"} width={2.2} />
                </span>
                {it.label}
              </li>
            ))}
          </ul>
          <div className="hidden sm:block relative mt-8 px-6 lg:absolute lg:mt-0 lg:px-0 lg:right-24 lg:top-1/2 lg:-translate-y-1/2">
            <IconStack items={s.stack} />
          </div>
        </>
      ) : null}

      {/* Keunggulan, versi desktop */}
      {s.chips && (
        <>
          <div className="hidden lg:block absolute right-[500px] top-[60px] z-10">
            <Chip icon={s.chips[0].icon} tone={s.chips[0].tone}>
              {s.chips[0].label}
            </Chip>
          </div>
          {s.chips[1] && (
            <div className="hidden lg:block absolute right-10 bottom-[60px] z-10">
              <Chip icon={s.chips[1].icon} tone={s.chips[1].tone}>
                {s.chips[1].label}
              </Chip>
            </div>
          )}
        </>
      )}
    </div>
  );
}


export default function HeroPromo({ home }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [photoOk, setPhotoOk] = useState(true);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  const touch = useRef(null);

  // Rumah baru (dijual) dengan harga termurah yang sedang tayang.
  const all = home ? [...(home.latest || []), ...(home.featured || []), ...(home.recommended || [])] : [];
  const fresh = all.filter((l) => l && l.offer_type !== "rent" && String(l.condition || "").toLowerCase() === "baru" && Number(l.price_from) > 0);
  const cheapest = fresh.reduce((m, l) => (!m || l.price_from < m ? l.price_from : m), 0);
  const monthly = cheapest ? monthlyInstallment(cheapest) : 0;
  const monthlyLabel = monthly ? `Rp${(Math.round(monthly / 1e5) / 10).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt/bln` : "";
  const verified = fresh.some((l) => l.verified);
  const site = useContent("home");
  const promos = promoSlides(site.promo_slides, all);

  const slides = [
    ...promos,
    {
      key: "rumah-baru",
      pill: verified ? "Developer terverifikasi" : "Rumah baru",
      title: monthlyLabel ? ["Rumah baru,", "cicilan mulai ", `${monthlyLabel}*`] : ["Rumah baru,", "langsung dari developer."],
      desc: "Listing langsung dari developer, dengan dokumen yang dicek tim Huniaja.",
      cta: { label: "Lihat rumah baru", to: "/cari-properti?condition=baru&sort=price_asc" },
      note: monthlyLabel
        ? `*Estimasi dari harga rumah baru termurah ${shortRupiah(cheapest)}: DP 20%, tenor 15 tahun, bunga 7,5% per tahun. Angka pasti mengikuti bank.`
        : "",
      photo: true,
      chips: [
        { icon: "shield", tone: "#19C24A", label: "Dokumen dicek" },
        { icon: "key", tone: "#001DF3", label: "Dipantau sampai serah terima" },
      ],
      bg: BLUE,
    },
    {
      key: "kpr",
      pill: "Simulasi & pengajuan KPR",
      title: ["Hitung cicilan,", "kami bantu urus KPR."],
      desc: "Simulasikan cicilan dari harga rumah, lalu tim Huniaja membantu menyiapkan dokumen dan pengajuan ke bank.",
      cta: { label: "Coba simulasi KPR", to: "/kpr" },
      stack: [
        { icon: "calc", label: "Simulasi cicilan" },
        { icon: "doc", label: "Cek kelengkapan dokumen", tone: "#19C24A" },
        { icon: "bank", label: "Pengajuan ke bank" },
      ],
      bg: BLUE_DEEP,
    },
    {
      key: "survei",
      pill: "Gratis",
      title: ["Survei lokasi gratis,", "lihat rumahnya langsung."],
      desc: "Pilih rumah yang Anda minati, lalu jadwalkan survei ke lokasi tanpa biaya bersama tim Huniaja.",
      cta: { label: "Jadwalkan survei", to: WA_URL("Halo Huniaja, saya ingin menjadwalkan survei lokasi gratis.") },
      stack: [
        { icon: "pin", label: "Pilih rumah & lokasi" },
        { icon: "calendar", label: "Atur jadwal survei", tone: "#19C24A" },
        { icon: "key", label: "Lihat unit langsung" },
      ],
      bg: BLUE,
    },
    {
      key: "pasang-iklan",
      pill: "Untuk pemilik rumah",
      title: ["Mau jual rumah?", "Pasang iklan sendiri."],
      desc: "Huniaja adalah tempat iklan, bukan perantara: tanpa komisi penjualan, dan calon pembeli menghubungi Anda langsung.",
      cta: { label: "Pasang iklan", to: "/pasang-iklan" },
      stack: [
        { icon: "megaphone", label: "Iklan tayang di Huniaja" },
        { icon: "phone", label: "Pembeli hubungi Anda", tone: "#19C24A" },
        { icon: "shield", label: "Data dicek sebelum tayang" },
      ],
      bg: BLUE_DEEP,
    },
    {
      key: "developer",
      pill: "Untuk developer",
      title: ["Tayangkan proyek Anda", "di Huniaja."],
      desc: "Kelola proyek, unit, dan prospek dalam satu tempat. Gratis mendaftar, diverifikasi tim Huniaja.",
      cta: { label: "Pelajari untuk developer", to: "/untuk-developer" },
      stack: [
        { icon: "building", label: "Proyek & unit" },
        { icon: "users", label: "Prospek pembeli", tone: "#19C24A" },
        { icon: "chart", label: "Pantau transaksi" },
      ],
      bg: BLUE,
    },
    {
      key: "mitra",
      pill: "Mitra Affiliate Huniaja",
      title: ["Rekomendasikan pembeli,", "belajar di Academy."],
      desc: "Gabung Mitra Affiliate Huniaja dan ikuti materi Akademi Huniaja untuk memahami properti dan KPR.",
      cta: { label: "Lihat Mitra Affiliate", to: "/untuk-agen" },
      stack: [
        { icon: "users", label: "Rekomendasikan pembeli" },
        { icon: "cap", label: "Materi Akademi", tone: "#19C24A" },
        { icon: "shield", label: "Diverifikasi tim Huniaja" },
      ],
      bg: BLUE_DEEP,
    },
  ];
  const n = slides.length;
  // Jumlah slide bisa berubah setelah konten promo termuat.
  useEffect(() => {
    if (i >= n) setI(0);
  }, [i, n]);

  const go = useCallback((to) => setI(((to % n) + n) % n), [n]);

  useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setStill(!!reduce);
  }, []);

  useEffect(() => {
    if (still || paused) return undefined;
    const t = setInterval(() => {
      if (!document.hidden) setI((x) => (x + 1) % n);
    }, SLIDE_MS);
    return () => clearInterval(t);
  }, [still, paused, n]);

  const onKey = (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(i - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      go(i + 1);
    }
  };
  const onTouchStart = (e) => {
    touch.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e) => {
    if (touch.current == null) return;
    const dx = e.changedTouches[0].clientX - touch.current;
    touch.current = null;
    if (Math.abs(dx) > 40) go(dx < 0 ? i + 1 : i - 1);
  };

  const submit = (e) => {
    e.preventDefault();
    const s = q.trim();
    navigate(s ? `/cari-properti?q=${encodeURIComponent(s)}` : "/cari-properti");
  };

  const arrow =
    "hidden md:flex absolute top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-white text-[#001DF3] items-center justify-center shadow-[0_10px_24px_rgba(10,18,64,0.16)] hover:bg-[#EEF1FF] transition";

  return (
    <section className="bg-[#F5F7FC] pt-6 lg:pt-14 pb-10 lg:pb-14 [overflow-x:clip]">
      <Container>
        <h1 className="sr-only">Huniaja, marketplace rumah baru dari developer terverifikasi</h1>
        <div
          className="relative"
          role="region"
          aria-roledescription="carousel"
          aria-label="Info utama Huniaja"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
          }}
          onKeyDown={onKey}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div className="grid" aria-live={paused || still ? "polite" : "off"}>
            {slides.map((s, idx) => (
              <Slide key={s.key} s={s} index={idx} total={n} active={idx === i} photoOk={photoOk} onPhotoError={() => setPhotoOk(false)} />
            ))}
          </div>

          {/* Panah: di area kosong kiri/kanan banner pada layar lebar */}
          <button type="button" onClick={() => go(i - 1)} aria-label="Slide sebelumnya" className={`${arrow} left-3 min-[1400px]:-left-[76px]`}>
            <Svg name="arrowL" size={22} width={2.4} />
          </button>
          <button type="button" onClick={() => go(i + 1)} aria-label="Slide berikutnya" className={`${arrow} right-3 min-[1400px]:-right-[76px]`}>
            <Svg name="arrowR" size={22} width={2.4} />
          </button>
        </div>

        {/* Kolom cari, tetap di bawah carousel */}
        <form
          onSubmit={submit}
          role="search"
          className="relative z-30 -mt-7 lg:-mt-[30px] mx-3 sm:mx-auto sm:max-w-[760px] flex items-center gap-2 rounded-full bg-white pl-4 sm:pl-5 pr-1.5 py-1.5 shadow-[0_18px_40px_rgba(10,18,64,0.16)] focus-within:ring-2 focus-within:ring-[#001DF3]/30"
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

        {/* Titik slide */}
        <div className="mt-5 flex justify-center gap-2" role="group" aria-label="Pilih slide">
          {slides.map((s, idx) => (
            <button
              key={s.key}
              type="button"
              onClick={() => go(idx)}
              aria-label={`Slide ${idx + 1}: ${s.pill}`}
              aria-current={idx === i ? "true" : undefined}
              className={`h-2.5 rounded-full transition-all ${idx === i ? "w-7 bg-[#001DF3]" : "w-2.5 bg-[#C9D1EE] hover:bg-[#9AA8E0]"}`}
            />
          ))}
        </div>
      </Container>
    </section>
  );
}
