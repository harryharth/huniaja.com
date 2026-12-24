import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, TrendingUp, Target, BookOpen, Info, ChevronRight, History, Wallet, Gift, Lock, MapPin } from "lucide-react";
import { Badge, Button, Empty, Loading, Panel } from "../../pages/admin/dashboard/ui";
import { rupiah } from "../../lib/market";

/* Level saya: perjalanan karier mitra di dashboard.
   Semua angka (level, persentase, target, progres, riwayat) datang dari /api/affiliate/career, yang
   menghitungnya dengan aturan yang sama dengan penguncian komisi. Komponen ini tidak menyimpan tabel
   level apa pun; warna medali hanya mengikuti urutan level. */

// Warna khas per urutan level: biru muda, tembaga, perak, emas, toska, biru Huniaja.
const MEDAL = [
  { a: "#8FD0FF", b: "#3E9BF0", c: "#E6F4FF" },
  { a: "#E0A06A", b: "#A65F2E", c: "#FBE7D6" },
  { a: "#D5DCE6", b: "#8A96A8", c: "#F4F6F9" },
  { a: "#F7D154", b: "#C9971A", c: "#FFF6D6" },
  { a: "#6EE0D8", b: "#1B9E9A", c: "#E0FAF8" },
  { a: "#5C74FF", b: "#0019FF", c: "#E6EAFF" },
];
const medalOf = (i) => MEDAL[Math.max(0, Math.min(MEDAL.length - 1, i))];

const STYLE = `
.hj-cl-shine{transform:translateX(-120%) skewX(-20deg)}
.hj-cl-go .hj-cl-shine{animation:hj-cl-shine 1.1s .55s cubic-bezier(.4,0,.2,1) 1 both}
@keyframes hj-cl-shine{from{transform:translateX(-120%) skewX(-20deg)}to{transform:translateX(220%) skewX(-20deg)}}
.hj-cl-bar{transform-origin:left center;transform:scaleX(var(--p,0));transition:transform 1.1s cubic-bezier(.22,1,.36,1) .15s}
.hj-cl-pop{transform:scale(.6);opacity:0;transition:transform .5s cubic-bezier(.34,1.56,.64,1) .2s,opacity .3s .2s}
.hj-cl-go .hj-cl-pop{transform:scale(1);opacity:1}
.hj-cl-rail{scrollbar-width:none}.hj-cl-rail::-webkit-scrollbar{display:none}
.hj-cl-fade{-webkit-mask-image:linear-gradient(90deg,#000 85%,transparent);mask-image:linear-gradient(90deg,#000 85%,transparent)}
@media (prefers-reduced-motion: reduce){.hj-cl-go .hj-cl-shine{animation:none}.hj-cl-bar,.hj-cl-pop{transition:none}.hj-cl-pop{transform:none;opacity:1}}
`;

// Medali flat: pita, cakram berwarna, bintang. Terkunci = abu-abu dan transparan.
export function Medal({ index = 0, size = 48, locked = false, shine = false }) {
  const m = medalOf(index);
  const id = `md${index}${locked ? "l" : ""}`;
  return (
    <span className="relative inline-block shrink-0 overflow-hidden rounded-full" style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className={locked ? "grayscale opacity-45" : ""}>
        <defs>
          <clipPath id={`${id}c`}><circle cx="24" cy="24" r="22" /></clipPath>
        </defs>
        <circle cx="24" cy="24" r="22" fill={m.b} />
        <circle cx="24" cy="24" r="17.5" fill={m.a} />
        <g clipPath={`url(#${id}c)`}>
          <path d="M-2 30 L50 10 L50 18 L-2 38 Z" fill="#fff" opacity=".16" />
        </g>
        <path d="M24 13.5l3.1 6.3 6.9 1-5 4.9 1.2 6.9L24 29.3l-6.2 3.3 1.2-6.9-5-4.9 6.9-1z" fill={m.c} />
      </svg>
      {shine && !locked && (
        <span aria-hidden="true" className="hj-cl-shine pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/80 to-transparent" />
      )}
    </span>
  );
}

