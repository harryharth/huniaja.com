import React, { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Circle, Upload, Info, ShieldCheck, BookOpen, Award, Wallet, Share2, Trophy, MessageCircle, TrendingUp, Target, ChevronDown } from "lucide-react";
import CareerLevel from "./CareerLevel";
import { ModuleIntro, ModuleOutro, RemedialPlan, parseIdNumber } from "./AcademyModuleGuide";
import { Badge, Button, Empty, Field, Loading, PageHeader, Panel, TextInput, TextArea, Select, useNotify } from "../../pages/admin/dashboard/ui";
import { userApi, errText, fmtDateTime, rupiah } from "../../lib/market";
import { projectPath } from "../../lib/seo";

/* Huniaja Mitra Academy di dashboard mitra.
   Tab: Status & profil (Tahap B). Tab lain ditambahkan per tahap. */

export function useAcademyFetch(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setError("");
    return userApi.get(path).then(({ data: d }) => setData(d)).catch((e) => setError(errText(e)));
  }, [path]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, reload: load, setData };
}

/* Ilustrasi motion alur kerja mitra: bagikan link -> prospek masuk -> booking -> komisi.
   Isi diambil dari alur referral yang sudah ada di dashboard. Loop pendek, dijeda saat tidak terlihat,
   reduced-motion = statis (semua langkah menyala). */
const FLOW_STEPS = ["Bagikan link", "Prospek masuk", "Booking", "Komisi"];
const FLOW_CSS = `
.hj-mf .hj-mf-dot,.hj-mf .hj-mf-node,.hj-mf .hj-mf-ring{animation-play-state:paused}
.hj-mf.hj-mf-run .hj-mf-dot,.hj-mf.hj-mf-run .hj-mf-node,.hj-mf.hj-mf-run .hj-mf-ring{animation-play-state:running}
.hj-mf-dot{offset-path:var(--mf-path);animation:hj-mf-move 6s cubic-bezier(.45,0,.25,1) infinite}
@keyframes hj-mf-move{0%{offset-distance:0%;opacity:0}6%{opacity:1}88%{offset-distance:100%;opacity:1}100%{offset-distance:100%;opacity:0}}
.hj-mf-node{animation:hj-mf-lit 6s linear infinite;transform-box:fill-box;transform-origin:center}
@keyframes hj-mf-lit{0%,100%{fill:#E6EAFF;transform:scale(1)}4%{fill:#0019FF;transform:scale(1.12)}12%,80%{fill:#0019FF;transform:scale(1)}92%{fill:#E6EAFF}}
.hj-mf-node.hj-mf-last{animation-name:hj-mf-lit-g}
@keyframes hj-mf-lit-g{0%,100%{fill:#E3F8E6;transform:scale(1)}4%{fill:#00B512;transform:scale(1.16)}12%,80%{fill:#00B512;transform:scale(1)}92%{fill:#E3F8E6}}
.hj-mf-ring{animation:hj-mf-ring 6s ease-out infinite;transform-box:fill-box;transform-origin:center;opacity:0}
@keyframes hj-mf-ring{0%{opacity:.55;transform:scale(1)}10%{opacity:0;transform:scale(1.9)}100%{opacity:0}}
@media (prefers-reduced-motion: reduce){.hj-mf .hj-mf-dot{display:none}.hj-mf .hj-mf-node{animation:none;fill:#0019FF}.hj-mf .hj-mf-node.hj-mf-last{fill:#00B512}.hj-mf .hj-mf-ring{animation:none}}
`;

