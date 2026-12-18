import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search, MapPin, ShieldCheck, FileLock2, History, Tag, Wallet, BadgeCheck, Building2, Users, Home as HomeIcon,
  ChevronDown, ArrowUpRight, Check, Store, Trees, Warehouse, Hotel, Briefcase, LandPlot, LayoutGrid,
  Heart, CalendarCheck, LineChart, Link2, Megaphone, ClipboardList, Route, KeyRound, ArrowRight,
} from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import MarketCard, { useFavorites } from "../../components/market/MarketCard";
import { CompareBar } from "./ProjectsPage";
import { userApi, fileUrl, shortRupiah, rememberRef } from "../../lib/market";
import { useSeo, SITE_URL } from "../../lib/seo";
import { LOGO_BLUE } from "../../mock";
import { Heading, CtaPrimary, CtaLink } from "../../components/market/Brand";
import HjSelect from "../../components/HjSelect";

/* Beranda marketplace Huniaja, mengikuti gaya patnerku.com (latar titik, judul tebal dengan aksen biru,
   chip judul bagian, panel gelap bergradasi) dengan warna Huniaja.
   Semua kartu, angka, lokasi, dan developer diambil dari database (/api/market/home, /api/search, /api/meta).
   Bagian yang datanya kosong tidak ditampilkan. */

const PRICE_STEPS = [300e6, 500e6, 750e6, 1e9, 1.5e9, 2e9, 3e9, 5e9, 10e9];

const CAT_ICON = {
  rumah: HomeIcon, apartemen: Building2, ruko: Store, tanah: LandPlot, kavling: LandPlot, villa: Trees,
  gudang: Warehouse, pabrik: Warehouse, kantor: Briefcase, kost: Hotel, kos: Hotel, hotel: Hotel,
};
const catIcon = (slug = "") => CAT_ICON[Object.keys(CAT_ICON).find((k) => slug.includes(k))] || LayoutGrid;

const STEPS = [
  { who: "Pembeli", title: "Temukan", desc: "Cari properti berdasarkan lokasi, jenis, harga, luas, dan jumlah kamar. Simpan dan bandingkan yang Anda suka." },
  { who: "Pembeli dan agen", title: "Hubungkan", desc: "Tanya developer atau agen langsung dari halaman properti, atau jadwalkan survei lokasi." },
  { who: "Pembeli dan developer", title: "Transaksikan", desc: "Booking unit yang masih tersedia. Unit langsung dikunci agar tidak dipesan orang lain." },
  { who: "Semua pihak", title: "Pantau", desc: "Ikuti setiap tahap, dari verifikasi pembayaran, KPR, dokumen, akad, sampai serah terima kunci." },
];

// Tahapan transaksi diringkas jadi lima langkah untuk dibaca pembeli.
const PHASES = [
  { Icon: CalendarCheck, title: "Booking", desc: "Unit dikunci untuk Anda" },
  { Icon: Wallet, title: "Pembayaran", desc: "Booking fee diverifikasi" },
  { Icon: LineChart, title: "Pembiayaan", desc: "KPR atau cash" },
  { Icon: FileLock2, title: "Dokumen & legal", desc: "Berkas dan PPJB" },
  { Icon: KeyRound, title: "Serah terima", desc: "Akad, lalu terima kunci" },
];

