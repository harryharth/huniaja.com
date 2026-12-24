import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search, MapPin, ShieldCheck, FileLock2, History, Tag, Wallet, BadgeCheck, Building2, Users, Home as HomeIcon,
  ChevronDown, ArrowUpRight, Check, Heart, CalendarCheck, LineChart, Link2, Megaphone, ClipboardList, Route,
  KeyRound,
} from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import MarketCard, { useFavorites } from "../../components/market/MarketCard";
import { CompareBar } from "./ProjectsPage";
import { userApi, fileUrl, shortRupiah, rememberRef } from "../../lib/market";
import { useSeo, SITE_URL } from "../../lib/seo";
import { LOGO_BLUE } from "../../mock";
import { Heading, CtaPrimary, CtaLink } from "../../components/market/Brand";
import HeroPromo from "../../components/market/HeroPromo";
import { useProperties } from "../../components/market/AppHomeMobile";
import Icon from "../../components/Icon";

/* Beranda marketplace Huniaja, mengikuti gaya patnerku.com (latar titik, judul tebal dengan aksen biru,
   chip judul bagian, panel gelap bergradasi) dengan warna Huniaja.
   Semua kartu, angka, lokasi, dan developer diambil dari database (/api/market/home, /api/search, /api/meta).
   Bagian yang datanya kosong tidak ditampilkan. */



const STEPS = [
  { who: "Pembeli", title: "Temukan", desc: "Cari properti berdasarkan lokasi, jenis, harga, luas, dan jumlah kamar. Simpan dan bandingkan yang Anda suka." },
  { who: "Pembeli dan mitra", title: "Hubungkan", desc: "Tanya developer atau tim Huniaja langsung dari halaman properti, atau jadwalkan survei lokasi." },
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
    key: "agent", label: "Mitra", Icon: Users, tag: "Untuk Mitra Referral",
    title: "Pasarkan proyek resmi,", accent: "komisi tercatat rapi.",
    desc: "Ambil proyek dari katalog dengan harga langsung dari developer, bagikan link referral, dan kelola prospek sampai booking.",
    chips: ["Katalog harga resmi", "Link referral", "Prospek dan booking", "Komisi"],
    cta: { to: "/untuk-agen", label: "Pelajari program mitra" }, alt: { to: "/login?daftar=agent", label: "Daftar sebagai mitra" },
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
      { Icon: Users, t: "Prospek dan mitra", d: "Siapa yang memasarkan proyek Anda" },
      { Icon: LineChart, t: "Statistik proyek", d: "Dilihat, prospek, dan booking" },
    ],
  },
];

const TRUST = [
  { Icon: ShieldCheck, title: "Developer diverifikasi", desc: "Akun developer diperiksa tim Huniaja sebelum bisa memasang proyek." },
  { Icon: BadgeCheck, title: "Listing diperiksa sebelum tayang", desc: "Proyek harus lengkap: foto, lokasi, kategori, legalitas, dan unit berharga, lalu disetujui admin." },
  { Icon: Tag, title: "Harga dan stok dari developer", desc: "Harga dan status unit hanya bisa diubah developer pemilik proyek. Mitra tidak bisa mengubahnya." },
  { Icon: FileLock2, title: "Dokumen pribadi terlindungi", desc: "KTP dan dokumen transaksi hanya bisa dibuka pihak yang berwenang. Setiap akses dicatat." },
  { Icon: History, title: "Riwayat tercatat", desc: "Perubahan harga, status unit, dan tahap transaksi disimpan lengkap dengan waktu dan pelakunya." },
  { Icon: Wallet, title: "Dana tidak dipegang Huniaja", desc: "Pembayaran langsung ke developer. Huniaja mencatat tagihan, bukti bayar, dan status verifikasinya." },
];

const JOIN_STEPS = [
  { when: "Langkah 1", what: "Daftar akun sebagai developer atau mitra" },
  { when: "Langkah 2", what: "Lengkapi profil, lalu diverifikasi tim Huniaja" },
  { when: "Langkah 3", what: "Pasang proyek, atau pilih proyek untuk dipasarkan" },
  { when: "Langkah 4", what: "Terima prospek dan pantau booking serta komisi" },
];