function useRunWhenVisible() {
  const ref = useRef(null);
  const [run, setRun] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    let vis = false;
    const sync = () => setRun(vis && !document.hidden);
    const io = new IntersectionObserver((es) => {
      vis = es.some((e) => e.isIntersecting);
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return [ref, run];
}

// focus: langkah yang ditonjolkan (kartu jenjang). compact: tanpa label, untuk gambar kecil di kartu.
export function MitraFlow({ focus = -1, compact = false, className = "" }) {
  const [ref, run] = useRunWhenVisible();
  const W = 320;
  const H = compact ? 64 : 92;
  const y = compact ? 32 : 34;
  const xs = [36, 118, 202, 284];
  const path = `M${xs[0]} ${y} C${xs[0] + 40} ${y - 22} ${xs[1] - 40} ${y - 22} ${xs[1]} ${y} S${xs[2] - 40} ${y + 22} ${xs[2]} ${y} S${xs[3] - 40} ${y - 22} ${xs[3]} ${y}`;
  return (
    <div ref={ref} className={`hj-mf ${run ? "hj-mf-run" : ""} ${className}`} style={{ "--mf-path": `path("${path}")` }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label={`Alur kerja mitra: ${FLOW_STEPS.join(", lalu ")}`}>
        <path d={path} fill="none" stroke="#D0D8FF" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 7" />
        {xs.map((x, i) => {
          const last = i === xs.length - 1;
          const delay = `${(i * 6 * 0.88) / (xs.length - 1) / 6 * 6}s`;
          const big = focus === i;
          return (
            <g key={i}>
              <circle className="hj-mf-ring" cx={x} cy={y} r={big ? 17 : 14} fill={last ? "#00B512" : "#0019FF"} style={{ animationDelay: delay }} />
              <circle className={`hj-mf-node ${last ? "hj-mf-last" : ""}`} cx={x} cy={y} r={big ? 17 : 14} fill={last ? "#E3F8E6" : "#E6EAFF"} style={{ animationDelay: delay }} />
              <FlowGlyph i={i} x={x} y={y} />
              {!compact && <text x={x} y={y + 34} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#344054">{FLOW_STEPS[i]}</text>}
            </g>
          );
        })}
        <circle className="hj-mf-dot" r="5" fill="#0019FF" stroke="#fff" strokeWidth="2" />
      </svg>
    </div>
  );
}

// Simbol sederhana di dalam tiap lingkaran: tautan, orang, kunci rumah, koin.
function FlowGlyph({ i, x, y }) {
  const s = { fill: "none", stroke: "#fff", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
  if (i === 0) return <g {...s}><path d={`M${x - 5} ${y + 2}l3-3a3 3 0 014 4l-3 3`} /><path d={`M${x + 5} ${y - 2}l-3 3a3 3 0 01-4-4l3-3`} /></g>;
  if (i === 1) return <g {...s}><circle cx={x} cy={y - 3} r="3" /><path d={`M${x - 6} ${y + 7}a6 6 0 0112 0`} /></g>;
  if (i === 2) return <g {...s}><path d={`M${x - 6} ${y + 1}l6-6 6 6`} /><path d={`M${x - 4} ${y}v6h8v-6`} /></g>;
  return <g {...s}><circle cx={x} cy={y} r="6" /><path d={`M${x} ${y - 3}v6`} /></g>;
}

const ID_TONE = { none: "slate", submitted: "amber", verified: "green", rejected: "red" };
const STAGE_TONE = { candidate: "amber", verified: "blue", affiliate: "green", suspended: "red", rejected: "red" };

function Checklist({ career }) {
  return (
    <ol className="space-y-2.5">
      {career.checklist.map((c) => (
        <li key={c.key} className="flex items-center gap-2.5 text-[14px]">
          {c.done ? <CheckCircle2 className="w-5 h-5 text-[#00B512] shrink-0" aria-hidden="true" /> : <Circle className="w-5 h-5 text-slate-300 shrink-0" aria-hidden="true" />}
          <span className={c.done ? "text-slate-700" : "text-slate-500"}>{c.label}</span>
          <span className="sr-only">{c.done ? "selesai" : "belum"}</span>
        </li>
      ))}
    </ol>
  );
}

function ProfileTab({ me, onSaved }) {
  const notify = useNotify();
  const p = me.profile;
  const [f, setF] = useState({ domicile: p.domicile, birth_date: p.birth_date, sales_experience: p.sales_experience, heard_from: p.heard_from, public_name: p.public_name, agency: p.agency });
  const [program, setProgram] = useState(null);
  const [busy, setBusy] = useState(false);
  const [upBusy, setUpBusy] = useState(false);
  const [terms, setTerms] = useState(false);
  const fileRef = useRef(null);
  useEffect(() => {
    userApi.get("/academy/program").then(({ data }) => setProgram(data)).catch(() => {});
  }, []);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f };
      if (!body.sales_experience) delete body.sales_experience;
      if (!body.heard_from) delete body.heard_from;
      if (!body.birth_date) delete body.birth_date;
      if (!p.terms_current) {
        if (!terms) throw Object.assign(new Error(), { response: { data: { detail: "Centang persetujuan ketentuan program" } } });
        body.accept_terms = true;
      }
      await userApi.put("/academy/profile", body);
      notify("Profil tersimpan");
      onSaved();
    } catch (e) {
      notify(errText(e), "error");
    }
    setBusy(false);
  };

  const upload = async (file) => {
    if (!file) return;
    setUpBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      await userApi.post("/academy/identity", fd);
      notify("KTP terkirim. Tim Huniaja akan memeriksanya.");
      onSaved();
    } catch (e) {
      notify(errText(e), "error");
    }
    setUpBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const id = p.identity;
  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-4 items-start">
      <div className="space-y-4">
        <Panel title="Profil mitra" desc="Data ini dipakai untuk verifikasi dan program mitra. Nama publik dipakai di peringkat.">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 [&_label]:text-[13px]">
            <Field label="Nama lengkap"><TextInput value={p.name} onChange={() => {}} disabled /></Field>
            <Field label="Nomor WhatsApp"><TextInput value={p.phone} onChange={() => {}} disabled /></Field>
            <Field label="Domisili"><TextInput value={f.domicile} onChange={set("domicile")} placeholder="Kota/kabupaten" /></Field>
            <Field label="Tanggal lahir" hint="Format tanggal/bulan/tahun, misalnya 17/08/1995. Hanya untuk cek usia minimal."><TextInput type="date" value={f.birth_date} onChange={set("birth_date")} placeholder="tanggal/bulan/tahun" lang="id-ID" /></Field>
            <Field label="Pengalaman jualan">
              <Select value={f.sales_experience} onChange={set("sales_experience")} options={[{ value: "", label: "Pilih…" }, ...((program && program.experience) || []).map((o) => ({ value: o.key, label: o.label }))]} />
            </Field>
            <Field label="Tahu program dari">
              <Select value={f.heard_from} onChange={set("heard_from")} options={[{ value: "", label: "Pilih…" }, ...((program && program.heard_from) || []).map((o) => ({ value: o.key, label: o.label }))]} />
            </Field>
            <Field label="Nama publik" hint="Tampil di leaderboard. Jangan pakai nama lengkap bila tidak ingin."><TextInput value={f.public_name} onChange={set("public_name")} /></Field>
            <Field label="Kantor/agensi (opsional)"><TextInput value={f.agency} onChange={set("agency")} /></Field>
          </div>
          {!p.terms_current && (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-[14px] font-semibold text-[#101828]">Ketentuan Program Mitra</p>
              {program ? (
                <ol className="mt-2 list-decimal pl-5 space-y-1.5 text-[13.5px] text-slate-600 leading-relaxed">{program.terms.map((t) => <li key={t}>{t}</li>)}</ol>
              ) : <Loading />}
              <label className="mt-3 flex gap-2.5 text-[14px] text-slate-700">
                <input type="checkbox" className="mt-1 w-4 h-4 accent-[#001DF3]" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
                Saya menyetujui ketentuan program ini.
              </label>
            </div>
          )}
          <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-3 z-10 -mx-5 md:-mx-6 mt-4 px-5 md:px-6 py-3 bg-white/95 backdrop-blur border-t border-slate-100 flex justify-end"><Button loading={busy} onClick={save} className="w-full sm:w-auto">Simpan profil</Button></div>
        </Panel>

        <Panel title="Verifikasi identitas (KTP)" desc="Foto atau scan KTP disimpan privat dan hanya dibuka tim verifikasi Huniaja. Dibutuhkan sebelum ujian.">
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={ID_TONE[id.status]}>{id.status_label}</Badge>
            {id.submitted_at && <span className="text-[13px] text-slate-500">Dikirim {fmtDateTime(id.submitted_at)}</span>}
          </div>
          {id.status === "rejected" && id.reason && <p className="mt-3 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-[14px] text-red-700">Alasan: {id.reason}</p>}
          {id.status !== "verified" && (
            <div className="mt-4">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => upload(e.target.files[0])} />
              <Button variant="outline" icon={Upload} loading={upBusy} disabled={!p.domicile || !p.birth_date} onClick={() => fileRef.current && fileRef.current.click()}>
                {id.status === "none" ? "Unggah KTP" : "Unggah ulang KTP"}
              </Button>
              {(!p.domicile || !p.birth_date) && <p className="mt-2 text-[13px] text-slate-500">Simpan domisili dan tanggal lahir dulu.</p>}
              <p className="mt-2 text-[12.5px] text-slate-500">JPG, PNG, WebP, atau PDF, maksimal 8 MB. Pastikan tulisan terbaca jelas.</p>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Status karier">
        <Badge tone={STAGE_TONE[me.career.stage] || "slate"}>{me.career.label}</Badge>
        <p className="mt-2 text-[13px] text-slate-500">Kode mitra: <span className="font-semibold text-slate-700">{p.agent_code}</span></p>
        <div className="mt-4"><Checklist career={me.career} /></div>
        {me.career.next_step && <p className="mt-4 rounded-xl bg-[#001DF3]/[0.06] px-3.5 py-2.5 text-[13.5px] text-[#101828]">Langkah berikutnya: <span className="font-semibold">{me.career.next_step}</span></p>}
        <p className="mt-4 flex gap-2 text-[12.5px] text-slate-500 leading-relaxed"><Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />{me.disclaimer}</p>
      </Panel>
    </div>
  );
}

/* ------------------------------- Belajar (Tahap C) ------------------------------- */
// Lesson text: "## " = subheading, "- " = bullet; other lines are paragraphs.
export function LessonBody({ body }) {
  const blocks = [];
  for (const line of body || []) {
    if (line.startsWith("- ")) {
      const last = blocks[blocks.length - 1];
      if (last && last.type === "ul") last.items.push(line.slice(2));
      else blocks.push({ type: "ul", items: [line.slice(2)] });
    } else if (line.startsWith("## ")) blocks.push({ type: "h", text: line.slice(3) });
    else blocks.push({ type: "p", text: line });
  }
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-slate-700">
      {blocks.map((b, i) =>
        b.type === "ul" ? (
          <ul key={i} className="list-disc pl-5 space-y-1.5">{b.items.map((t) => <li key={t}>{t}</li>)}</ul>
        ) : b.type === "h" ? (
          <h4 key={i} className="pt-2 text-[15px] font-bold text-[#101828]">{b.text}</h4>
        ) : (
          <p key={i}>{b.text}</p>
        )
      )}
    </div>
  );
}

function youtubeId(url) {
  const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,20})/);
  return m ? m[1] : "";
}

export function LessonVideo({ url }) {
  if (!url) return <p className="rounded-xl bg-slate-50 border border-dashed border-slate-300 px-4 py-3 text-[13.5px] text-slate-500">Video belum tersedia untuk pelajaran ini. Silakan pelajari bacaan dan contoh kasus di bawah.</p>;
  const yt = youtubeId(url);
  if (yt) {
    return (
      <div className="aspect-video rounded-2xl overflow-hidden bg-black">
        <iframe className="w-full h-full" src={`https://www.youtube-nocookie.com/embed/${yt}`} title="Video pelajaran" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
      </div>
    );
  }
  return <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#001DF3] underline">Buka video pelajaran</a>;
}

function StepList({ steps }) {
  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {steps.map((s) => (
        <li key={s.key} className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[13.5px]">
          {s.done ? <CheckCircle2 className="w-5 h-5 text-[#00B512] shrink-0" aria-hidden="true" /> : <Circle className="w-5 h-5 text-slate-300 shrink-0" aria-hidden="true" />}
          <span className="flex-1 text-slate-700">{s.label}</span>
          <span className="tabular-nums text-slate-500">{s.value}</span>
        </li>
      ))}
    </ul>
  );
}

