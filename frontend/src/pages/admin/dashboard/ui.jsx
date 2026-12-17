import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
  X,
  AlertCircle,
  ChevronDown,
} from "lucide-react";
import { adminApi } from "../adminApi";

/* Komponen dasar dashboard admin Huniaja: tombol, panel, input, unggah foto, daftar. */

const BACKEND = process.env.REACT_APP_BACKEND_URL || "";

// Upload mengembalikan alamat relatif (/api/files/...). Simpan alamat lengkap supaya foto tampil di website.
export const fileUrl = (u) => (u && u.startsWith("/api/") ? `${BACKEND}${u}` : u || "");

export async function uploadFile(file) {
  const fd = new FormData();
  fd.append("file", file);
  const { data } = await adminApi.post("/admin/upload", fd);
  return fileUrl(data.url);
}

export const errMsg = (e, fallback = "Terjadi kesalahan. Coba lagi.") => {
  const d = e && e.response && e.response.data && e.response.data.detail;
  if (typeof d === "string") return d;
  if (e && e.code === "ERR_NETWORK") return "Server tidak dapat dihubungi. Periksa koneksi lalu coba lagi.";
  return fallback;
};

/* ------------------------------- notifikasi ------------------------------- */
const ToastCtx = createContext(() => {});
export const useNotify = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const notify = useCallback((text, kind = "ok") => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => [...l, { id, text, kind }]);
    setTimeout(() => setItems((l) => l.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3000);
  }, []);
  return (
    <ToastCtx.Provider value={notify}>
      {children}
      <div className="fixed z-[80] bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-sm space-y-2" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold shadow-[0_20px_40px_-16px_rgba(13,22,80,0.55)] ${
              t.kind === "error" ? "bg-red-600 text-white" : "bg-[#0D1650] text-white"
            }`}
          >
            {t.kind === "error" ? <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /> : <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#4ADE80]" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* --------------------------------- tombol --------------------------------- */
const BTN = {
  primary: "bg-[#1C3AC6] text-white hover:bg-[#152EA3] shadow-[0_8px_18px_-10px_rgba(28,58,198,0.8)]",
  dark: "bg-[#0D1650] text-white hover:bg-[#152EA3]",
  green: "bg-[#00B512] text-white hover:bg-[#009E0F]",
  outline: "bg-white text-slate-700 border border-slate-300 hover:border-slate-400 hover:bg-slate-50",
  ghost: "text-slate-600 hover:bg-slate-100",
  danger: "bg-white text-red-600 border border-red-200 hover:bg-red-50",
};

export function Button({ variant = "primary", size = "md", loading, icon: Icon, children, className = "", ...rest }) {
  const sz = size === "sm" ? "h-9 px-3.5 text-[13px] gap-1.5" : "h-11 px-5 text-sm gap-2";
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || loading}
      className={`inline-flex items-center justify-center rounded-full font-bold transition disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C3AC6] ${sz} ${BTN[variant]} ${className}`}
    >
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : Icon ? <Icon className="w-4 h-4" /> : null}
      {children}
    </button>
  );
}

export function IconButton({ icon: Icon, label, className = "", ...rest }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={`w-8 h-8 inline-flex items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 disabled:hover:bg-transparent transition ${className}`}
    >
      <Icon className="w-4 h-4" />
    </button>
  );
}

/* --------------------------------- tata letak --------------------------------- */
export function PageHeader({ title, desc, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-6">
      <div>
        <h1 className="text-[26px] md:text-[32px] font-extrabold text-[#0D1650] leading-[1.1] tracking-[-0.03em]">{title}</h1>
        {desc && <p className="mt-1 text-sm text-slate-500 max-w-2xl">{desc}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, desc, children, className = "", actions }) {
  return (
    <section className={`bg-white rounded-[20px] border border-slate-200/80 shadow-[0_8px_24px_-18px_rgba(13,22,80,0.35)] ${className}`}>
      {(title || actions) && (
        <div className="px-5 md:px-6 pt-5 md:pt-6 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-[16px] font-extrabold text-[#0D1650] tracking-[-0.01em]">{title}</h2>}
            {desc && <p className="mt-0.5 text-[13px] text-slate-500">{desc}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className="p-5 md:p-6">{children}</div>
    </section>
  );
}

export function Badge({ tone = "slate", children }) {
  const tones = {
    slate: "bg-slate-100 text-slate-600",
    green: "bg-[#00B512]/10 text-[#007A0C]",
    blue: "bg-[#1C3AC6]/10 text-[#1C3AC6]",
    amber: "bg-amber-100 text-amber-800",
    red: "bg-red-100 text-red-700",
  };
  return <span className={`inline-flex items-center h-6 px-2.5 rounded-full text-[12px] font-semibold whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

