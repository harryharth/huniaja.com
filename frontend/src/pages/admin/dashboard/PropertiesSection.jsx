import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Eye, EyeOff, ExternalLink, Pencil, Plus, Save, Search, Trash2 } from "lucide-react";
import { adminApi } from "../adminApi";
import {
  Badge,
  Button,
  Empty,
  Field,
  GalleryInput,
  IconButton,
  LinesInput,
  PageHeader,
  Panel,
  Select,
  TextArea,
  TextInput,
  Toggle,
  errMsg,
  inputCls,
  useNotify,
} from "./ui";

const TYPES = ["Rumah", "Apartemen", "Ruko", "Tanah", "Villa", "Townhouse"];
const rupiah = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");

const BLANK = {
  title: "",
  developer: "",
  location: "",
  city: "",
  type: "Rumah",
  condition: "Baru",
  price_value: "",
  installment: "",
  image: "",
  gallery: [],
  specs: { kt: "", km: "", lt: "", lb: "", lantai: "", carport: "" },
  highlights: [],
  description: "",
  facilities: [],
  access: [],
  brosur_url: "",
  source_url: "",
  verified: true,
  tier: "",
  status: "published",
  sort_order: 0,
};

// Angka harga dari teks bebas: "Rp 1.015.000.000" -> 1015000000
const toNumber = (v) => Number(String(v).replace(/[^\d]/g, "")) || 0;

