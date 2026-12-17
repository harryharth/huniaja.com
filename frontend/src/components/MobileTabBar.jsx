import React from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Search, Calculator, User, MessageCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { WA_URL } from "./ChatWidget";

// Menu bawah ala aplikasi, hanya tampil di HP/tablet
export default function MobileTabBar() {
  const { pathname } = useLocation();
  const { user } = useAuth();

  const tabs = [
    { to: "/", label: "Beranda", Icon: Home, match: (p) => p === "/" },
    { to: "/cari-properti", label: "Cari", Icon: Search, match: (p) => p.startsWith("/cari-properti") || p.startsWith("/properti") },
    { label: "Chat", wa: true },
    { to: "/kpr", label: "KPR", Icon: Calculator, match: (p) => p.startsWith("/kpr") },
    { to: user ? "/akun" : "/login", label: "Akun", Icon: User, match: (p) => p.startsWith("/akun") },
  ];

  return (
    <>
      {/* ruang kosong agar isi halaman tidak tertutup menu */}
      <div className="h-20 lg:hidden bg-[#1C3AC6]" aria-hidden="true" />
      <nav
        aria-label="Menu utama"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 rounded-t-[22px] shadow-[0_-8px_24px_-16px_rgba(13,22,80,0.35)] pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="grid grid-cols-5 h-16">
          {tabs.map(({ to, label, Icon, match, wa }) => {
            if (wa) {
              return (
                <li key={label} className="flex justify-center">
                  <a
                    href={WA_URL("Halo Huniaja, saya ingin bertanya tentang properti.")}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Chat agen lewat WhatsApp"
                    className="-mt-5 flex flex-col items-center gap-1 text-[11px] font-semibold text-[#00B512]"
                  >
                    <span className="w-14 h-14 rounded-2xl bg-[#00B512] text-white flex items-center justify-center shadow-[0_10px_20px_-8px_rgba(0,181,18,0.8)] ring-4 ring-white">
                      <MessageCircle className="w-6 h-6" />
                    </span>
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
                  className={`relative h-full flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                    active ? "text-[#1C3AC6]" : "text-slate-400"
                  }`}
                >
                  {active && <span className="absolute top-1.5 w-1.5 h-1.5 rounded-full bg-[#1C3AC6]" />}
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
