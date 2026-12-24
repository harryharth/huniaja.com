import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { userApi } from "../lib/market";
import Icon from "./Icon";

/* Menu bawah HP/tablet (bagian dari kerangka global): bar putih dengan lekukan U; menu aktif menjadi
   bola biru di dalam lekukan. Bola dan lekukan adalah SATU penanda yang digeser bersama dengan
   transform translateX + transisi CSS ±320ms ease-out ke menu baru (tidak muncul/hilang per menu).
   Saat halaman pertama dimuat (atau lebar layar berubah) penanda langsung di menu aktif tanpa animasi;
   prefers-reduced-motion: tanpa animasi geser.
   Ikon saja (tanpa teks) untuk semua peran; nama menu tetap ada di aria-label dan title.
   Tampil juga di Profil dan Dashboard. Disembunyikan saat keyboard HP atau jendela modal terbuka.
   Notifikasi ada di header (lonceng). */

const H = 88; // tinggi area menu (bar + ruang bola di atasnya)
const TOP = 40; // garis atas bar
const BAR = H - TOP; // tinggi bar putih (48px)
const R = 24; // sudut atas bar
const BALL = 46;
const REST = TOP + 10; // pusat bola saat duduk di lekukan
const N = 5;
// satu kurva dan durasi untuk bola + lekukan, supaya bergerak bersamaan
const SLIDE = "transition-[transform,opacity] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

// Jarak tepi: pusat menu paling kiri/kanan minimal 68px dari tepi, supaya lekukan (lebar 80px)
// tetap di bagian lurus bar dan tidak menabrak sudut bulat.
const geom = (W) => {
  const pad = Math.max(12, (68 - W / (2 * N)) / (1 - 1 / N));
  const slot = (W - 2 * pad) / N;
  return { pad, slot, cx: (i) => pad + slot * (i + 0.5) };
};

// bar putih tanpa lekukan (lekukan dipotong lewat mask yang bisa digeser)
const barPath = (W) => `M0,${TOP + R} Q0,${TOP} ${R},${TOP} L${W - R},${TOP} Q${W},${TOP} ${W},${TOP + R} L${W},${H} L0,${H} Z`;
// bentuk lekukan U berpusat di x=0 (lebar 80px, dalam 36px); dipakai sebagai potongan hitam di mask
const NOTCH = `M-41,${TOP - 2} L-40,${TOP} C-28,${TOP} -28,${TOP + 36} 0,${TOP + 36} C28,${TOP + 36} 28,${TOP} 40,${TOP} L41,${TOP - 2} Z`;

function buzz() {
  try {
    if (navigator.vibrate) navigator.vibrate(8);
  } catch (e) {
    /* tidak didukung */
  }
}

const NO_KEYBOARD = /^(checkbox|radio|button|submit|reset|range|color|file|image|hidden)$/i;
const isTyping = (el) =>
  !!el && (el.isContentEditable || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el.tagName === "INPUT" && !NO_KEYBOARD.test(el.type)));

