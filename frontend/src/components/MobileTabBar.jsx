import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { WA_URL } from "./ChatWidget";

// Ikon Material Symbols Rounded; ikon menu yang aktif diisi penuh.
const Ms = ({ name, fill }) => (
  <span className={`ms ${fill ? "ms-fill" : ""} text-[25px] leading-none`} aria-hidden="true">{name}</span>
);

const item = "h-full flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors";

// Menu bawah ala aplikasi (isi aplikasi v5): putih, rata, minimalis; hanya tampil di HP/tablet
export default function MobileTabBar() {
  const { pathname } = useLocation();
  const { user } = useAuth();

  const tabs = [
    { to: "/", label: "Beranda", icon: "home", match: (p) => p === "/" },
    { to: "/cari-properti", label: "Cari", icon: "search", match: (p) => p.startsWith("/cari-properti") || p.startsWith("/properti") },
    { label: "Chat", icon: "chat_bubble", wa: true },
    { to: "/kpr", label: "KPR", icon: "calculate", match: (p) => p.startsWith("/kpr") },
    { to: user ? "/akun" : "/login", label: "Akun", icon: "person", match: (p) => p.startsWith("/akun") },
  ];

  return (
    <>
      {/* ruang kosong agar isi halaman tidak tertutup menu */}
      <div className="h-16 lg:hidden bg-[#0A1033]" aria-hidden="true" />
      <nav
        aria-label="Menu utama"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-5 h-16">
          {tabs.map(({ to, label, icon, match, wa }) => {
            if (wa) {
              return (
                <li key={label}>
                  <a
                    href={WA_URL("Halo Huniaja, saya ingin bertanya tentang properti.")}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Chat tim Huniaja lewat WhatsApp"
                    className={`${item} text-slate-400 hover:text-slate-600`}
                  >
                    <Ms name={icon} />
                    {label}
                  </a>
                </li>
              );
            }
            const active = match(pathname);
            return (
              <li key={label}>
                <Link
                  to={to}
                  aria-current={active ? "page" : undefined}
                  className={`${item} ${active ? "text-[#001DF3]" : "text-slate-400 hover:text-slate-600"}`}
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
