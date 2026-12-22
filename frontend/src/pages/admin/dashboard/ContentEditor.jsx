import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ExternalLink, RotateCcw, Save } from "lucide-react";
import { adminApi } from "../adminApi";
import { DEFAULTS } from "../../../content/defaults";
import { mergeContent } from "../../../content/SiteContent";
import { emptyItem } from "./schema";
import {
  Button,
  CardList,
  ConfirmButton,
  Field,
  ImageInput,
  LinesInput,
  Panel,
  Select,
  TextArea,
  TextInput,
  Toggle,
  errMsg,
  useNotify,
} from "./ui";

/* Properti untuk pilihan di slide banner */
export const PropertiesCtx = createContext([]);

function PropertyPicker({ value, onChange }) {
  const props = useContext(PropertiesCtx);
  const options = [
    { value: "", label: "Pilih properti…" },
    ...props.map((p) => ({ value: p.id, label: `${p.title}${p.status !== "published" ? " (disembunyikan)" : ""}` })),
  ];
  if (value && !props.some((p) => p.id === value)) options.push({ value, label: `${value} (tidak ditemukan)` });
  return <Select value={value} onChange={onChange} options={options} />;
}

/* Menampilkan isian sesuai daftar di schema.js */
export function FieldsEditor({ fields, value, onChange }) {
  const set = (k, v) => onChange({ ...value, [k]: v });
  return (
    <div className="space-y-5">
      {fields.map((f, i) => {
        if (f.type === "group") {
          return (
            <div key={`g-${i}`} className={i === 0 ? "" : "pt-4 border-t border-slate-200"}>
              <h3 className="text-[15px] font-bold text-[#101828]">{f.label}</h3>
              {f.desc && <p className="text-[13px] text-slate-500 mt-0.5">{f.desc}</p>}
            </div>
          );
        }
        const v = value ? value[f.k] : undefined;
        let input;
        switch (f.type) {
          case "textarea":
            input = <TextArea value={v} onChange={(x) => set(f.k, x)} rows={3} />;
            break;
          case "image":
            input = <ImageInput value={v} onChange={(x) => set(f.k, x)} aspect={f.aspect} />;
            break;
          case "property":
            input = <PropertyPicker value={v} onChange={(x) => set(f.k, x)} />;
            break;
          case "toggle":
            input = <Toggle checked={v !== false && v !== ""} onChange={(x) => set(f.k, x)} label={f.toggleLabel || f.label} />;
            break;
          case "date":
            input = <TextInput type="date" value={v} onChange={(x) => set(f.k, x)} className="max-w-[220px]" />;
            break;
          case "lines":
            input = <LinesInput value={v} onChange={(x) => set(f.k, x)} multiline={f.multiline} addLabel={f.addLabel} />;
            break;
          case "list":
            input = (
              <CardList
                value={v}
                onChange={(x) => set(f.k, x)}
                itemLabel={f.itemLabel}
                titleOf={(it) => (it && it[f.titleKey]) || ""}
                newItem={() => emptyItem(f.fields)}
                renderItem={(it, setIt) => <FieldsEditor fields={f.fields} value={it || {}} onChange={setIt} />}
              />
            );
            break;
          default:
            input = <TextInput value={v} onChange={(x) => set(f.k, x)} />;
        }
        return (
          <Field key={f.k} label={f.label} hint={f.hint}>
            {input}
          </Field>
        );
      })}
    </div>
  );
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* Simpan hanya yang berbeda dari teks bawaan, supaya isian kosong tetap jatuh ke teks bawaan */
function diffFromDefaults(key, merged) {
  const base = DEFAULTS[key] || {};
  const out = {};
  Object.keys(merged).forEach((k) => {
    if (!same(merged[k], base[k])) out[k] = merged[k];
  });
  return out;
}

const fmtTime = (iso) => {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
  } catch (e) {
    return iso;
  }
};

/* Satu editor = satu bagian (key) dari site_content, hanya untuk isian di `schema.fields`.
   store/setStore dipegang dashboard supaya dua editor untuk key yang sama tidak saling menimpa. */