// true saat keyboard HP terbuka (kolom isian aktif di perangkat sentuh) atau ada jendela modal yang tampil
function useShouldHide() {
  const [typing, setTyping] = useState(false);
  const [modal, setModal] = useState(false);
  useEffect(() => {
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    const sync = () => setTyping(coarse && isTyping(document.activeElement));
    const onOut = () => setTimeout(sync, 0);
    document.addEventListener("focusin", sync);
    document.addEventListener("focusout", onOut);

    let raf = 0;
    const check = () => {
      raf = 0;
      const open = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].some((d) => d.getClientRects().length > 0);
      setModal(open);
    };
    const mo = new MutationObserver(() => {
      if (!raf) raf = requestAnimationFrame(check);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    check();
    return () => {
      document.removeEventListener("focusin", sync);
      document.removeEventListener("focusout", onOut);
      mo.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  return typing || modal;
}

const DASH = (p) => p === "/dashboard" || p === "/akun";
const TX_MENUS = ["transaksi", "pembelian", "keuangan"];
const loginTo = (next) => `/login?next=${encodeURIComponent(next)}`;

// Level mitra (Newbie, Bronze, ...) dari /affiliate/me; dimuat sekali per sesi halaman, tidak ditebak.
let levelCache = null;
function useMitraLevel(on) {
  const [name, setName] = useState(levelCache || "");
  useEffect(() => {
    if (!on || levelCache) return undefined;
    let live = true;
    userApi
      .get("/affiliate/me")
      .then(({ data }) => {
        const n = data && data.level && data.level.name;
        if (n) levelCache = n;
        if (live && n) setName(n);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [on]);
  return on ? name : "";
}

// Menu bawah per peran (master prompt navigasi bagian 8). Item tengah (index 2) diberi lingkaran biru muda.
// Academy mitra dibuka lewat Dashboard dan drawer, jadi menu=akademi menyalakan Dashboard.
// Developer: "Penjualan" belum punya halaman sendiri, jadi diarahkan ke Transaksi.
function tabsFor(user, pathname, menu) {
  const role = user ? user.role : "";
  const onDash = DASH(pathname);
  const dashHome = (p) => p === "/dashboard" && (!menu || menu === "home");
  const profil = { to: user ? "/akun" : loginTo("/akun"), label: "Profil", icon: "person" };
  if (role === "agent") {
    const home = ["akademi", "alat"];
    const mine = [...home, "katalog", "pemasaran", "prospek", "pembeli", "komisi", "keuangan"];
    return [
      { to: "/dashboard", label: "Dashboard", icon: "apps", match: (p) => dashHome(p) || (onDash && home.includes(menu)) },
      { to: "/dashboard?menu=katalog", label: "Properti", icon: "home_work", match: (p) => onDash && ["katalog", "pemasaran"].includes(menu) },
      { to: "/dashboard?menu=prospek", label: "Prospek", icon: "family_restroom", match: (p) => onDash && ["prospek", "pembeli"].includes(menu) },
      { to: "/dashboard?menu=komisi", label: "Komisi", icon: "payments", match: (p) => onDash && ["komisi", "keuangan"].includes(menu) },
      { ...profil, match: (p) => onDash && !dashHome(p) && !mine.includes(menu) },
    ];
  }
  if (role === "developer") {
    const mine = ["proyek", "kontrak", "pks", "prospek", "pembeli", "transaksi", "cicilan", "keuangan", "laporan"];
    return [
      { to: "/dashboard", label: "Dashboard", icon: "apps", match: dashHome },
      { to: "/dashboard?menu=proyek", label: "Proyek", icon: "apartment", match: (p) => onDash && ["proyek", "kontrak", "pks"].includes(menu) },
      { to: "/dashboard?menu=prospek", label: "Prospek", icon: "family_restroom", match: (p) => onDash && ["prospek", "pembeli"].includes(menu) },
      { to: "/dashboard?menu=transaksi", label: "Penjualan", icon: "trending_up", match: (p) => onDash && ["transaksi", "cicilan", "keuangan", "laporan"].includes(menu) },
      { ...profil, match: (p) => onDash && !dashHome(p) && !mine.includes(menu) },
    ];
  }
  if (!user) {
    // Pengunjung: Beranda · Cari · Favorit · Developer · Akun
    return [
      { to: "/", label: "Beranda", icon: "home", match: (p) => p === "/" },
      {
        to: "/cari-properti",
        label: "Cari",
        icon: "search",
        match: (p) => ["/cari-properti", "/beli", "/properti/", "/proyek", "/bandingkan"].some((x) => p === x || p.startsWith(x.endsWith("/") ? x : `${x}/`)),
      },
      { to: "/wishlist", label: "Favorit", icon: "favorite", match: (p) => p.startsWith("/wishlist") },
      { to: "/developer", label: "Developer", icon: "domain", match: (p) => p === "/developer" || p.startsWith("/developer/") },
      { ...profil, label: "Akun", match: (p) => p === "/login" },
    ];
  }
  // Pembeli: Beranda · Cari · Favorit · Transaksi · Profil
  return [
    { to: "/", label: "Beranda", icon: "home", match: (p) => p === "/" },
    {
      to: "/cari-properti",
      label: "Cari",
      icon: "search",
      match: (p) => ["/cari-properti", "/beli", "/properti/", "/proyek", "/bandingkan"].some((x) => p === x || p.startsWith(x.endsWith("/") ? x : `${x}/`)),
    },
    { to: "/wishlist", label: "Favorit", icon: "favorite", match: (p) => p.startsWith("/wishlist") || (onDash && menu === "favorit") },
    {
      to: user ? "/dashboard?menu=transaksi" : loginTo("/dashboard?menu=transaksi"),
      label: "Transaksi",
      icon: "receipt_check",
      match: (p) => onDash && TX_MENUS.includes(menu),
    },
    { ...profil, match: (p) => onDash && menu !== "favorit" && !TX_MENUS.includes(menu) },
  ];
}

export default function MobileTabBar() {
  const { pathname, search } = useLocation();
  const { user } = useAuth();
  const hidden = useShouldHide();
  const menu = DASH(pathname) ? new URLSearchParams(search).get("menu") || "" : "";
  const role = user ? user.role : "";
  const level = useMitraLevel(role === "agent");

  const tabs = tabsFor(user, pathname, menu);
  const active = tabs.findIndex((t) => t.match(pathname));
  const roleNav = role === "agent" || role === "developer";

  const wrapRef = useRef(null);
  const maskId = `hj-tab-notch-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [W, setW] = useState(0);
  // transisi baru dinyalakan setelah penanda tergambar di posisi awal (tidak ada geser saat halaman dimuat)
  const [ready, setReady] = useState(false);
  // menu aktif terakhir: saat tidak ada menu aktif, penanda memudar di tempat (tidak meluncur)
  const [last, setLast] = useState(active);
  if (active >= 0 && active !== last) setLast(active);
  const idx = active >= 0 ? active : last;
  const shown = active >= 0;

  // ukur lebar bar
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const measure = () => setW(el.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Lebar baru (muat pertama, putar layar): matikan transisi, gambar posisi akhir, lalu nyalakan lagi
  // dua frame kemudian. Jadi penanda tidak pernah meluncur dari x=0 atau berkedip saat halaman dimuat.
  useLayoutEffect(() => {
    if (!W) return undefined;
    setReady(false);
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, [W]);

  const g = W ? geom(W) : null;
  const x = g && idx >= 0 ? g.cx(idx) : 0;
  const slide = ready ? SLIDE : "";

  return (
    <>
      {/* Ruang kosong agar seluruh isi halaman (termasuk baris paling bawah footer) tidak tertutup menu:
          tinggi bar + bagian bola yang menonjol di atas bar + jarak napas + safe-area iPhone.
          Warna mengikuti footer / latar dashboard. */}
      <div
        className={`lg:hidden ${DASH(pathname) ? "bg-[#F5F6FA]" : "bg-[#0A1033]"}`}
        style={{ height: `calc(${BAR + 28}px + env(safe-area-inset-bottom))` }}
        aria-hidden="true"
      />
      <nav
        aria-label="Menu bawah"
        inert={hidden}
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 pointer-events-none pb-[env(safe-area-inset-bottom)] transition-transform duration-200 motion-reduce:transition-none ${
          hidden ? "translate-y-full" : "translate-y-0"
        }`}
      >
        <div ref={wrapRef} className="relative mx-auto max-w-[560px]" style={{ height: H }}>
          {/* bar putih dengan lekukan; bayangan mengikuti bentuk path */}
          <svg
            className="absolute inset-0 w-full overflow-visible [filter:drop-shadow(0_-3px_10px_rgba(16,24,40,0.14))]"
            width={W || "100%"}
            height={H}
            viewBox={W ? `0 0 ${W} ${H}` : undefined}
            aria-hidden="true"
          >
            {W > 0 && (
              <>
                <defs>
                  <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
                    <rect x="0" y="0" width={W} height={H} fill="#fff" />
                    {/* lekukan: digeser bersama bola dengan transform yang sama */}
                    <g className={slide} style={{ transform: `translateX(${x}px)`, opacity: shown ? 1 : 0 }}>
                      <path d={NOTCH} fill="#000" />
                    </g>
                  </mask>
                </defs>
                <path d={barPath(W)} fill="#fff" mask={`url(#${maskId})`} />
              </>
            )}
          </svg>

          {/* bola biru menu aktif: satu penanda yang meluncur ke menu baru */}
          {g && idx >= 0 && (
            <div
              aria-hidden="true"
              className={`absolute top-0 left-0 will-change-transform ${slide}`}
              style={{ transform: `translateX(${x - BALL / 2}px)`, opacity: shown ? 1 : 0 }}
            >
              <div
                className="rounded-full bg-[#001DF3] text-white flex items-center justify-center shadow-[0_8px_18px_rgba(0,29,243,0.35)]"
                style={{ width: BALL, height: BALL, marginTop: REST - BALL / 2 }}
              >
                <Icon name={tabs[idx].icon} strong size={23} />
              </div>
            </div>
          )}

          <ul className="absolute inset-x-0 bottom-0" style={{ top: TOP }}>
            {g &&
              tabs.map(({ to, label, icon }, i) => {
                const isActive = i === active;
                const on = isActive; // ikon menu aktif ada di dalam bola
                const middle = roleNav && i === 2;
                const badge = role === "agent" && label === "Profil" && level;
                return (
                  <li key={label} className="absolute top-0 bottom-0" style={{ left: g.cx(i) - g.slot / 2, width: g.slot }}>
                    <Link
                      to={to}
                      onClick={buzz}
                      aria-label={badge ? `${label}, level ${level}` : label}
                      title={label}
                      aria-current={isActive ? "page" : undefined}
                      className="pointer-events-auto absolute inset-x-0 top-0 bottom-0 min-h-[44px] flex items-center justify-center rounded-2xl text-[#344054] hover:text-[#001DF3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40"
                    >
                      {/* ikon saja; disembunyikan saat aktif karena ikon pindah ke bola biru */}
                      <span className="relative w-10 h-10 flex items-center justify-center">
                        {middle && (
                          <span aria-hidden="true" className={`absolute inset-0 rounded-full bg-[#001DF3]/[0.09] ring-1 ring-[#001DF3]/20 transition-opacity duration-200 motion-reduce:transition-none ${on ? "opacity-0" : "opacity-100"}`} />
                        )}
                        <Icon name={icon} size={23} className={`relative transition-opacity duration-200 motion-reduce:transition-none ${middle ? "text-[#001DF3]" : ""} ${on ? "opacity-0" : "opacity-100"}`} />
                        {badge && !on && (
                          <span aria-hidden="true" className="absolute -top-1.5 left-1/2 ml-1 max-w-[56px] truncate rounded-full bg-[#00B512] px-1.5 py-px text-[9px] font-bold leading-[13px] text-white shadow-sm">
                            {level}
                          </span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
          </ul>
          {/* area aman di bawah bar (iPhone) */}
          <div className="absolute inset-x-0 top-full bg-white h-[env(safe-area-inset-bottom)]" aria-hidden="true" />
        </div>
      </nav>
    </>
  );
}
