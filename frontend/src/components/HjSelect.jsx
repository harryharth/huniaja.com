import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "./Icon";

/*
  Pengganti <select> bawaan browser dengan tampilan Huniaja.
  Dipakai persis seperti <select>: isi <option>/<optgroup> tetap sama,
  onChange menerima objek mirip event ({ target: { value, name } }).
  Tambahan: icon (ikon Material Symbols Rounded) untuk kolom dan pilihan.
*/

// Ikon SVG bergaya Streamline Flex lewat komponen Icon; ukurannya mengikuti kelas teks (1em).
export const Ms = ({ name, fill = false, className = "" }) => <Icon name={name} fill={fill} size="1em" className={className} />;

/* Ikon pilihan dipilih dari namanya; bila tidak cocok, pakai ikon kolom. */
const ICON_RULES = [
  [/^semua lokasi|^semua kota/i, "travel_explore"],
  [/^semua|^bebas$|^berapa saja/i, "apps"],
  [/apartemen/i, "apartment"],
  [/\bruko\b/i, "storefront"],
  [/\brukan\b|kantor/i, "business_center"],
  [/villa/i, "villa"],
  [/gudang/i, "warehouse"],
  [/pabrik/i, "factory"],
  [/\bkos\b|kost/i, "hotel"],
  [/hotel/i, "hotel"],
  [/kavling|tanah/i, "landscape"],
  [/rumah/i, "home"],
  [/komersial/i, "store"],
  [/lainnya|lain-lain|posisi lain/i, "more_horiz"],
  [/lelang/i, "gavel"],
  [/second|bekas/i, "history"],
  [/proyek|developer/i, "domain"],
  [/\bbaru\b/i, "new_releases"],
  [/listing huniaja/i, "verified"],
  [/kpr|bank/i, "account_balance"],
  [/cash|tunai/i, "payments"],
  [/terbaru/i, "schedule"],
  [/terendah|termurah/i, "trending_down"],
  [/tertinggi|termahal/i, "trending_up"],
  [/terluas|luas/i, "square_foot"],
  [/populer|terpopuler/i, "local_fire_department"],
  [/tidak tersedia|nonaktif/i, "block"],
  [/tersedia/i, "check_circle"],
  [/beli/i, "shopping_bag"],
  [/jual/i, "sell"],
  [/sewa/i, "key"],
  [/agen|marketing/i, "support_agent"],
  [/investasi|investor/i, "savings"],
  [/desain|design/i, "palette"],
  [/legal|hukum|notaris/i, "gavel"],
  [/ktp|identitas/i, "badge"],
  [/npwp|pajak/i, "receipt_long"],
  [/slip gaji|penghasilan|gaji/i, "work"],
  [/rekening|mutasi/i, "account_balance_wallet"],
  [/sertifikat|shm|shgb/i, "workspace_premium"],
  [/kartu keluarga|\bkk\b/i, "family_restroom"],
  [/bukti|transfer|pembayaran/i, "receipt"],
  [/foto|gambar/i, "image"],
  [/dokumen|berkas/i, "description"],
];
const guessIcon = (label) => {
  const hit = ICON_RULES.find(([re]) => re.test(label || ""));
  return hit ? hit[1] : null;
};

const textOf = (node) => {
  if (node == null || node === false || node === true) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node.props) return textOf(node.props.children);
  return "";
};

function readOptions(children, group, out) {
  React.Children.toArray(children).forEach((c) => {
    if (!c || !c.type) return;
    if (c.type === React.Fragment) return readOptions(c.props.children, group, out);
    if (c.type === "optgroup") {
      out.push({ header: c.props.label });
      return readOptions(c.props.children, c.props.label, out);
    }
    if (c.type === "option") {
      const label = textOf(c.props.children);
      const value = c.props.value !== undefined ? String(c.props.value) : label;
      out.push({ value, label, disabled: !!c.props.disabled, icon: c.props["data-icon"] });
    }
  });
  return out;
}

const isWideScreen = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(min-width: 640px)").matches;

