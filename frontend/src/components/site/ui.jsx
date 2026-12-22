import React from "react";
import { Link } from "react-router-dom";
import { ChevronDown, MessageCircle, ArrowRight } from "lucide-react";
import Header from "../Header";
import Footer from "../Footer";
import { WA_URL } from "../ChatWidget";

/* Palet brand Huniaja
   navy  #101828  · biru #001DF3  · hijau #00B512  · putih #FFFFFF */
export const BRAND = {
  navy: "#101828",
  blue: "#001DF3",
  green: "#00B512",
};

export const Container = ({ className = "", children }) => (
  <div className={`max-w-7xl mx-auto px-4 md:px-6 ${className}`}>{children}</div>
);

export const Eyebrow = ({ children, light = false }) => (
  <p
    className={`text-xs font-bold uppercase tracking-[0.14em] ${
      light ? "text-white/75" : "text-[#001DF3]"
    }`}
  >
    {children}
  </p>
);

export const SectionTitle = ({ eyebrow, title, desc, align = "left", light = false }) => (
  <div className={align === "center" ? "text-center max-w-2xl mx-auto" : "max-w-2xl"}>
    {eyebrow && <Eyebrow light={light}>{eyebrow}</Eyebrow>}
    <h2
      className={`mt-2 text-[26px] md:text-[38px] font-extrabold leading-[1.1] tracking-[-0.03em] ${
        light ? "text-white" : "text-[#101828]"
      }`}
    >
      {title}
    </h2>
    {desc && (
      <p className={`mt-3 leading-relaxed ${light ? "text-white/75" : "text-slate-600"}`}>{desc}</p>
    )}
  </div>
);

/* Label kecil berbentuk pil di atas judul (gaya patnerku) */
export const BadgePill = ({ children, dark = false }) => (
  <span
    className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[12.5px] font-semibold ${
      dark
        ? "bg-white/10 text-white border border-white/20"
        : "bg-white text-[#101828] border border-slate-200 shadow-[0_1px_2px_rgba(16,24,40,0.06)]"
    }`}
  >
    <span className={`w-1.5 h-1.5 rounded-full ${dark ? "bg-[#7DD3FC]" : "bg-[#001DF3]"}`} />
    {children}
  </span>
);

/* Hero halaman dalam.
   Tanpa gambar: latar terang berpola titik, judul navy (gaya patnerku).
   Dengan gambar: foto + lapisan navy gelap, teks putih. */
export function PageHero({ eyebrow, title, desc, image, children }) {
  const dark = Boolean(image);
  return (
    <section className={`relative overflow-hidden ${dark ? "bg-[#101828]" : "hj-dots border-b border-slate-200/70"}`}>
      {image && (
        <>
          <img
            src={image}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#101828] via-[#101828]/90 to-[#0017C4]/50" />
        </>
      )}
      <Container className="relative py-14 md:py-24">
        <div className="max-w-3xl">
          {eyebrow && <BadgePill dark={dark}>{eyebrow}</BadgePill>}
          <h1
            className={`hj-display mt-5 text-[32px] md:text-[54px] font-extrabold ${
              dark ? "text-white" : "text-[#101828]"
            }`}
          >
            {title}
          </h1>
          {desc && (
            <p
              className={`mt-5 text-base md:text-lg leading-relaxed max-w-2xl ${
                dark ? "text-white/80" : "text-slate-600"
              }`}
            >
              {desc}
            </p>
          )}
          {children}
        </div>
      </Container>
    </section>
  );
}

const pill = "h-12 px-6 rounded-full font-bold inline-flex items-center justify-center gap-2 transition";
export const btn = {
  primary: `${pill} bg-[#001DF3] text-white hover:bg-[#0017C4] shadow-[0_8px_20px_-10px_rgba(0,29,243,0.8)]`,
  navy: `${pill} bg-[#101828] text-white hover:bg-[#0017C4]`,
  wa: `${pill} bg-[#00B512] text-white hover:bg-[#009E0F] shadow-[0_8px_20px_-10px_rgba(0,181,18,0.7)]`,
  outline: `${pill} bg-white border border-slate-300 text-[#101828] hover:border-[#001DF3] hover:text-[#001DF3]`,
  ghostLight: `${pill} border border-white/30 text-white hover:bg-white/10`,
};

export function WaButton({ message, children = "Chat via WhatsApp", className = "" }) {
  return (
    <a
      href={WA_URL(message)}
      target="_blank"
      rel="noopener noreferrer"
      className={`${btn.wa} ${className}`}
    >
      <MessageCircle className="w-5 h-5" /> {children}
    </a>
  );
}

/* Langkah bernomor (alur cerita proses) */
export function Steps({ items, columns = 4 }) {
  const cols = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" }[columns];
  return (
    <ol className={`grid grid-cols-1 sm:grid-cols-2 ${cols} gap-5`}>
      {items.map((s, i) => (
        <li key={`${i}-${s.title}`} className="relative rounded-2xl bg-white border border-slate-200 p-6">
          <span className="text-[13px] font-extrabold text-[#001DF3]">
            {String(i + 1).padStart(2, "0")}
          </span>
          <h3 className="mt-2 text-lg font-bold text-[#101828]">{s.title}</h3>
          <p className="mt-2 text-[15px] text-slate-600 leading-relaxed">{s.desc}</p>
        </li>
      ))}
    </ol>
  );
}

export function FaqList({ items }) {
  return (
    <div className="divide-y divide-slate-200 border-y border-slate-200">
      {items.map((f, i) => (
        <details key={`${i}-${f.q}`} className="group py-5">
          <summary className="flex items-center justify-between gap-4 cursor-pointer list-none">
            <span className="text-[16px] font-bold text-[#101828]">{f.q}</span>
            <ChevronDown className="w-5 h-5 text-slate-500 shrink-0 transition group-open:rotate-180" />
          </summary>
          <p className="mt-3 text-[15px] text-slate-600 leading-relaxed">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

/* Penutup halaman: ajakan bicara dengan tim Huniaja */
export function CtaBand({
  title = "Siap mencari atau menjual properti?",
  desc = "Konsultasi dengan tim Huniaja gratis. Ceritakan kebutuhan Anda, kami bantu sampai tuntas.",
  message = "Halo Huniaja, saya ingin konsultasi properti.",
  secondary = { label: "Lihat properti dijual", to: "/cari-properti" },
}) {
  return (
    <section className="bg-white py-16 md:py-20">
      <Container>
        <div className="hj-dark-panel relative overflow-hidden rounded-[28px] md:rounded-[36px] px-6 py-12 md:px-14 md:py-16 flex flex-col lg:flex-row lg:items-center gap-8 lg:justify-between shadow-[0_30px_60px_-30px_rgba(16,24,40,0.6)]">
          <div className="relative max-w-xl">
            <h2 className="text-[26px] md:text-[36px] font-extrabold text-white leading-[1.1] tracking-[-0.03em]">
              {title}
            </h2>
            <p className="mt-3 text-white/75">{desc}</p>
          </div>
          <div className="relative flex flex-col sm:flex-row gap-3 shrink-0">
            <WaButton message={message} />
            {secondary && (
              <Link to={secondary.to} className={btn.ghostLight}>
                {secondary.label} <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}

export function PageShell({ children }) {
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <main>{children}</main>
      <Footer />
    </div>
  );
}