function useOnScreenOnce() {
  const ref = useRef(null);
  const [go, setGo] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      setGo(true);
      return undefined;
    }
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        setGo(true);
        io.disconnect();
      }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, go];
}

// Persen komisi hanya ditampilkan bila API mengirim angka; tidak pernah ditebak.
const isPct = (v) => v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v));

// Ringkasan level: satu baris medali + nama + komisi, angka progres besar, bar tipis, satu kalimat petunjuk.
function Summary({ c }) {
  const [ref, go] = useOnScreenOnce();
  // Progres = transaksi selesai / target level berikutnya (bukan persen komisi).
  const target = c.next ? Number(c.next.min_tx) || 0 : 0;
  const pct = c.next ? (target > 0 ? Math.round((Math.min(Number(c.month_count) || 0, target) / target) * 100) : 0) : 100;
  const nextShare = c.next && isPct(c.next.share_pct) ? c.next.share_pct : null;
  return (
    <section ref={ref} className={`rounded-[22px] border border-slate-200 bg-white p-4 sm:p-5 shadow-[0_10px_30px_-24px_rgba(16,24,40,0.5)] ${go ? "hj-cl-go" : ""}`} aria-label="Level saya">
      <div className="flex items-center gap-3">
        <Medal index={c.current.index} size={52} shine />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-slate-500">Level saya</p>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[22px] font-extrabold leading-tight text-[#101828]">{c.current.name}</h2>
            {isPct(c.current.share_pct) && <span className="rounded-full bg-[#0019FF]/[0.08] px-2.5 py-0.5 text-[12px] font-bold text-[#0019FF] tabular-nums">Komisi {c.current.share_pct}%</span>}
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="leading-none">
          <span className="text-[34px] font-extrabold text-[#101828] tabular-nums tracking-[-0.02em]">{c.month_count}</span>
          {c.next && <span className="text-[18px] font-bold text-slate-400 tabular-nums">/{c.next.min_tx}</span>}
          <span className="ml-1.5 text-[13px] font-medium text-slate-500">transaksi {c.month_label ? `· ${c.month_label}` : ""}</span>
        </p>
        <span className="hj-cl-pop text-[15px] font-extrabold text-[#00B512] tabular-nums">{pct}%</span>
      </div>
      <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={c.next ? `Progres menuju ${c.next.name}` : "Level tertinggi"}>
        <div className="hj-cl-bar h-full w-full rounded-full bg-[#00B512]" style={{ "--p": go ? pct / 100 : 0 }} />
      </div>
      <p className="mt-1.5 text-[12.5px] font-semibold text-[#101828]">
        {c.next ? `${c.month_count}/${c.next.min_tx} transaksi menuju ${c.next.name}` : "Level tertinggi tercapai"}
      </p>
      {nextShare !== null && (
        <p className="mt-1 text-[12.5px] text-slate-500">
          Naik ke {c.next.name}: komisi <b className="font-bold text-[#0019FF] tabular-nums">{nextShare}%</b>
        </p>
      )}
      {c.message && <p className="mt-2 text-[14px] text-slate-600 leading-relaxed">{c.message}</p>}
      {c.current.retained && <p className="mt-1.5 text-[12.5px] text-slate-500">Level dipertahankan dari bulan lalu (aturan penurunan bertahap).</p>}
    </section>
  );
}

const STATUS = {
  achieved: { label: "Tercapai", tone: "green" },
  current: { label: "Anda di sini", tone: "blue" },
  locked: { label: "Terkunci", tone: "slate" },
};

