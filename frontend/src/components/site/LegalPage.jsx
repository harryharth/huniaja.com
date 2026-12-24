import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Lock, Tag } from "lucide-react";
import { PageShell, PageHero, Container, CtaBand } from "./ui";

const DOCS = [
  { to: "/syarat-ketentuan", label: "Syarat & Ketentuan", Icon: Tag },
  { to: "/kebijakan-privasi", label: "Kebijakan Privasi", Icon: Lock },
];

const slug = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "bagian";

/* Ubah isi dari dashboard ({title, body[]}) menjadi bagian halaman, dengan ikon sesuai urutan. */
export function toSections(list, icons) {
  const seen = {};
  return (list || [])
    .filter((s) => s && s.title)
    .map((s, i) => {
      let id = slug(s.title);
      seen[id] = (seen[id] || 0) + 1;
      if (seen[id] > 1) id = `${id}-${seen[id]}`;
      return {
        id,
        title: s.title,
        Icon: icons[i % icons.length],
        body: (s.body || []).filter((p) => String(p).trim()),
      };
    });
}

/* Tata letak halaman legal, mengikuti gaya halaman FAQ:
   hero navy, menu samping (dokumen + daftar isi), isi di kanan.
   footnote (opsional): baris kecil paling bawah halaman, setelah CTA dan sebelum footer. */
export default function LegalPage({ title, desc, sections, ctaMessage, footnote }) {
  const { pathname } = useLocation();
  const [active, setActive] = useState(sections[0]?.id);
  const ids = sections.map((s) => s.id).join("|");

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length) setActive(visible[0].target.id);
      },
      { rootMargin: "-120px 0px -60% 0px" }
    );
    ids.split("|").forEach((id) => {
      const el = id && document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [ids]);

  const go = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 96, behavior: "smooth" });
    setActive(id);
  };

  return (
    <PageShell>
      <PageHero eyebrow="Legal" title={title} desc={desc} />
      <section className="py-14 md:py-20 bg-white">
        <Container className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8 lg:gap-14">
          <aside className="lg:sticky lg:top-24 self-start">
            <div className="flex lg:flex-col gap-2 pb-4 mb-4 border-b border-slate-200 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {DOCS.map(({ to, label, Icon }) => {
                const current = pathname === to;
                return (
                  <Link
                    key={to}
                    to={to}
                    className={`flex items-center gap-3 h-12 px-4 rounded-lg text-[15px] font-semibold whitespace-nowrap transition ${
                      current ? "bg-[#001DF3] text-white" : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${current ? "text-[#00B512]" : "text-slate-400"}`} /> {label}
                  </Link>
                );
              })}
            </div>
            <p className="hidden lg:block px-4 mb-2 text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
              Daftar isi
            </p>
            <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {sections.map(({ id, title: t }, i) => (
                <button
                  key={id}
                  onClick={() => go(id)}
                  className={`text-left h-10 px-4 rounded-lg text-[14px] font-semibold whitespace-nowrap transition ${
                    active === id ? "text-[#001DF3] bg-[#001DF3]/5" : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {i + 1}. {t}
                </button>
              ))}
            </nav>
          </aside>

          <div className="max-w-3xl">
            <div className="divide-y divide-slate-200 border-y border-slate-200">
              {sections.map(({ id, Icon, title: t, body }, i) => (
                <article key={id} id={id} className="py-8">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-lg bg-[#001DF3] text-white flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </span>
                    <h2 className="text-xl md:text-2xl font-extrabold text-[#101828]">
                      {i + 1}. {t}
                    </h2>
                  </div>
                  <ul className="mt-5 space-y-3">
                    {body.map((p, j) => (
                      <li key={j} className="flex gap-3 text-[15px] md:text-[16px] text-slate-600 leading-relaxed">
                        <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[#001DF3] shrink-0" />
                        {p}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
            <p className="mt-6 text-sm text-slate-500">
              Ada pertanyaan tentang dokumen ini? Hubungi kami di{" "}
              <Link to="/kontak" className="font-semibold text-[#001DF3] hover:underline">
                halaman Kontak
              </Link>
              .
            </p>
          </div>
        </Container>
      </section>
      <CtaBand
        title="Butuh penjelasan lebih lanjut?"
        desc="Tim kami siap menjelaskan ketentuan yang berlaku sebelum Anda bertransaksi."
        message={ctaMessage}
        secondary={{ label: "Lihat FAQ", to: "/faq" }}
      />
      {footnote && (
        <div className="bg-white border-t border-slate-200">
          <Container className="py-6 text-center text-xs text-slate-500">{footnote}</Container>
        </div>
      )}
    </PageShell>
  );
}
