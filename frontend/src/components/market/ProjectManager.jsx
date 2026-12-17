import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Plus, ImagePlus, X, Trash2, Check, ExternalLink } from "lucide-react";
import { Badge, Button, Empty, Field, IconButton, LinesInput, Loading, PageHeader, Panel, Select, TextArea, TextInput, Toggle, useNotify } from "../../pages/admin/dashboard/ui";
import { useFetch } from "./Sections";
import DangerDelete from "./DangerDelete";
import { rupiah, errText, fileUrl, uploadTo, UNIT_STATUS, PROJECT_VERIFY, TX_TYPES } from "../../lib/market";

/* Proyek & unit milik developer. Admin memakai komponen yang sama (mode admin) untuk meninjau dan memverifikasi. */

const EMPTY = {
  name: "", location: "", city: "", address: "", property_type: "Rumah", description: "", legal: "SHM", promo: "", specification: "",
  facilities: [], images: [], map_url: "", video_url: "", tour_url: "", payment_methods: ["kpr", "cash"],
  commission_type: "percent", commission_value: 0, booking_fee: 0, open_to_agents: true,
};

function Photos({ api, value, onChange, uploadPath }) {
  const ref = useRef(null);
  const notify = useNotify();
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    setBusy(true);
    const added = [];
    for (const f of files) {
      try {
        const d = await uploadTo(api, uploadPath, f);
        added.push(fileUrl(d.url));
      } catch (err) {
        notify(errText(err, `${f.name} gagal diunggah`), "error");
      }
    }
    onChange([...value, ...added]);
    setBusy(false);
  };
  return (
    <div>
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {value.map((src, i) => (
          <div key={src} className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-100">
            <img src={src} alt="" className="w-full h-full object-cover" />
            {i === 0 && <span className="absolute left-1 top-1 rounded-full bg-[#00B512] text-white text-[10px] font-bold px-1.5">Utama</span>}
            <button type="button" aria-label="Hapus foto" onClick={() => onChange(value.filter((x) => x !== src))} className="absolute right-1 top-1 w-6 h-6 rounded-full bg-white/90 flex items-center justify-center"><X className="w-3.5 h-3.5" /></button>
          </div>
        ))}
        <button type="button" onClick={() => ref.current && ref.current.click()} disabled={busy} className="aspect-[4/3] rounded-xl border-2 border-dashed border-slate-300 text-slate-500 text-[12px] font-semibold flex flex-col items-center justify-center gap-1 hover:border-[#1C3AC6]">
          <ImagePlus className="w-5 h-5" /> {busy ? "Mengunggah..." : "Tambah foto"}
        </button>
      </div>
      <input ref={ref} type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick} />
    </div>
  );
}

