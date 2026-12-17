import React, { useEffect, useState } from "react";
import { useParams, Link, Navigate, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  ArrowLeft,
  BadgeCheck,
  BedDouble,
  Bath,
  Ruler,
  Home,
  MapPin,
  Heart,
  Share2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  CalendarCheck,
  MessageCircle,
  FileCheck2,
  ShieldCheck,
  Landmark,
} from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import ListingCard from "../components/ListingCard";
import { Container, btn } from "../components/site/ui";
import { allListings } from "../mock";
import { WA_URL } from "../components/ChatWidget";
import { fetchProperties, fetchProperty } from "../lib/publicApi";
import { useAuth } from "../context/AuthContext";
import { priceValueOf, formatRupiahShort, formatRupiah, monthlyInstallment } from "../lib/format";

const USER_API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const FALLBACK_GALLERY = [
  "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1200&q=80",
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1200&q=80",
  "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=1200&q=80",
];

const CHECKS = [
  { Icon: FileCheck2, title: "Dokumen diperiksa", desc: "Sertifikat, PBG/IMB, dan PBB dicocokkan sebelum transaksi." },
  { Icon: ShieldCheck, title: "Kondisi dicek agen", desc: "Agen meninjau langsung kondisi fisik properti." },
  { Icon: Landmark, title: "Siap dibantu KPR", desc: "Kami bantu simulasi dan pengajuan ke beberapa bank." },
];