export function ContentEditor({ schema, store, setStore, path, onDirtyChange }) {
  const notify = useNotify();
  const key = schema.key;
  const stored = store[key];
  const keys = useMemo(() => schema.fields.filter((f) => f.k).map((f) => f.k), [schema]);

  const current = useMemo(() => {
    const merged = mergeContent(DEFAULTS[key] || {}, stored && stored.data);
    const o = {};
    keys.forEach((k) => (o[k] = merged[k]));
    return o;
  }, [key, keys, stored]);

  const [draft, setDraft] = useState(current);
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(current), [current]);

  const dirty = !same(draft, current);
  useEffect(() => {
    if (onDirtyChange) onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange && onDirtyChange(false), [onDirtyChange]);

  const save = async () => {
    setSaving(true);
    try {
      const full = { ...mergeContent(DEFAULTS[key] || {}, stored && stored.data), ...draft };
      const data = diffFromDefaults(key, full);
      const { data: rec } = await adminApi.put(`/admin/content/${key}`, { data });
      setStore((s) => ({ ...s, [key]: { data: rec.data, updated_at: rec.updated_at, updated_by: rec.updated_by } }));
      notify("Tersimpan. Perubahan langsung tampil di website.");
    } catch (e) {
      notify(errMsg(e, "Gagal menyimpan."), "error");
    } finally {
      setSaving(false);
    }
  };

  // Kembalikan isian di editor ini ke teks bawaan (isian lain di key yang sama tidak ikut berubah)
  const reset = async () => {
    setSaving(true);
    try {
      const rest = { ...((stored && stored.data) || {}) };
      keys.forEach((k) => delete rest[k]);
      if (Object.keys(rest).length) {
        const { data: rec } = await adminApi.put(`/admin/content/${key}`, { data: rest });
        setStore((s) => ({ ...s, [key]: { data: rec.data, updated_at: rec.updated_at, updated_by: rec.updated_by } }));
      } else {
        await adminApi.delete(`/admin/content/${key}`);
        setStore((s) => {
          const n = { ...s };
          delete n[key];
          return n;
        });
      }
      notify("Dikembalikan ke teks bawaan.");
    } catch (e) {
      notify(errMsg(e, "Gagal mengembalikan."), "error");
    } finally {
      setSaving(false);
    }
  };

  const customized = stored && stored.data && keys.some((k) => k in stored.data);

  return (
    <div className="space-y-4 pb-24">
      <Panel>
        <FieldsEditor fields={schema.fields} value={draft} onChange={setDraft} />
      </Panel>

      {/* Bilah simpan menempel di bawah layar */}
      <div className="sticky bottom-0 z-10 -mx-4 md:mx-0 px-4 md:px-5 py-3 bg-white/95 backdrop-blur border-t md:border border-slate-200/80 md:rounded-[20px] md:shadow-[0_12px_30px_-20px_rgba(16,24,40,0.45)] flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[160px] text-[13px]">
          {dirty ? (
            <span className="font-semibold text-amber-700">Ada perubahan yang belum disimpan</span>
          ) : stored && stored.updated_at ? (
            <span className="text-slate-500">
              Terakhir disimpan {fmtTime(stored.updated_at)}
              {stored.updated_by ? ` oleh ${stored.updated_by}` : ""}
            </span>
          ) : (
            <span className="text-slate-500">Memakai teks bawaan website</span>
          )}
        </div>
        {path && (
          <a href={path} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#001DF3] hover:underline">
            Lihat halaman <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
        {dirty && (
          <Button variant="ghost" onClick={() => setDraft(current)} disabled={saving}>
            Batalkan
          </Button>
        )}
        {customized && !dirty && (
          <ConfirmButton variant="ghost" icon={RotateCcw} onConfirm={reset} confirmText="Kembalikan ke teks bawaan?">
            Teks bawaan
          </ConfirmButton>
        )}
        <Button icon={Save} onClick={save} loading={saving} disabled={!dirty}>
          Simpan
        </Button>
      </div>
    </div>
  );
}
