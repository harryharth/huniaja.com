import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Camera, ImagePlus, Eye, Sparkles, Database, HelpCircle, ExternalLink, MessageSquare, Bookmark, BookmarkCheck, Trash2,
  RotateCcw, ScanSearch, AlertTriangle, Sun, Maximize, Home, EyeOff, Layers, Car, Fence, BrickWall, DoorOpen, Trees,
  Palette, Building2, MapPin, Lock, Check, ChevronRight, Clock, X,
} from "lucide-react";
import { userApi, errText, fileUrl, fmtDateTime, fmtDate } from "../../lib/market";
import { Badge, Button, Empty, Loading, PageHeader, Panel, Field, TextInput, TextArea, Select, Toggle, useNotify } from "../../pages/admin/dashboard/ui";

/* Huniaja Property Lens, tahap 1. Hanya di dashboard (wajib login), tidak ada menu publik.
   Pengguna: unggah atau potret bangunan -> laporan A (analisis foto) dan B (listing Huniaja yang mirip).
   Admin: Property Lens Monitoring (status fitur, sakelar AI, batas, daftar permintaan). */

const ROLE_DESC = {
  buyer: "Potret rumah yang Anda suka, lalu temukan listing di Huniaja dengan desain yang mirip.",
  agent: "Kenali karakter bangunan dari foto dan temukan listing Huniaja yang mirip untuk calon pembeli Anda.",
  developer: "Bandingkan desain bangunan dari foto dengan proyek dan listing lain yang tayang di Huniaja.",
};
const TIPS = [
  { Icon: Home, text: "Tampak depan bangunan secara utuh" },
  { Icon: Sun, text: "Siang hari, tidak buram" },
  { Icon: Maximize, text: "Satu bangunan per foto" },
  { Icon: EyeOff, text: "Tanpa orang dan plat nomor" },
];
const STEPS = ["Foto", "Analisis", "Listing mirip"];
const SCAN_TEXT = ["Membaca bentuk bangunan...", "Mengenali atap, fasad, dan lantai...", "Mencari listing Huniaja yang mirip...", "Menyusun laporan..."];
// Four kinds of information, always the same colour and icon.
const KIND = {
  seen: { label: "Terlihat di foto", Icon: Eye, chip: "bg-[#001DF3]/[0.08] text-[#001DF3]", dot: "bg-[#001DF3]" },
  ai: { label: "Perkiraan AI", Icon: Sparkles, chip: "bg-amber-100 text-amber-800", dot: "bg-amber-500" },
  db: { label: "Dari database Huniaja", Icon: Database, chip: "bg-[#00B512]/10 text-[#007A0C]", dot: "bg-[#00B512]" },
  unknown: { label: "Belum diketahui", Icon: HelpCircle, chip: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
};
const FEATURE_ICONS = [
  [/lantai|tingkat/, Layers], [/atap|genteng/, Home], [/fasad|dinding|material/, BrickWall], [/carport|garasi|parkir/, Car],
  [/pagar/, Fence], [/jendela|pintu|teras|balkon/, DoorOpen], [/taman|pohon|hijau|lingkungan/, Trees],
  [/gaya|arsitektur|warna/, Palette], [/jenis|tipe|bangunan/, Building2],
];
const featureIcon = (label) => (FEATURE_ICONS.find(([re]) => re.test(String(label).toLowerCase())) || [null, Eye])[1];
const CONF = { rendah: 1, sedang: 2, tinggi: 3 };
const catLabel = (s) => String(s || "").replace(/[-_]+/g, " ").replace(/^\w/, (c) => c.toUpperCase());
const CSS = `@keyframes hjLensScan{0%{top:8%}50%{top:88%}100%{top:8%}}
.hj-lens-scan{animation:hjLensScan 2.6s ease-in-out infinite}
@keyframes hjLensPulse{0%,100%{opacity:.55}50%{opacity:1}}
.hj-lens-pulse{animation:hjLensPulse 1.6s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.hj-lens-scan,.hj-lens-pulse{animation:none}}`;

// Re-encode the photo in the browser: max 1600 px, JPEG. This also removes EXIF data such as GPS location.
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, fail) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => fail(new Error("decode"));
      i.src = url;
    });
    const max = 1600;
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
    if (!blob) throw new Error("encode");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Corner brackets of a camera viewfinder.
function Frame({ light }) {
  const c = light ? "border-white" : "border-[#001DF3]";
  const base = `absolute w-7 h-7 md:w-9 md:h-9 ${c}`;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-3 md:inset-4">
      <span className={`${base} left-0 top-0 border-l-[3px] border-t-[3px] rounded-tl-[14px]`} />
      <span className={`${base} right-0 top-0 border-r-[3px] border-t-[3px] rounded-tr-[14px]`} />
      <span className={`${base} left-0 bottom-0 border-l-[3px] border-b-[3px] rounded-bl-[14px]`} />
      <span className={`${base} right-0 bottom-0 border-r-[3px] border-b-[3px] rounded-br-[14px]`} />
    </div>
  );
}
const ScanLine = () => (
  <span aria-hidden="true" className="hj-lens-scan absolute inset-x-3 md:inset-x-4 h-[3px] rounded-full bg-[#7CF08A] shadow-[0_0_18px_4px_rgba(0,181,18,0.55)]" />
);

