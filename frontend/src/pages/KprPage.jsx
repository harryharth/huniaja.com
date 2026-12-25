import React from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Briefcase, Store, Lightbulb, ArrowRight, MessageCircle } from "lucide-react";
import { PageShell, Container, FaqList } from "../components/site/ui";
import KprSimulator from "../components/market/KprSimulator";
import { WA_URL } from "../components/ChatWidget";
import { useContent } from "../content/SiteContent";

/* Halaman Simulasi & Pendampingan KPR, gaya A1 (latar #F5F7FC, banner biru, kartu putih, pil kuning).
   Semua teks tetap dari konten situs (dashboard / defaults.js). */

const DOC_ICONS = [Briefcase, Store];
const BLUE = "bg-[linear-gradient(120deg,#0A3BFF,#001DF3_55%,#0016C4)]";
const DOTS =
  "absolute w-[110px] h-[80px] lg:w-[150px] lg:h-[110px] bg-[radial-gradient(rgba(255,255,255,0.45)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none";

function Pill({ children }) {
  return <span className="inline-block rounded-full bg-[#FFC928] text-[#0A1240] text-[12.5px] font-extrabold px-3.5 py-[7px]">{children}</span>;
}

function Heading({ pill, title, desc }) {
  return (
    <div className="max-w-[720px]">
      {pill && <Pill>{pill}</Pill>}
      <h2 className="mt-4 text-[26px] md:text-[36px] font-extrabold text-[#0A1240] leading-[1.1] tracking-[-0.03em]">{title}</h2>
      {desc && <p className="mt-3 text-[15px] text-slate-600 leading-relaxed">{desc}</p>}
    </div>
  );
}

