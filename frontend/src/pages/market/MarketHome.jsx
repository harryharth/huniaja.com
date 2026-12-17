import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search, MapPin, ShieldCheck, FileLock2, History, Tag, Wallet, BadgeCheck, Building2, Users, Home as HomeIcon, ChevronDown,
} from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import MarketCard, { useFavorites } from "../../components/market/MarketCard";
import { CompareBar } from "./ProjectsPage";
import { userApi, fileUrl, shortRupiah, rememberRef } from "../../lib/market";
import { useSeo, SITE_URL } from "../../lib/seo";
import { LOGO_BLUE } from "../../mock";

/* Beranda marketplace Huniaja. Semua kartu, angka, lokasi, dan developer diambil dari database
   (/api/market/home, /api/search, /api/meta). Bagian yang datanya kosong tidak ditampilkan. */

const PRICE_STEPS = [300e6, 500e6, 750e6, 1e9, 1.5e9, 2e9, 3e9, 5e9, 10e9];

const STEPS = [
  { title: "Temukan", desc: "Cari properti berdasarkan lokasi, jenis, harga, luas, dan jumlah kamar. Simpan dan bandingkan yang Anda suka." },
  { title: "Hubungkan", desc: "Tanya developer atau agen langsung dari halaman properti, atau jadwalkan survei lokasi." },
  { title: "Transaksikan", desc: "Booking unit yang masih tersedia. Unit langsung dikunci agar tidak dipesan orang lain." },
  { title: "Pantau", desc: "Ikuti setiap tahap, dari verifikasi pembayaran, KPR, dokumen, akad, sampai serah terima kunci." },
];

// Tahapan transaksi dikelompokkan untuk dibaca pembeli. Isi tiap kelompok berasal dari /api/meta.
const PHASES = [
  { title: "Booking", keys: ["inquiry", "prospect", "agent_assignment", "unit_selection", "booking_request", "booking_confirmed"] },
  { title: "Verifikasi & pembayaran", keys: ["buyer_verification", "booking_fee_payment", "payment_verification"] },
  { title: "Pembiayaan", keys: ["financing_process", "kpr_approval"] },
  { title: "Dokumen & legal", keys: ["document_collection", "legal_verification", "ppjb"] },
  { title: "Akad & serah terima", keys: ["akad_scheduling", "akad_completed", "ajb", "final_payment", "handover", "completed"] },
];

const TRUST = [
  { Icon: ShieldCheck, title: "Developer diverifikasi", desc: "Akun developer diperiksa tim Huniaja sebelum bisa memasang proyek." },
  { Icon: BadgeCheck, title: "Listing diperiksa sebelum tayang", desc: "Proyek harus lengkap: foto, lokasi, kategori, legalitas, dan unit berharga, lalu disetujui admin." },
  { Icon: Tag, title: "Harga dan stok dari developer", desc: "Harga dan status unit hanya bisa diubah developer pemilik proyek. Agen tidak bisa mengubahnya." },
  { Icon: FileLock2, title: "Dokumen pribadi terlindungi", desc: "KTP dan dokumen transaksi hanya bisa dibuka pihak yang berwenang. Setiap akses dicatat." },
  { Icon: History, title: "Riwayat tercatat", desc: "Perubahan harga, status unit, dan tahap transaksi disimpan lengkap dengan waktu dan pelakunya." },
  { Icon: Wallet, title: "Dana tidak dipegang Huniaja", desc: "Pembayaran langsung ke developer. Huniaja mencatat tagihan, bukti bayar, dan status verifikasinya." },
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
  "w-full h-12 rounded-xl border border-slate-200 bg-white px-3 text-[14px] text-[#101828] outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15";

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
    <form onSubmit={submit} className="rounded-2xl bg-white border border-slate-200 p-4 md:p-5 shadow-[0_24px_60px_-36px_rgba(16,24,40,0.45)]" role="search" aria-label="Cari properti">
      <div className="flex items-center gap-2 text-[13px]">
        <span className="rounded-full bg-[#001DF3] text-white font-semibold px-3 py-1">Dijual</span>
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
        <button type="submit" className="h-12 px-6 rounded-xl bg-[#001DF3] text-white font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0017C4] sm:col-span-2 lg:col-span-1">
          <Search className="w-4 h-4" aria-hidden="true" /> Cari
        </button>
      </div>
    </form>
  );
}

