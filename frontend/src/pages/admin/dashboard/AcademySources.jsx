import React, { useCallback, useEffect, useState } from "react";
import { adminApi } from "../adminApi";
import { Badge, Button, Empty, Field, Loading, Panel, TextInput, useNotify, errMsg } from "./ui";

/* Education Source & Update Center (kurikulum 2026, Tahap 0).
   Per modul: format, versi, penanggung jawab, jadwal review, referensi resmi, dan apa yang
   masih kurang sebelum boleh dirilis. Jenjang format baru dirilis dari sini setelah lengkap. */

const STATE_TONE = { missing: "slate", overdue: "red", soon: "amber", ok: "green" };
const EMPTY_REF = { title: "", publisher: "", url: "", checked_at: "", note: "" };

function useSources() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => adminApi.get("/admin/academy/sources").then(({ data: d }) => setData(d)).catch((e) => setError(errMsg(e))), []);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, reload: load };
}

function SourceEditor({ module, onDone }) {
  const notify = useNotify();
  const meta = module.meta || {};
  const [f, setF] = useState({ owner: meta.owner || "", reviewers: (meta.reviewers || []).join(", "), review_due: meta.review_due || "" });
  const [refs, setRefs] = useState(module.references.length ? module.references.map((r) => ({ ...EMPTY_REF, ...r })) : [{ ...EMPTY_REF }]);
  const [busy, setBusy] = useState(false);
  const setRef = (i, k) => (v) => setRefs(refs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const save = async () => {
    setBusy(true);
    try {
      await adminApi.put(`/admin/academy/modules/${module.id}`, {
        meta: { owner: f.owner, reviewers: f.reviewers.split(",").map((x) => x.trim()).filter(Boolean), review_due: f.review_due },
        references: refs.filter((r) => r.title.trim()),
      });
      notify("Sumber dan jadwal review tersimpan. Versi modul naik.");
      onDone();
    } catch (e) {
      notify(errMsg(e), "error");
    }
    setBusy(false);
  };
  return (
    <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Penanggung jawab"><TextInput value={f.owner} onChange={(v) => setF({ ...f, owner: v })} placeholder="Tim Academy Huniaja" /></Field>
        <Field label="Peninjau (pisahkan koma)"><TextInput value={f.reviewers} onChange={(v) => setF({ ...f, reviewers: v })} placeholder="Notaris/PPAT, Pilar Legal" /></Field>
        <Field label="Jadwal review (YYYY-MM-DD)"><TextInput value={f.review_due} onChange={(v) => setF({ ...f, review_due: v })} placeholder="2027-06-30" /></Field>
      </div>
      <p className="text-[13px] font-semibold text-[#101828]">Referensi resmi</p>
      {refs.map((r, i) => (
        <div key={i} className="grid sm:grid-cols-[2fr_1fr_2fr_1fr_auto] gap-2 items-end">
          <Field label="Judul"><TextInput value={r.title} onChange={setRef(i, "title")} placeholder="Nama peraturan / dokumen" /></Field>
          <Field label="Penerbit"><TextInput value={r.publisher} onChange={setRef(i, "publisher")} placeholder="ATR/BPN, OJK…" /></Field>
          <Field label="Tautan (https)"><TextInput value={r.url} onChange={setRef(i, "url")} placeholder="https://…" /></Field>
          <Field label="Dicek"><TextInput value={r.checked_at} onChange={setRef(i, "checked_at")} placeholder="2026-12-22" /></Field>
          <Button size="sm" variant="ghost" onClick={() => setRefs(refs.filter((_, j) => j !== i))} aria-label="Hapus referensi">Hapus</Button>
        </div>
      ))}
      <div className="flex flex-wrap gap-2 justify-between">
        <Button size="sm" variant="outline" onClick={() => setRefs([...refs, { ...EMPTY_REF }])}>+ Referensi</Button>
        <div className="flex gap-2"><Button size="sm" variant="ghost" onClick={onDone}>Batal</Button><Button size="sm" loading={busy} onClick={save}>Simpan</Button></div>
      </div>
    </div>
  );
}

export default function AcademySourcesTab() {
  const notify = useNotify();
  const src = useSources();
  const [edit, setEdit] = useState("");
  const [open, setOpen] = useState("");
  if (src.error) return <Panel><Empty title="Gagal memuat" desc={src.error} /></Panel>;
  if (!src.data) return <Loading />;
  const { summary, courses, rules } = src.data;
  const publish = async (c, published) => {
    try {
      await adminApi.post(`/admin/academy/courses/${c.id}/publish`, { published });
      notify(published ? "Jenjang dirilis ke mitra" : "Jenjang ditarik dari mitra");
      src.reload();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  return (
    <div className="space-y-4">
      <Panel title="Sumber & pembaruan materi" desc="Setiap materi wajib punya referensi resmi, versi, penanggung jawab, dan jadwal review.">
        <div className="flex flex-wrap gap-2">
          <Badge tone="blue">{summary.complete} dari {summary.modules} modul lengkap (15 bagian)</Badge>
          <Badge tone={summary.without_sources ? "amber" : "green"}>{summary.without_sources} modul tanpa referensi resmi</Badge>
          <Badge tone={summary.overdue ? "red" : "slate"}>{summary.overdue} lewat jadwal review</Badge>
          <Badge tone={summary.soon ? "amber" : "slate"}>{summary.soon} review ≤ 30 hari</Badge>
        </div>
        <ul className="mt-3 list-disc pl-5 space-y-1 text-[13px] text-slate-600">{rules.map((r) => <li key={r}>{r}</li>)}</ul>
      </Panel>
      {courses.map((c) => (
        <Panel key={c.id} title={`Level ${c.level} · ${c.name}`}
          desc={`${c.format === "v2" ? "Kurikulum baru (15 bagian)" : "Format lama"} · kurikulum ${c.curriculum} · ${c.published ? "tayang untuk mitra" : "belum dirilis"}`}
          actions={c.format === "v2" ? (c.published
            ? <Button size="sm" variant="outline" onClick={() => publish(c, false)}>Tarik dari mitra</Button>
            : <Button size="sm" disabled={!c.ready} onClick={() => publish(c, true)}>{c.ready ? "Rilis ke mitra" : "Belum lengkap"}</Button>) : null}>
          {c.gaps.length > 0 && <p className="mb-3 rounded-xl bg-amber-50 px-3.5 py-2 text-[13px] text-amber-800">Kurang di tingkat jenjang: {c.gaps.join("; ")}</p>}
          <ul className="divide-y divide-slate-100">
            {c.modules.map((m) => (
              <li key={m.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="flex-1 min-w-[220px] text-[14px] font-semibold text-[#101828]">{m.title}</p>
                  <Badge tone={m.gaps.length ? "amber" : "green"}>{m.gaps.length ? `${m.gaps.length} bagian kurang` : "Lengkap"}</Badge>
                  <Badge tone={STATE_TONE[m.review_state]}>{m.review_state_label}</Badge>
                  <Button size="sm" variant="ghost" onClick={() => setOpen(open === m.id ? "" : m.id)} aria-expanded={open === m.id}>Detail</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEdit(edit === m.id ? "" : m.id)}>Ubah sumber</Button>
                </div>
                <p className="mt-1 text-[12.5px] text-slate-500">
                  Versi {m.meta ? m.meta.version : "-"} · diperbarui {(m.meta && m.meta.updated_at) || "-"} · penanggung jawab {(m.meta && m.meta.owner) || "-"} · review {(m.meta && m.meta.review_due) || "-"} · {m.references.length} referensi
                </p>
                {open === m.id && (
                  <div className="mt-2 grid md:grid-cols-2 gap-3 text-[13px]">
                    <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                      <p className="font-semibold text-[#101828]">Yang masih kurang</p>
                      {m.gaps.length ? <ul className="mt-1 list-disc pl-5 text-slate-600">{m.gaps.map((g) => <li key={g}>{g}</li>)}</ul> : <p className="mt-1 text-slate-600">Semua 15 bagian lengkap.</p>}
                    </div>
                    <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                      <p className="font-semibold text-[#101828]">Referensi</p>
                      {m.references.length ? (
                        <ul className="mt-1 space-y-1 text-slate-600">
                          {m.references.map((r) => <li key={r.title + r.url}>{r.url ? <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-[#001DF3] underline">{r.title}</a> : r.title}{r.publisher ? ` · ${r.publisher}` : ""}{r.checked_at ? ` · dicek ${r.checked_at}` : " · belum dicek"}</li>)}
                        </ul>
                      ) : <p className="mt-1 text-slate-600">Belum ada.</p>}
                    </div>
                  </div>
                )}
                {edit === m.id && <SourceEditor module={m} onDone={() => { setEdit(""); src.reload(); }} />}
              </li>
            ))}
          </ul>
        </Panel>
      ))}
    </div>
  );
}
