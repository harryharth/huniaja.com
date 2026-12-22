import React, { useState } from "react";
import { BookOpen, Lightbulb, AlertTriangle, Target, ListChecks, Library, MessagesSquare, Sparkles } from "lucide-react";
import { Button } from "../../pages/admin/dashboard/ui";

/* Modul format kurikulum 2026 (15 bagian tetap). Bagian pembuka tampil sebelum pelajaran,
   bagian penutup sesudahnya. Hanya dirender bila modul punya `guide` dari server;
   modul format lama tetap tampil seperti sebelumnya. */

function Block({ icon: Icon, title, children, tone = "slate" }) {
  const tones = {
    slate: "border-slate-200 bg-white",
    blue: "border-[#001DF3]/15 bg-[#001DF3]/[0.04]",
    amber: "border-amber-200 bg-amber-50",
    green: "border-[#00B512]/25 bg-[#00B512]/[0.05]",
  };
  return (
    <section className={`rounded-2xl border px-4 py-3.5 ${tones[tone]}`}>
      <h4 className="flex items-center gap-2 text-[14px] font-bold text-[#101828]">{Icon && <Icon className="w-4 h-4 text-[#001DF3]" aria-hidden="true" />}{title}</h4>
      <div className="mt-2 text-[14px] leading-relaxed text-slate-700">{children}</div>
    </section>
  );
}

const Paras = ({ text }) => String(text || "").split(/\n+/).filter(Boolean).map((p, i) => <p key={i} className={i ? "mt-2" : ""}>{p}</p>);
const Bullets = ({ items }) => <ul className="list-disc pl-5 space-y-1">{(items || []).map((x) => <li key={x}>{x}</li>)}</ul>;

export function ModuleIntro({ guide }) {
  if (!guide) return null;
  return (
    <div className="space-y-3 mb-4">
      {guide.learn && guide.learn.length > 0 && <Block icon={Target} title="Apa yang akan dipelajari" tone="blue"><Bullets items={guide.learn} /></Block>}
      {guide.why && <Block icon={Lightbulb} title="Mengapa ini penting"><Paras text={guide.why} /></Block>}
      {guide.story && <Block icon={BookOpen} title="Cerita pembuka"><Paras text={guide.story} /></Block>}
      <p className="text-[12.5px] font-semibold uppercase tracking-wide text-slate-400">Penjelasan dari nol</p>
    </div>
  );
}

function Exercise({ exercise }) {
  const [show, setShow] = useState(false);
  return (
    <Block icon={ListChecks} title="Latihan mandiri">
      <Paras text={exercise.instructions} />
      {exercise.answer && (
        <div className="mt-3">
          {show ? (
            <div className="rounded-xl bg-slate-50 px-3.5 py-2.5"><p className="text-[12.5px] font-semibold text-slate-500">Pembahasan</p><Paras text={exercise.answer} /></div>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setShow(true)}>Saya sudah mencoba, lihat pembahasan</Button>
          )}
        </div>
      )}
    </Block>
  );
}

export function ModuleOutro({ guide, meta }) {
  if (!guide) return null;
  return (
    <div className="space-y-3 mt-4">
      {guide.terms && guide.terms.length > 0 && (
        <Block icon={Library} title="Istilah penting">
          <dl className="grid sm:grid-cols-2 gap-x-5 gap-y-2">
            {guide.terms.map((t) => <div key={t.term}><dt className="font-semibold text-[#101828]">{t.term}</dt><dd className="text-slate-600">{t.meaning}</dd></div>)}
          </dl>
        </Block>
      )}
      {guide.simple_example && <Block icon={Sparkles} title="Contoh sederhana"><Paras text={guide.simple_example} /></Block>}
      {guide.real_case && <Block icon={BookOpen} title={`Contoh kasus nyata${guide.real_case.title ? `: ${guide.real_case.title}` : ""}`} tone="blue"><Paras text={guide.real_case.text} /></Block>}
      {guide.mistakes && guide.mistakes.length > 0 && <Block icon={AlertTriangle} title="Kesalahan yang sering dilakukan pemula" tone="amber"><Bullets items={guide.mistakes} /></Block>}
      {guide.pro_tips && guide.pro_tips.length > 0 && <Block icon={Lightbulb} title="Tips profesional" tone="green"><Bullets items={guide.pro_tips} /></Block>}
      {guide.exercise && <Exercise exercise={guide.exercise} />}
      {guide.case_study && (
        <Block icon={MessagesSquare} title={`Studi kasus${guide.case_study.title ? `: ${guide.case_study.title}` : ""}`}>
          <Paras text={guide.case_study.text} />
          {guide.case_study.questions && guide.case_study.questions.length > 0 && (
            <div className="mt-2"><p className="font-semibold text-[#101828]">Pertanyaan untuk Anda pikirkan:</p><Bullets items={guide.case_study.questions} /></div>
          )}
        </Block>
      )}
      {guide.summary && guide.summary.length > 0 && <Block icon={ListChecks} title="Ringkasan" tone="blue"><Bullets items={guide.summary} /></Block>}
      {guide.references && guide.references.length > 0 && (
        <Block icon={Library} title="Referensi terpercaya">
          <ul className="space-y-1.5">
            {guide.references.map((r) => (
              <li key={r.title + r.url}>
                {r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#001DF3] underline">{r.title}</a> : <span className="font-semibold">{r.title}</span>}
                <span className="text-slate-500">{r.publisher ? ` · ${r.publisher}` : ""}{r.checked_at ? ` · dicek ${r.checked_at}` : ""}</span>
                {r.note && <p className="text-[13px] text-slate-500">{r.note}</p>}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12.5px] text-slate-500">Aturan dan angka dapat berubah. Selalu cek ketentuan terbaru di sumber resmi sebelum menyampaikannya ke pembeli.</p>
        </Block>
      )}
      {meta && (
        <p className="text-[12px] text-slate-400">
          Versi materi {meta.version}{meta.updated_at ? ` · diperbarui ${meta.updated_at}` : ""}{meta.owner ? ` · penanggung jawab: ${meta.owner}` : ""}
          {meta.reviewers && meta.reviewers.length ? ` · ditinjau: ${meta.reviewers.join(", ")}` : ""}
        </p>
      )}
    </div>
  );
}

// Plan shown after a failed quiz/exam: modules ordered from weakest, lessons to repeat.
export function RemedialPlan({ items }) {
  if (!items || !items.length) return null;
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5">
      <p className="text-[14px] font-bold text-[#101828]">Rencana belajar ulang</p>
      <ol className="mt-2 space-y-3">
        {items.map((m) => (
          <li key={m.module_id} className="text-[13.5px] text-slate-700">
            <p className="font-semibold text-[#101828]">{m.title} <span className="font-normal text-slate-500">· dikuasai {m.mastery}% ({m.total - m.wrong} dari {m.total} benar)</span></p>
            <div className="mt-1 h-1.5 rounded-full bg-white overflow-hidden" aria-hidden="true"><div className="h-full rounded-full bg-amber-400" style={{ width: `${m.mastery}%` }} /></div>
            <p className="mt-1">{m.advice}</p>
            {m.lessons.length > 0 && <p className="mt-0.5 text-slate-500">Pelajaran untuk diulang: {m.lessons.map((l) => l.title).join(", ")}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

// Indonesian number input: "Rp 3.000.000" or "2,5" → 3000000 / 2.5. Returns null when unreadable.
export function parseIdNumber(raw) {
  let s = String(raw || "").replace(/rp/gi, "").replace(/\s/g, "");
  if (!s) return null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /,\d+$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null;
}
