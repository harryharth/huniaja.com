import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FileText, Upload, History, Check, X as XIcon, Lock, ShieldCheck, Landmark, Scale, PenLine, CalendarClock, KeyRound, Camera, ClipboardCheck,
  AlertTriangle, Plus, ExternalLink, RefreshCw, Fingerprint,
} from "lucide-react";
import { Badge, Button, Field, Loading, Panel, Select, TextArea, TextInput, useNotify } from "../../pages/admin/dashboard/ui";
import { rupiah, fmtDateTime, fmtDate, errText, openProtected, openDocLink, uploadTo, DOC_STATUS, ROLE_LABEL } from "../../lib/market";

/* Fase 5: pusat dokumen, KPR, legalitas & kontrak, akad & serah terima.
   Semua tombol mengikuti hak akses dari server; tampilan hanya menyembunyikan yang memang tidak boleh. */

const ACCESS_LABEL = {
  upload: "diunggah", download: "diunduh", link_created: "tautan dibuat", link_opened: "dibuka lewat tautan",
};
const FIN_TONE = { draft: "slate", submitted: "blue", under_review: "blue", survey: "amber", approved: "green", rejected: "red", cancelled: "slate" };
const STEP_TONE = { pending: "slate", in_progress: "blue", done: "green", issue: "red", not_applicable: "slate" };
const CONTRACT_TONE = { draft: "slate", under_review: "blue", revision_required: "amber", approved: "green", signing: "blue", signed: "green", cancelled: "red" };
const SIGN_TONE = { waiting: "slate", pending: "amber", signed: "green", declined: "red", cancelled: "slate" };
const APPT_TONE = { scheduled: "blue", rescheduled: "amber", confirmed: "green", completed: "green", cancelled: "red" };
const ATT_LABEL = { pending: "Belum konfirmasi", confirmed: "Hadir", declined: "Tidak bisa hadir" };
const PARTY_LABEL = { ...ROLE_LABEL, bank: "Bank", notary: "Notaris/PPAT" };
const closedTx = (tx) => ["cancelled", "rejected", "expired"].includes(tx.status);

function useLoad(api, path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const { data: d } = await api.get(path);
      setData(d);
      setError("");
    } catch (e) {
      setError(errText(e, "Data tidak bisa dimuat."));
    }
  }, [api, path]);
  useEffect(() => {
    load();
  }, [load]);
  return [data, load, error];
}

function useAction(after) {
  const notify = useNotify();
  const [busy, setBusy] = useState("");
  const run = async (key, fn, ok) => {
    setBusy(key);
    try {
      await fn();
      if (ok) notify(ok);
      if (after) await after();
      return true;
    } catch (e) {
      notify(e.message && !e.response ? e.message : errText(e), "error");
      return false;
    } finally {
      setBusy("");
    }
  };
  return [busy, run];
}

const Note = ({ children, tone = "slate" }) => (
  <p className={`rounded-2xl p-3.5 text-[13px] leading-relaxed ${tone === "amber" ? "bg-amber-50 text-amber-900" : tone === "blue" ? "bg-[#001DF3]/5 text-[#1C2B8F]" : "bg-slate-50 text-slate-600"}`}>{children}</p>
);

function DocPicker({ docs, value, onChange, label = "Lampiran bukti" }) {
  if (!docs.length) return <p className="text-[12px] text-slate-500">Belum ada dokumen di transaksi ini untuk dilampirkan. Unggah dulu di tab Dokumen.</p>;
  return (
    <Field label={label}>
      <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
        {docs.map((d) => (
          <label key={d.id} className="flex items-center gap-2 px-3 py-2 text-[13px] cursor-pointer">
            <input type="checkbox" checked={value.includes(d.id)} onChange={(e) => onChange(e.target.checked ? [...value, d.id] : value.filter((x) => x !== d.id))} />
            <span className="font-semibold">{d.title || d.category_label}</span>
            <span className="text-slate-400 truncate">{d.filename}</span>
          </label>
        ))}
      </div>
    </Field>
  );
}

