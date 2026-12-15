import React from "react";
import { Link } from "react-router-dom";
import { MessageCircle } from "lucide-react";
import { LOGO_WHITE } from "../mock";
import { WA_URL, WA_DISPLAY } from "./ChatWidget";

const COLS = [
  {
    title: "Properti",
    links: [
      { to: "/cari-properti", label: "Cari Properti Dijual" },
      { to: "/pasang-iklan", label: "Titip Jual Properti" },
      { to: "/kpr", label: "Simulasi KPR" },
      { to: "/konsultasi", label: "Konsultasi Gratis" },
    ],
  },
  {
    title: "Perusahaan",
    links: [
      { to: "/tentang-kami", label: "Tentang Kami" },
      { to: "/berita", label: "Panduan & Artikel" },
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
  { href: "https://www.instagram.com/huniajadotcom/", label: "Instagram" },
  { href: "https://www.youtube.com/@Huniaja", label: "YouTube" },
  { href: "https://www.tiktok.com/@huniajacom", label: "TikTok" },
];

export default function Footer() {
  return (
    <footer className="bg-[#0B1B33] text-slate-300">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-4">
          <img src={LOGO_WHITE} alt="Huniaja" className="h-9 w-auto" />
          <p className="mt-4 text-sm leading-relaxed text-slate-400 max-w-sm">
            Agen properti yang membantu Anda membeli dan menjual rumah dengan aman: listing
            terverifikasi, pengecekan legalitas, dan pendampingan KPR sampai akad.
          </p>
          <a
            href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-[#16A34A] text-white text-sm font-semibold hover:bg-[#15803D] transition"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp {WA_DISPLAY}
          </a>
        </div>

        {COLS.map((c) => (
          <div key={c.title} className="md:col-span-2">
            <h4 className="text-white text-sm font-bold">{c.title}</h4>
            <ul className="mt-4 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-sm text-slate-400 hover:text-white transition">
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
            {SOCIALS.map((s) => (
              <li key={s.href}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-slate-400 hover:text-white transition"
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-5 text-xs text-slate-500 flex flex-col md:flex-row gap-2 md:justify-between">
          <span>© {new Date().getFullYear()} Huniaja. Seluruh hak cipta dilindungi.</span>
          <span>Harga dan ketersediaan properti dapat berubah sewaktu-waktu.</span>
        </div>
      </div>
    </footer>
  );
}
