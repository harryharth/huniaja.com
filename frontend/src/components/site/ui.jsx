import React from "react";
import { Link } from "react-router-dom";
import { ChevronDown, MessageCircle, ArrowRight } from "lucide-react";
import Header from "../Header";
import Footer from "../Footer";
import { WA_URL } from "../ChatWidget";

/* Palet brand Huniaja
   navy  #000066  · biru #001DF3  · hijau #00B512  · putih #FFFFFF */
export const BRAND = {
  navy: "#000066",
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
      className={`mt-2 text-2xl md:text-[34px] font-extrabold leading-tight tracking-tight ${
        light ? "text-white" : "text-[#000066]"
      }`}
    >
      {title}
    </h2>
    {desc && (
      <p className={`mt-3 leading-relaxed ${light ? "text-white/75" : "text-slate-600"}`}>{desc}</p>
    )}
  </div>
);

/* Hero halaman dalam: navy, judul besar, opsional gambar latar */
export function PageHero({ eyebrow, title, desc, image, children }) {
  return (
    <section className="relative bg-[#001DF3] overflow-hidden">
      {image && (
        <>
          <img
            src={image}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#001DF3] via-[#001DF3]/90 to-[#001DF3]/40" />
        </>
      )}
      <Container className="relative py-14 md:py-20">
        <div className="max-w-3xl">
          {eyebrow && (
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-white/80">
              <span className="w-6 h-px bg-[#00B512]" />
              {eyebrow}
            </p>
          )}
          <h1 className="mt-4 text-[30px] leading-[1.15] md:text-[48px] font-extrabold text-white tracking-tight">
            {title}
          </h1>
          {desc && (
            <p className="mt-4 text-base md:text-lg text-white/75 leading-relaxed max-w-2xl">{desc}</p>
          )}
          {children}
        </div>
      </Container>
    </section>
  );
}

export const btn = {
  primary:
    "h-12 px-6 rounded-lg bg-[#001DF3] text-white font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#000066] transition",
  navy:
    "h-12 px-6 rounded-lg bg-[#001DF3] text-white font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#000066] transition",
  wa:
    "h-12 px-6 rounded-lg bg-[#00B512] text-white font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#009E0F] transition",
  outline:
    "h-12 px-6 rounded-lg border border-[#001DF3] text-[#000066] font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#001DF3] hover:text-white transition",
  ghostLight:
    "h-12 px-6 rounded-lg border border-white/30 text-white font-semibold inline-flex items-center justify-center gap-2 hover:bg-white/10 transition",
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
          <h3 className="mt-2 text-lg font-bold text-[#000066]">{s.title}</h3>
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
            <span className="text-[16px] font-bold text-[#000066]">{f.q}</span>
            <ChevronDown className="w-5 h-5 text-slate-500 shrink-0 transition group-open:rotate-180" />
          </summary>
          <p className="mt-3 text-[15px] text-slate-600 leading-relaxed">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

/* Penutup halaman: ajakan bicara dengan agen */
export function CtaBand({
  title = "Siap mencari atau menjual properti?",
  desc = "Konsultasi dengan agen Huniaja gratis. Ceritakan kebutuhan Anda, kami bantu sampai tuntas.",
  message = "Halo Huniaja, saya ingin konsultasi properti.",
  secondary = { label: "Lihat properti dijual", to: "/cari-properti" },
}) {
  return (
    <section className="bg-white py-16 md:py-20">
      <Container>
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#000066] to-[#001DF3] px-6 py-12 md:px-14 md:py-14 flex flex-col lg:flex-row lg:items-center gap-8 lg:justify-between">
          <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-[#001DF3]/40 blur-3xl" />
          <div className="relative max-w-xl">
            <h2 className="text-2xl md:text-[32px] font-extrabold text-white leading-tight tracking-tight">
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
