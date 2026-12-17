import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X, MessageCircle, User } from "lucide-react";
import { LOGO_BLUE } from "../mock";
import { WA_URL } from "./ChatWidget";
import { useAuth } from "../context/AuthContext";
import LangSwitcher from "./LangSwitcher";

export const NAV_ITEMS = [
  { to: "/cari-properti", label: "Beli Properti" },
  { to: "/pasang-iklan", label: "Titip Jual" },
  { to: "/kpr", label: "Simulasi KPR" },
  { to: "/berita", label: "Panduan" },
  { to: "/tentang-kami", label: "Tentang Kami" },
];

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
      <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 md:h-[72px] flex items-center gap-6">
        <Link to="/" className="flex items-center shrink-0" aria-label="Huniaja - Beranda">
          <img src={LOGO_BLUE} alt="Huniaja" className="h-8 md:h-9 w-auto" />
        </Link>

        <nav className="hidden lg:flex items-center gap-1 mx-auto">
          {NAV_ITEMS.map((n) => (
            <NavLink key={n.to} to={n.to} className={linkClass}>
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2">
          <LangSwitcher />
          <Link
            to={user ? "/akun" : "/login"}
            className="text-[14px] font-semibold text-slate-700 hover:text-[#0D1650] inline-flex items-center gap-1.5 px-2"
          >
            <User className="w-4 h-4" />
            {user ? "Akun Saya" : "Masuk"}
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

        <LangSwitcher className="lg:hidden ml-auto" />
        <button
          onClick={() => setOpen((v) => !v)}
          className="lg:hidden w-10 h-10 -mr-2 flex items-center justify-center text-[#0D1650]"
          aria-label={open ? "Tutup menu" : "Buka menu"}
        >
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {open && (
        <div className="lg:hidden border-t border-slate-200 bg-white">
          <nav className="max-w-7xl mx-auto px-4 py-3 flex flex-col">
            {NAV_ITEMS.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  `py-3 text-[15px] font-semibold border-b border-slate-100 ${
                    isActive ? "text-[#1C3AC6]" : "text-slate-800"
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
            <Link to={user ? "/akun" : "/login"} className="py-3 text-[15px] font-semibold text-slate-800">
              {user ? "Akun Saya" : "Masuk / Daftar"}
            </Link>
            <a
              href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 mb-2 h-11 rounded-full bg-[#00B512] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              Chat Agen via WhatsApp
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
