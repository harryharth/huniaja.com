import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Search,
  ChevronDown,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MessageCircle,
} from "lucide-react";
import Header from "../components/Header";
import Footer from "../components/Footer";
import ListingCard from "../components/ListingCard";
import { allListings } from "../mock";
import { fetchProperties } from "../lib/publicApi";
import { priceValueOf, formatRupiahShort } from "../lib/format";
import { WA_URL } from "../components/ChatWidget";
import { Slider } from "../components/ui/slider";
import HjSelect from "../components/HjSelect";

const TYPES = ["Rumah", "Apartemen", "Villa", "Ruko"];
const CONDITIONS = ["Baru", "Second", "Lelang"];
const PRICE_MAX = 5000; // juta
const SORTS = [
  { value: "terbaru", label: "Terbaru" },
  { value: "termurah", label: "Harga terendah" },
  { value: "termahal", label: "Harga tertinggi" },
];

export default function CariPropertiPage() {
  const [searchParams] = useSearchParams();
  const [listings, setListings] = useState(allListings);
  const [type, setType] = useState(null);
  const [condition, setCondition] = useState(null);
  const [city, setCity] = useState("Semua");
  const [priceRange, setPriceRange] = useState([0, PRICE_MAX]);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("terbaru");
  const [page, setPage] = useState(1);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetchProperties().then((data) => {
      if (mounted && Array.isArray(data) && data.length) setListings(data);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Sinkron filter dari URL: ?q= ?type= ?max= (juta) ?tab=
  useEffect(() => {
    setQuery(searchParams.get("q") || "");
    const t = searchParams.get("type");
    setType(t && TYPES.includes(t) ? t : null);
    const max = Number(searchParams.get("max"));
    setPriceRange([0, max > 0 ? Math.min(max, PRICE_MAX) : PRICE_MAX]);
    const tab = (searchParams.get("tab") || "").toLowerCase();
    if (tab === "baru") setCondition("Baru");
    else if (tab === "second") setCondition("Second");
    setPage(1);
  }, [searchParams]);

  const cities = useMemo(() => {
    const set = new Set(listings.map((l) => l.city).filter(Boolean));
    return ["Semua", ...Array.from(set)];
  }, [listings]);

  // Pilihan filter hanya yang benar-benar ada datanya
  const availableTypes = useMemo(() => {
    const set = new Set(listings.map((l) => l.type).filter(Boolean));
    return [...TYPES.filter((t) => set.has(t)), ...Array.from(set).filter((t) => !TYPES.includes(t))];
  }, [listings]);

  const availableConditions = useMemo(() => {
    const set = new Set(listings.map((l) => l.condition).filter(Boolean));
    return [...CONDITIONS.filter((c) => set.has(c)), ...Array.from(set).filter((c) => !CONDITIONS.includes(c))];
  }, [listings]);

  // Batas atas slider mengikuti harga tertinggi (dibulatkan ke 100 juta)
  const priceMax = useMemo(() => {
    const top = Math.max(0, ...listings.map((l) => priceValueOf(l) / 1e6));
    return top > 0 ? Math.min(PRICE_MAX, Math.ceil(top / 100) * 100) : PRICE_MAX;
  }, [listings]);
  const upper = Math.min(priceRange[1], priceMax);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    const list = listings.filter((it) => {
      if (type && it.type !== type) return false;
      if (condition && it.condition !== condition) return false;
      if (city !== "Semua" && it.city !== city) return false;
      const juta = priceValueOf(it) / 1e6;
      if (juta && (juta < priceRange[0] || juta > priceRange[1])) return false;
      if (
        q &&
        !(
          (it.title || "").toLowerCase().includes(q) ||
          (it.location || "").toLowerCase().includes(q) ||
          (it.city || "").toLowerCase().includes(q)
        )
      )
        return false;
      return true;
    });
    if (sort === "termurah") return [...list].sort((a, b) => priceValueOf(a) - priceValueOf(b));
    if (sort === "termahal") return [...list].sort((a, b) => priceValueOf(b) - priceValueOf(a));
    return [...list].sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  }, [listings, type, condition, city, priceRange, query, sort]);

  const perPage = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

  const resetFilters = () => {
    setType(null);
    setCondition(null);
    setCity("Semua");
    setPriceRange([0, PRICE_MAX]);
    setQuery("");
    setPage(1);
  };

  const chip = (active) =>
    `h-9 px-3.5 rounded-lg text-[13px] font-semibold border transition ${
      active
        ? "bg-[#001DF3] text-white border-[#001DF3]"
        : "bg-white text-slate-700 border-slate-300 hover:border-[#001DF3]"
    }`;

  return (
    <div className="min-h-screen bg-white">
      <Header />

      <section className="bg-[#F6F7F9] border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-8 md:py-10">
          <h1 className="text-2xl md:text-[32px] font-extrabold text-[#101828] tracking-tight">
            Properti Dijual
          </h1>
          <p className="mt-1 text-slate-600">
            Listing terverifikasi oleh agen Huniaja. Tanyakan langsung ketersediaan dan jadwal survei.
          </p>
          <div className="mt-5 flex items-center gap-2 bg-white border border-slate-300 rounded-lg px-3 max-w-xl focus-within:border-[#001DF3]">
            <Search className="w-5 h-5 text-slate-400" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Cari lokasi atau nama properti"
              className="h-11 w-full outline-none text-[15px]"
              aria-label="Cari properti"
            />
          </div>
        </div>
      </section>

      <section className="py-8 md:py-10">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <div className="lg:hidden mb-4">
            <button
              onClick={() => setMobileFilterOpen((v) => !v)}
              className="w-full h-11 rounded-lg border border-slate-300 flex items-center justify-between px-4 text-sm font-semibold text-[#101828]"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4" /> Filter properti
              </span>
              <ChevronDown className={`w-4 h-4 transition ${mobileFilterOpen ? "rotate-180" : ""}`} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <aside className={`lg:col-span-3 ${mobileFilterOpen ? "block" : "hidden lg:block"}`}>
              <div className="lg:sticky lg:top-24 space-y-7">
                {availableTypes.length > 1 && (
                <FilterGroup title="Tipe properti">
                  <div className="flex flex-wrap gap-2">
                    {availableTypes.map((t) => (
                      <button
                        key={t}
                        onClick={() => {
                          setType(type === t ? null : t);
                          setPage(1);
                        }}
                        className={chip(type === t)}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </FilterGroup>
                )}

                {availableConditions.length > 1 && (
                <FilterGroup title="Kondisi">
                  <div className="flex flex-wrap gap-2">
                    {availableConditions.map((c) => (
                      <button
                        key={c}
                        onClick={() => {
                          setCondition(condition === c ? null : c);
                          setPage(1);
                        }}
                        className={chip(condition === c)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </FilterGroup>
                )}

                <FilterGroup title="Rentang harga">
                  <p className="text-sm font-semibold text-[#101828] mb-3">
                    {formatRupiahShort(priceRange[0] * 1e6) === "Hubungi Agen"
                      ? "Rp 0"
                      : formatRupiahShort(priceRange[0] * 1e6)}{" "}
                    – {formatRupiahShort(upper * 1e6)}
                  </p>
                  <Slider
                    value={[priceRange[0], upper]}
                    min={0}
                    max={priceMax}
                    step={25}
                    onValueChange={(v) => {
                      setPriceRange(v);
                      setPage(1);
                    }}
                  />
                </FilterGroup>

                <FilterGroup title="Lokasi">
                  <div className="flex flex-wrap gap-2">
                    {cities.map((c) => (
                      <button
                        key={c}
                        onClick={() => {
                          setCity(c);
                          setPage(1);
                        }}
                        className={chip(city === c)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </FilterGroup>

                <button
                  onClick={resetFilters}
                  className="w-full h-10 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:border-[#001DF3] transition"
                >
                  Reset filter
                </button>

                <div className="rounded-xl bg-[#001DF3] p-5 text-white">
                  <p className="font-bold">Belum menemukan yang cocok?</p>
                  <p className="mt-1 text-sm text-white/85">
                    Sampaikan kriteria Anda, agen kami carikan dari jaringan listing kami.
                  </p>
                  <a
                    href={WA_URL("Halo Huniaja, tolong bantu carikan properti sesuai kriteria saya.")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 h-10 rounded-full bg-[#00B512] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#009E0F] transition"
                  >
                    <MessageCircle className="w-4 h-4" /> Minta dicarikan
                  </a>
                </div>
              </div>
            </aside>

            <div className="lg:col-span-9">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <p className="text-sm text-slate-600">
                  <span className="font-bold text-[#101828]">{filtered.length}</span> properti ditemukan
                  {city !== "Semua" && (
                    <span className="ml-1 inline-flex items-center gap-1">
                      · <MapPin className="w-3.5 h-3.5" /> {city}
                    </span>
                  )}
                </p>
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  Urutkan
                  <HjSelect
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                    icon="swap_vert"
                    aria-label="Urutkan"
                    className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#101828] outline-none"
                  >
                    {SORTS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </HjSelect>
                </label>
              </div>

              {paged.length ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {paged.map((item, i) => (
                    <ListingCard key={item.id + i} item={item} />
                  ))}
                </div>
              ) : (
                <div className="text-center py-20 border border-dashed border-slate-300 rounded-xl">
                  <p className="font-semibold text-[#101828]">Belum ada properti yang cocok</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Ubah filter atau minta agen kami mencarikan untuk Anda.
                  </p>
                  <button
                    onClick={resetFilters}
                    className="mt-4 h-10 px-5 rounded-lg border border-slate-300 text-sm font-semibold"
                  >
                    Reset filter
                  </button>
                </div>
              )}

              {filtered.length > perPage && (
                <div className="flex justify-center items-center gap-2 mt-10 flex-wrap">
                  <button
                    onClick={() => setPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    aria-label="Halaman sebelumnya"
                    className="w-10 h-10 rounded-lg border border-slate-300 flex items-center justify-center disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={`w-10 h-10 rounded-lg text-sm font-semibold ${
                        p === currentPage
                          ? "bg-[#001DF3] text-white"
                          : "border border-slate-300 text-slate-700 hover:border-[#001DF3]"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    aria-label="Halaman berikutnya"
                    className="w-10 h-10 rounded-lg border border-slate-300 flex items-center justify-center disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

function FilterGroup({ title, children }) {
  return (
    <div>
      <h3 className="text-sm font-bold text-[#101828] mb-3">{title}</h3>
      {children}
    </div>
  );
}
