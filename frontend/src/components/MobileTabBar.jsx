import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion, MotionConfig, useReducedMotion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import Icon from "./Icon";

/* Menu bawah HP/tablet: satu pil kaca mengambang berisi 4 menu.
   Menu aktif mendapat sorotan biru muda yang meluncur (shared layout framer-motion) dan menampilkan labelnya.
   Notifikasi ada di header (lonceng), Chat dan Simulasi KPR ada di menu ☰ dan ubin beranda. */

const SPRING = { type: "spring", stiffness: 430, damping: 30, mass: 0.9 }; // ±420 ms dengan sedikit pantulan
const ACTIVE = "#001DF3";
const IDLE = "#7A8394";

function buzz() {
  try {
    if (navigator.vibrate) navigator.vibrate(8);
  } catch (e) {
    /* tidak didukung */
  }
}

// Saat menggulir ke bawah pil turun sedikit dan mengecil, saat menggulir ke atas kembali.
function useScrollTuck() {
  const [tucked, setTucked] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    last.current = window.scrollY;
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = window.scrollY;
        const d = y - last.current;
        if (Math.abs(d) > 6) {
          setTucked(d > 0 && y > 120);
          last.current = y;
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return tucked;
}

export default function MobileTabBar() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const reduce = useReducedMotion();
  const tucked = useScrollTuck();

  const tabs = [
    { to: "/", label: "Beranda", icon: "home", match: (p) => p === "/" },
    { to: "/cari-properti", label: "Cari", icon: "search", match: (p) => p.startsWith("/cari-properti") || p.startsWith("/properti") },
    { to: "/wishlist", label: "Wishlist", icon: "favorite", match: (p) => p.startsWith("/wishlist") },
    { to: user ? "/akun" : "/login", label: "Akun", icon: "person", match: (p) => p.startsWith("/akun") || p.startsWith("/dashboard") },
  ];

  return (
    <MotionConfig reducedMotion="user">
      {/* ruang kosong agar isi halaman tidak tertutup menu */}
      <div className="lg:hidden bg-[#0A1033] h-[calc(6rem+env(safe-area-inset-bottom))]" aria-hidden="true" />
      <nav
        aria-label="Menu utama"
        className="lg:hidden fixed z-40 inset-x-3 bottom-[calc(16px+env(safe-area-inset-bottom))] pointer-events-none"
      >
        <motion.div
          className="mx-auto max-w-[480px] pointer-events-auto"
          animate={tucked && !reduce ? { y: 8, scale: 0.96 } : { y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
        >
          <ul className="h-16 px-1.5 rounded-full bg-white/85 backdrop-blur-xl [-webkit-backdrop-filter:blur(24px)] shadow-[0_10px_28px_rgba(16,24,40,0.14)] ring-1 ring-white/90 flex items-center justify-between">
            {tabs.map(({ to, label, icon, match }) => {
              const active = match(pathname);
              return (
                <motion.li key={label} layout transition={SPRING} className="relative">
                  {active && (
                    <motion.span
                      layoutId="hj-tab-highlight"
                      transition={SPRING}
                      className="absolute inset-0 rounded-full bg-[#E9EDFF]"
                      style={{ borderRadius: 999 }}
                      aria-hidden="true"
                    />
                  )}
                  <Link
                    to={to}
                    onClick={buzz}
                    aria-label={label}
                    aria-current={active ? "page" : undefined}
                    className="relative h-[52px] min-w-[52px] px-3.5 rounded-full flex items-center justify-center gap-1.5 text-[13px] font-bold transition-[transform,color] duration-150 active:scale-[0.94] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40"
                    style={{ color: active ? ACTIVE : IDLE }}
                  >
                    <motion.span
                      layout="position"
                      transition={SPRING}
                      className="flex"
                      initial={false}
                      animate={active ? { scale: [0.9, 1.06, 1] } : { scale: 1 }}
                    >
                      <Icon name={icon} size={24} strong={active} />
                    </motion.span>
                    {active && (
                      <motion.span
                        key={`${label}-text`}
                        layout="position"
                        initial={{ opacity: 0, x: -4 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.25, ease: "easeOut", delay: 0.05 }}
                        className="whitespace-nowrap leading-none"
                        aria-hidden="true"
                      >
                        {label}
                      </motion.span>
                    )}
                  </Link>
                </motion.li>
              );
            })}
          </ul>
        </motion.div>
      </nav>
    </MotionConfig>
  );
}
