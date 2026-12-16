import React from "react";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { LOGO_WHITE } from "../mock";
import { WA_URL } from "./ChatWidget";
import { useSettings } from "../content/SiteContent";

const COLS = [
  {
    title: "Properti",
    links: [
      { to: "/cari-properti", label: "Cari Properti Dijual" },
      { to: "/pasang-iklan", label: "Titip Jual Properti" },
      { to: "/kpr", label: "Simulasi KPR" },
    ],
  },
  {
    title: "Perusahaan",
    links: [
      { to: "/tentang-kami", label: "Tentang Kami" },
      { to: "/berita", label: "Panduan & Artikel" },
      { to: "/karir", label: "Karir" },
      { to: "/kontak", label: "Kontak" },
      { to: "/faq", label: "FAQ" },
    ],
  },
  {
    title: "Legal",
    links: [
      { to: "/syarat-ketentuan", label: "Syarat & Ketentuan" },
      { to: "/kebijakan-privasi", label: "Kebijakan Privasi" },
    ],
  },
];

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
    <footer className="bg-[#001DF3] navy-decor text-white/85">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-4">
          <img src={LOGO_WHITE} alt="Huniaja" className="h-9 w-auto" />
          <p className="mt-4 text-sm leading-relaxed text-white/75 max-w-sm">{s.footer_about}</p>
          <a
            href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#00B512] text-white text-sm font-semibold hover:bg-[#009E0F] transition"
          >
            <MessageCircle className="w-4 h-4" />
            Konsultasi dengan agen
          </a>
        </div>

        {COLS.map((c) => (
          <div key={c.title} className="md:col-span-2">
            <h4 className="text-white text-sm font-bold">{c.title}</h4>
            <ul className="mt-4 space-y-2.5">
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

        <div className="md:col-span-2">
          <h4 className="text-white text-sm font-bold">Ikuti Kami</h4>
          <ul className="mt-4 space-y-2.5">
            {socials.map((x) => (
              <li key={x.key}>
                <a
                  href={x.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-white/75 hover:text-white transition"
                >
                  {x.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/20">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-5 text-xs text-white/70 flex flex-col md:flex-row gap-2 md:justify-between">
          <span>
            © {new Date().getFullYear()} Huniaja. Seluruh hak cipta dilindungi.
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
