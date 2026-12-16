import React from "react";
import { Heart, ShieldCheck, Handshake, Compass, Quote } from "lucide-react";
import {
  PageShell,
  PageHero,
  Container,
  SectionTitle,
  CtaBand,
} from "../components/site/ui";
import { useContent } from "../content/SiteContent";

// Ikon prinsip mengikuti urutan; teksnya diatur dari dashboard (Konten halaman > Tentang Kami)
const VALUE_ICONS = [ShieldCheck, Heart, Handshake, Compass];

export default function TentangKamiPage() {
  const c = useContent("about");
  const timeline = c.timeline || [];
  const values = c.values || [];
  const paragraphs = (c.story_paragraphs || []).filter((p) => String(p).trim());

  return (
    <PageShell>
      <PageHero eyebrow={c.hero_eyebrow} title={c.hero_title} desc={c.hero_desc} image={c.hero_image} />

      {/* Awal cerita */}
      <section className="py-16 md:py-24 bg-white">
        <Container className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-10 lg:gap-16 items-center">
          <figure className="w-full max-w-[280px] mx-auto lg:mx-0">
            <img
              src={c.founder_photo}
              alt={`${c.founder_name}, ${c.founder_role}`}
              className="w-full aspect-[4/5] object-cover rounded-2xl bg-slate-100"
            />
            <figcaption className="mt-4">
              <p className="text-lg font-bold text-[#000066]">{c.founder_name}</p>
              <p className="text-sm font-semibold text-[#001DF3]">{c.founder_role}</p>
              {c.founder_quote && (
                <p className="mt-3 flex gap-2 text-sm text-slate-600 leading-relaxed italic">
                  <Quote className="w-4 h-4 mt-0.5 shrink-0 text-[#00B512]" />
                  “{c.founder_quote}”
                </p>
              )}
            </figcaption>
          </figure>
          <div>
            <SectionTitle eyebrow={c.story_eyebrow} title={c.story_title} />
            <div className="mt-5 space-y-4 text-[16px] text-slate-600 leading-relaxed">
              {paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* Perjalanan */}
      {timeline.length > 0 && (
        <section className="py-16 md:py-24 bg-[#F6F7F9]">
          <Container>
            <SectionTitle eyebrow="Perjalanan" title={c.timeline_title} />
            <ol className="mt-12 relative border-l-2 border-[#001DF3]/20 ml-3 space-y-10">
              {timeline.map((t, i) => (
                <li key={`${i}-${t.year}`} className="pl-8 relative">
                  <span
                    className={`absolute -left-[9px] top-1.5 w-4 h-4 rounded-full border-4 border-[#F6F7F9] ${
                      i === timeline.length - 1 ? "bg-[#00B512]" : "bg-[#001DF3]"
                    }`}
                  />
                  <p className="text-sm font-extrabold text-[#001DF3]">{t.year}</p>
                  <h3 className="mt-1 text-xl font-bold text-[#000066]">{t.title}</h3>
                  <p className="mt-2 text-[15px] text-slate-600 leading-relaxed max-w-2xl">{t.desc}</p>
                </li>
              ))}
            </ol>
          </Container>
        </section>
      )}

      {/* Nilai */}
      {values.length > 0 && (
        <section className="py-16 md:py-24 bg-[#001DF3] navy-decor">
          <Container>
            <SectionTitle light eyebrow="Yang kami pegang" title={c.values_title} />
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {values.map(({ title, desc }, i) => {
                const Icon = VALUE_ICONS[i % VALUE_ICONS.length];
                return (
                  <div key={`${i}-${title}`} className="rounded-2xl bg-white/5 border border-white/10 p-6">
                    <span className="w-11 h-11 rounded-xl bg-[#001DF3] text-white flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </span>
                    <h3 className="mt-5 text-lg font-bold text-white">{title}</h3>
                    <p className="mt-2 text-[15px] text-white/70 leading-relaxed">{desc}</p>
                  </div>
                );
              })}
            </div>
          </Container>
        </section>
      )}

      <CtaBand title={c.cta_title} message="Halo Huniaja, saya ingin berkenalan dan konsultasi properti." />
    </PageShell>
  );
}
