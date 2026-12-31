import React, { useMemo, useState } from "react";
import { Search, FileText, Trash2, Download, ShieldCheck } from "lucide-react";
import { adminApi } from "../adminApi";
import { Badge, Button, Empty, Field, IconButton, Loading, PageHeader, Panel, Select, TextInput, useNotify } from "./ui";
import { useFetch, Stat } from "../../../components/market/Sections";
import { rupiah, shortRupiah, fmtDateTime, errText, openProtected, ROLE_LABEL, USER_STATUS } from "../../../lib/market";

/* Menu admin untuk marketplace: pengguna & verifikasi, analitik, log aktivitas. */

/* ------------------------------ Pengguna & verifikasi ------------------------------ */
const FIELD_LABEL = {
  company_name: "Nama perusahaan", nib: "NIB", npwp: "NPWP", address: "Alamat", phone: "Telepon", website: "Website",
  agent_code: "Kode mitra", agency: "Kantor agensi", license: "No. lisensi", area: "Area", city: "Kota",
  bank_name: "Bank", bank_account: "No. rekening", bank_holder: "Atas nama", ktp: "No. KTP", status: "Status",
};
const fieldLabel = (k) => FIELD_LABEL[k] || k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function UsersSection() {
  const notify = useNotify();
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const path = `/admin/users?${new URLSearchParams({ ...(role && { role }), ...(status && { status }) })}`;
  const { data, reload } = useFetch(adminApi, path);
  const [open, setOpen] = useState("");
  const [reason, setReason] = useState("");
  const [ask, setAsk] = useState("");

  const verify = async (u, st) => {
    try {
      await adminApi.patch(`/admin/users/${u.user_id}/verify`, { status: st, reason });
      setReason("");
      notify(st === "active" ? `${u.name} terverifikasi. Pengguna mendapat notifikasi.` : "Status akun diperbarui.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const remove = async (u) => {
    try {
      await adminApi.delete(`/admin/users/${u.user_id}`);
      notify("Akun dihapus.");
      setAsk("");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const list = (data || []).filter((u) => !q || `${u.name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));
  const pending = (data || []).filter((u) => u.status === "pending").length;

  return (
    <div>
      <PageHeader title="Pengguna & verifikasi" desc="Developer dan mitra wajib diverifikasi sebelum bisa membuat proyek, booking, atau transaksi." />
      <div className="flex flex-col md:flex-row gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <TextInput value={q} onChange={setQ} placeholder="Cari nama atau email" className="pl-10" />
        </div>
        <Select value={role} onChange={setRole} className="md:w-44" options={[{ value: "", label: "Semua peran" }, { value: "developer", label: "Developer" }, { value: "agent", label: "Mitra" }, { value: "buyer", label: "Pembeli" }]} />
        <Select value={status} onChange={setStatus} className="md:w-52" options={[{ value: "", label: "Semua status" }, ...Object.entries(USER_STATUS).map(([k, v]) => ({ value: k, label: v.label }))]} />
      </div>
      {pending > 0 && !status && <p className="mb-3 text-sm font-semibold text-amber-700">{pending} akun menunggu verifikasi.</p>}
      {data === null ? <Loading /> : list.length === 0 ? <Panel><Empty title="Tidak ada pengguna" /></Panel> : (
        <ul className="space-y-2.5">
          {list.map((u) => {
            const st = USER_STATUS[u.status] || USER_STATUS.active;
            const prof = u.developer || u.agent;
            const isOpen = open === u.user_id;
            return (
              <li key={u.user_id} className="bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <button type="button" onClick={() => { setOpen(isOpen ? "" : u.user_id); setReason(""); }} className="flex-1 min-w-[220px] text-left">
                    <p className="font-extrabold text-[#101828]">{u.name || u.email}</p>
                    <p className="text-[12px] text-slate-500">{u.email}{u.phone ? ` · ${u.phone}` : ""} · daftar {fmtDateTime(u.created_at)}</p>
                    {u.developer && <p className="text-[12px] text-slate-600">{u.developer.company_name}</p>}
                    {u.agent && <p className="text-[12px] text-slate-600">{u.agent.agent_code}{u.agent.agency ? ` · ${u.agent.agency}` : ""}</p>}
                  </button>
                  <Badge tone="slate">{ROLE_LABEL[u.role] || u.role}</Badge>
                  <Badge tone={st.tone}>{st.label}</Badge>
                  {ask === u.user_id ? (
                    <span className="inline-flex items-center gap-1">
                      <Button size="sm" variant="danger" onClick={() => remove(u)}>Hapus</Button>
                      <Button size="sm" variant="ghost" onClick={() => setAsk("")}>Batal</Button>
                    </span>
                  ) : (
                    <IconButton icon={Trash2} label="Hapus akun" onClick={() => setAsk(u.user_id)} className="hover:text-red-600" />
                  )}
                </div>
                {isOpen && (
                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
                    {prof && (
                      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-1 text-[13px]">
                        {Object.entries(prof)
                          .filter(([k, v]) => v && typeof v !== "object" && !["id", "user_id", "created_at", "updated_at"].includes(k))
                          .map(([k, v]) => (
                            <div key={k} className="flex gap-2"><dt className="text-slate-500 shrink-0">{fieldLabel(k)}:</dt><dd className="text-[#101828] font-semibold break-all">{String(v)}</dd></div>
                          ))}
                      </dl>
                    )}
                    {prof && (prof.verification_docs || []).length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {prof.verification_docs.map((d) => (
                          <Button key={d.id} size="sm" variant="outline" icon={FileText} onClick={() => openProtected(adminApi, `/verification-docs/${u.user_id}/${d.id}`).catch((e) => notify(e.message, "error"))}>
                            {d.kind}: {d.filename}
                          </Button>
                        ))}
                      </div>
                    ) : (
                      u.role !== "buyer" && <p className="text-[13px] text-amber-700">Belum ada dokumen verifikasi yang diunggah.</p>
                    )}
                    {u.status_reason && <p className="text-[13px] text-slate-600">Catatan terakhir: {u.status_reason}</p>}
                    <div className="flex flex-col md:flex-row gap-2">
                      <TextInput value={reason} onChange={setReason} placeholder="Alasan (wajib untuk tolak / nonaktifkan)" className="flex-1" />
                      {u.status !== "active" && <Button variant="green" onClick={() => verify(u, "active")}>Verifikasi / aktifkan</Button>}
                      {u.status === "pending" && <Button variant="danger" disabled={!reason} onClick={() => verify(u, "rejected")}>Tolak</Button>}
                      {u.status !== "suspended" && <Button variant="outline" disabled={!reason} onClick={() => verify(u, "suspended")}>Nonaktifkan</Button>}
                    </div>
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

/* ------------------------------ Analitik ------------------------------ */
function Breakdown({ title, rows, total }) {
  return (
    <Panel title={title}>
      {!rows || rows.length === 0 ? <p className="text-sm text-slate-500">Belum ada data.</p> : (
        <ul className="space-y-2.5">
          {rows.slice(0, 10).map((r) => (
            <li key={r.key}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="truncate text-[#101828] font-semibold">{r.label}</span>
                <span className="tabular-nums text-slate-600 shrink-0">{r.count} trx · {shortRupiah(r.value)}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-[#001DF3] rounded-full" style={{ width: `${total ? Math.max(2, (r.value / total) * 100) : 0}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function AnalyticsSection() {
  const [f, setF] = useState({ from: "", to: "", city: "", developer: "", agent: "", status: "" });
  const qs = useMemo(() => new URLSearchParams(Object.fromEntries(Object.entries(f).filter(([, v]) => v))).toString(), [f]);
  const { data: s, error } = useFetch(adminApi, `/admin/analytics${qs ? `?${qs}` : ""}`);
  const { data: txs } = useFetch(adminApi, "/tx");
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const exportCsv = () => {
    const rows = [["Kode", "Tanggal", "Proyek", "Unit", "Jenis", "Pembeli", "Kode mitra", "Tahap", "Status", "Nilai", "Pembayaran"]];
    (txs || []).forEach((t) => rows.push([t.code, t.booking_date, t.project_name, t.unit_code, t.type_label, t.buyer_name, t.agent_code || "", t.stage_label, t.status, t.value, t.payment_status]));
    const csv = rows.map((r) => r.map((v) => `"${String(v === undefined || v === null ? "" : v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `transaksi-huniaja-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Analitik" desc="Angka dihitung dari transaksi dan prospek yang benar-benar tercatat." actions={<Button variant="outline" icon={Download} onClick={exportCsv} disabled={!txs || !txs.length}>Ekspor transaksi (CSV)</Button>} />
      <Panel>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <Field label="Dari"><TextInput type="date" value={f.from} onChange={set("from")} /></Field>
          <Field label="Sampai"><TextInput type="date" value={f.to} onChange={set("to")} /></Field>
          <Field label="Kota"><Select value={f.city} onChange={set("city")} options={[{ value: "", label: "Semua" }, ...((s && s.filters && s.filters.cities) || [])]} /></Field>
          <Field label="Developer"><Select value={f.developer} onChange={set("developer")} options={[{ value: "", label: "Semua" }, ...((s && s.filters && s.filters.developers) || []).map((d) => ({ value: d.id, label: d.name }))]} /></Field>
          <Field label="Mitra"><Select value={f.agent} onChange={set("agent")} options={[{ value: "", label: "Semua" }, ...((s && s.filters && s.filters.agents) || []).map((d) => ({ value: d.id, label: d.name }))]} /></Field>
          <Field label="Status"><Select value={f.status} onChange={set("status")} options={[{ value: "", label: "Semua" }, { value: "active", label: "Berjalan" }, { value: "completed", label: "Selesai" }, { value: "cancelled", label: "Dibatalkan" }]} /></Field>
        </div>
      </Panel>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!s || Array.isArray(s) ? <Loading /> : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Nilai transaksi" value={shortRupiah(s.total_value)} note={`selesai ${shortRupiah(s.completed_value)}`} />
            <Stat label="Transaksi" value={s.total_transactions} note={`${s.active} berjalan, ${s.completed} selesai, ${s.cancelled} batal`} />
            <Stat label="Prospek" value={s.leads} note={`konversi ${s.conversion_rate}%`} />
            <Stat label="Rata-rata selesai" value={`${s.avg_days_to_complete} hari`} />
            <Stat label="Developer" value={s.users.developers} />
            <Stat label="Mitra" value={s.users.agents} />
            <Stat label="Pembeli" value={s.users.buyers} note={`${s.users.pending_verification} akun menunggu verifikasi`} />
            <Stat label="Unit tersedia" value={`${s.units_available}/${s.units_total}`} note={`${s.projects} proyek`} />
          </div>
          {s.pending && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Stat label="Menunggu konfirmasi booking" value={s.pending.waiting_confirmation} />
              <Stat label="Menunggu verifikasi bayar" value={s.pending.payment_verification} />
              <Stat label="Ditahan / sengketa" value={`${s.pending.on_hold} / ${s.problems.disputed}`} />
              <Stat label="Risiko tinggi" value={s.problems.health_high} note="lihat menu Kesehatan transaksi" onClick={() => { window.location.href = "/admin/dashboard?menu=health"; }} />
            </div>
          )}
          {s.funnel && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <Panel title="Corong penjualan" desc="Berapa yang sampai ke tiap tahap, dari transaksi yang tercatat.">
                <ul className="space-y-2.5">
                  {s.funnel.map((f) => (
                    <li key={f.key}>
                      <div className="flex justify-between text-sm"><span>{f.label}</span><span className="font-bold tabular-nums">{f.count}</span></div>
                      <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-[#001DF3] rounded-full" style={{ width: `${s.funnel[0].count || s.funnel[1].count ? Math.max(f.count ? 2 : 0, (f.count / Math.max(s.funnel[0].count, s.funnel[1].count)) * 100) : 0}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </Panel>
              <Panel title="12 bulan terakhir" desc="Booking baru (biru) dan transaksi selesai (hijau) per bulan.">
                {(() => {
                  const max = Math.max(1, ...s.trend.map((m) => Math.max(m.bookings, m.completed)));
                  return (
                    <div className="flex items-end gap-1.5 h-40" role="img" aria-label="Grafik booking dan transaksi selesai per bulan">
                      {s.trend.map((m) => (
                        <div key={m.key} className="flex-1 flex flex-col items-center gap-1 min-w-0" title={`${m.key}: ${m.bookings} booking, ${m.completed} selesai`}>
                          <div className="w-full flex items-end gap-0.5 h-32">
                            <div className="flex-1 bg-[#001DF3] rounded-t" style={{ height: `${(m.bookings / max) * 100}%` }} />
                            <div className="flex-1 bg-[#00B512] rounded-t" style={{ height: `${(m.completed / max) * 100}%` }} />
                          </div>
                          <span className="text-[10px] text-slate-500 tabular-nums">{m.key.slice(5)}</span>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </Panel>
            </div>
          )}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Breakdown title="Per developer" rows={s.by_developer} total={s.total_value} />
            <Breakdown title="Per mitra" rows={s.by_agent} total={s.total_value} />
            <Breakdown title="Per kota" rows={s.by_city} total={s.total_value} />
            <Breakdown title="Per proyek" rows={s.by_project} total={s.total_value} />
            <Breakdown title="Per jenis transaksi" rows={s.by_type} total={s.total_value} />
            <Panel title="Tahap transaksi berjalan">
              {s.by_stage.length === 0 ? <p className="text-sm text-slate-500">Tidak ada.</p> : (
                <ul className="space-y-1.5">{s.by_stage.map((b) => <li key={b.key} className="flex justify-between text-sm"><span>{b.label}</span><span className="font-bold tabular-nums">{b.count}</span></li>)}</ul>
              )}
            </Panel>
          </div>
          <Panel title="Transaksi tertahan" desc={`Tanpa perubahan lebih dari 14 hari. ${s.pending_payment_verification} transaksi menunggu verifikasi pembayaran.`}>
            {s.stuck.length === 0 ? <p className="text-sm text-slate-500">Tidak ada.</p> : (
              <ul className="-my-2 divide-y divide-slate-100">
                {s.stuck.map((t) => (
                  <li key={t.id} className="py-2.5 flex justify-between gap-3 text-sm">
                    <a className="font-semibold text-[#101828] hover:text-[#001DF3]" href={`/admin/dashboard?menu=transactions&tx=${t.id}`}>{t.code}, {t.project_name}</a>
                    <span className="text-amber-700 shrink-0">{t.stage}, {t.days} hari</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <p className="text-[12px] text-slate-500">Nilai {rupiah(s.total_value)} tidak termasuk transaksi yang dibatalkan.</p>
        </>
      )}
    </div>
  );
}

/* ------------------------------ Log aktivitas ------------------------------ */
export function AuditLogSection() {
  const [q, setQ] = useState("");
  const [entity, setEntity] = useState("");
  const [applied, setApplied] = useState("");
  const { data, error } = useFetch(adminApi, `/admin/audit-logs?limit=300${applied}`);
  const [open, setOpen] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [chain, setChain] = useState(null);
  const [checking, setChecking] = useState(false);
  const apply = () => setApplied(`${q ? `&q=${encodeURIComponent(q)}` : ""}${entity ? `&entity=${entity}` : ""}${from ? `&from=${from}` : ""}${to ? `&to=${to}` : ""}`);
  const verify = async () => {
    setChecking(true);
    try {
      setChain((await adminApi.get("/admin/audit-logs/verify")).data);
    } catch (e) {
      setChain({ ok: false, problem: { detail: errText(e) } });
    } finally {
      setChecking(false);
    }
  };
  return (
    <div>
      <PageHeader title="Log aktivitas" desc="Catatan permanen setiap perubahan penting. Tidak bisa diubah atau dihapus, termasuk oleh super admin. Setiap catatan dikunci ke catatan sebelumnya, jadi perubahan diam-diam langsung ketahuan."
        actions={<Button variant="outline" icon={ShieldCheck} onClick={verify} disabled={checking}>{checking ? "Memeriksa..." : "Cek keutuhan"}</Button>} />
      {chain && (
        <div className={`mb-4 rounded-2xl px-4 py-3 text-sm ${chain.ok ? "bg-[#00B512]/10 text-[#007A0C]" : "bg-red-100 text-red-700"}`}>
          {chain.ok ? `Utuh. ${chain.checked} catatan diperiksa, tidak ada yang diubah, dihapus, atau disisipkan.${chain.legacy ? ` ${chain.legacy} catatan lama (sebelum fitur ini) tidak bisa diperiksa.` : ""}` : `Bermasalah: ${chain.problem && chain.problem.detail}`}
        </div>
      )}
      <div className="flex flex-col md:flex-row gap-2 mb-4">
        <TextInput value={q} onChange={setQ} placeholder="Cari email, aksi, atau ID" className="flex-1" onKeyDown={(e) => e.key === "Enter" && apply()} />
        <Select value={entity} onChange={setEntity} className="md:w-52" options={[
          { value: "", label: "Semua data" }, { value: "transactions", label: "Transaksi" }, { value: "payments", label: "Pembayaran" },
          { value: "documents", label: "Dokumen" }, { value: "commissions", label: "Komisi" }, { value: "projects", label: "Proyek" },
          { value: "property_units", label: "Unit" }, { value: "users", label: "Pengguna" }, { value: "admin_user", label: "Admin" },
        ]} />
        <TextInput type="date" value={from} onChange={setFrom} className="md:w-40" aria-label="Dari tanggal" />
        <TextInput type="date" value={to} onChange={setTo} className="md:w-40" aria-label="Sampai tanggal" />
        <Button onClick={apply}>Terapkan</Button>
      </div>
      {error && <Panel><Empty title="Log belum bisa dibuka" desc={error} /></Panel>}
      {data === null ? <Loading /> : !error && data.length === 0 ? <Panel><Empty title="Belum ada catatan" /></Panel> : !error && (
        <Panel>
          <ul className="-my-2 divide-y divide-slate-100">
            {data.map((l, i) => {
              const key = `${l.at}-${i}`;
              return (
                <li key={key} className="py-2.5">
                  <button type="button" onClick={() => setOpen(open === key ? "" : key)} className="w-full text-left flex flex-wrap gap-x-3 gap-y-0.5 items-baseline">
                    <span className="text-[12px] text-slate-500 tabular-nums w-36 shrink-0">{fmtDateTime(l.at)}</span>
                    <span className="text-sm font-bold text-[#101828]">{l.action}</span>
                    <span className="text-[12px] text-slate-500">{l.entity} {l.entity_id}</span>
                    <span className="text-[12px] text-slate-600 ml-auto">{l.actor_email || l.actor_id} ({ROLE_LABEL[l.actor_role] || l.actor_role}) · {l.ip}</span>
                  </button>
                  {open === key && (
                    <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2">
                      <pre className="text-[11px] bg-[#F5F6FA] rounded-xl p-3 overflow-x-auto max-h-64">Sebelum: {JSON.stringify(l.before, null, 2)}</pre>
                      <pre className="text-[11px] bg-[#F5F6FA] rounded-xl p-3 overflow-x-auto max-h-64">Sesudah: {JSON.stringify(l.after, null, 2)}</pre>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
    </div>
  );
}
