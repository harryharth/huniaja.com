import React from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Briefcase, Store, Lightbulb, ArrowRight } from "lucide-react";
import {
  PageShell,
  PageHero,
  Container,
  SectionTitle,
  Steps,
  FaqList,
  CtaBand,
  btn,
} from "../components/site/ui";
import { KprCalculator } from "../components/AgentHome";
import { useContent } from "../content/SiteContent";

const DOC_ICONS = [Briefcase, Store];

export default function KprPage() {
  const c = useContent("kpr");
  const JOURNEY = c.journey || [];
  const DOCS = (c.docs || []).map((d, i) => ({ ...d, Icon: DOC_ICONS[i % DOC_ICONS.length], items: d.items || [] }));
  const TIPS = c.tips || [];
  const FAQS = (c.faqs || []).filter((x) => x && x.q);
  return (
    <PageShell>
      <PageHero eyebrow="Simulasi & Pendampingan KPR" title={c.hero_title} desc={c.hero_desc} image={c.hero_image} />

      <KprCalculator />

      <section className="py-16 md:py-24 bg-white">
        <Container>
          <SectionTitle
            eyebrow="Perjalanan KPR"
            title={c.journey_title}
            desc={c.journey_desc}
          />
          <div className="mt-10">
            <Steps items={JOURNEY} columns={Math.min(5, Math.max(3, JOURNEY.length))} />
          </div>
        </Container>
      </section>

      <section className="py-16 md:py-24 bg-[#F6F7F9]">
        <Container>
          <SectionTitle eyebrow="Checklist dokumen" title="Siapkan berkas ini supaya pengajuan lebih cepat" />
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-5">
            {DOCS.map(({ Icon, title, items }, i) => (
              <div key={`${i}-${title}`} className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-xl bg-[#001DF3] text-white flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </span>
                  <h3 className="text-lg font-bold text-[#000066]">{title}</h3>
                </div>
                <ul className="mt-6 space-y-3">
                  {items.map((t) => (
                    <li key={t} className="flex items-start gap-3 text-[15px] text-slate-700">
                      <CheckCircle2 className="w-5 h-5 text-[#00B512] shrink-0 mt-0.5" /> {t}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-slate-500">Persyaratan dapat berbeda di setiap bank.</p>
        </Container>
      </section>

      <section className="py-16 md:py-24 bg-white">
        <Container className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16">
          <div>
            <SectionTitle eyebrow="Tips dari agen" title="Supaya KPR Anda lebih mudah disetujui" />
            <ul className="mt-8 space-y-4">
              {TIPS.map((t) => (
                <li key={t} className="flex items-start gap-4">
                  <span className="w-9 h-9 rounded-lg bg-[#001DF3]/10 text-[#001DF3] flex items-center justify-center shrink-0">
                    <Lightbulb className="w-5 h-5" />
                  </span>
                  <p className="text-[15px] text-slate-700 leading-relaxed pt-1.5">{t}</p>
                </li>
              ))}
            </ul>
            <Link to="/berita" className={`${btn.outline} mt-8`}>
              Baca panduan KPR lainnya <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <SectionTitle eyebrow="Tanya Jawab" title="Pertanyaan seputar KPR" />
            <div className="mt-8">
              <FaqList items={FAQS} />
            </div>
          </div>
        </Container>
      </section>

      <CtaBand
        title={c.cta_title}
        desc={c.cta_desc}
        message="Halo Huniaja, saya ingin dibantu mengajukan KPR."
      />
    </PageShell>
  );
}
