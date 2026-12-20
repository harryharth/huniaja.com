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
import ReportListing from "../components/market/ReportListing";
import { userApi } from "../lib/market";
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

  // Signed-in buyers see live listings in "Terakhir dilihat" (the server ignores unknown ids).
  const liveId = item && !allListings.some((l) => l.id === item.id) ? item.id : "";
  useEffect(() => {
    if (user && liveId) userApi.post("/me/viewed", { item_id: liveId }).catch(() => {});
  }, [user, liveId]);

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

  // Nilai "0", "0 m²", atau "-" dianggap belum diisi.
  const filled = (v) => v != null && !/^\s*(0+([.,]0+)?(\s*m²?)?|-)?\s*$/i.test(String(v));
  // Ringkasan fakta utama: spesifikasi yang terisi, dilengkapi info umum supaya baris selalu penuh.
  const specList = [
    { Icon: BedDouble, label: "Kamar tidur", value: specs.kt },
    { Icon: Bath, label: "Kamar mandi", value: specs.km },
    { Icon: Ruler, label: "Luas tanah", value: specs.lt },
    { Icon: Home, label: "Luas bangunan", value: specs.lb },
    { Icon: Home, label: "Tipe properti", value: item.type },
    { Icon: CheckCircle2, label: "Kondisi", value: item.condition },
    { Icon: BadgeCheck, label: "Developer", value: item.developer },
    { Icon: MapPin, label: "Kota", value: item.city },
  ].filter((s) => filled(s.value)).slice(0, 4);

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
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-[#001DF3]"
          >
            <ArrowLeft className="w-4 h-4" /> Kembali ke daftar properti
          </Link>
        </Container>

        {/* Galeri */}
        <Container className="mt-4">
          {/* Foto utama dan dua foto samping selalu sama tinggi; foto berikutnya ikut bergeser saat foto utama diganti. */}
          <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-3 lg:h-[540px]">
            <div className="group relative rounded-[24px] overflow-hidden bg-slate-100 aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:h-full">
              {gallery.map((g, n) => (
                <img
                  key={`${g}-${n}`}
                  src={g}
                  alt={n === active ? item.title : ""}
                  loading={n === 0 ? "eager" : "lazy"}
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-out ${n === active ? "opacity-100" : "opacity-0"}`}
                />
              ))}
              <span className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#060A1F]/45 to-transparent pointer-events-none" aria-hidden="true" />
              <span className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#060A1F]/55 to-transparent pointer-events-none" aria-hidden="true" />
              <div className="absolute top-4 left-4 flex gap-2">
                {item.condition && (
                  <span className="bg-[#060A1F]/55 backdrop-blur-md border border-white/15 text-white text-[12px] font-semibold px-3 py-1.5 rounded-full">{item.condition}</span>
                )}
                {item.verified !== false && (
                  <span className="bg-[#060A1F]/55 backdrop-blur-md border border-white/15 text-white text-[12px] font-semibold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5">
                    <BadgeCheck className="w-3.5 h-3.5 text-[#4ADE5C]" aria-hidden="true" /> Terverifikasi
                  </span>
                )}
              </div>
              <div className="absolute top-4 right-4 flex gap-2">
                <button onClick={toggleLike} aria-label={liked ? "Hapus dari simpanan" : "Simpan"} aria-pressed={liked} className="w-10 h-10 rounded-full bg-[#060A1F]/55 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-white hover:text-[#101828] transition">
                  <Heart className={`w-[18px] h-[18px] ${liked ? "fill-red-500 text-red-500" : ""}`} />
                </button>
                <button onClick={share} aria-label="Bagikan" className="w-10 h-10 rounded-full bg-[#060A1F]/55 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-white hover:text-[#101828] transition">
                  <Share2 className="w-[18px] h-[18px]" />
                </button>
              </div>
              {gallery.length > 1 && (
                <>
                  <button onClick={prev} aria-label="Foto sebelumnya" className="absolute left-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 backdrop-blur text-[#101828] flex items-center justify-center shadow-lg opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition">
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button onClick={next} aria-label="Foto berikutnya" className="absolute right-4 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 backdrop-blur text-[#101828] flex items-center justify-center shadow-lg opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition">
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <div className="absolute left-4 right-4 bottom-4 flex items-center justify-between gap-3">
                    <div className="flex gap-1.5">
                      {gallery.map((g, n) => (
                        <button
                          key={`dot-${n}`}
                          onClick={() => setActive(n)}
                          aria-label={`Foto ${n + 1}`}
                          aria-current={n === active ? "true" : undefined}
                          className={`h-1.5 rounded-full transition-all duration-500 ${n === active ? "w-7 bg-white" : "w-1.5 bg-white/55 hover:bg-white/80"}`}
                        />
                      ))}
                    </div>
                    <span className="bg-[#060A1F]/55 backdrop-blur-md border border-white/15 text-white text-[12px] font-semibold px-3 py-1 rounded-full tabular-nums">
                      {active + 1} / {gallery.length}
                    </span>
                  </div>
                </>
              )}
            </div>
            <div className="hidden lg:grid grid-rows-2 gap-3 h-full min-h-0">
              {[1, 2].map((k) => {
                const n = (active + k) % gallery.length;
                const more = k === 2 && gallery.length > 3;
                if (gallery.length <= k) return <div key={k} className="rounded-[24px] bg-slate-100" aria-hidden="true" />;
                return (
                  <button
                    key={k}
                    onClick={() => setActive(n)}
                    aria-label={`Tampilkan foto ${n + 1} dari ${gallery.length}`}
                    className="group relative rounded-[24px] overflow-hidden bg-slate-100 min-h-0"
                  >
                    <img src={gallery[n]} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-700" />
                    {more && (
                      <span className="absolute inset-0 bg-[#060A1F]/45 group-hover:bg-[#060A1F]/55 transition flex items-end p-4">
                        <span className="rounded-full bg-white text-[#101828] text-[13px] font-semibold px-4 py-2">+{gallery.length - 3} foto lainnya</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </Container>

        {/* Isi */}
        <Container className="mt-8 pb-16 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-10 items-start">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#001DF3]">{item.type} · Dijual</p>
            <h1 className="mt-2 text-2xl md:text-[34px] font-extrabold text-[#101828] leading-tight">{item.title}</h1>
            <p className="mt-2 flex items-center gap-1.5 text-slate-600">
              <MapPin className="w-4 h-4" /> {item.location}
            </p>
            <div className="lg:hidden mt-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-2xl font-extrabold text-[#101828]">{formatRupiahShort(priceValue)}</p>
                {monthly > 0 && (
                  <p className="text-sm text-slate-600">
                    Est. cicilan <span className="font-bold text-[#101828]">{formatRupiah(monthly)}</span>/bln
                  </p>
                )}
              </div>
              <a href={waSurvey} target="_blank" rel="noopener noreferrer" className="h-11 px-4 rounded-full bg-[#00B512] text-white text-sm font-semibold inline-flex items-center gap-2 shrink-0">
                <CalendarCheck className="w-4 h-4" /> Survei
              </a>
            </div>

            {specList.length > 0 && (
              <dl className="mt-6 grid grid-cols-2 rounded-2xl border border-slate-200 bg-white overflow-hidden">
                {specList.map(({ Icon, label, value }, n) => (
                  <div
                    key={label}
                    className={`flex items-center gap-3 p-4 sm:p-5 ${n % 2 ? "border-l border-slate-200" : ""} ${n >= 2 ? "border-t border-slate-200" : ""} ${n === specList.length - 1 && n % 2 === 0 ? "col-span-2" : ""}`}
                  >
                    <span className="w-10 h-10 shrink-0 rounded-xl bg-[#001DF3]/[0.07] text-[#001DF3] inline-flex items-center justify-center">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <dt className="text-[12px] text-slate-500">{label}</dt>
                      <dd className="text-[15px] font-bold text-[#101828] truncate" title={String(value)}>{value}</dd>
                    </span>
                  </div>
                ))}
              </dl>
            )}

            <section className="mt-10">
              <h2 className="text-xl font-extrabold text-[#101828]">Tentang properti ini</h2>
              <p className="mt-3 text-[16px] text-slate-600 leading-relaxed">
                {item.description ||
                  `${item.title} berlokasi di ${item.location}. ${item.type || "Properti"} dengan ${specs.kt || "-"} kamar tidur dan ${
                    specs.km || "-"
                  } kamar mandi, luas bangunan ${specs.lb || "-"} di atas tanah ${specs.lt || "-"}. Hubungi agen kami untuk jadwal survei dan informasi lengkap mengenai dokumen properti.`}
              </p>
            </section>

            {highlights.length > 0 && (
              <section className="mt-10 rounded-2xl border border-[#00B512]/30 bg-[#00B512]/5 p-6">
                <h2 className="text-xl font-extrabold text-[#101828]">Keunggulan &amp; promo developer</h2>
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
                <h2 className="text-xl font-extrabold text-[#101828]">Akses lokasi</h2>
                <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {access.map((a) => (
                    <li key={a} className="flex items-center gap-3 text-[15px] text-slate-700">
                      <MapPin className="w-5 h-5 text-[#001DF3] shrink-0" /> {a}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="mt-10">
              <h2 className="text-xl font-extrabold text-[#101828]">Detail</h2>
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
                <h2 className="text-xl font-extrabold text-[#101828]">Fasilitas</h2>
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
              <h2 className="text-xl font-extrabold text-[#101828]">Yang kami pastikan sebelum Anda membeli</h2>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-5">
                {CHECKS.map(({ Icon, title, desc }) => (
                  <div key={title}>
                    <span className="w-10 h-10 rounded-lg bg-[#001DF3] text-white flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </span>
                    <p className="mt-3 font-bold text-[#101828]">{title}</p>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Kartu agen */}
          <aside className="lg:sticky lg:top-24 rounded-2xl border border-slate-200 p-6 shadow-sm">
            <p className="text-sm text-slate-500">Harga</p>
            <p className="text-3xl font-extrabold text-[#101828] tracking-tight">{formatRupiahShort(priceValue)}</p>
            {monthly > 0 && (
              <p className="mt-1 text-sm text-slate-600">
                Est. cicilan <span className="font-bold text-[#101828]">{formatRupiah(monthly)}</span>/bln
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
              <Link to="/kpr" className="block text-center text-sm font-semibold text-[#001DF3] hover:underline pt-1">
                Hitung simulasi KPR lengkap
              </Link>
              {liveId && (
                <div className="text-center pt-1">
                  <ReportListing itemId={liveId} title={item.title} />
                </div>
              )}
            </div>
            <div className="mt-6 pt-5 border-t border-slate-200 flex items-center gap-3">
              <span className="w-11 h-11 rounded-full bg-[#001DF3] text-white font-extrabold flex items-center justify-center">H</span>
              <div>
                <p className="font-bold text-[#101828]">Agen Huniaja</p>
                <p className="text-xs text-slate-500">Biasanya membalas dalam hitungan menit di jam kerja</p>
              </div>
            </div>
          </aside>
        </Container>

        {related.length > 0 && (
          <section className="py-16 bg-[#F6F7F9]">
            <Container>
              <h2 className="text-2xl font-extrabold text-[#101828]">Properti lain di {item.city}</h2>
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
