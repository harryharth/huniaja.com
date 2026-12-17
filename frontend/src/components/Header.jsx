import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X, MessageCircle, User } from "lucide-react";
import { LOGO_BLUE } from "../mock";
import { WA_URL } from "./ChatWidget";
import { useAuth } from "../context/AuthContext";
import LangSwitcher from "./LangSwitcher";

export const NAV_ITEMS = [
  { to: "/cari-properti", label: "Beli Properti" },
  { to: "/proyek", label: "Proyek Baru" },
  { to: "/pasang-iklan", label: "Titip Jual" },
  { to: "/kpr", label: "Simulasi KPR" },
  { to: "/berita", label: "Panduan" },
  { to: "/tentang-kami", label: "Tentang Kami", wide: true },
];

// Menu di HP & tablet: semua halaman penting, termasuk Kontak
const MENU_ITEMS = [...NAV_ITEMS, { to: "/kontak", label: "Kontak" }];

export default function Header() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  const linkClass = ({ isActive }) =>
    `h-9 px-3.5 rounded-full inline-flex items-center text-[14px] font-semibold transition ${
      isActive ? "bg-[#1C3AC6]/[0.08] text-[#1C3AC6]" : "text-slate-700 hover:text-[#0D1650] hover:bg-slate-100"
    }`;

  return (
    <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-md border-b border-slate-200/70">
      <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 md:h-[72px] flex items-center gap-3 lg:gap-6">
        <Link to="/" className="flex items-center shrink-0" aria-label="Huniaja - Beranda">
          <img src={LOGO_BLUE} alt="Huniaja" className="h-8 md:h-9 w-auto" />
        </Link>

        <nav className="hidden lg:flex items-center gap-1 mx-auto">
          {NAV_ITEMS.map((n) => (
            <NavLink key={n.to} to={n.to} className={(s) => `${linkClass(s)} ${n.wide ? "hidden xl:inline-flex" : ""}`}>
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2">
          <LangSwitcher />
          <Link
            to={user ? "/dashboard" : "/login"}
            className="text-[14px] font-semibold text-slate-700 hover:text-[#0D1650] inline-flex items-center gap-1.5 px-2"
          >
            <User className="w-4 h-4" />
            {user ? "Dashboard" : "Masuk"}
          </Link>
          <a
            href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
            target="_blank"
            rel="noopener noreferrer"
            className="h-10 px-5 rounded-full bg-[#0D1650] text-white text-sm font-bold inline-flex items-center gap-2 hover:bg-[#1C3AC6] transition"
          >
            <MessageCircle className="w-4 h-4" />
            Hubungi Agen
          </a>
        </div>

        {/* HP & tablet: bahasa, tombol hubungi (tablet), tombol menu */}
        <div className="lg:hidden ml-auto flex items-center gap-2">
          <LangSwitcher />
          <a
            href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex h-10 px-4 rounded-full bg-[#0D1650] text-white text-sm font-bold items-center gap-2 hover:bg-[#1C3AC6] transition"
          >
            <MessageCircle className="w-4 h-4" />
            Hubungi Agen
          </a>
          <button
            onClick={() => setOpen((v) => !v)}
            className="w-10 h-10 rounded-full border border-slate-300 bg-white flex items-center justify-center text-[#0D1650] hover:border-[#1C3AC6] transition"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
          >
            {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden absolute inset-x-0 top-full px-4 md:px-6 pt-2 pb-4">
          <nav className="max-w-xl md:ml-auto rounded-[24px] bg-white border border-slate-200 shadow-[0_24px_50px_-24px_rgba(13,22,80,0.45)] p-2">
            {MENU_ITEMS.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  `flex items-center h-12 px-4 rounded-2xl text-[15px] font-semibold transition ${
                    isActive ? "bg-[#1C3AC6]/[0.08] text-[#1C3AC6]" : "text-[#0D1650] hover:bg-slate-50"
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
            <div className="mt-2 pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
              <Link
                to={user ? "/dashboard" : "/login"}
                className="h-12 rounded-full border border-slate-300 text-[#0D1650] text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <User className="w-4 h-4" />
                {user ? "Dashboard" : "Masuk"}
              </Link>
              <a
                href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
                target="_blank"
                rel="noopener noreferrer"
                className="h-12 rounded-full bg-[#00B512] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                Chat Agen
              </a>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
