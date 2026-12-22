import React, { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { BadgeCheck, Building2, MapPin, MessageCircle, Search } from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import MarketCard, { useFavorites } from "../../components/market/MarketCard";
import { userApi, shortRupiah, fileUrl } from "../../lib/market";
import { useSeo, SITE_URL } from "../../lib/seo";
import { WA_URL } from "../../components/ChatWidget";

/* Direktori developer (/developer) dan halaman satu developer (/developer/:slug).
   Datanya dari katalog publik /api/search (listing & proyek yang sedang tayang), dikelompokkan per
   nama developer (`by`). Tidak ada data karangan: developer hanya muncul bila punya listing tayang.
   Tidak perlu API baru. */

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Nama yang bukan developer (listing milik pemilik / tim Huniaja).
const NOT_DEV = new Set(["", "huniaja", "pemilik", "owner"]);

async function loadCatalog() {
  const all = [];
  let page = 1;
  let pages = 1;
  do {
    const { data } = await userApi.get("/search", { params: { per_page: 48, page, sort: "newest" } });
    all.push(...(data.items || []));
    pages = data.pages || 1;
    page += 1;
  } while (page <= pages && page <= 20);
  return all;
}

function groupDevelopers(items) {
  const m = new Map();
  items.forEach((l) => {
    const name = String(l.by || "").trim();
    if (NOT_DEV.has(name.toLowerCase())) return;
    const slug = slugify(name);
    const d = m.get(slug) || { slug, name, items: [], cities: new Map(), verified: false, minPrice: 0, image: "", projects: 0 };
    d.items.push(l);
    if (l.city) d.cities.set(l.city, (d.cities.get(l.city) || 0) + 1);
    if (l.verified) d.verified = true;
    if (l.kind === "project") d.projects += 1;
    const p = Number(l.price_from) || 0;
    if (p > 0 && l.offer_type !== "rent" && (!d.minPrice || p < d.minPrice)) d.minPrice = p;
    if (!d.image && l.image) d.image = l.image;
    m.set(slug, d);
  });
  return [...m.values()]
    .map((d) => ({ ...d, cityList: [...d.cities.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c) }))
    .sort((a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name));
}

const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

function Banner({ crumbs, pill, title, desc, children }) {
  return (
    <section className="relative rounded-[24px] lg:rounded-[32px] bg-[linear-gradient(120deg,#0A3BFF,#001DF3_55%,#0016C4)] text-white px-6 pt-7 pb-10 sm:px-10 sm:pt-9 lg:px-14 lg:pt-11 lg:pb-12 overflow-hidden">
      <div className="absolute right-6 top-6 lg:right-10 lg:top-8 w-[110px] h-[80px] lg:w-[150px] lg:h-[110px] bg-[radial-gradient(rgba(255,255,255,0.45)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none" aria-hidden="true" />
      <nav aria-label="Breadcrumb" className="relative text-[13px] text-white/70">
        {crumbs.map(([to, label], i) => (
          <React.Fragment key={label}>
            {i > 0 && <span aria-hidden="true"> / </span>}
            {to ? <Link to={to} className="hover:text-white">{label}</Link> : <span className="text-white">{label}</span>}
          </React.Fragment>
        ))}
      </nav>
      {pill && <span className="relative mt-4 inline-block rounded-full bg-[#FFC928] text-[#0A1240] text-[12.5px] lg:text-[13px] font-extrabold px-3.5 py-[7px]">{pill}</span>}
      <h1 className="relative mt-3 text-[28px] sm:text-[36px] lg:text-[42px] leading-[1.08] tracking-[-0.04em] font-extrabold max-w-[760px]">{title}</h1>
      {desc && <p className="relative mt-2 text-[15px] text-white/85 max-w-[600px]">{desc}</p>}
      {children}
    </section>
  );
}

function DevCard({ d }) {
  const img = fileUrl(d.image);
  return (
    <Link
      to={`/developer/${d.slug}`}
      className="group rounded-[24px] bg-white shadow-[0_12px_32px_rgba(10,18,64,0.06)] overflow-hidden flex flex-col hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(10,18,64,0.12)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]"
    >
      <div className="relative h-[140px] bg-[#EEF1FB]">
        {img && <img src={img} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />}
        <span className="absolute left-5 -bottom-7 w-14 h-14 rounded-2xl bg-[#001DF3] text-white text-[18px] font-extrabold flex items-center justify-center border-4 border-white shadow-sm" aria-hidden="true">
          {initials(d.name)}
        </span>
      </div>
      <div className="p-5 pt-10 flex-1 flex flex-col">
        <p className="flex items-center gap-1.5 text-[17px] font-extrabold text-[#0A1240] tracking-[-0.02em]">
          <span className="line-clamp-1">{d.name}</span>
          {d.verified && <BadgeCheck className="w-[18px] h-[18px] text-[#001DF3] shrink-0" aria-label="Listing dicek tim Huniaja" />}
        </p>
        {d.cityList.length > 0 && (
          <p className="mt-1 flex items-center gap-1 text-[13px] text-slate-500">
            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="line-clamp-1">{d.cityList.slice(0, 3).join(", ")}{d.cityList.length > 3 ? ` +${d.cityList.length - 3}` : ""}</span>
          </p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2 text-center">
          <div className="rounded-2xl bg-[#F5F7FC] py-2.5">
            <p className="text-[18px] font-extrabold text-[#0A1240] tabular-nums">{d.items.length}</p>
            <p className="text-[11.5px] text-slate-500">listing tayang</p>
          </div>
          <div className="rounded-2xl bg-[#F5F7FC] py-2.5">
            <p className="text-[15px] font-extrabold text-[#0A1240] tabular-nums leading-[27px]">{d.minPrice ? shortRupiah(d.minPrice) : "-"}</p>
            <p className="text-[11.5px] text-slate-500">harga mulai</p>
          </div>
        </div>
        <span className="mt-4 text-[13.5px] font-bold text-[#001DF3] group-hover:underline">Lihat semua listing →</span>
      </div>
    </Link>
  );
}

export default function DeveloperDirectoryPage() {
  const { slug } = useParams();
  const favs = useFavorites();
  const [items, setItems] = useState(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    let live = true;
    loadCatalog()
      .then((l) => live && setItems(l))
      .catch(() => live && setErr("Daftar developer belum bisa dimuat. Coba muat ulang halaman."));
    return () => {
      live = false;
    };
  }, []);

  const devs = useMemo(() => (items ? groupDevelopers(items) : []), [items]);
  const dev = slug ? devs.find((d) => d.slug === slug) : null;
  const shown = useMemo(() => {
    const w = q.trim().toLowerCase();
    return w ? devs.filter((d) => `${d.name} ${d.cityList.join(" ")}`.toLowerCase().includes(w)) : devs;
  }, [devs, q]);

  useSeo(
    dev
      ? {
          title: `${dev.name}: ${dev.items.length} listing properti | Huniaja`,
          description: `Listing ${dev.name} yang tayang di Huniaja${dev.cityList.length ? ` di ${dev.cityList.slice(0, 3).join(", ")}` : ""}${dev.minPrice ? `, mulai ${shortRupiah(dev.minPrice)}` : ""}. Dokumen dicek tim Huniaja, survei lokasi gratis.`,
          path: `/developer/${dev.slug}`,
          jsonLd: {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: `Listing ${dev.name}`,
            numberOfItems: dev.items.length,
            itemListElement: dev.items.map((l, i) => ({ "@type": "ListItem", position: i + 1, url: SITE_URL + l.url, name: l.title })),
          },
        }
      : {
          title: "Direktori Developer Properti | Huniaja",
          description: "Daftar developer yang listingnya tayang di Huniaja: jumlah listing, lokasi, dan harga mulai. Listing dicek tim Huniaja sebelum tayang.",
          path: "/developer",
        }
  );

  // Slug tidak dikenal setelah data termuat: kembali ke direktori.
  if (slug && items && !dev) return <Navigate to="/developer" replace />;
  if (slug && !items && !err) {
    return (
      <PageShell>
        <div className="bg-[#F5F7FC] min-h-[60vh]">
          <Container className="pt-6 lg:pt-10 pb-10" aria-busy="true">
            <div className="h-[220px] rounded-[24px] lg:rounded-[32px] bg-[#001DF3]/80 animate-pulse" />
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-[320px] rounded-[24px] bg-white/70 animate-pulse" />
              ))}
            </div>
          </Container>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <div className="bg-[#F5F7FC] [overflow-x:clip] min-h-[60vh]">
        {dev ? (
          <>
            <Container className="pt-6 lg:pt-10">
              <Banner
                crumbs={[["/", "Beranda"], ["/developer", "Developer"], ["", dev.name]]}
                pill={dev.verified ? "Listing dicek tim Huniaja" : "Developer"}
                title={dev.name}
                desc={`${dev.items.length} listing tayang${dev.cityList.length ? ` di ${dev.cityList.slice(0, 4).join(", ")}` : ""}${dev.minPrice ? `, harga mulai ${shortRupiah(dev.minPrice)}` : ""}.`}
              >
                <div className="relative mt-6 flex flex-wrap gap-2.5">
                  <a
                    href={WA_URL(`Halo tim Huniaja, saya ingin tanya listing dari ${dev.name}.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-11 px-5 rounded-full bg-white text-[#001DF3] text-[14px] font-extrabold inline-flex items-center gap-2 hover:bg-white/90"
                  >
                    <MessageCircle className="w-[18px] h-[18px]" aria-hidden="true" /> Tanya tim Huniaja
                  </a>
                  <Link to={`/cari-properti?q=${encodeURIComponent(dev.name)}`} className="h-11 px-5 rounded-full border border-white/40 text-white text-[14px] font-bold inline-flex items-center gap-2 hover:bg-white/10">
                    <Search className="w-[18px] h-[18px]" aria-hidden="true" /> Filter listing developer ini
                  </Link>
                </div>
              </Banner>
            </Container>
            <Container className="py-8 md:py-10">
              <h2 className="text-[20px] font-extrabold text-[#0A1240] tracking-[-0.02em]">Listing {dev.name}</h2>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {dev.items.map((l) => (
                  <MarketCard key={l.id} l={l} fav={favs.ids.has(l.id)} onFav={favs.toggle} />
                ))}
              </div>
              <p className="mt-8 text-[12.5px] text-slate-500 max-w-[720px]">
                Huniaja adalah marketplace: listing ditayangkan oleh developer dan dicek tim Huniaja sebelum tayang. Harga dan ketersediaan unit mengikuti developer.
              </p>
            </Container>
          </>
        ) : (
          <>
            <Container className="pt-6 lg:pt-10">
              <Banner
                crumbs={[["/", "Beranda"], ["", "Developer"]]}
                pill={devs.length ? `${devs.length} developer` : ""}
                title="Direktori developer"
                desc="Developer yang listingnya sedang tayang di Huniaja. Setiap listing dicek tim Huniaja sebelum tayang."
              />
              <div className="relative z-10 -mt-7 mx-3 sm:mx-auto sm:max-w-[640px] flex items-center gap-2 rounded-full bg-white pl-4 sm:pl-5 pr-4 py-3.5 shadow-[0_18px_40px_rgba(10,18,64,0.16)] focus-within:ring-2 focus-within:ring-[#001DF3]/30">
                <Search className="w-[18px] h-[18px] text-[#001DF3] shrink-0" aria-hidden="true" />
                <label htmlFor="dev-q" className="sr-only">Cari developer</label>
                <input
                  id="dev-q"
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Nama developer atau kota"
                  className="flex-1 min-w-0 px-1.5 bg-transparent border-0 outline-none text-[14px] font-medium text-[#0A1240] placeholder:text-[#8A90A8]"
                />
              </div>
            </Container>
            <Container className="py-8 md:py-10">
              {err ? (
                <p role="alert" className="rounded-[24px] bg-white p-6 text-center text-slate-600 shadow-[0_12px_32px_rgba(10,18,64,0.06)]">{err}</p>
              ) : !items ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true" aria-label="Memuat developer">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="h-[300px] rounded-[24px] bg-white/70 animate-pulse" />
                  ))}
                </div>
              ) : shown.length ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {shown.map((d) => (
                    <DevCard key={d.slug} d={d} />
                  ))}
                </div>
              ) : (
                <div className="rounded-[24px] bg-white p-8 text-center shadow-[0_12px_32px_rgba(10,18,64,0.06)]">
                  <Building2 className="w-8 h-8 text-[#001DF3] mx-auto" aria-hidden="true" />
                  <p className="mt-3 font-extrabold text-[#0A1240]">{q ? "Developer tidak ditemukan" : "Belum ada developer yang tayang"}</p>
                  <p className="mt-1 text-sm text-slate-500">{q ? "Coba kata kunci lain." : "Developer akan muncul di sini setelah listingnya lolos pengecekan."}</p>
                </div>
              )}

              <div className="mt-10 relative rounded-[24px] lg:rounded-[32px] bg-white p-6 sm:p-8 shadow-[0_12px_32px_rgba(10,18,64,0.06)] flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1">
                  <p className="text-[18px] font-extrabold text-[#0A1240] tracking-[-0.02em]">Anda developer?</p>
                  <p className="mt-1 text-sm text-slate-600">Tayangkan proyek Anda di Huniaja. Listing dicek tim Huniaja sebelum tayang.</p>
                </div>
                <Link to="/untuk-developer" className="h-11 px-5 rounded-full bg-[#001DF3] text-white text-[14px] font-extrabold inline-flex items-center justify-center hover:bg-[#0016C4] shrink-0">
                  Daftarkan proyek
                </Link>
              </div>
            </Container>
          </>
        )}
      </div>
    </PageShell>
  );
}