function Steps({ stage, dark }) {
  return (
    <ol className="grid grid-cols-3 gap-1.5 sm:flex sm:items-center sm:gap-2 sm:flex-wrap">
      {STEPS.map((s, i) => {
        const done = stage > i + 1;
        const on = stage === i + 1;
        const tone = dark
          ? done || on ? "bg-white text-[#001DF3]" : "bg-white/15 text-white/85"
          : done ? "bg-[#00B512]/10 text-[#007A0C]" : on ? "bg-[#001DF3] text-white" : "bg-slate-100 text-slate-500";
        return (
          <React.Fragment key={s}>
            {i > 0 && <ChevronRight aria-hidden="true" className={`hidden sm:block w-3.5 h-3.5 ${dark ? "text-white/60" : "text-slate-300"}`} />}
            <li className={`inline-flex items-center justify-center sm:justify-start gap-1 sm:gap-1.5 h-8 pl-1 pr-2 sm:pl-1.5 sm:pr-3 rounded-full text-[11px] sm:text-[12.5px] font-bold whitespace-nowrap ${tone}`} aria-current={on ? "step" : undefined}>
              <span className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[11px] ${dark ? (done || on ? "bg-[#001DF3] text-white" : "bg-white/20") : done ? "bg-[#00B512] text-white" : on ? "bg-white/20" : "bg-white text-slate-500"}`}>
                {done ? <Check className="w-3 h-3" /> : i + 1}
              </span>
              {s}
            </li>
          </React.Fragment>
        );
      })}
    </ol>
  );
}

// Small illustration: a house drawn in lines inside a viewfinder, with a moving scan line.
function HeroArt() {
  return (
    <div aria-hidden="true" className="relative w-[230px] h-[190px] rounded-[26px] bg-white/10 ring-1 ring-white/25 overflow-hidden">
      <svg viewBox="0 0 230 190" className="absolute inset-0 w-full h-full" fill="none" stroke="white" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round">
        <path d="M44 92 L115 40 L186 92" opacity=".95" />
        <path d="M58 82 V152 H172 V82" opacity=".95" />
        <path d="M58 116 H172" opacity=".5" />
        <rect x="72" y="90" width="24" height="18" rx="3" opacity=".8" />
        <rect x="134" y="90" width="24" height="18" rx="3" opacity=".8" />
        <rect x="102" y="124" width="26" height="28" rx="3" opacity=".9" />
        <rect x="134" y="124" width="24" height="16" rx="3" opacity=".8" />
        <path d="M28 152 H202" opacity=".45" />
      </svg>
      <Frame light />
      <ScanLine />
      <span className="absolute left-3 bottom-3 inline-flex items-center gap-1 h-6 px-2 rounded-full bg-white text-[#001DF3] text-[11px] font-bold shadow">
        <Layers className="w-3 h-3" /> 2 lantai
      </span>
      <span className="absolute right-3 top-3 inline-flex items-center gap-1 h-6 px-2 rounded-full bg-[#00B512] text-white text-[11px] font-bold shadow">
        <Check className="w-3 h-3" /> Listing mirip
      </span>
    </div>
  );
}

function Hero({ st, stage }) {
  return (
    <section className="relative overflow-hidden rounded-[26px] bg-[#001DF3] text-white px-4 py-5 sm:px-5 sm:py-6 md:px-8 md:py-8">
      <div aria-hidden="true" className="absolute -right-20 -top-24 w-80 h-80 rounded-full bg-white/10" />
      <div aria-hidden="true" className="absolute left-[38%] -bottom-40 w-80 h-80 rounded-full bg-white/[0.06]" />
      <div className="relative flex items-center justify-between gap-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-[#FFD84D] text-[#101828] text-[12px] font-bold">
              <ScanSearch className="w-3.5 h-3.5" /> Property Lens
            </span>
            <span className="inline-flex items-center h-7 px-3 rounded-full bg-white/15 text-white text-[12px] font-semibold">{st.status_label}</span>
          </div>
          <h1 className="mt-3 text-[26px] md:text-[36px] leading-[1.08] font-extrabold tracking-[-0.03em]">{st.menu_label}</h1>
          <p className="mt-2 text-[13.5px] md:text-[15px] text-white/85 max-w-xl">{ROLE_DESC[st.role] || ROLE_DESC.buyer}</p>
          <div className="mt-4"><Steps stage={stage} dark /></div>
        </div>
        <div className="hidden md:block shrink-0"><HeroArt /></div>
      </div>
    </section>
  );
}

function PhotoStage({ preview, busy, scanIdx, onPick, onCamera, onDrop, onClear }) {
  const [drag, setDrag] = useState(false);
  const dropProps = {
    onDragOver: (e) => { e.preventDefault(); setDrag(true); },
    onDragLeave: () => setDrag(false),
    onDrop: (e) => { e.preventDefault(); setDrag(false); onDrop(e.dataTransfer.files && e.dataTransfer.files[0]); },
  };
  if (!preview) {
    return (
      <div {...dropProps} className={`relative rounded-[22px] border-2 border-dashed transition-colors ${drag ? "border-[#001DF3] bg-[#001DF3]/[0.06]" : "border-[#001DF3]/25 bg-[#F5F7FF]"} min-h-[300px] md:min-h-[360px] flex flex-col items-center justify-center text-center px-6 py-10`}>
        <Frame />
        <span className="w-16 h-16 rounded-[20px] bg-white shadow-[0_12px_24px_-12px_rgba(0,29,243,0.5)] flex items-center justify-center">
          <Camera className="w-8 h-8 text-[#001DF3]" />
        </span>
        <p className="mt-4 text-[17px] font-extrabold text-[#101828]">Foto rumah yang ingin dicari</p>
        <p className="mt-1 text-[13px] text-slate-500 max-w-xs">Ambil foto langsung atau pilih dari galeri. Di komputer, tarik foto ke sini.</p>
        <div className="mt-5 flex flex-col sm:flex-row gap-2.5 w-full sm:w-auto">
          <button type="button" onClick={onCamera} className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-[#001DF3] text-white text-[15px] font-bold shadow-[0_10px_22px_-10px_rgba(0,29,243,0.8)] hover:bg-[#0017C4]">
            <Camera className="w-5 h-5" /> Ambil dengan kamera
          </button>
          <button type="button" onClick={onPick} className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-white border border-slate-300 text-slate-700 text-[15px] font-bold hover:border-[#001DF3] hover:text-[#001DF3]">
            <ImagePlus className="w-5 h-5" /> Pilih dari galeri
          </button>
        </div>
        <p className="mt-3 text-[11.5px] text-slate-400">JPG, JPEG, PNG, atau WEBP</p>
      </div>
    );
  }
  return (
    <div {...dropProps} className="relative rounded-[22px] overflow-hidden bg-[#0A1033] aspect-[4/3]">
      <img src={preview} alt="Foto yang akan dianalisis" className="absolute inset-0 w-full h-full object-cover" />
      {busy ? (
        <>
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0A1033]/85 via-[#001DF3]/25 to-[#001DF3]/10" />
          <Frame light />
          <ScanLine />
          <div className="absolute inset-x-0 bottom-0 px-7 pb-9 md:px-9 md:pb-11" role="status" aria-live="polite">
            <p className="hj-lens-pulse text-white text-[15px] font-bold">{SCAN_TEXT[scanIdx % SCAN_TEXT.length]}</p>
            <div className="mt-2 h-1.5 rounded-full bg-white/20 overflow-hidden">
              <div className="h-full bg-[#7CF08A] transition-[width] duration-700" style={{ width: `${Math.min(92, 22 + scanIdx * 22)}%` }} />
            </div>
            <p className="mt-1.5 text-[12px] text-white/70">Biasanya 10 sampai 30 detik. Jangan tutup halaman ini.</p>
          </div>
        </>
      ) : (
        <>
          <Frame light />
          <div className="absolute inset-x-0 bottom-0 p-3 flex flex-wrap gap-2 justify-end bg-gradient-to-t from-black/55 to-transparent">
            <button type="button" onClick={onCamera} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white/90 text-[#101828] text-[13px] font-bold"><Camera className="w-4 h-4" /> Foto ulang</button>
            <button type="button" onClick={onPick} className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-white/90 text-[#101828] text-[13px] font-bold"><ImagePlus className="w-4 h-4" /> Ganti</button>
            <button type="button" onClick={onClear} aria-label="Hapus foto" className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/90 text-[#101828]"><X className="w-4 h-4" /></button>
          </div>
        </>
      )}
    </div>
  );
}

function QuotaMeter({ limit }) {
  const per = (limit && limit.per_day) || 0;
  const left = (limit && limit.left) || 0;
  return (
    <div>
      <div className="flex items-center justify-between text-[12.5px]">
        <span className="text-slate-500">Sisa kuota hari ini</span>
        <span className="font-bold text-[#101828] tabular-nums">{left} / {per}</span>
      </div>
      <div className="mt-1.5 flex gap-1" aria-hidden="true">
        {Array.from({ length: Math.min(per, 10) }).map((_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < left ? "bg-[#001DF3]" : "bg-slate-200"}`} />
        ))}
      </div>
    </div>
  );
}

