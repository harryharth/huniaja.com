import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { WA_URL } from "./ChatWidget";

const Ms = ({ name, fill }) => (
  <span className={`ms ${fill ? "ms-fill" : ""} text-[22px]`} aria-hidden="true">{name}</span>
);

// Menu bawah ala aplikasi: pil kaca gelap mengambang, hanya tampil di HP/tablet
export default function MobileTabBar() {
  const { pathname } = useLocation();
  const { user } = useAuth();

  const tabs = [
    { to: "/", label: "Beranda", icon: "home", match: (p) => p === "/" },
    { to: "/cari-properti", label: "Cari", icon: "search", match: (p) => p.startsWith("/cari-properti") || p.startsWith("/properti") },
    { label: "Chat", wa: true },
    { to: "/kpr", label: "KPR", icon: "calculate", match: (p) => p.startsWith("/kpr") },
    { to: user ? "/akun" : "/login", label: "Akun", icon: "person", match: (p) => p.startsWith("/akun") },
  ];

  return (
    <>
      {/* ruang kosong agar isi halaman tidak tertutup menu */}
      <div className="h-24 lg:hidden bg-[#0A1033]" aria-hidden="true" />
      <nav
        aria-label="Menu utama"
        className="lg:hidden fixed inset-x-3 z-40 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] rounded-[26px] border border-white/10 bg-[#0B1233]/90 backdrop-blur-xl shadow-[0_18px_40px_-12px_rgba(5,8,23,0.7)]"
      >
        <ul className="grid grid-cols-5 items-center h-16 px-1.5">
          {tabs.map(({ to, label, icon, match, wa }) => {
            if (wa) {
              return (
                <li key={label} className="flex justify-center">
                  <a
                    href={WA_URL("Halo Huniaja, saya ingin bertanya tentang properti.")}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Chat agen lewat WhatsApp"
                    className="w-12 h-12 rounded-full bg-[#00B512] text-white inline-flex items-center justify-center shadow-[0_8px_20px_-6px_rgba(0,181,18,0.8)] active:scale-95 transition"
                  >
                    <Ms name="chat" fill />
                  </a>
                </li>
              );
            }
            const active = match(pathname);
            return (
              <li key={label} className="flex justify-center">
                <Link
                  to={to}
                  aria-current={active ? "page" : undefined}
                  className={`w-full mx-0.5 h-12 rounded-[18px] flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold transition ${
                    active ? "bg-white/10 text-white" : "text-white/50 active:bg-white/5"
                  }`}
                >
                  <Ms name={icon} fill={active} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