function ProjectForm({ api, admin, initial, onSaved, onCancel }) {
  const notify = useNotify();
  const [f, setF] = useState({ ...EMPTY, ...initial });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const save = async (status) => {
    setBusy(true);
    try {
      const body = { ...f, ...(status ? { status } : {}) };
      const { data } = initial && initial.id ? await api.put(`/dev/projects/${initial.id}`, body) : await api.post("/dev/projects", body);
      notify(initial && initial.id ? "Proyek disimpan." : "Proyek dibuat. Tambahkan unit, lalu tunggu verifikasi Huniaja.");
      onSaved(data);
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-4">
      <Panel title="Informasi proyek">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Nama proyek"><TextInput value={f.name} onChange={set("name")} /></Field>
          <Field label="Jenis properti"><Select value={f.property_type} onChange={set("property_type")} options={["Rumah", "Apartemen", "Ruko", "Tanah / kavling", "Townhouse"]} /></Field>
          <Field label="Lokasi singkat" hint="Contoh: Limo, Depok"><TextInput value={f.location} onChange={set("location")} /></Field>
          <Field label="Kota"><TextInput value={f.city} onChange={set("city")} /></Field>
          <Field label="Alamat lengkap" className="md:col-span-2"><TextInput value={f.address} onChange={set("address")} /></Field>
          <Field label="Legalitas tanah" hint="SHM, HGB, SHGB, dll."><TextInput value={f.legal} onChange={set("legal")} /></Field>
          <Field label="Link Google Maps"><TextInput value={f.map_url} onChange={set("map_url")} placeholder="https://maps.google.com/..." /></Field>
          <Field label="Link video (opsional)"><TextInput value={f.video_url} onChange={set("video_url")} /></Field>
          <Field label="Link virtual tour (opsional)"><TextInput value={f.tour_url} onChange={set("tour_url")} /></Field>
          <Field label="Deskripsi" className="md:col-span-2"><TextArea rows={4} value={f.description} onChange={set("description")} /></Field>
          <Field label="Spesifikasi bangunan" className="md:col-span-2"><TextArea rows={3} value={f.specification} onChange={set("specification")} placeholder="Pondasi, dinding, atap, lantai, listrik, air..." /></Field>
          <Field label="Promo developer" className="md:col-span-2"><TextInput value={f.promo} onChange={set("promo")} placeholder="Opsional" /></Field>
        </div>
      </Panel>
      <Panel title="Foto" desc="Foto pertama menjadi foto utama.">
        <Photos api={api} value={f.images} onChange={set("images")} uploadPath={admin ? "/admin/upload" : "/me/upload-image"} />
      </Panel>
      <Panel title="Fasilitas"><LinesInput value={f.facilities} onChange={set("facilities")} addLabel="Tambah fasilitas" placeholder="Contoh: One gate system" /></Panel>
      <Panel title="Penjualan & komisi">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Metode pembayaran">
            <div className="flex flex-wrap gap-2">
              {TX_TYPES.map((t) => {
                const on = f.payment_methods.includes(t.value);
                return (
                  <button key={t.value} type="button" onClick={() => set("payment_methods")(on ? f.payment_methods.filter((x) => x !== t.value) : [...f.payment_methods, t.value])}
                    className={`h-9 px-3.5 rounded-full text-[13px] font-semibold border ${on ? "bg-[#1C3AC6] text-white border-[#1C3AC6]" : "border-slate-300 text-slate-600"}`}>
                    {on && <Check className="inline w-3.5 h-3.5 mr-1" />}{t.label}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="Booking fee (Rp)"><TextInput inputMode="numeric" value={String(f.booking_fee || "")} onChange={(v) => set("booking_fee")(Number(v.replace(/\D/g, "")) || 0)} /></Field>
          <Field label="Komisi agen">
            <div className="flex gap-2">
              <Select value={f.commission_type} onChange={set("commission_type")} className="w-32" options={[{ value: "percent", label: "Persen" }, { value: "fixed", label: "Nominal" }]} />
              <TextInput inputMode="decimal" value={String(f.commission_value || "")} onChange={(v) => set("commission_value")(Number(v.replace(/[^\d.]/g, "")) || 0)} placeholder={f.commission_type === "percent" ? "contoh 2" : "contoh 10000000"} />
            </div>
          </Field>
          <div className="pt-6"><Toggle checked={f.open_to_agents} onChange={set("open_to_agents")} label="Buka untuk dipasarkan agen Huniaja" /></div>
        </div>
      </Panel>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => save()} loading={busy}>Simpan</Button>
        {initial && initial.id && initial.status !== "published" && <Button variant="green" onClick={() => save("published")} loading={busy}>Simpan & tayangkan</Button>}
        {initial && initial.status === "published" && <Button variant="outline" onClick={() => save("draft")} loading={busy}>Sembunyikan dari katalog</Button>}
        <Button variant="ghost" onClick={onCancel}>Batal</Button>
      </div>
    </div>
  );
}

function Units({ api, project, onChange }) {
  const notify = useNotify();
  const { data, reload } = useFetch(api, `/dev/projects/${project.id}/units`);
  const [row, setRow] = useState({ code: "", type: "", lt: "", lb: "", kt: "", km: "", price: "" });
  const [bulk, setBulk] = useState("");
  const [edit, setEdit] = useState({});
  const add = async (units) => {
    try {
      await api.post(`/dev/projects/${project.id}/units`, { units });
      setRow({ code: "", type: "", lt: "", lb: "", kt: "", km: "", price: "" });
      setBulk("");
      notify(`${units.length} unit ditambahkan.`);
      reload();
      onChange();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const addBulk = () => {
    // One unit per line: kode, harga, LT, LB, KT, KM, tipe
    const units = bulk.split("\n").map((l) => l.split(/[;,\t]/).map((s) => s.trim())).filter((p) => p[0]).map(([code, price, lt, lb, kt, km, type]) => ({ code, price, lt, lb, kt, km, type }));
    if (units.length) add(units);
  };
  const update = async (u, body) => {
    try {
      await api.put(`/dev/units/${u.id}`, body);
      setEdit((x) => ({ ...x, [u.id]: undefined }));
      reload();
      onChange();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const remove = async (u) => {
    try {
      await api.delete(`/dev/units/${u.id}`);
      reload();
      onChange();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const num = (k) => (v) => setRow({ ...row, [k]: v.replace(/[^\d.]/g, "") });

  return (
    <Panel title="Unit & ketersediaan" desc="Status Dipesan, Booked, dan Terjual berubah otomatis mengikuti transaksi, sehingga tidak ada double booking.">
      {data === null ? (
        <Loading />
      ) : data.length === 0 ? (
        <p className="text-sm text-slate-500 mb-4">Belum ada unit.</p>
      ) : (
        <div className="overflow-x-auto -mx-5 md:-mx-6 px-5 md:px-6 mb-5">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-left text-[12px] text-slate-500"><th className="py-2">Unit</th><th>Spesifikasi</th><th>Harga</th><th>Status</th><th /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((u) => {
                const st = UNIT_STATUS[u.status] || UNIT_STATUS.unavailable;
                const e = edit[u.id];
                const free = ["available", "unavailable"].includes(u.status);
                return (
                  <tr key={u.id}>
                    <td className="py-2.5 font-bold text-[#0D1650]">{u.code}<span className="block text-[12px] font-normal text-slate-500">{u.type}</span></td>
                    <td className="text-[13px] text-slate-600">{[u.lt && `LT ${u.lt}`, u.lb && `LB ${u.lb}`, u.kt && `${u.kt}KT`, u.km && `${u.km}KM`].filter(Boolean).join(" · ")}</td>
                    <td className="tabular-nums">
                      {e !== undefined ? (
                        <span className="flex gap-1"><TextInput value={e} onChange={(v) => setEdit((x) => ({ ...x, [u.id]: v.replace(/\D/g, "") }))} className="h-9 w-36" /><Button size="sm" onClick={() => update(u, { price: e })}>OK</Button></span>
                      ) : (
                        <button type="button" className="font-semibold hover:text-[#1C3AC6]" onClick={() => setEdit((x) => ({ ...x, [u.id]: String(u.price) }))} title="Ubah harga">{rupiah(u.price)}</button>
                      )}
                    </td>
                    <td>
                      {free ? (
                        <select value={u.status} onChange={(ev) => update(u, { status: ev.target.value })} className="h-8 rounded-full border border-slate-300 px-2 text-[12px] font-semibold" aria-label={`Status unit ${u.code}`}>
                          <option value="available">Tersedia</option>
                          <option value="unavailable">Tidak tersedia</option>
                        </select>
                      ) : (
                        <Badge tone={st.tone}>{st.label}</Badge>
                      )}
                    </td>
                    <td className="text-right">{free && <IconButton icon={Trash2} label={`Hapus unit ${u.code}`} onClick={() => remove(u)} className="hover:text-red-600" />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <h3 className="text-sm font-bold text-[#0D1650]">Tambah unit</h3>
      <div className="mt-2 grid grid-cols-2 md:grid-cols-7 gap-2">
        <TextInput value={row.code} onChange={(v) => setRow({ ...row, code: v })} placeholder="Kode (A-1)" />
        <TextInput value={row.type} onChange={(v) => setRow({ ...row, type: v })} placeholder="Tipe" />
        <TextInput value={row.lt} onChange={num("lt")} placeholder="LT m²" inputMode="numeric" />
        <TextInput value={row.lb} onChange={num("lb")} placeholder="LB m²" inputMode="numeric" />
        <TextInput value={row.kt} onChange={num("kt")} placeholder="KT" inputMode="numeric" />
        <TextInput value={row.km} onChange={num("km")} placeholder="KM" inputMode="numeric" />
        <TextInput value={row.price} onChange={num("price")} placeholder="Harga" inputMode="numeric" />
      </div>
      <Button className="mt-3" icon={Plus} disabled={!row.code || !row.price} onClick={() => add([row])}>Tambah unit</Button>
      <details className="mt-4">
        <summary className="cursor-pointer text-sm font-semibold text-[#1C3AC6]">Tambah banyak sekaligus</summary>
        <p className="mt-2 text-[12px] text-slate-500">Satu unit per baris: kode, harga, LT, LB, KT, KM, tipe. Bisa ditempel dari Excel.</p>
        <TextArea rows={5} value={bulk} onChange={setBulk} placeholder={"A-1, 850000000, 72, 60, 3, 2, Tipe 60\nA-2, 870000000, 75, 60, 3, 2, Tipe 60"} className="mt-2 font-mono text-[13px]" />
        <Button className="mt-2" variant="outline" onClick={addBulk} disabled={!bulk.trim()}>Tambahkan semua</Button>
      </details>
    </Panel>
  );
}

export default function ProjectManager({ api, admin = false, canCreate = true, pendingNote, canDelete = false }) {
  const notify = useNotify();
  const { data, reload } = useFetch(api, admin ? "/admin/projects" : "/dev/projects");
  const [view, setView] = useState(null); // null | "new" | project
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (view && view.id && data) {
      const fresh = data.find((p) => p.id === view.id);
      if (fresh && fresh.updated_at !== view.updated_at) setView(fresh);
    }
  }, [data, view]);

  const verify = async (p, verification) => {
    try {
      await api.patch(`/admin/projects/${p.id}/verify`, { verification, reason });
      setReason("");
      notify(verification === "verified" ? "Proyek terverifikasi dan bisa tampil di katalog." : "Status verifikasi diperbarui.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };

  if (view === "new")
    return (
      <div>
        <button type="button" onClick={() => setView(null)} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#1C3AC6]"><ArrowLeft className="w-4 h-4" /> Semua proyek</button>
        <PageHeader title="Proyek baru" desc="Setelah disimpan, tambahkan unit. Proyek tampil di katalog setelah diverifikasi tim Huniaja dan ditayangkan." />
        <ProjectForm api={api} admin={admin} onSaved={(p) => { reload(); setView(p); }} onCancel={() => setView(null)} />
      </div>
    );

  if (view && view.id) {
    const v = PROJECT_VERIFY[view.verification] || PROJECT_VERIFY.pending;
    return (
      <div>
        <button type="button" onClick={() => { setView(null); reload(); }} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#1C3AC6]"><ArrowLeft className="w-4 h-4" /> Semua proyek</button>
        <PageHeader
          title={view.name}
          desc={`${view.developer_name} · ${view.location}`}
          actions={<><Badge tone={v.tone}>{v.label}</Badge><Badge tone={view.status === "published" ? "green" : "slate"}>{view.status === "published" ? "Tayang" : "Draft"}</Badge>
            {view.status === "published" && view.verification === "verified" && <a href={`/proyek/${view.id}`} target="_blank" rel="noopener noreferrer" className="h-9 px-3.5 rounded-full border border-slate-300 text-[13px] font-bold inline-flex items-center gap-1.5"><ExternalLink className="w-4 h-4" /> Lihat</a>}</>}
        />
        {view.verification === "rejected" && view.verification_reason && <p className="mb-4 rounded-2xl bg-red-50 text-red-700 p-4 text-sm">Ditolak: {view.verification_reason}. Perbaiki lalu simpan untuk ditinjau ulang.</p>}
        {admin && (
          <Panel title="Verifikasi listing" className="mb-4" desc="Periksa legalitas, foto, dan data unit sebelum menyetujui.">
            <div className="flex flex-col md:flex-row gap-2">
              <TextInput value={reason} onChange={setReason} placeholder="Catatan / alasan (wajib jika ditolak)" className="flex-1" />
              <Button variant="green" onClick={() => verify(view, "verified")}>Verifikasi</Button>
              <Button variant="danger" onClick={() => verify(view, "rejected")} disabled={!reason}>Tolak</Button>
            </div>
          </Panel>
        )}
        <div className="space-y-4">
          <Units api={api} project={view} onChange={reload} />
          <ProjectForm key={view.updated_at} api={api} admin={admin} initial={view} onSaved={(p) => { reload(); setView(p); }} onCancel={() => setView(null)} />
        </div>
        {admin && canDelete && (
          <DangerDelete
            title="Hapus proyek permanen"
            desc="Untuk data uji, spam, atau salah input. Unit, prospek, dan favorit proyek ini ikut terhapus. Proyek yang masih punya transaksi tidak bisa dihapus."
            confirmText={view.name}
            onDelete={(confirm) => api.delete(`/admin/projects/${view.id}`, { data: { confirm } })}
            onDone={() => { setView(null); reload(); }}
          />
        )}
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={admin ? "Proyek developer" : "Proyek & unit"}
        desc={admin ? "Tinjau dan verifikasi proyek sebelum tampil di katalog." : "Kelola proyek, unit, harga, dan promo."}
        actions={!admin && canCreate && <Button icon={Plus} onClick={() => setView("new")}>Proyek baru</Button>}
      />
      {pendingNote}
      {data === null ? (
        <Loading />
      ) : data.length === 0 ? (
        <Panel><Empty title="Belum ada proyek" desc={admin ? "Proyek dari developer muncul di sini." : "Buat proyek pertama Anda."} /></Panel>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.map((p) => {
            const v = PROJECT_VERIFY[p.verification] || PROJECT_VERIFY.pending;
            return (
              <li key={p.id}>
                <button type="button" onClick={() => setView(p)} className="w-full text-left bg-white rounded-[20px] border border-slate-200/80 p-4 flex gap-3 hover:border-[#1C3AC6] transition">
                  <div className="w-24 h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0">{p.images && p.images[0] && <img src={fileUrl(p.images[0])} alt="" className="w-full h-full object-cover" />}</div>
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold text-[#0D1650] truncate">{p.name}</p>
                    <p className="text-[12px] text-slate-500 truncate">{admin ? `${p.developer_name} · ` : ""}{p.location}</p>
                    <p className="text-[12px] text-slate-500">{p.unit_available}/{p.unit_total} unit tersedia{p.price_from ? ` · mulai ${rupiah(p.price_from)}` : ""}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5"><Badge tone={v.tone}>{v.label}</Badge><Badge tone={p.status === "published" ? "green" : "slate"}>{p.status === "published" ? "Tayang" : "Draft"}</Badge></div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
