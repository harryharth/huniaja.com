import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search, MapPin, ShieldCheck, FileLock2, History, Tag, Wallet, BadgeCheck, Building2, Users, Home as HomeIcon,
  ChevronDown, ChevronRight, Check, Store, Trees, Warehouse, Hotel, Briefcase, LandPlot, LayoutGrid,
  Heart, CalendarCheck, LineChart, Link2, Megaphone, ClipboardList, Route, KeyRound,
} from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import MarketCard, { useFavorites } from "../../components/market/MarketCard";
import { CompareBar } from "./ProjectsPage";
import { userApi, fileUrl, shortRupiah, rememberRef } from "../../lib/market";
import { useSeo, SITE_URL } from "../../lib/seo";
import { LOGO_BLUE } from "../../mock";
import { Eyebrow, Heading, CtaPrimary, CtaLink } from "../../components/market/Brand";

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

const field =
  "w-full h-12 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-[14px] text-[#101828] outline-none focus:bg-white focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15";

function SearchPanel({ cities, categories }) {
  const navigate = useNavigate();
  const [f, setF] = useState({ city: "", category: "", price_min: "", price_max: "", q: "" });
  const submit = (e) => {
    e.preventDefault();
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    navigate(`/cari-properti${qs.toString() ? `?${qs}` : ""}`);
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form
      onSubmit={submit}
      className="rounded-[24px] bg-white border border-slate-200/80 p-4 md:p-5 shadow-[0_30px_70px_-40px_rgba(0,29,243,0.45)]"
      role="search"
      aria-label="Cari properti"
    >
      <div className="flex items-center gap-2 text-[13px]">
        <span className="rounded-lg bg-[#001DF3] text-white font-semibold px-3 py-1">Dijual</span>
        <span className="text-slate-500">Properti sewa belum tersedia</span>
      </div>
      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1fr_1fr_auto] gap-2">
        <label className="sr-only" htmlFor="hs-city">Lokasi</label>
        <select id="hs-city" value={f.city} onChange={set("city")} className={field}>
          <option value="">Semua lokasi</option>
          {cities.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="hs-cat">Jenis properti</label>
        <select id="hs-cat" value={f.category} onChange={set("category")} className={field}>
          <option value="">Semua jenis</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="hs-min">Harga minimum</label>
        <select id="hs-min" value={f.price_min} onChange={set("price_min")} className={field}>
          <option value="">Harga min.</option>
          {PRICE_STEPS.map((v) => (
            <option key={v} value={v}>{shortRupiah(v)}</option>
          ))}
        </select>
        <label className="sr-only" htmlFor="hs-max">Harga maksimum</label>
        <select id="hs-max" value={f.price_max} onChange={set("price_max")} className={field}>
          <option value="">Harga maks.</option>
          {PRICE_STEPS.map((v) => (
            <option key={v} value={v}>{shortRupiah(v)}</option>
          ))}
        </select>
        <button
          type="submit"
          className="h-12 pl-5 pr-2 rounded-xl bg-[#001DF3] text-white font-semibold inline-flex items-center justify-center gap-3 hover:bg-[#0017C4] sm:col-span-2 lg:col-span-1"
        >
          Cari
          <span className="w-8 h-8 rounded-lg bg-white text-[#001DF3] inline-flex items-center justify-center">
            <Search className="w-4 h-4" aria-hidden="true" />
          </span>
        </button>
      </div>
    </form>
  );
}

