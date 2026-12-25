import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Container } from "../site/ui";
import { PILLARS, pillarHref, t } from "../../lib/pillars";
import { PillarIcon, StatusBadge, L } from "../../pages/ecosystem/EcosystemShared";
import { useLang } from "../../lib/i18n";

/* Grid "One ecosystem. Multiple journeys." di beranda (P1-7): 8 pilar dari registri lib/pillars.js,
   status apa adanya, tanpa nomor. Kartu membuka fitur pilarnya langsung; pilar "Segera hadir" tanpa link. */
export default function EcosystemGrid() {
  const { lang } = useLang() || { lang: "id" };
  return (
    <section aria-labelledby="home-eco" translate="no" className="notranslate py-12 md:py-20 bg-white">
      <Container>
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="max-w-[640px]">
            <h2 id="home-eco" className="text-[28px] md:text-[40px] font-extrabold text-[#0A1240] leading-[1.08] tracking-[-0.035em]">
              One ecosystem. <span className="text-[#001DF3]">Multiple journeys.</span>
            </h2>
            <p className="mt-3 text-[15px] text-slate-600 leading-relaxed">
              {L(
                lang,
                "Delapan pilar Huniaja untuk setiap perjalanan properti. Sebagian sudah bisa dipakai, sebagian masih tahap awal atau segera hadir.",
                "Eight Huniaja pillars for every property journey. Some are live today, others are in early access or coming soon."
              )}
            </p>
          </div>
          <Link to="/ekosistem" className="inline-flex items-center gap-1.5 text-[15px] font-bold text-[#001DF3] hover:underline shrink-0">
            {L(lang, "Lihat semua pilar", "See all pillars")} <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <ul className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {PILLARS.map((p) => {
            const href = pillarHref(p);
            const body = (
              <>
                <span className="w-10 h-10 md:w-11 md:h-11 rounded-xl bg-[#001DF3]/[0.07] text-[#001DF3] flex items-center justify-center">
                  <PillarIcon name={p.icon} className="w-5 h-5 md:w-6 md:h-6" />
                </span>
                <h3 className="mt-3 text-[14.5px] md:text-[16px] font-extrabold text-[#0A1240] leading-snug">{t(p.name, lang)}</h3>
                <p className="hidden md:block mt-1.5 text-[13.5px] text-slate-600 leading-relaxed flex-1">{t(p.summary, lang)}</p>
                {p.status !== "available" && <StatusBadge status={p.status} lang={lang} className="mt-3 self-start" />}
              </>
            );
            const card = "h-full flex flex-col rounded-[20px] border border-slate-200 bg-white p-4 md:p-5";
            return (
              <li key={p.slug}>
                {href ? (
                  <Link
                    to={href}
                    className={`group ${card} hover:border-[#001DF3]/40 hover:shadow-[0_14px_30px_-18px_rgba(0,29,243,0.45)] transition`}
                  >
                    {body}
                  </Link>
                ) : (
                  <div className={card}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