// Jenjang level sebagai jalur horizontal: level saat ini menyala, level berikutnya setengah transparan dengan syaratnya.
function Path({ levels, selected, onSelect }) {
  const railRef = useRef(null);
  const curIdx = Math.max(0, levels.findIndex((l) => l.status === "current"));
  useEffect(() => {
    const rail = railRef.current;
    const el = rail && rail.querySelector(`[data-i="${curIdx}"]`);
    if (rail && el) rail.scrollLeft = Math.max(0, el.offsetLeft - 16);
  }, [curIdx]);
  return (
    <section aria-labelledby="jenjang-level">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id="jenjang-level" className="text-[17px] font-bold text-[#101828]">Jenjang level</h3>
        <span className="text-[12px] text-slate-500">Geser untuk melihat semua</span>
      </div>
      <div ref={railRef} className="hj-cl-rail hj-cl-fade mt-3 -mx-4 px-4 overflow-x-auto">
        <ol className="relative flex gap-3 pb-2 pt-1 min-w-max" aria-label="Jenjang level mitra">
          <span aria-hidden="true" className="absolute left-8 right-8 top-[38px] h-[3px] rounded-full bg-slate-200" />
          <span aria-hidden="true" className="absolute left-8 top-[38px] h-[3px] rounded-full bg-[#00B512]" style={{ width: `calc(${curIdx} * (148px + 12px))` }} />
          {levels.map((l, i) => {
            const active = selected === l.key;
            const cur = l.status === "current";
            const next = i === curIdx + 1;
            const dim = l.status === "locked";
            return (
              <li key={l.key} data-i={i} className="relative w-[148px]">
                <button type="button" onClick={() => onSelect(l.key)} aria-pressed={active}
                  className={`w-full h-full text-left rounded-2xl border p-3 bg-white transition ${cur ? "border-[#0019FF] shadow-[0_14px_28px_-18px_rgba(0,25,255,0.7)]" : "border-slate-200"} ${dim && !next ? "opacity-55" : next ? "opacity-80" : ""} ${active ? "ring-2 ring-[#0019FF]/35" : ""}`}>
                  <div className="flex items-center justify-between">
                    <Medal index={i} size={44} locked={dim} />
                    {l.status === "achieved" ? <CheckCircle2 className="w-5 h-5 text-[#00B512]" aria-hidden="true" /> : dim ? <Lock className="w-4 h-4 text-slate-400" aria-hidden="true" /> : null}
                  </div>
                  {cur && (
                    <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#0019FF] px-2 py-0.5 text-[11px] font-bold text-white"><MapPin className="w-3 h-3" aria-hidden="true" />Anda di sini</span>
                  )}
                  <p className={`mt-1.5 text-[15px] font-bold ${dim ? "text-slate-500" : "text-[#101828]"}`}>{l.name}</p>
                  <p className="text-[12px] text-slate-500 leading-snug">{l.range_label ? `${l.range_label.replace(/ selesai per bulan$/, "")} / bulan` : "Segera"}</p>
                  {isPct(l.share_pct) && <p className="mt-0.5 text-[12.5px] font-semibold text-[#0019FF] tabular-nums">Komisi {l.share_pct}%</p>}
                  <span className="sr-only">{STATUS[l.status] ? STATUS[l.status].label : ""}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function LevelGuide({ l, onOpenLearn }) {
  const st = STATUS[l.status] || STATUS.locked;
  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[12.5px] font-semibold text-[#0019FF]">Materi level {l.name}</p>
          <h3 className="mt-0.5 text-[19px] font-bold text-[#101828]">{l.title}</h3>
        </div>
        <Badge tone={st.tone}>{l.status === "current" ? "Posisi Anda sekarang" : l.status === "achieved" ? "Sudah dilewati" : "Belum terbuka"}</Badge>
      </div>
      <p className="mt-2 text-[14px] text-slate-600 leading-relaxed">{l.meaning}</p>
      <div className="mt-4 grid md:grid-cols-2 gap-4">
        <div>
          <p className="text-[13px] font-bold text-[#101828] flex items-center gap-2"><BookOpen className="w-4 h-4 text-[#0019FF]" />Kemampuan yang perlu dikuasai</p>
          <ul className="mt-2 space-y-1.5">
            {l.skills.map((s) => <li key={s} className="flex gap-2 text-[14px] text-slate-700"><CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#00B512]" aria-hidden="true" />{s}</li>)}
          </ul>
        </div>
        <div className="space-y-2.5">
          <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[13.5px] text-slate-700"><b className="flex items-center gap-1.5 text-[#101828]"><Target className="w-4 h-4 text-[#0019FF]" />Target berikutnya</b>{l.next_target}</p>
          <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-[13.5px] text-slate-700"><b className="flex items-center gap-1.5 text-[#101828]"><TrendingUp className="w-4 h-4 text-[#0019FF]" />Cara naik level</b>{l.how_to_rise}</p>
          <p className="rounded-xl bg-[#00B512]/[0.07] px-3.5 py-2.5 text-[13.5px] text-slate-700"><b className="flex items-center gap-1.5 text-[#101828]"><Gift className="w-4 h-4 text-[#00B512]" />Keuntungan naik level</b>{l.benefit}</p>
        </div>
      </div>
      {l.courses.length > 0 && (
        <div className="mt-5">
          <p className="text-[13px] font-bold text-[#101828]">Materi Academy yang disarankan</p>
          <ul className="mt-2 grid sm:grid-cols-2 gap-2">
            {l.courses.map((co) => (
              <li key={co.id} className="rounded-xl border border-slate-200 px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-semibold text-[#101828]">Jenjang {co.level}: {co.name}</span>
                  {co.passed ? <Badge tone="green">Selesai</Badge> : co.unlocked ? <Badge tone="blue">{co.percent}%</Badge> : <Badge>Terkunci</Badge>}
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
      <div className="grid md:grid-cols-[1fr_1.2fr] gap-4">
        <div className="rounded-2xl border border-slate-200 p-4">
          <p className="text-[12.5px] font-semibold text-slate-500">Contoh perhitungan (level {c.current.name})</p>
          <dl className="mt-2 space-y-1.5 text-[14px]">
            <div className="flex justify-between gap-3"><dt className="text-slate-600">Komisi Huniaja yang dapat dibagikan</dt><dd className="tabular-nums font-semibold">{rupiah(c.example.huniaja_commission)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-slate-600">Bagian level {c.current.name}</dt><dd className="tabular-nums font-semibold">{c.example.share_pct}%</dd></div>
            <div className="flex justify-between gap-3 border-t border-slate-100 pt-1.5"><dt className="font-bold text-[#101828]">Hak mitra</dt><dd className="tabular-nums font-bold text-[#00860D]">{rupiah(c.example.agent)}</dd></div>
          </dl>
          {c.example.note && <p className="mt-2 text-[12px] text-slate-500">{c.example.note}</p>}
          <p className="mt-2 text-[12px] text-slate-400">Contoh, bukan janji penghasilan. Angka sebenarnya mengikuti dana yang diterima Huniaja dan perjanjian proyek.</p>
        </div>
        <div>
          <p className="text-[13px] font-bold text-[#101828] flex items-center gap-2"><Wallet className="w-4 h-4 text-[#0019FF]" />Status pembayaran komisi</p>
          <ol className="mt-2 flex flex-wrap items-center gap-1.5 text-[12.5px]">
            {(c.pay_steps || []).map((s, i) => (
              <li key={s} className="flex items-center gap-1.5">
                <span className="rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-700">{s}</span>
                {i < c.pay_steps.length - 1 && <ChevronRight className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />}
              </li>
            ))}
          </ol>
          {c.pay_other && <p className="mt-2 text-[12.5px] text-slate-500">{c.pay_other}</p>}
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
        <Empty title="Belum ada riwayat" desc="Riwayat muncul setelah transaksi pertama Anda selesai dan tervalidasi." />
      ) : (
        <ul className="divide-y divide-slate-100">
          {c.history.map((h) => {
            const idx = c.levels.findIndex((l) => l.key === h.level);
            return (
              <li key={h.month} className="py-2.5 flex items-center gap-3">
                <Medal index={idx < 0 ? 0 : idx} size={34} />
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
  if (error) return <Panel><Empty title="Gagal memuat level" desc={error} /></Panel>;
  if (!data) return <Loading />;
  const c = data;
  const sel = c.levels.find((l) => l.key === selected) || c.levels.find((l) => l.status === "current") || c.levels[0];
  return (
    <div className="space-y-5">
      <style>{STYLE}</style>
      <Summary c={c} />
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
