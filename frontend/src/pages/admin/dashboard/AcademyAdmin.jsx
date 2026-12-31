import React, { useCallback, useEffect, useState } from "react";
import { Eye, CheckCircle2, XCircle, RefreshCw, Users, Settings2, BookOpen, ClipboardCheck, ListChecks, Award, Wallet, Scale, Trophy, MessageCircle, BarChart3, Library, Target } from "lucide-react";
import { adminApi } from "../adminApi";
import AcademySourcesTab from "./AcademySources";
import { Leaderboard } from "../../../components/market/Academy";
import { Badge, Button, Empty, Field, Loading, PageHeader, Panel, TextInput, TextArea, Toggle, Select, useNotify, errMsg } from "./ui";
import { openProtected, fmtDateTime } from "../../../lib/market";

/* Admin Huniaja Agent Academy & Affiliate Career Program.
   Tab: pendaftaran & verifikasi identitas, pengaturan program. Tab lain ditambahkan per tahap. */

export function useAdminFetch(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    setError("");
    return adminApi.get(path).then(({ data: d }) => setData(d)).catch((e) => setError(errMsg(e)));
  }, [path]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, reload: load };
}

const ID_TONE = { none: "slate", submitted: "amber", verified: "green", rejected: "red" };
const STAGE_TONE = { candidate: "amber", verified: "blue", affiliate: "green", suspended: "red", rejected: "red" };

