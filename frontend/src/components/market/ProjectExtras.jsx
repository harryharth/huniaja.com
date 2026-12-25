import React, { useEffect, useRef, useState } from "react";
import { Plus, Trash2, Upload, Check, X, FileText } from "lucide-react";
import { Badge, Button, Field, IconButton, Loading, Panel, Select, TextInput, Toggle, useNotify } from "../../pages/admin/dashboard/ui";
import { useFetch, Stat } from "./Sections";
import { rupiah, shortRupiah, errText, fmtDateTime, openProtected, uploadTo, DOC_STATUS, UNIT_STATUS } from "../../lib/market";

/* Phase 2 parts of the project dashboard (developer and admin):
   categories, marketing materials, publication checklist, moderation, listing documents,
   unit history and project performance. Everything reads and writes the API. */

export function useCategories(api) {
  const [list, setList] = useState([]);
  useEffect(() => {
    api.get("/categories").then((r) => setList(r.data || [])).catch(() => setList([]));
  }, [api]);
  return list;
}

const okUrl = (u) => /^(https:\/\/|\/api\/files\/)/.test(u || "");

// Brochure link and a list of marketing materials (title + https link). Shown to agents who market the project.
export function MarketingMaterials({ value, brochure, onChange, onBrochure }) {
  const [row, setRow] = useState({ title: "", url: "" });
  const add = () => {
    if (!row.title.trim() || !okUrl(row.url.trim())) return;
    onChange([...(value || []), { title: row.title.trim(), url: row.url.trim() }]);
    setRow({ title: "", url: "" });
  };
  return (
    <Panel title="Brosur & materi pemasaran" desc="Hanya mitra yang memasarkan proyek ini yang bisa melihat materi pemasaran. Brosur tampil di halaman proyek.">
      <Field label="Link brosur (https)" hint="Contoh: link Google Drive atau PDF di situs Anda">
        <TextInput value={brochure || ""} onChange={onBrochure} placeholder="https://..." />
      </Field>
      {brochure && !okUrl(brochure) && <p className="mt-1 text-[12px] text-red-600">Link harus diawali https://</p>}
      <ul className="mt-4 space-y-2">
        {(value || []).map((m, i) => (
          <li key={`${m.url}-${i}`} className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm">
            <FileText className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="font-semibold text-[#101828]">{m.title}</span>
            <a href={m.url} target="_blank" rel="noopener noreferrer" className="text-[#001DF3] truncate flex-1 hover:underline">{m.url}</a>
            <IconButton icon={Trash2} label={`Hapus ${m.title}`} onClick={() => onChange(value.filter((_, j) => j !== i))} className="hover:text-red-600" />
          </li>
        ))}
      </ul>
      <div className="mt-3 grid grid-cols-1 md:grid-cols-[1fr_1.5fr_auto] gap-2">
        <TextInput value={row.title} onChange={(v) => setRow({ ...row, title: v })} placeholder="Judul (contoh: Pricelist Desember)" />
        <TextInput value={row.url} onChange={(v) => setRow({ ...row, url: v })} placeholder="https://..." />
        <Button variant="outline" icon={Plus} onClick={add} disabled={!row.title.trim() || !okUrl(row.url.trim())}>Tambah</Button>
      </div>
    </Panel>
  );
}

export function PublishChecklist({ items }) {
  if (!items || !items.length) return null;
  const done = items.filter((i) => i.ok).length;
  return (
    <Panel title="Syarat tayang" desc={`${done} dari ${items.length} syarat terpenuhi. Proyek baru bisa diverifikasi jika semua syarat terpenuhi.`} className="mb-4">
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {items.map((i) => (
          <li key={i.key} className="flex items-center gap-2 text-sm">
            {i.ok ? <Check className="w-4 h-4 text-[#00B512]" /> : <X className="w-4 h-4 text-red-500" />}
            <span className={i.ok ? "text-slate-700" : "text-red-700 font-semibold"}>{i.label}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// Admin: approve, reject, deactivate (suspend) and feature a listing. Reasons are required for reject and suspend.
export function AdminModeration({ api, project, onDone }) {
  const notify = useNotify();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState("");
  const act = async (verification) => {
    setBusy(verification);
    try {
      await api.patch(`/admin/projects/${project.id}/verify`, { verification, reason });
      setReason("");
      notify({ verified: "Proyek terverifikasi dan bisa tampil.", rejected: "Proyek ditolak. Developer mendapat notifikasi.", suspended: "Proyek dinonaktifkan dan disembunyikan dari publik.", pending: "Proyek dikembalikan ke antrean tinjauan." }[verification]);
      onDone();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const feature = async (featured) => {
    try {
      await api.patch(`/admin/projects/${project.id}/feature`, { featured });
      notify(featured ? "Proyek ditampilkan sebagai Properti Pilihan." : "Proyek tidak lagi menjadi Properti Pilihan.");
      onDone();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const allOk = (project.publish_check || []).every((i) => i.ok);
  return (
    <Panel title="Moderasi listing" className="mb-4" desc="Periksa data, foto, dokumen, dan unit sebelum menyetujui.">
      <div className="flex flex-col md:flex-row gap-2">
        <TextInput value={reason} onChange={setReason} placeholder="Alasan (wajib untuk tolak dan nonaktifkan)" className="flex-1" />
        <Button variant="green" onClick={() => act("verified")} loading={busy === "verified"} disabled={!allOk || project.verification === "verified"}>Setujui</Button>
        <Button variant="danger" onClick={() => act("rejected")} loading={busy === "rejected"} disabled={!reason.trim()}>Tolak</Button>
        {project.verification === "verified" ? (
          <Button variant="outline" onClick={() => act("suspended")} loading={busy === "suspended"} disabled={!reason.trim()}>Nonaktifkan</Button>
        ) : project.verification === "suspended" || project.verification === "rejected" ? (
          <Button variant="outline" onClick={() => act("pending")} loading={busy === "pending"}>Tinjau ulang</Button>
        ) : null}
      </div>
      {!allOk && <p className="mt-2 text-[12.5px] text-amber-700">Tombol Setujui aktif setelah semua syarat tayang terpenuhi.</p>}
      <div className="mt-4">
        <Toggle checked={!!project.featured} onChange={feature} label="Tampilkan sebagai Properti Pilihan di beranda" />
      </div>
    </Panel>
  );
}

// Private listing documents: owner developer uploads; admin verifies or rejects. Files open with the caller's credentials.
export function ProjectDocuments({ api, project, admin }) {
  const notify = useNotify();
  const { data, reload } = useFetch(api, `/dev/projects/${project.id}/documents`);
  const [type, setType] = useState("sertifikat");
  const [reasons, setReasons] = useState({});
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const pick = async (e) => {
    const file = (e.target.files || [])[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    try {
      await uploadTo(api, `/dev/projects/${project.id}/documents?type=${encodeURIComponent(type)}`, file);
      notify("Dokumen diunggah. Tim Huniaja akan memeriksanya.");
      reload();
    } catch (err) {
      notify(errText(err), "error");
    } finally {
      setBusy(false);
    }
  };
  const open = (d) => openProtected(api, `/dev/projects/${project.id}/documents/${d.id}/download`).catch((e) => notify(e.message, "error"));
  const review = async (d, action) => {
    try {
      await api.patch(`/admin/projects/${project.id}/documents/${d.id}`, { action, reason: reasons[d.id] || "" });
      notify(action === "verify" ? "Dokumen diverifikasi." : "Dokumen ditolak.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  return (
    <Panel title="Dokumen legal proyek" desc="Bersifat privat: hanya developer pemilik dan admin Huniaja yang bisa membuka. Setiap unduhan dicatat.">
      {data === null ? (
        <Loading />
      ) : (
        <>
          {data.items.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada dokumen.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.items.map((d) => {
                const st = DOC_STATUS[d.status] || DOC_STATUS.uploaded;
                return (
                  <li key={d.id} className="py-3 flex flex-col md:flex-row md:items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-[#101828] text-sm">{d.title}</p>
                      <p className="text-[12px] text-slate-500 truncate">{d.filename}, {fmtDateTime(d.created_at)}{d.reason ? `. Alasan: ${d.reason}` : ""}</p>
                    </div>
                    <Badge tone={st.tone}>{st.label}</Badge>
                    <Button size="sm" variant="outline" onClick={() => open(d)}>Buka</Button>
                    {admin && d.status !== "verified" && (
                      <div className="flex gap-1.5 items-center">
                        <TextInput value={reasons[d.id] || ""} onChange={(v) => setReasons((x) => ({ ...x, [d.id]: v }))} placeholder="Alasan tolak" className="h-9 w-40" />
                        <Button size="sm" variant="danger" disabled={!(reasons[d.id] || "").trim()} onClick={() => review(d, "reject")}>Tolak</Button>
                        <Button size="sm" variant="green" onClick={() => review(d, "verify")}>Verifikasi</Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {!admin && (
            <div className="mt-4 flex flex-col sm:flex-row gap-2">
              <Select value={type} onChange={setType} className="sm:w-64" options={data.types.map((t) => ({ value: t.key, label: t.label }))} />
              <Button icon={Upload} variant="outline" loading={busy} onClick={() => ref.current && ref.current.click()}>Unggah dokumen</Button>
              <input ref={ref} type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={pick} />
            </div>
          )}
        </>
      )}
    </Panel>
  );
}

export function UnitHistory({ api, unit }) {
  const { data } = useFetch(api, `/dev/units/${unit.id}/history`);
  if (data === null) return <Loading />;
  const label = (s) => (s === "deleted" ? "Dihapus" : (UNIT_STATUS[s] || { label: s || "-" }).label);
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-[12.5px]">
      <div>
        <p className="font-bold text-[#101828] mb-1">Riwayat harga</p>
        {data.prices.length === 0 ? <p className="text-slate-500">Belum ada.</p> : (
          <ul className="space-y-1">
            {data.prices.map((h) => (
              <li key={h.id}>
                <span className="tabular-nums">{h.old_price ? `${rupiah(h.old_price)} → ` : ""}<b>{rupiah(h.new_price)}</b></span>
                <span className="block text-slate-500">{fmtDateTime(h.at)}, {h.by}{h.note ? `. ${h.note}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="font-bold text-[#101828] mb-1">Riwayat status</p>
        {data.availability.length === 0 ? <p className="text-slate-500">Belum ada.</p> : (
          <ul className="space-y-1">
            {data.availability.map((h) => (
              <li key={h.id}>
                {h.from ? `${label(h.from)} → ` : ""}<b>{label(h.to)}</b>
                <span className="block text-slate-500">{fmtDateTime(h.at)}, {h.by}{h.note ? `. ${h.note}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function ProjectStats({ api, project }) {
  const { data } = useFetch(api, `/dev/projects/${project.id}/stats`);
  if (data === null) return null;
  return (
    <Panel title="Performa proyek" desc="Dihitung dari data kunjungan, prospek, dan transaksi proyek ini.">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Dilihat" value={data.views} />
        <Stat label="Disimpan pembeli" value={data.wishlist} />
        <Stat label="Prospek" value={data.leads} note={`${data.leads_from_agents} dari mitra`} />
        <Stat label="Booking" value={data.bookings} note={`${data.active} berjalan, ${data.cancelled} batal`} />
        <Stat label="Transaksi selesai" value={data.completed} />
        <Stat label="Nilai penjualan" value={shortRupiah(data.sales_value)} />
        <Stat label="Konversi prospek" value={`${data.conversion_rate}%`} />
        <Stat label="Mitra memasarkan" value={data.agents_marketing} note={`${data.referral_clicks} klik referral`} />
      </div>
      <p className="mt-3 text-[12.5px] text-slate-500">
        Unit: {Object.entries(data.units || {}).map(([k, v]) => `${(UNIT_STATUS[k] || { label: k }).label} ${v}`).join(", ") || "belum ada"} (total {data.unit_total}).
      </p>
    </Panel>
  );
}
