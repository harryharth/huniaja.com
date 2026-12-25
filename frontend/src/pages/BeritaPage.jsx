import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { Search, Clock, ArrowRight } from "lucide-react";
import { PageShell, PageHero, Container, CtaBand } from "../components/site/ui";
import { articles as fallbackArticles } from "../data/articles";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const PER_PAGE = 9;

function Meta({ a, light = false }) {
  return (
    <p className={`flex items-center gap-3 text-xs ${light ? "text-white/70" : "text-slate-500"}`}>
      {a.date && <span>{a.date}</span>}
      {a.read && (
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" /> {a.read}
        </span>
      )}
    </p>
  );
}

export default function BeritaPage() {
  const [cat, setCat] = useState("Semua");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PER_PAGE);
  const [articles, setArticles] = useState(fallbackArticles);

  // Artikel dari admin (backend) digabung dengan pustaka bawaan; backend diutamakan untuk slug yang sama
  useEffect(() => {
    let cancelled = false;
    axios
      .get(`${API}/articles`)
      .then((r) => {
        if (cancelled || !Array.isArray(r.data) || !r.data.length) return;
        const bySlug = new Map();
        fallbackArticles.forEach((a) => bySlug.set(a.slug, a));
        r.data.forEach((a) => a.slug && bySlug.set(a.slug, a));
        setArticles([...bySlug.values()]);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(
    () => ["Semua", ...Array.from(new Set(articles.map((a) => a.category).filter(Boolean)))],
    [articles]
  );

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return articles.filter(
      (a) =>
        (cat === "Semua" || a.category === cat) &&
        (!term || `${a.title} ${a.excerpt || ""}`.toLowerCase().includes(term))
    );
  }, [articles, cat, q]);

  const featured = cat === "Semua" && !q.trim() ? list[0] : null;
  const rest = featured ? list.slice(1) : list;

  return (
    <PageShell>
      <PageHero
        eyebrow="Panduan Properti"
        title="Belajar dulu, baru melangkah. Panduan dari tim Huniaja untuk pembeli dan penjual."
        desc="Kumpulan artikel praktis seputar KPR, legalitas, dan tips jual beli rumah, ditulis dengan bahasa yang mudah dipahami."
      >
        <label className="mt-8 flex items-center gap-3 bg-white rounded-full border border-slate-200 shadow-[0_8px_24px_-16px_rgba(16,24,40,0.35)] px-5 h-[52px] max-w-xl focus-within:border-[#001DF3]">
          <Search className="w-5 h-5 text-slate-400" />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setShown(PER_PAGE);
            }}
            placeholder="Cari panduan, mis. KPR, SHM, BPHTB"
            className="flex-1 h-full outline-none text-[15px] text-slate-900"
            aria-label="Cari panduan"
          />
        </label>
      </PageHero>

      <section className="py-12 md:py-16 bg-white">
        <Container>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => {
                  setCat(c);
                  setShown(PER_PAGE);
                }}
                className={`h-9 px-4 rounded-full text-sm font-semibold border whitespace-nowrap transition ${
                  cat === c
                    ? "bg-[#001DF3] text-white border-[#001DF3]"
                    : "bg-white text-slate-700 border-slate-300 hover:border-[#001DF3]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {featured && (
            <Link
              to={`/insight/${featured.slug}`}
              className="mt-8 group grid grid-cols-1 lg:grid-cols-2 rounded-2xl overflow-hidden bg-[#001DF3]"
            >
              <div className="aspect-[16/10] lg:aspect-auto overflow-hidden">
                <img src={featured.image} alt="" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
              </div>
              <div className="p-7 md:p-10 flex flex-col justify-center">
                <span className="self-start text-xs font-bold uppercase tracking-wider bg-[#00B512] text-white px-3 py-1 rounded-full">
                  {featured.category}
                </span>
                <h2 className="mt-4 text-2xl md:text-3xl font-extrabold text-white leading-tight">{featured.title}</h2>
                {featured.excerpt && <p className="mt-3 text-white/75 leading-relaxed line-clamp-3">{featured.excerpt}</p>}
                <div className="mt-5">
                  <Meta a={featured} light />
                </div>
                <span className="mt-6 inline-flex items-center gap-2 font-semibold text-white">
                  Baca panduan <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                </span>
              </div>
            </Link>
          )}

          {rest.length === 0 && !featured ? (
            <p className="mt-12 text-center text-slate-500">Belum ada panduan yang cocok. Coba kata kunci lain.</p>
          ) : (
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {rest.slice(0, shown).map((a) => (
                <Link key={a.slug} to={`/insight/${a.slug}`} className="group rounded-2xl border border-slate-200 overflow-hidden hover:shadow-lg transition flex flex-col">
                  <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                    <img src={a.image} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#001DF3]">{a.category}</p>
                    <h3 className="mt-2 text-lg font-bold text-[#101828] leading-snug line-clamp-2">{a.title}</h3>
                    {a.excerpt && <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-2 flex-1">{a.excerpt}</p>}
                    <div className="mt-4">
                      <Meta a={a} />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {rest.length > shown && (
            <div className="mt-10 text-center">
              <button
                onClick={() => setShown((s) => s + PER_PAGE)}
                className="h-12 px-6 rounded-full border border-[#001DF3] text-[#101828] font-semibold hover:bg-[#001DF3] hover:text-white transition"
              >
                Muat lebih banyak
              </button>
            </div>
          )}
        </Container>
      </section>

      <CtaBand
        title="Lebih cepat kalau ditanyakan langsung."
        desc="Tim Huniaja siap menjelaskan situasi Anda secara spesifik."
        message="Halo Huniaja, saya ingin bertanya setelah membaca panduan."
      />
    </PageShell>
  );
}
