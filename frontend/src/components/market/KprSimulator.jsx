import React, { useState } from "react";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { Container } from "../site/ui";
import { useContent } from "../../content/SiteContent";
import { monthlyInstallment, formatRupiah } from "../../lib/format";
import { WA_URL } from "../ChatWidget";

/* Kalkulator KPR gaya A1 untuk halaman /kpr: kartu putih + panel hasil biru.
   Rumus dan isi teks sama dengan kalkulator lama (bunga tetap, hanya estimasi). */

const Row = ({ label, value, children }) => (
  <div>
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="font-semibold text-slate-600">{label}</span>
      <span className="font-extrabold text-[#0A1240] tabular-nums text-right">{value}</span>
    </div>
    <div className="mt-2">{children}</div>
  </div>
);

export default function KprSimulator() {
  const kpr = useContent("kpr");
  const [price, setPrice] = useState(750); // juta
  const [dp, setDp] = useState(20);
  const [years, setYears] = useState(15);
  const [rate, setRate] = useState(() => {
    const r = parseFloat(String(kpr.default_rate).replace(",", "."));
    return Number.isFinite(r) && r >= 3 && r <= 13 ? r : 7.5;
  });

  const priceRp = price * 1e6;
  const monthly = monthlyInstallment(priceRp, { dpPercent: dp, years, rate });
  const dpRp = (priceRp * dp) / 100;
  const range = "w-full accent-[#001DF3] cursor-pointer";

  return (
    <section className="py-10 md:py-16">
      <Container className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-14 items-center">
        <div>
          <span className="inline-block rounded-full bg-[#FFC928] text-[#0A1240] text-[12.5px] font-extrabold px-3.5 py-[7px]">Simulasi KPR</span>
          <h2 className="mt-4 text-[26px] md:text-[36px] font-extrabold text-[#0A1240] leading-[1.1] tracking-[-0.03em]">{kpr.calc_title}</h2>
          {kpr.calc_desc && <p className="mt-3 text-[15px] text-slate-600 leading-relaxed max-w-[520px]">{kpr.calc_desc}</p>}
          <ul className="mt-6 space-y-2.5">
            {(kpr.calc_points || []).map((t) => (
              <li key={t} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-[14.5px] font-semibold text-[#0A1240] shadow-[0_8px_22px_rgba(10,18,64,0.06)]">
                <span className="w-8 h-8 rounded-[10px] bg-[#19C24A]/12 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-[18px] h-[18px] text-[#19C24A]" aria-hidden="true" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[24px] lg:rounded-[32px] bg-white p-5 sm:p-7 shadow-[0_18px_44px_rgba(10,18,64,0.10)]">
          <div className="space-y-6">
            <Row label="Harga properti" value={formatRupiah(priceRp)}>
              <input type="range" min={200} max={3000} step={50} value={price} onChange={(e) => setPrice(Number(e.target.value))} className={range} aria-label="Harga properti" />
            </Row>
            <Row label="Uang muka (DP)" value={`${dp}% · ${formatRupiah(dpRp)}`}>
              <input type="range" min={0} max={50} step={5} value={dp} onChange={(e) => setDp(Number(e.target.value))} className={range} aria-label="Uang muka" />
            </Row>
            <div className="grid grid-cols-2 gap-6">
              <Row label="Tenor" value={`${years} th`}>
                <input type="range" min={5} max={30} step={1} value={years} onChange={(e) => setYears(Number(e.target.value))} className={range} aria-label="Tenor" />
              </Row>
              <Row label="Bunga" value={`${rate.toLocaleString("id-ID")}%`}>
                <input type="range" min={3} max={13} step={0.25} value={rate} onChange={(e) => setRate(Number(e.target.value))} className={range} aria-label="Suku bunga per tahun" />
              </Row>
            </div>
          </div>

          <div className="relative mt-7 rounded-[20px] bg-[linear-gradient(120deg,#0A3BFF,#001DF3_55%,#0016C4)] text-white p-5 overflow-hidden" aria-live="polite">
            <div className="absolute right-4 top-4 w-[80px] h-[50px] bg-[radial-gradient(rgba(255,255,255,0.4)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none" aria-hidden="true" />
            <p className="relative text-sm text-white/80">Perkiraan cicilan per bulan</p>
            <p className="relative mt-1 text-[30px] font-extrabold tracking-[-0.03em] tabular-nums">{formatRupiah(monthly)}</p>
            <p className="relative mt-1 text-xs text-white/70">Pokok pinjaman {formatRupiah(priceRp - dpRp)} · bunga tetap, hanya estimasi. Angka pasti mengikuti bank.</p>
          </div>

          <a
            href={WA_URL(`Halo Huniaja, saya ingin konsultasi KPR untuk properti sekitar ${formatRupiah(priceRp)} dengan DP ${dp}% dan tenor ${years} tahun.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 h-12 w-full rounded-full bg-[#001DF3] text-white font-bold inline-flex items-center justify-center gap-2 hover:bg-[#0016C4] transition"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" /> Konsultasikan KPR dengan tim Huniaja
          </a>
        </div>
      </Container>
    </section>
  );
}
