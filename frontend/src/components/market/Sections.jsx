import React, { useCallback, useEffect, useState } from "react";
import { Search, Bell, CheckCheck, ChevronRight, Plus, Upload, FileText } from "lucide-react";
import { Badge, Button, Empty, Field, Loading, PageHeader, Panel, Select, TextArea, TextInput, useNotify } from "../../pages/admin/dashboard/ui";
import TransactionDetail from "./TransactionDetail";
import { useDevCan } from "../developer/devAccess";
import {
  rupiah, fmtDateTime, fmtDate, errText, uploadTo, openProtected, TX_STATUS, LEAD_STATUS, COMMISSION_STATUS,
} from "../../lib/market";

/* Daftar yang dipakai dashboard pengguna dan admin. `api` = axios instance yang sesuai. */

export function useFetch(api, path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const r = await api.get(path);
      setData(r.data);
      setError("");
    } catch (e) {
      setError(errText(e));
      setData((d) => d || []);
    }
  }, [api, path]);
  useEffect(() => {
    load();
  }, [load]);
  return { data, error, reload: load, setData };
}

export function Stat({ label, value, note, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`text-left bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5 shadow-[0_8px_24px_-18px_rgba(16,24,40,0.35)] ${onClick ? "hover:border-[#001DF3] hover:-translate-y-0.5 transition" : ""}`}
    >
      <p className="text-[13px] font-semibold text-slate-500">{label}</p>
      <p className="mt-2 text-[26px] md:text-[30px] leading-none font-extrabold text-[#101828] tracking-[-0.03em] tabular-nums">{value}</p>
      {note && <p className="mt-2 text-[12px] text-slate-500">{note}</p>}
    </Tag>
  );
}

