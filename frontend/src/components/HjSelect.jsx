import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/*
  Pengganti <select> bawaan browser dengan tampilan Huniaja.
  Dipakai persis seperti <select>: isi <option>/<optgroup> tetap sama,
  onChange menerima objek mirip event ({ target: { value, name } }).
  Tambahan: icon (ikon Material Symbols Rounded) untuk kolom dan pilihan.
*/

export const Ms = ({ name, fill = false, className = "" }) => (
  <span className={`ms ${fill ? "ms-fill" : ""} ${className}`} aria-hidden="true">{name}</span>
);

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
    const ic = o.icon || optionIcon || icon;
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
        {icon && <Ms name={icon} className={`text-[19px] shrink-0 ${dark ? "text-[#8FA0FF]" : "text-[#001DF3]/80"}`} />}
        <span className="flex-1 min-w-0 truncate">{current.label}</span>
        <Ms name="expand_more" className={`text-[20px] shrink-0 opacity-50 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {name && <input type="hidden" name={name} value={val} />}
      {panel && createPortal(panel, document.body)}
    </>
  );
}