export default function HjSelect({
  value,
  defaultValue,
  onChange,
  name,
  id,
  className = "",
  icon,
  optionIcon,
  children,
  disabled,
  "aria-label": ariaLabel,
  "data-testid": testid,
  dark = false,
}) {
  const opts = readOptions(children, null, []);
  const choices = opts.filter((o) => !o.header);
  const [inner, setInner] = useState(defaultValue !== undefined ? String(defaultValue) : choices[0] ? choices[0].value : "");
  const val = value !== undefined && value !== null ? String(value) : inner;
  const current = choices.find((o) => o.value === val) || choices[0] || { label: "" };

  const ownIcon = current.icon || guessIcon(current.label);
  const triggerIcon = ownIcon && ownIcon !== "apps" && ownIcon !== "travel_explore" ? ownIcon : icon;
  const [open, setOpen] = useState(false);
  const [wide, setWide] = useState(true);
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const menu = useRef(null);
  const items = useRef([]);

  const place = () => {
    if (!btn.current) return;
    const r = btn.current.getBoundingClientRect();
    const w = Math.max(r.width, 220);
    const below = window.innerHeight - r.bottom;
    const up = below < 300 && r.top > below;
    const left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
    setPos(up ? { left, width: w, bottom: window.innerHeight - r.top + 8, maxH: Math.min(320, r.top - 16) } : { left, width: w, top: r.bottom + 8, maxH: Math.min(320, below - 16) });
  };

  useLayoutEffect(() => {
    if (!open) return;
    setWide(isWideScreen());
    place();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    const outside = (e) => {
      if (btn.current && btn.current.contains(e.target)) return;
      if (menu.current && menu.current.contains(e.target)) return;
      setOpen(false);
    };
    const key = (e) => { if (e.key === "Escape") { setOpen(false); btn.current && btn.current.focus(); } };
    const reflow = (e) => {
      if (menu.current && e && e.target && menu.current.contains(e.target)) return;
      place();
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("touchstart", outside);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", reflow);
    window.addEventListener("scroll", reflow, true);
    const idx = Math.max(0, choices.findIndex((o) => o.value === val));
    requestAnimationFrame(() => {
      const el = items.current[idx];
      if (el) el.focus({ preventScroll: true });
    });
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("touchstart", outside);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", reflow);
      window.removeEventListener("scroll", reflow, true);
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (o) => {
    if (o.disabled) return;
    setOpen(false);
    if (value === undefined) setInner(o.value);
    if (onChange && o.value !== val) {
      const target = { value: o.value, name, id };
      onChange({ target, currentTarget: target, preventDefault() {}, stopPropagation() {} });
    }
    btn.current && btn.current.focus({ preventScroll: true });
  };

  const onListKey = (e, n) => {
    const last = choices.length - 1;
    if (e.key === "ArrowDown") { e.preventDefault(); (items.current[n + 1] || items.current[0]).focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); (items.current[n - 1] || items.current[last]).focus(); }
    if (e.key === "Home") { e.preventDefault(); items.current[0].focus(); }
    if (e.key === "End") { e.preventDefault(); items.current[last].focus(); }
    if (e.key === "Tab") setOpen(false);
  };

  let n = -1;
  const list = opts.map((o, k) => {
    if (o.header) {
      return (
        <li key={`h-${k}`} role="presentation" className="px-3 pt-3 pb-1 text-[11.5px] font-semibold text-slate-400">
          {o.header}
        </li>
      );
    }
    n += 1;
    const idx = n;
    const on = o.value === val;
    const ic = o.icon || guessIcon(o.label) || optionIcon || icon;
    return (
      <li key={`${o.value}-${k}`} role="presentation">
        <button
          ref={(el) => { items.current[idx] = el; }}
          type="button"
          role="option"
          aria-selected={on}
          aria-disabled={o.disabled || undefined}
          onClick={() => pick(o)}
          onKeyDown={(e) => onListKey(e, idx)}
          className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition focus:outline-none ${
            o.disabled ? "opacity-40 cursor-not-allowed" : on ? "bg-[#EEF1FF] text-[#001DF3] font-semibold" : "text-[#101828] hover:bg-[#F3F5FA] focus:bg-[#F3F5FA]"
          }`}
        >
          {ic && <Ms name={ic} fill={on} className={`text-[20px] ${on ? "text-[#001DF3]" : "text-slate-400"}`} />}
          <span className="flex-1 min-w-0 truncate">{o.label}</span>
          <Ms name="check" className={`text-[18px] text-[#001DF3] ${on ? "" : "invisible"}`} />
        </button>
      </li>
    );
  });

  const panel = open && pos && (wide ? (
    <ul
      ref={menu}
      role="listbox"
      aria-label={ariaLabel}
      style={{ position: "fixed", left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxH }}
      className="z-[90] overflow-auto rounded-2xl bg-white p-1.5 ring-1 ring-slate-200/80 shadow-[0_24px_60px_-20px_rgba(16,24,40,0.35)] motion-safe:animate-[hj-pop_0.16s_ease-out]"
    >
      {list}
    </ul>
  ) : (
    <div className="fixed inset-0 z-[90]" role="presentation">
      <div className="absolute inset-0 bg-[#050817]/50 backdrop-blur-[2px] motion-safe:animate-[hj-fade_0.2s_ease-out]" onClick={() => setOpen(false)} aria-hidden="true" />
      <div
        ref={menu}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel || "Pilih"}
        className="absolute inset-x-0 bottom-0 rounded-t-[28px] bg-white pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-20px_50px_-20px_rgba(16,24,40,0.4)] motion-safe:animate-[hj-sheet_0.28s_cubic-bezier(0.2,0.8,0.2,1)]"
      >
        <div className="flex justify-center pt-3" aria-hidden="true"><span className="w-10 h-1 rounded-full bg-slate-200" /></div>
        <div className="flex items-center justify-between px-5 pt-3 pb-2">
          <p className="text-[16px] font-semibold text-[#101828]">{ariaLabel || "Pilih salah satu"}</p>
          <button type="button" onClick={() => setOpen(false)} aria-label="Tutup" className="w-9 h-9 rounded-full bg-[#F3F5FA] inline-flex items-center justify-center text-slate-500">
            <Ms name="close" className="text-[20px]" />
          </button>
        </div>
        <ul role="listbox" aria-label={ariaLabel} className="max-h-[60vh] overflow-auto px-3">{list}</ul>
      </div>
    </div>
  ));

  return (
    <>
      <button
        ref={btn}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel ? `${ariaLabel}: ${current.label}` : undefined}
        data-testid={testid}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); setOpen(true); } }}
        className={`${className} inline-flex items-center gap-2 text-left cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${open ? (dark ? "" : "border-[#001DF3] ring-2 ring-[#001DF3]/15") : ""}`}
      >
        {triggerIcon && <Ms name={triggerIcon} className={`text-[19px] shrink-0 ${dark ? "text-[#8FA0FF]" : "text-[#001DF3]/80"}`} />}
        <span className="flex-1 min-w-0 truncate">{current.label}</span>
        <Ms name="expand_more" className={`text-[20px] shrink-0 opacity-50 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {name && <input type="hidden" name={name} value={val} />}
      {panel && createPortal(panel, document.body)}
    </>
  );
}

/* Ubah teks harga bebas ("500 jt", "1,5 M", "Rp 750.000.000") menjadi angka rupiah. */
export const parseRupiah = (s) => {
  const t = String(s || "").toLowerCase().replace(/rp|\s/g, "").replace(",", ".");
  const m = t.match(/^([\d.]+)(m|miliar|milyar|jt|juta|rb|ribu)?$/);
  if (!m) return null;
  const num = /^\d{1,3}(\.\d{3})+$/.test(m[1]) ? Number(m[1].replace(/\./g, "")) : Number(m[1]);
  if (!num || Number.isNaN(num)) return null;
  const u = m[2];
  let n = num;
  if (u === "m" || u === "miliar" || u === "milyar") n *= 1e9;
  else if (u === "jt" || u === "juta") n *= 1e6;
  else if (u === "rb" || u === "ribu") n *= 1e3;
  else if (n < 1000) n *= 1e6;
  return Math.round(n);
};

/* Ambil bilangan bulat pertama dari teks ("120 m²" -> 120). */
export const parseNumber = (s) => {
  const m = String(s || "").replace(",", ".").match(/\d+(\.\d+)?/);
  if (!m) return null;
  const n = Math.round(Number(m[0]));
  return n > 0 ? n : null;
};

/*
  Kolom isian dengan saran: kosong secara bawaan, pengguna bisa mengetik
  nilainya sendiri atau memilih dari daftar saran.
*/
export function HjCombo({
  id,
  icon,
  value,
  onChange,
  placeholder = "Ketik atau pilih",
  suggestions = [],
  format = (v) => String(v),
  parse = parseNumber,
  className = "",
  "aria-label": ariaLabel,
}) {
  const cur = value === undefined || value === null ? "" : String(value);
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [pos, setPos] = useState(null);
  const box = useRef(null);
  const input = useRef(null);
  const skip = useRef(false);

  const emit = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    if (s === cur) return;
    const target = { value: s, id };
    onChange && onChange({ target, currentTarget: target, preventDefault() {}, stopPropagation() {} });
  };

  const place = () => {
    if (!box.current) return;
    const r = box.current.getBoundingClientRect();
    const w = Math.max(r.width, 200);
    const below = window.innerHeight - r.bottom;
    const up = below < 260 && r.top > below;
    const left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
    setPos(up ? { left, width: w, bottom: window.innerHeight - r.top + 8, maxH: Math.min(300, r.top - 16) } : { left, width: w, top: r.bottom + 8, maxH: Math.min(300, below - 16) });
  };

  useEffect(() => {
    if (!editing) return undefined;
    place();
    const reflow = () => place();
    window.addEventListener("resize", reflow);
    window.addEventListener("scroll", reflow, true);
    return () => {
      window.removeEventListener("resize", reflow);
      window.removeEventListener("scroll", reflow, true);
    };
  }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => {
    setText(cur ? format(cur) : "");
    setEditing(true);
  };
  const finish = () => {
    if (skip.current) { skip.current = false; setEditing(false); return; }
    const t = text.trim();
    if (!t) emit("");
    else {
      const v = parse(t);
      if (v !== null) emit(v);
    }
    setEditing(false);
  };
  const pick = (v) => {
    skip.current = true;
    emit(v);
    input.current && input.current.blur();
  };

  const typed = editing && text.trim() ? parse(text.trim()) : null;
  const typedIsNew = typed !== null && !suggestions.some((s) => String(s) === String(typed));

  const row = (v, label, ic, on, key) => (
    <li key={key} role="presentation">
      <button
        type="button"
        role="option"
        aria-selected={on}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => pick(v)}
        className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] transition ${on ? "bg-[#EEF1FF] text-[#001DF3] font-semibold" : "text-[#101828] hover:bg-[#F3F5FA]"}`}
      >
        {ic && <Ms name={ic} fill={on} className={`text-[20px] ${on ? "text-[#001DF3]" : "text-slate-400"}`} />}
        <span className="flex-1 min-w-0 truncate">{label}</span>
        <Ms name="check" className={`text-[18px] text-[#001DF3] ${on ? "" : "invisible"}`} />
      </button>
    </li>
  );

  const panel = editing && pos && (suggestions.length > 0 || typedIsNew) && (
    <ul
      role="listbox"
      aria-label={ariaLabel}
      onMouseDown={(e) => e.preventDefault()}
      style={{ position: "fixed", left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxH }}
      className="z-[90] overflow-auto rounded-2xl bg-white p-1.5 ring-1 ring-slate-200/80 shadow-[0_24px_60px_-20px_rgba(16,24,40,0.35)] motion-safe:animate-[hj-pop_0.16s_ease-out]"
    >
      {typedIsNew && row(typed, `Pakai ${format(typed)}`, "edit", false, "typed")}
      {suggestions.map((s) => row(s, format(s), icon, String(s) === cur, String(s)))}
    </ul>
  );

  return (
    <>
      <div
        ref={box}
        onClick={() => input.current && input.current.focus()}
        className={`${className} flex items-center gap-2 cursor-text ${editing ? "border-[#001DF3] ring-2 ring-[#001DF3]/15" : ""}`}
      >
        {icon && <Ms name={icon} className="text-[19px] shrink-0 text-[#001DF3]/80" />}
        <input
          ref={input}
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          role="combobox"
          aria-expanded={editing}
          aria-autocomplete="list"
          aria-label={ariaLabel}
          placeholder={placeholder}
          value={editing ? text : cur ? format(cur) : ""}
          onFocus={start}
          onChange={(e) => setText(e.target.value)}
          onBlur={finish}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); input.current.blur(); }
            if (e.key === "Escape") { skip.current = true; input.current.blur(); }
          }}
          className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-slate-400 placeholder:font-normal"
        />
        {cur && !editing ? (
          <button
            type="button"
            aria-label={`Kosongkan ${ariaLabel || ""}`.trim()}
            onClick={(e) => { e.stopPropagation(); emit(""); }}
            className="shrink-0 w-6 h-6 -mr-1 rounded-full inline-flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <Ms name="close" className="text-[16px]" />
          </button>
        ) : (
          <Ms name="expand_more" className={`text-[20px] shrink-0 opacity-50 transition-transform duration-200 ${editing ? "rotate-180" : ""}`} />
        )}
      </div>
      {panel && createPortal(panel, document.body)}
    </>
  );
}