function Notice({ tone = "amber", Icon = AlertTriangle, title, children, action }) {
  const t = tone === "red" ? "bg-red-50 border-red-200 text-red-900" : "bg-amber-50 border-amber-200 text-amber-900";
  return (
    <div role={tone === "red" ? "alert" : undefined} className={`rounded-[18px] border p-4 flex gap-3 ${t}`}>
      <Icon className="w-5 h-5 shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold text-[14px]">{title}</p>}
        <div className="text-[13.5px]">{children}</div>
        {action && <div className="mt-2.5">{action}</div>}
      </div>
    </div>
  );
}

function KindTitle({ kind, title, note, count }) {
  const k = KIND[kind];
  return (
    <div className="flex items-start gap-3">
      <span className={`w-9 h-9 rounded-[12px] flex items-center justify-center shrink-0 ${k.chip}`}><k.Icon className="w-[18px] h-[18px]" /></span>
      <div className="min-w-0">
        <h3 className="font-extrabold text-[16px] text-[#101828] leading-tight">
          {title || k.label}{count != null && <span className="ml-1.5 text-slate-400 font-bold">{count}</span>}
        </h3>
        {note && <p className="mt-0.5 text-[12.5px] text-slate-500">{note}</p>}
      </div>
    </div>
  );
}

