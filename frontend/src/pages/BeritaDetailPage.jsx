import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { useParams, Link, Navigate } from "react-router-dom";
import { Clock, ArrowLeft, Link2, Check, MessageCircle, ChevronRight, ListOrdered } from "lucide-react";
import { PageShell, Container } from "../components/site/ui";
import { getArticleBySlug, getRelatedArticles } from "../data/articles";
import { openLeadBot } from "../components/LeadBot";
import { useSeo, SITE_URL } from "../lib/seo";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
const TEAM = { name: "Tim Huniaja", initial: "H", role: "Tim Konten Huniaja" };

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

// Artikel dari dashboard diutamakan; artikel bawaan (data/articles.js) jadi cadangan
function useArticle(slug) {
  const local = getArticleBySlug(slug);
  const [state, setState] = useState({ slug, article: null, done: false });
  useEffect(() => {
    let cancelled = false;
    axios
      .get(`${API}/articles/${encodeURIComponent(slug)}`)
      .then((r) => !cancelled && setState({ slug, article: r.data && r.data.title ? r.data : null, done: true }))
      .catch(() => !cancelled && setState({ slug, article: null, done: true }));
    return () => {
      cancelled = true;
    };
  }, [slug]);
  const remote = state.slug === slug ? state.article : null;
  const done = state.slug === slug && state.done;
  const a = remote || local;
  if (!a) return { article: null, loading: !done };
  return {
    loading: false,
    article: {
      ...a,
      author: a.author && a.author.name ? a.author : TEAM,
      content: Array.isArray(a.content) && a.content.length ? a.content : [{ type: "paragraph", text: a.excerpt || "" }],
    },
  };
}

// Garis tipis di atas layar yang menunjukkan seberapa jauh artikel sudah dibaca
function ReadingProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const on = () => {
      const el = document.getElementById("isi-artikel");
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      setP(Math.max(0, Math.min(1, -r.top / Math.max(total, 1))));
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);
  return (
    <div className="fixed top-0 inset-x-0 h-[3px] z-[60] pointer-events-none" aria-hidden="true">
      <div className="h-full bg-[#00B512] origin-left" style={{ transform: `scaleX(${p})` }} />
    </div>
  );
}