function ProgressBar({ value }) {
  return (
    <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-[#00B512]" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

function CourseList({ onOpen }) {
const list = useAcademyFetch("/academy/courses");
if (list.error) return <Panel><Empty title="Gagal memuat jenjang" desc={list.error} /></Panel>;
if (!list.data) return <Loading />;
const courses = list.data.courses;
const done = courses.filter((c) => c.certificate).length;
const pct = courses.length ? Math.round((done / courses.length) * 100) : 0;
return (
<div className="space-y-4">
<section className="rounded-[22px] border border-slate-200 bg-white p-4 sm:p-5">
<div className="flex items-end justify-between gap-3">
<div>
<p className="text-[12px] text-slate-500">Progres belajar</p>
<p className="leading-none mt-1"><span className="text-[30px] font-extrabold text-[#101828] tabular-nums">{done}</span><span className="text-[17px] font-bold text-slate-400 tabular-nums">/{courses.length}</span><span className="ml-1.5 text-[13px] text-slate-500">jenjang selesai</span></p>
</div>
<span className="text-[15px] font-extrabold text-[#00B512] tabular-nums">{pct}%</span>
</div>
<div className="mt-2"><ProgressBar value={pct} /></div>
<p className="mt-4 text-[13px] font-bold text-[#101828]">Alur kerja mitra</p>
<MitraFlow className="mt-1 max-w-[460px]" />
</section>
<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
{courses.map((c, i) => {
const state = c.certificate ? "done" : c.unlocked ? (c.percent > 0 || c.status === "in_progress" ? "go" : "start") : "locked";
return (
<section key={c.id} className={`rounded-[20px] border bg-white overflow-hidden ${state === "locked" ? "border-slate-200/70" : "border-slate-200"}`}>
<div className={`px-4 pt-3 pb-1 ${state === "locked" ? "bg-slate-50 grayscale opacity-60" : "bg-[#0019FF]/[0.04]"}`}>
<MitraFlow compact focus={i % FLOW_STEPS.length} />
</div>
<div className="p-4">
<div className="flex items-center justify-between gap-2">
<span className="text-[12.5px] font-semibold text-[#0019FF]">Jenjang {c.level}{c.curriculum === "2026" ? " · Kurikulum 2026" : ""}</span>
{state === "done" ? <Badge tone="green">Selesai ✓</Badge> : state === "locked" ? <Badge>Terkunci</Badge> : <Badge tone="blue">{state === "go" ? "Lanjutkan" : "Mulai"}</Badge>}
</div>
<h3 className="mt-1 text-[17px] font-bold text-[#101828]">{c.name}</h3>
<p className="mt-1 text-[13.5px] text-slate-500 leading-relaxed line-clamp-2">{c.summary}</p>
<p className="mt-1.5 text-[12.5px] text-slate-400">{c.modules} modul · {c.lessons} pelajaran</p>
{c.unlocked && <div className="mt-2.5 flex items-center gap-2"><div className="flex-1"><ProgressBar value={c.certificate ? 100 : c.percent} /></div><span className="text-[12px] font-bold text-slate-500 tabular-nums">{c.certificate ? 100 : c.percent}%</span></div>}
<div className="mt-3">
{c.unlocked ? <Button size="sm" variant={state === "done" ? "outline" : undefined} onClick={() => onOpen(c.id)}>{state === "done" ? "Lihat materi" : state === "go" ? "Lanjutkan" : "Mulai belajar"}</Button> : <p className="text-[12.5px] text-slate-500">Terbuka setelah lulus jenjang {c.level - 1}.</p>}
</div>
</div>
</section>
);
})}
</div>
</div>
);
}

// Understanding check at the end of a lesson. Not an exam: every wrong answer shows its explanation
// and the agent may try again (the server slows down rapid guessing).
function LessonCheck({ lesson, onPassed }) {
  const notify = useNotify();
  const [answers, setAnswers] = useState({});
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const qs = lesson.check || [];
  const send = async () => {
    setBusy(true);
    try {
      const { data } = await userApi.post(`/academy/lessons/${lesson.id}/complete`, { answers: qs.map((_, i) => (answers[i] == null ? null : answers[i])) });
      if (data.ok) onPassed();
      else setResults(data.results);
    } catch (e) {
      notify(errText(e), "error");
    }
    setBusy(false);
  };
  return (
    <section className="rounded-2xl border border-slate-200 bg-slate-50/60 px-4 py-4" aria-label="Cek pemahaman">
      <p className="text-[13px] font-bold text-[#001DF3]">Cek pemahaman</p>
      <p className="mt-0.5 text-[12.5px] text-slate-500">{lesson.done ? "Anda sudah lulus cek ini. Jawaban dan pembahasannya:" : "Jawab dengan benar untuk menandai pelajaran selesai. Salah tidak apa-apa: baca pembahasannya lalu coba lagi."}</p>
      <ol className="mt-3 space-y-4">
        {qs.map((q, i) => {
          const res = results && results[i];
          return (
            <li key={i}>
              <fieldset>
                <legend className="text-[14px] font-semibold text-[#101828]">{i + 1}. {q.q}</legend>
                <div className="mt-2 space-y-1.5">
                  {q.options.map((o, oi) => {
                    const right = lesson.done && q.answer === oi;
                    return (
                      <label key={oi} className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[14px] ${right ? "border-[#00B512] bg-[#00B512]/10" : "border-slate-200 bg-white"} ${lesson.done ? "" : "cursor-pointer"}`}>
                        <input type="radio" name={`chk-${lesson.id}-${i}`} className="mt-1" disabled={lesson.done} checked={lesson.done ? right : answers[i] === oi}
                          onChange={() => { setAnswers({ ...answers, [i]: oi }); setResults(null); }} />
                        <span>{o}</span>
                      </label>
                    );
                  })}
                </div>
                {lesson.done && q.explain && <p className="mt-2 text-[13px] text-slate-600">{q.explain}</p>}
                {res && <p className={`mt-2 text-[13px] ${res.correct ? "text-[#007A0C]" : "text-red-700"}`} role="status">{res.correct ? "Benar. " : ""}{res.explain}</p>}
              </fieldset>
            </li>
          );
        })}
      </ol>
      {!lesson.done && (
        <div className="mt-4">
          <Button size="sm" variant="green" loading={busy} disabled={Object.keys(answers).length < qs.length} onClick={send}>Periksa jawaban</Button>
        </div>
      )}
    </section>
  );
}

function CourseView({ id, onBack, renderAssessments }) {
  const notify = useNotify();
  const course = useAcademyFetch(`/academy/courses/${id}`);
  const [open, setOpen] = useState("");
  const [busy, setBusy] = useState("");
  if (course.error) return <Panel><Empty title="Jenjang belum bisa dibuka" desc={course.error} action={<Button variant="outline" onClick={onBack}>Kembali</Button>} /></Panel>;
  if (!course.data) return <Loading />;
  const c = course.data;
  const complete = async (lid) => {
    setBusy(lid);
    try {
      await userApi.post(`/academy/lessons/${lid}/complete`);
      notify("Pelajaran ditandai selesai");
      course.reload();
    } catch (e) {
      notify(errText(e), "error");
    }
    setBusy("");
  };
  return (
    <div className="space-y-4">
      <Button size="sm" variant="ghost" onClick={onBack}>← Semua jenjang</Button>
      <Panel title={`Level ${c.level} · ${c.name}`} desc={c.summary}>
        <ProgressBar value={c.progress.percent} />
        <div className="mt-4"><StepList steps={c.progress.steps} /></div>
        {c.progress.certificate && <p className="mt-4 rounded-xl bg-[#00B512]/10 px-3.5 py-2.5 text-[14px] text-[#007A0C]">Lulus. Nomor sertifikat: <span className="font-semibold">{c.progress.certificate.code}</span></p>}
      </Panel>
      {c.modules.map((m, mi) => (
        <Panel key={m.id} title={`Modul ${mi + 1}: ${m.title}`}>
          <ModuleIntro guide={m.guide} />
          <ul className="space-y-2">
            {m.lessons.map((l) => (
              <li key={l.id} className="rounded-2xl border border-slate-200">
                <button type="button" onClick={() => setOpen(open === l.id ? "" : l.id)} aria-expanded={open === l.id}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left">
                  {l.done ? <CheckCircle2 className="w-5 h-5 text-[#00B512] shrink-0" aria-hidden="true" /> : <Circle className="w-5 h-5 text-slate-300 shrink-0" aria-hidden="true" />}
                  <span className="flex-1 font-semibold text-[#101828] text-[14.5px]">{l.title}</span>
                  <span className="text-[12.5px] text-slate-400">±{l.minutes} menit</span>
                </button>
                {open === l.id && (
                  <div className="px-4 pb-5 space-y-4 border-t border-slate-100 pt-4">
                    <LessonVideo url={l.video_url} />
                    <LessonBody body={l.body} />
                    {l.case && (
                      <div className="rounded-2xl bg-[#001DF3]/[0.05] border border-[#001DF3]/15 px-4 py-3">
                        <p className="text-[13px] font-bold text-[#001DF3]">{l.case.title || "Contoh kasus"}</p>
                        <p className="mt-1 text-[14px] text-slate-700 leading-relaxed">{l.case.text}</p>
                      </div>
                    )}
                    {(l.check || []).length > 0
                      ? <LessonCheck lesson={l} onPassed={() => { notify("Cek pemahaman lulus. Pelajaran selesai."); course.reload(); }} />
                      : !l.done && <Button size="sm" variant="green" loading={busy === l.id} onClick={() => complete(l.id)}>Saya sudah mempelajari ini</Button>}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <ModuleOutro guide={m.guide} meta={m.meta} />
          {renderAssessments && renderAssessments({ kind: "module", module: m, course: c, reload: course.reload })}
        </Panel>
      ))}
      {renderAssessments && renderAssessments({ kind: "final", course: c, reload: course.reload })}
    </div>
  );
}

function LearnTab({ renderAssessments }) {
  const [courseId, setCourseId] = useState("");
  if (courseId) return <CourseView id={courseId} onBack={() => setCourseId("")} renderAssessments={renderAssessments} />;
  return <CourseList onOpen={setCourseId} />;
}

/* --------------------------- Ujian & praktik (Tahap D) --------------------------- */
function useCountdown(until) {
  const [left, setLeft] = useState(() => Math.max(0, new Date(until).getTime() - Date.now()));
  useEffect(() => {
    const t = setInterval(() => setLeft(Math.max(0, new Date(until).getTime() - Date.now())), 1000);
    return () => clearInterval(t);
  }, [until]);
  return left;
}

// Answer box for calculation questions. Accepts "Rp 3.000.000" or "2,5"; sends a plain number.
function NumberAnswer({ id, unit, value, onChange }) {
  const [raw, setRaw] = useState(value == null ? "" : String(value));
  const parsed = parseIdNumber(raw);
  return (
    <div className="mt-2">
      <label htmlFor={`ans-${id}`} className="sr-only">Jawaban angka</label>
      <div className="flex items-center gap-2">
        {unit && <span className="text-[14px] font-semibold text-slate-500">{unit}</span>}
        <input id={`ans-${id}`} inputMode="decimal" autoComplete="off" value={raw}
          onChange={(e) => { setRaw(e.target.value); onChange(parseIdNumber(e.target.value)); }}
          className="h-11 w-full max-w-xs rounded-xl border border-slate-300 px-3 text-[15px] tabular-nums focus:border-[#001DF3] focus:outline-none" placeholder="Ketik hasil hitungan" />
      </div>
      {raw && parsed == null && <p className="mt-1 text-[12.5px] text-red-600">Angka belum terbaca. Contoh penulisan: 3.000.000 atau 2,5</p>}
      {parsed != null && <p className="mt-1 text-[12.5px] text-slate-500 tabular-nums">Terbaca: {parsed.toLocaleString("id-ID")}</p>}
    </div>
  );
}

function ExamRunner({ attempt, onClose }) {
  const notify = useNotify();
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const left = useCountdown(attempt.expires_at);
  const submitted = useRef(false);

  const submit = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true;
    setBusy(true);
    try {
      const { data } = await userApi.post(`/academy/attempts/${attempt.id}/submit`, { answers });
      setResult(data);
    } catch (e) {
      notify(errText(e), "error");
      submitted.current = false;
    }
    setBusy(false);
  }, [answers, attempt.id, notify]);

  useEffect(() => {
    if (left === 0 && !result) submit();
  }, [left, result, submit]);

  const mm = String(Math.floor(left / 60000)).padStart(2, "0");
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, "0");
  const answered = Object.keys(answers).length;

  if (result) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
        <p className={`text-[20px] font-bold ${result.passed ? "text-[#007A0C]" : "text-red-600"}`}>
          Nilai {result.score} · {result.passed ? "Lulus" : result.late ? "Waktu habis" : "Belum lulus"}
        </p>
        <p className="text-[14px] text-slate-600">{result.correct} dari {result.total} benar. Batas lulus {result.pass_score}.</p>
        {result.certificate && <p className="rounded-xl bg-[#00B512]/10 px-3.5 py-2.5 text-[14px] text-[#007A0C]">Selamat! Sertifikat terbit: {result.certificate.code}</p>}
        {!result.passed && result.remedial && result.remedial.length > 0 ? <RemedialPlan items={result.remedial} />
          : !result.passed && result.weak_modules.length > 0 && <p className="text-[14px] text-slate-700">Ulangi materi: {result.weak_modules.join(", ")}.</p>}
        {!result.passed && result.attempts_left != null && <p className="text-[13px] text-slate-500">Sisa percobaan: {result.attempts_left}{result.next_attempt_at ? ` · bisa mencoba lagi mulai ${fmtDateTime(result.next_attempt_at)}` : ""}</p>}
        {result.review.length > 0 && (
          <ul className="space-y-2">
            {result.review.map((r) => (
              <li key={r.question_id} className={`rounded-xl border px-3.5 py-2.5 text-[13.5px] ${r.correct ? "border-[#00B512]/30 bg-[#00B512]/5" : "border-red-200 bg-red-50"}`}>
                <p className="font-semibold text-slate-800">{r.correct ? "✓" : "✗"} {r.text}</p>
                {r.explain && <p className="mt-1 text-slate-600">Pembahasan: {r.explain}</p>}
              </li>
            ))}
          </ul>
        )}
        <Button size="sm" variant="outline" onClick={() => onClose(true)}>Tutup</Button>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-[#001DF3]/30 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <p className="font-bold text-[#101828]">{attempt.title}</p>
        <span className={`tabular-nums rounded-full px-3 py-1 text-[13px] font-semibold ${left < 60000 ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-700"}`} aria-live="polite">Sisa waktu {mm}:{ss}</span>
      </div>
      <p className="mb-4 text-[12.5px] text-slate-500">Kerjakan sendiri. AI Mentor tidak membantu menjawab soal ujian yang sedang berjalan. Jawaban terkirim otomatis saat waktu habis.</p>
      <ol className="space-y-5">
        {attempt.questions.map((q, i) => (
          <li key={q.id}>
            <fieldset>
              <legend className="text-[14.5px] font-semibold text-[#101828]">{i + 1}. {q.text}</legend>
              {q.type === "number" ? (
                <NumberAnswer id={q.id} unit={q.unit} value={answers[q.id]} onChange={(v) => setAnswers((a) => {
                  const next = { ...a };
                  if (v == null) delete next[q.id];
                  else next[q.id] = v;
                  return next;
                })} />
              ) : (
              <div className="mt-2 space-y-1.5">
                {q.options.map((o, oi) => (
                  <label key={oi} className={`flex gap-2.5 rounded-xl border px-3 py-2 text-[14px] cursor-pointer ${answers[q.id] === oi ? "border-[#001DF3] bg-[#001DF3]/[0.05]" : "border-slate-200 hover:border-slate-300"}`}>
                    <input type="radio" name={q.id} className="mt-1 accent-[#001DF3]" checked={answers[q.id] === oi} onChange={() => setAnswers((a) => ({ ...a, [q.id]: oi }))} />
                    <span>{o}</span>
                  </label>
                ))}
              </div>
              )}
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <span className="text-[13px] text-slate-500">{answered}/{attempt.questions.length} terjawab</span>
        <Button loading={busy} onClick={submit}>Kirim jawaban</Button>
      </div>
    </div>
  );
}

function QuizCard({ quiz, passScore, locked, lockedReason, onDone }) {
  const notify = useNotify();
  const [attempt, setAttempt] = useState(null);
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try {
      const { data } = await userApi.post(`/academy/quizzes/${quiz.id}/start`);
      setAttempt(data);
    } catch (e) {
      notify(errText(e), "error");
    }
    setBusy(false);
  };
  const passed = quiz.best != null && quiz.best >= passScore;
  if (attempt) return <div className="mt-4"><ExamRunner attempt={attempt} onClose={() => { setAttempt(null); onDone(); }} /></div>;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
      <div className="flex-1 min-w-[200px]">
        <p className="font-semibold text-[#101828] text-[14.5px]">{quiz.title}</p>
        <p className="text-[12.5px] text-slate-500">{quiz.question_count} soal · {quiz.time_limit_min} menit · lulus ≥ {passScore}{quiz.best != null ? ` · nilai terbaik ${quiz.best}` : ""}</p>
      </div>
      {passed ? <Badge tone="green">Lulus</Badge> : locked ? <span className="text-[12.5px] text-slate-500">{lockedReason}</span> : <Button size="sm" loading={busy} onClick={start}>{quiz.best != null ? "Ulangi" : "Mulai"}</Button>}
    </div>
  );
}

function PracticalCard({ course, onDone }) {
  const notify = useNotify();
  const p = course.practical;
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const detail = useAcademyFetch(`/academy/practicals/${p.id}`);
  const s = detail.data && detail.data.submission;
  const canSubmit = !!detail.data && (!s || s.status === "revision");
  const send = async () => {
    setBusy(true);
    try {
      await userApi.post(`/academy/practicals/${p.id}/submit`, { text, link });
      notify("Tugas terkirim. Penilai akan memeriksa dengan rubrik.");
      setText("");
      setLink("");
      detail.reload();
      onDone();
    } catch (e) {
      notify(errText(e), "error");
    }
    setBusy(false);
  };
  const attach = async (file) => {
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append("file", file);
      await userApi.post(`/academy/practicals/${p.id}/file`, fd);
      notify("Lampiran tersimpan");
      detail.reload();
    } catch (e) {
      notify(errText(e), "error");
    }
    if (fileRef.current) fileRef.current.value = "";
  };
  return (
    <Panel title={`Tugas praktik: ${p.title}`} desc="Dinilai penilai Huniaja dengan rubrik di bawah. Nilai lulus minimal sama dengan ujian.">
      <p className="text-[14.5px] text-slate-700 leading-relaxed whitespace-pre-line">{p.instructions}</p>
      <table className="mt-4 w-full text-[13.5px]">
        <thead><tr className="text-left text-slate-500"><th className="py-1.5 font-semibold">Kriteria penilaian</th><th className="py-1.5 font-semibold text-right">Maks</th></tr></thead>
        <tbody>
          {p.rubric.map((c) => (
            <tr key={c.key} className="border-t border-slate-100"><td className="py-1.5 text-slate-700">{c.label}</td><td className="py-1.5 text-right tabular-nums">{c.max}{s && s.scores ? ` · ${s.scores[c.key] ?? "-"}` : ""}</td></tr>
          ))}
        </tbody>
      </table>
      {s && (
        <div className="mt-4 rounded-2xl border border-slate-200 p-4 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={s.status === "passed" ? "green" : s.status === "revision" ? "red" : "amber"}>{s.status_label}</Badge>
            {s.score != null && <span className="text-[14px] font-semibold">Nilai {s.score}</span>}
            <span className="text-[12.5px] text-slate-500">Versi {s.version} · dikirim {fmtDateTime(s.submitted_at)}</span>
          </div>
          {s.feedback && <p className="text-[14px] text-slate-700">Umpan balik: {s.feedback}</p>}
          {s.status === "submitted" && (
            <div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => attach(e.target.files[0])} />
              <Button size="sm" variant="outline" icon={Upload} onClick={() => fileRef.current && fileRef.current.click()}>{s.file ? `Ganti lampiran (${s.file.filename})` : "Lampirkan file (opsional)"}</Button>
            </div>
          )}
        </div>
      )}
      {canSubmit && (
        <div className="mt-4 space-y-3">
          <Field label={s ? "Jawaban perbaikan" : "Jawaban Anda"} hint="Minimal 100 karakter. Tulis dengan kata-kata Anda sendiri.">
            <textarea className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[14px] leading-relaxed outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15" rows={8} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <Field label="Tautan pendukung (opsional, https)"><TextInput value={link} onChange={setLink} placeholder="https://…" /></Field>
          <Button loading={busy} disabled={text.trim().length < 100} onClick={send}>Kirim tugas</Button>
        </div>
      )}
    </Panel>
  );
}

function Assessments({ kind, module, course, reload }) {
  if (kind === "module") {
    if (!module.quiz) return null;
    const lessonsDone = module.lessons.every((l) => l.done);
    return <QuizCard quiz={module.quiz} passScore={course.pass_score} locked={!lessonsDone} lockedReason="Selesaikan semua pelajaran modul ini dulu" onDone={reload} />;
  }
  const steps = course.progress.steps;
  const ready = steps[0].done && steps[1].done;
  return (
    <>
      {course.final && (
        <Panel title="Ujian akhir" desc="Soal diacak dari bank soal. Kerjakan sendiri tanpa bantuan.">
          <QuizCard quiz={course.final} passScore={course.pass_score} locked={!ready} lockedReason="Selesaikan semua pelajaran dan kuis modul dulu" onDone={reload} />
        </Panel>
      )}
      {course.practical && <PracticalCard course={course} onDone={reload} />}
    </>
  );
}

function CertificatesTab() {
  const certs = useAcademyFetch("/academy/certificates");
  const history = useAcademyFetch("/academy/attempts");
  return (
    <div className="space-y-4">
      <Panel title="Sertifikat saya" desc="Siapa pun bisa mengecek keaslian sertifikat lewat nomornya di huniaja.com/sertifikat.">
        {certs.error ? <Empty title="Gagal memuat" desc={certs.error} /> : !certs.data ? <Loading /> : certs.data.length === 0 ? (
          <Empty title="Belum ada sertifikat" desc="Lulus semua syarat jenjang 1 (Starter atau Newbie) untuk mendapatkan sertifikat pertama." />
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {certs.data.map((c) => (
              <li key={c.code} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#001DF3]">Level {c.level}</span>
                  <Badge tone={c.status === "valid" ? "green" : "red"}>{c.status_label}</Badge>
                </div>
                <p className="mt-1 text-[17px] font-bold text-[#101828]">{c.course_name}</p>
                {c.curriculum_label && <p className="text-[12.5px] text-slate-500">{c.curriculum_label}</p>}
                <p className="mt-1 text-[13.5px] text-slate-600 tabular-nums">{c.code}</p>
                <p className="text-[12.5px] text-slate-500">Terbit {fmtDateTime(c.issued_at)} · ujian akhir {c.final_score} · praktik {c.practical_score}</p>
                <p className="mt-1 text-[12px] text-slate-500">{c.disclaimer || "Sertifikat internal Huniaja Mitra Academy. Bukan Sertifikat Kompetensi Kerja BNSP dan bukan lisensi broker properti."}</p>
                <a href={`/sertifikat/${c.code}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-[13px] font-semibold text-[#001DF3] underline">Halaman verifikasi</a>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Riwayat nilai">
        {!history.data ? <Loading /> : history.data.length === 0 ? <Empty title="Belum ada ujian" /> : (
          <ul className="divide-y divide-slate-100">
            {history.data.map((h) => (
              <li key={h.id} className="py-2.5 flex flex-wrap items-center gap-2 text-[14px]">
                <span className="flex-1 min-w-[200px] text-slate-700">{h.title}</span>
                <span className="tabular-nums font-semibold">{h.score}</span>
                <Badge tone={h.passed ? "green" : "red"}>{h.passed ? "Lulus" : h.status === "expired" ? "Waktu habis" : "Belum lulus"}</Badge>
                <span className="text-[12.5px] text-slate-400">{fmtDateTime(h.finished_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------ Komisi & level (Tahap E) ------------------------------ */
const COMMISSION_TONE = { estimated: "slate", pending_validation: "amber", approved: "blue", ready: "blue", paid: "green", held: "red", cancelled: "slate", clawback: "red" };
const TOTAL_CARDS = [
  ["estimated", "Estimasi", "Transaksi masih berjalan"],
  ["pending", "Menunggu validasi", "Transaksi selesai, dana developer belum diterima"],
  ["approved", "Disetujui", "Dana diterima Huniaja"],
  ["ready", "Siap dibayarkan", "Masuk jadwal pembayaran"],
  ["paid", "Sudah dibayarkan", "Sudah ditransfer"],
];

function CareerTab({ goTo }) {
  const career = useAcademyFetch("/affiliate/career");
  return <CareerLevel data={career.data} error={career.error} onOpenLearn={() => goTo("belajar")} onOpenCommission={() => goTo("komisi")} />;
}

function CommissionTab({ goTo }) {
  const me = useAcademyFetch("/affiliate/me");
  const list = useAcademyFetch("/affiliate/commissions");
  const [open, setOpen] = useState("");
  if (me.error) return <Panel><Empty title="Gagal memuat" desc={me.error} /></Panel>;
  if (!me.data) return <Loading />;
  const m = me.data;
  return (
    <div className="space-y-4">
      {!m.eligible && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
          Skema komisi mitra berlaku setelah Anda lulus jenjang 1 Academy (Starter atau Newbie). Komisi dari transaksi yang selesai sebelum lulus akan ditahan untuk pemeriksaan.
        </p>
      )}
      <Panel title={`Level mitra bulan ini: ${m.level.name} (${m.level.share_pct}%)`} desc={m.note}>
        <p className="text-[14px] text-slate-700">
          {m.month_count} transaksi selesai dan tervalidasi bulan {m.month}.
          {m.next_level ? ` ${m.next_level.need} transaksi lagi untuk naik ke ${m.next_level.name} (${m.next_level.share_pct}%).` : " Anda di level tertinggi."}
        </p>
        <Button size="sm" variant="outline" className="mt-3" onClick={() => goTo("karier")}>Lihat perjalanan level saya</Button>
        <p className="mt-3 text-[12.5px] text-slate-500">{m.disclaimer}</p>
      </Panel>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {TOTAL_CARDS.map(([k, label, hint]) => (
          <div key={k} className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-[12.5px] font-semibold text-slate-500">{label}</p>
            <p className="mt-1 text-[18px] font-extrabold text-[#101828] tabular-nums">{rupiah(m.totals[k].amount)}</p>
            <p className="text-[12px] text-slate-400">{m.totals[k].count} transaksi · {hint}</p>
          </div>
        ))}
      </div>
      {m.totals.held.count > 0 && <p className="text-[13.5px] text-red-700">{m.totals.held.count} komisi sedang ditahan untuk pemeriksaan. Lihat alasannya di daftar di bawah.</p>}
      <Panel title="Rincian komisi">
        {!list.data ? <Loading /> : list.data.length === 0 ? (
          <Empty title="Belum ada komisi" desc="Komisi muncul saat ada transaksi lewat Anda di proyek yang ikut program mitra." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {list.data.map((c) => (
              <li key={c.id} className="py-3">
                <button type="button" className="w-full flex flex-wrap items-center gap-2 text-left" onClick={() => setOpen(open === c.id ? "" : c.id)} aria-expanded={open === c.id}>
                  <span className="flex-1 min-w-[200px]">
                    <span className="block font-semibold text-[#101828] text-[14px]">{c.project_name} · {c.unit_code}</span>
                    <span className="block text-[12.5px] text-slate-500">{c.transaction_code} · level {c.level_name}{c.level_locked ? "" : " (sementara)"}</span>
                  </span>
                  <span className="tabular-nums font-bold">{rupiah(c.status === "paid" ? c.paid_amount : c.amount)}</span>
                  <Badge tone={COMMISSION_TONE[c.status]}>{c.status_label}</Badge>
                </button>
                {open === c.id && (
                  <div className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-[13.5px] space-y-1">
                    <p>Komisi developer {c.received ? "diterima" : "menurut perjanjian"}: <b>{rupiah(c.calc.gross)}</b></p>
                    <p>Dikurangi kewajiban/pajak: {rupiah(c.calc.obligations)} · biaya: {rupiah(c.calc.costs)}</p>
                    <p>Komisi bersih yang dibagi: <b>{rupiah(c.calc.net)}</b></p>
                    <p>Bagian Anda {c.calc.share_pct}%{c.calc.capped ? " (kena batas maksimal per transaksi)" : ""}: <b>{rupiah(c.calc.agent)}</b></p>
                    {c.hold_reasons.length > 0 && <p className="text-red-700">Alasan ditahan: {c.hold_reasons.join("; ")}</p>}
                    {c.clawback_amount > 0 && <p className="text-red-700">Ditarik kembali: {rupiah(c.clawback_amount)} ({c.clawback_status === "settled" ? "sudah diselesaikan" : "belum diselesaikan"})</p>}
                    <ul className="mt-2 text-[12.5px] text-slate-500">
                      {c.history.map((h, i) => <li key={i}>{fmtDateTime(h.at)} · {h.to_label}{h.note ? ` · ${h.note}` : ""}</li>)}
                    </ul>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function MarketingTab() {
  const notify = useNotify();
  const me = useAcademyFetch("/affiliate/me");
  if (!me.data) return me.error ? <Panel><Empty title="Gagal memuat" desc={me.error} /></Panel> : <Loading />;
  const code = me.data.agent_code;
  const linkOf = (p) => `${window.location.origin}${projectPath(p)}?ref=${code}`;
  const copy = async (text, msg) => {
    try {
      await navigator.clipboard.writeText(text);
      notify(msg || "Disalin");
    } catch (e) {
      notify("Tidak bisa menyalin otomatis. Salin manual dari kotak teks.", "error");
    }
  };
  const template = (p) => `Halo Kak, saya mitra Huniaja (bukan karyawan developer). Ada info rumah ${p.name} dari developer terverifikasi. Detail, harga resmi, dan dokumen bisa dicek di sini: ${linkOf(p)}\n\nPembayaran hanya lewat tagihan resmi Huniaja/developer, tidak lewat rekening pribadi saya. Keputusan KPR ada di bank; saya bantu siapkan dokumennya.`;
  return (
    <div className="space-y-4">
      <Panel title="Tautan referral Anda" desc={`Kode mitra ${code || "-"}. Kunjungan, prospek, dan booking dari tautan Anda tercatat atas nama Anda (berlaku 30 hari di perangkat calon pembeli).`}>
        <p className="text-[13.5px] text-slate-600">Kunjungan dari tautan: <b>{me.data.referral.clicks}</b> · Prospek dari tautan: <b>{me.data.referral.leads}</b></p>
      </Panel>
      {me.data.affiliate_projects.length === 0 ? (
        <Panel><Empty title="Belum ada proyek program mitra" desc="Proyek yang ikut skema komisi mitra akan muncul di sini." /></Panel>
      ) : (
        me.data.affiliate_projects.map((p) => {
          const url = linkOf(p);
          const text = template(p);
          return (
            <Panel key={p.id} title={p.name}>
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <code className="flex-1 truncate text-[12.5px] text-slate-600">{url}</code>
                <Button size="sm" variant="outline" onClick={() => copy(url, "Tautan disalin")}>Salin tautan</Button>
              </div>
              <Field label="Contoh pesan (boleh diubah, tetap jujur)" className="mt-4">
                <textarea readOnly rows={5} value={text} className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-[13.5px] leading-relaxed" />
              </Field>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => copy(text, "Pesan disalin")}>Salin pesan</Button>
                <a className="h-9 px-3.5 rounded-full bg-[#25D366] text-white text-[13px] font-bold inline-flex items-center" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">Bagikan ke WhatsApp</a>
                <a className="h-9 px-3.5 rounded-full border border-slate-300 text-[13px] font-bold inline-flex items-center" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Facebook</a>
                <a className="h-9 px-3.5 rounded-full border border-slate-300 text-[13px] font-bold inline-flex items-center" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(p.name)}`} target="_blank" rel="noopener noreferrer">Telegram</a>
                {typeof navigator !== "undefined" && navigator.share && <Button size="sm" variant="outline" onClick={() => navigator.share({ title: p.name, text, url }).catch(() => {})}>Bagikan…</Button>}
                <a className="h-9 px-3.5 rounded-full border border-slate-300 text-[13px] font-bold inline-flex items-center" href={projectPath(p)} target="_blank" rel="noopener noreferrer">Lihat katalog proyek</a>
              </div>
            </Panel>
          );
        })
      )}
      <p className="text-[12.5px] text-slate-500">Jangan menjanjikan penghasilan, harga di bawah harga resmi, atau KPR pasti disetujui. Jangan menyebarkan data pribadi calon pembeli.</p>
    </div>
  );
}

/* --------------------------- Reward & peringkat (Tahap F) --------------------------- */
const thisMonthWib = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 7);

export function Leaderboard({ fetcher }) {
  const [f, setF] = useState({ board: "top10", period: thisMonthWib(), level: "", project: "" });
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setError("");
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    fetcher(`/affiliate/leaderboard?${qs}`).then((d) => live && setData(d)).catch((e) => live && setError(errText(e)));
    return () => { live = false; };
  }, [f, fetcher]);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const valueLabel = (r) => {
    if (f.board === "top_revenue") return rupiah(r.revenue);
    if (f.board === "consistent") return `${r.streak} bulan`;
    if (f.board === "growth") return `+${r.value}`;
    if (f.board === "affiliate") return `${r.value} via referral`;
    return `${r.sales} transaksi`;
  };
  return (
    <Panel title="Peringkat mitra" desc={data ? data.note : ""}>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-4">
        <Select value={f.board} onChange={set("board")} options={Object.entries((data && data.boards) || { top10: "Top 10 Mitra" }).map(([value, label]) => ({ value, label }))} />
        <input type="month" aria-label="Bulan" value={f.period.length === 7 ? f.period : ""} onChange={(e) => set("period")(e.target.value || thisMonthWib())} className="h-11 rounded-xl border border-slate-300 bg-white px-3 text-[14px]" />
        <Select value={f.level} onChange={set("level")} options={[{ value: "", label: "Semua level" }, ...((data && data.levels) || []).map((l) => ({ value: l.key, label: l.name }))]} />
        <Select value={f.project} onChange={set("project")} options={[{ value: "", label: "Semua proyek" }, ...((data && data.projects) || []).map((p) => ({ value: p.id, label: p.name }))]} />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <Button size="sm" variant={f.period.length === 4 ? "outline" : "ghost"} onClick={() => set("period")(f.period.length === 4 ? thisMonthWib() : f.period.slice(0, 4))}>{f.period.length === 4 ? `Tahun ${f.period} · ganti ke bulanan` : `Lihat setahun (${f.period.slice(0, 4)})`}</Button>
      </div>
      {error ? <Empty title="Gagal memuat" desc={error} /> : !data ? <Loading /> : data.rows.length === 0 ? (
        <Empty title="Belum ada data tervalidasi" desc="Peringkat muncul setelah ada transaksi selesai yang komisinya divalidasi." />
      ) : (
        <ol className="divide-y divide-slate-100">
          {data.rows.map((r) => (
            <li key={r.rank} className={`flex items-center gap-3 py-2.5 ${r.me ? "bg-[#001DF3]/[0.05] -mx-2 px-2 rounded-xl" : ""}`}>
              <span className="w-8 text-center text-[16px] font-extrabold text-slate-400 tabular-nums">{r.rank}</span>
              <span className="flex-1 font-semibold text-[#101828]">{r.name}{r.me ? " (Anda)" : ""}</span>
              {r.level_name && <Badge>{r.level_name}</Badge>}
              <span className="tabular-nums text-[14px] font-semibold">{valueLabel(r)}</span>
            </li>
          ))}
        </ol>
      )}
      {data && data.me && data.me.rank > 10 && <p className="mt-3 text-[13.5px] text-slate-600">Posisi Anda: #{data.me.rank} dari {data.total_ranked}.</p>}
    </Panel>
  );
}

const agentFetch = (path) => userApi.get(path).then((r) => r.data);

function RewardsTab() {
  const rewards = useAcademyFetch("/affiliate/rewards");
  const ach = useAcademyFetch("/affiliate/achievements");
  return (
    <div className="space-y-4">
      <Leaderboard fetcher={agentFetch} />
      <Panel title="Pencapaian">
        {!ach.data ? <Loading /> : (
          <ul className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {ach.data.map((a) => (
              <li key={a.key} className={`rounded-2xl border p-4 ${a.earned ? "border-[#00B512]/40 bg-[#00B512]/5" : "border-slate-200 opacity-60"}`}>
                <Award className={`w-6 h-6 ${a.earned ? "text-[#00B512]" : "text-slate-300"}`} aria-hidden="true" />
                <p className="mt-2 font-bold text-[#101828] text-[14.5px]">{a.title}</p>
                <p className="text-[12.5px] text-slate-500">{a.desc}</p>
                {a.earned && <p className="mt-1 text-[12px] text-[#007A0C]">Diraih {fmtDateTime(a.awarded_at)}</p>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel title="Program reward" desc={rewards.data ? rewards.data.note : ""}>
        {!rewards.data ? <Loading /> : (
          <>
            {rewards.data.mine.length > 0 && (
              <ul className="mb-4 space-y-2">
                {rewards.data.mine.map((c) => (
                  <li key={c.id} className="rounded-xl border border-[#00B512]/30 bg-[#00B512]/5 px-4 py-3 text-[14px]">
                    <b>{c.reward_name}</b> ({c.period}) · peringkat {c.rank} · {c.reward_form} senilai {rupiah(c.value)} · <Badge tone={c.status === "paid" ? "green" : "blue"}>{c.status_label}</Badge>
                  </li>
                ))}
              </ul>
            )}
            {rewards.data.programs.length === 0 ? <Empty title="Belum ada program reward" /> : (
              <ul className="divide-y divide-slate-100">
                {rewards.data.programs.map((p) => (
                  <li key={p.id} className="py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex-1 font-semibold text-[#101828]">{p.name} · {p.period}</span>
                      <Badge>{p.status_label}</Badge>
                    </div>
                    <p className="mt-1 text-[13.5px] text-slate-600">{p.criteria}</p>
                    <p className="text-[12.5px] text-slate-500">Hadiah: {p.reward_form} · maks. {p.max_winners} pemenang</p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------ AI Mentor (Tahap G) ------------------------------ */
const MENTOR_EXAMPLES = ["Apa beda SHM dan HGB?", "Bagaimana menjelaskan proses KPR ke calon pembeli?", "Bagaimana cara follow up prospek tanpa memaksa?"];

function MentorTab() {
  const status = useAcademyFetch("/academy/mentor/status");
  const courses = useAcademyFetch("/academy/courses");
  const [courseId, setCourseId] = useState("lvl1");
  const [chat, setChat] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);
  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ block: "nearest" });
  }, [chat]);
  const ask = async (q) => {
    const message = (q || text).trim();
    if (!message || busy) return;
    setBusy(true);
    setError("");
    setText("");
    const history = chat.map((m) => ({ role: m.role, content: m.content }));
    setChat((c) => [...c, { role: "user", content: message }]);
    try {
      const { data } = await userApi.post("/academy/mentor", { message, course_id: courseId, history });
      setChat((c) => [...c, { role: "assistant", content: data.answer, blocked: data.blocked }]);
    } catch (e) {
      setError(errText(e));
      setChat((c) => c.slice(0, -1));
      setText(message);
    }
    setBusy(false);
  };
  if (!status.data) return status.error ? <Panel><Empty title="Gagal memuat" desc={status.error} /></Panel> : <Loading />;
  if (!status.data.enabled || !status.data.configured) {
    return <Panel><Empty title="AI Mentor belum aktif" desc="Fitur ini akan tersedia setelah diaktifkan tim Huniaja. Sementara itu, pelajari materi di tab Belajar." /></Panel>;
  }
  const open = ((courses.data && courses.data.courses) || []).filter((c) => c.unlocked);
  return (
    <Panel title="AI Mentor" desc="Tanya konsep materi, cara melayani calon pembeli dengan jujur, atau istilah properti. AI Mentor tidak menjawab soal ujian, tidak mengarang data proyek, dan tidak menjanjikan penghasilan."
      actions={open.length > 0 ? <Select value={courseId} onChange={setCourseId} options={open.map((c) => ({ value: c.id, label: `Jenjang ${c.level} · ${c.name}` }))} /> : null}>
      <div className="min-h-[220px] max-h-[460px] overflow-y-auto space-y-3 rounded-2xl bg-slate-50 p-4" aria-live="polite">
        {chat.length === 0 && (
          <div className="space-y-2">
            <p className="text-[13.5px] text-slate-500">Contoh pertanyaan:</p>
            {MENTOR_EXAMPLES.map((q) => <button key={q} type="button" onClick={() => ask(q)} className="block text-left text-[14px] text-[#001DF3] underline">{q}</button>)}
          </div>
        )}
        {chat.map((m, i) => (
          <div key={i} className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-[14px] leading-relaxed whitespace-pre-line ${m.role === "user" ? "ml-auto bg-[#001DF3] text-white" : m.blocked ? "bg-amber-50 border border-amber-200 text-amber-900" : "bg-white border border-slate-200 text-slate-800"}`}>
            {m.content}
          </div>
        ))}
        {busy && <p className="text-[13px] text-slate-500">AI Mentor sedang menulis…</p>}
        <div ref={endRef} />
      </div>
      {error && <p className="mt-2 text-[13.5px] text-red-600">{error}</p>}
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(); }}>
        <label htmlFor="mentor-q" className="sr-only">Pertanyaan untuk AI Mentor</label>
        <input id="mentor-q" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} placeholder="Tulis pertanyaan…" className="flex-1 h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[14px] outline-none focus:border-[#001DF3]" />
        <Button type="submit" loading={busy} disabled={!text.trim()}>Kirim</Button>
      </form>
      <p className="mt-2 text-[12px] text-slate-400">AI Mentor bisa keliru. Untuk harga, legalitas, dan spesifikasi proyek, selalu cek sumber resmi. Percakapan disimpan untuk menjaga kualitas dan keamanan.</p>
    </Panel>
  );
}

/* --------------------------- Misi kontribusi --------------------------- */
const MISSION_TONE = { open: "slate", submitted: "blue", revise: "amber", approved: "green", rejected: "red" };

function MissionCard({ m, rules, onSent }) {
  const notify = useNotify();
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await userApi.post(`/academy/missions/${m.id}/submit`, { proof_text: text, proof_link: link });
      notify("Bukti terkirim. Tim Huniaja akan memvalidasinya.");
      setText(""); setLink(""); setShowForm(false);
      onSent();
    } catch (e) {
      notify(errText(e), "error");
    }
    setBusy(false);
  };
  return (
    <Panel title={m.title} desc={`Jenjang ${m.level} · ${m.course_name}`} actions={<Badge tone={MISSION_TONE[m.status] || "slate"}>{m.status_label}</Badge>}>
      <div className="space-y-3 text-[14px] text-slate-700 leading-relaxed">
        <p><span className="font-semibold text-[#101828]">Tujuan: </span>{m.goal}</p>
        <div>
          <p className="font-semibold text-[#101828]">Langkah</p>
          <ol className="mt-1 list-decimal pl-5 space-y-1">{m.instructions.map((x, i) => <li key={i}>{x}</li>)}</ol>
        </div>
        <div>
          <p className="font-semibold text-[#101828]">Dianggap berhasil bila</p>
          <ul className="mt-1 list-disc pl-5 space-y-1">{m.success.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
        <p><span className="font-semibold text-[#101828]">Bukti: </span>{m.proof.hint}</p>
        <ul className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[13px] text-amber-900 space-y-0.5">{m.limits.map((x, i) => <li key={i}>{x}</li>)}</ul>
      </div>
      {!m.unlocked && <p className="mt-3 text-[13px] text-slate-500">Terbuka setelah Anda lulus jenjang sebelumnya.</p>}
      {m.unlocked && m.can_submit && !showForm && (
        <div className="mt-4"><Button size="sm" onClick={() => setShowForm(true)}>{m.submissions.length ? "Kirim perbaikan" : "Kirim bukti"}</Button></div>
      )}
      {m.unlocked && m.can_submit && showForm && (
        <div className="mt-4 space-y-3">
          <Field label="Hasil kerja Anda" hint={`Minimal ${rules.min_proof} karakter. Jangan cantumkan nomor HP, email, atau NIK siapa pun.`}>
            <TextArea rows={7} value={text} onChange={setText} maxLength={4000} />
          </Field>
          {m.proof.link !== "none" && (
            <Field label={m.proof.link === "required" ? "Tautan bukti (wajib)" : "Tautan bukti (boleh dikosongkan)"} hint="Alamat https, misalnya halaman proyek di katalog Huniaja atau dokumen resmi.">
              <TextInput value={link} onChange={setLink} inputMode="url" placeholder="https://" />
            </Field>
          )}
          <div className="flex gap-2">
            <Button size="sm" loading={busy} disabled={text.trim().length < rules.min_proof} onClick={send}>Kirim untuk divalidasi</Button>
            <Button size="sm" variant="ghost" onClick={() => setShowForm(false)}>Batal</Button>
          </div>
        </div>
      )}
      {m.submissions.length > 0 && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <p className="text-[13px] font-bold text-[#101828]">Riwayat</p>
          <ul className="mt-2 space-y-3">
            {m.submissions.map((s) => (
              <li key={s.id} className="rounded-xl border border-slate-200 px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-slate-700">Percobaan {s.attempt} · {fmtDateTime(s.created_at)}</span>
                  <Badge tone={MISSION_TONE[s.status] || "slate"}>{s.status_label}</Badge>
                </div>
                {s.feedback && <p className="mt-1.5 text-[13.5px] text-slate-700"><span className="font-semibold">Umpan balik {s.reviewed_by}: </span>{s.feedback}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}

function MissionsTab() {
  const list = useAcademyFetch("/academy/missions");
  if (list.error) return <Panel><Empty title="Misi belum bisa dimuat" desc={list.error} /></Panel>;
  if (!list.data) return <Loading />;
  const { missions, rules, note } = list.data;
  return (
    <div className="space-y-4">
      <p className="rounded-2xl bg-[#001DF3]/[0.05] border border-[#001DF3]/15 px-4 py-3 text-[13.5px] text-slate-700 flex gap-2"><Info className="w-4 h-4 text-[#001DF3] shrink-0 mt-0.5" aria-hidden="true" />{note}</p>
      {!missions.length
        ? <Panel><Empty title="Belum ada misi" desc="Misi muncul bersama jenjang Academy kurikulum 2026 saat jenjang itu dirilis." /></Panel>
        : missions.map((m) => <MissionCard key={m.id} m={m} rules={rules} onSent={list.reload} />)}
    </div>
  );
}

/* Tab Academy (audit menu 1 Jan 2027, owner: "menunya berantakan"): 5 tab utama terlihat, sisanya di "Lainnya".
   Level menjadi tab pertama karena jalur karier adalah inti halaman ini.
   AI Mentor hanya muncul bila server menyatakan aktif dan terkonfigurasi (AI sedang OFF), jadi tidak ada tab mati. */
const TABS = [
{ id: "karier", label: "Level", Icon: TrendingUp },
{ id: "belajar", label: "Belajar", Icon: BookOpen },
{ id: "misi", label: "Misi", Icon: Target },
{ id: "sertifikat", label: "Sertifikat", Icon: Award },
{ id: "reward", label: "Peringkat", Icon: Trophy },
];
const MORE_TABS = [
{ id: "status", label: "Profil mitra", Icon: ShieldCheck },
{ id: "komisi", label: "Aturan komisi", Icon: Wallet },
{ id: "pemasaran", label: "Link referral", Icon: Share2 },
{ id: "mentor", label: "AI Mentor", Icon: MessageCircle, needsMentor: true },
];

// Menu "Lainnya": tombol tab + daftar kecil di bawahnya. Tab aktif dari daftar ini menampilkan namanya di tombol.
function MoreTabs({ items, tab, onPick }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => wrap.current && !wrap.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("touchstart", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("touchstart", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = items.find((t) => t.id === tab);
  return (
    <div ref={wrap} className="relative shrink-0">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)} data-testid="academy-more"
        className={`relative h-11 px-3 inline-flex items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap transition ${current ? "text-[#0019FF]" : "text-slate-500 hover:text-[#101828]"}`}>
        {current ? <current.Icon className="w-4 h-4" aria-hidden="true" /> : null}
        {current ? current.label : "Lainnya"}
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        <span aria-hidden="true" className={`absolute inset-x-2 -bottom-px h-[3px] rounded-full transition-opacity ${current ? "bg-[#0019FF] opacity-100" : "opacity-0"}`} />
      </button>
      {open && (
        <div role="menu" aria-label="Bagian Academy lainnya" className="absolute right-0 top-full mt-1.5 z-30 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_18px_40px_-20px_rgba(16,24,40,0.45)]">
          {items.map(({ id, label, Icon }) => (
            <button key={id} type="button" role="menuitemradio" aria-checked={tab === id} onClick={() => { setOpen(false); onPick(id); }}
              className={`w-full h-10 px-3 rounded-xl flex items-center gap-2.5 text-[13.5px] font-semibold text-left transition ${tab === id ? "bg-[#001DF3]/[0.08] text-[#001DF3]" : "text-slate-700 hover:bg-slate-50"}`}>
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />{label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AcademySection({ initialTab = "" }) {
  const me = useAcademyFetch("/academy/me");
  const mentor = useAcademyFetch("/academy/mentor/status");
  const mentorOn = !!(mentor.data && mentor.data.enabled && mentor.data.configured);
  const more = MORE_TABS.filter((t) => !t.needsMentor || mentorOn);
  const known = [...TABS, ...MORE_TABS].some((t) => t.id === initialTab);
  const [tab, setTab] = useState(known ? initialTab : "karier");
  if (me.error) return <Panel><Empty title="Academy belum bisa dibuka" desc={me.error} action={<Button variant="outline" onClick={me.reload}>Coba lagi</Button>} /></Panel>;
  if (!me.data) return <Loading />;
  const goTo = (id) => {
    setTab(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return (
    <div>
      <style>{FLOW_CSS}</style>
      <PageHeader title="Huniaja Mitra Academy" desc="Belajar dari nol, ikut ujian dan praktik, lalu bangun karier sebagai mitra Huniaja." />
      <div className="relative mb-5 -mx-4 md:mx-0">
      <div className="flex items-end gap-1 px-4 md:px-0 border-b border-slate-200">
      <div role="tablist" aria-label="Bagian Academy" className="flex flex-1 min-w-0 gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {TABS.map(({ id, label, Icon }) => (
      <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
      className={`relative h-11 px-3 inline-flex items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap transition ${tab === id ? "text-[#0019FF]" : "text-slate-500 hover:text-[#101828]"}`}>
      <Icon className="w-4 h-4" aria-hidden="true" />{label}
      <span aria-hidden="true" className={`absolute inset-x-2 -bottom-px h-[3px] rounded-full transition-opacity ${tab === id ? "bg-[#0019FF] opacity-100" : "opacity-0"}`} />
      </button>
      ))}
      </div>
      <MoreTabs items={more} tab={tab} onPick={setTab} />
      </div>
      </div>
      {tab === "status" && <ProfileTab me={me.data} onSaved={me.reload} />}
      {tab === "belajar" && <LearnTab renderAssessments={(p) => <Assessments {...p} />} />}
      {tab === "misi" && <MissionsTab />}
      {tab === "sertifikat" && <CertificatesTab />}
      {tab === "karier" && <CareerTab goTo={goTo} />}
      {tab === "komisi" && <CommissionTab goTo={goTo} />}
      {tab === "pemasaran" && <MarketingTab />}
      {tab === "reward" && <RewardsTab />}
      {tab === "mentor" && <MentorTab />}
    </div>
  );
}

export default AcademySection;