// Langkah aktif berpindah otomatis, kecuali pengguna mematikan animasi.
function PhaseTrack() {
  const [active, setActive] = useState(0);
  useEffect(() => {
    const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) return undefined;
    const t = setInterval(() => setActive((i) => (i + 1) % PHASES.length), 2200);
    return () => clearInterval(t);
  }, []);
  const pct = (active / (PHASES.length - 1)) * 100;
  return (
    <div className="relative mt-12 md:mt-16">
      {/* Garis progres: mendatar di desktop, menurun di HP */}
      <div className="hidden md:block absolute left-[10%] right-[10%] top-7 h-[3px] rounded-full bg-white/10" aria-hidden="true">
        <div className="h-full rounded-full bg-gradient-to-r from-[#001DF3] via-[#4D6BFF] to-[#00B512] transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
      </div>
      <div className="md:hidden absolute left-7 top-7 bottom-7 w-[3px] rounded-full bg-white/10" aria-hidden="true">
        <div className="w-full rounded-full bg-gradient-to-b from-[#001DF3] via-[#4D6BFF] to-[#00B512] transition-[height] duration-700 ease-out" style={{ height: `${pct}%` }} />
      </div>
      <ol className="relative grid grid-cols-1 md:grid-cols-5 gap-6 md:gap-3">
        {PHASES.map((ph, i) => {
          const done = i < active;
          const on = i === active;
          const last = i === PHASES.length - 1;
          return (
            <li key={ph.title} className="flex md:flex-col items-center gap-4 md:gap-0 md:text-center">
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-current={on ? "step" : undefined}
                aria-label={`Langkah ${i + 1}: ${ph.title}`}
                className="relative shrink-0 w-14 h-14 rounded-2xl inline-flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
              >
                {on && <span className={`absolute inset-0 rounded-2xl motion-safe:animate-ping ${last ? "bg-[#00B512]/40" : "bg-[#001DF3]/50"}`} aria-hidden="true" />}
                <span
                  className={`relative w-14 h-14 rounded-2xl inline-flex items-center justify-center border transition-all duration-500 ${
                    on
                      ? `${last ? "bg-[#00B512] shadow-[0_0_32px_rgba(0,181,18,0.7)]" : "bg-[#001DF3] shadow-[0_0_32px_rgba(0,29,243,0.9)]"} border-transparent text-white scale-110`
                      : done
                        ? "bg-[#1B2A8F] border-[#4D6BFF]/40 text-white"
                        : "bg-[#0E1540] border-white/10 text-white/50"
                  }`}
                >
                  <ph.Icon className="w-6 h-6" aria-hidden="true" />
                </span>
              </button>
              <div className="md:mt-5">
                <h3 className={`text-[16px] font-bold transition-colors duration-500 ${on || done ? "text-white" : "text-white/60"}`}>{ph.title}</h3>
                <p className={`mt-1 text-[13.5px] transition-colors duration-500 ${on ? "text-[#AFC0FF]" : "text-white/45"}`}>{ph.desc}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const ROLES = [
  {
    key: "buyer", label: "Pembeli", Icon: HomeIcon, tag: "Untuk pembeli rumah",
    title: "Cari dengan tenang,", accent: "pantau sampai terima kunci.",
    desc: "Bandingkan proyek dari developer terverifikasi, booking unit yang masih tersedia, lalu lihat setiap tahap transaksi dari HP.",
    chips: ["Cari dan filter", "Simpan dan bandingkan", "Booking online", "Status transaksi"],
    cta: { to: "/cari-properti", label: "Mulai cari properti" }, alt: { to: "/login?daftar=buyer", label: "Daftar sebagai pembeli" },
    menu: [
      { Icon: Search, t: "Cari properti", d: "Filter lokasi, harga, luas, dan kamar" },
      { Icon: Heart, t: "Favorit dan perbandingan", d: "Hingga 3 proyek berdampingan" },
      { Icon: CalendarCheck, t: "Booking unit", d: "Unit langsung dikunci untuk Anda" },
      { Icon: Route, t: "Lacak transaksi", d: "Tahap, tagihan, dan dokumen" },
    ],
  },
  {
    key: "agent", label: "Agen", Icon: Users, tag: "Untuk agen properti",
    title: "Pasarkan proyek resmi,", accent: "komisi tercatat rapi.",
    desc: "Ambil proyek dari katalog dengan harga langsung dari developer, bagikan link referral, dan kelola prospek sampai booking.",
    chips: ["Katalog harga resmi", "Link referral", "Prospek dan booking", "Komisi"],
    cta: { to: "/untuk-agen", label: "Pelajari untuk agen" }, alt: { to: "/login?daftar=agent", label: "Daftar sebagai agen" },
    menu: [
      { Icon: ClipboardList, t: "Katalog proyek", d: "Harga dan stok dari developer" },
      { Icon: Megaphone, t: "Daftar pemasaran", d: "Materi promosi dan brosur" },
      { Icon: Link2, t: "Link referral", d: "Klik dan prospek tercatat" },
      { Icon: Wallet, t: "Komisi", d: "Status komisi tiap transaksi" },
    ],
  },
  {
    key: "developer", label: "Developer", Icon: Building2, tag: "Untuk developer",
    title: "Kelola proyek dan unit,", accent: "dari satu dashboard.",
    desc: "Pasang proyek, atur harga dan status unit, terima prospek dan booking, lalu baca performa penjualan setiap proyek.",
    chips: ["Proyek dan unit", "Riwayat harga", "Prospek dan booking", "Laporan performa"],
    cta: { to: "/untuk-developer", label: "Pelajari untuk developer" }, alt: { to: "/login?daftar=developer", label: "Daftar sebagai developer" },
    menu: [
      { Icon: Building2, t: "Proyek dan unit", d: "Foto, legalitas, tipe, dan harga" },
      { Icon: History, t: "Riwayat unit", d: "Perubahan harga dan status tercatat" },
      { Icon: Users, t: "Prospek dan agen", d: "Siapa yang memasarkan proyek Anda" },
      { Icon: LineChart, t: "Statistik proyek", d: "Dilihat, prospek, dan booking" },
    ],
  },
];

const TRUST = [
  { Icon: ShieldCheck, title: "Developer diverifikasi", desc: "Akun developer diperiksa tim Huniaja sebelum bisa memasang proyek." },
  { Icon: BadgeCheck, title: "Listing diperiksa sebelum tayang", desc: "Proyek harus lengkap: foto, lokasi, kategori, legalitas, dan unit berharga, lalu disetujui admin." },
  { Icon: Tag, title: "Harga dan stok dari developer", desc: "Harga dan status unit hanya bisa diubah developer pemilik proyek. Agen tidak bisa mengubahnya." },
  { Icon: FileLock2, title: "Dokumen pribadi terlindungi", desc: "KTP dan dokumen transaksi hanya bisa dibuka pihak yang berwenang. Setiap akses dicatat." },
  { Icon: History, title: "Riwayat tercatat", desc: "Perubahan harga, status unit, dan tahap transaksi disimpan lengkap dengan waktu dan pelakunya." },
  { Icon: Wallet, title: "Dana tidak dipegang Huniaja", desc: "Pembayaran langsung ke developer. Huniaja mencatat tagihan, bukti bayar, dan status verifikasinya." },
];

const JOIN_STEPS = [
  { when: "Langkah 1", what: "Daftar akun sebagai developer atau agen" },
  { when: "Langkah 2", what: "Lengkapi profil, lalu diverifikasi tim Huniaja" },
  { when: "Langkah 3", what: "Pasang proyek, atau pilih proyek untuk dipasarkan" },
  { when: "Langkah 4", what: "Terima prospek dan pantau booking serta komisi" },
];

const FAQ = [
  {
    q: "Apa itu Huniaja?",
    a: "Huniaja adalah marketplace properti yang mempertemukan pembeli, agen, dan developer. Selain mencari properti, Anda bisa booking unit dan memantau proses transaksi sampai serah terima dari satu dashboard.",
  },
  {
    q: "Apakah mencari properti di Huniaja dikenakan biaya?",
    a: "Tidak. Mencari, menyimpan, membandingkan, dan menghubungi developer atau agen tidak dipungut biaya oleh Huniaja.",
  },
  {
    q: "Bagaimana Huniaja memeriksa listing?",
    a: "Akun developer diverifikasi tim Huniaja. Proyek baru tampil setelah memenuhi syarat tayang (foto, lokasi, kategori, legalitas, dan minimal satu unit berharga) dan disetujui admin. Listing yang dilaporkan bermasalah bisa dinonaktifkan.",
  },
  {
    q: "Apakah harga dan ketersediaan unit selalu terbaru?",
    a: "Harga dan status unit dikelola langsung oleh developer. Status unit berubah otomatis ketika booking dibuat, dikonfirmasi, atau dibatalkan, dan setiap perubahan tercatat.",
  },
  {
    q: "Bagaimana cara booking unit?",
    a: "Masuk atau daftar, buka halaman proyek, pilih unit yang tersedia, lalu ajukan booking. Unit langsung ditandai dipesan sehingga tidak bisa dibooking orang lain, kemudian developer mengonfirmasi.",
  },
  {
    q: "Apakah Huniaja menerima atau menyimpan uang saya?",
    a: "Tidak. Pembayaran dilakukan langsung ke developer sesuai tagihan. Huniaja mencatat tagihan, bukti bayar, dan status verifikasinya agar semua pihak melihat data yang sama.",
  },
  {
    q: "Apakah Huniaja menggantikan bank, notaris, atau PPAT?",
    a: "Tidak. Persetujuan KPR tetap wewenang bank, sedangkan akta dan AJB tetap dibuat notaris atau PPAT. Huniaja membantu mencatat dan memantau prosesnya.",
  },
  {
    q: "Siapa yang bisa melihat dokumen saya?",
    a: "Dokumen pribadi seperti KTP hanya bisa dibuka oleh Anda, developer pada transaksi tersebut, dan admin Huniaja. Agen tidak dapat membuka KTP pembeli. Setiap unduhan dokumen tercatat.",
  },
  {
    q: "Bagaimana developer dan agen bergabung?",
    a: "Daftar akun sesuai peran lalu lengkapi profil. Setelah diverifikasi tim Huniaja, developer bisa memasang proyek dan unit, sedangkan agen bisa memasarkan proyek dengan link referral serta memantau prospek dan komisi.",
  },
];

/* Pencarian hero: tab jenis properti, kapsul putih dengan kolom ketik bebas, dan tautan kota populer. */
const Ms = ({ name, className = "", fill = false }) => (
  <span className={`ms ${fill ? "ms-fill" : ""} ${className}`} aria-hidden="true">{name}</span>
);

const CAT_SYMBOL = {
  rumah: "home", tanah: "landscape", apartemen: "apartment", ruko: "storefront", rukan: "business_center",
  villa: "villa", gudang: "warehouse", komersial: "store", lainnya: "category",
};

const pillSelect =
  "h-12 w-full sm:w-auto sm:min-w-[170px] px-4 rounded-full text-[14px] font-semibold text-[#101828] hover:bg-[#F3F5FA] transition";

function HeroSearch({ cities, categories }) {
  const navigate = useNavigate();
  const [f, setF] = useState({ q: "", city: "", category: "", price_max: "" });
  const set = (k) => (e) => setF((cur) => ({ ...cur, [k]: e.target.value }));
  const submit = (e) => {
    e.preventDefault();
    const qs = new URLSearchParams(Object.entries(f).map(([k, v]) => [k, String(v).trim()]).filter(([, v]) => v));
    navigate(`/cari-properti${qs.toString() ? `?${qs}` : ""}`);
  };
  const tabs = [{ slug: "", name: "Semua" }].concat(categories.filter((c) => c.count > 0));
  const popular = cities.slice(0, 4);

  return (
    <form id="cari" onSubmit={submit} role="search" aria-label="Cari properti" className="scroll-mt-28">
      {/* Tab jenis properti */}
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Jenis properti">
        {tabs.map((c) => {
          const on = f.category === c.slug;
          return (
            <button
              key={c.slug || "all"}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setF((cur) => ({ ...cur, category: c.slug }))}
              className={`h-10 pl-3 pr-4 rounded-full inline-flex items-center gap-2 text-[13.5px] font-semibold transition ${
                on ? "bg-white text-[#060A1F] shadow-[0_10px_30px_-10px_rgba(255,255,255,0.5)]" : "bg-white/[0.06] text-white/70 border border-white/10 hover:bg-white/[0.12] hover:text-white"
              }`}
            >
              <Ms name={c.slug ? CAT_SYMBOL[c.slug] || "home_work" : "apps"} fill={on} className={`text-[18px] ${on ? "text-[#001DF3]" : ""}`} />
              {c.name}
            </button>
          );
        })}
      </div>

      {/* Kapsul pencarian */}
      <div className="relative mt-4">
        <div className="absolute -inset-1 rounded-[30px] bg-gradient-to-r from-[#4D6BFF]/40 via-[#001DF3]/20 to-[#00B512]/30 blur-xl opacity-70" aria-hidden="true" />
        <div className="relative rounded-[26px] sm:rounded-full bg-white p-2 flex flex-col sm:flex-row sm:items-center gap-1 shadow-[0_30px_80px_-30px_rgba(0,29,243,0.7)]">
          <label className="flex-1 min-w-0 flex items-center gap-3 h-12 pl-4 pr-2 rounded-full focus-within:bg-[#F3F5FA] transition">
            <Ms name="search" className="text-[22px] text-[#001DF3]" />
            <span className="sr-only">Kata kunci</span>
            <input
              type="text"
              value={f.q}
              onChange={set("q")}
              placeholder="Cari kota, kawasan, atau nama proyek"
              className="w-full min-w-0 bg-transparent outline-none text-[15px] text-[#101828] placeholder:text-slate-400"
            />
          </label>
          <span className="hidden sm:block w-px h-8 bg-slate-200" aria-hidden="true" />
          <HjSelect id="hs-city" icon="location_on" aria-label="Lokasi" value={f.city} onChange={set("city")} className={pillSelect}>
            <option value="">Semua lokasi</option>
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </HjSelect>
          <span className="hidden sm:block w-px h-8 bg-slate-200" aria-hidden="true" />
          <HjSelect id="hs-max" icon="payments" aria-label="Harga maksimal" value={f.price_max} onChange={set("price_max")} className={pillSelect}>
            <option value="">Harga berapa saja</option>
            {PRICE_STEPS.map((v) => (
              <option key={v} value={v}>Sampai {shortRupiah(v)}</option>
            ))}
          </HjSelect>
          <button
            type="submit"
            className="group sm:ml-1 h-12 sm:h-14 sm:w-14 px-6 sm:px-0 rounded-full bg-[#001DF3] text-white inline-flex items-center justify-center gap-2 font-semibold shadow-[0_12px_30px_-8px_rgba(0,29,243,0.8)] hover:bg-[#0017C4] transition"
            aria-label="Cari properti"
          >
            <Ms name="search" className="text-[24px] transition-transform group-hover:scale-110" />
            <span className="sm:hidden">Cari properti</span>
          </button>
        </div>
      </div>

      {/* Kota populer */}
      {popular.length > 0 && (
        <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px] text-white/50">
          <span>Populer:</span>
          {popular.map((c) => (
            <Link key={c.slug} to={`/cari-properti/lokasi/${c.slug}`} className="inline-flex items-center gap-1 text-white/80 hover:text-white underline-offset-4 hover:underline">
              <Ms name="location_on" className="text-[16px] text-[#8FA0FF]" />
              {c.name}
            </Link>
          ))}
        </p>
      )}
    </form>
  );
}
/* Hero: foto listing nyata di dalam bingkai lengkung, seperti jendela arsitektur. */
const SLIDE_MS = 6000;

function HeroStage({ slides, totals, cities, categories }) {
  const [i, setI] = useState(0);
  const [still, setStill] = useState(false);
  useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setStill(!!reduce);
    if (reduce || slides.length < 2) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % slides.length), SLIDE_MS);
    return () => clearInterval(t);
  }, [slides.length]);
  const cur = slides[i] || null;
  const pad = (n) => String(n).padStart(2, "0");

  return (
    <section className="relative z-20 isolate [overflow-x:clip] bg-[#050817] text-white">
      {/* Cahaya lembut dan garis arsitektur tipis */}
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute right-[-10%] top-[-20%] w-[780px] h-[780px] rounded-full bg-[#001DF3]/35 blur-[140px]" />
        <div className="absolute left-[-15%] bottom-[-30%] w-[560px] h-[560px] rounded-full bg-[#00B512]/10 blur-[140px]" />
        <div className="absolute inset-0 opacity-[0.07] bg-[linear-gradient(to_right,#fff_1px,transparent_1px)] bg-[size:120px_100%]" />
      </div>

      <Container className="relative pt-14 pb-16 md:pt-20 md:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-12 lg:gap-16 items-center">
          {/* Teks */}
          <div>
            <p className="inline-flex items-center gap-3 text-[13px] text-white/60">
              <span className="w-10 h-px bg-white/40" aria-hidden="true" />
              {totals && totals.listings ? `${totals.listings} listing aktif di ${totals.cities} kota` : "Marketplace properti terverifikasi"}
            </p>
            <h1 className="mt-6 text-[40px] sm:text-[56px] xl:text-[68px] hj-display leading-[1.02]">
              <span className="block font-bold">Temukan Properti Impian,</span>
              <span className="block font-normal text-white/55">Kelola Transaksi dalam Satu Platform.</span>
            </h1>
            <p className="mt-7 max-w-md text-[16px] md:text-[17px] text-white/60 leading-relaxed">
              Properti dari developer terverifikasi, harga dan stok langsung dari sumbernya, dipantau sampai serah terima kunci.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <CtaPrimary to="/cari-properti">Cari Properti</CtaPrimary>
              <Link to="/untuk-developer" className="h-12 px-3 text-[15px] font-semibold text-white/85 inline-flex items-center gap-2 hover:text-white group">
                Daftarkan Properti
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Bingkai lengkung */}
          {cur ? (
            <div className="relative mx-auto w-full max-w-[420px] lg:max-w-none">
              <div className="absolute -inset-3 md:-inset-4 rounded-t-[999px] rounded-b-[36px] border border-white/15" aria-hidden="true" />
              <div className="absolute -inset-7 md:-inset-8 rounded-t-[999px] rounded-b-[44px] border border-white/[0.06]" aria-hidden="true" />
              <Link to={cur.url} aria-label={`Lihat ${cur.title}`} className="relative block aspect-[4/5] rounded-t-[999px] rounded-b-[28px] overflow-hidden bg-white/5">
                {slides.map((s, n) => (
                  <img
                    key={s.id}
                    src={fileUrl(s.image)}
                    alt=""
                    loading={n === 0 ? "eager" : "lazy"}
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[1600ms] ease-out ${n === i ? "opacity-100 hj-kenburns" : "opacity-0"}`}
                  />
                ))}
                <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#050817]/90 to-transparent" aria-hidden="true" />
                <span key={cur.id} className="absolute left-6 right-6 bottom-6 flex items-end justify-between gap-4 motion-safe:animate-[hj-rise_0.7s_ease-out]">
                  <span className="min-w-0">
                    <span className="block text-[12px] text-white/60 inline-flex items-center gap-1"><MapPin className="w-3 h-3" aria-hidden="true" />{cur.city || cur.location}</span>
                    <span className="block mt-1 text-[20px] font-semibold leading-tight truncate">{cur.title}</span>
                  </span>
                  {cur.price_from > 0 && (
                    <span className="shrink-0 text-right">
                      <span className="block text-[11px] text-white/55">Mulai</span>
                      <span className="block text-[18px] font-bold tabular-nums">{shortRupiah(cur.price_from)}</span>
                    </span>
                  )}
                </span>
              </Link>

              {/* Penghitung foto */}
              {slides.length > 1 && (
                <div className="absolute -right-2 md:-right-12 top-1/2 -translate-y-1/2 hidden sm:flex flex-col items-center gap-3">
                  <span className="text-[12px] tabular-nums text-white/80">{pad(i + 1)}</span>
                  <div className="flex flex-col gap-1.5" role="tablist" aria-label="Foto listing">
                    {slides.map((s, n) => (
                      <button
                        key={s.id}
                        type="button"
                        role="tab"
                        aria-selected={n === i}
                        aria-label={`Tampilkan ${s.title}`}
                        onClick={() => setI(n)}
                        className="w-5 h-6 flex justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded"
                      >
                        <span className="relative block w-[2px] h-full rounded-full bg-white/20 overflow-hidden">
                          {n < i && <span className="absolute inset-0 bg-white/70" />}
                          {n === i && (
                            <span
                              key={`fill-${i}`}
                              className="absolute inset-x-0 top-0 bg-white"
                              style={still ? { height: "100%" } : { animation: `hj-fill-y ${SLIDE_MS}ms linear forwards` }}
                            />
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                  <span className="text-[12px] tabular-nums text-white/40">{pad(slides.length)}</span>
                </div>
              )}

              {/* Kartu developer terverifikasi (hanya bila listing memang terverifikasi) */}
              {cur.verified && (
              <div className="absolute -left-4 md:-left-10 top-[18%] hidden sm:flex items-center gap-3 rounded-2xl border border-white/15 bg-[#0B1233]/70 backdrop-blur-xl px-4 py-3 shadow-[0_20px_40px_-20px_rgba(0,0,0,0.7)]">
                <BadgeCheck className="w-5 h-5 text-[#4ADE5C]" aria-hidden="true" />
                <span className="text-[12.5px] leading-tight">
                  <span className="block font-semibold">{cur.by || "Developer"}</span>
                  <span className="block text-white/55">Listing terverifikasi</span>
                </span>
              </div>
              )}
            </div>
          ) : (
            <div className="hidden lg:block aspect-[4/5] rounded-t-[999px] rounded-b-[28px] border border-white/10 bg-white/[0.03]" aria-hidden="true" />
          )}
        </div>
        <div className="relative z-30 mt-12 lg:mt-14">
          <HeroSearch cities={cities} categories={categories} />
        </div>
      </Container>
    </section>
  );
}

/* Peta abstrak beranimasi untuk kartu kota: garis kontur, jalan, titik listing, dan pin berdenyut.
   Polanya unik per kota (diturunkan dari slug), tanpa foto. */
const seeded = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let x = h;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
};

function CityMap({ seed, count }) {
  const rnd = seeded(seed || "kota");
  const cx = 250 + (rnd() - 0.5) * 120;
  const cy = 170 + (rnd() - 0.5) * 70;
  const phases = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28];
  const contours = [1, 2, 3, 4, 5, 6, 7].map((k) => {
    const base = 26 + k * 30;
    const pts = [];
    for (let s = 0; s < 64; s++) {
      const a = (s / 64) * Math.PI * 2;
      const r = base * (1 + 0.16 * Math.sin(a * 2 + phases[0] + k * 0.3) + 0.08 * Math.sin(a * 3 + phases[1]) + 0.05 * Math.sin(a * 5 + phases[2] - k * 0.2));
      pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * 0.78 * Math.sin(a)).toFixed(1)}`);
    }
    return `M${pts.join("L")}Z`;
  });
  const roads = [0, 1, 2, 3, 4].map(() => {
    const a = rnd() * Math.PI;
    const ox = cx + (rnd() - 0.5) * 260;
    const oy = cy + (rnd() - 0.5) * 160;
    const dx = Math.cos(a) * 520;
    const dy = Math.sin(a) * 520;
    return `M${(ox - dx).toFixed(0)},${(oy - dy).toFixed(0)}L${(ox + dx).toFixed(0)},${(oy + dy).toFixed(0)}`;
  });
  const n = Math.max(1, Math.min(count || 1, 30));
  const dots = Array.from({ length: n }, (_, i) => {
    const a = rnd() * Math.PI * 2;
    const r = 34 + rnd() * 120;
    return { x: cx + r * Math.cos(a), y: cy + r * 0.7 * Math.sin(a), d: (i * 0.37) % 3.2, s: 2 + rnd() * 1.6 };
  });
  const gid = `g-${(seed || "k").replace(/[^a-z0-9]/gi, "")}`;
  return (
    <svg viewBox="0 0 500 340" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 -z-10 w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id={`${gid}-glow`} cx={cx / 500} cy={cy / 340} r="0.6">
          <stop offset="0" stopColor="#2A45FF" stopOpacity="0.55" />
          <stop offset="0.55" stopColor="#001DF3" stopOpacity="0.12" />
          <stop offset="1" stopColor="#050817" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${gid}-dot`}>
          <stop offset="0" stopColor="#B9C6FF" />
          <stop offset="1" stopColor="#4D6BFF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="500" height="340" fill="#060A1F" />
      <rect width="500" height="340" fill={`url(#${gid}-glow)`} className="motion-safe:animate-[hj-breathe_7s_ease-in-out_infinite]" style={{ transformOrigin: `${cx}px ${cy}px` }} />
      <g stroke="#FFFFFF" strokeOpacity="0.06" strokeWidth="1">
        {roads.map((d, i) => <path key={i} d={d} strokeDasharray={i % 2 ? "2 6" : undefined} />)}
      </g>
      <g fill="none" stroke="#8FA0FF" strokeWidth="1" className="motion-safe:animate-[hj-spin_90s_linear_infinite]" style={{ transformOrigin: `${cx}px ${cy}px` }}>
        {contours.map((d, i) => <path key={i} d={d} strokeOpacity={0.22 - i * 0.025} />)}
      </g>
      {dots.map((p, i) => (
        <g key={i} className="motion-safe:animate-[hj-twinkle_3.2s_ease-in-out_infinite]" style={{ animationDelay: `${p.d}s` }}>
          <circle cx={p.x} cy={p.y} r={p.s * 4} fill={`url(#${gid}-dot)`} opacity="0.5" />
          <circle cx={p.x} cy={p.y} r={p.s} fill="#DDE4FF" />
        </g>
      ))}
      <circle cx={cx} cy={cy} r="10" fill="none" stroke="#4ADE5C" strokeWidth="1.5" className="motion-safe:animate-[hj-radar_2.8s_ease-out_infinite]" style={{ transformOrigin: `${cx}px ${cy}px` }} />
      <circle cx={cx} cy={cy} r="10" fill="none" stroke="#4ADE5C" strokeWidth="1.5" className="motion-safe:animate-[hj-radar_2.8s_ease-out_infinite]" style={{ transformOrigin: `${cx}px ${cy}px`, animationDelay: "1.4s" }} />
      <circle cx={cx} cy={cy} r="6" fill="#00B512" stroke="#FFFFFF" strokeWidth="2" />
    </svg>
  );
}
/* Etalase listing: kartu potret penuh foto dengan panel kaca, digeser dalam carousel. */
function ShowcaseCard({ l, fav, onFav }) {
  // Nilai spesifikasi bisa angka atau rentang [min, max]; angka 0 berarti belum diisi.
  const range = (v, unit = "") => {
    const arr = (Array.isArray(v) ? v : [v]).map(Number).filter((n) => n > 0);
    if (!arr.length) return null;
    const lo = Math.min(...arr);
    const hi = Math.max(...arr);
    return `${lo === hi ? lo : `${lo}–${hi}`}${unit}`;
  };
  const specs = [
    { i: "bed", v: range(l.kt), t: "kamar tidur" },
    { i: "bathtub", v: range(l.km), t: "kamar mandi" },
    { i: "landscape", v: range(l.lt, " m²"), t: "luas tanah" },
    { i: "square_foot", v: range(l.lb, " m²"), t: "luas bangunan" },
  ].filter((s) => s.v);
  return (
    <article className="group relative isolate h-full overflow-hidden rounded-[28px] bg-[#060A1F] shadow-[0_30px_60px_-30px_rgba(16,24,40,0.6)]">
      {l.image && (
        <img
          src={fileUrl(l.image)}
          alt=""
          loading="lazy"
          className="absolute inset-0 -z-10 w-full h-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.07]"
        />
      )}
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-[#050817] via-[#050817]/30 to-[#050817]/10" aria-hidden="true" />

      <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-2">
        <span className="flex flex-wrap gap-1.5">
          <span className="rounded-full bg-white/90 px-3 py-1 text-[11.5px] font-semibold text-[#101828]">{l.kind === "project" ? "Proyek baru" : l.condition === "second" ? "Second" : "Dijual, baru"}</span>
          {l.verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#050817]/50 backdrop-blur-md border border-white/15 px-2.5 py-1 text-[11.5px] font-semibold text-white">
              <Ms name="verified" fill className="text-[14px] text-[#4ADE5C]" />
              Terverifikasi
            </span>
          )}
        </span>
        {onFav && (
          <button
            type="button"
            onClick={() => onFav(l)}
            aria-pressed={fav}
            aria-label={fav ? `Hapus ${l.title} dari favorit` : `Simpan ${l.title} ke favorit`}
            className="relative z-10 w-10 h-10 shrink-0 rounded-full bg-[#050817]/45 backdrop-blur-md border border-white/20 text-white inline-flex items-center justify-center hover:bg-white hover:text-[#E0245E] transition"
          >
            <Ms name="favorite" fill={fav} className={`text-[20px] ${fav ? "text-[#FF4D7A]" : ""}`} />
          </button>
        )}
      </div>

      <div className="absolute inset-x-3 bottom-3 rounded-[22px] border border-white/15 bg-white/[0.08] backdrop-blur-xl p-4 text-white transition-transform duration-500 group-hover:-translate-y-1">
        <p className="text-[12px] text-white/60">{l.kind === "project" ? "Mulai dari" : "Harga"}</p>
        <p className="text-[24px] font-bold leading-tight tabular-nums">{l.price_from > 0 ? shortRupiah(l.price_from) : "Hubungi agen"}</p>
        <h3 className="mt-2 text-[16px] font-semibold leading-snug line-clamp-1">
          <Link to={l.url} className="after:absolute after:inset-0 focus:outline-none">{l.title}</Link>
        </h3>
        <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-white/60 truncate">
          <Ms name="location_on" className="text-[15px]" />
          <span className="truncate">{l.location || l.city}</span>
        </p>
        {specs.length > 0 && (
          <ul className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-white/85">
            {specs.map((s) => (
              <li key={s.t} className="inline-flex items-center gap-1.5" title={s.t}>
                <Ms name={s.i} className="text-[17px] text-[#AFC0FF]" />
                {s.v}
                <span className="sr-only">{s.t}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}

function Showcase({ items, favs }) {
  const track = React.useRef(null);
  const [prog, setProg] = useState(0);
  const onScroll = () => {
    const el = track.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setProg(max > 0 ? el.scrollLeft / max : 1);
  };
  useEffect(() => { onScroll(); }, [items.length]);
  const go = (dir) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector("li");
    const step = card ? card.getBoundingClientRect().width + 20 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const btn = "w-12 h-12 rounded-full border border-slate-300 bg-white text-[#101828] inline-flex items-center justify-center hover:bg-[#101828] hover:text-white hover:border-[#101828] transition disabled:opacity-30 disabled:pointer-events-none";
  return (
    <div className="mt-10">
      <ul
        ref={track}
        onScroll={onScroll}
        className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2 -mx-5 px-5 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="Listing pilihan"
      >
        {items.map((l) => (
          <li key={l.id} className="snap-start shrink-0 w-[80%] sm:w-[46%] lg:w-[calc((100%-40px)/3)] xl:w-[calc((100%-60px)/4)] aspect-[3/4]">
            <ShowcaseCard l={l} fav={favs.ids.has(l.id)} onFav={favs.toggle} />
          </li>
        ))}
      </ul>
      <div className="mt-8 flex items-center gap-6">
        <div className="flex-1 h-[3px] rounded-full bg-slate-200 overflow-hidden" aria-hidden="true">
          <div className="h-full rounded-full bg-[#001DF3] transition-[width] duration-300" style={{ width: `${Math.max(12, prog * 100)}%` }} />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => go(-1)} disabled={prog <= 0.001} className={btn} aria-label="Listing sebelumnya">
            <Ms name="arrow_back" className="text-[22px]" />
          </button>
          <button type="button" onClick={() => go(1)} disabled={prog >= 0.999} className={btn} aria-label="Listing berikutnya">
            <Ms name="arrow_forward" className="text-[22px]" />
          </button>
        </div>
      </div>
    </div>
  );
}
export default function MarketHome() {
  const [home, setHome] = useState(null);
  const [failed, setFailed] = useState(false);
  const [cities, setCities] = useState([]);
  const [role, setRole] = useState("buyer");
  const favs = useFavorites();

  useEffect(() => {
    rememberRef();
    userApi.get("/market/home").then((r) => setHome(r.data)).catch(() => setFailed(true));
    userApi.get("/search", { params: { per_page: 1 } }).then((r) => setCities(r.data.facets.cities || [])).catch(() => {});
  }, []);

  useSeo({
    title: "Huniaja | Marketplace Properti dan Pemantauan Transaksi dalam Satu Platform",
    description:
      "Cari rumah, apartemen, tanah, dan properti lain dari developer terverifikasi. Booking unit dan pantau transaksi sampai serah terima di Huniaja.",
    path: "/",
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "Organization", name: "Huniaja", url: SITE_URL, logo: LOGO_BLUE },
        {
          "@type": "WebSite",
          name: "Huniaja",
          url: SITE_URL,
          potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/cari-properti?q={search_term_string}`, "query-input": "required name=search_term_string" },
        },
      ],
    },
  });

  const categories = (home ? home.categories : []).filter((c) => c.slug !== "lainnya");
  const picks = home ? (home.featured.length ? home.featured : home.latest) : [];
  // Foto etalase: listing dengan foto, maksimal 5.
  const slides = picks.filter((p) => p.image).slice(0, 5);
  const totals = home ? home.totals : null;
  // Harga termurah dan kawasan per kota, dari listing yang sudah dimuat.
  const cityInfo = {};
  (home ? [...(home.latest || []), ...(home.recommended || []), ...(home.featured || [])] : []).forEach((l) => {
    if (!l || !l.city) return;
    const ci = cityInfo[l.city] || (cityInfo[l.city] = { min: 0, areas: new Set() });
    if (l.price_from > 0 && (!ci.min || l.price_from < ci.min)) ci.min = l.price_from;
    const parts = String(l.location || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length >= 2) ci.areas.add(parts[parts.length - 2]);
  });
  const activeRole = ROLES.find((r) => r.key === role) || ROLES[0];
  const strip = home ? [
    ...home.locations.map((c) => ({ key: `l-${c.slug}`, Icon: MapPin, name: c.name, note: `${c.count} listing`, to: `/cari-properti/lokasi/${c.slug}` })),
    ...categories.filter((c) => c.count > 0).map((c) => ({ key: `c-${c.slug}`, Icon: catIcon(c.slug), name: c.name, note: `${c.count} listing`, to: `/cari-properti/kategori/${c.slug}` })),
  ] : [];

  return (
    <PageShell>
      {/* Hero */}
      <HeroStage slides={slides} totals={totals} cities={cities} categories={categories} />


      {/* Lajur lokasi dan jenis properti */}
      {strip.length > 0 && (
        <div className="bg-white border-y border-slate-200/70 overflow-hidden" aria-label="Lokasi dan jenis properti">
          <div className="hj-marquee flex w-max gap-10 py-4">
            {[0, 1].map((copy) => (
              <ul key={copy} className="flex gap-10 shrink-0" aria-hidden={copy === 1 ? "true" : undefined}>
                {strip.map((s) => (
                  <li key={`${copy}-${s.key}`}>
                    <Link to={s.to} tabIndex={copy === 1 ? -1 : undefined} className="inline-flex items-center gap-2 text-[14px] whitespace-nowrap hover:text-[#001DF3]">
                      <s.Icon className="w-4 h-4 text-[#001DF3]" aria-hidden="true" />
                      <span className="font-semibold text-[#101828]">{s.name}</span>
                      <span className="text-slate-500">{s.note}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      )}

      {/* Properti pilihan */}
      <section className="py-16 md:py-24 bg-[#F8FAFC]">
        <Container>
          <Heading
            Icon={BadgeCheck}
            eyebrow={home && home.featured.length ? "Properti pilihan" : "Properti terbaru"}
            title="Listing yang sudah"
            accent="lolos pemeriksaan."
            desc="Setiap listing di bawah ini aktif dan sudah diperiksa tim Huniaja sebelum tayang."
          />
          {failed ? (
            <p className="mt-10 rounded-2xl bg-white border border-slate-200 p-6 text-slate-600 text-center">Daftar properti belum bisa dimuat. Muat ulang halaman sebentar lagi.</p>
          ) : !home ? (
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-2xl border border-slate-200 bg-white aspect-[4/5] animate-pulse" />
              ))}
            </div>
          ) : picks.length === 0 ? (
            <p className="mt-10 rounded-2xl bg-white border border-slate-200 p-6 text-slate-600 text-center">Belum ada listing yang tayang. Listing baru tampil setelah diverifikasi.</p>
          ) : (
            <>
              <Showcase items={picks.slice(0, 10)} favs={favs} />

              <div className="mt-10 flex justify-center">
                <CtaPrimary to="/cari-properti">Lihat semua properti</CtaPrimary>
              </div>
            </>
          )}
        </Container>
      </section>

      {/* Lokasi populer: tata letak bento, kota teratas tampil besar */}
      {home && home.locations.length > 0 && (
        <section className="py-16 md:py-24">
          <Container>
            <Heading Icon={MapPin} eyebrow="Lokasi populer" title="Mulai dari" accent="kota pilihan Anda." desc="Kota dengan listing aktif terbanyak di Huniaja." />
            <ul className="mt-10 grid grid-cols-2 lg:grid-cols-4 auto-rows-[170px] md:auto-rows-[230px] gap-3 md:gap-4">
              {home.locations.slice(0, 8).map((c, i) => {
                const big = i === 0;
                const wide = i === 1;
                const info = cityInfo[c.name] || {};
                const areas = info.areas ? [...info.areas].slice(0, 3) : [];
                return (
                  <li key={c.slug} className={big ? "col-span-2 row-span-2" : wide ? "col-span-2" : "col-span-1"}>
                    <Link
                      to={`/cari-properti/lokasi/${c.slug}`}
                      className="group relative isolate flex h-full overflow-hidden rounded-[24px] bg-[#060A1F] shadow-[0_30px_60px_-30px_rgba(0,29,243,0.45)] transition-transform duration-500 hover:-translate-y-1 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#001DF3]/30"
                    >
                      <CityMap seed={c.slug} count={c.count} />
                      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-[#050817]/85 via-transparent to-transparent" aria-hidden="true" />
                      <span className="absolute inset-0 -z-10 rounded-[24px] ring-1 ring-inset ring-white/10 transition-colors duration-500 group-hover:ring-[#4D6BFF]/60" aria-hidden="true" />

                      <span className="absolute left-4 top-4 md:left-5 md:top-5 flex flex-wrap gap-2">
                        <span className="rounded-full bg-white/[0.08] backdrop-blur-md border border-white/15 px-3 py-1 text-[12px] font-semibold text-white">
                          {c.count} listing
                        </span>
                        {big && home.locations.length > 1 && (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[12px] font-semibold text-[#101828]">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#00B512]" aria-hidden="true" />
                            Listing terbanyak
                          </span>
                        )}
                      </span>

                      <span className={`mt-auto w-full flex items-end justify-between gap-3 text-white ${big ? "p-5 md:p-8" : "p-4 md:p-5"}`}>
                        <span className="min-w-0">
                          <span className={`block hj-display font-bold leading-[1.05] ${big ? "text-[32px] md:text-[48px]" : wide ? "text-[24px] md:text-[30px]" : "text-[18px] md:text-[22px]"}`}>
                            {c.name}
                          </span>
                          {info.min > 0 && (
                            <span className={`block mt-1.5 text-white/75 ${big ? "text-[15px]" : "text-[13px]"}`}>
                              Mulai <span className="font-semibold text-white">{shortRupiah(info.min)}</span>
                            </span>
                          )}
                          {big && areas.length > 0 && (
                            <span className="mt-4 hidden sm:flex flex-wrap gap-2">
                              {areas.map((a) => (
                                <span key={a} className="rounded-full border border-white/25 px-3 py-1 text-[12.5px] text-white/85">{a}</span>
                              ))}
                            </span>
                          )}
                        </span>
                        <span
                          className={`shrink-0 rounded-full border border-white/30 bg-white/10 backdrop-blur-md inline-flex items-center justify-center transition-all duration-300 group-hover:bg-white group-hover:text-[#001DF3] group-hover:border-white ${big ? "w-12 h-12" : "w-10 h-10"}`}
                          aria-hidden="true"
                        >
                          <ArrowUpRight className="w-5 h-5 transition-transform duration-300 group-hover:rotate-45" />
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Container>
        </section>
      )}
      {/* Cara kerja */}
      <section className="hj-dots py-16 md:py-24 border-y border-slate-200/70">
        <Container>
          <Heading Icon={Route} eyebrow="Cara kerja Huniaja" title="Empat langkah," accent="dari mencari sampai kunci." desc="Satu alur yang sama untuk pembeli, agen, dan developer." />
          <ol className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-[0_18px_40px_-30px_rgba(16,24,40,0.45)]">
                <span className="text-[30px] font-bold text-[#001DF3] tabular-nums hj-display">{String(i + 1).padStart(2, "0")}</span>
                <span className="mt-2 block w-fit rounded-md bg-[#00B512]/10 text-[#008A0E] text-[11.5px] font-semibold px-2 py-0.5">{s.who}</span>
                <h3 className="mt-3 text-[17px] font-bold text-[#101828]">{s.title}</h3>
                <p className="mt-1.5 text-[14px] text-slate-500 leading-relaxed">{s.desc}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Peran */}
      <section className="py-16 md:py-24">
        <Container>
          <Heading Icon={Users} eyebrow="Pilih peran Anda" title="Satu platform," accent="tiga peran." desc="Pilih peran yang paling sesuai, lalu lihat apa yang bisa Anda lakukan di Huniaja." />
          <div className="mt-8 flex justify-center">
            <div role="tablist" aria-label="Peran" className="inline-flex flex-wrap justify-center gap-1 rounded-2xl bg-white border border-slate-200 p-1.5 shadow-[0_10px_30px_-24px_rgba(16,24,40,0.5)]">
              {ROLES.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  role="tab"
                  id={`tab-${r.key}`}
                  aria-selected={role === r.key}
                  aria-controls="role-panel"
                  onClick={() => setRole(r.key)}
                  className={`h-10 px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-2 transition ${role === r.key ? "bg-[#001DF3] text-white" : "text-slate-600 hover:text-[#001DF3]"}`}
                >
                  <r.Icon className="w-4 h-4" aria-hidden="true" /> {r.label}
                </button>
              ))}
            </div>
          </div>
          <div id="role-panel" role="tabpanel" aria-labelledby={`tab-${activeRole.key}`} className="mt-6 rounded-[28px] bg-white border border-slate-200 p-6 md:p-10 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-8 items-center shadow-[0_30px_70px_-50px_rgba(16,24,40,0.5)]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#001DF3]/[0.07] text-[#001DF3] text-[12.5px] font-semibold px-2.5 py-1">
                <activeRole.Icon className="w-3.5 h-3.5" aria-hidden="true" /> {activeRole.tag}
              </span>
              <h3 className="mt-4 text-[28px] md:text-[34px] font-bold text-[#101828] hj-display">
                {activeRole.title} <span className="text-[#001DF3]">{activeRole.accent}</span>
              </h3>
              <p className="mt-3 text-[15px] text-slate-500 leading-relaxed">{activeRole.desc}</p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {activeRole.chips.map((c) => (
                  <li key={c} className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[13px] text-[#101828] inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-[#00B512]" aria-hidden="true" /> {c}
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <CtaPrimary to={activeRole.cta.to}>{activeRole.cta.label}</CtaPrimary>
                <CtaLink to={activeRole.alt.to}>{activeRole.alt.label}</CtaLink>
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
              <div className="flex items-center gap-3 rounded-xl bg-white border border-slate-200/80 p-3">
                <span className="w-9 h-9 rounded-lg bg-[#001DF3] text-white inline-flex items-center justify-center">
                  <activeRole.Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-[14px] font-bold text-[#101828]">Dashboard {activeRole.label.toLowerCase()}</span>
                  <span className="block text-[12px] text-slate-500">Menu yang tersedia untuk peran ini</span>
                </span>
              </div>
              <ul className="mt-3 space-y-2">
                {activeRole.menu.map((m) => (
                  <li key={m.t} className="flex items-center gap-3 rounded-xl bg-white border border-slate-200/80 p-3">
                    <span className="w-8 h-8 rounded-lg bg-[#001DF3]/[0.07] text-[#001DF3] inline-flex items-center justify-center shrink-0">
                      <m.Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold text-[#101828]">{m.t}</span>
                      <span className="block text-[12px] text-slate-500">{m.d}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      {/* Pelacakan transaksi */}
      <section className="pb-16 md:pb-24">
        <Container>
          <div className="hj-dark-panel relative overflow-hidden rounded-[32px] px-5 py-12 md:px-10 md:py-16 shadow-[0_40px_80px_-40px_rgba(0,29,243,0.55)]">
            <div className="hj-grid-floor" aria-hidden="true" />
            <div className="relative">
              <Heading
                dark
                Icon={Route}
                eyebrow="Pelacakan transaksi"
                title="Setiap tahap transaksi,"
                accent="terlihat jelas."
                desc="Pembeli, agen, dan developer melihat status yang sama, dari booking sampai terima kunci."
              />
              <PhaseTrack />
              <p className="mt-12 mx-auto max-w-3xl rounded-2xl border border-white/10 bg-white/[0.05] p-4 text-center text-[13.5px] text-white/75 leading-relaxed">
                Status transaksi diperbarui berdasarkan aktivitas dan verifikasi pihak terkait. Huniaja membantu memantau proses, bukan menggantikan kewenangan bank, notaris, atau PPAT.
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* Developer & proyek unggulan */}
      {home && home.developers.length > 0 && (
        <section className="py-16 md:py-24 bg-[#F8FAFC] border-y border-slate-200/70">
          <Container>
            <Heading Icon={Building2} eyebrow="Developer terverifikasi" title="Developer yang" accent="sedang tayang." desc="Developer yang proyeknya aktif di Huniaja." />
            <ul className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {home.developers.map((d) => (
                <li key={d.id}>
                  <Link to={`/cari-properti?developer=${encodeURIComponent(d.id)}`} className="flex items-center gap-3 rounded-2xl bg-white border border-slate-200 p-4 hover:border-[#001DF3]/50">
                    <span className="w-12 h-12 rounded-xl bg-slate-100 overflow-hidden shrink-0 inline-flex items-center justify-center">
                      {d.logo ? <img src={fileUrl(d.logo)} alt="" className="w-full h-full object-contain" /> : <Building2 className="w-5 h-5 text-slate-400" aria-hidden="true" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold text-[#101828] truncate">{d.name}</span>
                      <span className="block text-[12.5px] text-slate-500">{d.projects} proyek, {d.units_available} unit tersedia</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {home.featured_projects.length > 0 && (
              <>
                <h3 className="mt-12 text-[20px] font-bold text-[#101828]">Proyek unggulan</h3>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {home.featured_projects.slice(0, 3).map((l) => (
                    <MarketCard key={l.id} l={l} fav={favs.ids.has(l.id)} onFav={favs.toggle} />
                  ))}
                </div>
              </>
            )}
            <div className="mt-10 flex justify-center">
              <CtaLink to="/proyek">Lihat semua proyek</CtaLink>
            </div>
          </Container>
        </section>
      )}

      {/* Keamanan */}
      <section className="py-16 md:py-24">
        <Container>
          <Heading Icon={ShieldCheck} eyebrow="Keamanan" title="Aman dan transparan," accent="sesuai peran." desc="Yang benar-benar dilakukan sistem Huniaja untuk menjaga data dan transaksi Anda." />
          <ul className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {TRUST.map((t) => (
              <li key={t.title} className="rounded-2xl bg-white border border-slate-200 p-5">
                <span className="w-10 h-10 rounded-xl bg-[#001DF3]/[0.07] text-[#001DF3] inline-flex items-center justify-center">
                  <t.Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-bold text-[#101828]">{t.title}</h3>
                <p className="mt-1.5 text-[14px] text-slate-500 leading-relaxed">{t.desc}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Untuk developer & agen */}
      <section className="pb-16 md:pb-24">
        <Container>
          <div className="hj-dark-panel relative overflow-hidden rounded-[32px] px-5 py-12 md:px-10 md:py-16 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center shadow-[0_40px_80px_-40px_rgba(0,29,243,0.55)]">
            <div className="hj-grid-floor" aria-hidden="true" />
            <div className="relative">
              <Heading dark center={false} Icon={Megaphone} eyebrow="Untuk developer dan agen" title="Pasarkan properti" accent="dengan data yang sama." />
              <p className="mt-3 text-[15px] text-white/70 leading-relaxed">
                Developer memegang harga dan stok, agen memasarkan dengan link referral, dan semua prospek tercatat di satu tempat.
              </p>
              <ol className="mt-6 relative space-y-2.5 before:absolute before:left-[7px] before:top-3 before:bottom-3 before:w-px before:bg-[#7FE0FF]/40">
                {JOIN_STEPS.map((s) => (
                  <li key={s.when} className="relative flex items-center gap-3 pl-6">
                    <span className="absolute left-0 w-[15px] h-[15px] rounded-full border-2 border-[#7FE0FF] bg-[#0A1033]" aria-hidden="true" />
                    <span className="flex-1 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2.5 text-[13.5px] text-white/85 flex gap-4">
                      <span className="w-[72px] shrink-0 font-semibold text-white">{s.when}</span>
                      <span>{s.what}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="relative grid gap-3">
              {[
                { Icon: Building2, title: "Untuk developer", desc: "Pasang proyek, atur harga dan unit, terima prospek dan booking.", reg: "/login?daftar=developer", more: "/untuk-developer", label: "Daftar sebagai developer" },
                { Icon: Users, title: "Untuk agen", desc: "Pasarkan proyek resmi, bagikan link referral, pantau komisi.", reg: "/login?daftar=agent", more: "/untuk-agen", label: "Daftar sebagai agen" },
              ].map((c) => (
                <div key={c.title} className="rounded-2xl border border-white/10 bg-white/[0.06] p-5">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-[#001DF3] text-white inline-flex items-center justify-center">
                      <c.Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <h3 className="text-[17px] font-bold text-white">{c.title}</h3>
                  </div>
                  <p className="mt-2 text-[13.5px] text-white/65 leading-relaxed">{c.desc}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <CtaPrimary to={c.reg} className="h-11 text-[14px]">{c.label}</CtaPrimary>
                    <CtaLink to={c.more} dark>Pelajari dulu</CtaLink>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* FAQ */}
      <section className="py-16 md:py-24 bg-[#F8FAFC] border-t border-slate-200/70">
        <Container className="grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-10">
          <div className="lg:sticky lg:top-28 self-start text-center lg:text-left">
            <Heading center={false} Icon={ClipboardList} eyebrow="FAQ" title="Pertanyaan yang" accent="sering diajukan." />
            <p className="mt-3 text-[15px] text-slate-500">
              Belum terjawab? <Link to="/kontak" className="font-semibold text-[#001DF3] hover:underline">Hubungi kami</Link>.
            </p>
          </div>
          <div className="space-y-3">
            {FAQ.map((f, i) => (
              <details key={f.q} className="group rounded-2xl bg-white border border-slate-200 px-5 py-4 open:shadow-[0_18px_40px_-32px_rgba(16,24,40,0.5)]" open={i === 0}>
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#001DF3]">
                  <span className="text-[15px] font-semibold text-[#101828]">{f.q}</span>
                  <ChevronDown className="w-5 h-5 text-slate-500 shrink-0 transition group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="mt-3 text-[14.5px] text-slate-500 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>

      {/* Penutup */}
      <section className="hj-dots py-16 md:py-24 border-t border-slate-200/70">
        <Container className="text-center">
          <Heading Icon={HomeIcon} eyebrow="Mulai sekarang" title="Siap menemukan" accent="properti Anda?" desc="Mulai dari pencarian, lanjutkan sampai serah terima, semuanya tercatat di satu tempat." />
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <CtaPrimary to="/cari-properti">Cari Properti</CtaPrimary>
            <CtaLink to="/untuk-developer">Daftarkan Properti</CtaLink>
          </div>
        </Container>
      </section>
      <CompareBar />
    </PageShell>
  );
}
