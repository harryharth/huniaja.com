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
import { Container } from "../components/site/ui";
import { allListings } from "../mock";
import { WA_URL } from "../components/ChatWidget";
import { fetchProperties, fetchProperty } from "../lib/publicApi";
import { useAuth } from "../context/AuthContext";
import ReportListing from "../components/market/ReportListing";
import SurveyRequest from "../components/market/SurveyRequest";
import { userApi } from "../lib/market";
import { useSeo } from "../lib/seo";
import { priceValueOf, formatRupiahShort, formatRupiah, monthlyInstallment } from "../lib/format";

const USER_API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const CHECKS = [
  { Icon: FileCheck2, title: "Dokumen diperiksa", desc: "Sertifikat, PBG/IMB, dan PBB dicocokkan sebelum transaksi." },
  { Icon: ShieldCheck, title: "Survei lokasi gratis", desc: "Jadwalkan kunjungan ke lokasi bersama tim Huniaja tanpa biaya." },
  { Icon: Landmark, title: "Dibantu urus KPR", desc: "Tim Huniaja membantu simulasi, kelengkapan dokumen, dan pengajuan ke bank." },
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

  // Judul dan deskripsi halaman untuk Google dan pratinjau tautan (P1-3).
  useSeo(
    item
      ? {
          title: `${item.title}${item.city ? `, ${item.city}` : ""} | Huniaja`,
          description: `${item.type || "Properti"} dijual di ${item.location || item.city || "Indonesia"}${
            priceValueOf(item) ? `, harga ${formatRupiahShort(priceValueOf(item))}` : ""
          }. Lihat foto, spesifikasi, simulasi KPR, dan jadwalkan survei lewat Huniaja.`.slice(0, 160),
          path: `/properti/${item.id}`,
          image: item.image || undefined,
        }
      : {}
  );

  if (notFound) return <Navigate to="/cari-properti" replace />;
  if (!item) return null;

  // Hanya foto asli listing, tanpa foto pengganti dari luar.
  const gallery = [item.image, ...(item.gallery || []).filter((g) => g && g !== item.image)].filter(Boolean);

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
    <div className="min-h-screen bg-[#F5F7FC]">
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
          {/* Foto utama dan dua foto samping selalu sama tinggi; foto berikutnya ikut bergeser saat foto utama diganti.
            Kolom memakai lebar dan jarak yang sama dengan isi di bawah (1fr | 380px, jarak 32px), jadi foto samping,
            kartu Harga, dan kartu Tim Huniaja berada di satu garis kiri-kanan. */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-3 lg:gap-x-8 lg:h-[540px]">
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
        <Container className="mt-6 lg:mt-8 pb-16 grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 lg:gap-8 items-start">
          <div className="min-w-0 rounded-[24px] lg:rounded-[32px] bg-white p-5 sm:p-7 lg:p-9 shadow-[0_12px_32px_rgba(10,18,64,0.06)]">
            <span className="inline-block rounded-full bg-[#FFC928] text-[#0A1240] text-[12.5px] font-extrabold px-3.5 py-[7px]">{[item.type, "Dijual"].filter(Boolean).join(" · ")}</span>
            <h1 className="mt-3 text-[26px] md:text-[36px] font-extrabold text-[#0A1240] leading-[1.1] tracking-[-0.03em]">{item.title}</h1>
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
              <SurveyRequest item={item} priceLabel={formatRupiahShort(priceValue)} className="h-11 px-4 rounded-full bg-[#001DF3] text-white text-sm font-bold inline-flex items-center gap-2 shrink-0">
                <CalendarCheck className="w-4 h-4" aria-hidden="true" /> Survei
              </SurveyRequest>
            </div>

            {specList.length > 0 && (
              <dl className="mt-6 grid grid-cols-2 gap-2.5">
                {specList.map(({ Icon, label, value }, n) => (
                  <div
                    key={label}
                    className={`flex items-center gap-3 rounded-2xl bg-[#F5F7FC] p-3.5 sm:p-4 ${n === specList.length - 1 && n % 2 === 0 ? "col-span-2" : ""}`}
                  >
                    <span className="w-10 h-10 shrink-0 rounded-xl bg-white text-[#001DF3] inline-flex items-center justify-center shadow-[0_6px_14px_rgba(10,18,64,0.06)]">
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
                  } kamar mandi, luas bangunan ${specs.lb || "-"} di atas tanah ${specs.lt || "-"}. Hubungi tim Huniaja untuk jadwal survei dan informasi lengkap mengenai dokumen properti.`}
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
                  Promo dari {item.developer || "developer"} dan dapat berubah sewaktu-waktu. Konfirmasi ke tim Huniaja untuk info terbaru.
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

            <section className="relative mt-10 rounded-[24px] bg-[linear-gradient(120deg,#0A3BFF,#001DF3_55%,#0016C4)] text-white p-6 md:p-8 overflow-hidden">
              <div className="absolute right-5 top-5 w-[110px] h-[70px] bg-[radial-gradient(rgba(255,255,255,0.4)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none" aria-hidden="true" />
              <h2 className="relative text-xl font-extrabold">Yang kami pastikan sebelum Anda membeli</h2>
              <div className="relative mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {CHECKS.map(({ Icon, title, desc }) => (
                  <div key={title} className="rounded-2xl bg-white text-[#0A1240] p-4 shadow-[0_14px_30px_rgba(10,18,64,0.18)]">
                    <span className="w-10 h-10 rounded-xl bg-[#001DF3]/10 text-[#001DF3] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </span>
                    <p className="mt-3 font-extrabold">{title}</p>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Kartu harga & kontak */}
          <aside className="lg:sticky lg:top-24 space-y-3">
            <div className="relative rounded-[24px] bg-[linear-gradient(120deg,#0A3BFF,#001DF3_55%,#0016C4)] text-white p-6 overflow-hidden">
              <div className="absolute right-4 top-4 w-[90px] h-[60px] bg-[radial-gradient(rgba(255,255,255,0.4)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none" aria-hidden="true" />
              <p className="relative text-sm text-white/75">Harga</p>
              <p className="relative text-[32px] font-extrabold tracking-[-0.03em] tabular-nums">{formatRupiahShort(priceValue)}</p>
              {monthly > 0 && (
                <>
                  <span className="relative mt-2 inline-block rounded-full bg-[#FFC928] text-[#0A1240] text-[12.5px] font-extrabold px-3.5 py-[7px] tabular-nums">
                    Est. cicilan {formatRupiah(monthly)}/bln*
                  </span>
                  <span className="relative mt-2 block text-xs text-white/65">*DP 20%, tenor 15 th, bunga 7,5% (estimasi). Angka pasti mengikuti bank.</span>
                </>
              )}
              <div className="relative mt-6 space-y-2.5">
                <SurveyRequest item={item} priceLabel={formatRupiahShort(priceValue)} className="w-full h-12 rounded-full bg-white text-[#001DF3] font-extrabold inline-flex items-center justify-center gap-2 hover:bg-white/90 transition" />
                <a href={waAsk} target="_blank" rel="noopener noreferrer" className="w-full h-12 rounded-full border border-white/40 text-white font-bold inline-flex items-center justify-center gap-2 hover:bg-white/10 transition">
                  <MessageCircle className="w-5 h-5" /> Tanya tim Huniaja
                </a>
              </div>
            </div>
            <div className="rounded-[24px] bg-white p-5 shadow-[0_12px_32px_rgba(10,18,64,0.06)]">
              <div className="flex items-center gap-3">
                <span className="w-11 h-11 rounded-full bg-[#001DF3] text-white font-extrabold flex items-center justify-center shrink-0">H</span>
                <div>
                  <p className="font-extrabold text-[#0A1240]">Tim Huniaja</p>
                  <p className="text-xs text-slate-500">Hubungi lewat WhatsApp untuk survei, KPR, dan pertanyaan dokumen.</p>
                </div>
              </div>
              <Link to="/kpr" className="mt-4 flex items-center justify-center h-11 rounded-full bg-[#F5F7FC] text-sm font-bold text-[#001DF3] hover:bg-[#EEF1FF]">
                Hitung simulasi KPR lengkap
              </Link>
              {liveId && (
                <div className="text-center pt-3">
                  <ReportListing itemId={liveId} title={item.title} />
                </div>
              )}
            </div>
          </aside>
        </Container>

        {related.length > 0 && (
          <section className="pb-16">
            <Container>
              <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-[#0A1240]">Properti lain di {item.city}</h2>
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
