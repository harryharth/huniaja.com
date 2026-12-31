import React, { useState } from "react";
import { Plus, AlertTriangle, Camera, FileText, Upload, Lock, Search, CheckCircle2, ShieldCheck, Info } from "lucide-react";
import { Badge, Button, ConfirmButton, Empty, Field, Loading, PageHeader, Panel, Select, TextArea, TextInput, useNotify } from "../../pages/admin/dashboard/ui";
import { useFetch, Stat } from "../market/Sections";
import { rupiah, shortRupiah, fmtDateTime, errText, uploadTo, openProtected } from "../../lib/market";
import { CompanyChip } from "./DevCompany";

/* Pilar 3 · Developer Management Ecosystem fase 3: operasional proyek.
   Lahan & legal, Konstruksi (RAB/BOQ, progres unit), Pengadaan (vendor, pesanan, penerimaan barang),
   Arsip dokumen, Serah terima & keluhan pembeli, dan SDM. Semua angka berasal dari data yang dicatat tim;
   tombol muncul sesuai izin peran (server memeriksa hal yang sama). Huniaja tidak memproses uang. */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const dateId = (d) => (d ? `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : "-");
const todayWib = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
const num = (v) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(v || 0);
const opts = (list, blank) => [...(blank ? [{ value: "", label: blank }] : []), ...list.map((x) => ({ value: x.key || x.id, label: x.label || x.name }))];

function useRun(reload) {
  const notify = useNotify();
  const [busy, setBusy] = useState("");
  const run = async (key, fn, okMsg) => {
    setBusy(key);
    try {
      await fn();
      if (okMsg) notify(okMsg);
      if (reload) await reload();
      return true;
    } catch (e) {
      notify(errText(e), "error");
      return false;
    } finally {
      setBusy("");
    }
  };
  return { busy, run };
}

function Tabs({ tabs, tab, set }) {
  return (
    <div className="mt-5 mb-4 flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
      {tabs.map(([k, l]) => (
        <button key={k} type="button" onClick={() => set(k)}
          className={`shrink-0 h-10 px-4 rounded-full text-[14px] font-semibold border transition ${tab === k ? "bg-[#001DF3] border-[#001DF3] text-white" : "bg-white border-slate-200 text-slate-600 hover:border-[#001DF3]"}`}>{l}</button>
      ))}
    </div>
  );
}

// One form grid for every module: spec = [{ k, label, type: text|number|date|select|textarea, options, wide, ph, hint }].
function Fields({ spec, v, set }) {
  const put = (k) => (x) => set({ ...v, [k]: x });
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {spec.filter(Boolean).map((f) => (
        <Field key={f.k} label={f.label} hint={f.hint} className={f.wide ? "sm:col-span-2 lg:col-span-3" : ""}>
          {f.type === "select" ? <Select value={v[f.k]} onChange={put(f.k)} options={f.options} />
            : f.type === "textarea" ? <TextArea value={v[f.k]} onChange={put(f.k)} rows={2} placeholder={f.ph} />
            : <TextInput type={f.type === "date" ? "date" : "text"} inputMode={f.type === "number" ? "decimal" : undefined} value={v[f.k]} onChange={put(f.k)} placeholder={f.ph} />}
        </Field>
      ))}
    </div>
  );
}

function FormPanel({ title, desc, children, onSave, onCancel, busy, saveLabel = "Simpan" }) {
  return (
    <Panel title={title} desc={desc} className="mb-4">
      {children}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={onSave} loading={busy}>{saveLabel}</Button>
        <Button variant="ghost" onClick={onCancel}>Batal</Button>
      </div>
    </Panel>
  );
}

function Alerts({ items, title }) {
  if (!items || !items.length) return null;
  return (
    <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-[13.5px] text-amber-900">
      <p className="font-bold flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {title}</p>
      <ul className="mt-1.5 space-y-0.5">
        {items.map((a) => <li key={a.id}>{a.text} · {a.state === "expired" ? "lewat" : "sampai"} {dateId(a.date)}</li>)}
      </ul>
    </div>
  );
}

function Progress({ pct, tone = "#00B512" }) {
  return (
    <div className="h-2 rounded-full bg-slate-100 overflow-hidden" role="img" aria-label={`${pct || 0}%`}>
      <span className="block h-full rounded-full" style={{ width: `${Math.min(100, pct || 0)}%`, background: tone }} />
    </div>
  );
}

function Head({ title, desc, me }) {
  return <PageHeader title={title} desc={desc} actions={<CompanyChip me={me} />} />;
}

const STATE_TONE = { expired: "red", expiring: "amber", terbit: "green", proses: "blue", belum: "slate", ditolak: "red", valid: "green" };

/* ================================ Lahan & legal ================================ */
const PARCEL0 = { name: "", location: "", project_id: "", area_m2: "", certificate_type: "shm", certificate_no: "", certificate_holder: "", seller_name: "", status: "survey", price: "", note: "" };
const PERMIT0 = { kind: "pbg", project_id: "", title: "", number: "", issuer: "", status: "belum", applied_at: "", issued_at: "", expires_at: "", note: "" };
const LAND_TONE = { survey: "slate", negosiasi: "slate", dp: "amber", lunas: "blue", balik_nama: "blue", selesai: "green", batal: "red" };

export function LandLegal({ api, me, initialTab = "" }) {
  const { data, error, reload } = useFetch(api, "/devco/land");
  const { busy, run } = useRun(reload);
  const [tab, setTab] = useState(initialTab === "izin" ? "izin" : "lahan");
  const [form, setForm] = useState(null);
  if (!data) return <Loading />;
  if (error && !data.parcels) return <Empty title="Lahan & legal belum bisa dimuat" desc={error} />;
  const L = data.labels;
  const projects = opts(data.projects, "Tanpa proyek / kantor");
  const saveParcel = () => run("parcel", () => (form.id ? api.patch(`/devco/land/parcels/${form.id}`, form.v) : api.post("/devco/land/parcels", form.v)), "Data lahan disimpan.").then((ok) => ok && setForm(null));
  const savePermit = () => run("permit", () => (form.id ? api.patch(`/devco/land/permits/${form.id}`, form.v) : api.post("/devco/land/permits", form.v)), "Data izin disimpan.").then((ok) => ok && setForm(null));
  const t = data.totals;
  return (
    <>
      <Head title="Lahan & legal" desc="Bidang tanah yang dibebaskan, status suratnya, dan perizinan tiap proyek." me={me} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Stat label="Bidang lahan" value={t.parcels} note={`${num(t.area_m2)} m²`} />
        <Stat label="Atas nama perusahaan" value={t.owned} note={`${t.in_process} masih diproses`} />
        <Stat label="Izin terbit" value={t.permits_issued} note={`${t.permits_open} belum/sedang diurus`} />
        {t.price !== null ? <Stat label="Nilai lahan tercatat" value={shortRupiah(t.price)} note="tanpa yang batal" /> : <Stat label="Peringatan izin" value={data.alerts.length} note="kedaluwarsa ≤ 60 hari" />}
      </div>
      <Tabs tabs={[["lahan", "Lahan"], ["izin", "Perizinan"]]} tab={tab} set={(k) => { setTab(k); setForm(null); }} />
      <Alerts items={data.alerts} title="Izin perlu diperpanjang" />

      {tab === "lahan" && (
        <>
          {data.can_manage && !form && <div className="mb-4"><Button icon={Plus} onClick={() => setForm({ v: { ...PARCEL0 } })}>Catat bidang lahan</Button></div>}
          {form && (
            <FormPanel title={form.id ? "Ubah bidang lahan" : "Bidang lahan baru"} desc="Isi sesuai surat tanah. Harga hanya terlihat oleh peran legal dan keuangan." onSave={saveParcel} onCancel={() => setForm(null)} busy={busy === "parcel"}>
              <Fields v={form.v} set={(v) => setForm({ ...form, v })} spec={[
                { k: "name", label: "Nama bidang", ph: "Bidang Limo 1" }, { k: "location", label: "Lokasi", ph: "Desa, kecamatan" },
                { k: "project_id", label: "Proyek", type: "select", options: projects }, { k: "area_m2", label: "Luas (m²)", type: "number" },
                { k: "certificate_type", label: "Jenis surat", type: "select", options: opts(L.certificate) }, { k: "certificate_no", label: "Nomor surat" },
                { k: "certificate_holder", label: "Nama di sertifikat" }, { k: "seller_name", label: "Penjual" },
                { k: "status", label: "Status pembebasan", type: "select", options: opts(L.land_status) }, { k: "price", label: "Harga (Rp)", type: "number" },
                { k: "note", label: "Catatan", type: "textarea", wide: true },
              ]} />
            </FormPanel>
          )}
          {data.parcels.filter((x) => !x.archived).length === 0 ? (
            <Panel><Empty title="Belum ada bidang lahan" desc="Catat bidang tanah beserta status surat dan pembebasannya." /></Panel>
          ) : (
            <ul className="space-y-2.5">
              {data.parcels.filter((x) => !x.archived).map((x) => (
                <li key={x.id} className="bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5 flex flex-col md:flex-row md:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-[#101828]">{x.name} <span className="font-medium text-slate-400">{x.project_name && `· ${x.project_name}`}</span></p>
                    <p className="text-[13px] text-slate-500">{[x.location, `${num(x.area_m2)} m²`, `${x.certificate_label}${x.certificate_no ? " " + x.certificate_no : ""}`, x.certificate_holder && `a.n. ${x.certificate_holder}`].filter(Boolean).join(" · ")}</p>
                    {x.note && <p className="text-[12px] text-slate-400 mt-0.5">{x.note}</p>}
                  </div>
                  {x.price !== null && <p className="font-bold tabular-nums text-[#101828] md:w-40 md:text-right">{x.price ? rupiah(x.price) : "-"}</p>}
                  <div className="flex items-center gap-2">
                    <Badge tone={LAND_TONE[x.status]}>{x.status_label}</Badge>
                    {data.can_manage && <Button size="sm" variant="outline" onClick={() => setForm({ id: x.id, v: { ...PARCEL0, ...x, price: x.price || "", area_m2: x.area_m2 || "" } })}>Ubah</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {tab === "izin" && (
        <>
          {data.can_manage && !form && <div className="mb-4"><Button icon={Plus} onClick={() => setForm({ v: { ...PERMIT0 } })}>Catat izin</Button></div>}
          {form && (
            <FormPanel title={form.id ? "Ubah izin" : "Izin baru"} desc="Izin yang sudah terbit wajib diisi tanggal terbitnya. Isi masa berlaku agar ada pengingat sebelum habis." onSave={savePermit} onCancel={() => setForm(null)} busy={busy === "permit"}>
              <Fields v={form.v} set={(v) => setForm({ ...form, v })} spec={[
                { k: "kind", label: "Jenis izin", type: "select", options: opts(L.permit_kind) }, { k: "project_id", label: "Proyek", type: "select", options: projects },
                { k: "status", label: "Status", type: "select", options: opts(L.permit_status) }, { k: "number", label: "Nomor izin" }, { k: "issuer", label: "Instansi penerbit", ph: "DPMPTSP Kota Depok" },
                { k: "title", label: "Keterangan singkat" }, { k: "applied_at", label: "Tanggal pengajuan", type: "date" }, { k: "issued_at", label: "Tanggal terbit", type: "date" },
                { k: "expires_at", label: "Berlaku sampai", type: "date" }, { k: "note", label: "Catatan", type: "textarea", wide: true },
              ]} />
            </FormPanel>
          )}
          {data.permits.filter((x) => !x.archived).length === 0 ? (
            <Panel><Empty title="Belum ada izin tercatat" desc="Catat PKKPR, siteplan, PBG, SLF, dan izin lain per proyek." /></Panel>
          ) : (
            <ul className="space-y-2.5">
              {data.permits.filter((x) => !x.archived).map((x) => (
                <li key={x.id} className="bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5 flex flex-col md:flex-row md:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-[#101828]">{x.kind_label} <span className="font-medium text-slate-400">{x.project_name && `· ${x.project_name}`}</span></p>
                    <p className="text-[13px] text-slate-500">{[x.number, x.issuer, x.issued_at && `terbit ${dateId(x.issued_at)}`, x.expires_at && `berlaku s.d. ${dateId(x.expires_at)}`, !x.issued_at && x.applied_at && `diajukan ${dateId(x.applied_at)}`].filter(Boolean).join(" · ") || x.title || "-"}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={STATE_TONE[x.state]}>{x.state_label}</Badge>
                    {data.can_manage && <Button size="sm" variant="outline" onClick={() => setForm({ id: x.id, v: { ...PERMIT0, ...x } })}>Ubah</Button>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

/* ================================ Konstruksi ================================ */
const RAB0 = { code: "", category: "lainnya", name: "", unit: "m2", volume: "", unit_price: "", done_volume: "", note: "" };

function UnitProgressForm({ api, unit, stages, onDone }) {
  const notify = useNotify();
  const [v, setV] = useState({ pct: String(unit.pct || ""), stage: "", date: todayWib(), note: "" });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      if (file) {
        const q = new URLSearchParams({ unit_id: unit.id, pct: v.pct, stage: v.stage, date: v.date, note: v.note });
        await uploadTo(api, `/devco/construction/progress?${q}`, file);
      } else await api.post("/devco/construction/progress", { unit_id: unit.id, ...v });
      notify(`Progres unit ${unit.code} disimpan.`);
      onDone();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-3 rounded-2xl bg-slate-50 p-3">
      <Fields v={v} set={setV} spec={[
        { k: "pct", label: "Progres (%)", type: "number", ph: "0–100" }, { k: "stage", label: "Tahap", type: "select", options: opts(stages, "Otomatis dari persen") },
        { k: "date", label: "Tanggal", type: "date" }, { k: "note", label: "Catatan", type: "textarea", wide: true, ph: "Wajib bila progres turun" },
      ]} />
      <label className="mt-3 inline-flex items-center gap-2 text-[13px] font-semibold text-slate-700 cursor-pointer">
        <Camera className="w-4 h-4" /> {file ? file.name : "Lampirkan foto (opsional, JPG/PNG/WebP, maks 8 MB)"}
        <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setFile(e.target.files[0] || null)} />
      </label>
      <div className="mt-3 flex gap-2"><Button size="sm" onClick={save} loading={busy}>Simpan progres</Button><Button size="sm" variant="ghost" onClick={onDone}>Batal</Button></div>
    </div>
  );
}

export function Construction({ api, me, initialTab = "" }) {
  const [pid, setPid] = useState("");
  const { data, error, reload } = useFetch(api, `/devco/construction${pid ? `?project_id=${pid}` : ""}`);
  const { busy, run } = useRun(reload);
  const [tab, setTab] = useState(["rab", "riwayat"].includes(initialTab) ? initialTab : "unit");
  const [form, setForm] = useState(null);
  const [edit, setEdit] = useState({});
  const [openUnit, setOpenUnit] = useState("");
  if (!data) return <Loading />;
  if (error && !data.projects) return <Empty title="Konstruksi belum bisa dimuat" desc={error} />;
  const L = data.labels;
  const proj = data.projects.find((p) => p.id === data.project_id);
  const avg = proj && proj.units ? proj.units_avg : null;
  const saveRab = () => run("rab", () => api.post("/devco/construction/rab", { ...form, project_id: data.project_id }), "Item RAB ditambahkan.").then((ok) => ok && setForm(null));
  return (
    <>
      <Head title="Konstruksi" desc="RAB/BOQ, volume terpasang, dan progres pembangunan tiap unit dengan foto lapangan." me={me} />
      {data.projects.length === 0 ? (
        <Panel><Empty title="Belum ada proyek" desc="Buat proyek dan unit dulu, lalu catat RAB dan progresnya di sini." /></Panel>
      ) : (
        <>
          <div className="mb-4 max-w-md"><Field label="Proyek"><Select value={data.project_id} onChange={(v) => { setPid(v); setForm(null); }} options={opts(data.projects)} /></Field></div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            <Stat label="Progres RAB (bobot)" value={data.rab_progress === null ? "-" : `${data.rab_progress}%`} note={`${data.rab.length} item pekerjaan`} />
            <Stat label="Rata-rata progres unit" value={avg === null ? "-" : `${avg}%`} note={proj ? `${proj.units_started}/${proj.units} unit mulai` : ""} />
            <Stat label="Unit selesai 100%" value={proj ? proj.units_done : 0} note="siap serah terima" />
            {data.money_visible ? <Stat label="Nilai RAB" value={shortRupiah(data.rab_total || 0)} note={data.actual_cost !== null ? `realisasi ${shortRupiah(data.actual_cost)} (Buku keuangan)` : "volume × harga satuan"} />
              : <div className="rounded-[20px] border border-slate-200 bg-white p-4 md:p-5 text-[13px] text-slate-500 flex items-center gap-2"><Lock className="w-4 h-4 shrink-0" /> Nilai RAB hanya untuk peran konstruksi dan keuangan.</div>}
          </div>
          <Tabs tabs={[["unit", "Progres unit"], ["rab", "RAB & BOQ"], ["riwayat", "Riwayat & foto"]]} tab={tab} set={setTab} />

          {tab === "unit" && (data.units.length === 0 ? <Panel><Empty title="Proyek ini belum punya unit" desc="Tambahkan unit di menu Proyek & unit." /></Panel> : (
            <ul className="space-y-2">
              {data.units.map((u) => (
                <li key={u.id} className="bg-white rounded-[18px] border border-slate-200/80 p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                    <p className="sm:w-28 font-extrabold text-[#101828]">Unit {u.code}<span className="block text-[12px] font-medium text-slate-400">{u.type}</span></p>
                    <div className="flex-1">
                      <div className="flex justify-between text-[12px] text-slate-500 mb-1"><span>{u.stage_label}{u.updated_at && ` · ${dateId(u.updated_at)}`}</span><span className="font-bold tabular-nums text-[#101828]">{u.pct}%</span></div>
                      <Progress pct={u.pct} tone={u.pct >= 100 ? "#00B512" : "#001DF3"} />
                    </div>
                    <div className="flex gap-2">
                      {u.has_photo && <Button size="sm" variant="ghost" icon={Camera} onClick={() => openProtected(api, `/devco/construction/progress/${u.last_id}/photo`)}>Foto</Button>}
                      {data.can_manage && openUnit !== u.id && <Button size="sm" variant="outline" onClick={() => setOpenUnit(u.id)}>Catat progres</Button>}
                    </div>
                  </div>
                  {openUnit === u.id && <UnitProgressForm api={api} unit={u} stages={L.stage} onDone={() => { setOpenUnit(""); reload(); }} />}
                </li>
              ))}
            </ul>
          ))}

          {tab === "rab" && (
            <>
              {data.can_manage && !form && <div className="mb-4"><Button icon={Plus} onClick={() => setForm({ ...RAB0 })}>Tambah item RAB</Button></div>}
              {form && (
                <FormPanel title="Item RAB baru" desc="Total = volume × harga satuan. Isi volume terpasang untuk menghitung progres (BOQ)." onSave={saveRab} onCancel={() => setForm(null)} busy={busy === "rab"}>
                  <Fields v={form} set={setForm} spec={[
                    { k: "code", label: "Kode", ph: "A.1" }, { k: "category", label: "Kategori", type: "select", options: opts(L.category) }, { k: "name", label: "Uraian pekerjaan", ph: "Galian tanah pondasi" },
                    { k: "unit", label: "Satuan", type: "select", options: opts(L.unit) }, { k: "volume", label: "Volume", type: "number" }, { k: "unit_price", label: "Harga satuan (Rp)", type: "number" },
                    { k: "done_volume", label: "Volume terpasang", type: "number" }, { k: "note", label: "Catatan", wide: true },
                  ]} />
                </FormPanel>
              )}
              <Panel>
                {data.rab.length === 0 ? <Empty title="RAB belum diisi" desc="Masukkan item pekerjaan beserta volumenya." /> : (
                  <div className="overflow-x-auto -mx-2">
                    <table className="w-full text-[13px] min-w-[760px]">
                      <thead><tr className="text-left text-slate-500"><th className="py-2 px-2 font-semibold">Kode</th><th className="py-2 px-2 font-semibold">Uraian</th><th className="py-2 px-2 font-semibold text-right">Volume</th>{data.money_visible && <><th className="py-2 px-2 font-semibold text-right">Harga satuan</th><th className="py-2 px-2 font-semibold text-right">Jumlah</th></>}<th className="py-2 px-2 font-semibold w-48">Terpasang</th>{data.can_manage && <th />}</tr></thead>
                      <tbody>
                        {data.rab.map((r) => (
                          <tr key={r.id} className="border-t border-slate-100 align-top">
                            <td className="py-2.5 px-2 text-slate-500">{r.code || "-"}</td>
                            <td className="py-2.5 px-2"><span className="font-semibold text-[#101828]">{r.name}</span><span className="block text-[12px] text-slate-400">{r.category_label}</span></td>
                            <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">{num(r.volume)} {r.unit_label}</td>
                            {data.money_visible && <><td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">{rupiah(r.unit_price)}</td><td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap font-semibold">{rupiah(r.total)}</td></>}
                            <td className="py-2.5 px-2">
                              {edit[r.id] !== undefined ? (
                                <div className="flex gap-1.5"><TextInput value={edit[r.id]} onChange={(v) => setEdit({ ...edit, [r.id]: v })} inputMode="decimal" className="!h-9" />
                                  <Button size="sm" loading={busy === r.id} onClick={() => run(r.id, () => api.patch(`/devco/construction/rab/${r.id}`, { done_volume: edit[r.id] }), "Volume terpasang disimpan.").then((ok) => ok && setEdit({ ...edit, [r.id]: undefined }))}>OK</Button></div>
                              ) : (
                                <><div className="flex justify-between text-[12px] text-slate-500 mb-1"><span className="tabular-nums">{num(r.done_volume)} / {num(r.volume)}</span><span className="font-bold text-[#101828]">{r.progress_pct}%</span></div><Progress pct={r.progress_pct} /></>
                              )}
                            </td>
                            {data.can_manage && (
                              <td className="py-2.5 px-2 whitespace-nowrap text-right">
                                {edit[r.id] === undefined && <Button size="sm" variant="ghost" onClick={() => setEdit({ ...edit, [r.id]: String(r.done_volume) })}>Ubah</Button>}
                                <ConfirmButton size="sm" variant="ghost" confirmText="Hapus item?" onConfirm={() => run(r.id + "x", () => api.post(`/devco/construction/rab/${r.id}/remove`, { reason: "Dihapus dari RAB (salah input/tidak dipakai)" }), "Item dihapus dari RAB.")}>Hapus</ConfirmButton>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </>
          )}

          {tab === "riwayat" && (
            <Panel title="Riwayat progres" desc="40 catatan terakhir di proyek ini">
              {data.log.length === 0 ? <p className="text-sm text-slate-500">Belum ada catatan progres.</p> : (
                <ul className="divide-y divide-slate-100">
                  {data.log.map((l) => (
                    <li key={l.id} className="py-2.5 flex items-start gap-3">
                      <span className="w-12 shrink-0 text-right font-extrabold tabular-nums text-[#101828]">{l.pct}%</span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-[13.5px] text-[#101828]">Unit {l.unit_code} · {l.stage_label}{l.note && <span className="text-slate-500"> · {l.note}</span>}</span>
                        <span className="block text-[12px] text-slate-400">{dateId(l.date)} · {l.by}</span>
                      </span>
                      {l.has_photo && <Button size="sm" variant="ghost" icon={Camera} onClick={() => openProtected(api, `/devco/construction/progress/${l.id}/photo`)}>Foto</Button>}
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          )}
        </>
      )}
    </>
  );
}

/* ================================ Pengadaan ================================ */
const VENDOR0 = { name: "", kind: "material", contact_name: "", phone: "", email: "", address: "", note: "" };
const ITEM0 = { name: "", qty: "", unit: "", price: "" };
const PO_TONE = { draft: "slate", ordered: "blue", partial: "amber", received: "green", cancelled: "red" };

function ReceiveForm({ api, o, onDone }) {
  const notify = useNotify();
  const [qty, setQty] = useState(o.items.map((i) => String(Math.max(0, i.qty - (i.received || 0)))));
  const [payable, setPayable] = useState(true);
  const [v, setV] = useState({ date: todayWib(), due_date: "", note: "" });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api.post(`/devco/procurement/orders/${o.id}/receive`, { ...v, record_payable: payable, items: qty.map((q, index) => ({ index, qty: q || 0 })) });
      notify(payable ? "Penerimaan dicatat. Utang ke vendor masuk ke Buku keuangan." : "Penerimaan dicatat.");
      onDone();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-3 rounded-2xl bg-slate-50 p-3">
      <p className="text-[13px] font-bold text-[#101828] mb-2">Barang yang diterima sekarang</p>
      <ul className="space-y-1.5 mb-3">
        {o.items.map((i, n) => (
          <li key={n} className="flex items-center gap-2 text-[13px]">
            <span className="flex-1 min-w-0 truncate">{i.name} <span className="text-slate-400">(sisa {num(i.qty - (i.received || 0))} {i.unit})</span></span>
            <TextInput value={qty[n]} onChange={(x) => setQty(qty.map((y, k) => (k === n ? x : y)))} inputMode="decimal" className="!h-9 !w-24" />
          </li>
        ))}
      </ul>
      <Fields v={v} set={setV} spec={[{ k: "date", label: "Tanggal terima", type: "date" }, payable && { k: "due_date", label: "Jatuh tempo bayar", type: "date", hint: "Kosong = 30 hari" }, { k: "note", label: "Catatan (no. surat jalan)" }]} />
      <label className="mt-3 flex items-center gap-2 text-[13px] text-slate-700"><input type="checkbox" checked={payable} onChange={(e) => setPayable(e.target.checked)} /> Catat tagihan vendor sebagai utang di Buku keuangan</label>
      <div className="mt-3 flex gap-2"><Button size="sm" onClick={save} loading={busy}>Simpan penerimaan</Button><Button size="sm" variant="ghost" onClick={onDone}>Batal</Button></div>
    </div>
  );
}

export function Procurement({ api, me, initialTab = "" }) {
  const { data, error, reload } = useFetch(api, "/devco/procurement");
  const { busy, run } = useRun(reload);
  const [tab, setTab] = useState(initialTab === "vendor" ? "vendor" : "pesanan");
  const [vform, setVform] = useState(null);
  const [po, setPo] = useState(null);
  const [recv, setRecv] = useState("");
  const [filter, setFilter] = useState("");
  if (!data) return <Loading />;
  if (error && !data.orders) return <Empty title="Pengadaan belum bisa dimuat" desc={error} />;
  const active = data.vendors.filter((v) => v.status === "active");
  const poTotal = po ? po.items.reduce((s, i) => s + (Number(String(i.qty).replace(",", ".")) || 0) * (Number(i.price) || 0), 0) : 0;
  const savePo = () => run("po", () => api.post("/devco/procurement/orders", po), "Pesanan dibuat sebagai draf.").then((ok) => ok && setPo(null));
  const saveVendor = () => run("ven", () => (vform.id ? api.patch(`/devco/procurement/vendors/${vform.id}`, vform.v) : api.post("/devco/procurement/vendors", vform.v)), "Vendor disimpan.").then((ok) => ok && setVform(null));
  const orders = data.orders.filter((o) => !filter || o.status === filter);
  return (
    <>
      <Head title="Pengadaan" desc="Vendor, pesanan material, dan penerimaan barang. Tagihan vendor yang diterima tercatat sebagai utang di Buku keuangan." me={me} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Stat label="Pesanan terbuka" value={data.totals.open} note="draf, dipesan, diterima sebagian" />
        <Stat label="Terlambat" value={data.totals.late} note="lewat tanggal dibutuhkan" />
        <Stat label="Nilai belum diterima" value={shortRupiah(data.totals.value_open)} note="pesanan yang sudah dikirim" />
        <Stat label="Vendor aktif" value={active.length} note={`${data.vendors.length} vendor tercatat`} />
      </div>
      <Tabs tabs={[["pesanan", "Pesanan material"], ["vendor", "Vendor"]]} tab={tab} set={setTab} />

      {tab === "pesanan" && (
        <>
          <div className="mb-4 flex flex-col sm:flex-row gap-2 sm:items-center">
            {data.can_manage && !po && <Button icon={Plus} disabled={!active.length} onClick={() => setPo({ vendor_id: (active[0] || {}).id || "", project_id: "", needed_date: "", note: "", items: [{ ...ITEM0 }] })}>Buat pesanan</Button>}
            {data.can_manage && !active.length && <p className="text-[13px] text-slate-500">Tambahkan vendor dulu di tab Vendor.</p>}
            <Select value={filter} onChange={setFilter} className="sm:w-56 sm:ml-auto" options={opts(data.labels.po_status, "Semua status")} />
          </div>
          {po && (
            <FormPanel title="Pesanan material baru" desc="Disimpan sebagai draf. Kirim ke vendor di luar Huniaja, lalu tandai Dipesan." onSave={savePo} onCancel={() => setPo(null)} busy={busy === "po"} saveLabel="Simpan draf">
              <Fields v={po} set={setPo} spec={[
                { k: "vendor_id", label: "Vendor", type: "select", options: opts(active) }, { k: "project_id", label: "Proyek", type: "select", options: opts(data.projects, "Kantor / umum") },
                { k: "needed_date", label: "Dibutuhkan tanggal", type: "date" },
              ]} />
              <p className="mt-4 mb-2 text-[13px] font-bold text-[#101828]">Barang</p>
              <div className="space-y-2">
                {po.items.map((it, n) => (
                  <div key={n} className="grid grid-cols-12 gap-2">
                    <TextInput className="col-span-12 sm:col-span-5" placeholder="Nama barang" value={it.name} onChange={(x) => setPo({ ...po, items: po.items.map((y, k) => (k === n ? { ...y, name: x } : y)) })} />
                    <TextInput className="col-span-4 sm:col-span-2" placeholder="Jumlah" inputMode="decimal" value={it.qty} onChange={(x) => setPo({ ...po, items: po.items.map((y, k) => (k === n ? { ...y, qty: x } : y)) })} />
                    <TextInput className="col-span-3 sm:col-span-2" placeholder="Satuan" value={it.unit} onChange={(x) => setPo({ ...po, items: po.items.map((y, k) => (k === n ? { ...y, unit: x } : y)) })} />
                    <TextInput className="col-span-5 sm:col-span-3" placeholder="Harga satuan" inputMode="numeric" value={it.price} onChange={(x) => setPo({ ...po, items: po.items.map((y, k) => (k === n ? { ...y, price: x } : y)) })} />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-3">
                <Button size="sm" variant="ghost" icon={Plus} onClick={() => setPo({ ...po, items: [...po.items, { ...ITEM0 }] })}>Tambah baris</Button>
                {po.items.length > 1 && <Button size="sm" variant="ghost" onClick={() => setPo({ ...po, items: po.items.slice(0, -1) })}>Hapus baris terakhir</Button>}
                <span className="ml-auto text-[14px] font-extrabold tabular-nums text-[#101828]">Total {rupiah(Math.round(poTotal))}</span>
              </div>
            </FormPanel>
          )}
          {orders.length === 0 ? <Panel><Empty title="Belum ada pesanan" desc="Pesanan material dan penerimaan barang akan tampil di sini." /></Panel> : (
            <ul className="space-y-2.5">
              {orders.map((o) => (
                <li key={o.id} className="bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5">
                  <div className="flex flex-col md:flex-row md:items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-[12px] font-semibold text-slate-500">{o.code} · dibuat {fmtDateTime(o.created_at)}</p>
                      <p className="font-extrabold text-[#101828]">{o.vendor_name}<span className="font-medium text-slate-400">{o.project_name && ` · ${o.project_name}`}</span></p>
                      <p className="text-[13px] text-slate-500">{o.items.map((i) => `${i.name} ${num(i.received || 0)}/${num(i.qty)} ${i.unit}`).join(" · ")}</p>
                      {o.needed_date && <p className={`text-[12px] ${o.late ? "text-red-600 font-semibold" : "text-slate-400"}`}>Dibutuhkan {dateId(o.needed_date)}{o.late ? " · terlambat" : ""}</p>}
                      {o.cancel_reason && <p className="text-[12px] text-red-600">Dibatalkan: {o.cancel_reason}</p>}
                      {(o.receipts || []).map((rc, k) => <p key={k} className="text-[12px] text-slate-500">Diterima {dateId(rc.date)} · {rupiah(rc.amount)}{rc.bill_id ? " · utang tercatat di Buku keuangan" : ""}{rc.note ? ` · ${rc.note}` : ""}</p>)}
                    </div>
                    <div className="md:text-right">
                      <p className="font-extrabold tabular-nums text-[#101828]">{rupiah(o.total)}</p>
                      <div className="mt-1"><Badge tone={PO_TONE[o.status]}>{o.status_label}</Badge></div>
                    </div>
                  </div>
                  {data.can_manage && recv !== o.id && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {o.status === "draft" && <Button size="sm" loading={busy === o.id} onClick={() => run(o.id, () => api.post(`/devco/procurement/orders/${o.id}/order`, {}), "Pesanan ditandai sudah dikirim ke vendor.")}>Tandai dipesan</Button>}
                      {["ordered", "partial"].includes(o.status) && <Button size="sm" variant="green" onClick={() => setRecv(o.id)}>Catat penerimaan</Button>}
                      {["draft", "ordered"].includes(o.status) && !(o.receipts || []).length && (
                        <ConfirmButton size="sm" variant="ghost" confirmText="Batalkan pesanan?" onConfirm={() => run(o.id + "c", () => api.post(`/devco/procurement/orders/${o.id}/cancel`, { reason: "Dibatalkan oleh tim pengadaan" }), "Pesanan dibatalkan.")}>Batalkan</ConfirmButton>
                      )}
                    </div>
                  )}
                  {recv === o.id && <ReceiveForm api={api} o={o} onDone={() => { setRecv(""); reload(); }} />}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {tab === "vendor" && (
        <>
          {data.can_manage && !vform && <div className="mb-4"><Button icon={Plus} onClick={() => setVform({ v: { ...VENDOR0 } })}>Tambah vendor</Button></div>}
          {vform && (
            <FormPanel title={vform.id ? "Ubah vendor" : "Vendor baru"} onSave={saveVendor} onCancel={() => setVform(null)} busy={busy === "ven"}>
              <Fields v={vform.v} set={(v) => setVform({ ...vform, v })} spec={[
                { k: "name", label: "Nama vendor", ph: "TB Maju Jaya" }, { k: "kind", label: "Jenis", type: "select", options: opts(data.labels.vendor_kind) }, { k: "contact_name", label: "Nama kontak" },
                { k: "phone", label: "Telepon" }, { k: "email", label: "Email" }, { k: "address", label: "Alamat" }, { k: "note", label: "Catatan", type: "textarea", wide: true },
              ]} />
            </FormPanel>
          )}
          {data.vendors.length === 0 ? <Panel><Empty title="Belum ada vendor" desc="Simpan toko material, kontraktor, dan konsultan yang biasa dipakai." /></Panel> : (
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {data.vendors.map((v) => (
                <li key={v.id} className="bg-white rounded-[20px] border border-slate-200/80 p-4">
                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-extrabold text-[#101828] truncate">{v.name}</p>
                      <p className="text-[12px] text-slate-500">{v.kind_label}{v.contact_name && ` · ${v.contact_name}`}{v.phone && ` · ${v.phone}`}</p>
                      <p className="mt-1 text-[12px] text-slate-500">{v.orders} pesanan · {rupiah(v.value)}</p>
                    </div>
                    <Badge tone={v.status === "active" ? "green" : "slate"}>{v.status === "active" ? "Aktif" : "Tidak dipakai"}</Badge>
                  </div>
                  {data.can_manage && (
                    <div className="mt-2 flex gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setVform({ id: v.id, v: { ...VENDOR0, ...v } })}>Ubah</Button>
                      <Button size="sm" variant="ghost" loading={busy === v.id} onClick={() => run(v.id, () => api.patch(`/devco/procurement/vendors/${v.id}`, { status: v.status === "active" ? "inactive" : "active" }), "Status vendor diubah.")}>{v.status === "active" ? "Tandai tidak dipakai" : "Aktifkan lagi"}</Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

/* ================================ Arsip dokumen ================================ */
const DOC0 = { title: "", category: "", project_id: "", doc_no: "", issued_at: "", expires_at: "", note: "" };
const EXP = { expired: ["red", "Kedaluwarsa"], expiring: ["amber", "Segera habis"], valid: ["green", "Berlaku"] };

export function DocArchive({ api, me }) {
  const { data, error, reload } = useFetch(api, "/devco/archive");
  const notify = useNotify();
  const { run } = useRun(reload);
  const [form, setForm] = useState(null);
  const [file, setFile] = useState(null);
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState("");
  if (!data) return <Loading />;
  if (error && !data.items) return <Empty title="Arsip belum bisa dimuat" desc={error} />;
  const upload = async (query, f, msg) => {
    try {
      await uploadTo(api, `/devco/archive?${new URLSearchParams(query)}`, f);
      notify(msg);
      setForm(null);
      setFile(null);
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const items = data.items.filter((d) => (!cat || d.category === cat) && (!q || `${d.title} ${d.doc_no} ${d.project_name}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <Head title="Arsip dokumen" desc="Satu tempat untuk sertifikat, izin, kontrak, gambar kerja, BAST, dan dokumen perusahaan, lengkap dengan versi dan masa berlaku." me={me} />
      <Alerts items={data.alerts} title="Dokumen perlu diperbarui" />
      <div className="mb-4 flex flex-col sm:flex-row gap-2">
        {data.can_manage && !form && <Button icon={Upload} onClick={() => setForm({ ...DOC0, category: (data.categories[0] || {}).key || "" })}>Unggah dokumen</Button>}
        <div className="relative flex-1"><Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" /><TextInput value={q} onChange={setQ} placeholder="Cari judul, nomor, proyek" className="pl-10" /></div>
        <Select value={cat} onChange={setCat} className="sm:w-60" options={[{ value: "", label: "Semua kategori" }, ...data.categories.map((c) => ({ value: c.key, label: `${c.label} (${c.count})` }))]} />
      </div>
      {form && (
        <FormPanel title="Unggah dokumen" desc="PDF, JPG, PNG, atau WebP, maksimal 8 MB. File disimpan privat dan hanya bisa dibuka tim yang berhak." onSave={() => (file ? upload(form, file, "Dokumen diunggah.") : notify("Pilih file dulu", "error"))} onCancel={() => setForm(null)} saveLabel="Unggah">
          <Fields v={form} set={setForm} spec={[
            { k: "title", label: "Judul", ph: "PBG Griya Asri" }, { k: "category", label: "Kategori", type: "select", options: opts(data.categories) }, { k: "project_id", label: "Proyek", type: "select", options: opts(data.projects, "Perusahaan / umum") },
            { k: "doc_no", label: "Nomor dokumen" }, { k: "issued_at", label: "Tanggal terbit", type: "date" }, { k: "expires_at", label: "Berlaku sampai", type: "date" }, { k: "note", label: "Catatan", wide: true },
          ]} />
          <label className="mt-3 inline-flex items-center gap-2 text-[13px] font-semibold text-[#001DF3] cursor-pointer"><FileText className="w-4 h-4" /> {file ? file.name : "Pilih file"}
            <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
        </FormPanel>
      )}
      {items.length === 0 ? <Panel><Empty title="Belum ada dokumen" desc={data.items.length ? "Tidak ada yang cocok dengan pencarian." : "Unggah dokumen penting perusahaan dan proyek di sini."} /></Panel> : (
        <ul className="space-y-2.5">
          {items.map((d) => (
            <li key={d.id} className="bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5">
              <div className="flex flex-col md:flex-row md:items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className="font-extrabold text-[#101828]">{d.title} <span className="text-[12px] font-semibold text-slate-400">v{d.version}</span></p>
                  <p className="text-[13px] text-slate-500">{[d.category_label, d.project_name, d.doc_no, d.expires_at && `berlaku s.d. ${dateId(d.expires_at)}`].filter(Boolean).join(" · ")}</p>
                  <p className="text-[12px] text-slate-400">{d.filename} · {d.uploaded_by} · {fmtDateTime(d.created_at)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {d.expiry && <Badge tone={EXP[d.expiry][0]}>{EXP[d.expiry][1]}</Badge>}
                  <Button size="sm" variant="outline" icon={FileText} onClick={() => openProtected(api, `/devco/archive/${d.id}/download`).catch((e) => notify(e.message, "error"))}>Buka</Button>
                  {data.can_manage && (
                    <label className="inline-flex items-center h-9 px-3.5 rounded-full text-[13px] font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer gap-1.5"><Upload className="w-4 h-4" /> Versi baru
                      <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files[0] && upload({ replaces: d.id }, e.target.files[0], `Versi ${d.version + 1} diunggah.`)} /></label>
                  )}
                  {d.versions.length > 0 && <Button size="sm" variant="ghost" onClick={() => setOpen(open === d.id ? "" : d.id)}>{d.versions.length} versi lama</Button>}
                  {data.can_manage && <ConfirmButton size="sm" variant="ghost" confirmText="Pindah ke arsip lama?" onConfirm={() => run(d.id, () => api.post(`/devco/archive/${d.id}/remove`, { reason: "Tidak berlaku lagi" }), "Dokumen dipindah ke arsip lama.")}>Arsipkan</ConfirmButton>}
                </div>
              </div>
              {open === d.id && (
                <ul className="mt-3 rounded-2xl bg-slate-50 p-3 space-y-1">
                  {d.versions.map((x) => (
                    <li key={x.id} className="flex items-center gap-2 text-[13px]"><span className="flex-1">v{x.version} · {x.filename} · {x.uploaded_by} · {fmtDateTime(x.created_at)}</span>
                      <Button size="sm" variant="ghost" onClick={() => openProtected(api, `/devco/archive/${x.id}/download`).catch((e) => notify(e.message, "error"))}>Buka</Button></li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/* ================================ Serah terima & after sales ================================ */
const TICKET_TONE = { open: "red", in_progress: "amber", resolved: "green", closed: "slate" };
const PRIO_TONE = { rendah: "slate", sedang: "blue", tinggi: "amber", darurat: "red" };

function HandoverCard({ api, x, checklist, manage, reload }) {
  const { busy, run } = useRun(reload);
  const [mode, setMode] = useState("");
  const [v, setV] = useState({ date: todayWib(), warranty_days: "100", scheduled_at: "", reason: "" });
  const done = x.status === "done";
  const patch = (body, msg) => run(body.action || "c", () => api.patch(`/devco/handover/${x.id}`, body), msg).then((ok) => ok && setMode(""));
  return (
    <li className="bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5">
      <div className="flex flex-col md:flex-row md:items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-extrabold text-[#101828]">Unit {x.unit_code} <span className="font-medium text-slate-400">· {x.project_name}</span></p>
          <p className="text-[13px] text-slate-500">{x.buyer_name}{x.transaction_code && ` · ${x.transaction_code}`} · {done ? `diserahkan ${dateId(x.done_at)}` : `jadwal ${dateId(x.scheduled_at)}${x.time ? " " + x.time : ""}`}</p>
          {done && <p className={`text-[12px] font-semibold ${x.under_warranty ? "text-[#007A0C]" : "text-slate-400"}`}>{x.under_warranty ? `Garansi sampai ${dateId(x.warranty_until)}` : `Garansi berakhir ${dateId(x.warranty_until)}`}</p>}
          {x.cancel_reason && <p className="text-[12px] text-red-600">Dibatalkan: {x.cancel_reason}</p>}
        </div>
        <Badge tone={done ? "green" : x.status === "cancelled" ? "red" : "blue"}>{x.status_label}</Badge>
      </div>
      {x.status !== "cancelled" && (
        <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {checklist.map((c) => (
            <li key={c.key}>
              <label className={`flex items-start gap-2 text-[13px] ${x.checklist[c.key] ? "text-[#101828]" : "text-slate-500"}`}>
                <input type="checkbox" className="mt-0.5" checked={!!x.checklist[c.key]} disabled={!manage || done || !!busy}
                  onChange={(e) => run("c", () => api.patch(`/devco/handover/${x.id}`, { checklist: { [c.key]: e.target.checked } }))} />
                <span>{c.label}{c.required && <span className="text-red-500"> *</span>}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {manage && x.status === "scheduled" && !mode && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="green" icon={CheckCircle2} onClick={() => setMode("complete")}>Selesaikan serah terima</Button>
          <Button size="sm" variant="outline" onClick={() => setMode("reschedule")}>Jadwal ulang</Button>
          <Button size="sm" variant="ghost" onClick={() => setMode("cancel")}>Batalkan</Button>
        </div>
      )}
      {mode && (
        <div className="mt-3 rounded-2xl bg-slate-50 p-3">
          <Fields v={v} set={setV} spec={mode === "complete" ? [{ k: "date", label: "Tanggal serah terima", type: "date" }, { k: "warranty_days", label: "Masa garansi (hari)", type: "number", hint: "Umumnya masa pemeliharaan 100 hari" }]
            : mode === "reschedule" ? [{ k: "scheduled_at", label: "Tanggal baru", type: "date" }, { k: "reason", label: "Alasan" }] : [{ k: "reason", label: "Alasan pembatalan", wide: true }]} />
          <div className="mt-3 flex gap-2">
            <Button size="sm" loading={!!busy} onClick={() => patch(mode === "complete" ? { action: "complete", date: v.date, warranty_days: v.warranty_days } : mode === "reschedule" ? { action: "reschedule", scheduled_at: v.scheduled_at, reason: v.reason } : { action: "cancel", reason: v.reason },
              mode === "complete" ? "Serah terima selesai. Garansi mulai berjalan." : mode === "reschedule" ? "Jadwal diubah." : "Serah terima dibatalkan.")}>Simpan</Button>
            <Button size="sm" variant="ghost" onClick={() => setMode("")}>Batal</Button>
          </div>
        </div>
      )}
    </li>
  );
}

function TicketCard({ api, t, manage, reload }) {
  const { busy, run } = useRun(reload);
  const [note, setNote] = useState("");
  const act = (action, msg) => run(action, () => api.patch(`/devco/aftersales/${t.id}`, { action, note }), msg).then((ok) => ok && setNote(""));
  return (
    <li className="bg-white rounded-[20px] border border-slate-200/80 p-4 md:p-5">
      <div className="flex flex-col md:flex-row md:items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-semibold text-slate-500">{t.code} · dilaporkan {dateId(t.reported_at)}{t.assignee && ` · ditangani ${t.assignee}`}</p>
          <p className="font-extrabold text-[#101828]">Unit {t.unit_code} · {t.category_label} <span className="font-medium text-slate-400">· {t.project_name}</span></p>
          <p className="text-[13.5px] text-slate-700">{t.description}</p>
          <p className="text-[12px] text-slate-500">{t.reporter_name}{t.reporter_phone && ` · ${t.reporter_phone}`}</p>
          <ul className="mt-1.5 space-y-0.5">{t.history.slice(1).map((h, i) => <li key={i} className="text-[12px] text-slate-400">{fmtDateTime(h.at)} · {h.by}: {h.text}</li>)}</ul>
        </div>
        <div className="flex flex-wrap md:flex-col items-start md:items-end gap-1.5">
          <Badge tone={TICKET_TONE[t.status]}>{t.status_label}</Badge>
          <Badge tone={PRIO_TONE[t.priority]}>{t.priority_label}</Badge>
          <Badge tone={t.under_warranty ? "green" : "slate"}>{t.under_warranty ? "Dalam garansi" : "Di luar garansi"}</Badge>
        </div>
      </div>
      {manage && t.status !== "closed" && (
        <div className="mt-3 flex flex-col sm:flex-row gap-2">
          <TextInput value={note} onChange={setNote} placeholder={t.status === "resolved" ? "Alasan dibuka lagi (bila perlu)" : "Catatan perbaikan"} className="flex-1" />
          <div className="flex gap-2">
            {t.status === "open" && <Button size="sm" loading={busy === "start"} onClick={() => act("start", "Keluhan mulai dikerjakan.")}>Mulai kerjakan</Button>}
            {["open", "in_progress"].includes(t.status) && <Button size="sm" variant="green" loading={busy === "resolve"} onClick={() => act("resolve", "Keluhan ditandai selesai diperbaiki.")}>Selesai diperbaiki</Button>}
            {t.status === "resolved" && <Button size="sm" loading={busy === "close"} onClick={() => act("close", "Keluhan ditutup.")}>Tutup</Button>}
            {t.status === "resolved" && <Button size="sm" variant="ghost" loading={busy === "reopen"} onClick={() => act("reopen", "Keluhan dibuka lagi.")}>Buka lagi</Button>}
          </div>
        </div>
      )}
      {manage && t.status === "closed" && <div className="mt-2"><Button size="sm" variant="ghost" onClick={() => act("reopen", "Keluhan dibuka lagi.")}>Buka lagi</Button></div>}
    </li>
  );
}

export function Handover({ api, me, initialTab = "" }) {
  const { data, error, reload } = useFetch(api, "/devco/handover");
  const { busy, run } = useRun(reload);
  const [tab, setTab] = useState(initialTab === "keluhan" ? "keluhan" : "serah");
  const [sched, setSched] = useState(null);
  const [tk, setTk] = useState(null);
  if (!data) return <Loading />;
  if (error && !data.handovers) return <Empty title="Serah terima belum bisa dimuat" desc={error} />;
  const units = [...data.handovers.filter((x) => x.status === "done").map((x) => ({ id: x.unit_id, name: `Unit ${x.unit_code} · ${x.project_name} · ${x.buyer_name}` })),
    ...data.ready.map((u) => ({ id: u.unit_id, name: `Unit ${u.unit_code} · ${u.project_name}` })), ...data.handovers.filter((x) => x.status === "scheduled").map((x) => ({ id: x.unit_id, name: `Unit ${x.unit_code} · ${x.project_name}` }))];
  const saveSched = () => run("sched", () => api.post("/devco/handover", sched), "Serah terima dijadwalkan.").then((ok) => ok && setSched(null));
  const saveTk = () => run("tk", () => api.post("/devco/aftersales", tk), "Keluhan dicatat.").then((ok) => ok && setTk(null));
  const t = data.totals;
  return (
    <>
      <Head title="Serah terima & keluhan" desc="Jadwal serah terima kunci dengan daftar periksa BAST, masa garansi, dan keluhan pembeli setelah serah terima." me={me} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Stat label="Siap diserahkan" value={data.ready.length} note="terjual atau selesai dibangun" />
        <Stat label="Terjadwal" value={t.scheduled} note="serah terima mendatang" />
        <Stat label="Dalam garansi" value={t.warranty} note={`${t.done} unit sudah diserahkan`} />
        <Stat label="Keluhan terbuka" value={t.tickets_open} note="belum selesai" onClick={() => setTab("keluhan")} />
      </div>
      <Tabs tabs={[["serah", "Serah terima"], ["keluhan", "Keluhan pembeli"]]} tab={tab} set={setTab} />

      {tab === "serah" && (
        <>
          {data.ready.length > 0 && (
            <Panel title="Siap diserahkan" desc="Unit yang sudah dibeli lewat Huniaja atau progresnya 100%, belum punya jadwal" className="mb-4">
              <ul className="divide-y divide-slate-100">
                {data.ready.map((u) => (
                  <li key={u.unit_id} className="py-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <p className="flex-1 text-[13.5px]"><span className="font-bold text-[#101828]">Unit {u.unit_code}</span> · {u.project_name}{u.buyer_name && ` · ${u.buyer_name} (${u.transaction_code})`}<span className="text-slate-400"> · progres {u.progress}%</span></p>
                      {data.can_manage && (!sched || sched.unit_id !== u.unit_id) && <Button size="sm" variant="outline" onClick={() => setSched({ unit_id: u.unit_id, scheduled_at: "", time: "", buyer_name: u.buyer_name, note: "", _needBuyer: !u.buyer_name })}>Jadwalkan</Button>}
                    </div>
                    {sched && sched.unit_id === u.unit_id && (
                      <div className="mt-2 rounded-2xl bg-slate-50 p-3">
                        <Fields v={sched} set={setSched} spec={[{ k: "scheduled_at", label: "Tanggal", type: "date" }, { k: "time", label: "Jam", ph: "10:00" }, sched._needBuyer && { k: "buyer_name", label: "Nama pembeli" }, { k: "note", label: "Catatan", wide: true }]} />
                        <div className="mt-3 flex gap-2"><Button size="sm" onClick={saveSched} loading={busy === "sched"}>Simpan jadwal</Button><Button size="sm" variant="ghost" onClick={() => setSched(null)}>Batal</Button></div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {data.handovers.length === 0 ? <Panel><Empty title="Belum ada serah terima" desc="Jadwalkan serah terima dari daftar unit yang siap diserahkan." /></Panel> : (
            <ul className="space-y-2.5">{data.handovers.map((x) => <HandoverCard key={x.id} api={api} x={x} checklist={data.checklist} manage={data.can_manage} reload={reload} />)}</ul>
          )}
          <p className="mt-3 text-[12px] text-slate-500 flex items-start gap-1.5"><Info className="w-4 h-4 shrink-0" /> Bertanda * wajib dicentang sebelum serah terima diselesaikan. Simpan BAST yang sudah ditandatangani di Arsip dokumen, kategori Serah terima & garansi.</p>
        </>
      )}

      {tab === "keluhan" && (
        <>
          {data.can_manage && !tk && <div className="mb-4"><Button icon={Plus} disabled={!units.length} onClick={() => setTk({ unit_id: (units[0] || {}).id || "", reporter_name: "", reporter_phone: "", category: "lainnya", priority: "sedang", description: "", reported_at: todayWib() })}>Catat keluhan</Button></div>}
          {tk && (
            <FormPanel title="Keluhan baru" desc="Catat keluhan yang masuk lewat telepon, WhatsApp, atau kunjungan. Status garansi dihitung otomatis dari tanggal serah terima." onSave={saveTk} onCancel={() => setTk(null)} busy={busy === "tk"}>
              <Fields v={tk} set={setTk} spec={[
                { k: "unit_id", label: "Unit", type: "select", options: opts(units) }, { k: "reporter_name", label: "Nama pelapor" }, { k: "reporter_phone", label: "Telepon pelapor" },
                { k: "category", label: "Jenis keluhan", type: "select", options: opts(data.labels.ticket_category) }, { k: "priority", label: "Prioritas", type: "select", options: opts(data.labels.priority) },
                { k: "reported_at", label: "Tanggal laporan", type: "date" }, { k: "description", label: "Uraian keluhan", type: "textarea", wide: true },
              ]} />
            </FormPanel>
          )}
          {data.tickets.length === 0 ? <Panel><Empty title="Belum ada keluhan" desc="Keluhan pembeli setelah serah terima akan tampil di sini." /></Panel> : (
            <ul className="space-y-2.5">{data.tickets.map((x) => <TicketCard key={x.id} api={api} t={x} manage={data.can_manage} reload={reload} />)}</ul>
          )}
        </>
      )}
    </>
  );
}

/* ================================ SDM ================================ */
const EMP0 = { name: "", position: "", department: "proyek", type: "tetap", join_date: "", contract_end: "", project_id: "", phone: "", email: "", monthly_salary: "", note: "" };

export function HumanResources({ api, me, initialTab = "" }) {
  const { data, error, reload } = useFetch(api, "/devco/hr");
  const { busy, run } = useRun(reload);
  const [tab, setTab] = useState(initialTab === "cuti" ? "cuti" : "karyawan");
  const [form, setForm] = useState(null);
  const [leave, setLeave] = useState(null);
  const [stop, setStop] = useState(null);
  const [showOld, setShowOld] = useState(false);
  if (!data) return <Loading />;
  if (error && !data.employees) return <Empty title="SDM belum bisa dimuat" desc={error} />;
  const L = data.labels;
  const active = data.employees.filter((e) => e.status === "active");
  const list = showOld ? data.employees : active;
  const save = () => run("emp", () => (form.id ? api.patch(`/devco/hr/employees/${form.id}`, form.v) : api.post("/devco/hr/employees", form.v)), "Data karyawan disimpan.").then((ok) => ok && setForm(null));
  const saveLeave = () => run("lv", () => api.post("/devco/hr/leaves", leave), "Cuti/izin dicatat.").then((ok) => ok && setLeave(null));
  const saveStop = () => run("stop", () => api.patch(`/devco/hr/employees/${stop.id}`, { status: "inactive", end_date: stop.end_date, end_reason: stop.end_reason }), "Karyawan ditandai berhenti.").then((ok) => ok && setStop(null));
  return (
    <>
      <Head title="SDM" desc="Data karyawan, kontrak, dan cuti tim perusahaan. Gaji hanya terlihat oleh peran HR & Company Owner." me={me} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Stat label="Karyawan aktif" value={data.totals.active} note={data.totals.by_type.map((x) => `${x.count} ${x.label.split(" (")[0].toLowerCase()}`).join(" · ") || "-"} />
        <Stat label="Sedang cuti/izin" value={data.totals.on_leave} note="hari ini" />
        <Stat label="Kontrak perlu ditinjau" value={data.alerts.length} note="berakhir ≤ 30 hari" />
        {data.totals.payroll !== null ? <Stat label="Gaji bulanan tercatat" value={shortRupiah(data.totals.payroll)} note="karyawan aktif" />
          : <div className="rounded-[20px] border border-slate-200 bg-white p-4 md:p-5 text-[13px] text-slate-500 flex items-center gap-2"><Lock className="w-4 h-4 shrink-0" /> Gaji hanya untuk peran HR.</div>}
      </div>
      <Tabs tabs={[["karyawan", "Karyawan"], ["cuti", "Cuti & izin"]]} tab={tab} set={setTab} />
      <Alerts items={data.alerts} title="Kontrak kerja perlu ditinjau" />

      {tab === "karyawan" && (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {data.can_manage && !form && <Button icon={Plus} onClick={() => setForm({ v: { ...EMP0 } })}>Tambah karyawan</Button>}
            <label className="ml-auto flex items-center gap-2 text-[13px] text-slate-600"><input type="checkbox" checked={showOld} onChange={(e) => setShowOld(e.target.checked)} /> Tampilkan yang sudah berhenti</label>
          </div>
          {form && (
            <FormPanel title={form.id ? "Ubah data karyawan" : "Karyawan baru"} desc="Simpan seperlunya. Jangan isi NIK/KTP di sini." onSave={save} onCancel={() => setForm(null)} busy={busy === "emp"}>
              <Fields v={form.v} set={(v) => setForm({ ...form, v })} spec={[
                { k: "name", label: "Nama" }, { k: "position", label: "Jabatan", ph: "Pengawas lapangan" }, { k: "department", label: "Bagian", type: "select", options: opts(L.department) },
                { k: "type", label: "Status kerja", type: "select", options: opts(L.type) }, { k: "join_date", label: "Tanggal masuk", type: "date" }, { k: "contract_end", label: "Akhir kontrak", type: "date", hint: "Wajib untuk PKWT" },
                { k: "project_id", label: "Penempatan proyek", type: "select", options: opts(data.projects, "Kantor") }, { k: "phone", label: "Telepon" }, { k: "email", label: "Email" },
                data.can_manage && { k: "monthly_salary", label: "Gaji bulanan (Rp)", type: "number" }, { k: "note", label: "Catatan", type: "textarea", wide: true },
              ]} />
            </FormPanel>
          )}
          {stop && (
            <FormPanel title={`${stop.name} berhenti bekerja`} onSave={saveStop} onCancel={() => setStop(null)} busy={busy === "stop"}>
              <Fields v={stop} set={setStop} spec={[{ k: "end_date", label: "Tanggal terakhir bekerja", type: "date" }, { k: "end_reason", label: "Alasan", ph: "Kontrak selesai / mengundurkan diri" }]} />
            </FormPanel>
          )}
          {list.length === 0 ? <Panel><Empty title="Belum ada data karyawan" desc="Tambahkan karyawan kantor dan lapangan." /></Panel> : (
            <Panel>
              <div className="overflow-x-auto -mx-2">
                <table className="w-full text-[13px] min-w-[720px]">
                  <thead><tr className="text-left text-slate-500"><th className="py-2 px-2 font-semibold">Nama</th><th className="py-2 px-2 font-semibold">Status kerja</th><th className="py-2 px-2 font-semibold">Masuk / kontrak</th><th className="py-2 px-2 font-semibold text-right">Sisa cuti</th>{data.totals.payroll !== null && <th className="py-2 px-2 font-semibold text-right">Gaji</th>}{data.can_manage && <th />}</tr></thead>
                  <tbody>
                    {list.map((e) => (
                      <tr key={e.id} className="border-t border-slate-100 align-top">
                        <td className="py-2.5 px-2"><span className="font-semibold text-[#101828]">{e.name}</span>{e.on_leave && <span className="ml-1.5"><Badge tone="amber">Cuti</Badge></span>}<span className="block text-[12px] text-slate-500">{e.position} · {e.department_label}{e.project_name && ` · ${e.project_name}`}</span></td>
                        <td className="py-2.5 px-2">{e.status === "active" ? e.type_label : <Badge tone="slate">Berhenti {dateId(e.end_date)}</Badge>}</td>
                        <td className="py-2.5 px-2 whitespace-nowrap">{dateId(e.join_date)}{e.contract_end && <span className={`block text-[12px] ${e.contract_state ? "text-red-600 font-semibold" : "text-slate-500"}`}>s.d. {dateId(e.contract_end)}</span>}</td>
                        <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">{e.annual_leave.eligible ? `${e.annual_leave.left}/${e.annual_leave.quota}` : <span className="text-slate-400">belum 1 thn</span>}</td>
                        {data.totals.payroll !== null && <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">{e.monthly_salary ? rupiah(e.monthly_salary) : "-"}</td>}
                        {data.can_manage && (
                          <td className="py-2.5 px-2 text-right whitespace-nowrap">
                            <Button size="sm" variant="ghost" onClick={() => setForm({ id: e.id, v: { ...EMP0, ...e, monthly_salary: e.monthly_salary || "" } })}>Ubah</Button>
                            {e.status === "active" ? <Button size="sm" variant="ghost" onClick={() => setStop({ id: e.id, name: e.name, end_date: todayWib(), end_reason: "" })}>Berhenti</Button>
                              : <Button size="sm" variant="ghost" loading={busy === e.id} onClick={() => run(e.id, () => api.patch(`/devco/hr/employees/${e.id}`, { status: "active" }), "Karyawan aktif lagi.")}>Aktifkan</Button>}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </>
      )}

      {tab === "cuti" && (
        <>
          {data.can_manage && !leave && <div className="mb-4"><Button icon={Plus} disabled={!active.length} onClick={() => setLeave({ employee_id: (active[0] || {}).id || "", kind: "tahunan", from: "", to: "", note: "" })}>Catat cuti/izin</Button></div>}
          {leave && (
            <FormPanel title="Cuti / izin" desc="Jumlah hari dihitung dari hari kerja Senin–Jumat. Hak cuti tahunan 12 hari setelah 12 bulan bekerja." onSave={saveLeave} onCancel={() => setLeave(null)} busy={busy === "lv"}>
              <Fields v={leave} set={setLeave} spec={[
                { k: "employee_id", label: "Karyawan", type: "select", options: opts(active) }, { k: "kind", label: "Jenis", type: "select", options: opts(L.leave) },
                { k: "from", label: "Dari", type: "date" }, { k: "to", label: "Sampai", type: "date" }, { k: "note", label: "Keterangan", wide: true },
              ]} />
            </FormPanel>
          )}
          {data.leaves.length === 0 ? <Panel><Empty title="Belum ada cuti/izin tahun ini" /></Panel> : (
            <Panel>
              <ul className="divide-y divide-slate-100">
                {data.leaves.map((l) => (
                  <li key={l.id} className="py-2.5 flex items-center gap-3">
                    <span className="flex-1 min-w-0 text-[13.5px]"><span className="font-semibold text-[#101828]">{l.employee_name}</span> · {l.kind_label} · {dateId(l.from)}{l.to !== l.from && ` – ${dateId(l.to)}`} <span className="text-slate-500">({l.days} hari kerja)</span>{l.note && <span className="block text-[12px] text-slate-400">{l.note}</span>}</span>
                    {data.can_manage && <ConfirmButton size="sm" variant="ghost" confirmText="Batalkan?" onConfirm={() => run(l.id, () => api.post(`/devco/hr/leaves/${l.id}/cancel`, { reason: "Dibatalkan oleh HR" }), "Catatan cuti dibatalkan.")}>Batalkan</ConfirmButton>}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}
      <p className="mt-4 text-[12px] text-slate-500 flex items-start gap-1.5"><ShieldCheck className="w-4 h-4 shrink-0" /> {data.note}</p>
    </>
  );
}
