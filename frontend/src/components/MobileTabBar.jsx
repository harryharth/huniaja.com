import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Search, Calculator, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";

// Menu bawah ala aplikasi, hanya tampil di HP/tablet
export default function MobileTabBar() {
  const { pathname } = useLocation();
  const { user } = useAuth();

  const tabs = [
    { to: "/", label: "Beranda", Icon: Home, match: (p) => p === "/" },
    { to: "/cari-properti", label: "Cari", Icon: Search, match: (p) => p.startsWith("/cari-properti") || p.startsWith("/properti") },
    { to: "/kpr", label: "KPR", Icon: Calculator, match: (p) => p.startsWith("/kpr") },
    { to: user ? "/akun" : "/login", label: "Akun", Icon: User, match: (p) => p.startsWith("/akun") },
  ];

  return (
    <>
      {/* ruang kosong agar isi halaman tidak tertutup menu */}
      <div className="h-20 lg:hidden bg-[#000066]" aria-hidden="true" />
      <nav
        aria-label="Menu utama"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 rounded-t-[22px] shadow-[0_-8px_24px_-16px_rgba(0,0,102,0.35)] pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-4 h-16">
          {tabs.map(({ to, label, Icon, match }) => {
            const active = match(pathname);
            return (
              <li key={label}>
                <Link
                  to={to}
                  aria-current={active ? "page" : undefined}
                  className={`relative h-full flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                    active ? "text-[#001DF3]" : "text-slate-400"
                  }`}
                >
                  {active && <span className="absolute top-1.5 w-1.5 h-1.5 rounded-full bg-[#001DF3]" />}
                  <Icon className="w-[22px] h-[22px]" strokeWidth={active ? 2.4 : 2} />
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
