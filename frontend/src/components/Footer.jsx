import React from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon";
import { LOGO_WHITE, LOGO_WHITE_W, LOGO_WHITE_H } from "../mock";
import { WA_URL } from "./ChatWidget";
import { useSettings } from "../content/SiteContent";
import { InstallButton } from "./InstallApp";

const COLS = [
  {
    title: "Properti",
    links: [
      { to: "/cari-properti", label: "Cari Properti" },
      { to: "/proyek", label: "Proyek Baru" },
      { to: "/developer", label: "Direktori Developer" },
      { to: "/kpr", label: "Simulasi KPR" },
    ],
  },
  {
    title: "Kerja Sama",
    links: [
      { to: "/developer-partnership", label: "Kerja Sama Developer" },
      { to: "/untuk-agen", label: "Bergabung sebagai Mitra" },
      { to: "/investor-partnership", label: "Kerja Sama Investor" },
      { to: "/investor-partnership#kemitraan", label: "Kemitraan Strategis" },
      { to: "/pasang-iklan", label: "Pasang Iklan oleh Pemilik" },
    ],
  },
  {
    title: "Perusahaan",
    links: [
      { to: "/tentang-kami", label: "Tentang Kami" },
      { to: "/berita", label: "Panduan" },
      { to: "/karir", label: "Karir" },
    ],
  },
  {
    title: "Bantuan",
    links: [
      { to: "/kontak", label: "Kontak" },
      { to: "/faq", label: "FAQ" },
      { to: "/syarat-ketentuan", label: "Syarat & Ketentuan" },
      { to: "/kebijakan-privasi", label: "Kebijakan Privasi" },
    ],
  },
];

/* Ikon media sosial (garis sederhana, mengikuti warna teks) */
const SocialIcon = ({ name }) => {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };
  if (name === "instagram")
    return (
      <svg {...common}>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
      </svg>
    );
  if (name === "youtube")
    return (
      <svg {...common}>
        <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
        <path d="M10.5 9.5v5l4-2.5z" fill="currentColor" />
      </svg>
    );
  if (name === "tiktok")
    return (
      <svg {...common}>
        <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
        <path d="M14 3c.4 2.6 2.2 4.4 5 4.6" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V10H6.5v3.5H9V21h3.5v-7.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z" />
    </svg>
  );
};

const SOCIALS = [
  { key: "instagram", label: "Instagram" },
  { key: "youtube", label: "YouTube" },
  { key: "tiktok", label: "TikTok" },
  { key: "facebook", label: "Facebook" },
];

export default function Footer() {
  const s = useSettings();
  const socials = SOCIALS.map((x) => ({ ...x, href: String(s[x.key] || "").trim() })).filter((x) => x.href);
  return (
    /* Navy polos (tanpa cahaya di sudut), wadah sama dengan header: max-w-7xl. */
    <footer className="bg-[#0A1033] text-white/85">
      <div className="max-w-7xl mx-auto px-4 md:px-6 pt-14 pb-12 lg:pt-16 grid grid-cols-1 lg:grid-cols-12 gap-x-8 gap-y-12">
        {/* Merek: logo, satu kalimat, media sosial, lalu tombol */}
        <div className="lg:col-span-4">
          <img src={LOGO_WHITE} alt="Huniaja" width={LOGO_WHITE_W} height={LOGO_WHITE_H} className="h-9 w-auto" />
          <p className="mt-4 text-sm leading-relaxed text-white/70 max-w-[46ch]">{s.footer_about}</p>
          {socials.length > 0 && (
            <div className="mt-5 flex items-center gap-2.5">
              {socials.map((x) => (
                <a
                  key={x.key}
                  href={x.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Huniaja di ${x.label}`}
                  title={x.label}
                  className="w-10 h-10 rounded-full border border-white/20 text-white/90 flex items-center justify-center hover:bg-white hover:text-[#0A1033] transition"
                >
                  <SocialIcon name={x.key} />
                </a>
              ))}
            </div>
          )}
          {/* Tombol utama, lalu Install sebagai tombol teks di bawahnya (rapi di semua lebar). */}
          <div className="mt-7 flex flex-col items-start gap-2">
            <a
              href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#00B512] text-white text-sm font-semibold whitespace-nowrap hover:bg-[#009E0F] transition"
            >
              <Icon name="chat" size={18} />
              Konsultasi dengan tim Huniaja
            </a>
            <InstallButton variant="footer" />
          </div>
        </div>

        {/* 4 kolom tautan, lebar sama */}
        <nav aria-label="Tautan footer" className="lg:col-span-8 grid grid-cols-2 md:grid-cols-4 gap-x-8 gap-y-10">
          {COLS.map((c) => (
            <div key={c.title}>
              <h4 className="text-[12px] font-bold uppercase tracking-[0.08em] text-white/50">{c.title}</h4>
              <ul className="mt-4 space-y-3">
                {c.links.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className="text-sm text-white/80 hover:text-white transition">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* Bilah bawah */}
      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-6 flex flex-col md:flex-row md:items-start md:justify-between gap-3 text-xs text-white/60">
          <div className="space-y-1.5">
            <p>
              © {new Date().getFullYear()} Huniaja.com
              <span className="mx-1.5" aria-hidden="true">·</span>
              dikelola oleh{" "}
              <a
                href="https://haotian.co.id/"
                target="_blank"
                rel="noopener"
                translate="no"
                className="notranslate font-semibold text-white/90 underline-offset-2 hover:underline"
              >
                Haotian Group (haotian.co.id)
              </a>
            </p>
            <p>
              Ikon antarmuka oleh{" "}
              <a href="https://www.streamlinehq.com" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-white">
                Streamline
              </a>{" "}
              (CC BY 4.0)
            </p>
            {s.footer_note && <p className="text-white/45">{s.footer_note}</p>}
          </div>
          <div className="flex items-center gap-5 shrink-0">
            <Link to="/syarat-ketentuan" className="hover:text-white transition">
              Syarat &amp; Ketentuan
            </Link>
            <Link to="/kebijakan-privasi" className="hover:text-white transition">
              Kebijakan Privasi
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