function ShareRow({ title }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window !== "undefined" ? window.location.href : "";
  const copy = () => {
    const done = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done).catch(() => {});
  };
  const share = `https://api.whatsapp.com/send?text=${encodeURIComponent(`${title} ${url}`)}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={copy}
        className="h-9 px-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 inline-flex items-center gap-2 hover:border-[#001DF3] hover:text-[#101828] transition"
      >
        {copied ? <Check className="w-4 h-4 text-[#00B512]" /> : <Link2 className="w-4 h-4" />}
        {copied ? "Link tersalin" : "Salin link"}
      </button>
      <a
        href={share}
        target="_blank"
        rel="noopener noreferrer"
        data-wa-direct
        className="h-9 px-3 rounded-lg border border-slate-200 text-sm font-semibold text-slate-700 inline-flex items-center gap-2 hover:border-[#001DF3] hover:text-[#101828] transition"
      >
        <MessageCircle className="w-4 h-4" /> Bagikan ke teman
      </a>
    </div>
  );
}

function Block({ block, id }) {
  if (block.type === "heading") {
    return (
      <h2 id={id} className="scroll-mt-24 pt-6 text-[22px] md:text-[26px] font-extrabold text-[#101828] leading-snug tracking-tight">
        {block.text}
      </h2>
    );
  }
  if (block.type === "list") {
    return (
      <ul className="space-y-2.5">
        {(block.items || []).map((item, idx) => (
          <li key={idx} className="flex gap-3 text-[17px] text-slate-700 leading-[1.75]">
            <span className="mt-[11px] w-1.5 h-1.5 rounded-full bg-[#001DF3] shrink-0" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (block.type === "quote") {
    return (
      <blockquote className="border-l-[3px] border-[#00B512] pl-5 py-1 text-[19px] text-[#101828] font-semibold leading-relaxed">
        {block.text}
      </blockquote>
    );
  }
  if (block.type === "cta") {
    // Ajakan bicara di tengah artikel: dibawa ke asisten, bukan langsung ke WhatsApp
    return null;
  }
  return <p className="text-[17px] text-slate-700 leading-[1.8]">{block.text}</p>;
}

export default function BeritaDetailPage() {
  const { slug } = useParams();
  const { article, loading } = useArticle(slug);

  const headings = useMemo(() => {
    if (!article) return [];
    const seen = {};
    return article.content
      .map((b, i) => {
        if (b.type !== "heading") return null;
        let id = slugify(b.text) || `bagian-${i}`;
        seen[id] = (seen[id] || 0) + 1;
        if (seen[id] > 1) id = `${id}-${seen[id]}`;
        return { i, id, text: b.text };
      })
      .filter(Boolean);
  }, [article]);

  const [active, setActive] = useState(null);
  useEffect(() => {
    if (!headings.length) return undefined;
    const els = headings.map((h) => document.getElementById(h.id)).filter(Boolean);
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (vis[0]) setActive(vis[0].target.id);
      },
      { rootMargin: "-80px 0px -65% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [headings]);

  // Judul dan deskripsi halaman untuk Google dan pratinjau tautan (P1-3).
  useSeo(
    article
      ? {
          title: `${article.title} | Huniaja`,
          description: String(article.excerpt || article.title).slice(0, 160),
          path: `/insight/${encodeURIComponent(slug)}`,
          image: article.image || undefined,
          jsonLd: {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: article.title,
            description: article.excerpt || undefined,
            image: article.image || undefined,
            author: { "@type": "Organization", name: "Huniaja" },
            publisher: { "@type": "Organization", name: "Huniaja", url: SITE_URL },
            mainEntityOfPage: `${SITE_URL}/berita/${encodeURIComponent(slug)}`,
          },
        }
      : {}
  );

  if (loading) {
    return (
      <PageShell>
        <div className="py-32 text-center text-slate-500">Memuat artikel…</div>
      </PageShell>
    );
  }
  if (!article) return <Navigate to="/insight" replace />;

  const related = getRelatedArticles(slug, article.category, 3);
  const idOf = Object.fromEntries(headings.map((h) => [h.i, h.id]));
  const ctaText = (article.content.find((b) => b.type === "cta") || {}).text;
  const askAgent = () =>
    openLeadBot({ source: `Artikel: ${article.title}`, topic: article.category });

  const toc = headings.length > 1 && (
    <nav aria-label="Daftar isi">
      <p className="flex items-center gap-2 text-sm font-bold text-[#101828]">
        <ListOrdered className="w-4 h-4" /> Daftar isi
      </p>
      <ol className="mt-3 space-y-0.5 border-l border-slate-200">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              className={`-ml-px block border-l-2 pl-3 py-1.5 text-[14px] leading-snug transition ${
                active === h.id
                  ? "border-[#001DF3] text-[#001DF3] font-semibold"
                  : "border-transparent text-slate-600 hover:text-[#101828]"
              }`}
            >
              {h.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );

  return (
    <PageShell>
      <ReadingProgress />

      {/* Kepala artikel */}
      <section className="bg-[#001DF3]">
        <Container className="pt-8 pb-12 md:pt-10 md:pb-16">
          <nav aria-label="Lokasi halaman" className="flex items-center gap-1.5 text-sm text-white/70">
            <Link to="/insight" className="inline-flex items-center gap-1.5 hover:text-white transition" data-testid="berita-detail-back">
              <ArrowLeft className="w-4 h-4" /> Panduan
            </Link>
            {article.category && (
              <>
                <ChevronRight className="w-4 h-4 text-white/40" />
                <span className="text-white">{article.category}</span>
              </>
            )}
          </nav>
          <div className="max-w-3xl">
            <h1 className="mt-6 text-[28px] leading-[1.15] md:text-[44px] font-extrabold text-white tracking-tight">
              {article.title}
            </h1>
            {article.excerpt && (
              <p className="mt-4 text-base md:text-lg text-white/75 leading-relaxed">{article.excerpt}</p>
            )}
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-white text-[#101828] font-extrabold flex items-center justify-center">
                  {article.author?.initial || "H"}
                </span>
                <span className="leading-tight">
                  <span className="block text-sm font-semibold text-white">{article.author?.name}</span>
                  {article.author?.role && <span className="block text-xs text-white/60">{article.author.role}</span>}
                </span>
              </div>
              <span className="text-sm text-white/70">
                {article.date}
                {article.read && (
                  <span className="inline-flex items-center gap-1.5 ml-4">
                    <Clock className="w-4 h-4" /> {article.read} baca
                  </span>
                )}
              </span>
            </div>
          </div>
        </Container>
      </section>

      {/* Isi */}
      <section className="bg-white">
        <Container className="py-10 md:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px] gap-10 lg:gap-14">
            <div className="min-w-0 max-w-[720px]">
              {article.image && (
                <img
                  src={article.image}
                  alt=""
                  className="w-full aspect-[16/9] object-cover rounded-2xl bg-slate-100"
                />
              )}

              {toc && (
                <details className="lg:hidden mt-6 rounded-xl border border-slate-200 px-4 py-3 group">
                  <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-bold text-[#101828]">
                    <span className="flex items-center gap-2">
                      <ListOrdered className="w-4 h-4" /> Daftar isi ({headings.length} bagian)
                    </span>
                    <ChevronRight className="w-4 h-4 transition group-open:rotate-90" />
                  </summary>
                  <ol className="mt-3 space-y-2 text-[15px]">
                    {headings.map((h, n) => (
                      <li key={h.id} className="flex gap-2">
                        <span className="text-slate-400 w-5 shrink-0">{n + 1}.</span>
                        <a href={`#${h.id}`} className="text-slate-700 hover:text-[#001DF3]">
                          {h.text}
                        </a>
                      </li>
                    ))}
                  </ol>
                </details>
              )}

              <article id="isi-artikel" className="mt-8 space-y-5">
                {article.content.map((block, i) => (
                  <Block key={i} block={block} id={idOf[i]} />
                ))}
              </article>

              {/* Penutup: tanya tim Huniaja lewat asisten */}
              <div className="mt-12 rounded-2xl bg-[#F3F5FF] p-6 md:p-8">
                <h2 className="text-xl md:text-2xl font-extrabold text-[#101828] leading-snug">
                  Masih ada yang membingungkan?
                </h2>
                <p className="mt-2 text-slate-600 leading-relaxed max-w-xl">
                  {ctaText ||
                    "Ceritakan rencana Anda ke asisten Huniaja. Pertanyaan umum langsung dijawab, dan begitu rencana Anda siap, kami sambungkan ke tim Huniaja."}
                </p>
                <button
                  type="button"
                  onClick={askAgent}
                  data-testid="berita-detail-wa-btn"
                  className="mt-5 h-12 px-6 rounded-full bg-[#001DF3] text-white font-semibold inline-flex items-center gap-2 hover:bg-[#0017C4] transition"
                >
                  <MessageCircle className="w-5 h-5" /> Tanya asisten Huniaja
                </button>
              </div>

              <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                {article.tags && article.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {article.tags.map((t) => (
                      <span key={t} className="text-[13px] bg-slate-100 text-slate-600 rounded-md px-2.5 py-1">
                        {t}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span />
                )}
                <ShareRow title={article.title} />
              </div>
            </div>

            {/* Samping (layar lebar): daftar isi yang ikut bergulir */}
            <aside className="hidden lg:block">
              <div className="sticky top-24 space-y-8">
                {toc}
                <div className="rounded-xl border border-slate-200 p-5">
                  <p className="text-sm font-bold text-[#101828]">Punya rencana beli atau jual?</p>
                  <p className="mt-1.5 text-[13px] text-slate-600 leading-relaxed">
                    Jawab beberapa pertanyaan singkat, kami carikan yang cocok.
                  </p>
                  <button
                    type="button"
                    onClick={askAgent}
                    className="mt-4 w-full h-10 rounded-full bg-[#001DF3] text-white text-sm font-semibold hover:bg-[#0017C4] transition"
                  >
                    Mulai konsultasi
                  </button>
                </div>
              </div>
            </aside>
          </div>
        </Container>
      </section>

      {/* Artikel terkait */}
      {related.length > 0 && (
        <section className="bg-slate-50 border-t border-slate-200">
          <Container className="py-12 md:py-16">
            <div className="flex items-end justify-between gap-4">
              <h2 className="text-2xl md:text-[28px] font-extrabold text-[#101828] tracking-tight">Baca juga</h2>
              <Link to="/insight" className="text-sm font-semibold text-[#001DF3] hover:underline">
                Semua panduan
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {related.map((a) => (
                <Link
                  key={a.slug}
                  to={`/insight/${a.slug}`}
                  data-testid={`berita-related-${a.id}`}
                  className="group rounded-2xl border border-slate-200 bg-white overflow-hidden hover:shadow-lg transition flex flex-col"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                    <img src={a.image} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#001DF3]">{a.category}</p>
                    <h3 className="mt-2 text-lg font-bold text-[#101828] leading-snug line-clamp-2">{a.title}</h3>
                    <p className="mt-auto pt-4 flex items-center gap-3 text-xs text-slate-500">
                      {a.date}
                      {a.read && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> {a.read}
                        </span>
                      )}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}
    </PageShell>
  );
}
