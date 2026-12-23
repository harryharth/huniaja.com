import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { WA_URL } from "./ChatWidget";
import Icon from "./Icon";

const N = 5; // jumlah menu; posisi gelembung dihitung dari urutan menu
const MOVE = "duration-300 ease-out motion-reduce:transition-none";

// Lekukan di bar: lubang bulat sedikit di bawah gelembung (gelembung melayang di atas bar), digeser lewat mask-position.
// Gambar mask 2x lebar bar; posisi x% menaruh pusat lubang di (1 - x) dari lebar bar.
const notchStyle = (index) => {
  const center = index < 0 ? -0.5 : (index + 0.5) / N;
  const mask = "radial-gradient(circle 31px at 50% -6px, transparent 30px, #000 31px)";
  return {
    WebkitMaskImage: mask,
    maskImage: mask,
    WebkitMaskSize: "200% 100%",
    maskSize: "200% 100%",
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskPosition: `${(1 - center) * 100}% 0`,
    maskPosition: `${(1 - center) * 100}% 0`,
  };
};

// Menu bawah ala aplikasi: bar putih bersudut bulat; menu aktif naik menjadi gelembung biru Huniaja.
// Hanya tampil di HP/tablet (juga di aplikasi terpasang).
export default function MobileTabBar() {
  const { pathname } = useLocation();
  const { user } = useAuth();

  const tabs = [
    { to: "/", label: "Beranda", icon: "home", match: (p) => p === "/" },
    { to: "/cari-properti", label: "Cari", icon: "search", match: (p) => p.startsWith("/cari-properti") || p.startsWith("/properti") },
    { label: "Chat", icon: "chat", wa: true },
    { to: "/kpr", label: "KPR", icon: "calculate", match: (p) => p.startsWith("/kpr") },
    { to: user ? "/akun" : "/login", label: "Akun", icon: "person", match: (p) => p.startsWith("/akun") },
  ];
  const activeIndex = tabs.findIndex((t) => !t.wa && t.match(pathname));
  const activeTab = tabs[activeIndex];

  const itemClass = "relative h-16 w-full flex flex-col items-center justify-end pb-2.5 gap-1 text-[11px] font-semibold rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40";

  return (
    <>
      {/* ruang kosong agar isi halaman tidak tertutup menu dan gelembungnya */}
      <div className="lg:hidden bg-[#0A1033] h-[calc(6rem+env(safe-area-inset-bottom))]" aria-hidden="true" />
      <nav aria-label="Menu utama" className="lg:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none">
        <div className="mx-auto max-w-[560px] md:px-3 md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="relative pointer-events-auto">
          {/* bar putih dengan lekukan; bayangan lewat drop-shadow agar ikut bentuk lekukan */}
          <div className="absolute inset-0 [filter:drop-shadow(0_-6px_18px_rgba(16,24,40,0.10))]" aria-hidden="true">
            <div
              className={`h-full bg-white rounded-t-[26px] md:rounded-[26px] transition-[mask-position,-webkit-mask-position] ${MOVE}`}
              style={notchStyle(activeIndex)}
            />
          </div>

          {/* gelembung menu aktif */}
          <span
            aria-hidden="true"
            className={`absolute top-0 w-[50px] h-[50px] -ml-[25px] -mt-[33px] rounded-full bg-[#001DF3] text-white flex items-center justify-center shadow-[0_10px_22px_-8px_rgba(0,29,243,0.75)] transition-[left,opacity,transform] ${MOVE} ${
              activeTab ? "opacity-100 scale-100" : "opacity-0 scale-50"
            }`}
            style={{ left: `calc(${activeIndex < 0 ? 50 : ((activeIndex + 0.5) / N) * 100}% )` }}
          >
            {activeTab && <Icon name={activeTab.icon} fill size={26} />}
          </span>

          <ul className="relative grid grid-cols-5 pb-[env(safe-area-inset-bottom)] md:pb-0">
            {tabs.map(({ to, label, icon, match, wa }) => {
              if (wa) {
                return (
                  <li key={label}>
                    <a
                      href={WA_URL("Halo Huniaja, saya ingin bertanya tentang properti.")}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Chat tim Huniaja lewat WhatsApp"
                      className={`${itemClass} text-slate-400 hover:text-slate-600`}
                    >
                      <Icon name={icon} size={24} />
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
                    className={`${itemClass} ${active ? "text-[#001DF3] font-bold" : "text-slate-400 hover:text-slate-600"}`}
                  >
                    <Icon name={icon} size={24} className={`transition-opacity ${MOVE} ${active ? "opacity-0" : "opacity-100"}`} />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        </div>
      </nav>
    </>
  );
}
