import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight, Sparkles } from "lucide-react";

/* Potongan gaya halaman publik Huniaja (acuan: patnerku.com, dengan warna Huniaja):
   chip judul bagian, judul tebal dengan aksen biru, tombol hijau dengan kotak panah, dan tautan teks berpanah. */

export function Eyebrow({ Icon = Sparkles, label, dark = false }) {
  return (
    <div className="inline-flex items-center gap-2">
      <span className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ${dark ? "bg-[#4D63FF] text-white shadow-[0_0_18px_rgba(77,99,255,0.7)]" : "bg-[#001DF3] text-white"}`}>
        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      </span>
      <span className={`w-5 h-px ${dark ? "bg-white/30" : "bg-slate-300"}`} aria-hidden="true" />
      <span className={`rounded-md px-2 py-1 text-[12px] font-medium ${dark ? "bg-white/10 text-white/80 border border-white/10" : "bg-slate-200/70 text-slate-600"}`}>{label}</span>
    </div>
  );
}

export function Heading({ Icon, eyebrow, title, accent, desc, dark = false, center = true, level = 2 }) {
  const Tag = level === 1 ? "h1" : "h2";
  const size = level === 1 ? "text-[36px] sm:text-[48px] lg:text-[58px]" : "text-[30px] sm:text-[36px] md:text-[42px]";
  return (
    <div className={center ? "text-center flex flex-col items-center" : ""}>
      {eyebrow && <Eyebrow Icon={Icon} label={eyebrow} dark={dark} />}
      <Tag className={`mt-4 ${size} font-bold hj-display max-w-4xl ${dark ? "text-white" : "text-[#101828]"}`}>
        {title} {accent && <span className={dark ? "text-[#8FA0FF]" : "text-[#001DF3]"}>{accent}</span>}
      </Tag>
      {desc && <p className={`mt-3 text-[15.5px] leading-relaxed max-w-xl ${dark ? "text-white/65" : "text-slate-500"}`}>{desc}</p>}
    </div>
  );
}

export function CtaPrimary({ to, children, className = "" }) {
  return (
    <Link
      to={to}
      className={`group h-12 pl-5 pr-2 rounded-xl bg-[#00B512] text-white text-[15px] font-semibold inline-flex items-center gap-3 shadow-[0_12px_28px_-12px_rgba(0,181,18,0.85)] hover:bg-[#009A10] transition ${className}`}
    >
      {children}
      <span className="w-8 h-8 rounded-lg bg-white text-[#00B512] inline-flex items-center justify-center">
        <ChevronRight className="w-4 h-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  );
}

export function CtaLink({ to, children, dark = false }) {
  return (
    <Link to={to} className={`h-12 px-2 text-[15px] font-semibold inline-flex items-center gap-1.5 hover:underline underline-offset-4 ${dark ? "text-white" : "text-[#001DF3]"}`}>
      {children} <ArrowRight className="w-4 h-4" aria-hidden="true" />
    </Link>
  );
}
