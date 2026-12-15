import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  MapPin,
  ShieldCheck,
  FileCheck2,
  Landmark,
  Handshake,
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  KeyRound,
  Tag,
  ChevronDown,
} from "lucide-react";
import Header from "./Header";
import Footer from "./Footer";
import ListingCard from "./ListingCard";
import { newListings, favoriteLocations } from "../mock";
import { fetchProperties } from "../lib/publicApi";
import { WA_URL } from "./ChatWidget";
import { formatRupiah, monthlyInstallment } from "../lib/format";

const HERO_IMG =
  "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?crop=entropy&cs=srgb&fm=jpg&w=1600&q=80";

const TYPES = ["Rumah", "Apartemen", "Villa", "Ruko"];
const BUDGETS = [
  { value: "", label: "Semua budget" },
  { value: "500", label: "s/d Rp 500 Jt" },
  { value: "1000", label: "s/d Rp 1 M" },
  { value: "2000", label: "s/d Rp 2 M" },
];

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

/* ---------------------------------- HERO ---------------------------------- */
function Hero() {
  const navigate = useNavigate();
  const [loc, setLoc] = useState("");
  const [type, setType] = useState("");
  const [budget, setBudget] = useState("");

  const submit = (e) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (loc.trim()) p.set("q", loc.trim());
    if (type) p.set("type", type);
    if (budget) p.set("max", budget);
    navigate(`/cari-properti${p.toString() ? `?${p}` : ""}`);
  };

  const field =
    "w-full h-12 bg-white text-[15px] text-slate-900 outline-none placeholder:text-slate-400";

  return (
    <section className="relative bg-[#000066] overflow-hidden">
      <img
        src={HERO_IMG}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover opacity-40"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#000066] via-[#000066]/85 to-[#000066]/30" />

      <Container className="relative pt-16 pb-20 md:pt-24 md:pb-28">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white/80">
            <span className="w-6 h-px bg-white/60" />
            Agen Properti Jabodetabek
          </p>
          <h1 className="mt-4 text-[34px] leading-[1.1] md:text-[56px] font-extrabold text-white tracking-tight">
            Beli dan jual rumah dengan tenang, didampingi agen yang paham pasarnya.
          </h1>
          <p className="mt-5 text-base md:text-lg text-slate-300 leading-relaxed max-w-xl">
            Kami bantu temukan rumah yang tepat, pastikan legalitasnya aman, dan dampingi proses
            KPR sampai serah terima kunci.
          </p>
        </div>

        <form
          onSubmit={submit}
          className="mt-10 bg-white rounded-xl p-2 shadow-2xl max-w-4xl grid grid-cols-1 md:grid-cols-[1.4fr_1fr_1fr_auto] gap-2 md:gap-0 md:divide-x divide-slate-200"
        >
          <label className="flex items-center gap-2 px-3">
            <MapPin className="w-5 h-5 text-slate-400 shrink-0" />
            <input
              value={loc}
              onChange={(e) => setLoc(e.target.value)}
              list="huniaja-locations"
              placeholder="Lokasi, mis. Depok, BSD, Bekasi"
              className={field}
              aria-label="Lokasi"
            />
            <datalist id="huniaja-locations">
              {favoriteLocations.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </label>
          <label className="relative flex items-center px-3">
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className={`${field} appearance-none pr-6 cursor-pointer`}
              aria-label="Tipe properti"
            >
              <option value="">Semua tipe</option>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 pointer-events-none" />
          </label>
          <label className="relative flex items-center px-3">
            <select
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className={`${field} appearance-none pr-6 cursor-pointer`}
              aria-label="Budget maksimal"
            >
              {BUDGETS.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 pointer-events-none" />
          </label>
          <div className="md:pl-2">
            <button
              type="submit"
              className="w-full md:w-auto h-12 px-7 rounded-lg bg-[#001DF3] text-white font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0016C0] transition"
            >
              <Search className="w-5 h-5" />
              Cari Rumah
            </button>
          </div>
        </form>

        <p className="mt-5 text-sm text-slate-300">
          Punya properti untuk dijual?{" "}
          <Link to="/pasang-iklan" className="font-semibold text-white underline underline-offset-4">
            Titip jual bersama Huniaja
          </Link>
        </p>
      </Container>
    </section>
  );
}

/* ------------------------------- TRUST BAR -------------------------------- */
const TRUST = [
  { Icon: ShieldCheck, title: "Listing terverifikasi", desc: "Properti dicek langsung oleh agen" },
  { Icon: FileCheck2, title: "Legalitas diperiksa", desc: "SHM/HGB, PBG, dan PBB" },
  { Icon: Landmark, title: "Pendampingan KPR", desc: "Dari simulasi sampai akad kredit" },
  { Icon: Handshake, title: "Negosiasi profesional", desc: "Harga wajar untuk kedua pihak" },
];

function TrustBar() {
  return (
    <section className="border-b border-slate-200 bg-white">
      <Container className="py-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
        {TRUST.map(({ Icon, title, desc }) => (
          <div key={title} className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-lg bg-[#EEF2FF] text-[#001DF3] flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-[#000066]">{title}</p>
              <p className="text-[13px] text-slate-500 leading-snug">{desc}</p>
            </div>
          </div>
        ))}
      </Container>
    </section>
  );
}

/* ------------------------------ CERITA KAMI ------------------------------- */
const WORRIES = [
  {
    q: "“Sertifikatnya asli dan bebas sengketa?”",
    a: "Kami cocokkan sertifikat, PBG, dan PBB sebelum Anda membayar tanda jadi.",
  },
  {
    q: "“Harganya wajar atau kemahalan?”",
    a: "Kami bandingkan dengan transaksi sekitar dan bantu negosiasi secara terbuka.",
  },
  {
    q: "“KPR saya bakal disetujui?”",
    a: "Kami cek kelayakan lebih dulu dan pilihkan bank yang paling sesuai profil Anda.",
  },
];

function Story() {
  return (
    <section className="py-16 md:py-24 bg-white">
      <Container className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr] gap-10 lg:gap-16 items-start">
        <div className="lg:sticky lg:top-28">
          <SectionTitle
            eyebrow="Kenapa Huniaja"
            title="Membeli rumah adalah keputusan terbesar bagi banyak keluarga."
            desc="Sayangnya, prosesnya sering membuat cemas: dokumen yang membingungkan, harga yang tidak jelas, dan agen yang menghilang setelah tanda jadi. Huniaja hadir untuk mengubah itu: satu agen yang mendampingi Anda sampai kunci diserahkan."
          />
          <p className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#00B512]">
            <CheckCircle2 className="w-5 h-5" /> Konsultasi awal gratis, tanpa kewajiban
          </p>
        </div>
        <div className="space-y-4">
          {WORRIES.map((w, i) => (
            <div
              key={w.q}
              className="rounded-2xl border border-slate-200 p-6 md:p-7 flex gap-5 hover:border-[#001DF3] transition"
            >
              <span className="w-10 h-10 rounded-full bg-[#000066] text-white text-sm font-bold flex items-center justify-center shrink-0">
                {i + 1}
              </span>
              <div>
                <p className="text-lg font-bold text-[#000066]">{w.q}</p>
                <p className="mt-1.5 text-[15px] text-slate-600 leading-relaxed">{w.a}</p>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* --------------------------- PROPERTI PILIHAN ----------------------------- */
function FeaturedListings() {
  const [items, setItems] = useState(newListings);
  const [filter, setFilter] = useState("Semua");

  useEffect(() => {
    let mounted = true;
    fetchProperties().then((data) => {
      if (mounted && Array.isArray(data) && data.length) {
        setItems([...data].sort((a, b) => (b.created_at || "").localeCompare(a.created_at || "")));
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const types = useMemo(() => {
    const set = new Set(items.map((i) => i.type).filter(Boolean));
    return ["Semua", ...Array.from(set)];
  }, [items]);

  const shown = useMemo(() => {
    const list = filter === "Semua" ? items : items.filter((i) => i.type === filter);
    const seen = new Set();
    return list.filter((i) => (seen.has(i.id) ? false : seen.add(i.id))).slice(0, 6);
  }, [items, filter]);

  return (
    <section className="py-16 md:py-20 bg-white">
      <Container>
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <SectionTitle
            eyebrow="Properti Pilihan"
            title="Rumah dijual yang sudah kami verifikasi"
            desc="Setiap listing dicek kondisi fisik dan dokumennya sebelum ditawarkan kepada Anda."
          />
          <Link
            to="/cari-properti"
            className="hidden md:inline-flex items-center gap-1.5 text-sm font-semibold text-[#000066] hover:text-[#001DF3] shrink-0"
          >
            Lihat semua properti <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {types.length > 2 && (
          <div className="mt-8 flex gap-2 overflow-x-auto pb-1">
            {types.map((t) => (
              <button
                key={t}
                onClick={() => setFilter(t)}
                className={`h-9 px-4 rounded-full text-sm font-semibold border whitespace-nowrap transition ${
                  filter === t
                    ? "bg-[#000066] text-white border-[#000066]"
                    : "bg-white text-slate-700 border-slate-300 hover:border-[#000066]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
          {shown.map((item) => (
            <ListingCard key={item.id} item={item} />
          ))}
        </div>

        <div className="mt-10 text-center">
          <Link
            to="/cari-properti"
            className="inline-flex items-center gap-2 h-12 px-6 rounded-lg border border-[#000066] text-[#000066] font-semibold hover:bg-[#000066] hover:text-white transition"
          >
            Lihat semua properti dijual <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </Container>
    </section>
  );
}

/* ------------------------------ LAYANAN AGEN ------------------------------ */
const SERVICES = [
  {
    Icon: KeyRound,
    tag: "Untuk Pembeli",
    title: "Bantu Beli Rumah",
    steps: [
      "Ceritakan kebutuhan, lokasi, dan budget Anda",
      "Kami kurasi pilihan properti dan atur jadwal survei",
      "Cek legalitas dan bantu negosiasi harga",
      "Dampingi KPR, AJB di notaris/PPAT, sampai serah terima",
    ],
    cta: { label: "Cari rumah sekarang", to: "/cari-properti" },
    wa: "Halo Huniaja, saya ingin dibantu mencari rumah.",
  },
  {
    Icon: Tag,
    tag: "Untuk Pemilik",
    title: "Titip Jual Properti",
    steps: [
      "Konsultasi dan penilaian harga sesuai pasar",
      "Foto dan deskripsi listing yang profesional",
      "Promosi ke calon pembeli yang sudah diseleksi",
      "Negosiasi dan transaksi aman di notaris/PPAT",
    ],
    cta: { label: "Titip jual properti", to: "/pasang-iklan" },
    wa: "Halo Huniaja, saya ingin menitipkan properti untuk dijual.",
  },
];

function Services() {
  return (
    <section className="py-16 md:py-24 bg-[#F6F7F9]">
      <Container>
        <SectionTitle
          align="center"
          eyebrow="Layanan Agen"
          title="Satu tim yang mengurus prosesnya dari awal sampai akhir"
          desc="Baik Anda ingin membeli atau menjual, agen Huniaja mendampingi setiap langkah supaya transaksi berjalan aman dan transparan."
        />
        <div className="mt-12 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {SERVICES.map(({ Icon, tag, title, steps, cta, wa }) => (
            <div key={title} className="rounded-2xl bg-white border border-slate-200 p-7 md:p-9 flex flex-col">
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 rounded-xl bg-[#000066] text-white flex items-center justify-center">
                  <Icon className="w-6 h-6" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#001DF3]">{tag}</p>
                  <h3 className="text-xl font-extrabold text-[#000066]">{title}</h3>
                </div>
              </div>
              <ol className="mt-7 space-y-4 flex-1">
                {steps.map((s, i) => (
                  <li key={s} className="flex gap-4">
                    <span className="w-7 h-7 rounded-full border border-slate-300 text-[13px] font-bold text-[#000066] flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-[15px] text-slate-700 leading-relaxed pt-0.5">{s}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <Link
                  to={cta.to}
                  className="h-11 px-5 rounded-lg bg-[#000066] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#00004D] transition"
                >
                  {cta.label} <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href={WA_URL(wa)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-11 px-5 rounded-lg border border-slate-300 text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:border-[#00B512] hover:text-[#00B512] transition"
                >
                  <MessageCircle className="w-4 h-4" /> Konsultasi via WhatsApp
                </a>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ------------------------------ SIMULASI KPR ------------------------------ */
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

/* --------------------------------- AREA ----------------------------------- */
function Areas() {
  return (
    <section className="py-16 md:py-20 bg-white">
      <Container>
        <SectionTitle
          eyebrow="Area Layanan"
          title="Cari rumah di area favorit"
          desc="Pilih area untuk melihat properti yang sedang dipasarkan."
        />
        <div className="mt-8 flex flex-wrap gap-3">
          {favoriteLocations.map((l) => (
            <Link
              key={l}
              to={`/cari-properti?q=${encodeURIComponent(l)}`}
              className="h-11 px-5 rounded-lg border border-slate-200 text-[15px] font-semibold text-slate-800 inline-flex items-center gap-2 hover:border-[#000066] hover:bg-slate-50 transition"
            >
              <MapPin className="w-4 h-4 text-slate-400" /> {l}
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ---------------------------------- FAQ ----------------------------------- */
const FAQS = [
  {
    q: "Dokumen apa yang perlu dicek sebelum membeli rumah?",
    a: "Minimal sertifikat (SHM atau HGB) yang datanya sesuai di BPN, PBG atau IMB, bukti lunas PBB terakhir, serta identitas pemilik. Agen kami membantu memeriksa dan mencocokkan dokumen tersebut sebelum Anda membayar tanda jadi.",
  },
  {
    q: "Berapa uang muka (DP) yang dibutuhkan untuk KPR?",
    a: "Besaran DP berbeda di tiap bank dan program, umumnya mulai 0% sampai 20% dari harga properti. Kami bantu membandingkan program yang paling sesuai dengan kemampuan Anda.",
  },
  {
    q: "Berapa lama proses pengajuan KPR?",
    a: "Umumnya 2 sampai 4 minggu sejak dokumen lengkap, tergantung bank dan hasil penilaian (appraisal) properti.",
  },
  {
    q: "Bagaimana proses titip jual di Huniaja?",
    a: "Diawali konsultasi dan penilaian harga pasar, lalu survei dan foto properti, pemasaran ke calon pembeli, negosiasi, hingga transaksi di notaris/PPAT. Kami mengabari perkembangannya secara berkala.",
  },
];

function Faq() {
  return (
    <section className="py-16 md:py-24 bg-[#F6F7F9]">
      <Container className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-10 lg:gap-16">
        <SectionTitle
          eyebrow="Tanya Jawab"
          title="Pertanyaan yang sering diajukan"
          desc="Belum menemukan jawabannya? Tim kami siap membantu lewat WhatsApp."
        />
        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {FAQS.map((f) => (
            <details key={f.q} className="group py-5">
              <summary className="flex items-center justify-between gap-4 cursor-pointer list-none">
                <span className="text-[16px] font-bold text-[#000066]">{f.q}</span>
                <ChevronDown className="w-5 h-5 text-slate-500 shrink-0 transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-[15px] text-slate-600 leading-relaxed">{f.a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}

/* ------------------------------- FINAL CTA -------------------------------- */
function FinalCta() {
  return (
    <section className="bg-white py-16 md:py-20">
      <Container>
        <div className="rounded-2xl bg-[#000066] px-6 py-12 md:px-14 md:py-14 flex flex-col lg:flex-row lg:items-center gap-8 lg:justify-between">
          <div className="max-w-xl">
            <h2 className="text-2xl md:text-[32px] font-extrabold text-white leading-tight tracking-tight">
              Siap mencari atau menjual properti?
            </h2>
            <p className="mt-3 text-slate-300">
              Konsultasi dengan agen Huniaja gratis. Ceritakan kebutuhan Anda, kami bantu sampai tuntas.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <a
              href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
              target="_blank"
              rel="noopener noreferrer"
              className="h-12 px-6 rounded-lg bg-[#00B512] text-white font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#009E0F] transition"
            >
              <MessageCircle className="w-5 h-5" /> Chat via WhatsApp
            </a>
            <Link
              to="/kontak"
              className="h-12 px-6 rounded-lg border border-white/30 text-white font-semibold inline-flex items-center justify-center hover:bg-white/10 transition"
            >
              Isi form konsultasi
            </Link>
          </div>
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
        <Hero />
        <TrustBar />
        <Story />
        <Services />
        <FeaturedListings />
        <KprCalculator />
        <Areas />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