const FAQ = [
  {
    q: "Apa itu Huniaja?",
    a: "Huniaja adalah marketplace properti yang mempertemukan pembeli, mitra, dan developer. Selain mencari properti, Anda bisa booking unit dan memantau proses transaksi sampai serah terima dari satu dashboard.",
  },
  {
    q: "Apakah mencari properti di Huniaja dikenakan biaya?",
    a: "Tidak. Mencari, menyimpan, membandingkan, dan menghubungi developer atau tim Huniaja tidak dipungut biaya oleh Huniaja.",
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
    a: "Dokumen pribadi seperti KTP hanya bisa dibuka oleh Anda, developer pada transaksi tersebut, dan admin Huniaja. Mitra tidak dapat membuka KTP pembeli. Setiap unduhan dokumen tercatat.",
  },
  {
    q: "Bagaimana developer dan mitra bergabung?",
    a: "Daftar akun sesuai peran lalu lengkapi profil. Setelah diverifikasi tim Huniaja, developer bisa memasang proyek dan unit, sedangkan mitra bisa memasarkan proyek dengan link referral serta memantau prospek dan komisi.",
  },
];

/* Ikon SVG bergaya Streamline Flex lewat komponen Icon; ukurannya mengikuti kelas teks (1em). */
const Ms = ({ name, className = "", fill = false }) => <Icon name={name} fill={fill} size="1em" className={className} />;


/* Peta titik Jabodetabek: tiap kota ditandai sesuai letak aslinya. Kota yang dipilih menyala dan
   titik-titik di sekitarnya ikut terang; daftar di samping mengendalikan peta. */