function SectionHead({ title, desc, link }) {
  return (
    <div className="flex items-end justify-between gap-4 flex-wrap">
      <div className="max-w-2xl">
        <h2 className="text-[26px] md:text-[34px] font-bold text-[#101828] tracking-[-0.025em] leading-tight">{title}</h2>
        {desc && <p className="mt-2 text-[15px] text-slate-600 leading-relaxed">{desc}</p>}
      </div>
      {link && (
        <Link to={link.to} className="text-[14px] font-semibold text-[#001DF3] hover:underline">
          {link.label}
        </Link>
      )}
    </div>
  );
}

export default function MarketHome() {
  const [home, setHome] = useState(null);
  const [failed, setFailed] = useState(false);
  const [cities, setCities] = useState([]);
  const [stages, setStages] = useState([]);
  const favs = useFavorites();

  useEffect(() => {
    rememberRef();
    userApi.get("/market/home").then((r) => setHome(r.data)).catch(() => setFailed(true));
    userApi.get("/search", { params: { per_page: 1 } }).then((r) => setCities(r.data.facets.cities || [])).catch(() => {});
    userApi.get("/meta").then((r) => setStages(r.data.stages || [])).catch(() => {});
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
  const hero = picks[0] || null;
  const stageOf = (k) => stages.find((s) => s.key === k);

  return (
    <PageShell>
      {/* Hero */}
      <section className="bg-[#F8FAFC] border-b border-slate-200/70">
        <Container className="pt-10 pb-10 md:pt-16 md:pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-10 items-center">
            <div>
              <h1 className="text-[36px] sm:text-[46px] lg:text-[56px] font-bold text-[#101828] leading-[1.04] tracking-[-0.035em]">
                Temukan Properti Impian, Kelola Transaksi dalam Satu Platform.
              </h1>
              <p className="mt-5 text-[17px] text-slate-600 leading-relaxed max-w-xl">
                Properti dari developer dan agen terverifikasi, harga dan stok unit langsung dari sumbernya, lalu pantau setiap tahap transaksi sampai serah terima.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link to="/cari-properti" className="h-12 px-6 rounded-full bg-[#001DF3] text-white font-semibold inline-flex items-center gap-2 hover:bg-[#0017C4]">
                  <Search className="w-4 h-4" aria-hidden="true" /> Cari Properti
                </Link>
                <Link to="/untuk-developer" className="h-12 px-6 rounded-full bg-white border border-slate-300 text-[#101828] font-semibold inline-flex items-center hover:border-[#001DF3] hover:text-[#001DF3]">
                  Daftarkan Properti
                </Link>
              </div>
            </div>
            {hero && (
              <Link to={hero.url} className="group relative block rounded-[28px] overflow-hidden aspect-[4/3] bg-slate-200" aria-label={`Lihat ${hero.title}`}>
                {hero.image && <img src={fileUrl(hero.image)} alt={hero.title} className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-700" />}
                <div className="absolute left-4 right-4 bottom-4 rounded-2xl bg-white/95 backdrop-blur p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-[#101828] truncate">{hero.title}</p>
                    <p className="text-[13px] text-slate-500 truncate">{hero.city || hero.location}</p>
                  </div>
                  <p className="shrink-0 text-[17px] font-bold text-[#001DF3] tabular-nums">{hero.price_from ? shortRupiah(hero.price_from) : ""}</p>
                </div>
              </Link>
            )}
          </div>
          <div id="cari" className="mt-10 scroll-mt-24">
            <SearchPanel cities={cities} categories={categories} />
          </div>
          {categories.length > 0 && (
            <nav aria-label="Kategori properti" className="mt-5 flex flex-wrap gap-2">
              {categories.map((c) => (
                <Link
                  key={c.slug}
                  to={`/cari-properti/kategori/${c.slug}`}
                  className="h-9 px-4 rounded-full bg-white border border-slate-200 text-[13.5px] font-medium text-[#101828] inline-flex items-center gap-1.5 hover:border-[#001DF3] hover:text-[#001DF3]"
                >
                  {c.name}
                  <span className="text-slate-400 tabular-nums">{c.count}</span>
                </Link>
              ))}
            </nav>
          )}
        </Container>
      </section>

      {/* Properti pilihan */}
      <section className="py-14 md:py-20">
        <Container>
          <SectionHead
            title={home && home.featured.length ? "Properti Pilihan" : "Properti Terbaru"}
            desc="Listing aktif yang sudah lolos pemeriksaan tim Huniaja."
            link={{ to: "/cari-properti", label: "Lihat semua properti" }}
          />
          {failed ? (
            <p className="mt-8 rounded-2xl bg-slate-50 p-6 text-slate-600">Daftar properti belum bisa dimuat. Muat ulang halaman sebentar lagi.</p>
          ) : !home ? (
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="rounded-2xl border border-slate-200 bg-slate-50 aspect-[4/5] animate-pulse" />
              ))}
            </div>
          ) : picks.length === 0 ? (
            <p className="mt-8 rounded-2xl bg-slate-50 p-6 text-slate-600">Belum ada listing yang tayang. Listing baru tampil setelah diverifikasi.</p>
          ) : (
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {picks.slice(0, 6).map((l) => (
                <MarketCard key={l.id} l={l} fav={favs.ids.has(l.id)} onFav={favs.toggle} />
              ))}
            </div>
          )}
        </Container>
      </section>

      {/* Lokasi populer */}
      {home && home.locations.length > 0 && (
        <section className="pb-14 md:pb-20">
          <Container>
            <SectionHead title="Lokasi populer" desc="Kota dengan listing aktif terbanyak di Huniaja." />
            <ul className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-3">
              {home.locations.map((c) => (
                <li key={c.slug}>
                  <Link to={`/cari-properti/lokasi/${c.slug}`} className="group relative block rounded-2xl overflow-hidden aspect-[4/3] bg-slate-200">
                    {c.image && <img src={fileUrl(c.image)} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500" />}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#101828]/80 via-[#101828]/10 to-transparent" />
                    <div className="absolute left-3 bottom-3 text-white">
                      <p className="font-semibold text-[16px] inline-flex items-center gap-1"><MapPin className="w-4 h-4" aria-hidden="true" /> {c.name}</p>
                      <p className="text-[12.5px] text-white/80">{c.count} listing</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {/* Cara kerja */}
      <section className="py-14 md:py-20 bg-[#F8FAFC] border-y border-slate-200/70">
        <Container>
          <SectionHead title="Cara kerja Huniaja" desc="Empat langkah dari mencari sampai menerima kunci." />
          <ol className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200">
            {STEPS.map((s, i) => (
              <li key={s.title} className="bg-white p-6">
                <span className="w-8 h-8 rounded-full bg-[#001DF3]/[0.08] text-[#001DF3] text-[14px] font-bold inline-flex items-center justify-center tabular-nums">{i + 1}</span>
                <h3 className="mt-4 text-[18px] font-semibold text-[#101828]">{s.title}</h3>
                <p className="mt-2 text-[14.5px] text-slate-600 leading-relaxed">{s.desc}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Peran */}
      <section className="py-14 md:py-20">
        <Container>
          <SectionHead title="Satu platform untuk tiga peran" desc="Setiap pihak melihat data transaksi yang sama sesuai haknya." />
          <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-5">
            {[
              {
                Icon: HomeIcon, title: "Pembeli", points: ["Cari dan filter properti", "Simpan dan bandingkan proyek", "Booking unit secara online", "Pantau status transaksi"],
                cta: { to: "/cari-properti", label: "Mulai cari properti" }, alt: { to: "/login?daftar=buyer", label: "Daftar sebagai pembeli" },
              },
              {
                Icon: Users, title: "Agen", points: ["Katalog proyek dengan harga resmi", "Link referral untuk tiap proyek", "Kelola prospek dan booking", "Pantau komisi"],
                cta: { to: "/untuk-agen", label: "Pelajari untuk agen" }, alt: { to: "/login?daftar=agent", label: "Daftar sebagai agen" },
              },
              {
                Icon: Building2, title: "Developer", points: ["Kelola proyek, unit, dan harga", "Riwayat harga dan status unit", "Terima prospek dan booking", "Laporan performa proyek"],
                cta: { to: "/untuk-developer", label: "Pelajari untuk developer" }, alt: { to: "/login?daftar=developer", label: "Daftar sebagai developer" },
              },
            ].map((r) => (
              <article key={r.title} className="rounded-2xl border border-slate-200 p-6 flex flex-col">
                <r.Icon className="w-6 h-6 text-[#001DF3]" aria-hidden="true" />
                <h3 className="mt-4 text-[20px] font-semibold text-[#101828]">{r.title}</h3>
                <ul className="mt-3 space-y-2 text-[14.5px] text-slate-600 flex-1">
                  {r.points.map((p) => (
                    <li key={p} className="flex gap-2"><span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#00B512] shrink-0" aria-hidden="true" />{p}</li>
                  ))}
                </ul>
                <div className="mt-6 flex flex-col gap-2">
                  <Link to={r.cta.to} className="h-11 rounded-full bg-[#001DF3] text-white text-[14px] font-semibold inline-flex items-center justify-center hover:bg-[#0017C4]">{r.cta.label}</Link>
                  <Link to={r.alt.to} className="h-11 rounded-full border border-slate-300 text-[#101828] text-[14px] font-semibold inline-flex items-center justify-center hover:border-[#001DF3] hover:text-[#001DF3]">{r.alt.label}</Link>
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Pelacakan transaksi */}
      <section className="py-14 md:py-20 bg-[#101828] text-white">
        <Container>
          <div className="max-w-2xl">
            <h2 className="text-[26px] md:text-[34px] font-bold tracking-[-0.025em] leading-tight">Setiap tahap transaksi terlihat jelas</h2>
            <p className="mt-2 text-[15px] text-white/70 leading-relaxed">
              Pembeli, agen, dan developer melihat status yang sama. Setiap tahap punya penanggung jawab dan tercatat waktunya.
            </p>
          </div>
          <ol className="mt-10 grid grid-cols-1 md:grid-cols-5 gap-6 md:gap-0">
            {PHASES.map((ph, i) => (
              <li key={ph.title} className="relative md:pr-6">
                <div className="flex items-center gap-3">
                  <span className={`w-9 h-9 rounded-full inline-flex items-center justify-center text-[14px] font-bold tabular-nums ${i === PHASES.length - 1 ? "bg-[#00B512]" : "bg-[#001DF3]"}`}>{i + 1}</span>
                  {i < PHASES.length - 1 && <span className="hidden md:block flex-1 h-px bg-white/20" aria-hidden="true" />}
                </div>
                <h3 className="mt-4 text-[16px] font-semibold">{ph.title}</h3>
                {stages.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {ph.keys.map((k) => stageOf(k)).filter(Boolean).map((s) => (
                      <li key={s.key} className="text-[13.5px] leading-snug">
                        <span className="text-white/90">{s.label}</span>
                        {s.owner && s.owner !== "-" && <span className="block text-[12px] text-white/50">{s.owner}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
          <p className="mt-10 rounded-2xl border border-white/15 bg-white/[0.04] p-4 text-[13.5px] text-white/75 leading-relaxed max-w-3xl">
            Status transaksi diperbarui berdasarkan aktivitas dan verifikasi pihak terkait. Huniaja membantu memantau proses, bukan menggantikan kewenangan bank, notaris, atau PPAT.
          </p>
        </Container>
      </section>

      {/* Developer & proyek unggulan */}
      {home && home.developers.length > 0 && (
        <section className="py-14 md:py-20">
          <Container>
            <SectionHead title="Developer terverifikasi" desc="Developer yang proyeknya sedang tayang di Huniaja." link={{ to: "/proyek", label: "Lihat semua proyek" }} />
            <ul className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {home.developers.map((d) => (
                <li key={d.id}>
                  <Link to={`/cari-properti?developer=${encodeURIComponent(d.id)}`} className="flex items-center gap-3 rounded-2xl border border-slate-200 p-4 hover:border-[#001DF3]/50">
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
                <h3 className="mt-12 text-[20px] font-semibold text-[#101828]">Proyek unggulan</h3>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {home.featured_projects.slice(0, 3).map((l) => (
                    <MarketCard key={l.id} l={l} fav={favs.ids.has(l.id)} onFav={favs.toggle} />
                  ))}
                </div>
              </>
            )}
          </Container>
        </section>
      )}

      {/* Keamanan */}
      <section className="py-14 md:py-20 bg-[#F8FAFC] border-y border-slate-200/70">
        <Container>
          <SectionHead title="Aman dan transparan" desc="Yang benar-benar dilakukan sistem Huniaja untuk menjaga data dan transaksi Anda." />
          <ul className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-8">
            {TRUST.map((t) => (
              <li key={t.title} className="flex gap-4">
                <t.Icon className="w-6 h-6 text-[#00B512] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <h3 className="font-semibold text-[#101828]">{t.title}</h3>
                  <p className="mt-1 text-[14.5px] text-slate-600 leading-relaxed">{t.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* Untuk developer & agen */}
      <section className="py-14 md:py-20">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-[24px] bg-[#001DF3] text-white p-7 md:p-9">
              <h2 className="text-[24px] md:text-[28px] font-bold tracking-[-0.02em]">Untuk developer</h2>
              <p className="mt-2 text-white/80 leading-relaxed">Pasang proyek, atur harga dan stok unit, terima prospek dan booking, lalu pantau performa penjualan.</p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Link to="/login?daftar=developer" className="h-11 px-5 rounded-full bg-white text-[#001DF3] font-semibold inline-flex items-center hover:bg-white/90">Daftar sebagai developer</Link>
                <Link to="/untuk-developer" className="h-11 px-5 rounded-full border border-white/40 font-semibold inline-flex items-center hover:bg-white/10">Pelajari dulu</Link>
              </div>
            </div>
            <div className="rounded-[24px] bg-[#00B512] text-white p-7 md:p-9">
              <h2 className="text-[24px] md:text-[28px] font-bold tracking-[-0.02em]">Untuk agen</h2>
              <p className="mt-2 text-white/90 leading-relaxed">Pasarkan proyek dengan harga resmi, bagikan link referral, kelola prospek, dan lihat komisi Anda.</p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Link to="/login?daftar=agent" className="h-11 px-5 rounded-full bg-white text-[#00800D] font-semibold inline-flex items-center hover:bg-white/90">Daftar sebagai agen</Link>
                <Link to="/untuk-agen" className="h-11 px-5 rounded-full border border-white/50 font-semibold inline-flex items-center hover:bg-white/10">Pelajari dulu</Link>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* FAQ */}
      <section className="pb-14 md:pb-20">
        <Container className="grid grid-cols-1 lg:grid-cols-[0.8fr_1.2fr] gap-10">
          <div>
            <h2 className="text-[26px] md:text-[34px] font-bold text-[#101828] tracking-[-0.025em] leading-tight">Pertanyaan yang sering diajukan</h2>
            <p className="mt-2 text-[15px] text-slate-600">
              Belum terjawab? <Link to="/kontak" className="font-semibold text-[#001DF3] hover:underline">Hubungi kami</Link>.
            </p>
          </div>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-4">
                <summary className="flex items-center justify-between gap-4 cursor-pointer list-none rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#001DF3]">
                  <span className="text-[15.5px] font-semibold text-[#101828]">{f.q}</span>
                  <ChevronDown className="w-5 h-5 text-slate-500 shrink-0 transition group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="mt-3 text-[14.5px] text-slate-600 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>

      {/* Penutup */}
      <section className="pb-16 md:pb-24">
        <Container>
          <div className="rounded-[28px] border border-slate-200 bg-[#F8FAFC] px-6 py-10 md:px-12 md:py-14 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="text-[26px] md:text-[34px] font-bold text-[#101828] tracking-[-0.025em] leading-tight">Siap menemukan properti Anda?</h2>
              <p className="mt-2 text-slate-600">Mulai dari pencarian, lanjutkan sampai serah terima, semuanya tercatat di satu tempat.</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link to="/cari-properti" className="h-12 px-6 rounded-full bg-[#001DF3] text-white font-semibold inline-flex items-center hover:bg-[#0017C4]">Cari Properti</Link>
              <Link to="/untuk-developer" className="h-12 px-6 rounded-full bg-white border border-slate-300 text-[#101828] font-semibold inline-flex items-center hover:border-[#001DF3] hover:text-[#001DF3]">Daftarkan Properti</Link>
            </div>
          </div>
        </Container>
      </section>
      <CompareBar />
    </PageShell>
  );
}
