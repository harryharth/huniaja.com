import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, ChevronLeft, ChevronRight, X } from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import MarketCard, { useFavorites } from "../../components/market/MarketCard";
import { CompareBar } from "./ProjectsPage";
import { userApi, shortRupiah, rememberRef } from "../../lib/market";
import { useSeo, SITE_URL } from "../../lib/seo";
import HjSelect from "../../components/HjSelect";
import AppProjectListMobile from "../../components/market/AppProjectListMobile";

/* Pencarian properti: proyek developer + listing Huniaja dari /api/search.
   Semua filter tersimpan di URL sehingga hasil bisa dibagikan dan diindeks.
   /cari-properti/lokasi/:city dan /cari-properti/kategori/:category adalah halaman landing SEO. */

const PRICE_STEPS = [300e6, 500e6, 750e6, 1e9, 1.5e9, 2e9, 3e9, 5e9, 10e9];
const SORTS = [
  { value: "relevant", label: "Paling relevan" },
  { value: "newest", label: "Terbaru" },
  { value: "price_asc", label: "Harga terendah" },
  { value: "price_desc", label: "Harga tertinggi" },
  { value: "popular", label: "Paling diminati" },
];
const FILTER_KEYS = ["q", "offer", "province", "city", "district", "category", "kind", "condition", "price_min", "price_max", "lt_min", "lb_min", "kt_min", "km_min", "available", "developer"];
const RENT_STEPS = [2e6, 5e6, 10e6, 25e6, 50e6, 100e6, 250e6];
// Old links (?type=Rumah&max=1500) from the previous search page keep working.
const LEGACY_TYPE = { rumah: "rumah", apartemen: "apartemen", villa: "villa", ruko: "ruko", tanah: "tanah" };

const field =
  "w-full h-11 rounded-xl border border-slate-200 bg-white px-3 text-[14px] text-[#101828] outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15";

// Short human label for a saved search, e.g. "Ruko disewakan Â· bogor Â· maks. Rp 50 Jt".
function describe(f) {
  const parts = [];
  if (f.q) parts.push(`"${f.q}"`);
  const what = f.category ? f.category.charAt(0).toUpperCase() + f.category.slice(1) : "Properti";
  parts.push(`${what} ${f.offer === "rent" ? "disewakan" : f.offer === "sale" ? "dijual" : ""}`.trim());
  const area = [f.district, f.city, f.province].filter(Boolean).map((s) => s.replace(/-/g, " "))[0];
  if (area) parts.push(`di ${area}`);
  if (f.price_max) parts.push(`maks. ${shortRupiah(Number(f.price_max))}`);
  if (f.kt_min) parts.push(`${f.kt_min}+ KT`);
  if (f.km_min) parts.push(`${f.km_min}+ KM`);
  return parts.join(", ");
}

function Label({ htmlFor, children }) {
  return (
    <label htmlFor={htmlFor} className="block text-[12.5px] font-semibold text-slate-600 mb-1">
      {children}
    </label>
  );
}

