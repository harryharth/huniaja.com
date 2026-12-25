import React from "react";
import { Info, TrendingUp, GraduationCap, Handshake } from "lucide-react";
import { Container } from "../site/ui";
import { CtaPrimary, CtaLink } from "./Brand";

/* Blok komisi untuk halaman publik (belum login).
   Sengaja hanya menampilkan batas atas ("hingga 45%"): struktur level, target transaksi bulanan, dan
   persentase per level hanya tampil di dashboard agen. Angka batas atas diambil dari server
   (/api/academy/program → commission_max_pct). */

export const COMMISSION_NOTE =
  "Bagi hasil referral merupakan bagian dari komisi Huniaja sesuai level mitra dan ketentuan program. Bukan persentase dari harga properti. Penghasilan tidak dijamin dan hanya dari transaksi sah yang selesai. Program ini bukan sertifikasi atau lisensi broker properti.";

export default function CommissionTeaser({ maxPct, note, joinTo, learnTo = "/mitra-academy", id = "komisi", className = "" }) {
  const pct = Number(maxPct) > 0 ? Math.round(Number(maxPct)) : 45;
  return (
    <section id={id} className={`py-16 md:py-24 scroll-mt-20 ${className}`}>
      <Container>
        <div className="hj-dark-panel relative overflow-hidden max-w-5xl mx-auto rounded-[28px] px-6 py-10 md:px-12 md:py-14 shadow-[0_40px_80px_-44px_rgba(0,29,243,0.6)]">
          <div className="hj-grid-floor" aria-hidden="true" />
          <div className="relative grid lg:grid-cols-[1.25fr_1fr] gap-10 items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1.5 text-[12.5px] font-semibold text-white/80">
                <TrendingUp className="w-4 h-4 text-[#7CF08A]" aria-hidden="true" />Karier & bagi hasil referral
              </span>
              <h2 className="mt-5 text-[30px] sm:text-[38px] md:text-[44px] font-bold hj-display text-white">
                Kembangkan Karier Properti. <span className="text-[#7CF08A]">Raih Komisi Hingga {pct}%.</span>
              </h2>
              <p className="mt-4 text-[15.5px] md:text-[16.5px] text-white/70 leading-relaxed max-w-xl">
                Mulai perjalananmu sebagai Mitra Affiliate Huniaja. Kenalkan proyek resmi, teruskan calon pembeli ke tim Huniaja, dan raih kesempatan bagi hasil referral hingga {pct}% dari komisi Huniaja atas transaksi yang berhasil diselesaikan.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <CtaPrimary to={joinTo}>Gabung Jadi Mitra Affiliate</CtaPrimary>
                <CtaLink to={learnTo} dark>Pelajari Mitra Academy</CtaLink>
              </div>
            </div>
            <div className="relative mx-auto w-full max-w-[340px]" aria-hidden="true">
              <div className="rounded-[24px] bg-white/[0.06] border border-white/15 backdrop-blur p-6 text-center">
                <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-white/60">Komisi hingga</p>
                <p className="mt-1 text-[84px] leading-none font-bold hj-display text-white tabular-nums">{pct}<span className="text-[44px] text-[#7CF08A]">%</span></p>
                <p className="mt-2 text-[13px] text-white/60">dari komisi Huniaja yang dapat dibagikan</p>
                <div className="mt-6 grid grid-cols-2 gap-2 text-left">
                  <span className="flex items-center gap-2 rounded-xl bg-white/[0.07] px-3 py-2.5 text-[12.5px] text-white/80"><GraduationCap className="w-4 h-4 text-[#8FA0FF] shrink-0" />Belajar bertahap</span>
                  <span className="flex items-center gap-2 rounded-xl bg-white/[0.07] px-3 py-2.5 text-[12.5px] text-white/80"><Handshake className="w-4 h-4 text-[#7CF08A] shrink-0" />Transaksi selesai</span>
                </div>
              </div>
            </div>
          </div>
          <p className="relative mt-8 flex gap-2.5 rounded-2xl bg-white/[0.06] border border-white/10 px-4 py-3 text-[13.5px] text-white/75 leading-relaxed">
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#8FA0FF]" aria-hidden="true" />
            <span>{note || COMMISSION_NOTE}</span>
          </p>
        </div>
      </Container>
    </section>
  );
}
