import React from "react";
import {
  Building2,
  LineChart,
  Users,
  HardHat,
  ArrowLeftRight,
  Landmark,
  KeyRound,
  Briefcase,
  LayoutGrid,
} from "lucide-react";
import { PILLAR_STATUS } from "../../lib/pillars";

/* Bagian bersama halaman Ekosistem (P1-6): ikon pilar, label status, dan gaya banner.
   Gaya mengikuti halaman KPR (latar #F5F7FC, banner biru, kartu putih, pil kuning). */

const ICONS = { Building2, LineChart, Users, HardHat, ArrowLeftRight, Landmark, KeyRound, Briefcase };

export function PillarIcon({ name, className = "w-6 h-6" }) {
  const C = ICONS[name] || LayoutGrid;
  return <C className={className} aria-hidden="true" strokeWidth={1.9} />;
}

export const BLUE = "bg-[linear-gradient(120deg,#0A3BFF,#001DF3_55%,#0016C4)]";
export const DOTS =
  "absolute w-[110px] h-[80px] lg:w-[150px] lg:h-[110px] bg-[radial-gradient(rgba(255,255,255,0.45)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none";

export function Pill({ children }) {
  return (
    <span className="inline-block rounded-full bg-[#FFC928] text-[#0A1240] text-[12.5px] font-extrabold px-3.5 py-[7px]">
      {children}
    </span>
  );
}

const STATUS_STYLE = {
  available: "bg-[#E8F7EC] text-[#0B7A2A]",
  early: "bg-[#FFF4D6] text-[#8A5A00]",
  soon: "bg-slate-100 text-slate-600",
};

export function StatusBadge({ status, lang = "id", className = "" }) {
  const s = PILLAR_STATUS[status];
  if (!s) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11.5px] font-bold whitespace-nowrap ${
        STATUS_STYLE[status] || STATUS_STYLE.soon
      } ${className}`}
    >
      {s[lang] || s.id}
    </span>
  );
}

// Teks antarmuka dua bahasa (P1-9 akan memindahkan ke kamus i18n).
export const L = (lang, id, en) => (lang === "en" ? en : id);
