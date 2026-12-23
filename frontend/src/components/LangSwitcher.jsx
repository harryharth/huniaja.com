import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";

/**
 * Pilihan bahasa memakai Google Translate (otomatis, seluruh isi halaman).
 * Bahasa disimpan di cookie "googtrans" milik Google; ganti bahasa = set
 * cookie lalu muat ulang halaman. Bahasa Indonesia = hapus cookie.
 */
export const SITE_LANGS = [
  { code: "id", short: "ID", label: "Bahasa Indonesia" },
  { code: "en", short: "EN", label: "English (US)" },
  { code: "zh-CN", short: "中文", label: "中文 (简体)" },
  { code: "ar", short: "عربي", label: "العربية" },
];

function readLang() {
  if (typeof document === "undefined") return "id";
  const m = document.cookie.match(/(?:^|;\s*)googtrans=\/[^/]*\/([^;]+)/);
  const code = m ? decodeURIComponent(m[1]) : "id";
  return SITE_LANGS.some((l) => l.code === code) ? code : "id";
}

function writeLang(code) {
  const host = window.location.hostname;
  const parts = host.split(".");
  const root = parts.length > 1 ? "." + parts.slice(-2).join(".") : "";
  const domains = ["", `; domain=${host}`, root ? `; domain=${root}` : ""];
  domains.forEach((d) => {
    document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d}`;
  });
  if (code !== "id") {
    const v = `/id/${code}`;
    document.cookie = `googtrans=${v}; path=/`;
    if (root) document.cookie = `googtrans=${v}; path=/; domain=${root}`;
  }
}

let loaded = false;
export function loadGoogleTranslate() {
  if (loaded || typeof window === "undefined") return;
  if (readLang() === "id") return;
  loaded = true;
  patchDomForTranslate();
  let holder = document.getElementById("google_translate_element");
  if (!holder) {
    holder = document.createElement("div");
    holder.id = "google_translate_element";
    holder.style.display = "none";
    document.body.appendChild(holder);
  }
  window.googleTranslateInit = () => {
    // eslint-disable-next-line no-new
    new window.google.translate.TranslateElement(
      { pageLanguage: "id", includedLanguages: "en,zh-CN,ar", autoDisplay: false },
      "google_translate_element"
    );
  };
  const s = document.createElement("script");
  s.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateInit";
  s.async = true;
  document.body.appendChild(s);
}

/** Google Translate mengganti teks di halaman; React kadang gagal menghapus
 *  node yang sudah diganti. Tambalan standar ini mencegah halaman error. */
function patchDomForTranslate() {
  if (typeof Node !== "function" || Node.prototype.__huniajaPatched) return;
  Node.prototype.__huniajaPatched = true;
  const removeChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function (child) {
    if (child.parentNode !== this) return child;
    return removeChild.apply(this, arguments);
  };
  const insertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function (newNode, ref) {
    if (ref && ref.parentNode !== this) return newNode;
    return insertBefore.apply(this, arguments);
  };
}

export default function LangSwitcher({ className = "", dark = false }) {
  const [open, setOpen] = useState(false);
  const [lang] = useState(readLang);
  const box = useRef(null);
  const current = SITE_LANGS.find((l) => l.code === lang) || SITE_LANGS[0];

  useEffect(() => {
    loadGoogleTranslate();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (box.current && !box.current.contains(e.target)) setOpen(false);
    };
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const choose = (code) => {
    setOpen(false);
    if (code === lang) return;
    writeLang(code);
    window.location.reload();
  };

  return (
    <div ref={box} className={`relative notranslate ${className}`} translate="no">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Pilih bahasa"
        className={
          dark
            ? "h-10 md:h-11 px-3 rounded-full border-2 border-white/80 text-white text-sm font-bold inline-flex items-center gap-1.5 hover:bg-white hover:text-[#001DF3] transition"
            : "h-9 pl-3 pr-2.5 rounded-full border border-slate-200 bg-white text-[#101828] text-[13px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.04] transition"
        }
      >
        <Globe className={dark ? "w-4 h-4" : "w-3.5 h-3.5 text-[#001DF3]"} />
        <span>{current.short}</span>
        {!dark && <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition ${open ? "rotate-180" : ""}`} aria-hidden="true" />}
      </button>
      {open && (
        <ul
          role="listbox"
          className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg z-[60]"
        >
          {SITE_LANGS.map((l) => (
            <li key={l.code}>
              <button
                type="button"
                role="option"
                aria-selected={l.code === lang}
                onClick={() => choose(l.code)}
                className={`w-full px-3.5 py-2.5 text-left text-sm flex items-center gap-2 hover:bg-slate-50 ${
                  l.code === lang ? "font-bold text-[#001DF3]" : "text-slate-700"
                }`}
              >
                <span className="flex-1" dir={l.code === "ar" ? "rtl" : undefined}>{l.label}</span>
                {l.code === lang && <Check className="w-4 h-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
