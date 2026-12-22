import React from "react";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { LOGO_WHITE } from "../mock";
import { WA_URL } from "./ChatWidget";
import { useSettings } from "../content/SiteContent";
import { InstallButton } from "./InstallApp";

const COLS = [
  {
    title: "Properti",
    links: [
      { to: "/cari-properti", label: "Cari Properti Dijual" },
  { to: "/proyek", label: "Proyek Baru" },
  { to: "/developer", label: "Direktori Developer" },
  { to: "/untuk-developer", label: "Untuk Developer" },
  { to: "/untuk-agen", label: "Untuk Mitra" },
      { to: "/pasang-iklan", label: "Pasang Iklan oleh Pemilik" },
      { to: "/kpr", label: "Simulasi KPR" },
    ],
  },
  {
    title: "Perusahaan",
    links: [
      { to: "/tentang-kami", label: "Tentang Kami" },
      { to: "/berita", label: "Panduan & Artikel" },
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
    <footer className="hj-dark-panel text-white/85">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8">
        <div className="lg:col-span-5">
          <img src={LOGO_WHITE} alt="Huniaja" className="h-9 w-auto" />
          <p className="mt-4 text-sm leading-relaxed text-white/75 max-w-sm">{s.footer_about}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#00B512] text-white text-sm font-semibold hover:bg-[#009E0F] transition"
            >
              <MessageCircle className="w-4 h-4" />
              Konsultasi dengan tim Huniaja
            </a>
            <InstallButton variant="footer" />
            {socials.map((x) => (
              <a
                key={x.key}
                href={x.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Huniaja di ${x.label}`}
                title={x.label}
                className="w-11 h-11 rounded-full border border-white/25 text-white flex items-center justify-center hover:bg-white hover:text-[#001DF3] transition"
              >
                <SocialIcon name={x.key} />
              </a>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
          {COLS.map((c) => (
            <div key={c.title}>
              <h4 className="text-white text-sm font-bold">{c.title}</h4>
              <ul className="mt-4 space-y-3">
                {c.links.map((l) => (
                  <li key={l.to}>
                    <Link to={l.to} className="text-sm text-white/75 hover:text-white transition">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-5 text-xs text-white/70 flex flex-col md:flex-row gap-2 md:justify-between">
          <span>
            © {new Date().getFullYear()} Huniaja. Seluruh hak cipta dilindungi.
            <span className="mx-2 text-white/40" aria-hidden="true">|</span>
            Huniaja.com dikelola oleh PT Woodoo Kreatif Digital
            <span className="mx-2 text-white/40" aria-hidden="true">|</span>
            Didukung oleh{" "}
            <a
              href="https://haotian.co.id/"
              target="_blank"
              rel="noopener"
              translate="no"
              className="notranslate font-semibold text-white underline-offset-2 hover:underline"
            >
              Haotian Group
            </a>
          </span>
          <span>{s.footer_note}</span>
        </div>
      </div>
    </footer>
  );
}