function MatchCard({ m }) {
  const strong = m.similarity >= 75;
  return (
    <article className="group relative h-full flex flex-col rounded-[18px] bg-white ring-1 ring-slate-200 overflow-hidden shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_-28px_rgba(16,24,40,0.4)]">
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        {m.image && <img src={fileUrl(m.image)} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]" />}
        <div className="absolute left-2 top-2 flex items-center gap-1">
          <span className={`h-[23px] inline-flex items-center gap-1 rounded-full px-2 text-[11.5px] font-bold leading-none shadow-sm ${strong ? "bg-[#00B512] text-white" : "bg-white/90 text-[#001DF3]"}`}>
            <ScanSearch className="w-3 h-3" /> Mirip {m.similarity}%
          </span>
        </div>
      </div>
      <div className="flex-1 flex flex-col px-3.5 pt-3 pb-3.5">
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-[0.04em]">Harga listing</p>
        <p className="leading-none whitespace-nowrap overflow-hidden text-ellipsis">
          <span className="text-[18px] sm:text-[19px] font-extrabold text-[#001DF3] tabular-nums tracking-[-0.02em]">{m.price_label || "Belum dicantumkan"}</span>
        </p>
        <h4 className="mt-1.5 text-[15px] font-bold text-[#101828] leading-tight line-clamp-1">{m.title}</h4>
        <p className="mt-0.5 text-[12px] leading-tight text-slate-500 flex items-center gap-1 min-w-0">
          <MapPin className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{m.location || "-"}</span>
        </p>
        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[11.5px]">
            <span className="font-semibold text-[#344054]">{m.similarity_label}</span>
            <span className="text-slate-400 tabular-nums">{m.similarity}%</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
            <div className={`h-full rounded-full ${strong ? "bg-[#00B512]" : "bg-[#001DF3]"}`} style={{ width: `${m.similarity}%` }} />
          </div>
        </div>
        {m.reason && <p className="mt-2 text-[12px] text-slate-500 line-clamp-2">{m.reason}</p>}
        <ul className="mt-2 space-y-0.5 text-[11.5px] text-slate-500">
          <li className="flex items-center gap-1"><Building2 className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{m.source_label}</span></li>
          <li className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{m.status_label}{m.updated_at ? ` · diperbarui ${fmtDate(m.updated_at)}` : ""}</span></li>
        </ul>
        <div className="mt-auto pt-3 grid grid-cols-2 gap-2">
          <Link to={m.url} className="inline-flex items-center justify-center gap-1.5 h-10 rounded-full bg-[#001DF3] text-white text-[13px] font-bold hover:bg-[#0017C4]">
            <ExternalLink className="w-4 h-4" /> Buka listing
          </Link>
          <Link to={`${m.url}#minta-info`} className="inline-flex items-center justify-center gap-1.5 h-10 rounded-full border border-slate-300 text-slate-700 text-[13px] font-bold bg-white hover:border-[#001DF3] hover:text-[#001DF3]">
            <MessageSquare className="w-4 h-4" /> Minta info
          </Link>
        </div>
      </div>
    </article>
  );
}