export default function PropertyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [item, setItem] = useState(() => allListings.find((l) => l.id === id));
  const [allItems, setAllItems] = useState(allListings);
  const [notFound, setNotFound] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [live, single] = await Promise.all([fetchProperties(), fetchProperty(id)]);
      if (!mounted) return;
      if (single) {
        setItem(single);
        setLiked(single.liked || false);
      }
      if (live && live.length) {
        setAllItems(live);
        if (!single) {
          const found = live.find((l) => l.id === id);
          if (found) setItem(found);
          else if (!allListings.find((l) => l.id === id)) setNotFound(true);
        }
      } else if (!single && !allListings.find((l) => l.id === id)) {
        setNotFound(true);
      }
    })();
    window.scrollTo(0, 0);
    return () => {
      mounted = false;
    };
  }, [id]);

  if (notFound) return <Navigate to="/cari-properti" replace />;
  if (!item) return null;

  const gallery =
    item.gallery && item.gallery.length
      ? [item.image, ...item.gallery.filter((g) => g && g !== item.image)]
      : [item.image, ...FALLBACK_GALLERY];

  const specs = item.specs || {};
  const priceValue = priceValueOf(item);
  const monthly = priceValue ? monthlyInstallment(priceValue, { dpPercent: 20, years: 15, rate: 7.5 }) : 0;
  const facilities = Array.isArray(item.facilities) ? item.facilities.map(String).filter(Boolean) : [];
  const highlights = Array.isArray(item.highlights) ? item.highlights.map(String).filter(Boolean) : [];
  const access = Array.isArray(item.access) ? item.access.map(String).filter(Boolean) : [];
  const seen = new Set([item.id]);
  const related = allItems
    .filter((l) => l.city === item.city && !seen.has(l.id) && seen.add(l.id))
    .slice(0, 3);

  const waSurvey = WA_URL(
    `Halo Huniaja, saya tertarik dengan ${item.title} (${item.location}) seharga ${formatRupiahShort(priceValue)}. Bisa dijadwalkan survei?`
  );
  const waAsk = WA_URL(`Halo Huniaja, saya ingin bertanya tentang ${item.title} di ${item.location}.`);

  const toggleLike = async () => {
    if (!user) return navigate("/login");
    if (likeBusy) return;
    setLikeBusy(true);
    const next = !liked;
    setLiked(next);
    try {
      await axios.post(`${USER_API}/user/favorites/${id}`, {}, { withCredentials: true });
    } catch {
      setLiked(!next);
    } finally {
      setLikeBusy(false);
    }
  };

  const share = () => {
    if (navigator.share) {
      navigator.share({ title: item.title, url: window.location.href }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
    }
  };

  const specList = [
    { Icon: BedDouble, label: "Kamar tidur", value: specs.kt },
    { Icon: Bath, label: "Kamar mandi", value: specs.km },
    { Icon: Ruler, label: "Luas tanah", value: specs.lt },
    { Icon: Home, label: "Luas bangunan", value: specs.lb },
  ].filter((s) => s.value);

  const details = [
    ["Tipe properti", item.type],
    ["Kondisi", item.condition],
    ["Developer", item.developer],
    ["Kota", item.city],
    ["Jumlah lantai", specs.lantai],
    ["Luas tanah", specs.lt],
    ["Luas bangunan", specs.lb],
    ["Kamar tidur", specs.kt],
    ["Kamar mandi", specs.km],
  ].filter(([, v]) => v);

  const prev = () => setActive((a) => (a - 1 + gallery.length) % gallery.length);
  const next = () => setActive((a) => (a + 1) % gallery.length);

  return (
    <div className="min-h-screen bg-white">
      <Header />
      <main>
        <Container className="pt-6">
          <Link
            to="/cari-properti"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#1C3AC6]"
          >
            <ArrowLeft className="w-4 h-4" /> Kembali ke daftar properti
          </Link>
        </Container>

        {/* Galeri */}
        <Container className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-3">
            <div className="relative rounded-2xl overflow-hidden bg-slate-100 aspect-[16/10]">
              <img src={gallery[active]} alt={item.title} className="w-full h-full object-cover" />
              <div className="absolute top-4 left-4 flex gap-2">
                {item.condition && (
                  <span className="bg-[#1C3AC6] text-white text-xs font-bold px-3 py-1.5 rounded-full">{item.condition}</span>
                )}
                {item.verified !== false && (
                  <span className="bg-white text-[#0D1650] text-xs font-bold px-3 py-1.5 rounded-full inline-flex items-center gap-1">
                    <BadgeCheck className="w-3.5 h-3.5 text-[#00B512]" /> Terverifikasi
                  </span>
                )}
              </div>
              <div className="absolute top-4 right-4 flex gap-2">
                <button onClick={toggleLike} aria-label="Simpan" className="w-10 h-10 rounded-full bg-white/95 flex items-center justify-center shadow">
                  <Heart className={`w-5 h-5 ${liked ? "fill-red-500 text-red-500" : "text-slate-700"}`} />
                </button>
                <button onClick={share} aria-label="Bagikan" className="w-10 h-10 rounded-full bg-white/95 flex items-center justify-center shadow">
                  <Share2 className="w-5 h-5 text-slate-700" />
                </button>
              </div>
              {gallery.length > 1 && (
                <>
                  <button onClick={prev} aria-label="Foto sebelumnya" className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 flex items-center justify-center shadow">
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button onClick={next} aria-label="Foto berikutnya" className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 flex items-center justify-center shadow">
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <span className="absolute bottom-3 right-3 bg-black/60 text-white text-xs font-semibold px-2.5 py-1 rounded-full">
                    {active + 1} / {gallery.length}
                  </span>
                </>
              )}
            </div>
            <div className="hidden lg:grid grid-rows-2 gap-3">
              {gallery.slice(1, 3).map((g, i) => (
                <button key={g} onClick={() => setActive(i + 1)} className="rounded-2xl overflow-hidden bg-slate-100">
                  <img src={g} alt="" className="w-full h-full object-cover hover:scale-105 transition" />
                </button>
              ))}
            </div>
          </div>
        </Container>

        {/* Isi */}
        <Container className="mt-8 pb-16 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-10 items-start">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#1C3AC6]">{item.type} · Dijual</p>
            <h1 className="mt-2 text-2xl md:text-[34px] font-extrabold text-[#0D1650] leading-tight">{item.title}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-slate-600">
              <MapPin className="w-4 h-4" /> {item.location}
            </p>
            <div className="lg:hidden mt-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-2xl font-extrabold text-[#0D1650]">{formatRupiahShort(priceValue)}</p>
                {monthly > 0 && (
                  <p className="text-sm text-slate-600">
                    Est. cicilan <span className="font-bold text-[#0D1650]">{formatRupiah(monthly)}</span>/bln
                  </p>
                )}
              </div>
              <a href={waSurvey} target="_blank" rel="noopener noreferrer" className="h-11 px-4 rounded-full bg-[#00B512] text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0">
                <CalendarCheck className="w-4 h-4" /> Survei
              </a>
            </div>

            {specList.length > 0 && (
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                {specList.map(({ Icon, label, value }) => (
                  <div key={label} className="rounded-xl border border-slate-200 p-4">
                    <Icon className="w-5 h-5 text-[#1C3AC6]" />
                    <p className="mt-2 text-lg font-bold text-[#0D1650]">{value}</p>
                    <p className="text-xs text-slate-500">{label}</p>
                  </div>
                ))}
              </div>
            )}

            <section className="mt-10">
              <h2 className="text-xl font-extrabold text-[#0D1650]">Tentang properti ini</h2>
              <p className="mt-3 text-[16px] text-slate-600 leading-relaxed">
                {item.description ||
                  `${item.title} berlokasi di ${item.location}. ${item.type || "Properti"} dengan ${specs.kt || "-"} kamar tidur dan ${
                    specs.km || "-"
                  } kamar mandi, luas bangunan ${specs.lb || "-"} di atas tanah ${specs.lt || "-"}. Hubungi agen kami untuk jadwal survei dan informasi lengkap mengenai dokumen properti.`}
              </p>
            </section>

            {highlights.length > 0 && (
              <section className="mt-10 rounded-2xl border border-[#00B512]/30 bg-[#00B512]/5 p-6">
                <h2 className="text-xl font-extrabold text-[#0D1650]">Keunggulan &amp; promo developer</h2>
                <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {highlights.map((h) => (
                    <li key={h} className="flex items-start gap-3 text-[15px] font-semibold text-slate-800">
                      <CheckCircle2 className="w-5 h-5 text-[#00B512] shrink-0 mt-0.5" /> {h}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-slate-500">
                  Promo dari {item.developer || "developer"} dan dapat berubah sewaktu-waktu. Konfirmasi ke agen Huniaja untuk info terbaru.
                </p>
              </section>
            )}

            {access.length > 0 && (
              <section className="mt-10">
                <h2 className="text-xl font-extrabold text-[#0D1650]">Akses lokasi</h2>
                <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {access.map((a) => (
                    <li key={a} className="flex items-center gap-3 text-[15px] text-slate-700">
                      <MapPin className="w-5 h-5 text-[#1C3AC6] shrink-0" /> {a}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="mt-10">
              <h2 className="text-xl font-extrabold text-[#0D1650]">Detail</h2>
              <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 border-t border-slate-200">
                {details.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 py-3 border-b border-slate-200 sm:odd:pr-6 sm:even:pl-6">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="font-semibold text-slate-900 text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {facilities.length > 0 && (
              <section className="mt-10">
                <h2 className="text-xl font-extrabold text-[#0D1650]">Fasilitas</h2>
                <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {facilities.map((f) => (
                    <li key={f} className="flex items-center gap-3 text-[15px] text-slate-700">
                      <CheckCircle2 className="w-5 h-5 text-[#00B512] shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="mt-10 rounded-2xl bg-[#F6F7F9] p-6 md:p-8">
              <h2 className="text-xl font-extrabold text-[#0D1650]">Yang kami pastikan sebelum Anda membeli</h2>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-5">
                {CHECKS.map(({ Icon, title, desc }) => (
                  <div key={title}>
                    <span className="w-10 h-10 rounded-lg bg-[#1C3AC6] text-white flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </span>
                    <p className="mt-3 font-bold text-[#0D1650]">{title}</p>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Kartu agen */}
          <aside className="lg:sticky lg:top-24 rounded-2xl border border-slate-200 p-6 shadow-sm">
            <p className="text-sm text-slate-500">Harga</p>
            <p className="text-3xl font-extrabold text-[#0D1650] tracking-tight">{formatRupiahShort(priceValue)}</p>
            {monthly > 0 && (
              <p className="mt-1 text-sm text-slate-600">
                Est. cicilan <span className="font-bold text-[#0D1650]">{formatRupiah(monthly)}</span>/bln
                <span className="block text-xs text-slate-400">DP 20%, tenor 15 th, bunga 7,5% (estimasi)</span>
              </p>
            )}
            <div className="mt-6 space-y-3">
              <a href={waSurvey} target="_blank" rel="noopener noreferrer" className={`${btn.wa} w-full`}>
                <CalendarCheck className="w-5 h-5" /> Jadwalkan survei
              </a>
              <a href={waAsk} target="_blank" rel="noopener noreferrer" className={`${btn.outline} w-full`}>
                <MessageCircle className="w-5 h-5" /> Tanya agen
              </a>
              <Link to="/kpr" className="block text-center text-sm font-semibold text-[#1C3AC6] hover:underline pt-1">
                Hitung simulasi KPR lengkap
              </Link>
            </div>
            <div className="mt-6 pt-5 border-t border-slate-200 flex items-center gap-3">
              <span className="w-11 h-11 rounded-full bg-[#1C3AC6] text-white font-extrabold flex items-center justify-center">H</span>
              <div>
                <p className="font-bold text-[#0D1650]">Agen Huniaja</p>
                <p className="text-xs text-slate-500">Biasanya membalas dalam hitungan menit di jam kerja</p>
              </div>
            </div>
          </aside>
        </Container>

        {related.length > 0 && (
          <section className="py-16 bg-[#F6F7F9]">
            <Container>
              <h2 className="text-2xl font-extrabold text-[#0D1650]">Properti lain di {item.city}</h2>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {related.map((r) => (
                  <ListingCard key={r.id} item={r} />
                ))}
              </div>
            </Container>
          </section>
        )}
      </main>
      <Footer />
    </div>
  );
}