export default function SearchPage() {
  const { city: cityParam, category: catParam } = useParams();
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const favs = useFavorites();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [qText, setQText] = useState(sp.get("q") || "");

  // Filters = path params (landing pages) + query string.
  const filters = useMemo(() => {
    const f = {};
    FILTER_KEYS.forEach((k) => sp.get(k) && (f[k] = sp.get(k)));
    if (cityParam) f.city = cityParam;
    if (catParam) f.category = catParam;
    const legacyType = (sp.get("type") || "").toLowerCase();
    if (!f.category && LEGACY_TYPE[legacyType]) f.category = LEGACY_TYPE[legacyType];
    if (!f.price_max && Number(sp.get("max")) > 0) f.price_max = String(Number(sp.get("max")) * 1e6);
    return f;
  }, [sp, cityParam, catParam]);
  // With a keyword the server ranks by relevance unless another order is chosen.
  const sort = sp.get("sort") || (sp.get("q") ? "relevant" : "newest");
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const key = JSON.stringify([filters, sort, page]);

  useEffect(() => {
    rememberRef();
  }, []);
  useEffect(() => setQText(sp.get("q") || ""), [sp]);

  useEffect(() => {
    let live = true;
    setFailed(false);
    userApi
      .get("/search", { params: { ...filters, sort, page, per_page: 12 } })
      .then((r) => live && setData(r.data))
      .catch(() => live && setFailed(true));
    // Remember this search on the account (signed-in users; visitors get a 401 that is ignored).
    const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v)).toString();
    if (qs && page === 1) {
      const t = setTimeout(() => userApi.post("/me/search-history", { params: qs, label: describe(filters) }).catch(() => {}), 1500);
      return () => {
        live = false;
        clearTimeout(t);
      };
    }
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Changing a filter goes back to page 1. Landing-page filters (city/category in the path)
  // move into the query string so the base /cari-properti URL is used for combined filters.
  const update = (patch) => {
    const next = { ...filters, sort, ...patch };
    delete next.page;
    if (patch.page) next.page = patch.page;
    const defSort = next.q ? "relevant" : "newest";
    const qs = new URLSearchParams(Object.entries(next).filter(([k, v]) => v && !(k === "sort" && v === defSort)));
    const onlyCity = cityParam && Object.keys(patch).every((k) => k === "page" || k === "sort");
    const onlyCat = catParam && Object.keys(patch).every((k) => k === "page" || k === "sort");
    if (onlyCity || onlyCat) {
      qs.delete(onlyCity ? "city" : "category");
      setSp(qs);
    } else {
      navigate(`/cari-properti${qs.toString() ? `?${qs}` : ""}`);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const set = (k) => (e) => update({ [k]: e.target.value });
  // A new province or city resets the district below it; changing sale/rent resets the price range.
  const setArea = (k) => (e) => update(k === "province" ? { province: e.target.value, city: "", district: "" } : k === "city" ? { city: e.target.value, district: "" } : { [k]: e.target.value });
  const isRent = filters.offer === "rent";
  const steps = isRent ? RENT_STEPS : PRICE_STEPS;

  const facets = data ? { provinces: [], districts: [], offers: [], ...data.facets } : { cities: [], categories: [], provinces: [], districts: [], offers: [] };
  const cityName = filters.city ? (facets.cities.find((c) => c.slug === filters.city || c.name.toLowerCase() === filters.city) || {}).name : "";
  const catName = filters.category ? (facets.categories.find((c) => c.slug === filters.category) || {}).name : "";

  const verb = isRent ? "disewakan" : "dijual";
  const heading = catName && cityName ? `${catName} ${verb} di ${cityName}` : catName ? `${catName} ${verb}` : cityName ? `Properti ${verb} di ${cityName}` : isRent ? "Cari properti disewakan" : "Cari properti dijual";
  const path = cityParam ? `/cari-properti/lokasi/${cityParam}` : catParam ? `/cari-properti/kategori/${catParam}` : "/cari-properti";
  useSeo({
    title: `${heading} | Huniaja`,
    description: `${heading}${data ? `: ${data.total} listing aktif` : ""} dari developer terverifikasi. Filter harga, lokasi, luas tanah, luas bangunan, kamar tidur, dan kamar mandi di Huniaja.`,
    path,
    jsonLd: data
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: heading,
          numberOfItems: data.total,
          itemListElement: data.items.map((l, i) => ({ "@type": "ListItem", position: (data.page - 1) * data.per_page + i + 1, url: SITE_URL + l.url, name: l.title })),
        }
      : undefined,
  });

  const active = Object.keys(filters).filter((k) => k !== "q" || filters.q);
  const filterForm = (
    <div className="space-y-4">
      <div role="radiogroup" aria-label="Jenis transaksi" className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#EEF1FB]">
        {[["", "Semua"], ["sale", "Dijual"], ["rent", "Disewakan"]].map(([v, l]) => (
          <button
            key={v || "all"}
            type="button"
            role="radio"
            aria-checked={(filters.offer || "") === v}
            onClick={() => update({ offer: v, price_min: "", price_max: "" })}
            className={`h-9 rounded-full text-[13.5px] font-bold ${(filters.offer || "") === v ? "bg-[#001DF3] text-white shadow-sm" : "text-slate-600 hover:text-[#101828]"}`}
          >
            {l}
          </button>
        ))}
      </div>
      <div>
        <Label htmlFor="f-kind">Sumber listing</Label>
        <HjSelect icon="domain" aria-label="Sumber listing" id="f-kind" className={field} value={filters.kind || ""} onChange={set("kind")}>
          <option value="">Semua</option>
          <option value="project">Proyek baru dari developer</option>
          <option value="listing">Listing Huniaja</option>
        </HjSelect>
      </div>
      <div>
        <Label htmlFor="f-prov">Provinsi</Label>
        <HjSelect icon="map" aria-label="Provinsi" id="f-prov" className={field} value={filters.province || ""} onChange={setArea("province")}>
          <option value="">Semua provinsi</option>
          {facets.provinces.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>
          ))}
        </HjSelect>
      </div>
      <div>
        <Label htmlFor="f-city">Kota / kabupaten</Label>
        <HjSelect icon="location_on" aria-label="Kota atau kabupaten" id="f-city" className={field} value={filters.city || ""} onChange={setArea("city")}>
          <option value="">Semua kota</option>
          {facets.cities.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>
          ))}
        </HjSelect>
      </div>
      {facets.districts.length > 0 && (
        <div>
          <Label htmlFor="f-dist">Kecamatan</Label>
          <HjSelect icon="pin_drop" aria-label="Kecamatan" id="f-dist" className={field} value={filters.district || ""} onChange={setArea("district")}>
            <option value="">Semua kecamatan</option>
            {facets.districts.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>
            ))}
          </HjSelect>
        </div>
      )}
      <div>
        <Label htmlFor="f-cat">Jenis properti</Label>
        <HjSelect icon="home_work" aria-label="Jenis properti" id="f-cat" className={field} value={filters.category || ""} onChange={set("category")}>
          <option value="">Semua jenis</option>
          {facets.categories.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name} ({c.count})</option>
          ))}
        </HjSelect>
      </div>
      <div>
        <Label htmlFor="f-cond">Kondisi</Label>
        <HjSelect icon="new_releases" aria-label="Kondisi" id="f-cond" className={field} value={filters.condition || ""} onChange={set("condition")}>
          <option value="">Semua kondisi</option>
          <option value="baru">Baru</option>
          <option value="second">Second</option>
          <option value="lelang">Lelang</option>
        </HjSelect>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor="f-pmin">{isRent ? "Sewa min." : "Harga min."}</Label>
          <HjSelect icon="payments" aria-label={isRent ? "Harga sewa minimal" : "Harga minimal"} id="f-pmin" className={field} value={filters.price_min || ""} onChange={set("price_min")}>
            <option value="">Bebas</option>
            {steps.map((v) => <option key={v} value={v}>{shortRupiah(v)}</option>)}
          </HjSelect>
        </div>
        <div>
          <Label htmlFor="f-pmax">{isRent ? "Sewa maks." : "Harga maks."}</Label>
          <HjSelect icon="payments" aria-label={isRent ? "Harga sewa maksimal" : "Harga maksimal"} id="f-pmax" className={field} value={filters.price_max || ""} onChange={set("price_max")}>
            <option value="">Bebas</option>
            {steps.map((v) => <option key={v} value={v}>{shortRupiah(v)}</option>)}
          </HjSelect>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor="f-lt">Luas tanah min.</Label>
          <HjSelect icon="landscape" aria-label="Luas tanah minimal" id="f-lt" className={field} value={filters.lt_min || ""} onChange={set("lt_min")}>
            <option value="">Bebas</option>
            {[60, 72, 90, 120, 150, 200, 300].map((v) => <option key={v} value={v}>{v} mÂ²</option>)}
          </HjSelect>
        </div>
        <div>
          <Label htmlFor="f-lb">Luas bangunan min.</Label>
          <HjSelect icon="square_foot" aria-label="Luas bangunan minimal" id="f-lb" className={field} value={filters.lb_min || ""} onChange={set("lb_min")}>
            <option value="">Bebas</option>
            {[36, 45, 60, 90, 120, 150, 200].map((v) => <option key={v} value={v}>{v} mÂ²</option>)}
          </HjSelect>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor="f-kt">Kamar tidur</Label>
          <HjSelect icon="bed" aria-label="Kamar tidur" id="f-kt" className={field} value={filters.kt_min || ""} onChange={set("kt_min")}>
            <option value="">Bebas</option>
            {[1, 2, 3, 4, 5].map((v) => <option key={v} value={v}>{v}+ kamar</option>)}
          </HjSelect>
        </div>
        <div>
          <Label htmlFor="f-km">Kamar mandi</Label>
          <HjSelect icon="bathtub" aria-label="Kamar mandi" id="f-km" className={field} value={filters.km_min || ""} onChange={set("km_min")}>
            <option value="">Bebas</option>
            {[1, 2, 3, 4].map((v) => <option key={v} value={v}>{v}+ kamar</option>)}
          </HjSelect>
        </div>
      </div>
      <label className="flex items-center gap-2 text-[14px] text-[#101828] cursor-pointer">
        <input type="checkbox" className="w-4 h-4 accent-[#001DF3]" checked={filters.available === "1"} onChange={(e) => update({ available: e.target.checked ? "1" : "" })} />
        Hanya yang masih tersedia
      </label>
      {active.length > 0 && (
        <Link to="/cari-properti" className="block text-center h-11 leading-[44px] rounded-full border border-slate-300 text-[14px] font-semibold text-[#101828] hover:border-[#001DF3] hover:text-[#001DF3]">
          Hapus semua filter
        </Link>
      )}
    </div>
  );

  return (
    <PageShell>
      {/* HP (di bawah lg): daftar proyek gaya aplikasi v5, data dari /api/properties */}
      <div className="lg:hidden bg-white">
        <AppProjectListMobile city={cityParam || sp.get("city") || ""} q={sp.get("q") || ""} />
      </div>
      <div className="hidden lg:block bg-[#F5F7FC] [overflow-x:clip]">
      <Container className="pt-6 lg:pt-10">
        <section className="relative rounded-[24px] lg:rounded-[32px] bg-[linear-gradient(120deg,#0A3BFF,#001DF3_55%,#0016C4)] text-white px-6 pt-7 pb-14 sm:px-10 sm:pt-9 lg:px-14 lg:pt-11 lg:pb-16">
          <div className="absolute right-6 top-6 lg:right-10 lg:top-8 w-[110px] h-[80px] lg:w-[150px] lg:h-[110px] bg-[radial-gradient(rgba(255,255,255,0.45)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none" aria-hidden="true" />
          <nav aria-label="Breadcrumb" className="relative text-[13px] text-white/70">
            <Link to="/" className="hover:text-white">Beranda</Link> <span aria-hidden="true">/</span>{" "}
            <Link to="/cari-properti" className="hover:text-white">Cari properti</Link>
            {(cityName || catName) && <> <span aria-hidden="true">/</span> <span className="text-white">{cityName || catName}</span></>}
          </nav>
          {data && data.total > 0 && (
            <span className="relative mt-4 inline-block rounded-full bg-[#FFC928] text-[#0A1240] text-[12.5px] lg:text-[13px] font-extrabold px-3.5 py-[7px]">
              {data.total} listing aktif
            </span>
          )}
          <h1 className="relative mt-3 text-[28px] sm:text-[36px] lg:text-[42px] leading-[1.08] tracking-[-0.04em] font-extrabold max-w-[720px]">{heading}</h1>
          <p className="relative mt-2 text-[15px] text-white/85 max-w-[560px]">Listing langsung dari developer dan pemilik, dicek tim Huniaja sebelum tayang.</p>
        </section>
        <form
          role="search"
          className="relative z-10 -mt-7 mx-3 sm:mx-auto sm:max-w-[760px] flex items-center gap-2 rounded-full bg-white pl-4 sm:pl-5 pr-1.5 py-1.5 shadow-[0_18px_40px_rgba(10,18,64,0.16)] focus-within:ring-2 focus-within:ring-[#001DF3]/30"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: qText.trim() });
          }}
        >
          <Search className="w-[18px] h-[18px] text-[#001DF3] shrink-0" aria-hidden="true" />
          <label htmlFor="f-q" className="sr-only">Kata kunci</label>
          <input id="f-q" type="search" value={qText} onChange={(e) => setQText(e.target.value)} placeholder="Nama properti, lokasi, atau developer" className="flex-1 min-w-0 px-1.5 bg-transparent border-0 outline-none text-[14px] font-medium text-[#0A1240] placeholder:text-[#8A90A8]" />
          <button type="submit" className="shrink-0 rounded-full bg-[#001DF3] text-white text-[14px] font-bold px-5 sm:px-6 py-[13px] hover:bg-[#0016C4] transition">Cari</button>
        </form>
      </Container>

      <Container className="py-8 md:py-10 grid grid-cols-1 lg:grid-cols-[288px_1fr] gap-8 items-start">
        <aside className="hidden lg:block lg:sticky lg:top-24 rounded-[24px] bg-white p-5 shadow-[0_12px_32px_rgba(10,18,64,0.06)]" aria-label="Filter">
          <p className="mb-4 text-[16px] font-extrabold text-[#0A1240]">Filter</p>
          {filterForm}
        </aside>

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-[14px] text-slate-600" aria-live="polite">
              {data ? <><b className="text-[#0A1240] font-extrabold">{data.total}</b> properti ditemukan</> : failed ? "" : "Memuat..."}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setOpen(true)} className="lg:hidden h-10 px-4 rounded-full bg-white shadow-[0_6px_18px_rgba(10,18,64,0.08)] text-[14px] font-bold text-[#0A1240] inline-flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#001DF3]" aria-hidden="true" /> Filter{active.length ? ` (${active.length})` : ""}
              </button>
              <label htmlFor="f-sort" className="sr-only">Urutkan</label>
              <HjSelect icon="swap_vert" aria-label="Urutkan" id="f-sort" value={sort} onChange={(e) => update({ sort: e.target.value })} className="h-10 rounded-full border-0 bg-white shadow-[0_6px_18px_rgba(10,18,64,0.08)] px-3 text-[14px] font-bold text-[#0A1240]">
                {SORTS.filter((s) => s.value !== "relevant" || filters.q).map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </HjSelect>
            </div>
          </div>

          {failed ? (
            <div className="mt-8 rounded-[24px] bg-white p-8 text-center shadow-[0_12px_32px_rgba(10,18,64,0.06)]">
              <p className="font-extrabold text-[#0A1240]">Hasil pencarian belum bisa dimuat</p>
              <p className="mt-1 text-[14px] text-slate-600">Periksa koneksi lalu muat ulang halaman.</p>
            </div>
          ) : !data ? (
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5" aria-busy="true">
              {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="rounded-[24px] bg-white aspect-[4/5] animate-pulse" />)}
            </div>
          ) : data.items.length === 0 ? (
            <div className="mt-8 rounded-[24px] bg-white p-8 text-center shadow-[0_12px_32px_rgba(10,18,64,0.06)]">
              <p className="font-extrabold text-[#0A1240]">Belum ada properti yang cocok</p>
              <p className="mt-1 text-[14px] text-slate-600">Coba longgarkan filter harga, luas, atau lokasi.</p>
              <Link to="/cari-properti" className="mt-5 inline-flex h-11 px-6 rounded-full bg-[#001DF3] text-white font-bold items-center hover:bg-[#0016C4]">Lihat semua properti</Link>
            </div>
          ) : (
            <>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {data.items.map((l) => <MarketCard key={l.id} l={l} fav={favs.ids.has(l.id)} onFav={favs.toggle} />)}
              </div>
              {data.pages > 1 && (
                <nav aria-label="Halaman" className="mt-10 flex items-center justify-center gap-2">
                  <button type="button" disabled={data.page <= 1} onClick={() => update({ page: String(data.page - 1) })} aria-label="Halaman sebelumnya" className="w-10 h-10 rounded-full bg-white text-[#001DF3] shadow-[0_6px_18px_rgba(10,18,64,0.06)] inline-flex items-center justify-center disabled:opacity-40">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {Array.from({ length: data.pages }, (_, i) => i + 1)
                    .filter((n) => n === 1 || n === data.pages || Math.abs(n - data.page) <= 1)
                    .map((n, i, arr) => (
                      <React.Fragment key={n}>
                        {i > 0 && n - arr[i - 1] > 1 && <span className="text-slate-400" aria-hidden="true">â€¦</span>}
                        <button
                          type="button"
                          onClick={() => update({ page: String(n) })}
                          aria-current={n === data.page ? "page" : undefined}
                          className={`min-w-[40px] h-10 px-3 rounded-full text-[14px] font-semibold tabular-nums ${n === data.page ? "bg-[#001DF3] text-white" : "bg-white text-[#0A1240] shadow-[0_6px_18px_rgba(10,18,64,0.06)] hover:text-[#001DF3]"}`}
                        >
                          {n}
                        </button>
                      </React.Fragment>
                    ))}
                  <button type="button" disabled={data.page >= data.pages} onClick={() => update({ page: String(data.page + 1) })} aria-label="Halaman berikutnya" className="w-10 h-10 rounded-full bg-white text-[#001DF3] shadow-[0_6px_18px_rgba(10,18,64,0.06)] inline-flex items-center justify-center disabled:opacity-40">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </nav>
              )}
            </>
          )}

          {facets.cities.length > 0 && !cityParam && (
            <section className="mt-14">
              <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#0A1240]">Cari berdasarkan lokasi</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {facets.cities.map((c) => (
                  <li key={c.slug}>
                    <Link to={`/cari-properti/lokasi/${c.slug}`} className="h-9 px-4 rounded-full bg-white shadow-[0_6px_18px_rgba(10,18,64,0.06)] text-[13.5px] font-semibold text-[#0A1240] inline-flex items-center gap-1.5 hover:text-[#001DF3]">
                      {c.name} <span className="text-slate-400 tabular-nums">{c.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </Container>
      </div>

      {open && (
        <div className="lg:hidden fixed inset-0 z-[60] bg-[#101828]/40" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" aria-label="Filter" className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-[24px] bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <p className="text-[17px] font-semibold text-[#101828]">Filter</p>
              <button type="button" onClick={() => setOpen(false)} aria-label="Tutup filter" className="w-9 h-9 rounded-full border border-slate-200 inline-flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            {filterForm}
            <button type="button" onClick={() => setOpen(false)} className="mt-5 w-full h-12 rounded-full bg-[#001DF3] text-white font-bold">
              Lihat {data ? data.total : ""} properti
            </button>
          </div>
        </div>
      )}
      <CompareBar />
    </PageShell>
  );
}