export function Empty({ title, desc, action }) {
  return (
    <div className="text-center py-12 px-4">
      <p className="font-bold text-slate-800">{title}</p>
      {desc && <p className="mt-1 text-sm text-slate-500">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Loading() {
  return (
    <div className="py-16 flex justify-center text-slate-400">
      <Loader2 className="w-6 h-6 animate-spin" />
    </div>
  );
}

/* --------------------------------- input --------------------------------- */
export const inputCls =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 text-[14px] text-slate-900 outline-none focus:border-[#1C3AC6] focus:ring-2 focus:ring-[#1C3AC6]/15 transition placeholder:text-slate-400";

export function Field({ label, hint, children, className = "" }) {
  return (
    <div className={`block ${className}`}>
      {label && <span className="block text-[13px] font-semibold text-slate-700 mb-1.5">{label}</span>}
      {children}
      {hint && <span className="block mt-1 text-[12px] text-slate-500">{hint}</span>}
    </div>
  );
}

export function TextInput({ value, onChange, className = "", ...rest }) {
  return <input {...rest} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={`${inputCls} h-11 ${className}`} />;
}

export function TextArea({ value, onChange, rows = 3, className = "", ...rest }) {
  return (
    <textarea
      {...rest}
      rows={rows}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value)}
      className={`${inputCls} py-2.5 leading-relaxed resize-y ${className}`}
    />
  );
}

export function Select({ value, onChange, options, className = "" }) {
  return (
    <div className={`relative ${className}`}>
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={`${inputCls} h-11 pr-9 appearance-none`}>
        {options.map((o) => {
          const v = typeof o === "string" ? o : o.value;
          const l = typeof o === "string" ? o : o.label;
          return (
            <option key={v} value={v}>
              {l}
            </option>
          );
        })}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <label className="flex w-fit items-center gap-3 cursor-pointer select-none">
      <span className="relative">
        <input type="checkbox" className="sr-only peer" checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="block w-10 h-6 rounded-full bg-slate-300 peer-checked:bg-[#00B512] transition" />
        <span className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
      </span>
      <span className="text-sm font-semibold text-slate-700">{label}</span>
    </label>
  );
}

/* ------------------------------- unggah foto ------------------------------- */
export function ImageInput({ value, onChange, aspect = "aspect-[16/10]" }) {
  const ref = useRef(null);
  const notify = useNotify();
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true);
    try {
      onChange(await uploadFile(f));
    } catch (err) {
      notify(errMsg(err, "Foto gagal diunggah."), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col sm:flex-row gap-3">
      <div className={`relative w-full sm:w-44 ${aspect} rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0`}>
        {value ? (
          <img src={value} alt="" className="absolute inset-0 w-full h-full object-cover" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">Belum ada foto</span>
        )}
        {busy && (
          <span className="absolute inset-0 bg-white/70 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#1C3AC6]" />
          </span>
        )}
      </div>
      <div className="flex-1 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" icon={ImagePlus} onClick={() => ref.current && ref.current.click()} disabled={busy}>
            {value ? "Ganti foto" : "Unggah foto"}
          </Button>
          {value && (
            <Button variant="ghost" size="sm" icon={X} onClick={() => onChange("")}>
              Hapus
            </Button>
          )}
        </div>
        <TextInput value={value} onChange={onChange} placeholder="atau tempel link foto (https://...)" className="h-9 text-[13px]" />
        <input ref={ref} type="file" accept="image/*" className="hidden" onChange={pick} />
      </div>
    </div>
  );
}

/* Galeri: banyak foto sekaligus, bisa diurutkan dan dijadikan foto utama */
export function GalleryInput({ value = [], onChange, cover, onCover }) {
  const ref = useRef(null);
  const notify = useNotify();
  const [busy, setBusy] = useState(0);
  const list = Array.isArray(value) ? value : [];

  const pick = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;
    setBusy(files.length);
    const added = [];
    for (const f of files) {
      try {
        added.push(await uploadFile(f));
      } catch (err) {
        notify(errMsg(err, `Foto ${f.name} gagal diunggah.`), "error");
      }
      setBusy((n) => n - 1);
    }
    if (added.length) {
      const next = [...list, ...added];
      onChange(next);
      if (!cover && onCover) onCover(next[0]);
    }
  };
  const move = (i, d) => {
    const next = [...list];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const remove = (i) => {
    const gone = list[i];
    const next = list.filter((_, k) => k !== i);
    onChange(next);
    if (gone === cover && onCover) onCover(next[0] || "");
  };

  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {list.map((u, i) => (
          <div key={`${u}-${i}`} className={`group relative rounded-lg overflow-hidden border-2 ${u === cover ? "border-[#00B512]" : "border-transparent"}`}>
            <img src={u} alt="" className="w-full aspect-[4/3] object-cover bg-slate-100" />
            {u === cover && (
              <span className="absolute top-1.5 left-1.5 rounded bg-[#00B512] text-white text-[11px] font-bold px-1.5 py-0.5">Foto utama</span>
            )}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-white/95 px-1 py-1">
              <div className="flex">
                <IconButton icon={ArrowUp} label="Geser ke kiri" onClick={() => move(i, -1)} disabled={i === 0} className="-rotate-90" />
                <IconButton icon={ArrowDown} label="Geser ke kanan" onClick={() => move(i, 1)} disabled={i === list.length - 1} className="-rotate-90" />
              </div>
              {onCover && u !== cover && (
                <button type="button" onClick={() => onCover(u)} className="text-[11px] font-bold text-[#1C3AC6] hover:underline px-1">
                  Jadikan utama
                </button>
              )}
              <IconButton icon={Trash2} label="Hapus foto" onClick={() => remove(i)} className="hover:text-red-600" />
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => ref.current && ref.current.click()}
          disabled={busy > 0}
          className="aspect-[4/3] rounded-lg border-2 border-dashed border-slate-300 text-slate-500 hover:border-[#1C3AC6] hover:text-[#1C3AC6] flex flex-col items-center justify-center gap-1.5 text-sm font-semibold transition"
        >
          {busy > 0 ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" /> Mengunggah {busy} foto
            </>
          ) : (
            <>
              <ImagePlus className="w-5 h-5" /> Tambah foto
            </>
          )}
        </button>
      </div>
      <p className="mt-2 text-[12px] text-slate-500">Bisa pilih beberapa foto sekaligus. Foto berbingkai hijau tampil pertama di website.</p>
      <input ref={ref} type="file" accept="image/*" multiple className="hidden" onChange={pick} />
    </div>
  );
}

/* --------------------------------- daftar --------------------------------- */
function moveItem(list, i, d) {
  const next = [...list];
  const j = i + d;
  if (j < 0 || j >= next.length) return list;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

/* Daftar teks sederhana: satu baris per butir */
export function LinesInput({ value = [], onChange, addLabel = "Tambah butir", multiline = false, placeholder }) {
  const list = Array.isArray(value) ? value : [];
  const set = (i, v) => onChange(list.map((x, k) => (k === i ? v : x)));
  return (
    <div className="space-y-2">
      {list.map((v, i) => (
        <div key={i} className="flex items-start gap-1.5">
          <span className="w-6 pt-2.5 text-right text-[12px] font-bold text-slate-400 shrink-0">{i + 1}.</span>
          {multiline ? (
            <TextArea value={v} onChange={(x) => set(i, x)} rows={3} placeholder={placeholder} />
          ) : (
            <TextInput value={v} onChange={(x) => set(i, x)} placeholder={placeholder} />
          )}
          <div className="flex shrink-0 pt-1">
            <IconButton icon={ArrowUp} label="Naikkan" onClick={() => onChange(moveItem(list, i, -1))} disabled={i === 0} />
            <IconButton icon={ArrowDown} label="Turunkan" onClick={() => onChange(moveItem(list, i, 1))} disabled={i === list.length - 1} />
            <IconButton icon={Trash2} label="Hapus" onClick={() => onChange(list.filter((_, k) => k !== i))} className="hover:text-red-600" />
          </div>
        </div>
      ))}
      <Button variant="outline" size="sm" icon={Plus} onClick={() => onChange([...list, ""])}>
        {addLabel}
      </Button>
    </div>
  );
}

/* Daftar kartu berisi beberapa isian (mis. FAQ: pertanyaan + jawaban) */
export function CardList({ value = [], onChange, itemLabel = "Butir", titleOf, renderItem, newItem, addLabel }) {
  const list = Array.isArray(value) ? value : [];
  const [open, setOpen] = useState(() => (list.length <= 3 ? list.map((_, i) => i) : []));
  const toggle = (i) => setOpen((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]));
  const set = (i, v) => onChange(list.map((x, k) => (k === i ? v : x)));

  return (
    <div className="space-y-2">
      {list.map((item, i) => {
        const isOpen = open.includes(i);
        const title = (titleOf && titleOf(item)) || "";
        return (
          <div key={i} className="rounded-2xl border border-slate-200 bg-slate-50/60">
            <div className="flex items-center gap-1 pl-3 pr-1 py-1">
              <button type="button" onClick={() => toggle(i)} className="flex-1 min-w-0 flex items-center gap-2 text-left py-1.5">
                <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition ${isOpen ? "" : "-rotate-90"}`} />
                <span className="text-[12px] font-bold text-slate-400 shrink-0">
                  {itemLabel} {i + 1}
                </span>
                <span className="text-sm font-semibold text-slate-800 truncate">{title}</span>
              </button>
              <IconButton
                icon={ArrowUp}
                label="Naikkan"
                onClick={() => {
                  onChange(moveItem(list, i, -1));
                  setOpen([]);
                }}
                disabled={i === 0}
              />
              <IconButton
                icon={ArrowDown}
                label="Turunkan"
                onClick={() => {
                  onChange(moveItem(list, i, 1));
                  setOpen([]);
                }}
                disabled={i === list.length - 1}
              />
              <IconButton
                icon={Trash2}
                label={`Hapus ${itemLabel.toLowerCase()}`}
                onClick={() => {
                  onChange(list.filter((_, k) => k !== i));
                  setOpen([]);
                }}
                className="hover:text-red-600"
              />
            </div>
            {isOpen && <div className="px-3 pb-4 pt-1 space-y-4 border-t border-slate-200 bg-white rounded-b-2xl">{renderItem(item, (v) => set(i, v), i)}</div>}
          </div>
        );
      })}
      <Button
        variant="outline"
        size="sm"
        icon={Plus}
        onClick={() => {
          onChange([...list, newItem()]);
          setOpen((o) => [...o, list.length]);
        }}
      >
        {addLabel || `Tambah ${itemLabel.toLowerCase()}`}
      </Button>
    </div>
  );
}

export function ConfirmButton({ onConfirm, children, confirmText = "Yakin?", ...rest }) {
  const [ask, setAsk] = useState(false);
  if (!ask) return <Button {...rest} onClick={() => setAsk(true)}>{children}</Button>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-[13px] font-semibold text-slate-600">{confirmText}</span>
      <Button
        size="sm"
        variant="danger"
        onClick={() => {
          setAsk(false);
          onConfirm();
        }}
      >
        Ya
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setAsk(false)}>
        Batal
      </Button>
    </span>
  );
}
