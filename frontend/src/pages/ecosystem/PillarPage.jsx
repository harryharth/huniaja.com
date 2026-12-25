import React from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight, ArrowLeft, MessageCircle, ShieldAlert, ChevronRight } from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import { WA_URL } from "../../components/ChatWidget";
import { useLang } from "../../lib/i18n";
import { useSeo } from "../../lib/seo";
import { META_DEFAULT } from "../../lib/brand";
import { trackCustom } from "../../lib/pixel";
import { PILLARS, pillarBySlug, pillarPath, t } from "../../lib/pillars";
import { BLUE, DOTS, Pill, PillarIcon, StatusBadge, L } from "./EcosystemShared";

/* Halaman satu pilar /ekosistem/:pilar (P1-6).
   - Tombol hanya ke fitur yang benar-benar ada (features[] di registri).
   - Pilar "Segera hadir" / "Tahap awal": formulir minat lewat WhatsApp tim Huniaja (pesan sudah terisi).
     Belum ada formulir minat di server; WhatsApp adalah jalur kontak yang sudah berjalan.
   - Catatan izin (license) dari registri SELALU ditampilkan bila ada. */
export default function PillarPage() {
  const { pilar } = useParams();
  const { lang } = useLang() || { lang: "id" };
  const p = pillarBySlug(pilar);

  useSeo(
    p
      ? {
          title: `${t(p.name, "id")}: Pilar ${p.no} Huniaja Property Ecosystem${META_DEFAULT.titleSuffix}`,
          description: `${t(p.summary, "id")} Status: ${p.status === "available" ? "tersedia" : p.status === "early" ? "tahap awal" : "segera hadir"}.`,
          path: pillarPath(p),
        }
      : {}
  );

  if (!p) return <Navigate to="/ekosistem" replace />;

  const idx = PILLARS.indexOf(p);
  const prev = PILLARS[(idx + PILLARS.length - 1) % PILLARS.length];
  const next = PILLARS[(idx + 1) % PILLARS.length];
  const interest = p.status !== "available";
  const waMsg =
    p.status === "soon"
      ? `Halo Huniaja, saya tertarik dengan pilar ${p.no} ${t(p.name, "id")}. Mohon kabari saya saat sudah tersedia.`
      : `Halo Huniaja, saya ingin tahu lebih lanjut tentang pilar ${p.no} ${t(p.name, "id")}.`;
  const onInterest = () => trackCustom && trackCustom("PillarInterest", { pillar: p.slug, status: p.status });

  return (
    <PageShell>
      <div className="bg-[#F5F7FC] [overflow-x:clip] pb-14 md:pb-20">
        <Container className="pt-5 lg:pt-8">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[13px] text-slate-500 mb-4">
            <Link to="/ekosistem" className="hover:text-[#001DF3] font-semibold">
              {L(lang, "Ekosistem", "Ecosystem")}
            </Link>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="text-[#0A1240] font-semibold truncate">{t(p.name, lang)}</span>
          </nav>

          {/* Banner */}
          <section
            className={`relative rounded-[24px] lg:rounded-[32px] ${BLUE} text-white px-6 py-9 sm:px-10 sm:py-11 lg:px-14 lg:py-14 overflow-hidden`}
          >
            <div className={`${DOTS} right-6 top-6 lg:right-10 lg:top-8`} aria-hidden="true" />
            <div className="relative max-w-[700px]">
              <div className="flex flex-wrap items-center gap-2">
                <Pill>
                  {L(lang, "Pilar", "Pillar")} {p.no}
                </Pill>
                <StatusBadge status={p.status} lang={lang} />
              </div>
              <div className="mt-5 flex items-center gap-4">
                <span className="w-14 h-14 shrink-0 rounded-2xl bg-white/15 flex items-center justify-center">
                  <PillarIcon name={p.icon} className="w-7 h-7" />
                </span>
                <h1 className="text-[30px] sm:text-[40px] lg:text-[46px] leading-[1.06] tracking-[-0.04em] font-extrabold">
                  {t(p.name, lang)}
                </h1>
              </div>
              <p className="mt-4 text-[15px] lg:text-[16px] text-white/85 leading-relaxed max-w-[580px]">{t(p.summary, lang)}</p>
              {p.status === "soon" && (
                <p className="mt-2 text-[14px] text-white/75">
                  {L(lang, "Pilar ini belum dibuka. Tinggalkan minat Anda, kami kabari saat tersedia.", "This pillar is not open yet. Register your interest and we will let you know.")}
                </p>
              )}
            </div>
          </section>
        </Container>

        <Container className="pt-8 md:pt-12">
          <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-4 lg:gap-6 items-start">
            {/* Fitur yang ada */}
            <section className="rounded-[20px] bg-white p-5 md:p-7 shadow-[0_10px_26px_rgba(10,18,64,0.06)]">
              <h2 className="text-[20px] md:text-[24px] font-extrabold text-[#0A1240] tracking-[-0.02em]">
                {p.status === "available"
                  ? L(lang, "Yang bisa Anda pakai sekarang", "What you can use today")
                  : L(lang, "Yang sudah ada", "Available so far")}
              </h2>
              {p.features.length > 0 ? (
                <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {p.features.map((f) => (
                    <li key={f.to}>
                      <Link
                        to={f.to}
                        className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3.5 text-[15px] font-bold text-[#0A1240] hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.03] transition"
                      >
                        {t(f.label, lang)}
                        <ArrowRight className="w-4 h-4 text-[#001DF3] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[15px] text-slate-600 leading-relaxed">
                  {L(lang, "Belum ada fitur yang dibuka untuk pilar ini.", "No features are open for this pillar yet.")}
                </p>
              )}
            </section>

            <div className="flex flex-col gap-4">
              {/* Formulir minat */}
              {interest && (
                <section className="rounded-[20px] bg-white p-5 md:p-7 shadow-[0_10px_26px_rgba(10,18,64,0.06)]">
                  <h2 className="text-[18px] md:text-[20px] font-extrabold text-[#0A1240]">
                    {p.status === "soon" ? L(lang, "Daftar minat", "Register interest") : L(lang, "Butuh bantuan?", "Need help?")}
                  </h2>
                  <p className="mt-1.5 text-[14px] text-slate-600 leading-relaxed">
                    {p.status === "soon"
                      ? L(lang, "Kirim pesan ke tim Huniaja lewat WhatsApp. Pesan sudah kami isi, tinggal kirim.", "Message the Huniaja team on WhatsApp. The message is pre-filled, just send it.")
                      : L(lang, "Pilar ini masih tahap awal. Tim Huniaja bisa membantu langkah Anda lewat WhatsApp.", "This pillar is in early access. The Huniaja team can help you on WhatsApp.")}
                  </p>
                  <a
                    href={WA_URL(waMsg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onInterest}
                    className="mt-4 inline-flex w-full justify-center items-center gap-2 rounded-full bg-[#00B512] text-white font-bold text-[15px] px-5 py-3.5 hover:bg-[#009A10] transition"
                  >
                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                    {p.status === "soon" ? L(lang, "Kabari saya", "Notify me") : L(lang, "Chat tim Huniaja", "Chat with the team")}
                  </a>
                </section>
              )}

              {/* Catatan izin */}
              {p.license && (
                <section className="rounded-[20px] bg-[#FFF8E6] border border-[#F5D98A] p-5 md:p-6">
                  <h2 className="flex items-center gap-2 text-[15px] font-extrabold text-[#6B4A00]">
                    <ShieldAlert className="w-5 h-5" aria-hidden="true" />
                    {L(lang, "Catatan izin", "Licensing note")}
                  </h2>
                  <p className="mt-2 text-[14px] text-[#5A4300] leading-relaxed">{t(p.license, lang)}</p>
                </section>
              )}
            </div>
          </div>

          {/* Pilar lain */}
          <nav aria-label={L(lang, "Pilar lain", "Other pillars")} className="mt-10 grid grid-cols-2 gap-3">
            <Link
              to={pillarPath(prev)}
              className="flex items-center gap-2 rounded-2xl bg-white px-4 py-3.5 shadow-[0_10px_26px_rgba(10,18,64,0.06)] text-[14px] font-bold text-[#0A1240] hover:text-[#001DF3]"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {prev.no} {t(prev.name, lang)}
              </span>
            </Link>
            <Link
              to={pillarPath(next)}
              className="flex items-center justify-end gap-2 rounded-2xl bg-white px-4 py-3.5 shadow-[0_10px_26px_rgba(10,18,64,0.06)] text-[14px] font-bold text-[#0A1240] hover:text-[#001DF3] text-right"
            >
              <span className="truncate">
                {next.no} {t(next.name, lang)}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          </nav>
          <div className="mt-4 text-center">
            <Link to="/ekosistem" className="text-[14px] font-bold text-[#001DF3] hover:underline">
              {L(lang, "Lihat semua 8 pilar", "See all 8 pillars")}
            </Link>
          </div>
        </Container>
      </div>
    </PageShell>
  );
}
