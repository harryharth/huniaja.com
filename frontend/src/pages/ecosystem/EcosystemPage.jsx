import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MessageCircle, Info } from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import { WA_URL } from "../../components/ChatWidget";
import { useLang } from "../../lib/i18n";
import { useSeo } from "../../lib/seo";
import { META_DEFAULT } from "../../lib/brand";
import { trackCustom } from "../../lib/pixel";
import { PILLARS, pillarHref, t } from "../../lib/pillars";
import { BLUE, DOTS, Pill, PillarIcon, StatusBadge, L } from "./EcosystemShared";

/* Halaman /ekosistem (P1-6, revisi owner 25-12): 8 pilar Huniaja Property Ecosystem dari registri lib/pillars.js.
   Kartu pilar yang sudah ada fiturnya langsung membuka fiturnya; pilar "Segera hadir" tanpa link, dengan ajakan
   "Kabari saya" lewat WhatsApp. Catatan izin tiap pilar tampil di kartunya (halaman /ekosistem/:pilar dialihkan).
   Isi jujur: status tiap pilar apa adanya ("Tersedia", "Tahap awal", "Segera hadir"); tidak ada angka rekaan. */
export default function EcosystemPage() {
  const { lang } = useLang() || { lang: "id" };
  useSeo({
    title: `Huniaja Property Ecosystem: 8 Pilar${META_DEFAULT.titleSuffix}`,
    description:
      "Kenali 8 pilar Huniaja Property Ecosystem: marketplace, insight, Mitra, developer, transaksi, KPR, pengelolaan, dan kemitraan bisnis. Status tiap pilar ditulis apa adanya.",
    path: "/ekosistem",
  });

  return (
    <PageShell>
      <div translate="no" className="notranslate bg-[#F5F7FC] [overflow-x:clip] pb-14 md:pb-20">
        {/* Banner */}
        <Container className="pt-6 lg:pt-10">
          <section
            className={`relative rounded-[24px] lg:rounded-[32px] ${BLUE} text-white px-6 py-9 sm:px-10 sm:py-11 lg:px-14 lg:py-14 overflow-hidden`}
          >
            <div className={`${DOTS} right-6 top-6 lg:right-10 lg:top-8`} aria-hidden="true" />
            <div className="relative max-w-[700px]">
              <Pill>Huniaja Property Ecosystem</Pill>
              <h1 className="mt-4 text-[30px] sm:text-[40px] lg:text-[46px] leading-[1.06] tracking-[-0.04em] font-extrabold">
                {L(lang, "8 pilar, satu ekosistem properti", "8 pillars, one property ecosystem")}
              </h1>
              <p className="mt-3 text-[15px] lg:text-[16px] text-white/85 leading-relaxed max-w-[580px]">
                {L(
                  lang,
                  "Dari mencari rumah, belajar jadi Mitra, sampai pembiayaan: semuanya terhubung di Huniaja. Sebagian pilar sudah bisa dipakai, sebagian masih tahap awal atau segera hadir.",
                  "From finding a home and becoming a Mitra to financing: all connected in Huniaja. Some pillars are live, others are in early access or coming soon."
                )}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/cari-properti"
                  className="inline-flex rounded-full bg-white text-[#001DF3] font-extrabold text-[15px] px-[26px] py-3.5 hover:bg-white/90 transition"
                >
                  {L(lang, "Cari properti", "Search properties")}
                </Link>
                <a
                  href={WA_URL("Halo Huniaja, saya ingin tahu lebih lanjut tentang Huniaja Property Ecosystem.")}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-white/40 text-white font-bold text-[15px] px-[22px] py-3.5 hover:bg-white/10 transition"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" /> {L(lang, "Tanya tim Huniaja", "Ask the Huniaja team")}
                </a>
              </div>
            </div>
          </section>
        </Container>

        {/* Grid 8 pilar */}
        <Container className="pt-10 md:pt-14">
          <h2 className="text-[24px] md:text-[32px] font-extrabold text-[#0A1240] leading-[1.1] tracking-[-0.03em]">
            {L(lang, "Pilih pilar", "Choose a pillar")}
          </h2>
          <ul className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PILLARS.map((p) => {
              const href = pillarHref(p);
              const body = (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <span className="w-11 h-11 rounded-xl bg-[#001DF3]/[0.08] text-[#001DF3] flex items-center justify-center">
                      <PillarIcon name={p.icon} />
                    </span>
                    <StatusBadge status={p.status} lang={lang} />
                  </div>
                  <h3 className="mt-4 text-[17px] font-extrabold text-[#0A1240] leading-snug">{t(p.name, lang)}</h3>
                  <p className="mt-1.5 text-[14px] text-slate-600 leading-relaxed">{t(p.summary, lang)}</p>
                  {p.license && (
                    <p className="mt-3 flex gap-2 rounded-xl bg-[#F5F7FC] p-3 text-[12.5px] text-slate-600 leading-relaxed">
                      <Info className="w-4 h-4 shrink-0 text-[#001DF3] mt-0.5" aria-hidden="true" />
                      <span>{t(p.license, lang)}</span>
                    </p>
                  )}
                  <span className="flex-1" />
                </>
              );
              const card = "h-full flex flex-col rounded-[20px] bg-white p-5 shadow-[0_10px_26px_rgba(10,18,64,0.06)] ring-1 ring-transparent";
              return (
                <li key={p.slug}>
                  {href ? (
                    <Link to={href} className={`group ${card} hover:ring-[#001DF3]/25 transition`}>
                      {body}
                      <span className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-bold text-[#001DF3]">
                        {L(lang, "Buka fitur", "Open feature")}
                        <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </span>
                    </Link>
                  ) : (
                    <div className={card}>
                      {body}
                      <a
                        href={WA_URL(`Halo Huniaja, kabari saya saat pilar ${t(p.name, "id")} tersedia.`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackCustom("PillarInterest", { pillar: p.slug })}
                        className="mt-4 inline-flex items-center gap-1.5 self-start text-[14px] font-bold text-slate-600 hover:text-[#001DF3]"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" /> {L(lang, "Kabari saya saat tersedia", "Notify me when available")}
                      </a>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-8 flex gap-3 rounded-[20px] bg-white p-5 text-[14px] text-slate-600 leading-relaxed shadow-[0_10px_26px_rgba(10,18,64,0.06)]">
            <Info className="w-5 h-5 shrink-0 text-[#001DF3] mt-0.5" aria-hidden="true" />
            <p>
              {L(
                lang,
                "Huniaja dikelola oleh Haotian Group. Huniaja bukan bank, tidak menyimpan dana pembeli, dan tidak memberi pinjaman. Layanan yang butuh izin dijalankan bersama mitra berizin; catatan izin tiap pilar ada di kartunya di atas.",
                "Huniaja is run by Haotian Group. Huniaja is not a bank, does not hold buyers' funds and does not lend. Services that need a licence run with licensed partners; each pillar card above shows its licensing note."
              )}
            </p>
          </div>
        </Container>
      </div>
    </PageShell>
  );
}