function Report({ row, photo, onSave, onDelete, onNew, busy }) {
  const r = row.report;
  if (!r) return <Notice tone="red" title="Hasil belum tersedia">{row.error || "Analisis ini gagal. Coba lagi dengan foto lain."}</Notice>;
  const actions = (
    <>
      {row.saved ? (
        <span className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-full bg-[#00B512]/10 text-[#007A0C] text-[14px] font-bold"><BookmarkCheck className="w-4 h-4" /> Tersimpan</span>
      ) : (
        <Button variant="outline" icon={Bookmark} loading={busy === "save"} onClick={onSave}>Simpan<span className="hidden sm:inline">&nbsp;hasil</span></Button>
      )}
      <Button variant="danger" icon={Trash2} loading={busy === "del"} onClick={onDelete}>Hapus</Button>
      <Button icon={Camera} onClick={onNew}>Foto lain</Button>
    </>
  );
  return (
    <div className="space-y-5">
      {/* Result card: photo beside the summary and building features */}
      <section className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_24px_-18px_rgba(16,24,40,0.35)] overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="relative bg-[#0A1033] aspect-[4/3] md:aspect-auto md:min-h-[320px]">
            {photo ? <img src={photo} alt="Foto yang dianalisis" className="absolute inset-0 w-full h-full object-cover" /> : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white/70 text-[13px] gap-2">
                <Lock className="w-6 h-6" /> Foto sudah dihapus
              </div>
            )}
            <Frame light />
            <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-white text-[#101828] text-[12px] font-bold shadow">
              <Check className="w-3.5 h-3.5 text-[#00B512]" /> Analisis selesai
            </span>
          </div>
          <div className="min-w-0 p-5 md:p-6 flex flex-col">
            <p className="text-[12.5px] text-slate-500">{fmtDateTime(row.created_at)}{row.kawasan ? ` · Kawasan ${row.kawasan}` : ""}</p>
            <h2 className="mt-1 text-[21px] md:text-[24px] font-extrabold text-[#101828] leading-tight tracking-[-0.02em]">Laporan Property Lens</h2>
            {r.summary && <p className="mt-2 text-[15px] text-slate-700 leading-relaxed">{r.summary}</p>}
            {!r.photo_ok && (
              <div className="mt-3"><Notice title="Foto kurang jelas">{r.photo_issue || "Hasil bisa kurang tepat."} Coba foto lain dengan petunjuk di atas.</Notice></div>
            )}
            {r.seen.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2 min-w-0">
                {r.seen.slice(0, 6).map((x, i) => {
                  const Icon = featureIcon(x.label);
                  return (
                    <li key={i} className="inline-flex items-center gap-1.5 h-8 pl-2 pr-3 rounded-full bg-[#001DF3]/[0.07] text-[#001DF3] text-[12.5px] font-semibold max-w-full">
                      <Icon className="w-4 h-4 shrink-0" /><span className="truncate">{x.value}</span>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-slate-500">
              {Object.values(KIND).map((k) => (
                <span key={k.label} className="inline-flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${k.dot}`} />{k.label}</span>
              ))}
            </div>
            {r.people_or_plates && <p className="mt-3 text-[12px] text-slate-500 flex gap-1.5"><EyeOff className="w-4 h-4 shrink-0" /> Foto memperlihatkan orang atau plat nomor, jadi foto langsung dihapus setelah dianalisis.</p>}
            <div className="hidden md:flex mt-auto pt-5 flex-wrap gap-2">{actions}</div>
          </div>
        </div>
      </section>

      {/* A. Photo analysis */}
      <div className="flex items-center gap-2 pt-1">
        <span className="w-7 h-7 rounded-full bg-[#101828] text-white text-[13px] font-extrabold flex items-center justify-center">A</span>
        <h2 className="text-[18px] font-extrabold text-[#101828]">Analisis foto</h2>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <section className="bg-white rounded-[20px] border border-slate-200/80 p-5">
          <KindTitle kind="seen" note="Hanya hal yang tampak langsung di foto." />
          {r.seen.length ? (
            <ul className="mt-4 grid sm:grid-cols-2 gap-2.5">
              {r.seen.map((x, i) => {
                const Icon = featureIcon(x.label);
                return (
                  <li key={i} className="flex items-start gap-2.5 rounded-[14px] bg-[#F5F7FF] p-3">
                    <Icon className="w-[18px] h-[18px] text-[#001DF3] shrink-0 mt-0.5" />
                    <span className="min-w-0">
                      <span className="block text-[11.5px] font-semibold text-slate-500">{x.label}</span>
                      <span className="block text-[14px] text-[#101828] leading-snug">{x.value}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="mt-3 text-sm text-slate-500">-</p>}
        </section>
        <section className="bg-white rounded-[20px] border border-slate-200/80 p-5">
          <KindTitle kind="ai" note={r.estimates_note} />
          {r.estimates.length ? (
            <ul className="mt-4 space-y-2.5">
              {r.estimates.map((x, i) => (
                <li key={i} className="rounded-[14px] bg-amber-50/70 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block text-[11.5px] font-semibold text-amber-800/80">{x.label}</span>
                      <span className="block text-[14px] text-[#101828] leading-snug">{x.value}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="flex gap-0.5 justify-end" aria-hidden="true">
                        {[1, 2, 3].map((n) => <span key={n} className={`w-2.5 h-2.5 rounded-full ${n <= (CONF[x.confidence] || 1) ? "bg-amber-500" : "bg-amber-200"}`} />)}
                      </span>
                      <span className="block mt-1 text-[11px] font-semibold text-amber-800">Keyakinan {x.confidence}</span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-slate-600">{r.estimates_note}</p>}
        </section>
      </div>
      <section className="rounded-[20px] border border-slate-200 bg-slate-50 p-5">
        <KindTitle kind="unknown" note="Tidak bisa dipastikan dari foto. Cek langsung ke developer atau pemilik, dan lihat dokumen resminya." />
        <ul className="mt-4 flex flex-wrap gap-2 min-w-0">
          {r.unknown.map((x) => (
            <li key={x} className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-white border border-slate-200 text-[12.5px] text-slate-600">
              <Lock className="w-3.5 h-3.5 text-slate-400" /> {x}
            </li>
          ))}
        </ul>
      </section>

      {/* B. Similar listings */}
      <div className="flex items-center gap-2 pt-1">
        <span className="w-7 h-7 rounded-full bg-[#101828] text-white text-[13px] font-extrabold flex items-center justify-center">B</span>
        <h2 className="text-[18px] font-extrabold text-[#101828]">Listing Huniaja yang mirip</h2>
      </div>
      <section className="rounded-[20px] border border-[#00B512]/25 bg-[#00B512]/[0.035] p-4 md:p-5">
        <KindTitle kind="db" count={r.database.length} note={r.database_note} />
        {r.database.length ? (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 md:gap-4">
            {r.database.map((m) => <MatchCard key={m.id} m={m} />)}
          </div>
        ) : (
          <div className="mt-4 rounded-[16px] bg-white border border-dashed border-slate-300 p-6 text-center">
            <ScanSearch className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="mt-2 font-bold text-[#101828]">Belum ada listing yang cukup mirip</p>
            <p className="mt-1 text-[13px] text-slate-500">Coba tanpa kawasan atau dengan foto lain. {r.database_note}</p>
          </div>
        )}
      </section>
      <p className="text-[12px] text-slate-500 flex gap-1.5">
        <AlertTriangle className="w-4 h-4 shrink-0 text-slate-400" />
        Property Lens adalah alat bantu visual, bukan penilaian (appraisal), dan bukan bukti kepemilikan atau legalitas. Desain yang mirip tidak berarti rumah yang sama. Harga yang tampil adalah harga listing, bukan harga transaksi.
      </p>

      {/* Phone: actions stay above the bottom menu */}
      <div className="md:hidden sticky z-20 bottom-[calc(96px+env(safe-area-inset-bottom))] -mx-1">
        <div className="rounded-[20px] bg-white/95 backdrop-blur border border-slate-200 shadow-[0_12px_30px_-12px_rgba(16,24,40,0.35)] p-2.5 grid grid-cols-3 gap-2 [&>*]:w-full [&>*]:px-2">
          {actions}
        </div>
      </div>
    </div>
  );
}

function History({ items, onOpen }) {
  return (
    <section className="bg-white rounded-[20px] border border-slate-200/80 p-5">
      <h2 className="text-[16px] font-extrabold text-[#101828]">Hasil sebelumnya</h2>
      {items.length ? (
        <ul className="mt-2 divide-y divide-slate-100">
          {items.map((h) => (
            <li key={h.id}>
              <button type="button" disabled={!h.report} onClick={() => onOpen(h)} className="w-full py-3 flex items-center gap-3 text-left disabled:opacity-60 group">
                <span className={`w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0 ${h.status === "done" ? "bg-[#001DF3]/[0.08] text-[#001DF3]" : "bg-red-50 text-red-500"}`}>
                  {h.status === "done" ? <ScanSearch className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-slate-800 truncate">{h.kawasan || "Tanpa kawasan"}</span>
                  <span className="block text-[12px] text-slate-500">{fmtDateTime(h.created_at)}</span>
                </span>
                {h.saved ? <Badge tone="green">Tersimpan</Badge> : h.status === "done" ? <Badge tone="blue">Selesai</Badge> : <Badge tone="red">Gagal</Badge>}
                {h.report && <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#001DF3]" />}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-3 rounded-[16px] bg-slate-50 p-5 text-center">
          <ScanSearch className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="mt-2 text-[14px] font-bold text-[#101828]">Belum ada analisis</p>
          <p className="mt-0.5 text-[12.5px] text-slate-500">Hasil yang Anda simpan akan muncul di sini.</p>
        </div>
      )}
    </section>
  );
}

export function PropertyLens() {
  const notify = useNotify();
  const [st, setSt] = useState(null);
  const [history, setHistory] = useState([]);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [kawasan, setKawasan] = useState("");
  const [kategori, setKategori] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [row, setRow] = useState(null);
  const [rowPhoto, setRowPhoto] = useState("");
  const [scanIdx, setScanIdx] = useState(0);
  const pick = useRef(null);
  const cam = useRef(null);

  const load = useCallback(async () => {
    try {
      const { data } = await userApi.get("/lens/status");
      setSt(data);
      if (data && data.visible) setHistory((await userApi.get("/lens/requests")).data || []);
    } catch (e) {
      setSt({ visible: false, error: errText(e) });
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => {
    if (busy !== "run") return undefined;
    setScanIdx(0);
    const t = setInterval(() => setScanIdx((i) => Math.min(i + 1, SCAN_TEXT.length - 1)), 4000);
    return () => clearInterval(t);
  }, [busy]);

  const choose = (f) => {
    setErr("");
    if (!f) return;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return setErr("Gunakan foto JPG, JPEG, PNG, atau WEBP.");
    if (f.size > 20 * 1024 * 1024) return setErr("Foto terlalu besar (maksimal 20 MB sebelum diperkecil).");
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setRow(null);
  };
  const clear = () => { setFile(null); setPreview(""); setErr(""); };

  // Open an earlier result; its photo is private, so it is loaded with the user's session.
  const open = async (h) => {
    setRow(h);
    setRowPhoto("");
    window.scrollTo(0, 0);
    if (!h.has_photo) return;
    try {
      const res = await userApi.get(`/lens/requests/${h.id}/photo`, { responseType: "blob" });
      setRowPhoto(URL.createObjectURL(res.data));
    } catch (_) { /* photo expired or removed */ }
  };

  const run = async () => {
    setErr("");
    setBusy("run");
    try {
      let blob;
      try {
        blob = await shrink(file);
      } catch (_) {
        throw new Error("Foto tidak bisa dibaca. Gunakan JPG, PNG, atau WEBP.");
      }
      const fd = new FormData();
      fd.append("file", blob, "foto.jpg");
      const q = new URLSearchParams({ consent: "1", kawasan: kawasan.trim(), kategori });
      const { data } = await userApi.post(`/lens/analyze?${q.toString()}`, fd);
      setRow(data);
      setRowPhoto(preview);
      window.scrollTo(0, 0);
      load();
    } catch (e) {
      setErr(e.response ? errText(e, "Analisis gagal. Coba lagi.") : e.message);
      load();
    } finally {
      setBusy("");
    }
  };

  const save = async () => {
    setBusy("save");
    try {
      await userApi.post(`/lens/requests/${row.id}/save`);
      setRow({ ...row, saved: true });
      notify("Hasil disimpan");
      load();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const remove = async () => {
    if (!window.confirm("Hapus hasil ini beserta fotonya?")) return;
    setBusy("del");
    try {
      await userApi.delete(`/lens/requests/${row.id}`);
      setRow(null);
      notify("Hasil dihapus");
      load();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const reset = () => { setRow(null); setRowPhoto(""); clear(); window.scrollTo(0, 0); };

  if (!st) return <Loading />;
  if (!st.visible) {
    return <Panel><Empty title="Fitur belum tersedia" desc="Property Lens masih dalam pengujian internal dan belum dibuka untuk akun Anda." /></Panel>;
  }
  const left = st.limit ? st.limit.left : 0;
  const blocked = st.paused || !st.ai_ready || left <= 0;
  const can = file && consent && !blocked && !busy;
  const stage = row ? 3 : busy === "run" || file ? 2 : 1;
  const hint = !file ? "Pilih atau ambil foto dulu" : !consent ? "Centang persetujuan dulu" : "";
  const runButton = (cls = "") => (
    <Button className={`w-full h-12 text-[15px] ${cls}`} icon={ScanSearch} disabled={!can} loading={busy === "run"} onClick={run}>
      {busy === "run" ? "Menganalisis..." : "Analisis foto"}
    </Button>
  );

  return (
    <div className="space-y-5">
      <style>{CSS}</style>
      <Hero st={st} stage={stage} />

      {st.paused && <Notice title="Property Lens dihentikan sementara">Admin sedang menghentikan fitur ini. Hasil lama tetap bisa dibuka.</Notice>}
      {!st.paused && !st.ai_ready && <Notice title="Analisis AI belum aktif">Fitur masih dalam pengujian internal, jadi foto belum bisa dianalisis.</Notice>}
      {!st.paused && st.ai_ready && left <= 0 && <Notice title="Kuota hari ini sudah habis">Anda bisa menganalisis foto lagi besok.</Notice>}

      {row ? (
        <Report row={row} photo={rowPhoto} busy={busy} onSave={save} onDelete={remove} onNew={reset} />
      ) : (
        <>
          <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-5">
            <div className="space-y-4">
              <section className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_24px_-18px_rgba(16,24,40,0.35)] p-3 md:p-4">
                <PhotoStage
                  preview={preview}
                  busy={busy === "run"}
                  scanIdx={scanIdx}
                  onPick={() => pick.current && pick.current.click()}
                  onCamera={() => cam.current && cam.current.click()}
                  onDrop={choose}
                  onClear={clear}
                />
                <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { choose(e.target.files[0]); e.target.value = ""; }} />
                <input ref={cam} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={(e) => { choose(e.target.files[0]); e.target.value = ""; }} />
                <ul className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
                  {TIPS.map(({ Icon, text }) => (
                    <li key={text} className="flex items-center gap-2 rounded-[14px] bg-slate-50 px-3 py-2.5 text-[12.5px] text-slate-600 leading-tight">
                      <Icon className="w-[18px] h-[18px] text-[#001DF3] shrink-0" />{text}
                    </li>
                  ))}
                </ul>
              </section>
              {err && (
                <Notice tone="red" title="Analisis belum berhasil" action={file && <Button size="sm" variant="outline" icon={RotateCcw} onClick={run} disabled={!can}>Coba lagi</Button>}>
                  {err}
                </Notice>
              )}
            </div>

            <div className="space-y-5">
              <section className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_24px_-18px_rgba(16,24,40,0.35)] p-5">
                <h2 className="text-[16px] font-extrabold text-[#101828]">Cari di sekitar mana?</h2>
                <p className="text-[12.5px] text-slate-500">Opsional. Listing di kawasan ini dibandingkan lebih dulu.</p>
                <div className="mt-4 space-y-4">
                  <Field label="Kawasan">
                    <TextInput value={kawasan} onChange={setKawasan} maxLength={120} placeholder="Contoh: Tambun, Bekasi" />
                  </Field>
                  <Field label="Jenis properti">
                    <Select value={kategori} onChange={setKategori} options={[{ value: "", label: "Semua jenis" }, ...(st.categories || []).map((c) => ({ value: c.slug, label: catLabel(c.slug) }))]} />
                  </Field>
                  <label className={`flex gap-3 items-start rounded-[16px] border p-3.5 cursor-pointer transition-colors ${consent ? "border-[#001DF3]/40 bg-[#001DF3]/[0.04]" : "border-slate-200 bg-slate-50"}`}>
                    <input type="checkbox" className="mt-0.5 w-5 h-5 accent-[#001DF3] shrink-0" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    <span className="text-[12.5px] text-slate-600 leading-relaxed">
                      <span className="block text-[13.5px] font-bold text-[#101828] mb-0.5">Saya setuju foto ini diproses AI</span>
                      Foto dianalisis oleh AI (Claude dari Anthropic). Foto disimpan terenkripsi paling lama {st.retention_days} hari lalu dihapus otomatis, dan langsung dihapus bila memperlihatkan wajah atau plat nomor. Saya hanya mengunggah foto yang saya ambil sendiri atau boleh saya gunakan.
                    </span>
                  </label>
                  <div className="hidden md:block">{runButton()}</div>
                  {hint && !blocked && <p className="hidden md:block text-[12px] text-slate-500 text-center">{hint}</p>}
                  <QuotaMeter limit={st.limit} />
                </div>
              </section>
              <History items={history} onOpen={open} />
            </div>
          </div>

          {/* Phone: the main action stays above the bottom menu */}
          <div className="md:hidden sticky z-20 bottom-[calc(96px+env(safe-area-inset-bottom))]">
            <div className="rounded-[20px] bg-white/95 backdrop-blur border border-slate-200 shadow-[0_12px_30px_-12px_rgba(16,24,40,0.35)] p-2.5">
              {file ? runButton() : (
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <button type="button" onClick={() => cam.current && cam.current.click()} className="inline-flex items-center justify-center gap-2 h-12 rounded-full bg-[#001DF3] text-white text-[15px] font-bold">
                    <Camera className="w-5 h-5" /> Ambil foto
                  </button>
                  <button type="button" onClick={() => pick.current && pick.current.click()} aria-label="Pilih dari galeri" className="inline-flex items-center justify-center w-12 h-12 rounded-full border border-slate-300 text-slate-700 bg-white">
                    <ImagePlus className="w-5 h-5" />
                  </button>
                </div>
              )}
              {hint && file && !blocked && <p className="mt-1.5 text-[11.5px] text-slate-500 text-center">{hint}</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------- admin
const STATUS_TONE = { development: "slate", internal_testing: "amber", beta: "blue", active: "green", paused: "red" };
const usd = (n) => "US$ " + (Number(n) || 0).toFixed(4);

export function PropertyLensAdmin({ api, isSuper }) {
  const notify = useNotify();
  const [d, setD] = useState(null);
  const [form, setForm] = useState(null);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/admin/lens");
      setD(data);
      setForm({ ...data.settings, testers: (data.settings.testers || []).join("\n") });
      setErr("");
    } catch (e) {
      setErr(e.response && e.response.status === 404 ? "Server belum memuat modul Property Lens. Paket API api-lens1 belum diunggah." : errText(e));
    }
  }, [api]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const keys = ["status", "ai_enabled", "model", "testers", "daily_limit_user", "daily_limit_total", "monthly_budget_usd", "retention_days", "result_days", "max_candidates"];
      const body = Object.fromEntries(keys.map((k) => [k, form[k]]));
      for (const k of ["daily_limit_user", "daily_limit_total", "monthly_budget_usd", "retention_days", "result_days", "max_candidates"]) body[k] = Number(body[k]);
      await api.put("/admin/lens/settings", body);
      notify("Pengaturan Property Lens disimpan");
      load();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setSaving(false);
    }
  };

  if (err) return <div><PageHeader title="Property Lens Monitoring" /><Panel><p className="text-sm text-amber-800">{err}</p></Panel></div>;
  if (!d || !form) return <Loading />;
  const s = d.settings;
  const set = (k) => (v) => setForm({ ...form, [k]: v });
  const num = (k, label, hint) => (
    <Field label={label} hint={hint}><TextInput type="number" value={form[k]} onChange={set(k)} disabled={!isSuper} /></Field>
  );
  const statusLabel = (k) => (d.statuses.find((x) => x.key === k) || {}).label || k;

  return (
    <div className="space-y-5">
      <PageHeader title="Property Lens Monitoring" desc="Analisis foto properti untuk pembeli, mitra, dan developer yang sudah login. Tidak ada menu publik." actions={<Badge tone={STATUS_TONE[s.status]}>{statusLabel(s.status)}</Badge>} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ["Analisis AI", d.ai_ready ? "Aktif" : "Mati", s.ai_enabled && !d.configured.anthropic_api_key ? "Kunci API belum ada di server" : s.ai_enabled ? "" : "Menunggu persetujuan biaya owner"],
          ["Permintaan hari ini", `${d.today.requests} / ${d.today.limit}`, "Batas total per hari"],
          ["Biaya bulan ini", usd(d.month.cost_usd), `Anggaran ${usd(d.month.budget_usd)}`],
          ["Selesai / gagal", `${d.counts.done} / ${d.counts.failed}`, "Dari 200 permintaan terakhir"],
        ].map(([label, value, note]) => (
          <div key={label} className="bg-white rounded-[20px] border border-slate-200/80 p-4">
            <p className="text-[13px] font-semibold text-slate-500">{label}</p>
            <p className="mt-1 text-[22px] font-extrabold text-[#101828]">{value}</p>
            {note && <p className="text-[12px] text-slate-500">{note}</p>}
          </div>
        ))}
      </div>

      {!d.configured.encryption && <Panel><p className="text-sm text-amber-800">DOC_ENCRYPTION_KEY belum diisi di server, jadi foto disimpan tanpa enkripsi. Isi kunci itu di Hostinger sebelum fitur dibuka untuk pengguna.</p></Panel>}

      <Panel title="Pengaturan" desc={isSuper ? `Terakhir diubah ${s.updated_at ? fmtDateTime(s.updated_at) : "-"}${s.updated_by ? " oleh " + s.updated_by : ""}` : "Hanya super admin yang bisa mengubah pengaturan."}>
        <div className="grid md:grid-cols-2 gap-4">
          <Field label="Status fitur" hint="Development: tersembunyi. Internal Testing dan Paused: hanya penguji. Beta dan Active: semua pembeli, mitra, dan developer yang login.">
            <Select value={form.status} onChange={set("status")} options={d.statuses.map((x) => ({ value: x.key, label: x.label }))} />
          </Field>
          <Field label="Model AI" hint={d.models.map((m) => `${m.label}: US$${m.input_usd_per_mtok}/US$${m.output_usd_per_mtok} per 1 juta token masuk/keluar`).join(". ")}>
            <Select value={form.model} onChange={set("model")} options={d.models.map((m) => ({ value: m.key, label: m.label }))} />
          </Field>
          <div className="md:col-span-2">
            <Toggle checked={form.ai_enabled} onChange={isSuper ? set("ai_enabled") : () => {}} label="Analisis AI menyala" />
            <p className="mt-1 text-[12px] text-amber-700">Nyalakan hanya setelah owner menyetujui perkiraan biaya. Tanpa ANTHROPIC_API_KEY di server, AI tetap mati.</p>
          </div>
          <Field label="Penguji (Internal Testing)" hint="Satu email atau ID pengguna per baris." className="md:col-span-2">
            <TextArea value={form.testers} onChange={set("testers")} rows={3} disabled={!isSuper} />
          </Field>
          {num("daily_limit_user", "Batas per pengguna per hari")}
          {num("daily_limit_total", "Batas total per hari")}
          {num("monthly_budget_usd", "Anggaran bulanan (US$)", "Analisis berhenti bila perkiraan biaya bulan ini mencapai angka ini. 0 = tanpa batas.")}
          {num("max_candidates", "Listing pembanding per foto", "0 sampai 8. Makin banyak, makin mahal.")}
          {num("retention_days", "Simpan foto (hari)", "0 = foto tidak disimpan sama sekali.")}
          {num("result_days", "Simpan hasil yang tidak disimpan pengguna (hari)")}
        </div>
        {isSuper && <div className="mt-5"><Button loading={saving} onClick={save}>Simpan pengaturan</Button></div>}
      </Panel>

      <Panel title="Daftar permintaan" desc="Tanpa foto dan tanpa isi laporan, supaya privasi pengguna terjaga.">
        {d.requests.length ? (
          <div className="overflow-x-auto -mx-5 md:-mx-6">
            <table className="w-full text-[13px] min-w-[860px]">
              <thead className="text-left text-slate-500">
                <tr>{["Waktu", "Pengguna", "Status", "Kawasan", "Pembanding", "Mirip", "Biaya", "Foto"].map((h) => <th key={h} className="px-5 py-2 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.requests.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-2 whitespace-nowrap">{fmtDateTime(r.created_at)}</td>
                    <td className="px-5 py-2">{r.user_name} <span className="text-slate-400">({r.role})</span></td>
                    <td className="px-5 py-2">
                      <Badge tone={r.status === "done" ? "green" : r.status === "failed" ? "red" : "amber"}>{r.status === "done" ? "Selesai" : r.status === "failed" ? "Gagal" : "Diproses"}</Badge>
                      {r.error && <span className="block text-[12px] text-slate-500 mt-0.5">{r.error}</span>}
                    </td>
                    <td className="px-5 py-2">{r.kawasan || "-"}</td>
                    <td className="px-5 py-2">{r.candidates}</td>
                    <td className="px-5 py-2">{r.matches ? `${r.matches} (maks ${r.top_similarity}%)` : "0"}</td>
                    <td className="px-5 py-2 whitespace-nowrap">{usd(r.cost_usd)}</td>
                    <td className="px-5 py-2 text-slate-500">{r.photo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="Belum ada permintaan" desc="Permintaan analisis dari pengguna akan tampil di sini." />}
      </Panel>
    </div>
  );
}

export default PropertyLens;
