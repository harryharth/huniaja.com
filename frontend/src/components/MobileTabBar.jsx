import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { WA_URL } from "./ChatWidget";
import Icon from "./Icon";

const N = 5; // jumlah menu; posisi lingkaran dan lekukan dihitung dari urutan menu
const MOVE = "duration-300 ease-out motion-reduce:transition-none";

/* Lekukan berbentuk U di tepi atas bar, membungkus lingkaran aktif dengan celah 5px.
   Lingkaran 52px, atasnya 8px di atas garis bar, jadi pusatnya 18px di bawah garis bar.
   Gambar mask: SVG 2000x300 px berisi bidang penuh dengan lekukan halus di x = 1000. */
const MASK_W = 2000;
const NOTCH_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${MASK_W}" height="300" viewBox="0 0 ${MASK_W} 300">` +
  `<path d="M0 0H953C962 0 969 8 969 18A31 31 0 0 0 1031 18C1031 8 1038 0 1047 0H${MASK_W}V300H0Z"/></svg>`;
const NOTCH_IMG = `url("data:image/svg+xml,${encodeURIComponent(NOTCH_SVG)}")`;

// Jarak kiri-kanan baris menu. Lekukan (lebar 94px termasuk bahu) di menu paling kiri/kanan
// harus utuh di bagian lurus bar, tidak menabrak sudut bulat 24px.
const PAD = 44;
// Pusat menu ke-i = c * lebar bar + PAD * (1 - 2c), dengan c = (i + 0.5) / N.
const centerOf = (c) => `calc(${(c * 100).toFixed(2)}% + ${(PAD * (1 - 2 * c)).toFixed(1)}px)`;

// Posisi x gambar mask agar pusat lekukan jatuh di pusat menu ke-i.
// Persentase pada mask-position dihitung dari (lebar bar - lebar gambar), jadi ditambah koreksi piksel.
const notchStyle = (index) => {
  const c = index < 0 ? -1 : (index + 0.5) / N; // tanpa menu aktif: lekukan disembunyikan di luar bar
  const pos = `calc(${(c * 100).toFixed(2)}% + ${(c * MASK_W - MASK_W / 2 + PAD * (1 - 2 * c)).toFixed(1)}px) 0`;
  return {
    WebkitMaskImage: NOTCH_IMG,
    maskImage: NOTCH_IMG,
    WebkitMaskSize: `${MASK_W}px 300px`,
    maskSize: `${MASK_W}px 300px`,
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskPosition: pos,
    maskPosition: pos,
  };
};

// Menu bawah ala aplikasi: bar putih bersudut bulat besar; menu aktif menjadi lingkaran biru Huniaja
// yang duduk di dalam lekukan, lalu meluncur bersama lekukannya saat pindah menu.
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

  const itemClass =
    "relative h-[76px] w-full flex items-center justify-center rounded-2xl text-[#344054] hover:text-[#001DF3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40";
  // Label hanya terlihat di bawah menu aktif; menu lain tetap punya label untuk pembaca layar.
  const labelClass = (active) =>
    active ? "absolute inset-x-0 bottom-2 text-center text-[11px] font-bold text-[#001DF3] leading-none" : "sr-only";

  return (
    <>
      {/* ruang kosong agar isi halaman tidak tertutup menu */}
      <div className="lg:hidden bg-[#0A1033] h-[calc(5.5rem+env(safe-area-inset-bottom))] md:h-[calc(6.5rem+env(safe-area-inset-bottom))]" aria-hidden="true" />
      <nav aria-label="Menu utama" className="lg:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none">
        <div className="mx-auto max-w-[560px] md:px-3 md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="relative pointer-events-auto">
          {/* bar putih dengan lekukan; bayangan di pembungkus agar ikut bentuk lekukan */}
          <div className="absolute inset-0 [filter:drop-shadow(0_-4px_16px_rgba(16,24,40,0.10))]" aria-hidden="true">
            <div
              className={`h-full bg-white rounded-t-[24px] md:rounded-[24px] transition-[mask-position,-webkit-mask-position] ${MOVE}`}
              style={notchStyle(activeIndex)}
            />
          </div>

          {/* lingkaran menu aktif, duduk di dalam lekukan */}
          <span
            aria-hidden="true"
            className={`absolute -top-2 w-[52px] h-[52px] -ml-[26px] rounded-full bg-[#001DF3] text-white flex items-center justify-center shadow-[0_8px_18px_-6px_rgba(0,29,243,0.7)] transition-[left,opacity,transform] ${MOVE} ${
              activeTab ? "opacity-100 scale-100" : "opacity-0 scale-50"
            }`}
            style={{ left: activeIndex < 0 ? "50%" : centerOf((activeIndex + 0.5) / N) }}
          >
            {activeTab && <Icon name={activeTab.icon} strong size={26} />}
          </span>

          <ul className="relative grid grid-cols-5 px-[44px] pb-[env(safe-area-inset-bottom)] md:pb-0">
            {tabs.map(({ to, label, icon, match, wa }) => {
              if (wa) {
                return (
                  <li key={label}>
                    <a
                      href={WA_URL("Halo Huniaja, saya ingin bertanya tentang properti.")}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Chat tim Huniaja lewat WhatsApp"
                      className={itemClass}
                    >
                      <Icon name={icon} size={26} />
                      <span className="sr-only">{label}</span>
                    </a>
                  </li>
                );
              }
              const active = match(pathname);
              return (
                <li key={label}>
                  <Link to={to} aria-label={label} aria-current={active ? "page" : undefined} className={itemClass}>
                    <Icon name={icon} size={26} className={`transition-opacity ${MOVE} ${active ? "opacity-0" : "opacity-100"}`} />
                    <span className={labelClass(active)}>{label}</span>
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