/* =============================== Dokumen =============================== */
export function DocumentCenter({ tx, api, reload }) {
  const notify = useNotify();
  const [dc, load, error] = useLoad(api, `/tx/${tx.id}/document-center`);
  const refresh = async () => {
    await load();
    reload();
  };
  const [busy, run] = useAction(refresh);
  const [form, setForm] = useState({});
  const [hist, setHist] = useState(null);
  const [agree, setAgree] = useState(false);
  const fileRef = useRef(null);
  const pending = useRef("");
  const canUpload = Object.fromEntries((tx.can.doc_categories || []).map((c) => [c.key, c]));

  if (error) return <Note tone="amber">{error}</Note>;
  if (!dc) return <Loading />;

  const pick = (cat) => {
    pending.current = cat;
    if (fileRef.current) {
      fileRef.current.accept = canUpload[cat] && canUpload[cat].images ? "image/jpeg,image/png,image/webp" : "application/pdf,image/jpeg,image/png,image/webp";
      fileRef.current.click();
    }
  };
  const upload = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) return notify("Ukuran file maksimal 8 MB.", "error");
    const cat = pending.current;
    await run("up:" + cat, () => uploadTo(api, `/tx/${tx.id}/documents?category=${encodeURIComponent(cat)}`, f), "Dokumen diunggah.");
  };
  const act = (d, action) => {
    const f = form[d.id] || {};
    return run(d.id + action, () => api.patch(`/tx/${tx.id}/documents/${d.id}`, { action, reason: f.reason || "", expires_at: f.expires_at || "" }), "Status dokumen diperbarui.")
      .then((ok) => ok && setForm((s) => ({ ...s, [d.id]: undefined })));
  };
  const open = (d, v) => openDocLink(api, tx.id, d.id, v).catch((e) => notify(e.message, "error"));
  const showHistory = async (d) => {
    try {
      const { data } = await api.get(`/tx/${tx.id}/documents/${d.id}/versions`);
      setHist({ doc: d, ...data });
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const consent = () => run("consent", () => api.post(`/tx/${tx.id}/privacy-consent`, { agree: true }), "Terima kasih. Anda bisa mengunggah dokumen pribadi.");
  const s = dc.summary;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[["Disetujui", s.approved, "text-[#007A0C]"], ["Menunggu diperiksa", s.waiting, "text-[#001DF3]"], ["Belum diunggah", s.missing, "text-slate-700"], ["Perlu tindakan", s.problem, "text-red-600"]].map(([l, v, c]) => (
          <div key={l} className="rounded-2xl bg-white border border-slate-200 p-4">
            <p className="text-[12px] font-semibold text-slate-500">{l}</p>
            <p className={`text-[26px] font-extrabold leading-tight ${c}`}>{v}<span className="text-[14px] text-slate-400 font-semibold"> / {s.expected}</span></p>
          </div>
        ))}
      </div>

      {dc.consent.needed && !dc.consent.given && (
        <Panel title="Pemberitahuan privasi" desc="Setujui dulu sebelum mengunggah KTP, NPWP, KK, slip gaji, atau dokumen KPR.">
          <ul className="space-y-1.5 text-[13px] text-slate-700 list-disc pl-5">
            {dc.consent.points.map((p) => <li key={p}>{p}</li>)}
          </ul>
          <label className="mt-3 flex items-start gap-2 text-sm font-semibold text-[#101828] cursor-pointer">
            <input type="checkbox" className="mt-1" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            Saya sudah membaca dan setuju dokumen pribadi saya dipakai untuk transaksi ini.
          </label>
          <Button className="mt-3" icon={ShieldCheck} disabled={!agree} loading={busy === "consent"} onClick={consent}>Setuju</Button>
        </Panel>
      )}

      {dc.groups.map((g) => (
        <Panel key={g.key} title={g.label}>
          <ul className="divide-y divide-slate-100 -my-2">
            {g.items.map((it) => {
              const st = DOC_STATUS[it.status] || { label: "Opsional", tone: "slate" };
              const mayUp = !!canUpload[it.category] && !closedTx(tx) && !(it.personal && dc.consent.needed && !dc.consent.given);
              return (
                <li key={it.category} className="py-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <FileText className="w-5 h-5 text-[#001DF3]" />
                    <p className="flex-1 min-w-[160px] font-bold text-[#101828]">
                      {it.label} {it.personal && <Lock className="inline w-3.5 h-3.5 text-slate-400" aria-label="Dokumen pribadi" />}
                      {!it.expected && <span className="ml-1 text-[12px] font-semibold text-slate-400">opsional</span>}
                    </p>
                    {it.status && <Badge tone={st.tone}>{st.label}</Badge>}
                    {mayUp && (
                      <Button size="sm" variant="outline" icon={Upload} loading={busy === "up:" + it.category} onClick={() => pick(it.category)}>
                        {it.documents.length && !it.multi ? "Unggah versi baru" : "Unggah"}
                      </Button>
                    )}
                  </div>
                  {it.documents.map((d) => {
                    const ds = DOC_STATUS[d.status] || DOC_STATUS.uploaded;
                    const f = form[d.id];
                    return (
                      <div key={d.id} className="ml-8 rounded-xl bg-slate-50 p-3 space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-[13px]">
                          <span className="font-semibold text-[#101828]">{it.multi ? d.title : d.filename}</span>
                          <span className="text-slate-400">v{d.current_version}</span>
                          {it.multi && <Badge tone={ds.tone}>{ds.label}</Badge>}
                          <span className="text-slate-500">{d.uploaded_by} ({ROLE_LABEL[d.uploaded_by_role] || d.uploaded_by_role}), {fmtDateTime(d.updated_at)}</span>
                          {d.expires_at && <span className={d.status === "expired" ? "text-red-600 font-semibold" : "text-slate-500"}>berlaku s.d. {fmtDate(d.expires_at)}</span>}
                        </div>
                        {d.reject_reason && <p className="text-[12px] text-red-600">Alasan: {d.reject_reason}</p>}
                        {d.retention_deleted ? (
                          <p className="text-[12px] text-slate-500">File dihapus sesuai kebijakan retensi data.</p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="outline" icon={ExternalLink} onClick={() => open(d)}>Buka</Button>
                            <Button size="sm" variant="ghost" icon={History} onClick={() => showHistory(d)}>Riwayat</Button>
                            {tx.can.verify_doc && (
                              <>
                                {d.status === "uploaded" && <Button size="sm" variant="ghost" loading={busy === d.id + "review"} onClick={() => act(d, "review")}>Mulai periksa</Button>}
                                {["uploaded", "under_review"].includes(d.status) && <Button size="sm" variant="green" icon={Check} loading={busy === d.id + "approve"} onClick={() => act(d, "approve")}>Setujui</Button>}
                                {!f && <Button size="sm" variant="ghost" onClick={() => setForm((s0) => ({ ...s0, [d.id]: { reason: "", expires_at: (d.expires_at || "").slice(0, 10) } }))}>Lainnya</Button>}
                              </>
                            )}
                          </div>
                        )}
                        {f && (
                          <div className="grid grid-cols-1 md:grid-cols-[1fr_180px] gap-2 items-end">
                            <Field label="Alasan (wajib untuk tolak, revisi, kedaluwarsa)"><TextInput value={f.reason} onChange={(v) => setForm((s0) => ({ ...s0, [d.id]: { ...f, reason: v } }))} /></Field>
                            <Field label="Berlaku sampai"><TextInput type="date" value={f.expires_at} onChange={(v) => setForm((s0) => ({ ...s0, [d.id]: { ...f, expires_at: v } }))} /></Field>
                            <div className="md:col-span-2 flex flex-wrap gap-2">
                              <Button size="sm" variant="outline" disabled={!f.reason} onClick={() => act(d, "revision")}>Minta revisi</Button>
                              <Button size="sm" variant="danger" disabled={!f.reason} onClick={() => act(d, "reject")}>Tolak</Button>
                              <Button size="sm" variant="ghost" disabled={!f.reason} onClick={() => act(d, "expire")}>Tandai kedaluwarsa</Button>
                              <Button size="sm" variant="ghost" onClick={() => act(d, "set_expiry")}>Simpan masa berlaku</Button>
                              <Button size="sm" variant="ghost" icon={XIcon} onClick={() => setForm((s0) => ({ ...s0, [d.id]: undefined }))}>Tutup</Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </li>
              );
            })}
          </ul>
        </Panel>
      ))}
      <input ref={fileRef} type="file" className="hidden" onChange={upload} />
      <Note>
        PDF, JPG, PNG, atau WebP, maksimal 8 MB. Isi file diperiksa, bukan hanya namanya. Unggah ulang di jenis yang sama menjadi versi baru dan kembali diperiksa.
        File dibuka lewat tautan sementara yang berlaku {dc.link_minutes} menit, dan setiap akses dicatat.{dc.encryption ? " File baru disimpan terenkripsi." : ""}
      </Note>

      {hist && (
        <Panel title={`Riwayat ${hist.doc.title || hist.doc.category_label}`} actions={<Button size="sm" variant="ghost" onClick={() => setHist(null)}>Tutup</Button>}>
          <h3 className="text-sm font-bold text-[#101828]">Versi</h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {hist.versions.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">v{v.version}</span>
                <span className="text-slate-500">{v.filename}, {v.uploaded_by}, {fmtDateTime(v.at)}</span>
                {v.sha256 && <span className="text-[11px] text-slate-400" title={v.sha256}>sidik {v.sha256.slice(0, 10)}…</span>}
                <button type="button" className="text-[#001DF3] font-semibold" onClick={() => open(hist.doc, v.version)}>Buka</button>
              </li>
            ))}
          </ul>
          {hist.approvals && hist.approvals.length > 0 && (
            <>
              <h3 className="mt-4 text-sm font-bold text-[#101828]">Perubahan status</h3>
              <ul className="mt-2 space-y-1 text-[13px] text-slate-600">
                {hist.approvals.map((x) => (
                  <li key={x.id}>{fmtDateTime(x.at)}: {x.from_label} → <b>{x.to_label}</b> oleh {x.actor_name} ({ROLE_LABEL[x.actor_role] || x.actor_role}){x.reason ? `, alasan: ${x.reason}` : ""}</li>
                ))}
              </ul>
            </>
          )}
          {hist.access.length > 0 && (
            <>
              <h3 className="mt-4 text-sm font-bold text-[#101828]">Riwayat akses</h3>
              <ul className="mt-2 space-y-1 text-[12px] text-slate-600 max-h-48 overflow-y-auto">
                {hist.access.map((l, i) => (
                  <li key={i}>{fmtDateTime(l.at)}: v{l.version} {ACCESS_LABEL[l.action] || l.action} oleh {l.by} ({ROLE_LABEL[l.role] || l.role})</li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      )}
    </div>
  );
}

/* =============================== KPR =============================== */
export function Financing({ tx, api, reload }) {
  const [d, load, error] = useLoad(api, `/tx/${tx.id}/financing`);
  const refresh = async () => {
    await load();
    reload();
  };
  const [busy, run] = useAction(refresh);
  const [nf, setNf] = useState({ bank_name: "", financing_type: "kpr_konvensional", loan_amount: "", tenor_months: "" });
  const [edit, setEdit] = useState({});

  if (error) return <Note tone="amber">{error}</Note>;
  if (!d) return <Loading />;
  const m = d.meta;
  const create = () => run("new", () => api.post(`/tx/${tx.id}/financing`, nf), "Pengajuan KPR dicatat sebagai draf.").then((ok) => ok && setNf({ bank_name: "", financing_type: "kpr_konvensional", loan_amount: "", tenor_months: "" }));
  const save = (a) => {
    const e = edit[a.id] || {};
    return run(a.id, () => api.patch(`/tx/${tx.id}/financing/${a.id}`, e), "Pengajuan diperbarui.").then((ok) => ok && setEdit((s) => ({ ...s, [a.id]: undefined })));
  };
  const setE = (id, k, v) => setEdit((s) => ({ ...s, [id]: { ...(s[id] || {}), [k]: v } }));

  return (
    <div className="space-y-4">
      <Note tone="blue">{d.notice}</Note>
      {!d.applies && <Note>Transaksi ini bukan KPR. Pengajuan pembiayaan tetap bisa dicatat bila pembeli mengajukan ke bank.</Note>}
      {d.required_docs.length > 0 && (
        <Panel title="Dokumen untuk pengajuan" desc="Diunggah di tab Dokumen.">
          <div className="flex flex-wrap gap-2">
            {d.required_docs.map((r) => (
              <span key={r.category} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 h-8 text-[13px]">
                {r.label} <Badge tone={(DOC_STATUS[r.status] || {}).tone}>{r.status_label}</Badge>
              </span>
            ))}
          </div>
        </Panel>
      )}

      {d.applications.length === 0 && <Panel title="Pengajuan KPR"><p className="text-sm text-slate-500">Belum ada pengajuan yang dicatat.</p></Panel>}
      {d.applications.map((a) => {
        const e = edit[a.id];
        const next = (m.next[a.status] || []);
        const statusTo = e && e.status;
        return (
          <Panel key={a.id} title={`${a.bank_name}, ${a.type_label}`} actions={<Badge tone={FIN_TONE[a.status]}>{a.status_label}</Badge>}>
            <dl className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-2 text-[13px]">
              {[
                ["Tanggal pengajuan", a.application_date ? fmtDate(a.application_date) : "-"],
                ["No. referensi", a.application_ref],
                ["Plafon", a.loan_amount !== undefined ? (a.loan_amount ? rupiah(a.loan_amount) : "-") : undefined],
                ["Tenor", a.tenor_months !== undefined ? (a.tenor_months ? `${a.tenor_months} bulan` : "-") : undefined],
                ["Bunga", a.interest_info],
                ["Verifikasi bank", a.bank_verification_label],
                ["Survei", `${a.survey_status_label}${a.survey_at ? `, ${fmtDate(a.survey_at)}` : ""}`],
                ["Alasan ditolak", a.rejection_reason],
              ].filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => (
                <div key={k}><dt className="text-slate-500">{k}</dt><dd className="font-semibold text-[#101828]">{v || "-"}</dd></div>
              ))}
            </dl>
            {a.events.length > 0 && (
              <ol className="mt-4 border-l-2 border-slate-200 pl-4 space-y-2">
                {a.events.map((ev) => (
                  <li key={ev.id} className="text-[13px]">
                    <span className="font-semibold text-[#101828]">{ev.to_label}</span>
                    <span className="text-slate-500"> · {fmtDateTime(ev.at)} · {ev.actor_name}</span>
                    {ev.note && <p className="text-slate-600">{ev.note}</p>}
                  </li>
                ))}
              </ol>
            )}
            {d.can_edit && !["rejected", "cancelled"].includes(a.status) && (
              !e ? (
                <Button className="mt-4" size="sm" variant="outline" onClick={() => setEdit((s) => ({ ...s, [a.id]: {} }))}>Perbarui status</Button>
              ) : (
                <div className="mt-4 rounded-2xl bg-slate-50 p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                  <Field label="Status baru">
                    <Select value={e.status || ""} onChange={(v) => setE(a.id, "status", v)} options={[{ value: "", label: "Tetap" }, ...next.map((k) => ({ value: k, label: m.status[k] }))]} />
                  </Field>
                  <Field label="No. referensi bank"><TextInput value={e.application_ref ?? a.application_ref ?? ""} onChange={(v) => setE(a.id, "application_ref", v)} /></Field>
                  <Field label="Tanggal pengajuan"><TextInput type="date" value={e.application_date ?? a.application_date ?? ""} onChange={(v) => setE(a.id, "application_date", v)} /></Field>
                  <Field label="Verifikasi bank">
                    <Select value={e.bank_verification || a.bank_verification} onChange={(v) => setE(a.id, "bank_verification", v)} options={Object.entries(m.bank_verification).map(([value, label]) => ({ value, label }))} />
                  </Field>
                  <Field label="Survei">
                    <Select value={e.survey_status || a.survey_status} onChange={(v) => setE(a.id, "survey_status", v)} options={Object.entries(m.survey).map(([value, label]) => ({ value, label }))} />
                  </Field>
                  <Field label="Tanggal survei"><TextInput type="date" value={e.survey_at ?? a.survey_at ?? ""} onChange={(v) => setE(a.id, "survey_at", v)} /></Field>
                  <Field label="Plafon (Rp)"><TextInput inputMode="numeric" value={e.loan_amount ?? a.loan_amount ?? ""} onChange={(v) => setE(a.id, "loan_amount", v)} /></Field>
                  <Field label="Tenor (bulan)"><TextInput inputMode="numeric" value={e.tenor_months ?? a.tenor_months ?? ""} onChange={(v) => setE(a.id, "tenor_months", v)} /></Field>
                  <Field label="Info bunga (bila ada)"><TextInput value={e.interest_info ?? a.interest_info ?? ""} onChange={(v) => setE(a.id, "interest_info", v)} /></Field>
                  {statusTo === "approved" && (
                    <Field label="SP3K sebagai bukti" className="md:col-span-3">
                      {d.sp3k_docs.length ? (
                        <Select value={e.approval_doc_id || ""} onChange={(v) => setE(a.id, "approval_doc_id", v)} options={[{ value: "", label: "Pilih SP3K" }, ...d.sp3k_docs.map((x) => ({ value: x.id, label: `${x.title} (${x.filename})` }))]} />
                      ) : (
                        <p className="text-[13px] text-amber-800">Belum ada SP3K. Unggah SP3K dari bank di tab Dokumen dulu.</p>
                      )}
                    </Field>
                  )}
                  {["rejected", "cancelled"].includes(statusTo) && (
                    <Field label={statusTo === "rejected" ? "Alasan dari bank (sebatas yang boleh dibagikan)" : "Alasan pembatalan"} className="md:col-span-3">
                      <TextInput value={e.reason || ""} onChange={(v) => setE(a.id, "reason", v)} />
                    </Field>
                  )}
                  <div className="md:col-span-3 flex gap-2">
                    <Button size="sm" loading={busy === a.id} onClick={() => save(a)}>Simpan</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEdit((s) => ({ ...s, [a.id]: undefined }))}>Batal</Button>
                  </div>
                </div>
              )
            )}
          </Panel>
        );
      })}

      {d.can_edit && (
        <Panel title="Catat pengajuan KPR" desc="Satu pengajuan per bank. Bisa lebih dari satu bank.">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <Field label="Bank"><TextInput value={nf.bank_name} onChange={(v) => setNf({ ...nf, bank_name: v })} placeholder="mis. BTN" /></Field>
            <Field label="Jenis"><Select value={nf.financing_type} onChange={(v) => setNf({ ...nf, financing_type: v })} options={Object.entries(m.types).map(([value, label]) => ({ value, label }))} /></Field>
            <Field label="Plafon diajukan (Rp)"><TextInput inputMode="numeric" value={nf.loan_amount} onChange={(v) => setNf({ ...nf, loan_amount: v })} /></Field>
            <Field label="Tenor (bulan)"><TextInput inputMode="numeric" value={nf.tenor_months} onChange={(v) => setNf({ ...nf, tenor_months: v })} /></Field>
          </div>
          <Button className="mt-4" icon={Landmark} disabled={!nf.bank_name.trim()} loading={busy === "new"} onClick={create}>Simpan sebagai draf</Button>
        </Panel>
      )}
    </div>
  );
}

/* ========================== Legal & kontrak ========================== */
export function LegalContracts({ tx, api, reload }) {
  const notify = useNotify();
  const [legal, loadLegal, e1] = useLoad(api, `/tx/${tx.id}/legal`);
  const [ct, loadCt, e2] = useLoad(api, `/tx/${tx.id}/contracts`);
  const refresh = async () => {
    await Promise.all([loadLegal(), loadCt()]);
    reload();
  };
  const [busy, run] = useAction(refresh);
  const [stepEdit, setStepEdit] = useState({});
  const [nc, setNc] = useState({ kind: "ppjb", title: "", template_id: "" });
  const [cf, setCf] = useState({});
  const [verify, setVerify] = useState({});
  const fileRef = useRef(null);
  const target = useRef("");

  if (e1 || e2) return <Note tone="amber">{e1 || e2}</Note>;
  if (!legal || !ct) return <Loading />;
  const docs = tx.documents || [];
  const setC = (id, k, v) => setCf((s) => ({ ...s, [id]: { ...(s[id] || {}), [k]: v } }));
  const post = (key, path, body, ok) => run(key, () => api.post(`/tx/${tx.id}${path}`, body || {}), ok);

  const saveStep = (s) => {
    const e = stepEdit[s.key] || {};
    return run(s.key, () => api.patch(`/tx/${tx.id}/legal/${s.key}`, e), "Tahapan diperbarui.").then((ok) => ok && setStepEdit((x) => ({ ...x, [s.key]: undefined })));
  };
  const setS = (k, f, v) => setStepEdit((x) => ({ ...x, [k]: { ...(x[k] || {}), [f]: v } }));
  const uploadVersion = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    await run("ver:" + target.current, () => uploadTo(api, `/tx/${tx.id}/contracts/${target.current}/versions`, f), "Berkas kontrak diunggah. Para pihak perlu meninjau ulang.");
  };
  const checkIntegrity = async (c) => {
    try {
      const { data } = await api.get(`/tx/${tx.id}/contracts/${c.id}/verify`);
      setVerify((v) => ({ ...v, [c.id]: data }));
    } catch (er) {
      notify(errText(er), "error");
    }
  };

  return (
    <div className="space-y-4">
      <Note tone="blue">{legal.notice}</Note>
      <Panel title="Tahapan legalitas" desc="Setiap tahap punya penanggung jawab, tenggat, dan bukti.">
        <ol className="space-y-3">
          {legal.steps.map((s) => {
            const e = stepEdit[s.key];
            return (
              <li key={s.key} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-slate-100 text-[13px] font-bold grid place-items-center">{s.order}</span>
                  <p className="flex-1 min-w-[180px] font-bold text-[#101828]">{s.label}</p>
                  {s.overdue && <Badge tone="red">Lewat tenggat</Badge>}
                  <Badge tone={STEP_TONE[s.status]}>{s.status_label}</Badge>
                </div>
                <p className="mt-1 ml-9 text-[13px] text-slate-500">
                  {s.responsible_party}{s.responsible_name ? `: ${s.responsible_name}` : ""}{s.due_date ? ` · tenggat ${fmtDate(s.due_date)}` : ""}
                  {s.completed_at ? ` · selesai ${fmtDateTime(s.completed_at)} oleh ${s.completed_by}` : ""}
                </p>
                {s.evidence_note && <p className="mt-1 ml-9 text-[13px] text-slate-700">{s.evidence_note}</p>}
                {s.related_documents.length > 0 && (
                  <div className="mt-2 ml-9 flex flex-wrap gap-1.5">
                    {s.related_documents.map((d) => (
                      <button key={d.id} type="button" onClick={() => openDocLink(api, tx.id, d.id).catch((er) => notify(er.message, "error"))}
                        className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 h-7 text-[12px] font-semibold text-slate-700 hover:bg-slate-200">
                        <FileText className="w-3.5 h-3.5" /> {d.title} · {d.status_label}
                      </button>
                    ))}
                  </div>
                )}
                {legal.can_edit && (!e ? (
                  <Button className="mt-3 ml-9" size="sm" variant="ghost" onClick={() => setStepEdit((x) => ({ ...x, [s.key]: { doc_ids: [] } }))}>Perbarui</Button>
                ) : (
                  <div className="mt-3 rounded-2xl bg-slate-50 p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                    <Field label="Status">
                      <Select value={e.status || s.status} onChange={(v) => setS(s.key, "status", v)} options={Object.entries(legal.status).map(([value, label]) => ({ value, label }))} />
                    </Field>
                    <Field label="Nama penanggung jawab"><TextInput value={e.responsible_name ?? s.responsible_name} onChange={(v) => setS(s.key, "responsible_name", v)} placeholder="mis. Notaris A, S.H." /></Field>
                    <Field label="Tenggat"><TextInput type="date" value={e.due_date ?? s.due_date} onChange={(v) => setS(s.key, "due_date", v)} /></Field>
                    <Field label="Catatan / hasil (wajib bila selesai tanpa lampiran, ada masalah, atau tidak berlaku)" className="md:col-span-3">
                      <TextArea rows={2} value={e.evidence_note ?? ""} onChange={(v) => setS(s.key, "evidence_note", v)} />
                    </Field>
                    <div className="md:col-span-3"><DocPicker docs={docs} value={e.doc_ids || []} onChange={(v) => setS(s.key, "doc_ids", v)} /></div>
                    <div className="md:col-span-3 flex gap-2">
                      <Button size="sm" loading={busy === s.key} onClick={() => saveStep(s)}>Simpan</Button>
                      <Button size="sm" variant="ghost" onClick={() => setStepEdit((x) => ({ ...x, [s.key]: undefined }))}>Batal</Button>
                    </div>
                  </div>
                ))}
              </li>
            );
          })}
        </ol>
      </Panel>

      <Note tone="amber">{ct.notice}</Note>
      {ct.contracts.map((c) => {
        const f = cf[c.id] || {};
        const mineToSign = c.signatures.find((s) => s.is_me && s.status === "pending" && s.method === "electronic_approval");
        const v = verify[c.id];
        return (
          <Panel key={c.id} title={c.title} desc={`${c.kind_label} · versi ${c.current_version || "-"}`} actions={<Badge tone={CONTRACT_TONE[c.status]}>{c.status_label}</Badge>}>
            {c.versions.length > 0 && (
              <ul className="space-y-1 text-[13px]">
                {c.versions.slice().reverse().map((x) => (
                  <li key={x.version} className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">v{x.version}</span>
                    <span className="text-slate-500">{x.source === "template" ? `draf dari template ${x.template_name} v${x.template_version}` : `berkas ${x.filename || ""}`}, {x.by}, {fmtDateTime(x.at)}</span>
                    {x.note && <span className="text-slate-500">· {x.note}</span>}
                    <button type="button" className="text-[#001DF3] font-semibold" onClick={() => openDocLink(api, tx.id, c.document_id, x.doc_version).catch((er) => notify(er.message, "error"))}>Buka</button>
                  </li>
                ))}
              </ul>
            )}
            {["under_review", "approved"].includes(c.status) && (
              <p className="mt-3 text-[13px] text-slate-600">
                {c.approval.complete ? "Disetujui pembeli dan developer" : `Menunggu: ${c.approval.missing.join(", ")}`}
                {c.approval.need_validation && (c.approval.validated ? ". Sudah disahkan pihak berwenang." : ". Perlu disahkan notaris/PPAT dari berkas final.")}
              </p>
            )}
            {(c.validations || []).length > 0 && (
              <p className="mt-1 text-[13px] text-slate-600">Disahkan: {c.validations.map((x) => `${x.validator_role} ${x.validator_name} (v${x.version}, ${fmtDate(x.at)})`).join("; ")}</p>
            )}
            {c.signatures.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {c.signatures.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-2 text-[13px]">
                    <PenLine className="w-4 h-4 text-slate-400" />
                    <span className="font-semibold">{s.order}. {s.signer_name}</span>
                    <span className="text-slate-500">({PARTY_LABEL[s.signer_role] || s.signer_role}, {s.method_label})</span>
                    <Badge tone={SIGN_TONE[s.status]}>{s.status_label}</Badge>
                    {s.signed_at && <span className="text-slate-500">{fmtDateTime(s.signed_at)}</span>}
                    {ct.can_manage && s.method === "wet_ink" && ["pending", "waiting"].includes(s.status) && (
                      <Button size="sm" variant="ghost" onClick={() => setC(c.id, "record", s.id)}>Catat tanda tangan</Button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {ct.can_manage && ["draft", "revision_required"].includes(c.status) && (
                <>
                  <Button size="sm" variant="outline" icon={Upload} loading={busy === "ver:" + c.id} onClick={() => { target.current = c.id; fileRef.current && fileRef.current.click(); }}>Unggah berkas</Button>
                  <Button size="sm" loading={busy === "submit" + c.id} disabled={!c.current_version} onClick={() => post("submit" + c.id, `/contracts/${c.id}/submit`, {}, "Diajukan ke para pihak untuk ditinjau.")}>Ajukan untuk ditinjau</Button>
                </>
              )}
              {c.can_review && <Button size="sm" variant="green" icon={Check} loading={busy === "ok" + c.id} onClick={() => post("ok" + c.id, `/contracts/${c.id}/review`, { decision: "approve" }, "Persetujuan Anda dicatat.")}>Setujui isi</Button>}
              {c.can_review && <Button size="sm" variant="outline" onClick={() => setC(c.id, "revision", f.revision === undefined ? "" : undefined)}>Minta revisi</Button>}
              {ct.can_manage && c.status === "under_review" && c.approval.need_validation && !c.approval.validated && (
                <Button size="sm" variant="outline" icon={Scale} onClick={() => setC(c.id, "validate", f.validate ? undefined : { validator_name: "", validator_role: "Notaris/PPAT", note: "" })}>Catat pengesahan</Button>
              )}
              {ct.can_manage && c.status === "approved" && <Button size="sm" icon={PenLine} onClick={() => setC(c.id, "sign", f.sign ? undefined : { method: "electronic_approval" })}>Minta tanda tangan</Button>}
              {mineToSign && <Button size="sm" variant="green" icon={PenLine} onClick={() => setC(c.id, "mysign", f.mysign ? undefined : { typed_name: "", agree: false })}>Tanda tangani</Button>}
              {c.signatures.some((s) => s.status === "signed") && <Button size="sm" variant="ghost" icon={Fingerprint} onClick={() => checkIntegrity(c)}>Cek keaslian berkas</Button>}
              {ct.can_manage && !["signed", "cancelled"].includes(c.status) && <Button size="sm" variant="ghost" onClick={() => setC(c.id, "cancel", f.cancel === undefined ? "" : undefined)}>Batalkan</Button>}
            </div>

            {v && (
              <p className={`mt-3 rounded-xl p-3 text-[13px] ${v.intact ? "bg-[#00B512]/10 text-[#007A0C]" : "bg-red-50 text-red-700"}`}>
                {v.intact ? "Berkas sama persis dengan yang ditandatangani." : "Berkas berbeda dari yang ditandatangani. Jangan dipakai; hubungi developer."} Sidik SHA-256: {v.document_sha256.slice(0, 16)}…
              </p>
            )}
            {f.revision !== undefined && (
              <div className="mt-3 flex flex-col sm:flex-row gap-2">
                <TextInput value={f.revision} onChange={(x) => setC(c.id, "revision", x)} placeholder="Bagian yang perlu direvisi" />
                <Button size="sm" variant="danger" disabled={!f.revision} onClick={() => post("rev" + c.id, `/contracts/${c.id}/review`, { decision: "revision", note: f.revision }, "Permintaan revisi dikirim.").then((ok) => ok && setC(c.id, "revision", undefined))}>Kirim</Button>
              </div>
            )}
            {f.validate && (
              <div className="mt-3 rounded-2xl bg-slate-50 p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                <Field label="Nama yang mengesahkan"><TextInput value={f.validate.validator_name} onChange={(x) => setC(c.id, "validate", { ...f.validate, validator_name: x })} placeholder="Notaris A, S.H., M.Kn." /></Field>
                <Field label="Jabatan"><TextInput value={f.validate.validator_role} onChange={(x) => setC(c.id, "validate", { ...f.validate, validator_role: x })} /></Field>
                <Field label="Catatan"><TextInput value={f.validate.note} onChange={(x) => setC(c.id, "validate", { ...f.validate, note: x })} /></Field>
                <p className="md:col-span-3 text-[12px] text-slate-500">Catat hanya bila pihak berwenang benar-benar sudah memeriksa berkas final versi terakhir.</p>
                <Button size="sm" className="md:col-span-3 justify-self-start" onClick={() => post("val" + c.id, `/contracts/${c.id}/validate`, f.validate, "Pengesahan dicatat.").then((ok) => ok && setC(c.id, "validate", undefined))}>Simpan pengesahan</Button>
              </div>
            )}
            {f.sign && (
              <div className="mt-3 rounded-2xl bg-slate-50 p-4 space-y-3">
                <Field label="Metode">
                  <Select value={f.sign.method} onChange={(x) => setC(c.id, "sign", { ...f.sign, method: x })}
                    options={ct.sign_methods.map((m) => ({ value: m.key, label: m.available ? m.label : `${m.label} (belum tersedia)` }))} />
                </Field>
                <p className="text-[12px] text-slate-600">{(ct.sign_methods.find((m) => m.key === f.sign.method) || {}).note}</p>
                <p className="text-[12px] text-slate-500">Urutan: pembeli lalu developer. Notaris/saksi bisa ditambahkan untuk tanda tangan basah.</p>
                <Button size="sm" onClick={() => post("sig" + c.id, `/contracts/${c.id}/signature-requests`, { method: f.sign.method }, "Permintaan tanda tangan dikirim.").then((ok) => ok && setC(c.id, "sign", undefined))}>Kirim permintaan</Button>
              </div>
            )}
            {f.mysign && (
              <div className="mt-3 rounded-2xl border-2 border-[#00B512]/30 p-4 space-y-3">
                <p className="text-[13px] text-slate-700">Buka dan baca berkas versi {c.current_version} dulu. Ini persetujuan elektronik di Huniaja (bukan tanda tangan tersertifikasi). Waktu, alamat IP, perangkat, dan sidik berkas dicatat.</p>
                <Field label="Ketik nama lengkap Anda"><TextInput value={f.mysign.typed_name} onChange={(x) => setC(c.id, "mysign", { ...f.mysign, typed_name: x })} /></Field>
                <label className="flex items-start gap-2 text-sm cursor-pointer">
                  <input type="checkbox" className="mt-1" checked={f.mysign.agree} onChange={(x) => setC(c.id, "mysign", { ...f.mysign, agree: x.target.checked })} />
                  Saya sudah membaca berkas ini dan menyetujuinya secara elektronik.
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="green" disabled={!f.mysign.agree || !f.mysign.typed_name.trim()} onClick={() => post("me" + c.id, `/contracts/${c.id}/signatures/${mineToSign.id}/sign`, f.mysign, "Tanda tangan Anda tercatat.").then((ok) => ok && setC(c.id, "mysign", undefined))}>Setujui dan tanda tangani</Button>
                  <Button size="sm" variant="danger" onClick={() => setC(c.id, "decline", "")}>Tolak</Button>
                </div>
                {f.decline !== undefined && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <TextInput value={f.decline} onChange={(x) => setC(c.id, "decline", x)} placeholder="Alasan menolak" />
                    <Button size="sm" variant="danger" disabled={!f.decline} onClick={() => post("dec" + c.id, `/contracts/${c.id}/signatures/${mineToSign.id}/decline`, { reason: f.decline }, "Penolakan dikirim ke developer.")}>Kirim</Button>
                  </div>
                )}
              </div>
            )}
            {f.record && (
              <div className="mt-3 rounded-2xl bg-slate-50 p-4 space-y-3">
                <DocPicker docs={docs} value={f.recordDocs || []} onChange={(x) => setC(c.id, "recordDocs", x)} label="Hasil pindaian yang sudah ditandatangani" />
                <Field label="Tanggal tanda tangan"><TextInput type="date" value={f.recordAt || ""} onChange={(x) => setC(c.id, "recordAt", x)} /></Field>
                <Button size="sm" disabled={!(f.recordDocs || []).length} onClick={() => post("rec" + c.id, `/contracts/${c.id}/signatures/${f.record}/record`, { evidence_doc_ids: f.recordDocs, signed_at: f.recordAt || undefined }, "Tanda tangan basah dicatat.").then((ok) => ok && setC(c.id, "record", undefined))}>Simpan</Button>
              </div>
            )}
            {f.cancel !== undefined && (
              <div className="mt-3 flex flex-col sm:flex-row gap-2">
                <TextInput value={f.cancel} onChange={(x) => setC(c.id, "cancel", x)} placeholder="Alasan pembatalan" />
                <Button size="sm" variant="danger" disabled={!f.cancel} onClick={() => post("can" + c.id, `/contracts/${c.id}/cancel`, { reason: f.cancel }, "Kontrak dibatalkan.")}>Batalkan kontrak</Button>
              </div>
            )}
          </Panel>
        );
      })}
      <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={uploadVersion} />

      {ct.can_manage && (
        <Panel title="Buat kontrak" desc="Dari template menghasilkan draf untuk diperiksa. Berkas final tetap dari notaris/PPAT atau bagian legal.">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Jenis"><Select value={nc.kind} onChange={(v) => setNc({ ...nc, kind: v, template_id: "" })} options={Object.entries(ct.kinds).map(([value, label]) => ({ value, label }))} /></Field>
            <Field label="Judul"><TextInput value={nc.title} onChange={(v) => setNc({ ...nc, title: v })} placeholder="Opsional" /></Field>
            <Field label="Template">
              <Select value={nc.template_id} onChange={(v) => setNc({ ...nc, template_id: v })}
                options={[{ value: "", label: "Tanpa template (unggah berkas)" }, ...ct.templates.filter((t) => t.kind === nc.kind).map((t) => ({ value: t.id, label: `${t.name} v${t.version}` }))]} />
            </Field>
          </div>
          <Button className="mt-4" icon={Plus} loading={busy === "nc"} onClick={() => post("nc", "/contracts", nc, "Kontrak dibuat.").then((ok) => ok && setNc({ kind: nc.kind, title: "", template_id: "" }))}>Buat</Button>
        </Panel>
      )}
      <Note>
        Tanda tangan elektronik tersertifikasi (PSrE) {ct.certified_provider ? `terhubung lewat ${ct.certified_provider}` : `belum terhubung. Pilihan penyedia: ${ct.provider_candidates.map((p) => p.label).join(", ")}`}.
        Sementara itu tersedia persetujuan elektronik di Huniaja dan pencatatan tanda tangan basah, keduanya dengan sidik berkas untuk cek keaslian.
      </Note>
    </div>
  );
}

/* ======================= Akad & serah terima ======================= */
export function AkadHandover({ tx, api, reload }) {
  const notify = useNotify();
  const [ho, loadHo, error] = useLoad(api, `/tx/${tx.id}/handover`);
  const refresh = async () => {
    await loadHo();
    reload();
  };
  const [busy, run] = useAction(refresh);
  const [f, setF] = useState({ kind: "akad", at: "", place: "", notary: "", bank: tx.financing_bank || "", note: "", required_docs: [] });
  const [ap, setAp] = useState({});
  const [keys, setKeys] = useState(null);
  const [confirmNote, setConfirmNote] = useState("");
  const [override, setOverride] = useState("");
  const [newItem, setNewItem] = useState("");
  const photoRef = useRef(null);
  const docs = tx.documents || [];
  const me = tx.my_role;
  const staff = tx.can.schedule;

  const setA = (id, k, v) => setAp((s) => ({ ...s, [id]: { ...(s[id] || {}), [k]: v } }));
  const patchAppt = (a, body, ok) => run("ap" + a.id, () => api.patch(`/tx/${tx.id}/appointments/${a.id}`, body), ok).then((r) => r && setAp((s) => ({ ...s, [a.id]: undefined })));
  const attend = (a, status, extra = {}) => run("at" + a.id, () => api.post(`/tx/${tx.id}/appointments/${a.id}/attendance`, { status, ...extra }), "Kehadiran dicatat.");
  const create = () => run("new", () => api.post(`/tx/${tx.id}/appointments`, { ...f, at: f.at ? new Date(f.at).toISOString() : "" }), "Jadwal dibuat. Semua pihak diminta konfirmasi.")
    .then((ok) => ok && setF({ ...f, at: "", place: "", note: "", required_docs: [] }));
  const uploadPhoto = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    await run("photo", () => uploadTo(api, `/tx/${tx.id}/documents?category=foto_serah_terima`, file), "Foto disimpan.");
  };
  const DOC_OPTS = [["ktp", "KTP"], ["npwp", "NPWP"], ["kk", "Kartu Keluarga"], ["sp3k", "SP3K"], ["ppjb", "PPJB"], ["sertifikat", "Sertifikat"], ["bukti_bayar", "Bukti pembayaran"]];

  return (
    <div className="space-y-4">
      <Panel title="Jadwal" desc="Akad, survei, pertemuan notaris, dan serah terima. Setiap pihak mengonfirmasi kehadirannya.">
        {tx.appointments.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada jadwal.</p>
        ) : (
          <ul className="space-y-3">
            {tx.appointments.map((a) => {
              const mine = (a.attendees || []).find((x) => x.user_id && x.role === me);
              const open = !["completed", "cancelled"].includes(a.status);
              const e = ap[a.id];
              return (
                <li key={a.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <CalendarClock className="w-5 h-5 text-[#001DF3]" />
                    <p className="flex-1 min-w-[180px] font-bold text-[#101828]">{a.kind_label}: {fmtDateTime(a.at)}</p>
                    <Badge tone={APPT_TONE[a.status] || "slate"}>{a.status_label || a.status}</Badge>
                  </div>
                  <p className="mt-1 ml-7 text-[13px] text-slate-500">{[a.place, a.notary && `Notaris/PPAT ${a.notary}`, a.bank && `Bank ${a.bank}`, a.note].filter(Boolean).join(" · ")}</p>
                  {(a.required_docs_labels || []).length > 0 && <p className="mt-1 ml-7 text-[13px] text-slate-600">Bawa: {a.required_docs_labels.join(", ")}</p>}
                  {(a.attendees || []).length > 0 && (
                    <div className="mt-2 ml-7 flex flex-wrap gap-1.5">
                      {a.attendees.map((x, i) => (
                        <span key={i} className={`inline-flex items-center gap-1 rounded-full px-2.5 h-7 text-[12px] font-semibold ${x.status === "confirmed" ? "bg-[#00B512]/10 text-[#007A0C]" : x.status === "declined" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}
                          title={x.note || ""}>
                          {PARTY_LABEL[x.role] || x.role}{x.name && x.role !== "buyer" && x.role !== "developer" ? ` ${x.name}` : ""}: {ATT_LABEL[x.status]}
                        </span>
                      ))}
                    </div>
                  )}
                  {a.evidence_note && <p className="mt-2 ml-7 text-[13px] text-slate-700">Catatan: {a.evidence_note}</p>}
                  {open && (
                    <div className="mt-3 ml-7 flex flex-wrap gap-2">
                      {mine && mine.status !== "confirmed" && <Button size="sm" variant="green" icon={Check} loading={busy === "at" + a.id} onClick={() => attend(a, "confirmed")}>Saya hadir</Button>}
                      {mine && <Button size="sm" variant="ghost" onClick={() => setA(a.id, "decline", "")}>Tidak bisa hadir</Button>}
                      {staff && (
                        <>
                          {a.notary && <Button size="sm" variant="ghost" onClick={() => attend(a, "confirmed", { party: "notary" })}>Notaris konfirmasi</Button>}
                          {a.bank && <Button size="sm" variant="ghost" onClick={() => attend(a, "confirmed", { party: "bank" })}>Bank konfirmasi</Button>}
                          <Button size="sm" variant="outline" onClick={() => setA(a.id, "mode", "reschedule")}>Jadwal ulang</Button>
                          <Button size="sm" onClick={() => setA(a.id, "mode", "complete")}>Selesai</Button>
                          <Button size="sm" variant="ghost" onClick={() => setA(a.id, "mode", "cancel")}>Batalkan</Button>
                        </>
                      )}
                    </div>
                  )}
                  {e && e.decline !== undefined && (
                    <div className="mt-3 ml-7 flex flex-col sm:flex-row gap-2">
                      <TextInput value={e.decline} onChange={(v) => setA(a.id, "decline", v)} placeholder="Alasan, atau usul waktu lain" />
                      <Button size="sm" variant="danger" disabled={!e.decline} onClick={() => attend(a, "declined", { note: e.decline }).then((ok) => ok && setAp((s) => ({ ...s, [a.id]: undefined })))}>Kirim</Button>
                    </div>
                  )}
                  {e && e.mode === "reschedule" && (
                    <div className="mt-3 ml-7 flex flex-col sm:flex-row gap-2">
                      <TextInput type="datetime-local" value={e.at || ""} onChange={(v) => setA(a.id, "at", v)} />
                      <TextInput value={e.reason || ""} onChange={(v) => setA(a.id, "reason", v)} placeholder="Alasan (opsional)" />
                      <Button size="sm" disabled={!e.at} onClick={() => patchAppt(a, { at: new Date(e.at).toISOString(), reason: e.reason }, "Jadwal diubah. Semua pihak diminta konfirmasi ulang.")}>Simpan</Button>
                    </div>
                  )}
                  {e && e.mode === "complete" && (
                    <div className="mt-3 ml-7 space-y-2">
                      <DocPicker docs={docs} value={e.docs || []} onChange={(v) => setA(a.id, "docs", v)} label={a.kind === "akad" ? "Bukti akad (wajib dokumen atau catatan)" : "Lampiran (opsional)"} />
                      <TextInput value={e.reason || ""} onChange={(v) => setA(a.id, "reason", v)} placeholder="Catatan pelaksanaan" />
                      <Button size="sm" variant="green" onClick={() => patchAppt(a, { status: "completed", evidence_doc_ids: e.docs || [], reason: e.reason }, "Jadwal ditandai selesai.")}>Tandai selesai</Button>
                    </div>
                  )}
                  {e && e.mode === "cancel" && (
                    <div className="mt-3 ml-7 flex flex-col sm:flex-row gap-2">
                      <TextInput value={e.reason || ""} onChange={(v) => setA(a.id, "reason", v)} placeholder="Alasan pembatalan" />
                      <Button size="sm" variant="danger" disabled={!e.reason} onClick={() => patchAppt(a, { status: "cancelled", reason: e.reason }, "Jadwal dibatalkan.")}>Batalkan jadwal</Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {staff && (
        <Panel title="Buat jadwal">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Jenis">
              <Select value={f.kind} onChange={(v) => setF({ ...f, kind: v })} options={[
                { value: "akad", label: "Akad" }, { value: "survey", label: "Survei lokasi" }, { value: "notary", label: "Pertemuan notaris" },
                { value: "handover", label: "Serah terima" }, { value: "other", label: "Lainnya" },
              ]} />
            </Field>
            <Field label="Tanggal & jam"><TextInput type="datetime-local" value={f.at} onChange={(v) => setF({ ...f, at: v })} /></Field>
            <Field label="Tempat"><TextInput value={f.place} onChange={(v) => setF({ ...f, place: v })} /></Field>
            <Field label="Notaris / PPAT"><TextInput value={f.notary} onChange={(v) => setF({ ...f, notary: v })} placeholder="Bila ada" /></Field>
            <Field label="Bank"><TextInput value={f.bank} onChange={(v) => setF({ ...f, bank: v })} placeholder="Bila KPR" /></Field>
            <Field label="Catatan"><TextInput value={f.note} onChange={(v) => setF({ ...f, note: v })} /></Field>
          </div>
          <Field label="Dokumen yang perlu dibawa" className="mt-3">
            <div className="flex flex-wrap gap-2">
              {DOC_OPTS.map(([k, l]) => (
                <label key={k} className={`inline-flex items-center gap-1.5 rounded-full border px-3 h-8 text-[13px] cursor-pointer ${f.required_docs.includes(k) ? "border-[#001DF3] bg-[#001DF3]/5 text-[#001DF3]" : "border-slate-200"}`}>
                  <input type="checkbox" className="sr-only" checked={f.required_docs.includes(k)} onChange={(e) => setF({ ...f, required_docs: e.target.checked ? [...f.required_docs, k] : f.required_docs.filter((x) => x !== k) })} />
                  {l}
                </label>
              ))}
            </div>
          </Field>
          <Button className="mt-4" icon={CalendarClock} onClick={create} loading={busy === "new"} disabled={!f.at}>Simpan jadwal</Button>
        </Panel>
      )}

      {error && <Note tone="amber">{error}</Note>}
      {ho && (
        <Panel title="Serah terima unit" desc="AJB, pelunasan, daftar periksa, foto kondisi, kunci, dan konfirmasi pembeli." actions={<Badge tone={ho.status === "handed_over" ? "green" : ho.status === "issues" ? "red" : ho.status === "ready" ? "blue" : "slate"}>{ho.status_label}</Badge>}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[13px]">
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="font-bold text-[#101828] flex items-center gap-1.5"><Scale className="w-4 h-4" /> AJB</p>
              {ho.ajb.length ? ho.ajb.map((s) => <p key={s.key} className="text-slate-600">{s.label}: {s.status_label}</p>) : <p className="text-slate-500">Lihat tab Legal & kontrak.</p>}
            </div>
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="font-bold text-[#101828] flex items-center gap-1.5"><ClipboardCheck className="w-4 h-4" /> Pelunasan</p>
              <p className="text-slate-600">Dibayar {rupiah(ho.payment.paid)}, sisa tagihan {rupiah(ho.payment.outstanding)}</p>
              <p className={ho.final_payment.confirmed ? "text-[#007A0C] font-semibold" : "text-slate-500"}>
                {ho.final_payment.confirmed ? `Dikonfirmasi ${ho.final_payment.by}, ${fmtDate(ho.final_payment.at)}` : "Belum dikonfirmasi"}
              </p>
              {ho.final_payment.override_reason && <p className="text-amber-800">Catatan: {ho.final_payment.override_reason}</p>}
            </div>
            <div className="rounded-2xl bg-slate-50 p-3">
              <p className="font-bold text-[#101828] flex items-center gap-1.5"><KeyRound className="w-4 h-4" /> Kunci</p>
              <p className="text-slate-600">{ho.keys.handed_over ? `${ho.keys.count} kunci diterima ${ho.keys.received_by}, ${fmtDate(ho.keys.at)}` : "Belum diserahkan"}</p>
              {ho.appointment && <p className="text-slate-600">Jadwal: {fmtDateTime(ho.appointment.at)}</p>}
            </div>
          </div>

          <h3 className="mt-5 text-sm font-bold text-[#101828]">Daftar periksa</h3>
          <ul className="mt-2 divide-y divide-slate-100">
            {ho.checklist.map((c) => (
              <li key={c.key} className="py-2 flex items-center gap-3 text-[13px]">
                <input type="checkbox" disabled={!ho.can_edit || busy === "chk"} checked={c.done} aria-label={c.label}
                  onChange={(e) => run("chk", () => api.patch(`/tx/${tx.id}/handover`, { checklist: [{ key: c.key, done: e.target.checked }] }))} />
                <span className={`flex-1 ${c.done ? "text-[#101828]" : "text-slate-600"}`}>{c.label}</span>
                {c.done && c.by && <span className="text-[12px] text-slate-400">{c.by}</span>}
              </li>
            ))}
          </ul>
          {ho.can_edit && (
            <div className="mt-2 flex gap-2">
              <TextInput value={newItem} onChange={setNewItem} placeholder="Tambah poin periksa" />
              <Button size="sm" variant="outline" icon={Plus} disabled={!newItem.trim()} onClick={() => run("item", () => api.patch(`/tx/${tx.id}/handover`, { add_item: newItem })).then((ok) => ok && setNewItem(""))}>Tambah</Button>
            </div>
          )}

          <h3 className="mt-5 text-sm font-bold text-[#101828]">Foto kondisi unit ({ho.photos.length})</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {ho.photos.map((p) => (
              <button key={p.id} type="button" onClick={() => openDocLink(api, tx.id, p.id).catch((er) => notify(er.message, "error"))}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 h-8 text-[12px] font-semibold hover:bg-slate-200">
                <Camera className="w-3.5 h-3.5" /> {fmtDate(p.at)} · {p.by}
              </button>
            ))}
            {ho.can_edit && <Button size="sm" variant="outline" icon={Camera} loading={busy === "photo"} onClick={() => photoRef.current && photoRef.current.click()}>Tambah foto</Button>}
          </div>
          <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={uploadPhoto} />

          {ho.can_edit && (
            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
                <p className="text-sm font-bold text-[#101828]">Konfirmasi pelunasan</p>
                {me === "admin" && ho.payment.outstanding > 0 && (
                  <TextInput value={override} onChange={setOverride} placeholder="Alasan bila masih ada sisa (mis. pelunasan lewat pencairan KPR)" />
                )}
                <Button size="sm" disabled={ho.final_payment.confirmed} loading={busy === "fp"} onClick={() => run("fp", () => api.post(`/tx/${tx.id}/handover/final-payment`, { override_reason: override }), "Pelunasan dikonfirmasi.")}>
                  {ho.final_payment.confirmed ? "Sudah dikonfirmasi" : "Konfirmasi pelunasan"}
                </Button>
              </div>
              <div className="rounded-2xl border border-slate-200 p-4 space-y-2">
                <p className="text-sm font-bold text-[#101828]">Penyerahan kunci</p>
                {keys ? (
                  <>
                    <div className="grid grid-cols-[90px_1fr] gap-2">
                      <TextInput inputMode="numeric" value={keys.count} onChange={(v) => setKeys({ ...keys, count: v })} placeholder="Jumlah" />
                      <TextInput value={keys.received_by} onChange={(v) => setKeys({ ...keys, received_by: v })} placeholder="Nama penerima" />
                    </div>
                    <Button size="sm" disabled={!keys.received_by.trim()} onClick={() => run("keys", () => api.patch(`/tx/${tx.id}/handover`, { keys: { handed_over: true, count: keys.count, received_by: keys.received_by } }), "Penyerahan kunci dicatat.").then((ok) => ok && setKeys(null))}>Simpan</Button>
                  </>
                ) : (
                  <Button size="sm" variant="outline" icon={KeyRound} onClick={() => setKeys({ count: ho.keys.count || "", received_by: ho.keys.received_by || tx.buyer_name || "" })}>Catat penyerahan kunci</Button>
                )}
              </div>
            </div>
          )}

          {ho.buyer_confirmation.status === "issues" && <Note tone="amber">Catatan pembeli: {ho.buyer_confirmation.note}</Note>}
          {ho.can_confirm && (
            <div className="mt-5 rounded-2xl border-2 border-[#001DF3]/20 p-4 space-y-2">
              <p className="text-sm font-bold text-[#101828]">Konfirmasi penerimaan unit</p>
              <p className="text-[13px] text-slate-600">{ho.ready ? "Semua poin sudah beres. Periksa unit lalu konfirmasi." : "Bisa dikonfirmasi setelah pelunasan, kunci, dan semua poin periksa beres. Ada kekurangan? Tulis catatan."}</p>
              <TextInput value={confirmNote} onChange={setConfirmNote} placeholder="Catatan (wajib bila ada kekurangan)" />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="green" icon={Check} disabled={!ho.ready} loading={busy === "acc"} onClick={() => run("acc", () => api.post(`/tx/${tx.id}/handover/confirm`, { decision: "accept", note: confirmNote }), "Terima kasih. Serah terima selesai.")}>Unit saya terima</Button>
                <Button size="sm" variant="danger" icon={AlertTriangle} disabled={!confirmNote.trim()} loading={busy === "iss"} onClick={() => run("iss", () => api.post(`/tx/${tx.id}/handover/confirm`, { decision: "issues", note: confirmNote }), "Catatan dikirim ke developer.")}>Ada kekurangan</Button>
              </div>
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" icon={FileText} onClick={() => openProtected(api, `/tx/${tx.id}/handover/report`).catch((er) => notify(er.message, "error"))}>Laporan serah terima</Button>
            {ho.report_number && <span className="self-center text-[13px] text-slate-500">No. {ho.report_number}</span>}
            {ho.bast && <span className="self-center text-[13px] text-slate-500">BAST resmi: {ho.bast.status_label}</span>}
          </div>
        </Panel>
      )}
    </div>
  );
}

/* ====================== Template kontrak (dashboard) ====================== */
export function ContractTemplates({ api }) {
  const [d, load, error] = useLoad(api, "/contract-templates");
  const [busy, run] = useAction(load);
  const [edit, setEdit] = useState(null);
  if (error) return <Note tone="amber">{error}</Note>;
  if (!d) return <Loading />;
  const save = () => run("save", () => (edit.id ? api.patch(`/contract-templates/${edit.id}`, edit) : api.post("/contract-templates", edit)), "Template disimpan.").then((ok) => ok && setEdit(null));
  return (
    <div className="space-y-4">
      <Note tone="amber">Template hanya menghasilkan draf. Isinya wajib diperiksa notaris/PPAT atau bagian legal sebelum dipakai. Huniaja bukan konsultan hukum.</Note>
      <Panel title="Template kontrak" actions={!edit && <Button size="sm" icon={Plus} onClick={() => setEdit({ kind: "ppjb", name: "", body: "" })}>Template baru</Button>}>
        {d.templates.length === 0 ? <p className="text-sm text-slate-500">Belum ada template.</p> : (
          <ul className="divide-y divide-slate-100 -my-2">
            {d.templates.map((t) => (
              <li key={t.id} className="py-3 flex flex-wrap items-center gap-2">
                <FileText className="w-5 h-5 text-[#001DF3]" />
                <p className="flex-1 min-w-[180px] font-bold text-[#101828]">{t.name} <span className="text-[12px] font-semibold text-slate-400">v{t.version} · {t.kind_label} · {t.owner_name}</span></p>
                <Badge tone={t.active ? "green" : "slate"}>{t.active ? "Aktif" : "Nonaktif"}</Badge>
                {t.editable && <Button size="sm" variant="ghost" onClick={() => setEdit({ id: t.id, kind: t.kind, name: t.name, body: t.body })}>Ubah</Button>}
                {t.editable && <Button size="sm" variant="ghost" onClick={() => run("t" + t.id, () => api.patch(`/contract-templates/${t.id}`, { active: !t.active }))}>{t.active ? "Nonaktifkan" : "Aktifkan"}</Button>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {edit && (
        <Panel title={edit.id ? "Ubah template" : "Template baru"} desc="Mengubah isi membuat versi baru. Kontrak yang sudah dibuat tetap memakai versi lamanya.">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Nama"><TextInput value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} /></Field>
            <Field label="Jenis"><Select value={edit.kind} onChange={(v) => setEdit({ ...edit, kind: v })} options={Object.entries(d.kinds).map(([value, label]) => ({ value, label }))} /></Field>
          </div>
          <Field label="Isi" className="mt-3" hint={`Isian otomatis: ${d.placeholders.map((p) => `{{${p}}}`).join(" ")}`}>
            <TextArea rows={14} value={edit.body} onChange={(v) => setEdit({ ...edit, body: v })} />
          </Field>
          <div className="mt-4 flex gap-2">
            <Button loading={busy === "save"} disabled={!edit.name.trim() || !edit.body.trim()} onClick={save}>Simpan</Button>
            <Button variant="ghost" onClick={() => setEdit(null)}>Batal</Button>
          </div>
        </Panel>
      )}
    </div>
  );
}

/* ====================== Retensi data (super admin) ====================== */
export function RetentionPanel({ api }) {
  const [d, load, error] = useLoad(api, "/admin/documents/retention");
  const [busy, run] = useAction(load);
  const [confirm, setConfirm] = useState("");
  if (error) return <Note tone="amber">{error}</Note>;
  if (!d) return <Loading />;
  return (
    <Panel title="Retensi dokumen pribadi" desc={`Masa simpan ${d.days} hari untuk transaksi yang batal.`} actions={<Button size="sm" variant="ghost" icon={RefreshCw} onClick={load}>Muat ulang</Button>}>
      <ul className="space-y-1.5 text-[13px] text-slate-700 list-disc pl-5">{d.policy.map((p) => <li key={p}>{p}</li>)}</ul>
      <h3 className="mt-4 text-sm font-bold text-[#101828]">Siap dihapus ({d.candidates.length} transaksi)</h3>
      {d.candidates.length === 0 ? <p className="mt-1 text-sm text-slate-500">Tidak ada.</p> : (
        <>
          <ul className="mt-2 space-y-1 text-[13px]">
            {d.candidates.map((c) => <li key={c.transaction_id}>{c.code}: {c.documents} dokumen, ditutup {fmtDate(c.closed_at)}</li>)}
          </ul>
          <div className="mt-3 flex flex-col sm:flex-row gap-2">
            <TextInput value={confirm} onChange={setConfirm} placeholder="Ketik HAPUS untuk konfirmasi" />
            <Button variant="danger" disabled={confirm !== "HAPUS"} loading={busy === "apply"} onClick={() => run("apply", () => api.post("/admin/documents/retention/apply", { confirm }), "Dokumen pribadi lama dihapus.").then((ok) => ok && setConfirm(""))}>Hapus permanen</Button>
          </div>
        </>
      )}
    </Panel>
  );
}