/* ------------------------------ Transaksi ------------------------------ */
export function TransactionsSection({ api, txId, openTx, tab, title = "Transaksi", desc, canDelete = false }) {
  const { data, error, reload } = useFetch(api, "/tx");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");

  if (txId) return <TransactionDetail api={api} id={txId} initialTab={tab} canDelete={canDelete} onBack={() => { openTx(""); reload(); }} />;

  const list = (data || []).filter(
    (t) => (!status || t.status === status) && (!q || `${t.code} ${t.buyer_name} ${t.project_name} ${t.unit_code}`.toLowerCase().includes(q.toLowerCase()))
  );
  return (
    <div>
      <PageHeader title={title} desc={desc || "Semua pihak melihat status yang sama. Pilih transaksi untuk melihat detail, pembayaran, dokumen, dan pesan."} />
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <TextInput value={q} onChange={setQ} placeholder="Cari kode, pembeli, proyek, unit" className="pl-10" />
        </div>
        <Select value={status} onChange={setStatus} className="sm:w-48" options={[{ value: "", label: "Semua status" }, { value: "active", label: "Berjalan" }, { value: "completed", label: "Selesai" }, { value: "cancelled", label: "Dibatalkan" }]} />
      </div>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      {data === null ? (
        <Loading />
      ) : list.length === 0 ? (
        <Panel><Empty title="Belum ada transaksi" desc="Transaksi muncul di sini setelah unit dibooking." /></Panel>
      ) : (
        <ul className="space-y-2.5">
          {list.map((t) => {
            const st = TX_STATUS[t.status] || TX_STATUS.active;
            return (
              <li key={t.id}>
                <button type="button" onClick={() => openTx(t.id)} className="w-full text-left bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5 hover:border-[#001DF3] transition flex flex-col md:flex-row md:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-semibold text-slate-500">{t.code} · {t.type_label} · {fmtDate(t.booking_date)}</p>
                    <p className="font-extrabold text-[#101828] truncate">{t.project_name}, unit {t.unit_code}</p>
                    <p className="text-[13px] text-slate-500 truncate">Pembeli: {t.buyer_name}</p>
                  </div>
                  <div className="md:w-56">
                    <div className="flex justify-between text-[12px] text-slate-500"><span className="truncate pr-2">{t.stage_label}</span><span>{t.status === "completed" ? 100 : t.progress}%</span></div>
                    <div className="mt-1 h-2 rounded-full bg-slate-200 overflow-hidden"><div className="h-full bg-[#00B512] rounded-full" style={{ width: `${t.status === "completed" ? 100 : t.progress}%` }} /></div>
                  </div>
                  <p className="font-extrabold text-[#101828] tabular-nums md:w-40 md:text-right">{rupiah(t.value)}</p>
                  <div className="flex items-center gap-2"><Badge tone={st.tone}>{st.label}</Badge><ChevronRight className="w-4 h-4 text-slate-400" /></div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------ Prospek ------------------------------ */
export function LeadsSection({ api, role, projects = [] }) {
  const notify = useNotify();
  const manage = useDevCan()("leads.manage"); // Pilar 3: anggota tim tanpa izin kelola prospek hanya melihat.
  const { data, reload } = useFetch(api, "/leads");
  const [filter, setFilter] = useState("");
  const [form, setForm] = useState(null);
  const [edit, setEdit] = useState({});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await api.post("/leads", form);
      setForm(null);
      notify("Prospek tersimpan.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const update = async (l) => {
    try {
      await api.patch(`/leads/${l.id}`, edit[l.id]);
      setEdit((x) => ({ ...x, [l.id]: undefined }));
      notify("Prospek diperbarui.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const list = (data || []).filter((l) => !filter || l.status === filter);

  return (
    <div>
      <PageHeader
        title="Prospek"
        desc={role === "agent" ? "Calon pembeli dari link Anda dan yang Anda daftarkan sendiri." : role === "developer" ? "Calon pembeli untuk proyek Anda, dari website, mitra, dan tim Anda." : "Semua prospek."}
        actions={role !== "admin" && manage && projects.length > 0 && <Button icon={Plus} onClick={() => setForm({ project_id: projects[0].id, name: "", phone: "", email: "", note: "" })}>Daftarkan prospek</Button>}
      />
      {form && (
        <Panel title="Prospek baru" className="mb-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Proyek"><Select value={form.project_id} onChange={(v) => setForm({ ...form, project_id: v })} options={projects.map((p) => ({ value: p.id, label: p.name }))} /></Field>
            <Field label="Nama"><TextInput value={form.name} onChange={(v) => setForm({ ...form, name: v })} /></Field>
            <Field label="Nomor HP"><TextInput type="tel" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} /></Field>
            <Field label="Email (opsional)"><TextInput type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} /></Field>
            <Field label="Catatan" className="md:col-span-2"><TextArea value={form.note} onChange={(v) => setForm({ ...form, note: v })} /></Field>
          </div>
          <p className="mt-2 text-[12px] text-slate-500">Pastikan calon pembeli sudah setuju datanya dicatat untuk keperluan transaksi.</p>
          <div className="mt-3 flex gap-2"><Button onClick={save} loading={busy}>Simpan</Button><Button variant="ghost" onClick={() => setForm(null)}>Batal</Button></div>
        </Panel>
      )}
      <div className="flex gap-1.5 overflow-x-auto pb-3">
        {[["", "Semua"], ...Object.entries(LEAD_STATUS).map(([k, v]) => [k, v.label])].map(([k, l]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} className={`shrink-0 h-9 px-3.5 rounded-full text-[13px] font-semibold ${filter === k ? "bg-[#101828] text-white" : "bg-white border border-slate-200 text-slate-600"}`}>{l}</button>
        ))}
      </div>
      {data === null ? (
        <Loading />
      ) : list.length === 0 ? (
        <Panel><Empty title="Belum ada prospek" desc={role === "agent" ? "Bagikan link proyek dari menu Katalog untuk mendapat prospek." : "Prospek dari website dan mitra muncul di sini."} /></Panel>
      ) : (
        <ul className="space-y-2.5">
          {list.map((l) => {
            const st = LEAD_STATUS[l.status] || LEAD_STATUS.new;
            const e = edit[l.id];
            return (
              <li key={l.id} className="bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <p className="font-extrabold text-[#101828]">{l.name}</p>
                    <p className="text-[13px] text-slate-500">{l.project_name} · {fmtDateTime(l.created_at)} · {l.source === "referral" ? `link mitra ${l.agent_code}` : l.source}</p>
                    <p className="text-[13px] mt-1">
                      <a className="font-semibold text-[#00B512]" href={`https://wa.me/${l.phone.replace(/\D/g, "").replace(/^0/, "62")}`} target="_blank" rel="noopener noreferrer">{l.phone}</a>
                      {l.email && <span className="text-slate-500"> · {l.email}</span>}
                    </p>
                    {l.note && <p className="text-[13px] text-slate-600 mt-1">{l.note}</p>}
                    {l.agent_name && role !== "agent" && <p className="text-[12px] text-slate-500 mt-1">Mitra: {l.agent_name} ({l.agent_code})</p>}
                  </div>
                  <Badge tone={st.tone}>{st.label}</Badge>
                  {!e && manage && l.status !== "booked" && <Button size="sm" variant="outline" onClick={() => setEdit((x) => ({ ...x, [l.id]: { status: l.status, note: "" } }))}>Perbarui</Button>}
                </div>
                {e && (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-[180px_1fr_auto] gap-2 items-end">
                    <Select value={e.status} onChange={(v) => setEdit((x) => ({ ...x, [l.id]: { ...e, status: v } }))} options={Object.entries(LEAD_STATUS).filter(([k]) => k !== "booked").map(([k, v]) => ({ value: k, label: v.label }))} />
                    <TextInput value={e.note} onChange={(v) => setEdit((x) => ({ ...x, [l.id]: { ...e, note: v } }))} placeholder="Catatan tindak lanjut" />
                    {role !== "agent" && (
                      <TextInput value={e.agent_code === undefined ? l.agent_code || "" : e.agent_code} onChange={(v) => setEdit((x) => ({ ...x, [l.id]: { ...e, agent_code: v.toUpperCase() } }))} placeholder="Kode mitra (tunjuk mitra)" className="md:col-span-1" />
                    )}
                    <div className="flex gap-2"><Button size="sm" onClick={() => update(l)}>Simpan</Button><Button size="sm" variant="ghost" onClick={() => setEdit((x) => ({ ...x, [l.id]: undefined }))}>Batal</Button></div>
                  </div>
                )}
                {l.history && l.history.length > 0 && (
                  <details className="mt-2 text-[12px] text-slate-500">
                    <summary className="cursor-pointer">Riwayat ({l.history.length})</summary>
                    <ul className="mt-1 space-y-0.5">{l.history.map((h, i) => <li key={i}>{fmtDateTime(h.at)}: {(LEAD_STATUS[h.status] || {}).label} oleh {h.by}{h.note ? `, ${h.note}` : ""}</li>)}</ul>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------ Komisi ------------------------------ */
const TRIGGER_OPTIONS = [
  { value: "booking_confirmed", label: "Booking dikonfirmasi" },
  { value: "first_payment", label: "Pembayaran pertama terverifikasi" },
  { value: "dp_paid", label: "DP lunas" },
  { value: "akad_completed", label: "Akad / PPJB selesai" },
  { value: "completed", label: "Transaksi selesai" },
];
const AGREEMENT_STATUS = {
  active: { label: "Berlaku", tone: "green" }, proposed: { label: "Menunggu jawaban mitra", tone: "amber" },
  declined: { label: "Ditolak mitra", tone: "red" }, ended: { label: "Diakhiri", tone: "slate" }, superseded: { label: "Versi lama", tone: "slate" },
};

// Permendag 33/2025: new direct developer→agent agreements are closed on the server (finance.js).
const DIRECT_AGENT_COMMISSION_OPEN = false;

function CommissionAgreements({ api, role }) {
  const notify = useNotify();
  const { data, reload } = useFetch(api, "/commission-agreements");
  const publish = useDevCan()("projects.publish");
  const [projects, setProjects] = useState([]);
  const [form, setForm] = useState(null);
  const [showOld, setShowOld] = useState(false);
  useEffect(() => {
    if (role === "developer") api.get("/dev/projects").then((r) => setProjects(r.data || [])).catch(() => {});
  }, [api, role]);

  const act = async (ag, action) => {
    try {
      await api.patch(`/commission-agreements/${ag.id}`, { action });
      notify(action === "accept" ? "Perjanjian komisi diterima." : action === "decline" ? "Tawaran ditolak." : "Perjanjian diakhiri.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const propose = async () => {
    try {
      await api.post(`/dev/projects/${form.project_id}/commission-agreements`, form);
      notify("Tawaran komisi dikirim ke mitra.");
      setForm(null);
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };

  const list = (data || []).filter((x) => showOld || ["active", "proposed"].includes(x.status));
  return (
    <Panel title="Perjanjian komisi" desc="Besaran dan syarat komisi dikunci saat booking. Perubahan berlaku untuk booking berikutnya saja.">
      {data === null ? (
        <Loading />
      ) : list.length === 0 ? (
        <p className="text-sm text-slate-500">Belum ada perjanjian. Syarat standar diatur di pengaturan komisi tiap proyek.</p>
      ) : (
        <ul className="divide-y divide-slate-100 -my-2">
          {list.map((ag) => {
            const st = AGREEMENT_STATUS[ag.status] || AGREEMENT_STATUS.ended;
            return (
              <li key={ag.id} className="py-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="flex-1 min-w-[220px]">
                  <p className="font-bold text-[#101828]">{ag.project_name}{ag.agent_id ? `, khusus ${ag.agent_name || ag.agent_code}` : ", semua mitra"}</p>
                  <p className="text-[12px] text-slate-500">{ag.description} · versi {ag.version || 1}</p>
                </div>
                <Badge tone={st.tone}>{st.label}</Badge>
                {role === "agent" && ag.status === "proposed" && (
                  <span className="flex gap-2">
                    {DIRECT_AGENT_COMMISSION_OPEN && <Button size="sm" variant="green" onClick={() => act(ag, "accept")}>Terima</Button>}
                    <Button size="sm" variant="ghost" onClick={() => act(ag, "decline")}>Tolak</Button>
                  </span>
                )}
                {role !== "agent" && publish && ag.agent_id && ["active", "proposed"].includes(ag.status) && (
                  <Button size="sm" variant="ghost" onClick={() => act(ag, "end")}>Akhiri</Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" onClick={() => setShowOld((v) => !v)}>{showOld ? "Sembunyikan versi lama" : "Tampilkan semua versi"}</Button>
        {DIRECT_AGENT_COMMISSION_OPEN && role === "developer" && publish && !form && (
          <Button size="sm" variant="outline" icon={Plus} onClick={() => setForm({ project_id: (projects[0] || {}).id || "", agent_code: "", basis: "percent", rate: "", trigger: "completed" })}>Komisi khusus untuk mitra</Button>
        )}
      </div>
      {!DIRECT_AGENT_COMMISSION_OPEN && (
        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800">
          Sesuai Permendag 33/2025, perjanjian komisi langsung dari developer ke agen perorangan tidak bisa dibuat lagi. Perjanjian yang sudah berjalan tetap berlaku sampai selesai.
          Komisi untuk transaksi baru diatur lewat program mitra Huniaja.
        </p>
      )}
      {form && (
        <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 grid grid-cols-1 md:grid-cols-5 gap-2 items-end">
          <Field label="Proyek">
            <Select value={form.project_id} onChange={(v) => setForm({ ...form, project_id: v })} options={projects.map((p) => ({ value: p.id, label: p.name }))} />
          </Field>
          <Field label="Kode mitra"><TextInput value={form.agent_code} onChange={(v) => setForm({ ...form, agent_code: v.toUpperCase() })} placeholder="AG-..." /></Field>
          <Field label="Jenis">
            <Select value={form.basis} onChange={(v) => setForm({ ...form, basis: v })} options={[{ value: "percent", label: "Persen dari harga" }, { value: "fixed", label: "Nominal tetap" }]} />
          </Field>
          <Field label={form.basis === "percent" ? "Besaran (%)" : "Nominal (Rp)"}>
            <TextInput inputMode="decimal" value={form.rate} onChange={(v) => setForm({ ...form, rate: v.replace(/[^\d.]/g, "") })} />
          </Field>
          <Field label="Dibayar setelah">
            <Select value={form.trigger} onChange={(v) => setForm({ ...form, trigger: v })} options={TRIGGER_OPTIONS} />
          </Field>
          <div className="md:col-span-5 flex gap-2 justify-end">
            <Button size="sm" variant="ghost" onClick={() => setForm(null)}>Batal</Button>
            <Button size="sm" disabled={!form.project_id || !form.agent_code || !form.rate} onClick={propose}>Kirim tawaran</Button>
          </div>
        </div>
      )}
    </Panel>
  );
}

function CommissionPayouts({ api, c, role, reload }) {
  const notify = useNotify();
  const manage = useDevCan()("commissions.manage");
  const [detail, setDetail] = useState(null);
  const [note, setNote] = useState("");
  const load = useCallback(() => api.get(`/commissions/${c.id}/detail`).then((r) => setDetail(r.data)).catch((e) => notify(errText(e), "error")), [api, c.id, notify]);
  useEffect(() => { load(); }, [load]);
  const answer = async (po, action) => {
    try {
      await api.patch(`/commission-payouts/${po.id}`, { action, note });
      notify(action === "confirm" ? "Terima kasih, penerimaan dikonfirmasi." : "Laporan masalah terkirim ke developer dan admin.");
      setNote("");
      load();
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const proof = async (po, file) => {
    try {
      await uploadTo(api, `/commission-payouts/${po.id}/proof`, file);
      notify("Bukti transfer diunggah.");
      load();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  if (!detail) return <Loading />;
  if (!detail.payouts.length) return <p className="text-[12px] text-slate-500">Belum ada pembayaran tercatat.</p>;
  const PO = { recorded: ["Menunggu konfirmasi mitra", "amber"], confirmed: ["Diterima mitra", "green"], disputed: ["Dipermasalahkan", "red"] };
  return (
    <ul className="space-y-2">
      {detail.payouts.map((po) => (
        <li key={po.id} className="rounded-xl bg-slate-50 px-3 py-2 text-[13px]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-bold text-[#101828] tabular-nums">{rupiah(po.amount)}</span>
            <span className="text-slate-500">{fmtDate(po.paid_at)}{po.reference ? ` · ref ${po.reference}` : ""}</span>
            <Badge tone={(PO[po.status] || PO.recorded)[1]}>{(PO[po.status] || PO.recorded)[0]}</Badge>
            {po.proof && <Button size="sm" variant="ghost" icon={FileText} onClick={() => openProtected(api, `/commission-payouts/${po.id}/proof`).catch((er) => notify(er.message, "error"))}>Bukti</Button>}
            {role !== "agent" && manage && !po.proof && (
              <label className="h-8 px-3 rounded-full border border-slate-300 text-[12px] font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer hover:bg-white">
                <Upload className="w-3.5 h-3.5" /> Unggah bukti
                <input type="file" accept="application/pdf,image/*" className="hidden" onChange={(ev) => ev.target.files[0] && proof(po, ev.target.files[0])} />
              </label>
            )}
          </div>
          {po.dispute_note && <p className="text-[12px] text-red-600 mt-1">Masalah: {po.dispute_note}</p>}
          {role === "agent" && po.status === "recorded" && (
            <div className="mt-2 flex flex-wrap gap-2 items-center">
              <Button size="sm" variant="green" onClick={() => answer(po, "confirm")}>Dana sudah saya terima</Button>
              <div className="flex-1 min-w-[180px]"><TextInput value={note} onChange={setNote} placeholder="Jika belum diterima, jelaskan" className="h-9" /></div>
              <Button size="sm" variant="ghost" disabled={!note.trim()} onClick={() => answer(po, "dispute")}>Belum diterima</Button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function CommissionsSection({ api, role }) {
  const notify = useNotify();
  const { data, reload } = useFetch(api, "/commissions");
  const [edit, setEdit] = useState({});
  const [pay, setPay] = useState({});
  const [open, setOpen] = useState({});
  const devCan = useDevCan();
  const staff = role === "admin" || (role === "developer" && devCan("commissions.manage"));

  const act = async (c, action, extra = {}) => {
    try {
      await api.patch(`/commissions/${c.id}`, { action, ...extra });
      setEdit((x) => ({ ...x, [c.id]: undefined }));
      notify("Komisi diperbarui.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const recordPayout = async (c) => {
    const p = pay[c.id];
    try {
      await api.post(`/commissions/${c.id}/payouts`, p);
      notify("Pembayaran komisi dicatat. Mitra diminta mengonfirmasi.");
      setPay((x) => ({ ...x, [c.id]: undefined }));
      setOpen((x) => ({ ...x, [c.id]: false }));
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const list = data || [];
  const sum = (ss) => list.filter((c) => ss.includes(c.status)).reduce((n, c) => n + c.amount - (c.paid_amount || 0), 0);
  const paidSum = list.reduce((n, c) => n + (c.paid_amount || 0), 0);

  return (
    <div>
      <PageHeader title={role === "agent" ? "Komisi saya" : "Komisi mitra"}
        desc="Komisi dicatat saat booking dikonfirmasi, mengikuti perjanjian yang berlaku saat itu. Komisi bisa disetujui setelah syaratnya terpenuhi, lalu dibayar developer langsung ke mitra." />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Stat label="Potensial" value={rupiah(sum(["potential"]))} note="syarat belum terpenuhi" />
        <Stat label="Siap disetujui" value={rupiah(sum(["eligible"]))} />
        <Stat label="Disetujui, belum dibayar" value={rupiah(sum(["approved", "partially_paid"]))} />
        <Stat label="Sudah dibayar" value={rupiah(paidSum)} />
      </div>
      <div className="mb-4"><CommissionAgreements api={api} role={role} /></div>
      {data === null ? (
        <Loading />
      ) : list.length === 0 ? (
        <Panel><Empty title="Belum ada komisi" /></Panel>
      ) : (
        <ul className="space-y-2.5">
          {list.map((c) => {
            const st = COMMISSION_STATUS[c.status] || COMMISSION_STATUS.potential;
            const e = edit[c.id];
            const p = pay[c.id];
            const left = c.amount - (c.paid_amount || 0);
            const locked = ["paid", "partially_paid", "cancelled"].includes(c.status);
            return (
              <li key={c.id} className="bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-[12px] font-semibold text-slate-500">{c.transaction_code} · {c.agreement}</p>
                    <p className="font-extrabold text-[#101828]">{c.project_name}, unit {c.unit_code}</p>
                    {role !== "agent" && <p className="text-[13px] text-slate-500">Mitra: {c.agent_name}</p>}
                    {c.trigger_label && <p className="text-[12px] text-slate-500">Dibayar setelah: {c.trigger_label}</p>}
                  </div>
                  <div className="text-right">
                    <p className="text-[20px] font-extrabold text-[#101828] tabular-nums">{rupiah(c.amount)}</p>
                    {c.paid_amount > 0 && c.status !== "paid" && <p className="text-[12px] text-slate-500">dibayar {rupiah(c.paid_amount)}, sisa {rupiah(left)}</p>}
                  </div>
                  <Badge tone={st.tone}>{c.status_label || st.label}</Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {c.proof && <Button size="sm" variant="ghost" icon={FileText} onClick={() => openProtected(api, `/commissions/${c.id}/proof`).catch((er) => notify(er.message, "error"))}>Bukti bayar lama</Button>}
                  {staff && c.status === "eligible" && <Button size="sm" onClick={() => act(c, "approve")}>Setujui</Button>}
                  {staff && ["approved", "partially_paid"].includes(c.status) && !p && (
                    <Button size="sm" variant="green" onClick={() => setPay((x) => ({ ...x, [c.id]: { amount: String(left), reference: "", paid_at: new Date().toISOString().slice(0, 10), note: "" } }))}>Catat pembayaran</Button>
                  )}
                  {(c.paid_amount > 0 || ["paid", "partially_paid"].includes(c.status)) && (
                    <Button size="sm" variant="outline" onClick={() => setOpen((x) => ({ ...x, [c.id]: !x[c.id] }))}>{open[c.id] ? "Tutup pembayaran" : "Lihat pembayaran"}</Button>
                  )}
                  {staff && !locked && !e && (
                    <Button size="sm" variant="outline" onClick={() => setEdit((x) => ({ ...x, [c.id]: { amount: String(c.amount), reason: "" } }))}>Ubah nominal / batalkan</Button>
                  )}
                </div>
                {p && (
                  <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 grid grid-cols-1 md:grid-cols-4 gap-2 items-end">
                    <Field label={`Nominal (maks ${rupiah(left)})`}><TextInput inputMode="numeric" value={p.amount} onChange={(v) => setPay((x) => ({ ...x, [c.id]: { ...p, amount: v.replace(/\D/g, "") } }))} /></Field>
                    <Field label="Tanggal transfer"><TextInput type="date" value={p.paid_at} onChange={(v) => setPay((x) => ({ ...x, [c.id]: { ...p, paid_at: v } }))} /></Field>
                    <Field label="No. referensi transfer"><TextInput value={p.reference} onChange={(v) => setPay((x) => ({ ...x, [c.id]: { ...p, reference: v } }))} /></Field>
                    <div className="flex gap-2 justify-end">
                      <Button size="sm" variant="ghost" onClick={() => setPay((x) => ({ ...x, [c.id]: undefined }))}>Batal</Button>
                      <Button size="sm" variant="green" disabled={!p.amount} onClick={() => recordPayout(c)}>Simpan</Button>
                    </div>
                  </div>
                )}
                {open[c.id] && <div className="mt-3"><CommissionPayouts api={api} c={c} role={role} reload={reload} /></div>}
                {e && (
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-[180px_1fr_auto] gap-2 items-end">
                    <TextInput inputMode="numeric" value={e.amount} onChange={(v) => setEdit((x) => ({ ...x, [c.id]: { ...e, amount: v.replace(/\D/g, "") } }))} />
                    <TextInput value={e.reason} onChange={(v) => setEdit((x) => ({ ...x, [c.id]: { ...e, reason: v } }))} placeholder="Alasan (wajib)" />
                    <div className="flex gap-2">
                      <Button size="sm" disabled={!e.reason} onClick={() => act(c, "set_amount", e)}>Simpan</Button>
                      <Button size="sm" variant="danger" disabled={!e.reason} onClick={() => act(c, "cancel", { reason: e.reason })}>Batalkan komisi</Button>
                    </div>
                  </div>
                )}
                {c.history && (
                  <details className="mt-2 text-[12px] text-slate-500">
                    <summary className="cursor-pointer">Riwayat ({c.history.length})</summary>
                    <ul className="mt-1 space-y-0.5">{c.history.map((h, i) => <li key={i}>{fmtDateTime(h.at)}: {h.action} ({rupiah(h.amount)}) oleh {h.by}{h.reason ? `, ${h.reason}` : ""}</li>)}</ul>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------ Notifikasi ------------------------------ */
export function NotificationsSection({ api, go, prefs }) {
  const { data, reload } = useFetch(api, "/notifications");
  const readAll = async () => {
    await api.post("/notifications/read", {});
    reload();
  };
  const open = async (n) => {
    await api.post("/notifications/read", { ids: [n.id] }).catch(() => {});
    if (n.link && go) go(n.link);
    reload();
  };
  const items = (data && data.items) || [];
  return (
    <div>
      <PageHeader title="Notifikasi" desc="Setiap perubahan status, pembayaran, dokumen, dan pesan." actions={items.some((n) => !n.read) && <Button variant="outline" icon={CheckCheck} onClick={readAll}>Tandai semua dibaca</Button>} />
      {data === null ? (
        <Loading />
      ) : items.length === 0 ? (
        <Panel><Empty title="Belum ada notifikasi" /></Panel>
      ) : (
        <Panel>
          <ul className="-my-2 divide-y divide-slate-100">
            {items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)} className="w-full py-3 flex items-start gap-3 text-left">
                  <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.read ? "bg-transparent" : "bg-[#001DF3]"}`} />
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm ${n.read ? "text-slate-600" : "font-bold text-[#101828]"}`}>{n.title}</p>
                    {n.body && <p className="text-[13px] text-slate-500">{n.body}</p>}
                    <p className="text-[11px] text-slate-400 mt-0.5">{fmtDateTime(n.at)} · {n.sender}{n.transaction_code ? ` · ${n.transaction_code}` : ""}</p>
                  </div>
                  {n.link && <ChevronRight className="w-4 h-4 text-slate-300 mt-1" />}
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {prefs && <NotificationPreferences api={api} />}
    </div>
  );
}

/* Pengaturan notifikasi pengguna (Fase 6): lonceng selalu aktif; email per kategori bila
   Huniaja sudah menyambungkan pengirim email; WhatsApp belum tersedia. */
function NotificationPreferences({ api }) {
  const notify = useNotify();
  const { data, reload } = useFetch(api, "/notification-preferences");
  const [saving, setSaving] = useState("");
  if (!data || Array.isArray(data)) return null;
  const emailOn = data.channels.email.available;
  const toggle = async (key) => {
    setSaving(key);
    try {
      await api.put("/notification-preferences", { email: { [key]: !data.email[key] } });
      notify(!data.email[key] ? "Email untuk kategori ini dinyalakan." : "Email untuk kategori ini dimatikan.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setSaving("");
    }
  };
  return (
    <Panel title="Pengaturan notifikasi" className="mt-4" desc={`Notifikasi di Huniaja (lonceng) selalu aktif. ${data.channels.email.note}. ${data.channels.whatsapp.note}.`}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[12px] text-slate-500">
              <th className="py-1 pr-3 font-semibold">Kategori</th>
              <th className="px-3 font-semibold text-center">Lonceng</th>
              <th className="px-3 font-semibold text-center">Email</th>
              <th className="pl-3 font-semibold text-center">WhatsApp</th>
            </tr>
          </thead>
          <tbody>
            {data.categories.map((c) => (
              <tr key={c.key} className="border-t border-slate-100">
                <td className="py-2 pr-3">{c.label}</td>
                <td className="px-3 text-center"><input type="checkbox" checked readOnly disabled aria-label={`${c.label} di lonceng, selalu aktif`} /></td>
                <td className="px-3 text-center">
                  <input type="checkbox" checked={!!data.email[c.key]} disabled={!emailOn || saving === c.key} onChange={() => toggle(c.key)} aria-label={`Kirim email untuk ${c.label}`} className="w-4 h-4 accent-[#001DF3] cursor-pointer disabled:cursor-not-allowed" />
                </td>
                <td className="pl-3 text-center"><input type="checkbox" checked={false} readOnly disabled aria-label={`WhatsApp untuk ${c.label}, belum tersedia`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export function useUnread(api) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const tick = () =>
      !document.hidden &&
      api
        .get("/notifications")
        .then((r) => alive && setN(r.data.unread))
        .catch(() => {});
    tick();
    const t = setInterval(tick, 30000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [api]);
  return n;
}

export function BellButton({ count, onClick }) {
  return (
    <button type="button" onClick={onClick} aria-label={`Notifikasi, ${count} belum dibaca`} className="relative w-10 h-10 rounded-full border border-slate-300 bg-white flex items-center justify-center text-[#101828] hover:border-[#001DF3]">
      <Bell className="w-5 h-5" />
      {count > 0 && <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">{count > 99 ? "99+" : count}</span>}
    </button>
  );
}

/* ------------------------------ Bantuan / pengaduan ------------------------------ */
const COMPLAINT_STATUS = {
  open: { label: "Baru", tone: "amber" },
  in_progress: { label: "Ditangani", tone: "blue" },
  resolved: { label: "Selesai", tone: "green" },
  closed: { label: "Ditutup", tone: "slate" },
};

export function ComplaintsSection({ api, admin, transactions = [] }) {
  const notify = useNotify();
  const { data, reload } = useFetch(api, "/complaints");
  const [form, setForm] = useState(null);
  const [reply, setReply] = useState({});
  const [open, setOpen] = useState("");

  const create = async () => {
    try {
      await api.post("/complaints", form);
      setForm(null);
      notify("Pengaduan terkirim. Tim Huniaja akan membalas di sini.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const send = async (c) => {
    try {
      await api.post(`/complaints/${c.id}/replies`, { body: reply[c.id] });
      setReply((r) => ({ ...r, [c.id]: "" }));
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const setStatus = async (c, status) => {
    try {
      await api.patch(`/complaints/${c.id}`, { status });
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };

  return (
    <div>
      <PageHeader
        title={admin ? "Pengaduan" : "Pusat bantuan"}
        desc={admin ? "Pengaduan dari pembeli, mitra, dan developer." : "Sampaikan kendala transaksi atau akun. Tim Huniaja membalas di halaman ini."}
        actions={!admin && !form && <Button icon={Plus} onClick={() => setForm({ subject: "", body: "", category: "transaksi", transaction_id: "" })}>Buat pengaduan</Button>}
      />
      {form && (
        <Panel title="Pengaduan baru" className="mb-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Kategori"><Select value={form.category} onChange={(v) => setForm({ ...form, category: v })} options={[{ value: "transaksi", label: "Transaksi" }, { value: "pembayaran", label: "Pembayaran" }, { value: "dokumen", label: "Dokumen" }, { value: "akun", label: "Akun" }, { value: "lainnya", label: "Lainnya" }]} /></Field>
            <Field label="Transaksi terkait (opsional)"><Select value={form.transaction_id} onChange={(v) => setForm({ ...form, transaction_id: v })} options={[{ value: "", label: "Tidak ada" }, ...transactions.map((t) => ({ value: t.id, label: `${t.code} ${t.project_name}` }))]} /></Field>
            <Field label="Judul" className="md:col-span-2"><TextInput value={form.subject} onChange={(v) => setForm({ ...form, subject: v })} /></Field>
            <Field label="Uraian" className="md:col-span-2"><TextArea rows={4} value={form.body} onChange={(v) => setForm({ ...form, body: v })} /></Field>
          </div>
          <div className="mt-3 flex gap-2"><Button onClick={create}>Kirim</Button><Button variant="ghost" onClick={() => setForm(null)}>Batal</Button></div>
        </Panel>
      )}
      {data === null ? (
        <Loading />
      ) : data.length === 0 ? (
        <Panel><Empty title="Belum ada pengaduan" /></Panel>
      ) : (
        <ul className="space-y-2.5">
          {data.map((c) => {
            const st = COMPLAINT_STATUS[c.status] || COMPLAINT_STATUS.open;
            return (
              <li key={c.id} className="bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5">
                <button type="button" onClick={() => setOpen(open === c.id ? "" : c.id)} className="w-full text-left flex flex-wrap items-start gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <p className="font-extrabold text-[#101828]">{c.subject}</p>
                    <p className="text-[12px] text-slate-500">{admin ? `${c.user_name} (${c.user_role}) · ` : ""}{c.category}{c.transaction_code ? ` · ${c.transaction_code}` : ""} · {fmtDateTime(c.created_at)}</p>
                  </div>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </button>
                {open === c.id && (
                  <div className="mt-3 space-y-2">
                    <p className="text-sm text-slate-700 whitespace-pre-line rounded-2xl bg-[#F5F6FA] p-3">{c.body}</p>
                    {(c.replies || []).map((r, i) => (
                      <div key={i} className={`rounded-2xl p-3 text-sm ${r.from_admin ? "bg-[#001DF3]/[0.06]" : "bg-[#F5F6FA]"}`}>
                        <p className="text-[12px] font-bold text-slate-500">{r.by} · {fmtDateTime(r.at)}</p>
                        <p className="whitespace-pre-line text-slate-700">{r.body}</p>
                      </div>
                    ))}
                    {c.status !== "closed" && (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <TextInput value={reply[c.id] || ""} onChange={(v) => setReply((r) => ({ ...r, [c.id]: v }))} placeholder="Tulis balasan" className="flex-1" />
                        <Button disabled={!reply[c.id]} onClick={() => send(c)}>Balas</Button>
                      </div>
                    )}
                    {admin && (
                      <div className="flex flex-wrap gap-2">
                        {["in_progress", "resolved", "closed"].filter((s) => s !== c.status).map((s) => (
                          <Button key={s} size="sm" variant="outline" onClick={() => setStatus(c, s)}>Tandai {COMPLAINT_STATUS[s].label.toLowerCase()}</Button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