const GEO = {
  "jakarta pusat": [-6.18, 106.83], "jakarta selatan": [-6.26, 106.81], "jakarta barat": [-6.17, 106.75],
  "jakarta timur": [-6.23, 106.9], "jakarta utara": [-6.13, 106.87], depok: [-6.4, 106.82],
  bogor: [-6.595, 106.8], "kota bogor": [-6.595, 106.8], "kab. bogor": [-6.49, 106.86],
  "tangerang selatan": [-6.29, 106.71], tangerang: [-6.18, 106.63], "kota tangerang": [-6.18, 106.63],
  "kab. tangerang": [-6.22, 106.5], bekasi: [-6.24, 106.99], "kota bekasi": [-6.24, 106.99], "kab. bekasi": [-6.3, 107.14],
};
const MAP_W = 600;
const MAP_H = 520;
const coastY = (x) => 56 + 9 * Math.sin(x / 48) + (x < 170 ? -26 * (1 - x / 170) : 0);
const projectGeo = ([lat, lng]) => [((lng - 106.45) / 0.8) * MAP_W, ((-lat - 6.02) / 0.65) * MAP_H];
const placeCity = (c) => {
  const g = GEO[String(c.name || "").toLowerCase()];
  if (g) return projectGeo(g);
  let h = 0;
  for (const ch of String(c.slug || c.name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return [120 + (h % 360), 160 + ((h >> 9) % 280)];
};
// Peta diperbesar otomatis supaya semua kota mengisi panel; titik latar dihitung di ruang layar.
const fitMap = (raw) => {
  const xs = raw.map((q) => q[0]);
  const ys = raw.map((q) => q[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const sx = Math.max(Math.max(...xs) - Math.min(...xs), 180);
  const sy = Math.max(Math.max(...ys) - Math.min(...ys), 150);
  const s = Math.min((MAP_W - 200) / sx, (MAP_H - 200) / sy, 2.6);
  const tx = MAP_W / 2 - cx * s;
  const ty = MAP_H / 2 + 15 - cy * s;
  const dots = [];
  for (let x = 9; x < MAP_W; x += 14) {
    for (let y = 9; y < MAP_H; y += 14) {
      const rx = (x - tx) / s;
      if ((y - ty) / s > coastY(rx) + 6) dots.push([x, y]);
    }
  }
  const coast = Array.from({ length: 61 }, (_, i) => {
    const x = i * 10;
    return `${i ? "L" : "M"}${x},${(coastY((x - tx) / s) * s + ty).toFixed(1)}`;
  }).join(" ");
  return { at: ([x, y]) => [x * s + tx, y * s + ty], dots, coast };
};

function CityAtlas({ locations, cityInfo }) {
  const locs = locations.slice(0, 6);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || locs.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const t = setInterval(() => setActive((a) => (a + 1) % locs.length), 3800);
    return () => clearInterval(t);
  }, [paused, locs.length]);
  const raw = locs.map(placeCity);
  const fit = fitMap(raw.length ? raw : [[MAP_W / 2, MAP_H / 2]]);
  const pts = raw.map(fit.at);
  const [ax, ay] = pts[active] || [MAP_W / 2, MAP_H / 2];
  const cur = locs[active] || locs[0];

  return (
    <div
      className="mt-12 grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-8 lg:gap-14 items-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative rounded-[32px] overflow-hidden bg-[#060A1F] aspect-[600/520] shadow-[0_40px_80px_-40px_rgba(0,29,243,0.55)]">
        <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="absolute inset-0 w-full h-full" aria-hidden="true">
          <defs>
            <radialGradient id="atlas-glow">
              <stop offset="0" stopColor="#2A45FF" stopOpacity="0.55" />
              <stop offset="1" stopColor="#2A45FF" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g style={{ transform: `translate(${ax}px, ${ay}px)`, transition: "transform 900ms cubic-bezier(.2,.7,.2,1)" }}>
            <circle r="190" fill="url(#atlas-glow)" />
          </g>
          <path
            d={fit.coast}
            fill="none"
            stroke="#8FA0FF"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
          
          {fit.dots.map(([x, y]) => {
            const d = Math.hypot(x - ax, y - ay);
            return (
              <circle
                key={`${x}-${y}`}
                cx={x}
                cy={y}
                r="1.7"
                fill="#C7D2FF"
                style={{ opacity: 0.08 + 0.62 * Math.max(0, 1 - d / 170), transition: "opacity 900ms ease" }}
              />
            );
          })}
          {pts.map(([x, y], i) => {
            const on = i === active;
            const r = 6 + Math.min(locs[i].count || 1, 20) * 0.4;
            return (
              <g key={locs[i].slug}>
                {on && (
                  <>
                    <circle cx={x} cy={y} r={r + 4} fill="none" stroke="#4ADE5C" strokeWidth="1.5" className="motion-safe:animate-[hj-radar_2.6s_ease-out_infinite]" style={{ transformOrigin: `${x}px ${y}px` }} />
                    <circle cx={x} cy={y} r={r + 4} fill="none" stroke="#4ADE5C" strokeWidth="1.5" className="motion-safe:animate-[hj-radar_2.6s_ease-out_infinite]" style={{ transformOrigin: `${x}px ${y}px`, animationDelay: "1.3s" }} />
                  </>
                )}
                <circle cx={x} cy={y} r={r} fill={on ? "#00B512" : "#8FA0FF"} stroke="#FFFFFF" strokeWidth={on ? 2.5 : 1.5} strokeOpacity={on ? 1 : 0.5} style={{ transition: "fill 400ms" }} />
                {!on && (
                  <text x={x + r + 8} y={y + 5} fill="#FFFFFF" fillOpacity="0.7" fontSize="15" fontWeight="600">{locs[i].name}</text>
                )}
              </g>
            );
          })}
        </svg>
        {cur && (
          <div
            className="absolute pointer-events-none transition-all duration-700 ease-out"
            style={{ left: `${(ax / MAP_W) * 100}%`, top: `${(ay / MAP_H) * 100}%`, transform: "translate(-50%, calc(-100% - 22px))" }}
          >
            <div className="whitespace-nowrap rounded-2xl bg-white px-4 py-2.5 shadow-[0_20px_40px_-12px_rgba(0,0,0,0.5)]">
              <p className="text-[14px] font-bold text-[#101828]">{cur.name}</p>
              <p className="text-[12px] text-slate-500">{cur.count} listing aktif</p>
            </div>
          </div>
        )}
        <p className="absolute left-5 bottom-4 text-[12px] text-white/40">Jabodetabek</p>
      </div>

      <ul className="border-t border-slate-200">
        {locs.map((c, i) => {
          const on = i === active;
          const info = cityInfo[c.name] || {};
          const areas = info.areas ? [...info.areas].slice(0, 3) : [];
          return (
            <li key={c.slug} className="border-b border-slate-200">
              <Link
                to={`/cari-properti/lokasi/${c.slug}`}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                className="group relative flex items-center gap-5 py-5 pl-5 focus:outline-none"
              >
                <span className={`absolute left-0 top-4 bottom-4 w-[3px] rounded-full transition-colors duration-500 ${on ? "bg-[#001DF3]" : "bg-transparent"}`} aria-hidden="true" />
                <span className="flex-1 min-w-0">
                  <span className={`block hj-display font-bold leading-tight text-[24px] md:text-[30px] transition-colors duration-500 ${on ? "text-[#101828]" : "text-slate-300 group-hover:text-slate-500"}`}>
                    {c.name}
                  </span>
                  <span className="mt-1 flex flex-wrap gap-x-4 text-[13.5px] text-slate-500">
                    <span>{c.count} listing</span>
                    {info.min > 0 && (
                      <span>Mulai <span className="font-semibold text-[#101828]">{shortRupiah(info.min)}</span></span>
                    )}
                  </span>
                  {on && areas.length > 0 && (
                    <span className="mt-3 flex flex-wrap gap-1.5">
                      {areas.map((a) => (
                        <span key={a} className="rounded-full bg-[#001DF3]/[0.07] px-2.5 py-1 text-[12px] font-medium text-[#001DF3]">{a}</span>
                      ))}
                    </span>
                  )}
                </span>
                <span className={`w-11 h-11 shrink-0 rounded-full border inline-flex items-center justify-center transition-all duration-500 ${on ? "bg-[#001DF3] border-[#001DF3] text-white" : "border-slate-200 text-slate-300"}`} aria-hidden="true">
                  <ArrowUpRight className="w-5 h-5" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
/* ---------------- Bagian beranda (urutan standar navigasi global) ----------------
   1 cari, 2 hero, 3 kategori, 4 rekomendasi, 5 proyek baru, 6 lokasi, 7 developer, 8 panduan, 9 ajakan bergabung.
   Semua dari data asli; bagian yang datanya kosong tidak ditampilkan. */

const H2 = "text-[20px] md:text-[26px] font-extrabold text-[#101828] tracking-[-0.02em]";
const SEE_ALL = "shrink-0 inline-flex items-center min-h-[44px] px-1 text-sm font-semibold text-[#001DF3] hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40";

/* 4. Properti rekomendasi: grid 2 baris (HP 2x2, tablet 3x2, desktop 4x2), muncul berurutan sekali saat terlihat. */
const REC_GRID = "mt-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5";
const recHide = (i) => (i >= 6 ? "hidden lg:block" : i >= 4 ? "hidden md:block" : "");
const REC_STYLE = `.hj-rec-item{opacity:0;transform:translateY(16px)}.hj-rec.hj-seen .hj-rec-item{animation:hj-rec-up .6s cubic-bezier(.34,1.56,.64,1) calc(var(--i,0) * 70ms) both}@keyframes hj-rec-up{to{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){.hj-rec-item{opacity:1!important;transform:none!important;animation:none!important}}`;
function useSeen() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return undefined;
    if (!("IntersectionObserver" in window)) {
      setSeen(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  });
  return [ref, seen];
}

function SectionHead({ id, title, desc, to, toLabel = "Lihat semua" }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div>
        <h2 id={id} className={H2}>{title}</h2>
        {desc && <p className="mt-1 text-[14px] text-slate-500">{desc}</p>}
      </div>
      {to && <Link to={to} className={SEE_ALL}>{toLabel}</Link>}
    </div>
  );
}

// 1. Pencarian besar
function HomeSearch() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const submit = (e) => {
    e.preventDefault();
    const s = q.trim();
    navigate(s ? `/cari-properti?q=${encodeURIComponent(s)}` : "/cari-properti");
  };
  return (
    <section aria-labelledby="home-title" className="bg-[#F5F7FC] pt-8 lg:pt-14">
      <Container>
        <h1 id="home-title" className="max-w-3xl text-[28px] sm:text-[40px] lg:text-[52px] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#101828]">
          Temukan Properti yang Tepat untuk <span className="text-[#001DF3]">Perjalanan Hidup Anda.</span>
        </h1>
        <form
          onSubmit={submit}
          role="search"
          className="mt-5 lg:mt-7 max-w-3xl flex items-center gap-2 rounded-full bg-white pl-5 pr-1.5 py-1.5 border border-slate-200 shadow-[0_18px_40px_rgba(10,18,64,0.12)] focus-within:ring-2 focus-within:ring-[#001DF3]/30"
        >
          <Search className="w-5 h-5 text-[#001DF3] shrink-0" aria-hidden="true" />
          <label className="flex-1 min-w-0">
            <span className="sr-only">Cari properti</span>
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari kota, kawasan, atau nama proyek"
              className="w-full h-12 bg-transparent border-0 outline-none text-[15px] font-medium text-[#101828] placeholder:text-slate-400"
            />
          </label>
          <button type="submit" className="shrink-0 h-12 rounded-full bg-[#001DF3] text-white text-[15px] font-bold px-6 hover:bg-[#0017C4] transition">
            Cari
          </button>
        </form>
      </Container>
    </section>
  );
}

// 3. Kategori: jumlah listing dari /api/market/home; kategori yang tidak ada di data tidak ditampilkan
const HOME_CATS = [
  { key: "rumah", label: "Rumah", icon: "home", slugs: ["rumah"] },
  { key: "apartemen", label: "Apartemen", icon: "apartment", slugs: ["apartemen"] },
  { key: "tanah", label: "Tanah", icon: "landscape", slugs: ["tanah", "kavling"] },
  { key: "ruko", label: "Ruko", icon: "store", slugs: ["ruko", "rukan"] },
  { key: "villa", label: "Villa", icon: "villa", slugs: ["villa"] },
  { key: "komersial", label: "Komersial", icon: "business_center", slugs: ["komersial", "gudang", "kantor"] },
];

function HomeCategories({ categories }) {
  const by = Object.fromEntries((categories || []).map((c) => [c.slug, c]));
  const items = HOME_CATS.map((h) => {
    const found = h.slugs.filter((s) => by[s]);
    return found.length ? { ...h, slug: found[0], count: found.reduce((n, s) => n + (by[s].count || 0), 0) } : null;
  }).filter((c) => c && c.count > 0); // kategori tanpa listing disembunyikan (keputusan owner)
  if (!items.length) return null;
  // Satu atau dua kategori: kartu lebar dalam satu baris, bukan kotak kecil sendirian di grid.
  const few = items.length < 3;
  return (
    <section aria-labelledby="home-cat" className="py-10 md:py-14">
      <Container>
        <SectionHead id="home-cat" title="Kategori properti" />
        <ul className={few ? "mt-5 flex flex-wrap gap-3" : "mt-5 grid grid-cols-3 md:grid-cols-6 gap-3"}>
          {items.map((c) => (
            <li key={c.key} className={few ? "w-full sm:w-auto sm:min-w-[280px]" : undefined}>
              <Link
                to={`/cari-properti/kategori/${c.slug}`}
                className={`h-full flex rounded-2xl bg-white border border-slate-200 p-3 md:p-4 text-center hover:border-[#001DF3]/50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40 ${few ? "items-center gap-4 px-4 py-3.5" : "flex-col items-center gap-2"}`}
              >
                <span className="w-12 h-12 rounded-2xl bg-[#001DF3]/[0.08] text-[#001DF3] flex items-center justify-center">
                  <Icon name={c.icon} size={24} />
                </span>
                <span className={few ? "flex flex-col text-left" : "contents"}>
                  <span className="text-[14px] font-bold text-[#101828]">{c.label}</span>
                  <span className="text-[12px] text-slate-500">{c.count} listing</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

// 5. Proyek baru terverifikasi: proyek unggulan marketplace; bila belum ada, properti terverifikasi dari /api/properties.
// Kartu sama dengan Properti rekomendasi (MarketCard), satu baris yang bisa digeser.
const specSpan = (v) => {
  const n = String(v == null ? "" : v).match(/\d+(?:[.,]\d+)?/g);
  if (!n) return null;
  const a = n.map((x) => Number(x.replace(",", ".")));
  return [a[0], a[a.length - 1]];
};
const propToCard = (p) => {
  const s = p.specs || {};
  return {
    id: p.id,
    kind: "listing",
    title: p.title,
    url: `/properti/${encodeURIComponent(p.id)}`,
    location: p.location,
    city: p.city,
    category: p.type,
    condition: p.condition,
    offer_type: "sale",
    price_from: Number(p.price_value) || 0,
    price_from_label: p.price || "",
    image: p.image,
    by: p.developer,
    verified: p.verified,
    kt: specSpan(s.kt),
    km: specSpan(s.km),
    lt: specSpan(s.lt),
    lb: specSpan(s.lb),
  };
};

function HomeProjects({ home, favs }) {
  const { items } = useProperties();
  const fromMarket = ((home && home.featured_projects) || []).filter((p) => p.verified !== false);
  // Data listing marketplace dipakai bila ada (id sama dengan /api/properties), selain itu dipetakan dari properti.
  const known = new Map(home ? [...(home.recommended || []), ...(home.featured || []), ...(home.latest || [])].map((l) => [l.id, l]) : []);
  const list = fromMarket.length ? fromMarket : (items || []).filter((p) => p.verified).map((p) => known.get(p.id) || propToCard(p));
  if (!list.length) return null;
  return (
    <section aria-labelledby="home-proj" className="py-10 md:py-16">
      <Container>
        <SectionHead id="home-proj" title="Proyek baru terverifikasi" desc="Dari developer yang sudah diverifikasi tim Huniaja." to="/proyek" />
        <ul className="mt-6 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-px-4 sm:scroll-px-0 pt-1 pb-3" aria-label="Proyek baru terverifikasi, geser untuk melihat lainnya">
          {list.slice(0, 10).map((l) => (
            <li key={l.id} className="snap-start shrink-0 w-[72vw] max-w-[280px] sm:w-[260px] lg:w-[calc((100%-3rem)/4)] lg:max-w-none">
              <MarketCard l={l} fav={favs.ids.has(l.id)} onFav={favs.toggle} />
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

// 8. Panduan: artikel asli dari /api/articles
function HomeGuides() {
  const [arts, setArts] = useState(null);
  useEffect(() => {
    let alive = true;
    userApi
      .get("/articles", { timeout: 15000 })
      .then(({ data }) => alive && setArts(Array.isArray(data) ? data : []))
      .catch(() => alive && setArts([]));
    return () => {
      alive = false;
    };
  }, []);
  const list = (arts || []).filter((a) => a && a.slug && a.title && a.status !== "draft").slice(0, 3);
  if (!list.length) return null;
  return (
    <section aria-labelledby="home-guide" className="py-10 md:py-16 bg-[#F8FAFC] border-y border-slate-200/70">
      <Container>
        <SectionHead id="home-guide" title="Panduan properti" desc="Tips membeli rumah, KPR, dan legalitas dari tim Huniaja." to="/berita" />
        <ul className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {list.map((a) => (
            <li key={a.id || a.slug}>
              <Link
                to={`/berita/${a.slug}`}
                className="group h-full flex flex-col rounded-[20px] bg-white border border-slate-200 overflow-hidden hover:border-[#001DF3]/50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40"
              >
                {a.image && <img src={fileUrl(a.image)} alt="" loading="lazy" className="w-full aspect-[16/9] object-cover bg-slate-100" />}
                <span className="p-4 block">
                  {a.category && <span className="block text-[12px] font-semibold text-[#001DF3]">{a.category}</span>}
                  <span className="mt-1 block text-[16px] font-bold text-[#101828] leading-snug line-clamp-2 group-hover:text-[#001DF3]">{a.title}</span>
                  {a.excerpt && <span className="mt-1.5 block text-[13.5px] text-slate-500 line-clamp-2">{a.excerpt}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}


export default function MarketHome() {
  const [home, setHome] = useState(null);
  const [failed, setFailed] = useState(false);
  const [role, setRole] = useState("buyer");
  const favs = useFavorites();

  // Server kadang lambat bangun: coba ulang otomatis beberapa kali sebelum menyerah.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    rememberRef();
  }, []);
  useEffect(() => {
    let alive = true;
    const waits = [0, 1500, 4000, 8000];
    const load = (n) => {
      setTimeout(() => {
        if (!alive) return;
        userApi
          .get("/market/home", { timeout: 15000 })
          .then((r) => alive && setHome(r.data))
          .catch(() => {
            if (!alive) return;
            if (n + 1 < waits.length) load(n + 1);
            else setFailed(true);
          });
      }, waits[n]);
    };
    setFailed(false);
    load(0);
    return () => {
      alive = false;
    };
  }, [attempt]);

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
  // Listing asli dari beranda marketplace: rekomendasi dulu, lalu unggulan dan terbaru, tanpa duplikat (maks. 8).
  const picks = home
    ? [...(home.recommended || []), ...(home.featured || []), ...(home.latest || [])]
        .filter((l, n, a) => l && a.findIndex((x) => x && x.id === l.id) === n)
        .slice(0, 8)
    : [];
  const [recRef, recSeen] = useSeen();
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

  return (
    <PageShell>
      {/* 1. Pencarian besar */}
      <HomeSearch />
      {/* 2. Hero (tanpa putar otomatis; kolom cari ada di atas) */}
      <HeroPromo home={home} search={false} />
      {/* 3. Kategori */}
      {home && <HomeCategories categories={home.categories} />}

      {/* 4. Properti rekomendasi */}
      {(failed || !home || picks.length > 0) && (
        <section aria-labelledby="home-rec" className="py-10 md:py-16 bg-[#F8FAFC] border-y border-slate-200/70">
          <style>{REC_STYLE}</style>
          <Container>
            <SectionHead id="home-rec" title="Properti rekomendasi" desc="Listing aktif yang sudah diperiksa tim Huniaja sebelum tayang." />
            {failed ? (
              <div className="mt-6 rounded-2xl bg-white border border-slate-200 p-6 text-center">
                <p className="text-slate-600">Daftar properti belum bisa dimuat. Koneksi ke server sedang lambat.</p>
                <button type="button" onClick={() => setAttempt((a) => a + 1)} className="mt-4 h-11 px-5 rounded-full bg-[#001DF3] text-white text-[14px] font-semibold inline-flex items-center gap-2 hover:bg-[#0017C4] transition">
                  <Ms name="refresh" className="text-[20px]" />
                  Coba lagi
                </button>
              </div>
            ) : !home ? (
              <div className={REC_GRID} aria-busy="true" aria-label="Memuat properti">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <div key={i} className={`${recHide(i)} rounded-[20px] ring-1 ring-slate-200 bg-white overflow-hidden`}>
                    <div className="aspect-[4/3] bg-slate-100 animate-pulse" />
                    <div className="p-4 space-y-2.5">
                      <div className="h-5 w-1/2 rounded bg-slate-100 animate-pulse" />
                      <div className="h-4 w-4/5 rounded bg-slate-100 animate-pulse" />
                      <div className="h-3.5 w-3/5 rounded bg-slate-100 animate-pulse" />
                      <div className="h-3.5 w-full rounded bg-slate-100 animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div ref={recRef} className={`hj-rec ${recSeen ? "hj-seen" : ""} ${REC_GRID}`}>
                  {picks.map((l, i) => (
                    <div key={l.id} className={`hj-rec-item ${recHide(i)}`} style={{ "--i": i }}>
                      <MarketCard l={l} fav={favs.ids.has(l.id)} onFav={favs.toggle} />
                    </div>
                  ))}
                </div>
                <div className="mt-8 flex justify-center">
                  <Link
                    to="/cari-properti"
                    className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[#001DF3] text-white text-[15px] font-semibold hover:bg-[#0017C4] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40 focus-visible:ring-offset-2"
                  >
                    Lihat semua properti
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </>
            )}
          </Container>
        </section>
      )}

      {/* 5. Proyek baru terverifikasi */}
      <HomeProjects home={home} favs={favs} />

      {/* 6. Lokasi populer: peta titik Jabodetabek */}
      {home && home.locations.length > 0 && (
        <section className="pt-12 pb-16 md:pt-16 md:pb-24">
          <Container>
            <Heading Icon={MapPin} eyebrow="Lokasi populer" title="Mulai dari" accent="kota pilihan Anda." desc="Kota dengan listing aktif terbanyak di Huniaja." />
            <CityAtlas locations={home.locations} cityInfo={cityInfo} />
          </Container>
        </section>
      )}
      {/* 7. Developer terverifikasi */}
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
            <div className="mt-10 flex justify-center">
              <CtaLink to="/proyek">Lihat semua proyek</CtaLink>
            </div>
          </Container>
        </section>
      )}

      {/* 8. Panduan */}
      <HomeGuides />

      {/* 9. Ajakan bergabung: mitra, developer, kemitraan */}
      <section className="py-16 md:py-24">
        <Container>
          <div className="hj-dark-panel relative overflow-hidden rounded-[32px] px-5 py-12 md:px-10 md:py-16 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8 items-center shadow-[0_40px_80px_-40px_rgba(0,29,243,0.55)]">
            <div className="hj-grid-floor" aria-hidden="true" />
            <div className="relative">
              <Heading dark center={false} Icon={Megaphone} eyebrow="Untuk developer dan mitra" title="Pasarkan properti" accent="dengan data yang sama." />
              <p className="mt-3 text-[15px] text-white/70 leading-relaxed">
                Developer memegang harga dan stok, mitra memasarkan dengan link referral, dan semua prospek tercatat di satu tempat.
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
                { Icon: Users, title: "Untuk mitra", desc: "Bagikan listing resmi lewat link referral, pantau komisi.", reg: "/login?daftar=agent", more: "/untuk-agen", label: "Daftar sebagai mitra" },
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

      {/* Informasi tambahan (tetap ada): cara kerja, peran, pelacakan, keamanan, FAQ */}
      {/* Cara kerja */}
      <section className="hj-dots py-16 md:py-24 border-y border-slate-200/70">
        <Container>
          <Heading Icon={Route} eyebrow="Cara kerja Huniaja" title="Empat langkah," accent="dari mencari sampai kunci." desc="Satu alur yang sama untuk pembeli, mitra, dan developer." />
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
                desc="Pembeli, mitra, dan developer melihat status yang sama, dari booking sampai terima kunci."
              />
              <PhaseTrack />
              <p className="mt-12 mx-auto max-w-3xl rounded-2xl border border-white/10 bg-white/[0.05] p-4 text-center text-[13.5px] text-white/75 leading-relaxed">
                Status transaksi diperbarui berdasarkan aktivitas dan verifikasi pihak terkait. Huniaja membantu memantau proses, bukan menggantikan kewenangan bank, notaris, atau PPAT.
              </p>
            </div>
          </div>
        </Container>
      </section>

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