function Registrations() {
  const notify = useNotify();
  const [filter, setFilter] = useState("submitted");
  const [q, setQ] = useState("");
  const list = useAdminFetch(`/admin/academy/registrations?identity=${filter}&q=${encodeURIComponent(q)}`);
  const [reason, setReason] = useState({});
  const [busy, setBusy] = useState("");

  const view = async (id) => {
    try {
      await openProtected(adminApi, `/admin/academy/agents/${id}/identity`);
    } catch (e) {
      notify(e.message, "error");
    }
  };
  const decide = async (id, action) => {
    setBusy(id + action);
    try {
      await adminApi.patch(`/admin/academy/agents/${id}/identity`, { action, reason: reason[id] || "" });
      notify(action === "approve" ? "Identitas disetujui. Akun mitra aktif." : "Identitas ditolak. Mitra diberi tahu alasannya.");
      list.reload();
    } catch (e) {
      notify(errMsg(e), "error");
    }
    setBusy("");
  };

  return (
    <Panel title="Pendaftaran mitra" desc="Periksa KTP calon mitra. Setujui hanya bila nama, foto, dan tanggal lahir cocok dengan profil."
      actions={<Button size="sm" variant="ghost" icon={RefreshCw} onClick={list.reload}>Muat ulang</Button>}>
      <div className="flex flex-wrap gap-2 mb-4">
        <Select className="w-56" value={filter} onChange={setFilter} options={[
          { value: "submitted", label: "Menunggu pemeriksaan" }, { value: "", label: "Semua" }, { value: "none", label: "Belum unggah KTP" },
          { value: "verified", label: "Terverifikasi" }, { value: "rejected", label: "Ditolak" },
        ]} />
        <TextInput className="max-w-xs" value={q} onChange={setQ} placeholder="Cari nama, email, kode mitra" />
      </div>
      {list.error ? <Empty title="Gagal memuat" desc={list.error} /> : !list.data ? <Loading /> : list.data.length === 0 ? (
        <Empty title="Tidak ada pendaftar di daftar ini" />
      ) : (
        <ul className="divide-y divide-slate-100">
          {list.data.map((a) => (
            <li key={a.user_id} className="py-4 flex flex-col lg:flex-row lg:items-start gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-[#101828]">{a.name} {a.test_account && <Badge tone="amber">Akun tes</Badge>}</p>
                <p className="text-[13px] text-slate-500 break-all">{a.email} · {a.phone} · {a.agent_code}</p>
                <p className="text-[13px] text-slate-500">Domisili: {a.domicile || "-"} · Lahir: {a.birth_date || "-"} · Daftar {fmtDateTime(a.created_at)}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone={ID_TONE[a.identity.status]}>KTP: {a.identity.status_label}</Badge>
                  <Badge tone={STAGE_TONE[a.career.stage] || "slate"}>{a.career.label}</Badge>
                  {!a.terms_current && <Badge tone="red">Belum setuju ketentuan</Badge>}
                </div>
                {a.identity.reason && <p className="mt-1.5 text-[13px] text-red-600">Alasan terakhir: {a.identity.reason}</p>}
              </div>
              <div className="flex flex-col gap-2 lg:w-80">
                {a.identity.status !== "none" && <Button size="sm" variant="outline" icon={Eye} onClick={() => view(a.user_id)}>Lihat KTP</Button>}
                {a.identity.status === "submitted" && (
                  <>
                    <TextInput value={reason[a.user_id] || ""} onChange={(v) => setReason((r) => ({ ...r, [a.user_id]: v }))} placeholder="Alasan bila ditolak" />
                    <div className="flex gap-2">
                      <Button size="sm" variant="green" icon={CheckCircle2} className="flex-1" loading={busy === a.user_id + "approve"} onClick={() => decide(a.user_id, "approve")}>Setujui</Button>
                      <Button size="sm" variant="danger" icon={XCircle} className="flex-1" loading={busy === a.user_id + "reject"} onClick={() => decide(a.user_id, "reject")}>Tolak</Button>
                    </div>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function SettingsTab({ isSuper }) {
  const notify = useNotify();
  const s = useAdminFetch("/admin/academy/settings");
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (s.data) setF(s.data);
  }, [s.data]);
  if (s.error) return <Panel><Empty title="Gagal memuat" desc={s.error} /></Panel>;
  if (!f) return <Loading />;
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      const body = {};
      for (const k of ["min_age", "pass_score", "exam_max_attempts", "exam_cooldown_hours", "min_margin_pct", "retention_drop"]) body[k] = Number(f[k]);
      body.dual_control = !!f.dual_control;
      body.mentor_enabled = !!f.mentor_enabled;
      await adminApi.put("/admin/academy/settings", body);
      notify("Pengaturan tersimpan");
      s.reload();
    } catch (e) {
      notify(errMsg(e), "error");
    }
    setBusy(false);
  };
  const num = (k, label, hint) => (
    <Field label={label} hint={hint}><TextInput type="number" value={String(f[k])} onChange={set(k)} disabled={!isSuper} /></Field>
  );
  return (
    <Panel title="Pengaturan program" desc={isSuper ? "Semua perubahan tercatat di log aktivitas." : "Hanya super admin yang bisa mengubah pengaturan."}>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {num("min_age", "Usia minimal mitra", "Tahun.")}
        {num("pass_score", "Nilai lulus", "Dari 100. Minimal 60.")}
        {num("exam_max_attempts", "Batas percobaan ujian", "Per masa tunggu. 0 = tanpa batas.")}
        {num("exam_cooldown_hours", "Masa tunggu setelah gagal", "Jam.")}
        {num("min_margin_pct", "Margin minimum Huniaja", "% dari komisi bersih yang dapat dibagikan.")}
        {num("retention_drop", "Turun level maksimal per bulan", "Jumlah level.")}
      </div>
      <div className="mt-5 space-y-3">
        <Toggle checked={f.dual_control} onChange={isSuper ? set("dual_control") : () => {}} label="Kontrol dua orang: penyetuju pembayaran komisi harus berbeda dari pencatat dana masuk" />
        <Toggle checked={f.mentor_enabled} onChange={isSuper ? set("mentor_enabled") : () => {}} label="AI Academy Mentor aktif" />
      </div>
      {isSuper && <div className="mt-5 flex justify-end"><Button loading={busy} onClick={save}>Simpan pengaturan</Button></div>}
    </Panel>
  );
}

/* ------------------------------- Materi (Tahap C) ------------------------------- */
function LessonEditor({ lesson, moduleId, onDone }) {
  const notify = useNotify();
  const isNew = !lesson;
  const [f, setF] = useState({
    title: lesson ? lesson.title : "", minutes: lesson ? String(lesson.minutes) : "8", video_url: lesson ? lesson.video_url : "",
    body: lesson ? (lesson.body || []).join("\n") : "", case_title: lesson && lesson.case ? lesson.case.title : "Contoh", case_text: lesson && lesson.case ? lesson.case.text : "",
    active: lesson ? lesson.active !== false : true,
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      const body = { title: f.title, minutes: Number(f.minutes), video_url: f.video_url, body: f.body, case: f.case_text.trim() ? { title: f.case_title, text: f.case_text } : null };
      if (isNew) await adminApi.post(`/admin/academy/modules/${moduleId}/lessons`, body);
      else await adminApi.put(`/admin/academy/lessons/${lesson.id}`, { ...body, active: f.active });
      notify(isNew ? "Pelajaran ditambahkan" : "Pelajaran tersimpan");
      onDone(true);
    } catch (e) {
      notify(errMsg(e), "error");
    }
    setBusy(false);
  };
  return (
    <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_120px] gap-3">
        <Field label="Judul"><TextInput value={f.title} onChange={set("title")} /></Field>
        <Field label="Durasi (menit)"><TextInput type="number" value={f.minutes} onChange={set("minutes")} /></Field>
      </div>
      <Field label="Tautan video (https)" hint="YouTube ditampilkan langsung di halaman. Kosongkan bila belum ada video."><TextInput value={f.video_url} onChange={set("video_url")} placeholder="https://www.youtube.com/watch?v=…" /></Field>
      <Field label="Bacaan" hint='Satu paragraf per baris. Awali "- " untuk poin, "## " untuk subjudul.'><TextArea rows={10} value={f.body} onChange={set("body")} /></Field>
      <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-3">
        <Field label="Judul contoh kasus"><TextInput value={f.case_title} onChange={set("case_title")} /></Field>
        <Field label="Contoh kasus"><TextArea rows={3} value={f.case_text} onChange={set("case_text")} /></Field>
      </div>
      {!isNew && <Toggle checked={f.active} onChange={set("active")} label="Tampilkan ke mitra" />}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={() => onDone(false)}>Batal</Button>
        <Button size="sm" loading={busy} onClick={save}>{isNew ? "Tambah pelajaran" : "Simpan"}</Button>
      </div>
    </div>
  );
}

function ContentTab() {
  const content = useAdminFetch("/admin/academy/content");
  const [openCourse, setOpenCourse] = useState("lvl1");
  const [editing, setEditing] = useState("");
  if (content.error) return <Panel><Empty title="Gagal memuat materi" desc={content.error} /></Panel>;
  if (!content.data) return <Loading />;
  const done = (changed) => {
    setEditing("");
    if (changed) content.reload();
  };
  return (
    <div className="space-y-3">
      {content.data.map((c) => (
        <Panel key={c.id} title={`Level ${c.level} · ${c.name}${c.curriculum === "2026" ? " (Kurikulum 2026" + (c.published ? ", dirilis)" : ", belum dirilis)") : ""}`} desc={`${c.modules.length} modul · ${c.modules.reduce((s, m) => s + m.lessons.length, 0)} pelajaran · ${c.questions_active}/${c.questions_total} soal aktif`}
          actions={<Button size="sm" variant="ghost" onClick={() => setOpenCourse(openCourse === c.id ? "" : c.id)}>{openCourse === c.id ? "Tutup" : "Buka"}</Button>}>
          {openCourse === c.id && (
            <div className="space-y-5">
              {c.modules.map((m) => (
                <div key={m.id}>
                  <p className="font-semibold text-[#101828]">{m.title}</p>
                  <ul className="mt-2 divide-y divide-slate-100 rounded-2xl border border-slate-200">
                    {m.lessons.map((l) => (
                      <li key={l.id} className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="flex-1 text-[14px] text-slate-700">{l.title}</span>
                          {l.video_url ? <Badge tone="blue">Video</Badge> : <Badge>Tanpa video</Badge>}
                          {l.active === false && <Badge tone="red">Disembunyikan</Badge>}
                          {l.edited_by_admin && <Badge tone="amber">Diubah admin</Badge>}
                          <Button size="sm" variant="outline" onClick={() => setEditing(editing === l.id ? "" : l.id)}>Ubah</Button>
                        </div>
                        {editing === l.id && <LessonEditor lesson={l} moduleId={m.id} onDone={done} />}
                      </li>
                    ))}
                  </ul>
                  {editing === "new:" + m.id ? <LessonEditor moduleId={m.id} onDone={done} /> : <Button size="sm" variant="ghost" className="mt-2" onClick={() => setEditing("new:" + m.id)}>+ Tambah pelajaran</Button>}
                </div>
              ))}
            </div>
          )}
        </Panel>
      ))}
    </div>
  );
}

/* --------------------------- Penilaian, sertifikat, bank soal (Tahap D) --------------------------- */
function GradeForm({ review, onDone }) {
  const notify = useNotify();
  const [scores, setScores] = useState({});
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const rubric = review.assignment.rubric || [];
  const total = rubric.reduce((s, c) => s + (Number(scores[c.key]) || 0), 0);
  const max = rubric.reduce((s, c) => s + c.max, 0) || 1;
  const save = async () => {
    setBusy(true);
    try {
      const { data } = await adminApi.patch(`/admin/academy/reviews/${review.id}`, { scores, feedback });
      notify(data.certificate ? `Lulus. Sertifikat ${data.certificate.code} terbit.` : data.status === "passed" ? "Dinilai lulus" : "Dinilai perlu perbaikan");
      onDone();
    } catch (e) {
      notify(errMsg(e), "error");
    }
    setBusy(false);
  };
  return (
    <div className="mt-3 space-y-3">
      <table className="w-full text-[13.5px]">
        <tbody>
          {rubric.map((c) => (
            <tr key={c.key} className="border-t border-slate-100">
              <td className="py-2 pr-3 text-slate-700">{c.label}</td>
              <td className="py-2 w-28"><TextInput type="number" min={0} max={c.max} value={scores[c.key] ?? ""} onChange={(v) => setScores((s) => ({ ...s, [c.key]: v }))} /></td>
              <td className="py-2 pl-2 text-slate-400 w-12">/ {c.max}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[14px] font-semibold">Nilai akhir: {Math.round((total / max) * 100)}</p>
      <Field label="Umpan balik untuk mitra"><TextArea rows={3} value={feedback} onChange={setFeedback} /></Field>
      <Button size="sm" loading={busy} onClick={save}>Simpan penilaian</Button>
    </div>
  );
}

function ReviewsTab() {
  const notify = useNotify();
  const [status, setStatus] = useState("submitted");
  const list = useAdminFetch(`/admin/academy/reviews?status=${status}`);
  const [open, setOpen] = useState("");
  return (
    <Panel title="Penilaian tugas praktik" desc="Nilai dengan rubrik. Penilai dan waktu penilaian tercatat. Penilai tidak boleh menilai tugasnya sendiri."
      actions={<Select value={status} onChange={setStatus} options={[{ value: "submitted", label: "Menunggu" }, { value: "revision", label: "Perlu perbaikan" }, { value: "passed", label: "Lulus" }, { value: "all", label: "Semua" }]} />}>
      {list.error ? <Empty title="Gagal memuat" desc={list.error} /> : !list.data ? <Loading /> : list.data.length === 0 ? <Empty title="Tidak ada tugas" /> : (
        <ul className="space-y-3">
          {list.data.map((r) => (
            <li key={r.id} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex-1 font-semibold text-[#101828]">{r.agent_name} · Level {r.course_level} {r.course_name}</span>
                <Badge tone={r.status === "passed" ? "green" : r.status === "revision" ? "red" : "amber"}>{r.status_label}</Badge>
                <span className="text-[12.5px] text-slate-500">v{r.version} · {fmtDateTime(r.submitted_at)}</span>
                <Button size="sm" variant="outline" onClick={() => setOpen(open === r.id ? "" : r.id)}>{open === r.id ? "Tutup" : "Buka"}</Button>
              </div>
              {open === r.id && (
                <div className="mt-3 space-y-2">
                  <p className="text-[13px] text-slate-500">{r.assignment.title}</p>
                  <p className="whitespace-pre-line rounded-xl bg-slate-50 px-3.5 py-3 text-[14px] text-slate-700">{r.text}</p>
                  {r.link && <a href={r.link} target="_blank" rel="noopener noreferrer" className="text-[13px] text-[#001DF3] underline">{r.link}</a>}
                  {r.file && <Button size="sm" variant="outline" icon={Eye} onClick={() => openProtected(adminApi, `/admin/academy/reviews/${r.id}/file`).catch((e) => notify(e.message, "error"))}>Lihat lampiran</Button>}
                  {r.status === "submitted" ? <GradeForm review={r} onDone={() => { setOpen(""); list.reload(); }} /> : (
                    <p className="text-[13.5px] text-slate-600">Nilai {r.score} oleh {r.reviewer} · {fmtDateTime(r.reviewed_at)}. {r.feedback}</p>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// Mission validation: every decision needs written feedback; the agent sees it in the mission history.
function MissionReview({ s, onDone }) {
  const notify = useNotify();
  const [feedback, setFeedback] = useState("");
  const [suspicious, setSuspicious] = useState(false);
  const [busy, setBusy] = useState("");
  const act = async (action) => {
    setBusy(action);
    try {
      await adminApi.patch(`/admin/academy/missions/submissions/${s.id}`, { action, feedback, suspicious });
      notify("Validasi tersimpan dan mitra diberi tahu");
      onDone();
    } catch (e) {
      notify(errMsg(e), "error");
    }
    setBusy("");
  };
  return (
    <div className="space-y-2">
      <Field label="Umpan balik untuk mitra" hint="Wajib, minimal 15 karakter. Jelaskan apa yang sudah baik dan apa yang perlu diperbaiki.">
        <TextArea rows={3} value={feedback} onChange={setFeedback} />
      </Field>
      <Toggle checked={suspicious} onChange={setSuspicious} label="Tandai mencurigakan (bukti tidak asli atau aktivitas palsu)" />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="green" icon={CheckCircle2} loading={busy === "approve"} disabled={feedback.trim().length < 15} onClick={() => act("approve")}>Terima</Button>
        <Button size="sm" variant="outline" icon={RefreshCw} loading={busy === "revise"} disabled={feedback.trim().length < 15} onClick={() => act("revise")}>Minta perbaikan</Button>
        <Button size="sm" variant="outline" icon={XCircle} loading={busy === "reject"} disabled={feedback.trim().length < 15} onClick={() => act("reject")}>Tolak</Button>
      </div>
    </div>
  );
}

function MissionsAdminTab() {
  const [status, setStatus] = useState("submitted");
  const list = useAdminFetch(`/admin/academy/missions${status === "all" ? "" : `?status=${status}`}`);
  const [open, setOpen] = useState("");
  const tone = { submitted: "amber", revise: "blue", approved: "green", rejected: "red" };
  return (
    <Panel title="Validasi misi" desc="Cek bukti terhadap indikator berhasil misi. Bukti yang sama dengan kiriman lain sudah ditolak sistem; tautan yang dipakai mitra lain diberi tanda."
      actions={<Select value={status} onChange={setStatus} options={[{ value: "submitted", label: "Menunggu" }, { value: "revise", label: "Perlu perbaikan" }, { value: "approved", label: "Diterima" }, { value: "rejected", label: "Ditolak" }, { value: "all", label: "Semua" }]} />}>
      {list.error ? <Empty title="Gagal memuat" desc={list.error} /> : !list.data ? <Loading /> : list.data.submissions.length === 0 ? <Empty title="Tidak ada kiriman" /> : (
        <ul className="space-y-3">
          {list.data.submissions.map((s) => {
            const m = list.data.missions.find((x) => x.id === s.mission_id);
            return (
              <li key={s.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex-1 font-semibold text-[#101828]">{s.agent_name} · {s.mission_title}</span>
                  {s.duplicate_of && <Badge tone="red">Tautan sama dengan mitra lain</Badge>}
                  {s.suspicious && <Badge tone="red">Mencurigakan</Badge>}
                  <Badge tone={tone[s.status] || "slate"}>{s.status_label}</Badge>
                  <span className="text-[12.5px] text-slate-500">Percobaan {s.attempt} · {fmtDateTime(s.created_at)}</span>
                  <Button size="sm" variant="outline" onClick={() => setOpen(open === s.id ? "" : s.id)}>{open === s.id ? "Tutup" : "Buka"}</Button>
                </div>
                {open === s.id && (
                  <div className="mt-3 space-y-3">
                    {m && (
                      <div className="rounded-xl bg-slate-50 px-3.5 py-3 text-[13px] text-slate-600">
                        <p className="font-semibold text-slate-700">Indikator berhasil</p>
                        <ul className="mt-1 list-disc pl-5">{m.success.map((x, i) => <li key={i}>{x}</li>)}</ul>
                      </div>
                    )}
                    <p className="whitespace-pre-line rounded-xl border border-slate-200 px-3.5 py-3 text-[14px] text-slate-700">{s.proof_text}</p>
                    {s.proof_link && <a href={s.proof_link} target="_blank" rel="noopener noreferrer nofollow" className="text-[13px] text-[#001DF3] underline break-all">{s.proof_link}</a>}
                    {s.status === "submitted" ? <MissionReview s={s} onDone={() => { setOpen(""); list.reload(); }} /> : (
                      <p className="text-[13.5px] text-slate-600">{s.status_label} oleh {s.reviewed_by} · {fmtDateTime(s.reviewed_at)}. {s.feedback}</p>
                    )}
                    <details className="text-[12.5px] text-slate-500">
                      <summary className="cursor-pointer">Riwayat ({s.history.length})</summary>
                      <ul className="mt-1 space-y-0.5">{s.history.map((h, i) => <li key={i}>{fmtDateTime(h.at)} · {h.status} · {h.by}{h.note ? `: ${h.note}` : ""}</li>)}</ul>
                    </details>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function CertificatesAdminTab({ isSuper }) {
  const notify = useNotify();
  const list = useAdminFetch("/admin/academy/certificates");
  const [q, setQ] = useState("");
  const revoke = async (c) => {
    const reason = window.prompt(`Alasan mencabut sertifikat ${c.code} (${c.name})?`);
    if (!reason) return;
    try {
      await adminApi.patch(`/admin/academy/certificates/${c.id}/revoke`, { reason });
      notify("Sertifikat dicabut");
      list.reload();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  const rows = (list.data || []).filter((c) => !q || `${c.code} ${c.name} ${c.agent_code}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Panel title="Sertifikat terbit" desc="Sertifikat terbit otomatis setelah materi, kuis, ujian akhir, dan praktik lulus. Mencabut hanya bisa oleh super admin."
      actions={<TextInput value={q} onChange={setQ} placeholder="Cari nomor / nama" className="w-56" />}>
      {list.error ? <Empty title="Gagal memuat" desc={list.error} /> : !list.data ? <Loading /> : rows.length === 0 ? <Empty title="Belum ada sertifikat" /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px]">
            <thead><tr className="text-left text-slate-500"><th className="py-2">Nomor</th><th>Mitra</th><th>Jenjang</th><th>Ujian / praktik</th><th>Terbit</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-t border-slate-100">
                  <td className="py-2 tabular-nums">{c.code}</td>
                  <td>{c.name} <span className="text-slate-400">{c.agent_code}</span></td>
                  <td>L{c.level} {c.course_name}</td>
                  <td className="tabular-nums">{c.final_score} / {c.practical_score}</td>
                  <td>{fmtDateTime(c.issued_at)}</td>
                  <td><Badge tone={c.status === "valid" ? "green" : "red"}>{c.status_label}</Badge></td>
                  <td className="text-right">{isSuper && c.status === "valid" && <Button size="sm" variant="danger" onClick={() => revoke(c)}>Cabut</Button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function QuestionsTab() {
  const notify = useNotify();
  const content = useAdminFetch("/admin/academy/content");
  const [courseId, setCourseId] = useState("lvl1");
  const qs = useAdminFetch(`/admin/academy/questions?course_id=${courseId}`);
  const [form, setForm] = useState(null);
  const course = (content.data || []).find((c) => c.id === courseId);
  const saveQuestion = async () => {
    try {
      const body = form.type === "number"
        ? { module_id: form.module_id, type: "number", text: form.text, answer_value: Number(form.answer_value), tolerance: Number(form.tolerance || 0), unit: form.unit, explain: form.explain }
        : { module_id: form.module_id, type: "choice", text: form.text, options: form.options.filter((o) => o.trim()), answer: Number(form.answer), explain: form.explain };
      if (form.id) await adminApi.put(`/admin/academy/questions/${form.id}`, body);
      else await adminApi.post("/admin/academy/questions", body);
      notify("Soal tersimpan");
      setForm(null);
      qs.reload();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  const toggle = async (q) => {
    try {
      await adminApi.put(`/admin/academy/questions/${q.id}`, { active: q.active === false });
      qs.reload();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  const saveQuiz = async (quiz, field, value) => {
    try {
      await adminApi.put(`/admin/academy/quizzes/${quiz.id}`, { [field]: Number(value) });
      notify("Pengaturan kuis tersimpan");
      content.reload();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  if (!content.data) return <Loading />;
  return (
    <div className="space-y-4">
      <Panel title="Bank soal & pengaturan ujian" desc="Kunci jawaban hanya terlihat di sini. Soal diacak untuk setiap percobaan."
        actions={<Select value={courseId} onChange={(v) => { setCourseId(v); setForm(null); }} options={content.data.map((c) => ({ value: c.id, label: `Level ${c.level} ${c.name}` }))} />}>
        {course && (
          <table className="w-full text-[13.5px]">
            <thead><tr className="text-left text-slate-500"><th className="py-2">Kuis / ujian</th><th className="w-32">Jumlah soal</th><th className="w-32">Menit</th></tr></thead>
            <tbody>
              {course.quizzes.slice().sort((a, b) => (a.kind === "final") - (b.kind === "final") || (a.id < b.id ? -1 : 1)).map((qz) => (
                <tr key={qz.id} className="border-t border-slate-100">
                  <td className="py-2">{qz.title}</td>
                  <td><input type="number" className="w-24 h-10 rounded-xl border border-slate-300 px-3 text-[14px]" aria-label="Jumlah soal" defaultValue={qz.question_count} onBlur={(e) => Number(e.target.value) !== qz.question_count && saveQuiz(qz, "question_count", e.target.value)} /></td>
                  <td><input type="number" className="w-24 h-10 rounded-xl border border-slate-300 px-3 text-[14px]" aria-label="Batas waktu (menit)" defaultValue={qz.time_limit_min} onBlur={(e) => Number(e.target.value) !== qz.time_limit_min && saveQuiz(qz, "time_limit_min", e.target.value)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
      <Panel title={`Soal (${(qs.data || []).length})`} actions={<Button size="sm" onClick={() => setForm({ type: "choice", module_id: course ? course.modules[0].id : "", text: "", options: ["", "", "", ""], answer: 0, answer_value: "", tolerance: "0", unit: "Rp", explain: "" })}>+ Soal baru</Button>}>
        {form && (
          <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Modul"><Select value={form.module_id} onChange={(v) => setForm({ ...form, module_id: v })} options={(course ? course.modules : []).map((m) => ({ value: m.id, label: m.title }))} /></Field>
              <Field label="Jenis soal"><Select value={form.type} onChange={(v) => setForm({ ...form, type: v })} options={[{ value: "choice", label: "Pilihan ganda" }, { value: "number", label: "Hitungan (jawaban angka)" }]} /></Field>
            </div>
            <Field label="Pertanyaan"><TextArea rows={2} value={form.text} onChange={(v) => setForm({ ...form, text: v })} /></Field>
            {form.type === "number" ? (
              <div className="grid sm:grid-cols-3 gap-3">
                <Field label="Jawaban benar (angka)"><TextInput value={String(form.answer_value)} onChange={(v) => setForm({ ...form, answer_value: v })} placeholder="3000000" /></Field>
                <Field label="Toleransi (±)"><TextInput value={String(form.tolerance)} onChange={(v) => setForm({ ...form, tolerance: v })} placeholder="1000" /></Field>
                <Field label="Satuan"><TextInput value={form.unit} onChange={(v) => setForm({ ...form, unit: v })} placeholder="Rp, %, bulan" /></Field>
              </div>
            ) : form.options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="radio" name="answer" className="accent-[#00B512]" checked={Number(form.answer) === i} onChange={() => setForm({ ...form, answer: i })} aria-label={`Kunci jawaban pilihan ${i + 1}`} />
                <TextInput value={o} onChange={(v) => setForm({ ...form, options: form.options.map((x, j) => (j === i ? v : x)) })} placeholder={`Pilihan ${i + 1}`} />
              </div>
            ))}
            <Field label={form.type === "number" ? "Pembahasan cara menghitung (wajib)" : "Pembahasan"}><TextArea rows={2} value={form.explain} onChange={(v) => setForm({ ...form, explain: v })} /></Field>
            <div className="flex gap-2 justify-end"><Button size="sm" variant="ghost" onClick={() => setForm(null)}>Batal</Button><Button size="sm" onClick={saveQuestion}>Simpan soal</Button></div>
          </div>
        )}
        {!qs.data ? <Loading /> : (
          <ul className="divide-y divide-slate-100">
            {qs.data.map((q) => (
              <li key={q.id} className={`py-3 ${q.active === false ? "opacity-50" : ""}`}>
                <div className="flex flex-wrap items-start gap-2">
                  <p className="flex-1 min-w-[240px] text-[14px] text-slate-800">{q.text}</p>
                  <Button size="sm" variant="ghost" onClick={() => setForm({ id: q.id, type: q.type === "number" ? "number" : "choice", module_id: q.module_id, text: q.text, options: q.options && q.options.length ? [...q.options] : ["", "", "", ""], answer: q.answer || 0, answer_value: q.answer_value ?? "", tolerance: q.tolerance ?? "0", unit: q.unit || "", explain: q.explain || "" })}>Ubah</Button>
                  <Button size="sm" variant="ghost" onClick={() => toggle(q)}>{q.active === false ? "Aktifkan" : "Nonaktifkan"}</Button>
                </div>
                <p className="mt-1 text-[12.5px] text-[#007A0C]">
                  {q.type === "number" ? `Hitungan · kunci: ${q.unit ? q.unit + " " : ""}${Number(q.answer_value).toLocaleString("id-ID")}${q.tolerance ? ` (± ${Number(q.tolerance).toLocaleString("id-ID")})` : ""}` : `Kunci: ${q.options[q.answer]}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------ Komisi affiliate (Tahap E) ------------------------------ */
const rp = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
const AC_TONE = { estimated: "slate", pending_validation: "amber", approved: "blue", ready: "blue", paid: "green", held: "red", cancelled: "slate", clawback: "red" };

function CommissionActions({ c, isSuper, onDone }) {
  const notify = useNotify();
  const [f, setF] = useState({ amount: "", reference: "", received_at: "", note: "" });
  const [busy, setBusy] = useState(false);
  const run = async (fn, okMsg) => {
    setBusy(true);
    try {
      await fn();
      notify(okMsg);
      onDone();
    } catch (e) {
      notify(errMsg(e), "error");
    }
    setBusy(false);
  };
  const act = (action, extra = {}) => run(() => adminApi.patch(`/admin/affiliate/commissions/${c.id}`, { action, note: f.note, ...extra }), "Tersimpan");
  return (
    <div className="mt-3 space-y-3">
      {c.status === "pending_validation" && (
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
          <Field label="Dana diterima dari developer (Rp)"><TextInput type="number" value={f.amount} onChange={(v) => setF({ ...f, amount: v })} /></Field>
          <Field label="No. referensi / mutasi"><TextInput value={f.reference} onChange={(v) => setF({ ...f, reference: v })} /></Field>
          <Field label="Tanggal diterima"><TextInput type="date" value={f.received_at} onChange={(v) => setF({ ...f, received_at: v })} /></Field>
          <Button size="sm" loading={busy} onClick={() => run(() => adminApi.post(`/admin/affiliate/commissions/${c.id}/receipt`, { amount: Number(f.amount), reference: f.reference, received_at: f.received_at }), "Penerimaan dana dicatat")}>Catat dana masuk</Button>
        </div>
      )}
      {c.status === "ready" && isSuper && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
          <Field label="No. referensi transfer ke mitra"><TextInput value={f.reference} onChange={(v) => setF({ ...f, reference: v })} /></Field>
          <p className="text-[13px] text-slate-600">Jumlah dibayar: <b>{rp(c.amount)}</b></p>
          <Button size="sm" variant="green" loading={busy} onClick={() => window.confirm(`Tandai ${rp(c.amount)} sudah ditransfer ke mitra?`) && act("pay", { amount: c.amount, reference: f.reference })}>Tandai sudah dibayar</Button>
        </div>
      )}
      <Field label="Catatan / alasan"><TextInput value={f.note} onChange={(v) => setF({ ...f, note: v })} placeholder="Wajib untuk tahan, lepas, batal" /></Field>
      <div className="flex flex-wrap gap-2">
        {c.status === "approved" && isSuper && <Button size="sm" loading={busy} onClick={() => act("ready")}>Setujui pembayaran</Button>}
        {["estimated", "pending_validation", "approved", "ready"].includes(c.status) && <Button size="sm" variant="outline" loading={busy} onClick={() => act("hold")}>Tahan</Button>}
        {c.status === "held" && isSuper && <Button size="sm" variant="outline" loading={busy} onClick={() => act("release")}>Lepas penahanan</Button>}
        {!["paid", "cancelled", "clawback"].includes(c.status) && isSuper && <Button size="sm" variant="danger" loading={busy} onClick={() => act("cancel")}>Batalkan</Button>}
        {c.status === "clawback" && c.clawback_status === "open" && isSuper && <Button size="sm" variant="outline" loading={busy} onClick={() => act("clawback_settled")}>Penarikan kembali selesai</Button>}
      </div>
    </div>
  );
}

function CommissionsAdminTab({ isSuper }) {
  const [status, setStatus] = useState("pending_validation");
  const list = useAdminFetch(`/admin/affiliate/commissions?status=${status}`);
  const [open, setOpen] = useState("");
  return (
    <Panel title="Komisi affiliate" desc="Alur: estimasi → menunggu validasi → dana developer diterima (disetujui) → disetujui bayar oleh super admin (siap dibayarkan) → sudah dibayarkan. Pembayaran tidak bisa melebihi dana yang diterima."
      actions={<Select value={status} onChange={setStatus} options={[{ value: "pending_validation", label: "Menunggu validasi" }, { value: "approved", label: "Disetujui" }, { value: "ready", label: "Siap dibayarkan" }, { value: "held", label: "Ditahan" }, { value: "estimated", label: "Estimasi" }, { value: "paid", label: "Sudah dibayarkan" }, { value: "clawback", label: "Ditarik kembali" }, { value: "all", label: "Semua" }]} />}>
      {list.error ? <Empty title="Gagal memuat" desc={list.error} /> : !list.data ? <Loading /> : list.data.length === 0 ? <Empty title="Tidak ada komisi di status ini" /> : (
        <ul className="space-y-3">
          {list.data.map((c) => (
            <li key={c.id} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex-1 min-w-[220px]">
                  <span className="block font-semibold text-[#101828]">{c.agent_name} · {c.transaction_code}</span>
                  <span className="block text-[12.5px] text-slate-500">{c.project_name} · {c.unit_code} · level {c.level_name} ({c.calc.share_pct}%) · perjanjian v{c.agreement_version}</span>
                </span>
                <span className="tabular-nums font-bold">{rp(c.amount)}</span>
                <Badge tone={AC_TONE[c.status]}>{c.status_label}</Badge>
                <Button size="sm" variant="outline" onClick={() => setOpen(open === c.id ? "" : c.id)}>{open === c.id ? "Tutup" : "Kelola"}</Button>
              </div>
              {c.hold_reasons.length > 0 && <p className="mt-2 text-[13px] text-red-700">Ditahan: {c.hold_reasons.join("; ")}</p>}
              {open === c.id && (
                <div className="mt-3 border-t border-slate-100 pt-3 text-[13.5px]">
                  <p>Komisi developer {c.receipt ? `diterima ${rp(c.receipt.amount)} (ref ${c.receipt.reference}, dicatat ${c.receipt.recorded_by})` : `menurut perjanjian ${rp(c.calc.expected_gross)}`} → kewajiban {rp(c.calc.obligations)} → biaya {rp(c.calc.costs)} → bersih <b>{rp(c.calc.net)}</b> → mitra <b>{rp(c.calc.agent)}</b>{c.calc.capped ? " (batas per transaksi)" : ""} · Huniaja <b>{rp(c.calc.huniaja)}</b> ({c.calc.margin_pct}%)</p>
                  {c.payout && <p className="mt-1">Dibayar {rp(c.payout.amount)} ref {c.payout.reference} oleh {c.payout.paid_by} · {fmtDateTime(c.payout.paid_at)}</p>}
                  <CommissionActions c={c} isSuper={isSuper} onDone={() => list.reload()} />
                  <ul className="mt-3 text-[12.5px] text-slate-500">{c.history.map((h, i) => <li key={i}>{fmtDateTime(h.at)} · {h.by} · {h.from ? `${h.from} → ` : ""}{h.to}{h.note ? ` · ${h.note}` : ""}</li>)}</ul>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const EMPTY_AG = { project_id: "", dev_type: "percent", dev_value: "3", obligations_pct: "11", cost_per_tx: "0", cap_per_tx: "0", project_cap: "0", sample_price: "", note: "" };

// Level semua mitra bulan ini + halaman karier satu mitra (data sama dengan MY CAREER LEVEL mitra).
function LevelOverview() {
  const ov = useAdminFetch("/admin/affiliate/levels/overview");
  const [pick, setPick] = useState("");
  const [detail, setDetail] = useState(null);
  const open = async (id) => {
    if (pick === id) { setPick(""); setDetail(null); return; }
    setPick(id);
    setDetail(null);
    try {
      const { data } = await adminApi.get(`/admin/affiliate/agents/${id}/career`);
      setDetail(data);
    } catch (e) {
      setDetail({ error: errMsg(e) });
    }
  };
  return (
    <Panel title={`Level mitra ${ov.data ? ov.data.month_label : "bulan ini"}`} desc="Dihitung dari transaksi selesai yang tervalidasi, sama persis dengan yang dilihat mitra di MY CAREER LEVEL.">
      {ov.error ? <Empty title="Gagal memuat" desc={ov.error} /> : !ov.data ? <Loading /> : (
        <>
          <div className="flex flex-wrap gap-2">
            {ov.data.levels.map((l) => <Badge key={l.key} tone={l.agents ? "blue" : "slate"}>{l.name} ({l.share_pct}%): {l.agents} mitra</Badge>)}
          </div>
          {ov.data.agents.length === 0 ? <Empty title="Belum ada mitra dengan transaksi tervalidasi" desc="Mitra tanpa transaksi bulan ini dan bulan lalu berada di level awal." /> : (
            <ul className="mt-4 divide-y divide-slate-100">
              {ov.data.agents.map((a) => (
                <li key={a.agent_id} className="py-2.5">
                  <button type="button" className="w-full flex flex-wrap items-center gap-2 text-left" onClick={() => open(a.agent_id)} aria-expanded={pick === a.agent_id}>
                    <span className="flex-1 min-w-[180px] text-[14px]"><b className="text-[#101828]">{a.name || a.email}</b> <span className="text-slate-500">· {a.month_count} transaksi bulan ini</span></span>
                    <Badge tone="blue">{a.level_name} · {a.share_pct}%</Badge>
                    <span className="text-[12.5px] text-slate-500">{a.next_name ? `${a.need} lagi ke ${a.next_name}` : "Level tertinggi"}</span>
                  </button>
                  {pick === a.agent_id && (
                    <div className="mt-2 rounded-xl bg-slate-50 px-4 py-3 text-[13px] text-slate-700">
                      {!detail ? <Loading /> : detail.error ? <p className="text-red-700">{detail.error}</p> : (
                        <>
                          <p>{detail.message}</p>
                          <p className="mt-1 text-slate-500">Level tertinggi yang pernah dicapai: {detail.peak ? detail.peak.name : "-"}</p>
                          <ul className="mt-2 space-y-0.5">
                            {detail.history.map((h) => <li key={h.month}>{h.month_label}: {h.count} transaksi · {h.level_name} ({h.share_pct}%)</li>)}
                          </ul>
                        </>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Panel>
  );
}

function AgreementsTab({ isSuper }) {
  const notify = useNotify();
  const list = useAdminFetch("/admin/affiliate/agreements");
  const lv = useAdminFetch("/admin/affiliate/levels");
  const projects = useAdminFetch("/admin/affiliate/projects");
  const [f, setF] = useState(EMPTY_AG);
  const [sim, setSim] = useState(null);
  const [levelsForm, setLevelsForm] = useState(null);
  const set = (k) => (v) => { setF((x) => ({ ...x, [k]: v })); setSim(null); };
  const body = () => ({ ...f, dev_value: Number(f.dev_value), obligations_pct: Number(f.obligations_pct), cost_per_tx: Number(f.cost_per_tx), cap_per_tx: Number(f.cap_per_tx), project_cap: Number(f.project_cap), sample_price: Number(f.sample_price) });
  const simulate = async () => {
    try {
      const { data } = await adminApi.post("/admin/affiliate/agreements/simulate", body());
      setSim(data);
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  const save = async () => {
    try {
      await adminApi.post("/admin/affiliate/agreements", body());
      notify("Perjanjian komisi aktif");
      setF(EMPTY_AG);
      setSim(null);
      list.reload();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  const deactivate = async (a) => {
    if (!window.confirm(`Nonaktifkan perjanjian ${a.project_name} v${a.version}? Transaksi baru di proyek ini tidak lagi masuk skema affiliate.`)) return;
    try {
      await adminApi.patch(`/admin/affiliate/agreements/${a.id}/deactivate`);
      list.reload();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  const saveLevels = async () => {
    try {
      await adminApi.put("/admin/affiliate/levels", { levels: levelsForm.map((l) => ({ name: l.name, min_tx: Number(l.min_tx), share_pct: Number(l.share_pct) })) });
      notify("Level affiliate tersimpan");
      setLevelsForm(null);
      lv.reload();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  return (
    <div className="space-y-4">
      <Panel title="Level affiliate" desc={lv.data ? `Persentase dari komisi bersih yang diterima Huniaja. Margin minimum Huniaja: ${lv.data.min_margin_pct}% (atur di Pengaturan).` : ""}
        actions={isSuper && lv.data && !levelsForm ? <Button size="sm" variant="outline" onClick={() => setLevelsForm(lv.data.levels.map((l) => ({ ...l })))}>Ubah</Button> : null}>
        {!lv.data ? <Loading /> : (
          <table className="w-full text-[13.5px]">
            <thead><tr className="text-left text-slate-500"><th className="py-1.5">Level</th><th>Mulai dari (transaksi/bulan)</th><th>Bagian mitra (%)</th></tr></thead>
            <tbody>
              {(levelsForm || lv.data.levels).map((l, i) => (
                <tr key={l.key} className="border-t border-slate-100">
                  <td className="py-1.5">{l.name}</td>
                  <td>{levelsForm ? <input type="number" className="w-24 h-9 rounded-lg border border-slate-300 px-2" value={l.min_tx} disabled={i === 0} onChange={(e) => setLevelsForm(levelsForm.map((x, j) => (j === i ? { ...x, min_tx: e.target.value } : x)))} /> : l.range_label}</td>
                  <td>{levelsForm ? <input type="number" className="w-24 h-9 rounded-lg border border-slate-300 px-2" value={l.share_pct} onChange={(e) => setLevelsForm(levelsForm.map((x, j) => (j === i ? { ...x, share_pct: e.target.value } : x)))} /> : `${l.share_pct}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {levelsForm && <div className="mt-3 flex gap-2 justify-end"><Button size="sm" variant="ghost" onClick={() => setLevelsForm(null)}>Batal</Button><Button size="sm" onClick={saveLevels}>Simpan level</Button></div>}
        <p className="mt-3 text-[12.5px] text-slate-500">Perubahan level tercatat di log audit dan hanya berlaku untuk transaksi yang selesai sesudahnya. Komisi yang sudah tercatat tidak ikut berubah.</p>
      </Panel>

      <LevelOverview />

      {isSuper && (
        <Panel title="Perjanjian komisi proyek baru" desc="Hanya proyek dengan perjanjian aktif yang ikut skema affiliate. Perjanjian ditolak otomatis bila simulasi margin rugi atau di bawah margin minimum.">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Proyek">
              <Select value={f.project_id} onChange={(v) => {
                const p = (projects.data || []).find((x) => x.id === v);
                setF((x) => ({ ...x, project_id: v, sample_price: x.sample_price || (p && p.price_min ? String(p.price_min) : "") }));
                setSim(null);
              }} options={[{ value: "", label: "Pilih proyek" }, ...(projects.data || []).map((p) => ({ value: p.id, label: `${p.name}${p.developer_name ? ` · ${p.developer_name}` : ""}` }))]} />
            </Field>
            <Field label="Jenis komisi developer"><Select value={f.dev_type} onChange={set("dev_type")} options={[{ value: "percent", label: "Persen dari harga" }, { value: "fixed", label: "Nominal tetap (Rp)" }]} /></Field>
            <Field label={f.dev_type === "fixed" ? "Komisi developer (Rp)" : "Komisi developer (%)"}><TextInput type="number" value={f.dev_value} onChange={set("dev_value")} /></Field>
            <Field label="Kewajiban/pajak (% dari komisi)"><TextInput type="number" value={f.obligations_pct} onChange={set("obligations_pct")} /></Field>
            <Field label="Biaya per transaksi (Rp)"><TextInput type="number" value={f.cost_per_tx} onChange={set("cost_per_tx")} /></Field>
            <Field label="Batas komisi mitra per transaksi (Rp, 0 = tanpa)"><TextInput type="number" value={f.cap_per_tx} onChange={set("cap_per_tx")} /></Field>
            <Field label="Batas total komisi mitra proyek (Rp, 0 = tanpa)"><TextInput type="number" value={f.project_cap} onChange={set("project_cap")} /></Field>
            <Field label="Harga contoh untuk simulasi (Rp)"><TextInput type="number" value={f.sample_price} onChange={set("sample_price")} /></Field>
            <Field label="Catatan"><TextInput value={f.note} onChange={set("note")} /></Field>
          </div>
          <div className="mt-4 flex gap-2"><Button size="sm" variant="outline" onClick={simulate}>Simulasikan margin</Button><Button size="sm" disabled={!sim || !sim.ok} onClick={save}>Aktifkan perjanjian</Button></div>
          {sim && (
            <div className="mt-4 overflow-x-auto">
              {!sim.ok && <p className="mb-2 text-[13.5px] text-red-700">{sim.problems.join(" ")}</p>}
              <table className="w-full text-[13px] tabular-nums">
                <thead><tr className="text-left text-slate-500"><th className="py-1.5">Level</th><th>Komisi developer</th><th>Bersih</th><th>Mitra</th><th>Huniaja</th><th>Margin</th></tr></thead>
                <tbody>{sim.rows.map((r) => <tr key={r.level} className="border-t border-slate-100"><td className="py-1.5">{r.name} ({r.share_pct}%)</td><td>{rp(r.gross)}</td><td>{rp(r.net)}</td><td>{rp(r.agent)}</td><td>{rp(r.huniaja)}</td><td className={r.margin_pct < sim.min_margin_pct ? "text-red-700 font-bold" : ""}>{r.margin_pct}%</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </Panel>
      )}

      <Panel title="Perjanjian komisi affiliate">
        {!list.data ? <Loading /> : list.data.length === 0 ? <Empty title="Belum ada perjanjian" desc="Tanpa perjanjian, tidak ada proyek yang masuk skema komisi affiliate." /> : (
          <ul className="divide-y divide-slate-100">
            {list.data.map((a) => (
              <li key={a.id} className="py-3 flex flex-wrap items-center gap-2 text-[13.5px]">
                <span className="flex-1 min-w-[220px]"><b>{a.project_name}</b> v{a.version} · {a.dev_type === "fixed" ? rp(a.dev_value) : `${a.dev_value}%`} · kewajiban {a.obligations_pct}% · biaya {rp(a.cost_per_tx)}{a.cap_per_tx ? ` · batas/transaksi ${rp(a.cap_per_tx)}` : ""}{a.project_cap ? ` · batas proyek ${rp(a.project_cap)} (terpakai ${rp(a.committed)})` : ""}</span>
                <Badge tone={a.active ? "green" : "slate"}>{a.active ? "Aktif" : "Tidak aktif"}</Badge>
                {a.active && isSuper && <Button size="sm" variant="danger" onClick={() => deactivate(a)}>Nonaktifkan</Button>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------ Reward & peringkat (Tahap F) ------------------------------ */
const adminFetch = (path) => adminApi.get(path).then((r) => r.data);
const lastMonthWib = () => {
  const d = new Date(Date.now() + 7 * 3600 * 1000);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString().slice(0, 7);
};
const EMPTY_RW = { type: "top_sales", name: "", period: "", criteria: "", budget_source: "marketing", budget_total: "", value_per_winner: "", max_winners: "1", min_value: "1", reward_form: "Uang tunai / transfer", customer_funds_free: false };

function RewardsAdminTab({ isSuper }) {
  const notify = useNotify();
  const data = useAdminFetch("/admin/rewards");
  const [f, setF] = useState(() => ({ ...EMPTY_RW, period: lastMonthWib() }));
  const [show, setShow] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const run = async (fn, msg) => {
    try {
      const res = await fn();
      notify((res && res.data && res.data.note) || msg);
      data.reload();
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };
  const create = () => run(async () => {
    const res = await adminApi.post("/admin/rewards", { ...f, budget_total: Number(f.budget_total), value_per_winner: Number(f.value_per_winner), max_winners: Number(f.max_winners), min_value: Number(f.min_value) });
    setShow(false);
    setF({ ...EMPTY_RW, period: lastMonthWib() });
    return res;
  }, "Reward dibuat sebagai draf");
  const act = (r, action) => {
    const note = action === "cancel" ? window.prompt("Alasan pembatalan?") : "";
    if (action === "cancel" && !note) return;
    run(() => adminApi.patch(`/admin/rewards/${r.id}`, { action, note }), "Tersimpan");
  };
  const claimAct = (c, action) => {
    let extra = {};
    if (action === "pay") {
      const reference = window.prompt(`Referensi transfer/serah terima hadiah untuk ${c.agent_name}?`);
      if (!reference) return;
      extra = { reference };
    }
    if (action === "reject") {
      const note = window.prompt("Alasan penolakan?");
      if (!note) return;
      extra = { note };
    }
    run(() => adminApi.patch(`/admin/reward-claims/${c.id}`, { action, ...extra }), "Tersimpan");
  };
  if (data.error) return <Panel><Empty title="Gagal memuat" desc={data.error} /></Panel>;
  if (!data.data) return <Loading />;
  const { types, budget_sources: sources, rewards } = data.data;
  return (
    <div className="space-y-4">
      <Leaderboard fetcher={adminFetch} />
      <Panel title="Program reward" desc="Setiap reward wajib punya kriteria, periode, anggaran (bukan dana pelanggan), nilai, dan persetujuan super admin. Pemenang diambil otomatis dari data tervalidasi setelah periode selesai."
        actions={<Button size="sm" onClick={() => setShow(!show)}>{show ? "Tutup" : "+ Reward baru"}</Button>}>
        {show && (
          <div className="mb-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Jenis"><Select value={f.type} onChange={set("type")} options={Object.entries(types).map(([value, t]) => ({ value, label: t.label }))} /></Field>
            <Field label="Nama (opsional)"><TextInput value={f.name} onChange={set("name")} placeholder={types[f.type].label} /></Field>
            <Field label="Periode (YYYY-MM atau YYYY)"><TextInput value={f.period} onChange={set("period")} /></Field>
            <Field label="Kriteria" className="sm:col-span-3"><TextArea rows={2} value={f.criteria} onChange={set("criteria")} /></Field>
            <Field label="Sumber anggaran"><Select value={f.budget_source} onChange={set("budget_source")} options={Object.entries(sources).map(([value, label]) => ({ value, label }))} /></Field>
            <Field label="Total anggaran (Rp)"><TextInput type="number" value={f.budget_total} onChange={set("budget_total")} /></Field>
            <Field label="Nilai per pemenang (Rp)"><TextInput type="number" value={f.value_per_winner} onChange={set("value_per_winner")} /></Field>
            <Field label="Jumlah pemenang maks."><TextInput type="number" value={f.max_winners} onChange={set("max_winners")} /></Field>
            <Field label="Nilai minimum untuk menang" hint="Mis. minimal 2 transaksi"><TextInput type="number" value={f.min_value} onChange={set("min_value")} /></Field>
            <Field label="Bentuk hadiah"><TextInput value={f.reward_form} onChange={set("reward_form")} /></Field>
            <div className="sm:col-span-3"><Toggle checked={f.customer_funds_free} onChange={set("customer_funds_free")} label="Saya pastikan anggaran ini tidak memakai dana pelanggan" /></div>
            <div className="sm:col-span-3 flex justify-end"><Button size="sm" onClick={create}>Simpan draf</Button></div>
          </div>
        )}
        {rewards.length === 0 ? <Empty title="Belum ada reward" /> : (
          <ul className="space-y-3">
            {rewards.map((r) => (
              <li key={r.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex-1 min-w-[220px]"><b>{r.name}</b> · {r.period} · {sources[r.budget_source]}</span>
                  <Badge tone={r.status === "approved" ? "blue" : r.status === "closed" ? "green" : r.status === "cancelled" ? "slate" : "amber"}>{r.status_label}</Badge>
                </div>
                <p className="mt-1 text-[13px] text-slate-600">{r.criteria}</p>
                <p className="text-[12.5px] text-slate-500">Anggaran {rp(r.budget_total)} · terpakai {rp(r.committed)} · sisa {rp(r.remaining)} · {r.max_winners} × {rp(r.value_per_winner)} · dibuat {r.created_by}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {isSuper && r.status === "draft" && <Button size="sm" onClick={() => act(r, "approve")}>Setujui anggaran</Button>}
                  {r.status === "approved" && <Button size="sm" variant="outline" onClick={() => run(() => adminApi.post(`/admin/rewards/${r.id}/nominate`), "Pemenang diusulkan")}>Tentukan pemenang</Button>}
                  {isSuper && r.status === "nominated" && <Button size="sm" variant="outline" onClick={() => act(r, "close")}>Tutup reward</Button>}
                  {isSuper && ["draft", "approved", "nominated"].includes(r.status) && <Button size="sm" variant="danger" onClick={() => act(r, "cancel")}>Batalkan</Button>}
                </div>
                {r.claims.length > 0 && (
                  <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100">
                    {r.claims.map((c) => (
                      <li key={c.id} className="py-2 flex flex-wrap items-center gap-2 text-[13.5px]">
                        <span className="flex-1">#{c.rank} {c.agent_name} · dasar {c.basis.value} ({c.basis.sales} transaksi)</span>
                        <Badge tone={c.status === "paid" ? "green" : c.status === "rejected" ? "red" : "amber"}>{c.status_label}</Badge>
                        {isSuper && c.status === "nominated" && <Button size="sm" onClick={() => claimAct(c, "approve")}>Setujui</Button>}
                        {isSuper && c.status === "approved" && <Button size="sm" variant="green" onClick={() => claimAct(c, "pay")}>Tandai diberikan</Button>}
                        {isSuper && ["nominated", "approved"].includes(c.status) && <Button size="sm" variant="ghost" onClick={() => claimAct(c, "reject")}>Tolak</Button>}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------ AI Mentor log (Tahap G) ------------------------------ */
const BLOCK_LABEL = { exam_question: "Soal ujian ditolak", exam_running: "Saat ujian", refusal: "Ditolak model" };

function MentorLogsTab() {
  const data = useAdminFetch("/admin/academy/mentor-logs");
  if (data.error) return <Panel><Empty title="Gagal memuat" desc={data.error} /></Panel>;
  if (!data.data) return <Loading />;
  return (
    <Panel title="Log AI Mentor" desc={data.data.configured ? "AI Mentor aktif (Claude Opus 5.5). Periksa jawaban secara berkala." : "AI Mentor belum aktif: isi variabel lingkungan ANTHROPIC_API_KEY di Hostinger lalu restart aplikasi. Bisa dimatikan di tab Pengaturan."}>
      {data.data.logs.length === 0 ? <Empty title="Belum ada percakapan" /> : (
        <ul className="divide-y divide-slate-100">
          {data.data.logs.map((l) => (
            <li key={l.id} className="py-3 text-[13.5px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex-1 font-semibold text-[#101828]">{l.agent_name}</span>
                {l.blocked && <Badge tone={String(l.blocked).startsWith("error") ? "red" : "amber"}>{BLOCK_LABEL[l.blocked] || l.blocked}</Badge>}
                <span className="text-[12px] text-slate-400">{fmtDateTime(l.at)}</span>
              </div>
              <p className="mt-1 text-slate-700"><b>T:</b> {l.question}</p>
              {l.answer && <p className="mt-1 text-slate-600 whitespace-pre-line"><b>J:</b> {l.answer}</p>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ------------------------------ Dashboard CEO (Tahap H) ------------------------------ */
const FUNNEL = [
  ["registered", "Mendaftar"], ["terms_accepted", "Setuju ketentuan"], ["identity_submitted", "Unggah KTP"],
  ["identity_verified", "Terverifikasi"], ["starter_certified", "Lulus Starter"], ["with_validated_sale", "Punya penjualan tervalidasi"],
];

function Stat({ label, value, hint, tone = "" }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-[12.5px] font-semibold text-slate-500">{label}</p>
      <p className={`mt-1 text-[20px] font-extrabold tabular-nums ${tone || "text-[#101828]"}`}>{value}</p>
      {hint && <p className="text-[12px] text-slate-400">{hint}</p>}
    </div>
  );
}

function CeoTab({ isSuper }) {
  const notify = useNotify();
  const [period, setPeriod] = useState("");
  const data = useAdminFetch(`/admin/academy/ceo${period ? `?period=${period}` : ""}`);
  const exportCsv = () => openProtected(adminApi, `/admin/academy/commissions.csv${period ? `?period=${period}` : ""}`).catch((e) => notify(e.message, "error"));
  if (data.error) return <Panel><Empty title="Gagal memuat" desc={data.error} /></Panel>;
  if (!data.data) return <Loading />;
  const d = data.data;
  const f = d.finance;
  const top = Math.max(1, d.funnel.registered);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input type="month" aria-label="Periode" value={period.length === 7 ? period : ""} onChange={(e) => setPeriod(e.target.value)} className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-[14px]" />
        {period && <Button size="sm" variant="ghost" onClick={() => setPeriod("")}>Semua periode</Button>}
        <Button size="sm" variant="outline" icon={RefreshCw} onClick={data.reload}>Muat ulang</Button>
        {isSuper && <Button size="sm" variant="outline" onClick={exportCsv}>Unduh CSV komisi</Button>}
        <span className="text-[12.5px] text-slate-400">Diperbarui {fmtDateTime(d.generated_at)}</span>
      </div>

      {d.alerts.length > 0 && (
        <Panel title="Perlu perhatian">
          <ul className="space-y-1.5">
            {d.alerts.map((a, i) => (
              <li key={i} className={`rounded-xl px-3.5 py-2 text-[14px] ${a.level === "red" ? "bg-red-50 text-red-800" : a.level === "amber" ? "bg-amber-50 text-amber-900" : "bg-slate-50 text-slate-700"}`}>{a.text}</li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Keuangan program affiliate" desc={d.note}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label="Dana komisi diterima dari developer" value={rp(f.developer_funds_received)} />
          <Stat label="Komisi bersih yang dibagi" value={rp(f.net_distributable)} />
          <Stat label="Bagian mitra" value={rp(f.agent_share)} />
          <Stat label="Bagian Huniaja" value={rp(f.huniaja_share)} hint={f.avg_margin_pct == null ? "" : `Margin rata-rata ${f.avg_margin_pct}% (minimum ${f.min_margin_pct}%)`} tone={f.avg_margin_pct != null && f.avg_margin_pct < f.min_margin_pct ? "text-red-700" : ""} />
          <Stat label="Siap dibayarkan" value={rp(f.payable_now)} />
          <Stat label="Disetujui (belum dijadwalkan)" value={rp(f.owed_after_receipt)} />
          <Stat label="Penarikan kembali terbuka" value={rp(f.clawback_open)} tone={f.clawback_open ? "text-red-700" : ""} />
          <Stat label="Komisi skema lama" value={f.old_scheme_commissions.count} hint="Dikelola di menu Keuangan" />
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-[13.5px] tabular-nums">
            <thead><tr className="text-left text-slate-500"><th className="py-1.5">Status komisi</th><th>Jumlah</th><th className="text-right">Nilai bagian mitra</th></tr></thead>
            <tbody>{Object.entries(f.commissions).map(([k, v]) => <tr key={k} className="border-t border-slate-100"><td className="py-1.5">{v.label}</td><td>{v.count}</td><td className="text-right">{rp(v.amount)}</td></tr>)}</tbody>
          </table>
        </div>
        {Object.keys(f.rewards).length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-[13.5px] tabular-nums">
              <thead><tr className="text-left text-slate-500"><th className="py-1.5">Anggaran reward</th><th>Anggaran</th><th>Terpakai</th><th className="text-right">Sudah diberikan</th></tr></thead>
              <tbody>{Object.entries(f.rewards).map(([k, v]) => <tr key={k} className="border-t border-slate-100"><td className="py-1.5">{v.label}</td><td>{rp(v.budget)}</td><td>{rp(v.committed)}</td><td className="text-right">{rp(v.paid)}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Penjualan affiliate (tervalidasi)">
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
          <Stat label="Mitra aktif menjual" value={d.affiliate.active_agents} />
          <Stat label="Transaksi tervalidasi" value={d.affiliate.validated_sales} />
          <Stat label="Nilai properti terjual" value={rp(d.affiliate.sales_value)} />
        </div>
        {Object.keys(d.affiliate.level_distribution).length > 0 && <p className="mt-3 text-[13.5px] text-slate-600">Per level: {Object.entries(d.affiliate.level_distribution).map(([k, v]) => `${k} ${v}`).join(" · ")}</p>}
      </Panel>

      <Panel title="Corong pendaftaran mitra">
        <ul className="space-y-2">
          {FUNNEL.map(([k, label]) => (
            <li key={k} className="grid grid-cols-[180px_1fr_60px] items-center gap-3 text-[13.5px]">
              <span className="text-slate-600">{label}</span>
              <span className="h-3 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full bg-[#001DF3]" style={{ width: `${(d.funnel[k] / top) * 100}%` }} /></span>
              <span className="text-right tabular-nums font-semibold">{d.funnel[k]}</span>
            </li>
          ))}
        </ul>
        {Object.keys(d.heard_from).length > 0 && <p className="mt-3 text-[13px] text-slate-500">Sumber info: {Object.entries(d.heard_from).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · ")}</p>}
      </Panel>

      <Panel title="Academy">
        <div className="overflow-x-auto">
          <table className="w-full text-[13.5px] tabular-nums">
            <thead><tr className="text-left text-slate-500"><th className="py-1.5">Jenjang</th><th>Peserta</th><th>Ujian akhir</th><th>Lulus ujian</th><th>Rata-rata nilai</th><th className="text-right">Sertifikat</th></tr></thead>
            <tbody>
              {d.academy.map((c) => (
                <tr key={c.level + c.name} className="border-t border-slate-100">
                  <td className="py-1.5">L{c.level} {c.name}</td><td>{c.learners}</td><td>{c.final_attempts}</td>
                  <td>{c.final_pass_rate == null ? "-" : `${c.final_pass_rate}%`}</td><td>{c.avg_final_score ?? "-"}</td><td className="text-right">{c.certified}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

const TABS = [
  { id: "ceo", label: "Ringkasan CEO", Icon: BarChart3 },
  { id: "pendaftaran", label: "Pendaftaran & verifikasi", Icon: Users },
  { id: "komisi", label: "Komisi affiliate", Icon: Wallet },
  { id: "perjanjian", label: "Perjanjian & level", Icon: Scale },
  { id: "reward", label: "Reward & peringkat", Icon: Trophy },
  { id: "mentor", label: "Log AI Mentor", Icon: MessageCircle },
  { id: "materi", label: "Materi", Icon: BookOpen },
  { id: "penilaian", label: "Penilaian praktik", Icon: ClipboardCheck },
  { id: "misi", label: "Validasi misi", Icon: Target },
  { id: "soal", label: "Bank soal", Icon: ListChecks },
  { id: "sumber", label: "Sumber & pembaruan", Icon: Library },
  { id: "sertifikat", label: "Sertifikat", Icon: Award },
  { id: "pengaturan", label: "Pengaturan", Icon: Settings2 },
];

export default function AcademyAdmin({ isSuper, initialTab = "" }) {
  const [tab, setTab] = useState(TABS.some((t) => t.id === initialTab) ? initialTab : "pendaftaran");
  return (
    <div>
      <PageHeader title="Mitra Academy & Affiliate" desc="Pendaftaran dan verifikasi mitra, Academy, level affiliate, komisi, reward, dan leaderboard." />
      <div role="tablist" aria-label="Bagian Academy" className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`h-10 px-4 rounded-full inline-flex items-center gap-2 text-[13.5px] font-semibold whitespace-nowrap border transition ${tab === id ? "bg-[#101828] text-white border-[#101828]" : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"}`}>
            <Icon className="w-4 h-4" aria-hidden="true" />{label}
          </button>
        ))}
      </div>
      {tab === "pendaftaran" && <Registrations />}
      {tab === "materi" && <ContentTab />}
      {tab === "komisi" && <CommissionsAdminTab isSuper={isSuper} />}
      {tab === "perjanjian" && <AgreementsTab isSuper={isSuper} />}
      {tab === "reward" && <RewardsAdminTab isSuper={isSuper} />}
      {tab === "mentor" && <MentorLogsTab />}
      {tab === "ceo" && <CeoTab isSuper={isSuper} />}
      {tab === "penilaian" && <ReviewsTab />}
      {tab === "misi" && <MissionsAdminTab />}
      {tab === "soal" && <QuestionsTab />}
      {tab === "sumber" && <AcademySourcesTab />}
      {tab === "sertifikat" && <CertificatesAdminTab isSuper={isSuper} />}
      {tab === "pengaturan" && <SettingsTab isSuper={isSuper} />}
    </div>
  );
}