/* Kartu kecil di hero: listing terbaru yang benar-benar tayang. */
function LatestCard({ items }) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_24px_60px_-34px_rgba(16,24,40,0.45)] overflow-hidden text-left">
      <div className="h-7 bg-[#101828] flex items-center gap-1.5 px-3" aria-hidden="true">
        <span className="w-2 h-2 rounded-full bg-white/40" />
        <span className="w-2 h-2 rounded-full bg-white/40" />
        <span className="w-2 h-2 rounded-full bg-white/40" />
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between">
          <p className="text-[14px] font-bold text-[#101828]">Baru tayang</p>
          <Link to="/cari-properti?sort=newest" className="text-[12px] font-medium text-slate-500 hover:text-[#001DF3]">Lihat semua</Link>
        </div>
        <ul className="mt-3 divide-y divide-slate-100">
          {items.map((l) => (
            <li key={l.id}>
              <Link to={l.url} className="flex items-center gap-3 py-2.5 group">
                <span className="w-10 h-10 rounded-lg bg-slate-100 overflow-hidden shrink-0">
                  {l.image && <img src={fileUrl(l.image)} alt="" loading="lazy" className="w-full h-full object-cover" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold text-[#101828] truncate group-hover:text-[#001DF3]">{l.title}</span>
                  <span className="block text-[12px] text-slate-500 truncate">{l.city || l.location}</span>
                </span>
                {l.price_from > 0 && (
                  <span className="shrink-0 rounded-md bg-[#00B512]/10 text-[#008A0E] text-[11.5px] font-semibold px-2 py-1 tabular-nums">
                    {shortRupiah(l.price_from)}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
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
  const tiles = categories.filter((c) => c.count > 0).concat(categories.filter((c) => !c.count)).slice(0, 6);
  const picks = home ? (home.featured.length ? home.featured : home.latest) : [];
  const latest = home ? home.latest.slice(0, 3) : [];
  const hero = picks[0] || null;
  const totals = home ? home.totals : null;
  const activeRole = ROLES.find((r) => r.key === role) || ROLES[0];
  const strip = home ? [
    ...home.locations.map((c) => ({ key: `l-${c.slug}`, Icon: MapPin, name: c.name, note: `${c.count} listing`, to: `/cari-properti/lokasi/${c.slug}` })),
    ...categories.filter((c) => c.count > 0).map((c) => ({ key: `c-${c.slug}`, Icon: catIcon(c.slug), name: c.name, note: `${c.count} listing`, to: `/cari-properti/kategori/${c.slug}` })),
  ] : [];

  return (
    <PageShell>
      {/* Hero */}
      <section className="hj-dots relative overflow-hidden">
        <Container className="pt-12 pb-12 md:pt-20 md:pb-16 text-center">
          <Eyebrow
            Icon={Building2}
            label={totals && totals.listings ? `${totals.listings} listing aktif di ${totals.cities} kota` : "Marketplace properti"}
          />
          <h1 className="mt-6 mx-auto max-w-4xl text-[38px] sm:text-[52px] lg:text-[64px] font-bold text-[#101828] hj-display">
            Temukan Properti Impian, <span className="text-[#001DF3]">Kelola Transaksi dalam Satu Platform.</span>
          </h1>
          <p className="mt-5 mx-auto max-w-xl text-[16.5px] md:text-[17px] text-slate-500 leading-relaxed">
            Properti dari developer dan agen terverifikasi, harga dan stok unit langsung dari sumbernya, lalu pantau setiap tahap transaksi sampai serah terima.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <CtaPrimary to="/cari-properti">Cari Properti</CtaPrimary>
            <CtaLink to="/untuk-developer">Daftarkan Properti</CtaLink>
          </div>
          <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-slate-500">
            {["Gratis untuk pencari properti", "Developer diverifikasi", "Pantau transaksi dari HP"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#00B512]" aria-hidden="true" />{t}</li>
            ))}
          </ul>

          {/* Komposisi data nyata: listing terbaru, jenis properti, listing pilihan */}
          {home && picks.length > 0 && (
            <div className="relative mt-14 grid grid-cols-1 lg:grid-cols-[1fr_1.05fr_1fr] gap-5 items-center max-w-6xl mx-auto">
              <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full border border-[#001DF3]/10 hidden lg:block" aria-hidden="true" />
              <div className="relative order-2 lg:order-1">
                <LatestCard items={latest} />
              </div>
              {tiles.length > 0 && (
                <div className="relative order-1 lg:order-2 rounded-t-[200px] rounded-b-[28px] bg-[#001DF3]/[0.06] border border-[#001DF3]/10 px-5 pt-10 pb-5">
                  <p className="text-[13px] font-semibold text-[#001DF3]">Pilih jenis properti</p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {tiles.map((c) => {
                      const I = catIcon(c.slug);
                      return (
                        <Link
                          key={c.slug}
                          to={`/cari-properti/kategori/${c.slug}`}
                          className="rounded-2xl bg-white border border-slate-200/80 py-4 px-2 flex flex-col items-center gap-2 shadow-[0_10px_24px_-18px_rgba(16,24,40,0.5)] hover:border-[#001DF3]/40 transition"
                        >
                          <span className="w-9 h-9 rounded-lg bg-[#001DF3]/[0.07] text-[#001DF3] inline-flex items-center justify-center">
                            <I className="w-[18px] h-[18px]" aria-hidden="true" />
                          </span>
                          <span className="text-[13.5px] font-semibold text-[#101828]">{c.name}</span>
                          <span className="text-[11.5px] text-slate-500 tabular-nums">{c.count} listing</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="relative order-3 flex flex-col gap-3 text-left">
                {hero && (
                  <Link to={hero.url} className="group block rounded-2xl overflow-hidden bg-white border border-slate-200/80 shadow-[0_24px_60px_-34px_rgba(16,24,40,0.45)]" aria-label={`Lihat ${hero.title}`}>
                    <span className="block aspect-[16/10] bg-slate-200 overflow-hidden">
                      {hero.image && <img src={fileUrl(hero.image)} alt="" className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700" />}
                    </span>
                    <span className="flex items-center justify-between gap-3 p-3.5">
                      <span className="min-w-0">
                        <span className="block text-[14px] font-semibold text-[#101828] truncate">{hero.title}</span>
                        <span className="block text-[12px] text-slate-500 truncate">{hero.city || hero.location}</span>
                      </span>
                      {hero.price_from > 0 && <span className="shrink-0 text-[15px] font-bold text-[#001DF3] tabular-nums">{shortRupiah(hero.price_from)}</span>}
                    </span>
                  </Link>
                )}
                {totals && (
                  <div className="rounded-2xl bg-white border border-slate-200/80 p-4 flex items-center gap-4 shadow-[0_24px_60px_-34px_rgba(16,24,40,0.45)]">
                    <span className="w-12 h-12 rounded-full border-[5px] border-[#001DF3] border-r-[#00B512] shrink-0" aria-hidden="true" />
                    <span>
                      <span className="block text-[12px] text-slate-500">Listing aktif saat ini</span>
                      <span className="block text-[22px] font-bold text-[#101828] tabular-nums leading-tight">{totals.listings}</span>
                      <span className="block text-[12px] text-slate-500">di {totals.cities} kota</span>
                    </span>
                  </div>
                )}
                <p className="rounded-xl bg-white border border-slate-200/80 px-3.5 py-2.5 text-[12.5px] text-slate-600 inline-flex items-center gap-2">
                  <History className="w-4 h-4 text-[#001DF3]" aria-hidden="true" /> Riwayat harga dan status unit tercatat
                </p>
              </div>
            </div>
          )}

          <div id="cari" className="mt-12 scroll-mt-24 max-w-6xl mx-auto text-left">
            <SearchPanel cities={cities} categories={categories} />
          </div>
        </Container>
      </section>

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
              <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {picks.slice(0, 6).map((l) => (
                  <MarketCard key={l.id} l={l} fav={favs.ids.has(l.id)} onFav={favs.toggle} />
                ))}
              </div>
              <div className="mt-10 flex justify-center">
                <CtaPrimary to="/cari-properti">Lihat semua properti</CtaPrimary>
              </div>
            </>
          )}
        </Container>
      </section>

      {/* Lokasi populer */}
      {home && home.locations.length > 0 && (
        <section className="py-16 md:py-24">
          <Container>
            <Heading Icon={MapPin} eyebrow="Lokasi populer" title="Mulai dari" accent="kota pilihan Anda." desc="Kota dengan listing aktif terbanyak di Huniaja." />
            <ul className="mt-10 grid grid-cols-2 md:grid-cols-4 gap-4">
              {home.locations.map((c) => (
                <li key={c.slug}>
                  <Link to={`/cari-properti/lokasi/${c.slug}`} className="group relative block rounded-[20px] overflow-hidden aspect-[4/3] bg-slate-200">
                    {c.image && <img src={fileUrl(c.image)} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500" />}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#101828]/80 via-[#101828]/10 to-transparent" />
                    <div className="absolute left-3 right-3 bottom-3 flex items-end justify-between text-white">
                      <span>
                        <span className="block font-semibold text-[16px]">{c.name}</span>
                        <span className="block text-[12.5px] text-white/80">{c.count} listing</span>
                      </span>
                      <span className="w-8 h-8 rounded-lg bg-white text-[#001DF3] inline-flex items-center justify-center">
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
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
          <div id="role-panel" role="tabpanel" aria-labelledby={`tab-${activeRole.key}`} className="mt-6 max-w-5xl mx-auto rounded-[28px] bg-white border border-slate-200 p-6 md:p-10 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-8 items-center shadow-[0_30px_70px_-50px_rgba(16,24,40,0.5)]">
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
          <ul className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl mx-auto">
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
          <div className="hj-dark-panel relative overflow-hidden max-w-5xl mx-auto rounded-[28px] p-6 md:p-10 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center shadow-[0_40px_80px_-40px_rgba(0,29,243,0.55)]">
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
        <Container className="grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-10 max-w-6xl">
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