export default function KprPage() {
  const c = useContent("kpr");
  const JOURNEY = c.journey || [];
  const DOCS = (c.docs || []).map((d, i) => ({ ...d, Icon: DOC_ICONS[i % DOC_ICONS.length], items: d.items || [] }));
  const TIPS = c.tips || [];
  const FAQS = (c.faqs || []).filter((x) => x && x.q);
  const cols = JOURNEY.length >= 5 ? "lg:grid-cols-5" : JOURNEY.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3";
  return (
    <PageShell>
      <div className="bg-[#F5F7FC] [overflow-x:clip]">
        {/* Banner */}
        <Container className="pt-6 lg:pt-10">
          <section className={`relative rounded-[24px] lg:rounded-[32px] ${BLUE} text-white px-6 py-9 sm:px-10 sm:py-11 lg:px-14 lg:py-14 overflow-hidden`}>
            <div className={`${DOTS} right-6 top-6 lg:right-10 lg:top-8`} aria-hidden="true" />
            <div className={`${DOTS} hidden lg:block right-[260px] bottom-6 opacity-60`} aria-hidden="true" />
            <div className="relative max-w-[680px]">
              <Pill>Simulasi &amp; Pendampingan KPR</Pill>
              <h1 className="mt-4 text-[30px] sm:text-[40px] lg:text-[46px] leading-[1.06] tracking-[-0.04em] font-extrabold">{c.hero_title}</h1>
              {c.hero_desc && <p className="mt-3 text-[15px] lg:text-[16px] text-white/85 leading-relaxed max-w-[560px]">{c.hero_desc}</p>}
              <div className="mt-6 flex flex-wrap gap-3">
                <a href="#simulasi" className="inline-flex rounded-full bg-white text-[#001DF3] font-extrabold text-[15px] px-[26px] py-3.5 hover:bg-white/90 transition">
                  Hitung cicilan
                </a>
                <a
                  href={WA_URL("Halo Huniaja, saya ingin dibantu mengajukan KPR.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-white/40 text-white font-bold text-[15px] px-[22px] py-3.5 hover:bg-white/10 transition"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" /> Dibantu urus KPR
                </a>
              </div>
            </div>
          </section>
        </Container>

        <div id="simulasi" className="scroll-mt-20">
          <KprSimulator />
        </div>

        {/* Perjalanan KPR */}
        {JOURNEY.length > 0 && (
          <section className="py-10 md:py-16">
            <Container>
              <Heading pill="Perjalanan KPR" title={c.journey_title} desc={c.journey_desc} />
              <ol className={`mt-8 grid grid-cols-1 sm:grid-cols-2 ${cols} gap-3`}>
                {JOURNEY.map((s, i) => (
                  <li key={`${i}-${s.title}`} className="rounded-[20px] bg-white p-5 shadow-[0_10px_26px_rgba(10,18,64,0.06)]">
                    <span className="w-10 h-10 rounded-xl bg-[#001DF3] text-white font-extrabold flex items-center justify-center tabular-nums">{i + 1}</span>
                    <p className="mt-4 font-extrabold text-[#0A1240]">{s.title}</p>
                    {s.desc && <p className="mt-1.5 text-[14px] text-slate-600 leading-relaxed">{s.desc}</p>}
                  </li>
                ))}
              </ol>
            </Container>
          </section>
        )}

        {/* Dokumen */}
        {DOCS.length > 0 && (
          <section className="py-10 md:py-16">
            <Container>
              <Heading pill="Checklist dokumen" title="Siapkan berkas ini supaya pengajuan lebih cepat" />
              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
                {DOCS.map(({ Icon, title, items }, i) => (
                  <div key={`${i}-${title}`} className="rounded-[24px] bg-white p-6 md:p-8 shadow-[0_10px_26px_rgba(10,18,64,0.06)]">
                    <div className="flex items-center gap-3">
                      <span className="w-11 h-11 rounded-xl bg-[#001DF3]/10 text-[#001DF3] flex items-center justify-center">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <h3 className="text-lg font-extrabold text-[#0A1240]">{title}</h3>
                    </div>
                    <ul className="mt-5 space-y-3">
                      {items.map((t) => (
                        <li key={t} className="flex items-start gap-3 text-[15px] text-slate-700">
                          <CheckCircle2 className="w-5 h-5 text-[#19C24A] shrink-0 mt-0.5" aria-hidden="true" /> {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-sm text-slate-500">Persyaratan dapat berbeda di setiap bank.</p>
            </Container>
          </section>
        )}

        {/* Tips & FAQ */}
        <section className="py-10 md:py-16">
          <Container className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start">
            <div className="rounded-[24px] bg-white p-6 md:p-8 shadow-[0_10px_26px_rgba(10,18,64,0.06)]">
              <Heading pill="Tips dari tim Huniaja" title="Supaya KPR Anda lebih mudah disetujui" />
              <ul className="mt-6 space-y-4">
                {TIPS.map((t) => (
                  <li key={t} className="flex items-start gap-4">
                    <span className="w-9 h-9 rounded-xl bg-[#FFC928]/30 text-[#0A1240] flex items-center justify-center shrink-0">
                      <Lightbulb className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <p className="text-[15px] text-slate-700 leading-relaxed pt-1.5">{t}</p>
                  </li>
                ))}
              </ul>
              <Link to="/insight" className="mt-7 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#F5F7FC] text-[14px] font-bold text-[#001DF3] hover:bg-[#EEF1FF]">
                Baca panduan KPR lainnya <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
            {FAQS.length > 0 && (
              <div className="rounded-[24px] bg-white p-6 md:p-8 shadow-[0_10px_26px_rgba(10,18,64,0.06)]">
                <Heading pill="Tanya jawab" title="Pertanyaan seputar KPR" />
                <div className="mt-6">
                  <FaqList items={FAQS} />
                </div>
              </div>
            )}
          </Container>
        </section>

        {/* Ajakan */}
        <Container className="pb-14 md:pb-20">
          <section className={`relative rounded-[24px] lg:rounded-[32px] ${BLUE} text-white px-6 py-10 md:px-14 md:py-14 overflow-hidden flex flex-col lg:flex-row lg:items-center gap-7 lg:justify-between`}>
            <div className={`${DOTS} right-6 top-6`} aria-hidden="true" />
            <div className="relative max-w-xl">
              <h2 className="text-[26px] md:text-[34px] font-extrabold leading-[1.1] tracking-[-0.03em]">{c.cta_title}</h2>
              {c.cta_desc && <p className="mt-3 text-white/80">{c.cta_desc}</p>}
            </div>
            <div className="relative flex flex-col sm:flex-row gap-3 shrink-0">
              <a
                href={WA_URL("Halo Huniaja, saya ingin dibantu mengajukan KPR.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-white text-[#001DF3] font-extrabold hover:bg-white/90 transition"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" /> Chat via WhatsApp
              </a>
              <Link to="/cari-properti" className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full border border-white/40 text-white font-bold hover:bg-white/10 transition">
                Lihat properti dijual <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </section>
        </Container>
      </div>
    </PageShell>
  );
}
