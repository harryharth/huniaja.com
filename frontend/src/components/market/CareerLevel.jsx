import React, { useEffect, useState } from "react";
import { Award, Lock, CheckCircle2, TrendingUp, Target, BookOpen, Sparkles, Info, ChevronRight, History, Wallet, Flag, Gift } from "lucide-react";
import { Badge, Button, Empty, Loading, Panel } from "../../pages/admin/dashboard/ui";
import { rupiah } from "../../lib/market";

/* MY CAREER LEVEL: halaman karier agen di dashboard.
   Semua angka (level, persentase, target, progres, riwayat) datang dari /api/affiliate/career, yang
   menghitungnya dengan aturan yang sama dengan penguncian komisi. Komponen ini tidak menyimpan tabel
   level apa pun, jadi struktur level tidak ikut terkirim di bundle JS halaman publik. */

const LEVEL_TONE = ["#94A3B8", "#B45309", "#64748B", "#CA8A04", "#0EA5E9", "#001DF3"];
// Sama dengan label status di server (AC_STATUS, academy.js); urutan normal sebuah komisi.
const PAY_STEPS = ["Pending (estimasi)", "Menunggu validasi", "Disetujui", "Siap dibayarkan", "Sudah dibayarkan"];

function Bar({ value, className = "", tone = "#00B512", label }) {
  const v = Math.max(0, Math.min(100, value || 0));
  return (
    <div className={`h-3 rounded-full bg-white/15 overflow-hidden ${className}`} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${v}%`, background: tone }} />
    </div>
  );
}

function Medal({ index, size = "w-12 h-12", locked = false }) {
  return (
    <span className={`${size} rounded-2xl inline-flex items-center justify-center text-white shrink-0 shadow-[0_10px_24px_-12px_rgba(16,24,40,0.6)] ${locked ? "opacity-40 grayscale" : ""}`}
      style={{ background: `linear-gradient(145deg, ${LEVEL_TONE[index] || "#001DF3"}, #101828)` }}>
      <Award className="w-1/2 h-1/2" aria-hidden="true" />
    </span>
  );
}

function Hero({ c }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setShown(c.next ? c.next.progress_pct : 100), 80);
    return () => clearTimeout(t);
  }, [c]);
  return (
    <section className="hj-dark-panel relative overflow-hidden rounded-[24px] p-6 md:p-8 text-white">
      <div className="relative grid lg:grid-cols-[1.2fr_1fr] gap-8 items-center">
        <div>
          <p className="text-[12px] font-bold tracking-[0.2em] text-white/60">MY CAREER LEVEL</p>
          <div className="mt-4 flex items-center gap-4">
            <Medal index={c.current.index} size="w-16 h-16" />
            <div>
              <p className="text-[12.5px] text-white/60">Level saat ini</p>
              <h2 className="text-[34px] md:text-[40px] font-bold hj-display uppercase">{c.current.name}</h2>
            </div>
          </div>
          <p className="mt-3 text-[15px] text-white/80">{c.current.title}</p>
          {c.current.retained && (
            <p className="mt-2 text-[12.5px] text-white/60">Levelmu dipertahankan dari bulan lalu (aturan penurunan bertahap).</p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-4">
            <p className="text-[12px] text-white/60">Bagian komisi</p>
            <p className="mt-1 text-[32px] font-bold tabular-nums">{c.current.share_pct}%</p>
            <p className="text-[11.5px] text-white/50">dari komisi Huniaja</p>
          </div>
          <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-4">
            <p className="text-[12px] text-white/60">Transaksi selesai</p>
            <p className="mt-1 text-[32px] font-bold tabular-nums">{c.month_count}{c.next ? <span className="text-[18px] text-white/50"> dari {c.next.min_tx}</span> : null}</p>
            <p className="text-[11.5px] text-white/50">{c.month_label}</p>
          </div>
        </div>
      </div>
      <div className="relative mt-7">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-semibold">{c.next ? `Progress menuju ${c.next.name}` : "Level tertinggi tercapai"}</span>
          <span className="tabular-nums font-bold text-[#7CF08A]">{c.next ? `${c.next.progress_pct}%` : "100%"}</span>
        </div>
        <Bar value={shown} className="mt-2" label={c.next ? `Progress menuju ${c.next.name}` : "Level tertinggi"} />
        <p className="mt-3 flex gap-2 text-[14px] text-white/85 leading-relaxed">
          <Sparkles className="w-4 h-4 mt-0.5 shrink-0 text-[#7CF08A]" aria-hidden="true" />
          <span>{c.message}</span>
        </p>
        {c.next && (
          <p className="mt-1 text-[12.5px] text-white/55">Sisa {c.next.need} transaksi · level {c.next.name} memberi bagian komisi {c.next.share_pct}%.</p>
        )}
      </div>
    </section>
  );
}

const STATUS = {
  achieved: { label: "Achieved", tone: "green", Icon: CheckCircle2 },
  current: { label: "In Progress", tone: "blue", Icon: Flag },
  locked: { label: "Locked", tone: "slate", Icon: Lock },
};

function Path({ levels, selected, onSelect }) {
  return (
    <Panel title="Career progression" desc="Klik level untuk melihat materi, target, dan cara naik level.">
      <ol className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3" aria-label="Jenjang level agen">
        {levels.map((l, i) => {
          const st = STATUS[l.status];
          const active = selected === l.key;
          return (
            <li key={l.key}>
              <button type="button" onClick={() => onSelect(l.key)} aria-pressed={active}
                className={`w-full h-full text-left rounded-2xl border p-3.5 transition ${l.status === "current" ? "border-[#001DF3] bg-[#001DF3]/[0.05] shadow-[0_16px_30px_-20px_rgba(0,29,243,0.8)]" : "border-slate-200 bg-white hover:border-slate-300"} ${active ? "ring-2 ring-[#001DF3]/40" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <Medal index={i} size="w-10 h-10" locked={l.status === "locked"} />
                  <Badge tone={st.tone}>{st.label}</Badge>
                </div>
                <p className={`mt-2 text-[15px] font-bold ${l.status === "locked" ? "text-slate-500" : "text-[#101828]"}`}>{l.name}</p>
                <p className="text-[12.5px] text-slate-500">{l.range_label.replace(/ selesai per bulan$/, "")} / bulan</p>
                <p className="mt-1 text-[13px] font-semibold text-[#001DF3] tabular-nums">{l.share_pct}% komisi</p>
              </button>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

function LevelGuide({ l, onOpenLearn }) {
  const st = STATUS[l.status];
  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[12.5px] font-semibold text-[#001DF3]">Materi level {l.name}</p>
          <h3 className="mt-0.5 text-[22px] font-bold text-[#101828]">{l.title}</h3>
        </div>
        <Badge tone={st.tone}>{l.status === "current" ? "Posisimu sekarang" : l.status === "achieved" ? "Sudah dilewati" : "Belum terbuka"}</Badge>
      </div>
      <p className="mt-3 text-[14.5px] text-slate-600 leading-relaxed">{l.meaning}</p>
      <div className="mt-5 grid md:grid-cols-2 gap-5">
        <div>
          <p className="text-[13px] font-bold text-[#101828] flex items-center gap-2"><BookOpen className="w-4 h-4 text-[#001DF3]" />Kemampuan yang perlu dikuasai</p>
          <ul className="mt-2 space-y-1.5">
            {l.skills.map((s) => <li key={s} className="flex gap-2 text-[14px] text-slate-700"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#00B512]" aria-hidden="true" />{s}</li>)}
          </ul>
        </div>
        <div className="space-y-3">
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-[13.5px] text-slate-700"><b className="flex items-center gap-1.5 text-[#101828]"><Target className="w-4 h-4 text-[#001DF3]" />Target berikutnya</b>{l.next_target}</p>
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-[13.5px] text-slate-700"><b className="flex items-center gap-1.5 text-[#101828]"><TrendingUp className="w-4 h-4 text-[#001DF3]" />Cara naik level</b>{l.how_to_rise}</p>
          <p className="rounded-xl bg-[#00B512]/[0.07] px-4 py-3 text-[13.5px] text-slate-700"><b className="flex items-center gap-1.5 text-[#101828]"><Gift className="w-4 h-4 text-[#00B512]" />Keuntungan naik level</b>{l.benefit}</p>
        </div>
      </div>
      {l.courses.length > 0 && (
        <div className="mt-6">
          <p className="text-[13px] font-bold text-[#101828]">Materi Academy yang disarankan</p>
          <ul className="mt-2 grid sm:grid-cols-2 gap-2">
            {l.courses.map((co) => (
              <li key={co.id} className="rounded-xl border border-slate-200 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-[#101828]">Jenjang {co.level}: {co.name}</span>
                  {co.passed ? <Badge tone="green">Lulus</Badge> : co.unlocked ? <Badge tone="blue">{co.percent}%</Badge> : <Badge>Terkunci</Badge>}
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-[#00B512]" style={{ width: `${co.passed ? 100 : co.percent}%` }} /></div>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button size="sm" onClick={onOpenLearn}>Buka materi belajar <ChevronRight className="w-4 h-4" /></Button>
            <span className="text-[12.5px] text-slate-500">Lulus materi tidak otomatis menaikkan level. Level hanya ditentukan oleh transaksi selesai.</span>
          </div>
        </div>
      )}
    </Panel>
  );
}

function Transparency({ c, onOpenCommission }) {
  return (
    <Panel title="Cara komisi dihitung" desc={c.note}>
      <div className="grid md:grid-cols-[1fr_1.2fr] gap-5">
        <div className="rounded-2xl border border-slate-200 p-4">
          <p className="text-[12.5px] font-semibold text-slate-500">Contoh perhitungan (level {c.current.name})</p>
          <dl className="mt-2 space-y-1.5 text-[14px]">
            <div className="flex justify-between gap-3"><dt className="text-slate-600">Komisi Huniaja yang dapat dibagikan</dt><dd className="tabular-nums font-semibold">{rupiah(c.example.huniaja_commission)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-600">Bagian level {c.current.name}</dt><dd className="tabular-nums font-semibold">{c.example.share_pct}%</dd></div>
            <div className="flex justify-between gap-3 border-t border-slate-100 pt-1.5"><dt className="font-bold text-[#101828]">Hak agen</dt><dd className="tabular-nums font-bold text-[#00860D]">{rupiah(c.example.agent)}</dd></div>
          </dl>
          <p className="mt-2 text-[12px] text-slate-400">Contoh, bukan janji penghasilan. Angka sebenarnya mengikuti dana yang diterima Huniaja dan perjanjian proyek.</p>
        </div>
        <div>
          <p className="text-[13px] font-bold text-[#101828] flex items-center gap-2"><Wallet className="w-4 h-4 text-[#001DF3]" />Status pembayaran komisi</p>
          <ol className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px]">
            {PAY_STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-1.5">
                <span className="rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-700">{s}</span>
                {i < PAY_STEPS.length - 1 && <ChevronRight className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />}
              </li>
            ))}
          </ol>
          <ul className="mt-3 space-y-1.5">
            {c.rules.map((r) => <li key={r} className="flex gap-2 text-[13px] text-slate-600"><Info className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" aria-hidden="true" />{r}</li>)}
          </ul>
          <Button size="sm" variant="outline" className="mt-3" onClick={onOpenCommission}>Lihat rincian komisi saya</Button>
        </div>
      </div>
    </Panel>
  );
}

function HistoryPanel({ c }) {
  return (
    <Panel title="Riwayat pencapaian level" desc={c.peak ? `Level tertinggi yang pernah dicapai: ${c.peak.name}` : ""}>
      {c.history.length === 0 ? (
        <Empty title="Belum ada riwayat" desc="Riwayat muncul setelah transaksi pertamamu selesai dan tervalidasi." />
      ) : (
        <ul className="divide-y divide-slate-100">
          {c.history.map((h) => {
            const idx = c.levels.findIndex((l) => l.key === h.level);
            return (
              <li key={h.month} className="py-2.5 flex items-center gap-3">
                <Medal index={idx < 0 ? 0 : idx} size="w-9 h-9" />
                <span className="flex-1 text-[14px] text-slate-700"><b className="text-[#101828]">{h.month_label}</b> · {h.count} transaksi selesai</span>
                <Badge tone="blue">{h.level_name} · {h.share_pct}%</Badge>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

export default function CareerLevel({ data, error, onOpenLearn, onOpenCommission }) {
  const [selected, setSelected] = useState("");
  if (error) return <Panel><Empty title="Gagal memuat level karier" desc={error} /></Panel>;
  if (!data) return <Loading />;
  const c = data;
  const sel = c.levels.find((l) => l.key === selected) || c.levels.find((l) => l.status === "current") || c.levels[0];
  return (
    <div className="space-y-4">
      <Hero c={c} />
      <Path levels={c.levels} selected={sel.key} onSelect={setSelected} />
      <LevelGuide l={sel} onOpenLearn={onOpenLearn} />
      <div className="grid xl:grid-cols-[1.4fr_1fr] gap-4 items-start">
        <Transparency c={c} onOpenCommission={onOpenCommission} />
        <HistoryPanel c={c} />
      </div>
      <p className="flex gap-2 text-[12.5px] text-slate-500"><History className="w-4 h-4 shrink-0" aria-hidden="true" />{c.disclaimer}</p>
    </div>
  );
}
