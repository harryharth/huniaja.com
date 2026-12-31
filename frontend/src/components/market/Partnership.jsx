import React, { useEffect, useMemo, useState } from "react";
import { FileSignature, Printer, Upload, Send, RotateCcw, Plus, CheckCircle2, AlertTriangle, FileText, Download } from "lucide-react";
import { Badge, Button, Empty, Field, Loading, PageHeader, Panel, Select, TextArea, TextInput, useNotify } from "../../pages/admin/dashboard/ui";
import { useFetch } from "./Sections";
import { useDevCan } from "../developer/devAccess";
import { errText, fmtDateTime, openProtected, rupiah, uploadTo } from "../../lib/market";

/* Pilar 3: Perjanjian Kerja Sama (PKS) developer dengan Huniaja.
   Developer: membaca, menyetujui, minta perubahan, cetak, unggah pindaian bertanda tangan.
   Admin: template ber-versi, membuat dan mengirim PKS, mengakhiri. */

const TONE = { draft: "slate", offered: "amber", changes_requested: "amber", accepted: "green", expired: "red", terminated: "red", superseded: "slate", cancelled: "slate" };
const pct = (n) => `${String(n).replace(".", ",")}%`;
const tgl = (iso) => (iso ? new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }) : "-");

function TermsSummary({ ag }) {
  const t = ag.terms || {};
  const ex = ag.example || {};
  const rows = [
    ["Komisi jual beli", pct(t.sale_pct)],
    ["Komisi sewa", t.rent_pct ? pct(t.rent_pct) : "Tidak termasuk"],
    ["Komisi jatuh tempo", ag.trigger_label],
    ["Batas bayar", `${t.pay_days} hari setelah tagihan diterima`],
    ["PPN", t.ppn_pct ? `${t.ppn_pct}% ditambahkan pada tagihan` : "Tidak dipungut"],
    ["PPh 23 dipotong developer", t.pph_pct ? pct(t.pph_pct) : "Tidak ada"],
    ["Masa berlaku", `${t.term_months} bulan`],
    ["Objek", ag.scope === "all" ? "Semua proyek developer" : `${(ag.project_ids || []).length} proyek terpilih`],
  ];
  return (
    <div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 border-b border-slate-100 pb-1.5">
            <dt className="text-slate-500">{k}</dt>
            <dd className="font-semibold text-slate-800 text-right">{v}</dd>
          </div>
        ))}
      </dl>
      {ex.value ? (
        <p className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-[13px] text-slate-600">
          Contoh untuk transaksi {rupiah(ex.value)}: komisi {rupiah(ex.base)}
          {ex.ppn ? ` + PPN ${rupiah(ex.ppn)}` : ""}
          {ex.pph ? ` − PPh 23 ${rupiah(ex.pph)}` : ""} = ditransfer developer <b>{rupiah(ex.developer_transfers)}</b>.
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------- developer ------------------------------- */
export function DeveloperPartnership({ api, user }) {
  const notify = useNotify();
  const { data, reload } = useFetch(api, "/dev/partner-agreements");
  const [form, setForm] = useState({ signer_name: "", signer_title: "", agree: false, authorized: false });
  const [note, setNote] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState("");
  const sign = useDevCan()("pks.sign"); // Pilar 3: hanya peran yang boleh menandatangani PKS yang melihat tombolnya.

  if (!data) return <Loading />;
  if (Array.isArray(data)) return <Panel><Empty title="Data PKS belum bisa dimuat" desc="Muat ulang halaman sebentar lagi." /></Panel>;
  const offered = data.items.find((x) => x.state === "offered");
  const others = data.items.filter((x) => x !== offered);
  const verified = user.status === "active";

  const run = async (key, fn, okText) => {
    setBusy(key);
    try {
      await fn();
      if (okText) notify(okText);
      await reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const accept = () =>
    run("accept", () => api.post(`/dev/partner-agreements/${offered.id}/accept`, { ...form, text_hash: offered.text_hash }), "Perjanjian disetujui. Terima kasih.");
  const askChanges = () =>
    run("changes", async () => {
      await api.post(`/dev/partner-agreements/${offered.id}/request-changes`, { note });
      setNote("");
      setAsking(false);
    }, "Permintaan perubahan terkirim ke tim Huniaja.");
  const requestPks = () => run("request", () => api.post("/dev/partner-agreements/request", {}), "Permintaan PKS terkirim. Tim Huniaja akan menyiapkannya.");
  const uploadScan = (ag) => (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (f) run("scan", () => uploadTo(api, `/partner-agreements/${ag.id}/scan`, f), "Pindaian tersimpan.");
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Perjanjian kerja sama" desc="Perjanjian tertulis antara perusahaan Anda dan Huniaja tentang penayangan proyek dan komisi." />

      {data.active ? (
        <div className="flex gap-3 rounded-2xl border border-[#00B512]/30 bg-[#00B512]/[0.06] p-4 text-sm text-[#0B5D16]">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <p>PKS <b>{data.active.code}</b> aktif sampai {tgl(data.active.effective_until)}.</p>
        </div>
      ) : data.required && !offered ? (
        <div className="flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <div>
            <p className="font-bold">Belum ada PKS aktif</p>
            <p className="mt-0.5">Proyek Anda baru bisa disetujui tayang setelah ada perjanjian kerja sama yang Anda setujui.</p>
            {data.requested_at ? (
              <p className="mt-2">Permintaan terkirim {fmtDateTime(data.requested_at)}. Tim Huniaja sedang menyiapkannya.</p>
            ) : sign && (
              <Button size="sm" className="mt-2" icon={Send} loading={busy === "request"} onClick={requestPks}>Minta PKS ke Huniaja</Button>
            )}
          </div>
        </div>
      ) : null}

      {offered && (
        <Panel title={`Menunggu persetujuan Anda: ${offered.code}`} desc="Baca seluruh isi perjanjian. Isi yang Anda setujui dikunci dengan sidik dokumen.">
          <TermsSummary ag={offered} />
          <pre className="mt-4 max-h-[420px] overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-[13px] leading-relaxed text-slate-800 font-sans">{offered.rendered}</pre>
          <div className="mt-2">
            <Button size="sm" variant="ghost" icon={Printer} onClick={() => openProtected(api, `/partner-agreements/${offered.id}/print`)}>Buka versi cetak</Button>
          </div>
          {!verified ? (
            <p className="mt-4 text-sm text-amber-800">Akun Anda belum diverifikasi admin, jadi perjanjian belum bisa disetujui.</p>
          ) : !sign ? (
            <p className="mt-4 text-sm text-slate-600">Persetujuan PKS dilakukan oleh Company Owner atau peran yang berwenang menandatangani.</p>
          ) : (
            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
              <Field label="Nama penanda tangan"><TextInput value={form.signer_name} onChange={(v) => setForm({ ...form, signer_name: v })} placeholder="Sesuai akta / KTP" /></Field>
              <Field label="Jabatan"><TextInput value={form.signer_title} onChange={(v) => setForm({ ...form, signer_title: v })} placeholder="Contoh: Direktur Utama" /></Field>
              <label className="md:col-span-2 flex gap-2.5 text-sm text-slate-700">
                <input type="checkbox" className="mt-1" checked={form.agree} onChange={(e) => setForm({ ...form, agree: e.target.checked })} />
                <span>Saya sudah membaca dan menyetujui seluruh isi perjanjian {offered.code}.</span>
              </label>
              <label className="md:col-span-2 flex gap-2.5 text-sm text-slate-700">
                <input type="checkbox" className="mt-1" checked={form.authorized} onChange={(e) => setForm({ ...form, authorized: e.target.checked })} />
                <span>Saya berwenang mewakili {offered.developer && offered.developer.company_name} untuk menyetujui perjanjian ini.</span>
              </label>
              <div className="md:col-span-2 flex flex-wrap gap-2">
                <Button variant="green" icon={FileSignature} loading={busy === "accept"} disabled={!form.agree || !form.authorized || !form.signer_name || !form.signer_title} onClick={accept}>Setujui perjanjian</Button>
                <Button variant="outline" icon={RotateCcw} onClick={() => setAsking(!asking)}>Minta perubahan</Button>
              </div>
              {asking && (
                <div className="md:col-span-2 space-y-2">
                  <TextArea value={note} onChange={setNote} rows={3} placeholder="Tulis bagian yang ingin diubah dan alasannya" />
                  <Button size="sm" loading={busy === "changes"} disabled={note.trim().length < 5} onClick={askChanges}>Kirim permintaan perubahan</Button>
                </div>
              )}
            </div>
          )}
        </Panel>
      )}

      <Panel title="Riwayat perjanjian">
        {others.length === 0 ? (
          <p className="text-sm text-slate-500">{data.required ? "Belum ada perjanjian lain." : "Belum ada perjanjian. Huniaja akan mengirimkan PKS bila sudah diperlukan."}</p>
        ) : (
          <ul className="-my-3 divide-y divide-slate-100">
            {others.map((ag) => (
              <li key={ag.id} className="py-3 flex flex-col md:flex-row md:items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{ag.code}</p>
                  <p className="text-[12px] text-slate-500">
                    {ag.terms ? `Komisi jual beli ${pct(ag.terms.sale_pct)} · ` : ""}
                    {ag.accepted_at ? `disetujui ${fmtDateTime(ag.accepted_at)} oleh ${ag.signer_name}` : `diperbarui ${fmtDateTime(ag.updated_at)}`}
                    {ag.change_note && ag.state === "changes_requested" ? ` · permintaan Anda: ${ag.change_note}` : ""}
                  </p>
                </div>
                <Badge tone={TONE[ag.state]}>{ag.state_label}</Badge>
                {ag.rendered && <Button size="sm" variant="ghost" icon={Printer} onClick={() => openProtected(api, `/partner-agreements/${ag.id}/print`)}>Cetak</Button>}
                {ag.state === "accepted" && sign && (
                  <label className="inline-flex h-9 px-3.5 items-center gap-1.5 rounded-full border border-slate-300 text-[13px] font-bold text-slate-700 cursor-pointer hover:bg-slate-50">
                    <Upload className="w-4 h-4" /> {ag.has_scan ? "Ganti pindaian TTD" : "Unggah pindaian TTD"}
                    <input type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" onChange={uploadScan(ag)} />
                  </label>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-[12px] text-slate-500">Pindaian bertanda tangan basah bersifat pelengkap. Persetujuan di dashboard sudah tercatat dengan nama, waktu, dan sidik dokumen.</p>
      </Panel>
    </div>
  );
}

/* --------------------------------- admin --------------------------------- */
const EMPTY_TERMS = { sale_pct: 2.5, rent_pct: 0, trigger: "akad", pay_days: 14, ppn_pct: 0, pph_pct: 2, term_months: 12, notice_days: 30, other_deductions: "", dispute: "", special: "", scope: "all", project_ids: [], note: "" };

function AgreementForm({ api, devs, meta, initial, onDone, onCancel }) {
  const notify = useNotify();
  const [f, setF] = useState(initial ? { ...EMPTY_TERMS, ...initial.terms, scope: initial.scope, project_ids: initial.project_ids || [], note: initial.note || "", developer_id: initial.developer_id } : { ...EMPTY_TERMS, developer_id: "" });
  const [projects, setProjects] = useState([]);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  useEffect(() => {
    if (!f.developer_id) return setProjects([]);
    api.get("/admin/projects").then((r) => setProjects((r.data || []).filter((p) => p.developer_id === f.developer_id))).catch(() => setProjects([]));
  }, [api, f.developer_id]);
  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, sale_pct: Number(f.sale_pct), rent_pct: Number(f.rent_pct), pay_days: Number(f.pay_days), ppn_pct: Number(f.ppn_pct), pph_pct: Number(f.pph_pct), term_months: Number(f.term_months), notice_days: Number(f.notice_days) };
      if (initial) await api.put(`/admin/partner-agreements/${initial.id}`, body);
      else await api.post("/admin/partner-agreements", body);
      notify(initial ? "Draf diperbarui." : "Draf PKS dibuat. Periksa lalu kirim ke developer.");
      onDone();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const lim = meta.limits || { sale: [2, 5], rent: [5, 8] };
  return (
    <Panel title={initial ? `Ubah ${initial.code}` : "PKS baru"} desc={`Batas Permendag 33/2025: jual beli ${lim.sale[0]}–${lim.sale[1]}%, sewa ${lim.rent[0]}–${lim.rent[1]}% dari nilai transaksi.`}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {!initial && (
          <Field label="Developer" className="md:col-span-3">
            <Select value={f.developer_id} onChange={set("developer_id")} options={[{ value: "", label: "Pilih developer" }, ...devs.map((d) => ({ value: d.user_id, label: `${d.company_name || d.name} (${d.email})${d.status !== "active" ? " - belum diverifikasi" : ""}` }))]} />
          </Field>
        )}
        <Field label="Komisi jual beli (%)"><TextInput type="number" step="0.1" min={lim.sale[0]} max={lim.sale[1]} value={f.sale_pct} onChange={set("sale_pct")} /></Field>
        <Field label="Komisi sewa (%)" hint="0 = tidak mencakup sewa"><TextInput type="number" step="0.1" value={f.rent_pct} onChange={set("rent_pct")} /></Field>
        <Field label="Komisi jatuh tempo">
          <Select value={f.trigger} onChange={set("trigger")} options={(meta.triggers || []).map((t) => ({ value: t.key, label: t.label }))} />
        </Field>
        <Field label="Batas bayar (hari)"><TextInput type="number" value={f.pay_days} onChange={set("pay_days")} /></Field>
        <Field label="PPN" hint="Isi 11/12 hanya bila Huniaja sudah PKP">
          <Select value={String(f.ppn_pct)} onChange={set("ppn_pct")} options={[{ value: "0", label: "Tidak dipungut (bukan PKP)" }, { value: "11", label: "11%" }, { value: "12", label: "12%" }]} />
        </Field>
        <Field label="PPh 23 dipotong developer (%)"><TextInput type="number" step="0.5" value={f.pph_pct} onChange={set("pph_pct")} /></Field>
        <Field label="Masa berlaku (bulan)"><TextInput type="number" value={f.term_months} onChange={set("term_months")} /></Field>
        <Field label="Pemberitahuan pengakhiran (hari)"><TextInput type="number" value={f.notice_days} onChange={set("notice_days")} /></Field>
        <Field label="Objek properti">
          <Select value={f.scope} onChange={set("scope")} options={[{ value: "all", label: "Semua proyek developer" }, { value: "projects", label: "Proyek tertentu" }]} />
        </Field>
        {f.scope === "projects" && (
          <div className="md:col-span-3 rounded-xl border border-slate-200 p-3 space-y-1.5">
            {projects.length === 0 ? <p className="text-sm text-slate-500">Developer ini belum punya proyek.</p> : projects.map((p) => (
              <label key={p.id} className="flex gap-2 text-sm">
                <input type="checkbox" checked={f.project_ids.includes(p.id)} onChange={(e) => set("project_ids")(e.target.checked ? [...f.project_ids, p.id] : f.project_ids.filter((x) => x !== p.id))} />
                {p.name} <span className="text-slate-400">{p.city}</span>
              </label>
            ))}
          </div>
        )}
        <Field label="Potongan lain (opsional)" className="md:col-span-3"><TextInput value={f.other_deductions} onChange={set("other_deductions")} placeholder="Contoh: tidak ada potongan lain" /></Field>
        <Field label="Penyelesaian sengketa (kosongkan untuk teks bawaan)" className="md:col-span-3"><TextArea value={f.dispute} onChange={set("dispute")} rows={2} /></Field>
        <Field label="Ketentuan khusus (opsional)" className="md:col-span-3"><TextArea value={f.special} onChange={set("special")} rows={2} /></Field>
        <Field label="Catatan internal admin" className="md:col-span-3"><TextInput value={f.note} onChange={set("note")} /></Field>
      </div>
      <div className="mt-4 flex gap-2">
        <Button loading={busy} disabled={!f.developer_id} onClick={save}>{initial ? "Simpan perubahan" : "Buat draf"}</Button>
        <Button variant="outline" onClick={onCancel}>Batal</Button>
      </div>
    </Panel>
  );
}

function AgreementsTab({ api }) {
  const notify = useNotify();
  const { data, reload } = useFetch(api, "/admin/partner-agreements");
  const [editing, setEditing] = useState(null); // null | "new" | agreement
  const [busy, setBusy] = useState("");
  if (!data) return <Loading />;
  if (Array.isArray(data)) return <Panel><Empty title="Data PKS belum bisa dimuat" /></Panel>;
  const act = async (key, fn, okText) => {
    setBusy(key);
    try {
      await fn();
      notify(okText);
      await reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const close = (ag, kind) => {
    const reason = window.prompt(kind === "terminate" ? "Alasan mengakhiri PKS:" : "Alasan membatalkan PKS:");
    if (reason) act(ag.id + kind, () => api.post(`/admin/partner-agreements/${ag.id}/${kind}`, { reason }), kind === "terminate" ? "PKS diakhiri." : "PKS dibatalkan.");
  };
  const waiting = data.developers.filter((d) => !d.has_active);
  return (
    <div className="space-y-4">
      {!data.template && (
        <div className="flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <p>Belum ada template PKS yang terbit. Terbitkan template di tab "Template" dulu. Selama belum terbit, PKS belum menjadi syarat tayang proyek.</p>
        </div>
      )}
      {editing ? (
        <AgreementForm api={api} devs={data.developers} meta={data} initial={editing === "new" ? null : editing} onCancel={() => setEditing(null)} onDone={() => { setEditing(null); reload(); }} />
      ) : (
        data.template && <div><Button icon={Plus} onClick={() => setEditing("new")}>Buat PKS</Button></div>
      )}

      {waiting.length > 0 && (
        <Panel title="Developer tanpa PKS aktif" desc="Proyek mereka belum bisa disetujui tayang selama template PKS sudah terbit.">
          <ul className="-my-2 divide-y divide-slate-100">
            {waiting.map((d) => (
              <li key={d.user_id} className="py-2 flex flex-wrap items-center gap-2 text-sm">
                <span className="font-semibold text-slate-800 flex-1">{d.company_name || d.name}</span>
                {d.requested_at && <Badge tone="blue">Minta PKS {fmtDateTime(d.requested_at)}</Badge>}
                {d.status !== "active" && <Badge tone="amber">Akun belum diverifikasi</Badge>}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Semua perjanjian">
        {data.items.length === 0 ? <p className="text-sm text-slate-500">Belum ada perjanjian.</p> : (
          <ul className="-my-3 divide-y divide-slate-100">
            {data.items.map((ag) => (
              <li key={ag.id} className="py-3">
                <div className="flex flex-col lg:flex-row lg:items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{ag.developer.company_name} · {ag.code}</p>
                    <p className="text-[12px] text-slate-500">
                      Jual beli {pct(ag.terms.sale_pct)}{ag.terms.rent_pct ? ` · sewa ${pct(ag.terms.rent_pct)}` : ""} · {ag.scope === "all" ? "semua proyek" : `${ag.project_ids.length} proyek`} · {ag.terms.term_months} bulan
                      {ag.accepted_at ? ` · disetujui ${fmtDateTime(ag.accepted_at)} oleh ${ag.signer_name} (${ag.signer_title})` : ""}
                      {ag.has_scan ? " · ada pindaian TTD" : ""}
                    </p>
                    {ag.state === "changes_requested" && <p className="mt-1 text-[13px] text-amber-800">Permintaan developer: {ag.change_note}</p>}
                    {ag.closed_reason && <p className="mt-1 text-[12px] text-slate-500">Alasan: {ag.closed_reason}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={TONE[ag.state]}>{ag.state_label}</Badge>
                    <Button size="sm" variant="ghost" icon={Printer} onClick={() => openProtected(api, `/partner-agreements/${ag.id}/print`)}>Lihat</Button>
                    {ag.has_scan && <Button size="sm" variant="ghost" icon={Download} onClick={() => openProtected(api, `/partner-agreements/${ag.id}/scan`)}>Pindaian</Button>}
                    {["draft", "changes_requested", "offered"].includes(ag.state) && <Button size="sm" variant="outline" onClick={() => setEditing(ag)}>Ubah</Button>}
                    {["draft", "changes_requested"].includes(ag.state) && (
                      <Button size="sm" icon={Send} loading={busy === ag.id + "offer"} onClick={() => act(ag.id + "offer", () => api.post(`/admin/partner-agreements/${ag.id}/offer`), "PKS dikirim ke developer.")}>Kirim ke developer</Button>
                    )}
                    {["draft", "changes_requested", "offered"].includes(ag.state) && <Button size="sm" variant="danger" onClick={() => close(ag, "cancel")}>Batalkan</Button>}
                    {ag.state === "accepted" && <Button size="sm" variant="danger" onClick={() => close(ag, "terminate")}>Akhiri</Button>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

function TemplatesTab({ api }) {
  const notify = useNotify();
  const { data, reload } = useFetch(api, "/admin/partner-templates");
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState("");
  const draft = useMemo(() => (data && !Array.isArray(data) ? data.items.find((t) => t.status === "draft") : null), [data]);
  if (!data) return <Loading />;
  if (Array.isArray(data)) return <Panel><Empty title="Template belum bisa dimuat" /></Panel>;
  const run = async (key, fn, okText) => {
    setBusy(key);
    try {
      await fn();
      notify(okText);
      setEdit(null);
      await reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const openEdit = (t) => setEdit({ id: t.id, title: t.title, body: t.body, scope_text: t.scope_text, party: { ...t.party } });
  const published = data.items.find((t) => t.status === "published");
  return (
    <div className="space-y-4">
      <Panel title="Status template" desc="Template yang terbit dipakai untuk semua PKS baru. Template yang sudah terbit tidak bisa diubah; buat draf baru untuk versi berikutnya.">
        <p className="text-sm text-slate-700">
          {published ? <>Berlaku: <b>{published.title}</b> versi {published.version}, terbit {fmtDateTime(published.published_at)}.</> : "Belum ada template yang terbit. PKS belum menjadi syarat tayang proyek."}
        </p>
        {!draft && (
          <Button className="mt-3" icon={Plus} loading={busy === "new"} onClick={() => run("new", () => api.post("/admin/partner-templates", published ? { title: published.title, body: published.body, scope_text: published.scope_text, party: published.party } : {}), "Draf template dibuat.")}>
            {published ? "Buat draf versi baru" : "Buat draf dari teks bawaan"}
          </Button>
        )}
        <p className="mt-3 text-[12px] text-slate-500">Teks bawaan adalah draf kerja. Periksakan ke notaris atau konsultan hukum sebelum dipakai dengan developer.</p>
      </Panel>

      {draft && !edit && (
        <Panel title={`Draf: ${draft.title}`} actions={<Badge tone="slate">Draf</Badge>}>
          {draft.missing.length > 0 && <p className="mb-3 text-sm text-red-700">Belum memuat: {draft.missing.join(", ")}.</p>}
          <p className="text-sm text-slate-600">Pihak Huniaja: {draft.party.name}, {draft.party.address || "(alamat belum diisi)"}, diwakili {draft.party.representative || "(nama belum diisi)"} selaku {draft.party.title || "-"}.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" icon={FileText} onClick={() => openEdit(draft)}>Ubah draf</Button>
            <Button variant="green" loading={busy === "pub"} onClick={() => window.confirm("Terbitkan template ini? Setelah terbit, proyek baru hanya bisa disetujui tayang bila developernya punya PKS aktif.") && run("pub", () => api.post(`/admin/partner-templates/${draft.id}/publish`), "Template terbit.")}>Terbitkan</Button>
            <Button variant="danger" loading={busy === "del"} onClick={() => window.confirm("Hapus draf ini?") && run("del", () => api.delete(`/admin/partner-templates/${draft.id}`), "Draf dihapus.")}>Hapus draf</Button>
          </div>
        </Panel>
      )}

      {edit && (
        <Panel title="Ubah draf template">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Judul" className="md:col-span-2"><TextInput value={edit.title} onChange={(v) => setEdit({ ...edit, title: v })} /></Field>
            <Field label="Nama badan usaha Huniaja"><TextInput value={edit.party.name} onChange={(v) => setEdit({ ...edit, party: { ...edit.party, name: v } })} /></Field>
            <Field label="Alamat Huniaja"><TextInput value={edit.party.address} onChange={(v) => setEdit({ ...edit, party: { ...edit.party, address: v } })} /></Field>
            <Field label="Nama penanda tangan Huniaja"><TextInput value={edit.party.representative} onChange={(v) => setEdit({ ...edit, party: { ...edit.party, representative: v } })} /></Field>
            <Field label="Jabatan"><TextInput value={edit.party.title} onChange={(v) => setEdit({ ...edit, party: { ...edit.party, title: v } })} /></Field>
            <Field label="Ruang lingkup (mengisi {{ruang_lingkup}})" className="md:col-span-2"><TextArea value={edit.scope_text} onChange={(v) => setEdit({ ...edit, scope_text: v })} rows={4} /></Field>
            <Field label="Isi perjanjian" className="md:col-span-2" hint="Tulisan dalam {{...}} diisi otomatis per developer.">
              <TextArea value={edit.body} onChange={(v) => setEdit({ ...edit, body: v })} rows={22} className="font-mono text-[13px]" />
            </Field>
          </div>
          <div className="mt-3 rounded-xl bg-slate-50 p-3 text-[12px] text-slate-600">
            {data.placeholders.map((p) => <span key={p.key} className="inline-block mr-3"><code>{`{{${p.key}}}`}</code> {p.label}{p.required ? " (wajib)" : ""}</span>)}
          </div>
          <div className="mt-4 flex gap-2">
            <Button loading={busy === "save"} onClick={() => run("save", () => api.put(`/admin/partner-templates/${edit.id}`, edit), "Draf disimpan.")}>Simpan</Button>
            <Button variant="outline" onClick={() => setEdit(null)}>Batal</Button>
          </div>
        </Panel>
      )}

      <Panel title="Arsip versi">
        {data.items.filter((t) => t.status !== "draft").length === 0 ? <p className="text-sm text-slate-500">Belum ada.</p> : (
          <ul className="text-sm space-y-1.5">
            {data.items.filter((t) => t.status !== "draft").map((t) => (
              <li key={t.id} className="flex gap-2 items-center">
                <span className="flex-1">Versi {t.version}: {t.title} · terbit {fmtDateTime(t.published_at)} oleh {t.published_by}</span>
                <Badge tone={t.status === "published" ? "green" : "slate"}>{t.status === "published" ? "Berlaku" : "Arsip"}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

export function PartnershipAdmin({ api }) {
  const [tab, setTab] = useState("agreements");
  return (
    <div>
      <PageHeader title="Perjanjian kerja sama developer" desc="PKS tertulis antara Huniaja dan developer (Permendag 33/2025): para pihak, ruang lingkup, objek, hak dan kewajiban, komisi, masa berlaku, dan penyelesaian sengketa." />
      <div className="mb-4 flex gap-2">
        {[["agreements", "Perjanjian"], ["templates", "Template"]].map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`h-9 px-4 rounded-full text-sm font-semibold ${tab === k ? "bg-[#101828] text-white" : "bg-white border border-slate-300 text-slate-600"}`}>{l}</button>
        ))}
      </div>
      {tab === "agreements" ? <AgreementsTab api={api} /> : <TemplatesTab api={api} />}
    </div>
  );
}
