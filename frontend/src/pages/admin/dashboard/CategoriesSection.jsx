import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { adminApi } from "../adminApi";
import { Badge, Button, Empty, Field, IconButton, Loading, PageHeader, Panel, TextInput, Toggle, useNotify } from "./ui";
import { useFetch } from "../../../components/market/Sections";
import { errText } from "../../../lib/market";

/* Kategori properti marketplace. Slug tidak bisa diubah agar URL lama tetap berlaku.
   Kategori yang masih dipakai proyek tidak bisa dihapus; nonaktifkan saja. */
export default function CategoriesSection() {
  const notify = useNotify();
  const { data, reload } = useFetch(adminApi, "/admin/categories");
  const [name, setName] = useState("");
  const [edit, setEdit] = useState({});

  const run = async (fn, ok) => {
    try {
      await fn();
      if (ok) notify(ok);
      reload();
      return true;
    } catch (e) {
      notify(errText(e), "error");
      return false;
    }
  };
  const add = async () => {
    if (await run(() => adminApi.post("/admin/categories", { name: name.trim() }), "Kategori ditambahkan.")) setName("");
  };
  const save = (c) => run(() => adminApi.put(`/admin/categories/${c.id}`, edit[c.id]), "Kategori disimpan.").then(() => setEdit((x) => ({ ...x, [c.id]: undefined })));

  return (
    <div>
      <PageHeader title="Kategori properti" desc="Dipakai untuk filter pencarian, halaman kategori, dan formulir proyek developer." />
      <Panel title="Tambah kategori" className="mb-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <TextInput value={name} onChange={setName} placeholder="Contoh: Kos-kosan" className="flex-1" />
          <Button icon={Plus} onClick={add} disabled={name.trim().length < 2}>Tambah</Button>
        </div>
      </Panel>
      {data === null ? (
        <Loading />
      ) : data.length === 0 ? (
        <Panel><Empty title="Belum ada kategori" /></Panel>
      ) : (
        <Panel>
          <ul className="-my-2 divide-y divide-slate-100">
            {data.map((c) => {
              const e = edit[c.id];
              return (
                <li key={c.id} className="py-3">
                  {e ? (
                    <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr_90px_auto] gap-2 items-end">
                      <Field label="Nama"><TextInput value={e.name} onChange={(v) => setEdit((x) => ({ ...x, [c.id]: { ...e, name: v } }))} /></Field>
                      <Field label="Deskripsi"><TextInput value={e.description} onChange={(v) => setEdit((x) => ({ ...x, [c.id]: { ...e, description: v } }))} /></Field>
                      <Field label="Urutan"><TextInput inputMode="numeric" value={String(e.order)} onChange={(v) => setEdit((x) => ({ ...x, [c.id]: { ...e, order: Number(v.replace(/\D/g, "")) || 0 } }))} /></Field>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => save(c)}>Simpan</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEdit((x) => ({ ...x, [c.id]: undefined }))}>Batal</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex-1 min-w-[180px]">
                        <p className="font-bold text-[#101828]">{c.name} <span className="font-normal text-[12px] text-slate-500">/{c.slug}</span></p>
                        <p className="text-[12px] text-slate-500">{c.description || "Tanpa deskripsi"} · {c.projects} proyek · urutan {c.order}</p>
                      </div>
                      {!c.active && <Badge tone="slate">Nonaktif</Badge>}
                      <Toggle checked={c.active !== false} onChange={(v) => run(() => adminApi.put(`/admin/categories/${c.id}`, { active: v }), v ? "Kategori diaktifkan." : "Kategori dinonaktifkan.")} label="Aktif" />
                      <Button size="sm" variant="outline" onClick={() => setEdit((x) => ({ ...x, [c.id]: { name: c.name, description: c.description || "", order: c.order || 0 } }))}>Ubah</Button>
                      <IconButton icon={Trash2} label={`Hapus kategori ${c.name}`} disabled={c.projects > 0} onClick={() => run(() => adminApi.delete(`/admin/categories/${c.id}`), "Kategori dihapus.")} className="hover:text-red-600 disabled:opacity-30" />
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
