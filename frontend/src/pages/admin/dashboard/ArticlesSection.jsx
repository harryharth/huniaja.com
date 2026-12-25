import React, { useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, Pencil, Plus, Save, Search, Trash2 } from "lucide-react";
import { adminApi } from "../adminApi";
import {
  Badge,
  Button,
  Empty,
  Field,
  IconButton,
  ImageInput,
  PageHeader,
  Panel,
  TextArea,
  TextInput,
  Toggle,
  errMsg,
  inputCls,
  useNotify,
} from "./ui";

const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

/* Isi artikel ditulis sebagai teks biasa:
   - baris kosong memisahkan paragraf
   - "## Judul" = subjudul, "- butir" = daftar, "> kutipan" = kutipan, "CTA: ..." = kotak ajakan WhatsApp */
export function textToBlocks(text) {
  return String(text || "")
    .replace(/\r/g, "")
    .split(/\n\s*\n/)
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => {
      const lines = c.split("\n").map((l) => l.trim()).filter(Boolean);
      if (/^##\s+/.test(c)) return { type: "heading", text: c.replace(/^##\s+/, "") };
      if (lines.every((l) => /^[-•*]\s+/.test(l))) return { type: "list", items: lines.map((l) => l.replace(/^[-•*]\s+/, "")) };
      if (/^>\s*/.test(c)) return { type: "quote", text: lines.map((l) => l.replace(/^>\s*/, "")).join(" ") };
      if (/^CTA:\s*/i.test(c)) return { type: "cta", text: c.replace(/^CTA:\s*/i, "") };
      return { type: "paragraph", text: lines.join(" ") };
    });
}

export function blocksToText(blocks) {
  return (Array.isArray(blocks) ? blocks : [])
    .map((b) => {
      if (b.type === "heading") return `## ${b.text || ""}`;
      if (b.type === "list") return (b.items || []).map((x) => `- ${x}`).join("\n");
      if (b.type === "quote") return `> ${b.text || ""}`;
      if (b.type === "cta") return `CTA: ${b.text || ""}`;
      return b.text || "";
    })
    .join("\n\n");
}

const today = () => new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });

function ArticleForm({ initial, onCancel, onSaved, taken }) {
  const notify = useNotify();
  const isNew = !initial || !initial.id;
  const [a, setA] = useState(() => ({
    title: "",
    slug: "",
    category: "Panduan",
    excerpt: "",
    image: "",
    date: today(),
    read: "5 menit",
    tags: [],
    status: "published",
    sort_order: 0,
    ...initial,
    body: blocksToText(initial && initial.content),
  }));
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const set = (k) => (v) => setA((x) => ({ ...x, [k]: v }));
  const slug = slugTouched ? a.slug : slugify(a.title);

  const save = async () => {
    if (!a.title.trim() || !a.excerpt.trim()) {
      notify("Isi judul dan ringkasan artikel.", "error");
      return;
    }
    const s = slugify(slug);
    if (!s) {
      notify("Alamat artikel belum diisi.", "error");
      return;
    }
    if (taken(s, a.id)) {
      notify("Alamat artikel sudah dipakai artikel lain. Ganti sedikit.", "error");
      return;
    }
    setSaving(true);
    const { body, ...rest } = a;
    const payload = { ...rest, slug: s, content: textToBlocks(body), tags: (rest.tags || []).filter(Boolean) };
    try {
      const { data } = isNew ? await adminApi.post("/admin/articles", payload) : await adminApi.put(`/admin/articles/${a.id}`, payload);
      notify(isNew ? "Artikel diterbitkan." : "Artikel disimpan.");
      onSaved(data);
    } catch (e) {
      notify(errMsg(e, "Gagal menyimpan artikel."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-24">
      <button type="button" onClick={onCancel} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
        <ArrowLeft className="w-4 h-4" /> Kembali ke daftar artikel
      </button>
      <PageHeader title={isNew ? "Tulis artikel" : "Edit artikel"} />
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4 items-start">
        <Panel>
          <div className="space-y-5">
            <Field label="Judul">
              <TextInput value={a.title} onChange={set("title")} placeholder="mis. 5 dokumen yang wajib dicek sebelum membeli rumah" />
            </Field>
            <Field label="Ringkasan" hint="Tampil di daftar artikel, 1–2 kalimat.">
              <TextArea value={a.excerpt} onChange={set("excerpt")} rows={2} />
            </Field>
            <Field
              label="Isi artikel"
              hint={
                <>
                  Pisahkan paragraf dengan baris kosong. Tulis <b>## </b> di awal untuk subjudul, <b>- </b> untuk daftar,{" "}
                  <b>&gt; </b> untuk kutipan, dan <b>CTA: </b> untuk kotak ajakan chat WhatsApp.
                </>
              }
            >
              <TextArea value={a.body} onChange={set("body")} rows={18} className="font-[inherit]" />
            </Field>
          </div>
        </Panel>
        <div className="space-y-4 xl:sticky xl:top-4">
          <Panel title="Terbit">
            <div className="space-y-4">
              <Toggle checked={a.status === "published"} onChange={(on) => set("status")(on ? "published" : "draft")} label={a.status === "published" ? "Tayang" : "Draf (tidak tampil)"} />
              <Field label="Alamat artikel" hint={`huniaja.com/berita/${slugify(slug) || "..."}`}>
                <TextInput
                  value={slug}
                  onChange={(v) => {
                    setSlugTouched(true);
                    set("slug")(v);
                  }}
                />
              </Field>
              <Field label="Kategori">
                <TextInput value={a.category} onChange={set("category")} placeholder="Panduan, KPR, Legalitas" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Tanggal">
                  <TextInput value={a.date} onChange={set("date")} />
                </Field>
                <Field label="Lama baca">
                  <TextInput value={a.read} onChange={set("read")} />
                </Field>
              </div>
              <Field label="Tag" hint="Pisahkan dengan koma">
                <TextInput value={(a.tags || []).join(", ")} onChange={(v) => set("tags")(v.split(",").map((x) => x.trim()))} />
              </Field>
            </div>
          </Panel>
          <Panel title="Foto sampul">
            <ImageInput value={a.image} onChange={set("image")} />
          </Panel>
        </div>
      </div>
      <div className="sticky bottom-0 z-10 mt-4 -mx-4 md:mx-0 px-4 md:px-5 py-3 bg-white/95 backdrop-blur border-t md:border border-slate-200/80 md:rounded-[20px] md:shadow-[0_12px_30px_-20px_rgba(16,24,40,0.45)] flex items-center justify-end gap-2">
        {!isNew && a.status === "published" && (
          <a href={`/insight/${a.slug}`} target="_blank" rel="noopener noreferrer" className="mr-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[#001DF3] hover:underline">
            Lihat di website <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
        <Button variant="ghost" onClick={onCancel}>Batal</Button>
        <Button icon={Save} onClick={save} loading={saving}>
          {isNew ? (a.status === "published" ? "Terbitkan" : "Simpan draf") : "Simpan perubahan"}
        </Button>
      </div>
    </div>
  );
}

export default function ArticlesSection({ items, setItems, startNew }) {
  const notify = useNotify();
  const [editing, setEditing] = useState(startNew ? {} : null);
  const [q, setQ] = useState("");
  const [ask, setAsk] = useState("");

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter((a) => !term || `${a.title} ${a.category}`.toLowerCase().includes(term));
  }, [items, q]);

  const taken = (slug, id) => items.some((x) => x.slug === slug && x.id !== id);

  const remove = async (a) => {
    try {
      await adminApi.delete(`/admin/articles/${a.id}`);
      setItems((l) => l.filter((x) => x.id !== a.id));
      notify("Artikel dihapus.");
    } catch (e) {
      notify(errMsg(e), "error");
    }
    setAsk("");
  };

  if (editing) {
    return (
      <ArticleForm
        initial={editing}
        taken={taken}
        onCancel={() => setEditing(null)}
        onSaved={(saved) => {
          setItems((l) => (l.some((x) => x.id === saved.id) ? l.map((x) => (x.id === saved.id ? saved : x)) : [saved, ...l]));
          setEditing(null);
        }}
      />
    );
  }

  return (
    <div>
      <PageHeader
        title="Artikel"
        desc="Panduan yang tampil di halaman Panduan & Artikel."
        actions={<Button icon={Plus} onClick={() => setEditing({})}>Tulis artikel</Button>}
      />
      <label className="relative block mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari judul artikel" className={`${inputCls} h-10 pl-9`} />
      </label>
      <div className="bg-white rounded-[20px] border border-slate-200/80 shadow-[0_8px_24px_-18px_rgba(16,24,40,0.35)] divide-y divide-slate-200">
        {list.length === 0 && (
          <Empty
            title={q ? "Tidak ada yang cocok" : "Belum ada artikel"}
            action={!q && <Button icon={Plus} onClick={() => setEditing({})}>Tulis artikel</Button>}
          />
        )}
        {list.map((a) => (
          <div key={a.id} className="flex items-center gap-3 p-3 md:p-4">
            {a.image ? (
              <img src={a.image} alt="" className="w-20 h-14 rounded-xl object-cover bg-slate-100 shrink-0" />
            ) : (
              <span className="w-20 h-14 rounded-xl bg-slate-100 shrink-0" />
            )}
            <button type="button" onClick={() => setEditing(a)} className="flex-1 min-w-0 text-left">
              <p className="font-bold text-slate-900 line-clamp-2 md:truncate">{a.title}</p>
              <p className="text-[13px] text-slate-500">
                {a.category}
                {a.date ? `, ${a.date}` : ""}
                <span className="ml-2 text-slate-400">{Number(a.views) || 0}× dibaca</span>
              </p>
            </button>
            <div className="hidden md:block">{a.status === "published" ? <Badge tone="green">Tayang</Badge> : <Badge>Draf</Badge>}</div>
            {ask === a.id ? (
              <span className="inline-flex items-center gap-1">
                <Button size="sm" variant="danger" onClick={() => remove(a)}>Hapus</Button>
                <Button size="sm" variant="ghost" onClick={() => setAsk("")}>Batal</Button>
              </span>
            ) : (
              <div className="flex">
                <IconButton icon={Pencil} label="Edit" onClick={() => setEditing(a)} />
                <IconButton icon={Trash2} label="Hapus" onClick={() => setAsk(a.id)} className="hover:text-red-600" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