function PropertyForm({ initial, onCancel, onSaved }) {
  const notify = useNotify();
  const [p, setP] = useState(() => ({
    ...BLANK,
    ...initial,
    specs: { ...BLANK.specs, ...(initial && initial.specs) },
    gallery: (initial && initial.gallery && initial.gallery.length ? initial.gallery : initial && initial.image ? [initial.image] : []) || [],
  }));
  const [saving, setSaving] = useState(false);
  const set = (k) => (v) => setP((x) => ({ ...x, [k]: v }));
  const setSpec = (k) => (v) => setP((x) => ({ ...x, specs: { ...x.specs, [k]: v } }));
  const isNew = !initial || !initial.id;

  const save = async () => {
    if (!p.title.trim() || !p.location.trim()) {
      notify("Isi nama properti dan lokasi dulu.", "error");
      return;
    }
    if (!toNumber(p.price_value)) {
      notify("Isi harga properti.", "error");
      return;
    }
    setSaving(true);
    const body = {
      ...p,
      price_value: toNumber(p.price_value),
      sort_order: Number(p.sort_order) || 0,
      image: p.image || p.gallery[0] || "",
      highlights: p.highlights.filter((x) => x.trim()),
      facilities: p.facilities.filter((x) => x.trim()),
      access: p.access.filter((x) => x.trim()),
    };
    try {
      const { data } = isNew ? await adminApi.post("/admin/properties", body) : await adminApi.put(`/admin/properties/${p.id}`, body);
      notify(isNew ? "Properti ditambahkan." : "Perubahan properti disimpan.");
      onSaved(data);
    } catch (e) {
      notify(errMsg(e, "Gagal menyimpan properti."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
      <button type="button" onClick={onCancel} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
        <ArrowLeft className="w-4 h-4" /> Kembali ke daftar properti
      </button>
      <PageHeader title={isNew ? "Tambah properti" : p.title || "Edit properti"} />

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4 items-start">
        <div className="space-y-4">
          <Panel title="Foto" desc="Foto pertama yang ditandai hijau menjadi foto utama di kartu listing.">
            <GalleryInput value={p.gallery} onChange={set("gallery")} cover={p.image} onCover={set("image")} />
          </Panel>

          <Panel title="Informasi utama">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Nama properti / perumahan" className="md:col-span-2">
                <TextInput value={p.title} onChange={set("title")} placeholder="mis. Z Hauz Limo 3" />
              </Field>
              <Field label="Lokasi" hint="Kecamatan, kota">
                <TextInput value={p.location} onChange={set("location")} placeholder="mis. Limo, Depok" />
              </Field>
              <Field label="Kota" hint="Dipakai untuk filter lokasi di beranda">
                <TextInput value={p.city} onChange={set("city")} placeholder="mis. Depok" />
              </Field>
              <Field label="Jenis">
                <Select value={p.type} onChange={set("type")} options={TYPES.includes(p.type) ? TYPES : [p.type, ...TYPES]} />
              </Field>
              <Field label="Kondisi">
                <Select value={p.condition} onChange={set("condition")} options={["Baru", "Bekas"]} />
              </Field>
              <Field label="Developer">
                <TextInput value={p.developer} onChange={set("developer")} placeholder="mis. Greenpark Group" />
              </Field>
            </div>
          </Panel>

          <Panel title="Harga">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Field label="Harga (Rp)" hint={toNumber(p.price_value) ? rupiah(toNumber(p.price_value)) : "Tulis angka saja, mis. 850000000"}>
                <TextInput value={p.price_value} onChange={set("price_value")} inputMode="numeric" placeholder="850000000" />
              </Field>
              <Field label="Info cicilan" hint="Tampil di kartu listing">
                <TextInput value={p.installment} onChange={set("installment")} placeholder="mis. Cicilan mulai Rp4 juta/bln" />
              </Field>
            </div>
          </Panel>

          <Panel title="Spesifikasi" desc="Kosongkan yang tidak ada. Boleh rentang, mis. 2–3.">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <Field label="Kamar tidur"><TextInput value={p.specs.kt} onChange={setSpec("kt")} /></Field>
              <Field label="Kamar mandi"><TextInput value={p.specs.km} onChange={setSpec("km")} /></Field>
              <Field label="Lantai"><TextInput value={p.specs.lantai} onChange={setSpec("lantai")} /></Field>
              <Field label="Luas tanah"><TextInput value={p.specs.lt} onChange={setSpec("lt")} placeholder="mis. 60 m²" /></Field>
              <Field label="Luas bangunan"><TextInput value={p.specs.lb} onChange={setSpec("lb")} placeholder="mis. 45 m²" /></Field>
              <Field label="Carport"><TextInput value={p.specs.carport} onChange={setSpec("carport")} /></Field>
            </div>
          </Panel>

          <Panel title="Keterangan">
            <div className="space-y-5">
              <Field label="Promo / keunggulan" hint="Poin pertama tampil paling menonjol. Tulis DP di sini, mis. DP Rp5 juta.">
                <LinesInput value={p.highlights} onChange={set("highlights")} addLabel="Tambah poin" />
              </Field>
              <Field label="Deskripsi">
                <TextArea value={p.description} onChange={set("description")} rows={5} />
              </Field>
              <Field label="Fasilitas">
                <LinesInput value={p.facilities} onChange={set("facilities")} addLabel="Tambah fasilitas" />
              </Field>
              <Field label="Akses terdekat" hint="mis. 2 km ke Stasiun Depok">
                <LinesInput value={p.access} onChange={set("access")} addLabel="Tambah akses" />
              </Field>
            </div>
          </Panel>
        </div>

        <div className="space-y-4 xl:sticky xl:top-4">
          <Panel title="Tampil di website">
            <div className="space-y-4">
              <Toggle checked={p.status === "published"} onChange={(on) => set("status")(on ? "published" : "draft")} label={p.status === "published" ? "Tayang" : "Disembunyikan"} />
              <Toggle checked={p.verified} onChange={set("verified")} label="Label Terverifikasi" />
              <Field label="Urutan" hint="Angka kecil tampil lebih dulu">
                <TextInput value={p.sort_order} onChange={set("sort_order")} inputMode="numeric" />
              </Field>
            </div>
          </Panel>
          <Panel title="Tautan">
            <div className="space-y-4">
              <Field label="Link brosur (PDF)">
                <TextInput value={p.brosur_url} onChange={set("brosur_url")} placeholder="https://..." />
              </Field>
              <Field label="Sumber data" hint="Untuk catatan internal">
                <TextInput value={p.source_url} onChange={set("source_url")} placeholder="https://..." />
              </Field>
            </div>
          </Panel>
        </div>
      </div>

      <div className="sticky bottom-0 z-10 mt-4 -mx-4 md:mx-0 px-4 md:px-5 py-3 bg-white/95 backdrop-blur border-t md:border border-slate-200/80 md:rounded-[20px] md:shadow-[0_12px_30px_-20px_rgba(13,22,80,0.45)] flex items-center justify-end gap-2">
        {!isNew && p.status === "published" && (
          <a href={`/properti/${p.id}`} target="_blank" rel="noopener noreferrer" className="mr-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[#1C3AC6] hover:underline">
            Lihat di website <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
        <Button variant="ghost" onClick={onCancel}>Batal</Button>
        <Button icon={Save} onClick={save} loading={saving}>
          {isNew ? "Tambahkan properti" : "Simpan perubahan"}
        </Button>
      </div>
    </div>
  );
}

export default function PropertiesSection({ items, setItems, reload, startNew }) {
  const notify = useNotify();
  const [editing, setEditing] = useState(startNew ? {} : null); // null | {} (baru) | properti
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [busy, setBusy] = useState("");

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter(
      (p) =>
        (status === "all" || (status === "published" ? p.status === "published" : p.status !== "published")) &&
        (!term || `${p.title} ${p.location} ${p.city}`.toLowerCase().includes(term))
    );
  }, [items, q, status]);

  const filtered = q.trim() || status !== "all";

  const togglePublish = async (p) => {
    setBusy(p.id);
    try {
      const { data } = await adminApi.patch(`/admin/properties/${p.id}/publish`);
      setItems((l) => l.map((x) => (x.id === p.id ? { ...x, status: data.status } : x)));
      notify(data.status === "published" ? "Properti ditayangkan." : "Properti disembunyikan dari website.");
    } catch (e) {
      notify(errMsg(e), "error");
    } finally {
      setBusy("");
    }
  };

  const remove = async (p) => {
    setBusy(p.id);
    try {
      await adminApi.delete(`/admin/properties/${p.id}`);
      setItems((l) => l.filter((x) => x.id !== p.id));
      notify("Properti dihapus.");
    } catch (e) {
      notify(errMsg(e), "error");
    } finally {
      setBusy("");
    }
  };

  // Geser urutan: semua properti diberi nomor urut baru, yang berubah saja yang disimpan
  const move = async (i, d) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    const renum = next.map((p, k) => ({ ...p, sort_order: k + 1 }));
    const changed = renum.filter((p, k) => Number(next[k].sort_order) !== p.sort_order);
    setItems(renum);
    setBusy("order");
    try {
      for (const p of changed) {
        await adminApi.put(`/admin/properties/${p.id}`, p);
      }
    } catch (e) {
      notify(errMsg(e, "Urutan gagal disimpan."), "error");
      reload();
    } finally {
      setBusy("");
    }
  };

  if (editing) {
    return (
      <PropertyForm
        initial={editing}
        onCancel={() => setEditing(null)}
        onSaved={(saved) => {
          setItems((l) => (l.some((x) => x.id === saved.id) ? l.map((x) => (x.id === saved.id ? saved : x)) : [...l, saved]));
          setEditing(null);
        }}
      />
    );
  }

  const published = items.filter((p) => p.status === "published").length;

  return (
    <div>
      <PageHeader
        title="Properti"
        desc={`${items.length} properti, ${published} tayang di website.`}
        actions={<Button icon={Plus} onClick={() => setEditing({})}>Tambah properti</Button>}
      />

      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <label className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau lokasi" className={`${inputCls} h-10 pl-9`} />
        </label>
        <Select
          value={status}
          onChange={setStatus}
          className="sm:w-48"
          options={[
            { value: "all", label: "Semua status" },
            { value: "published", label: "Tayang" },
            { value: "draft", label: "Disembunyikan" },
          ]}
        />
      </div>

      <div className="bg-white rounded-[20px] border border-slate-200/80 shadow-[0_8px_24px_-18px_rgba(13,22,80,0.35)] divide-y divide-slate-200">
        {list.length === 0 && (
          <Empty
            title={filtered ? "Tidak ada yang cocok" : "Belum ada properti"}
            desc={filtered ? "Coba kata kunci lain atau ubah filter status." : "Tambahkan properti pertama Anda."}
            action={!filtered && <Button icon={Plus} onClick={() => setEditing({})}>Tambah properti</Button>}
          />
        )}
        {list.map((p) => {
          const i = items.indexOf(p);
          return (
            <div key={p.id} className="flex items-center gap-3 p-3 md:p-4">
              {!filtered && (
                <div className="hidden sm:flex flex-col">
                  <IconButton icon={ArrowUp} label="Naikkan urutan" onClick={() => move(i, -1)} disabled={i === 0 || busy === "order"} />
                  <IconButton icon={ArrowDown} label="Turunkan urutan" onClick={() => move(i, 1)} disabled={i === items.length - 1 || busy === "order"} />
                </div>
              )}
              <img src={p.image} alt="" className="w-20 h-14 md:w-24 md:h-16 rounded-xl object-cover bg-slate-100 shrink-0" />
              <button type="button" onClick={() => setEditing(p)} className="flex-1 min-w-0 text-left">
                <p className="font-bold text-slate-900 truncate">{p.title}</p>
                <p className="text-[13px] text-slate-500 truncate">{p.location}</p>
                <p className="mt-0.5 text-[13px] font-semibold text-[#0D1650]">
                  {p.price || rupiah(p.price_value)}
                  <span className="ml-2 font-normal text-slate-400">{Number(p.views) || 0}× dilihat</span>
                </p>
              </button>
              <div className="hidden md:block">
                {p.status === "published" ? <Badge tone="green">Tayang</Badge> : <Badge>Disembunyikan</Badge>}
              </div>
              <div className="flex items-center">
                <IconButton icon={Pencil} label="Edit" onClick={() => setEditing(p)} />
                <IconButton
                  icon={p.status === "published" ? EyeOff : Eye}
                  label={p.status === "published" ? "Sembunyikan dari website" : "Tayangkan di website"}
                  onClick={() => togglePublish(p)}
                  disabled={busy === p.id}
                />
                <DeleteProperty onConfirm={() => remove(p)} disabled={busy === p.id} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DeleteProperty({ onConfirm, disabled }) {
  const [ask, setAsk] = useState(false);
  if (!ask) return <IconButton icon={Trash2} label="Hapus" onClick={() => setAsk(true)} disabled={disabled} className="hover:text-red-600" />;
  return (
    <span className="inline-flex items-center gap-1 ml-1">
      <Button
        size="sm"
        variant="danger"
        onClick={() => {
          setAsk(false);
          onConfirm();
        }}
      >
        Hapus
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setAsk(false)}>
        Batal
      </Button>
    </span>
  );
}
