import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { userApi } from "../lib/market";
import Icon from "./Icon";
import { WA_URL } from "./ChatWidget";

/* Menu bawah HP/tablet (bagian dari kerangka global): bar putih dengan lekukan U; menu aktif menjadi
   bola biru di dalam lekukan. Pindah menu: bola terangkat, melompat melengkung ke menu baru, lalu
   mendarat dengan pegas; lekukan lama menutup dan lekukan baru terbuka dengan sedikit overshoot.
   Ikon saja (tanpa teks) untuk semua peran; nama menu tetap ada di aria-label dan title.
   Tampil juga di Profil dan Dashboard. Disembunyikan saat keyboard HP atau jendela modal terbuka.
   Notifikasi ada di header (lonceng). */

const H = 88; // tinggi area menu (bar + ruang bola di atasnya)
const TOP = 40; // garis atas bar
const BAR = H - TOP; // tinggi bar putih (48px)
const R = 24; // sudut atas bar
const BALL = 46;
const REST = TOP + 10; // pusat bola saat duduk di lekukan
const DUR = 620;
const ease = (t) => 1 - Math.pow(1 - t, 3);
const spring = (t) => 1 - Math.exp(-6 * t) * Math.cos(9 * t);
const N = 5;

// Jarak tepi: pusat menu paling kiri/kanan minimal 68px dari tepi, supaya lekukan (lebar 80px)
// tetap di bagian lurus bar dan tidak menabrak sudut bulat.
const geom = (W) => {
  const pad = Math.max(12, (68 - W / (2 * N)) / (1 - 1 / N));
  const slot = (W - 2 * pad) / N;
  return { pad, slot, cx: (i) => pad + slot * (i + 0.5) };
};

function barPath(W, notches) {
  const notch = (x, d) => {
    const w = 30;
    const dep = 36 * d;
    return `L${x - w - 10},${TOP} C${x - w + 2},${TOP} ${x - w + 2},${TOP + dep} ${x},${TOP + dep} C${x + w - 2},${TOP + dep} ${x + w - 2},${TOP} ${x + w + 10},${TOP} `;
  };
  let p = `M0,${TOP + R} Q0,${TOP} ${R},${TOP} `;
  notches
    .filter((n) => n[1] > 0.001)
    .sort((a, b) => a[0] - b[0])
    .forEach(([x, d]) => (p += notch(x, d)));
  return p + `L${W - R},${TOP} Q${W},${TOP} ${W},${TOP + R} L${W},${H} L0,${H} Z`;
}

function buzz() {
  try {
    if (navigator.vibrate) navigator.vibrate(8);
  } catch (e) {
    /* tidak didukung */
  }
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

// HP (< 768px). Tablet tetap memakai tab Favorit karena header tablet sudah punya tombol "Hubungi Tim Huniaja".
function useNarrow() {
  const q = "(max-width: 767px)";
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(q).matches);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const m = window.matchMedia(q);
    const on = () => setNarrow(m.matches);
    on();
    if (m.addEventListener) m.addEventListener("change", on);
    else m.addListener(on);
    return () => (m.removeEventListener ? m.removeEventListener("change", on) : m.removeListener(on));
  }, []);
  return narrow;
}

// Jumlah balasan Huniaja Customer Care yang belum dibaca (disiarkan LiveDeskWidget).
function useLiveDeskUnread() {
  const [n, setN] = useState(() => (typeof window !== "undefined" && window.__hjLdUnread) || 0);
  useEffect(() => {
    const on = (e) => setN((e.detail && e.detail.count) || 0);
    window.addEventListener("huniaja:livedesk-unread", on);
    return () => window.removeEventListener("huniaja:livedesk-unread", on);
  }, []);
  return n;
}

// Tab "Customer Care" (HP, label dua baris di bawah ikon): membuka widget Huniaja Customer Care lewat atribut data-livedesk.
// Bila server chat belum aktif, tautan ini tetap membuka WhatsApp seperti tombol hijau lama.
const CHAT_TAB = { chat: true, to: WA_URL("Halo Huniaja, saya ingin konsultasi properti."), label: "Customer Care", icon: "chat", match: () => false };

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
function tabsFor(user, pathname, menu, narrow) {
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
    // Pengunjung: Beranda · Cari · Favorit (HP: Customer Care) · Developer · Akun
    return [
      { to: "/", label: "Beranda", icon: "home", match: (p) => p === "/" },
      {
        to: "/cari-properti",
        label: "Cari",
        icon: "search",
        match: (p) => ["/cari-properti", "/beli", "/properti/", "/proyek", "/bandingkan"].some((x) => p === x || p.startsWith(x.endsWith("/") ? x : `${x}/`)),
      },
      narrow ? CHAT_TAB : { to: "/wishlist", label: "Favorit", icon: "favorite", match: (p) => p.startsWith("/wishlist") },
      { to: "/developer", label: "Developer", icon: "domain", match: (p) => p === "/developer" || p.startsWith("/developer/") },
      { ...profil, label: "Akun", match: (p) => p === "/login" },
    ];
  }
  // Pembeli: Beranda · Cari · Favorit (HP: Customer Care) · Transaksi · Profil
  return [
    { to: "/", label: "Beranda", icon: "home", match: (p) => p === "/" },
    {
      to: "/cari-properti",
      label: "Cari",
      icon: "search",
      match: (p) => ["/cari-properti", "/beli", "/properti/", "/proyek", "/bandingkan"].some((x) => p === x || p.startsWith(x.endsWith("/") ? x : `${x}/`)),
    },
    narrow ? CHAT_TAB : { to: "/wishlist", label: "Favorit", icon: "favorite", match: (p) => p.startsWith("/wishlist") || (onDash && menu === "favorit") },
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
  const narrow = useNarrow();
  const ldUnread = useLiveDeskUnread();

  const tabs = tabsFor(user, pathname, menu, narrow);
  const active = tabs.findIndex((t) => t.match(pathname));
  const roleNav = role === "agent" || role === "developer";

  const wrapRef = useRef(null);
  const pathRef = useRef(null);
  const ballRef = useRef(null);
  const anim = useRef({ raf: 0, cur: -1, x: 0, W: 0 });
  const [W, setW] = useState(0);
  const [ballIdx, setBallIdx] = useState(active); // ikon di dalam bola
  const [onIdx, setOnIdx] = useState(active); // menu yang ikonnya disembunyikan (karena sedang di dalam bola)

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

  useLayoutEffect(() => {
    if (!W || !pathRef.current || !ballRef.current) return undefined;
    const a = anim.current;
    const { cx } = geom(W);
    const path = pathRef.current;
    const ball = ballRef.current;
    const draw = (n) => path.setAttribute("d", barPath(W, n));
    const place = (x, y, s = 1) => {
      a.x = x;
      ball.style.transform = `translate(${x - BALL / 2}px, ${y - BALL / 2}px) scale(${s})`;
    };
    const settle = (i) => {
      a.cur = i;
      draw(i >= 0 ? [[cx(i), 1]] : []);
      if (i >= 0) place(cx(i), REST, 1);
      else place(a.x || W / 2, REST + 30, 0);
      ball.style.opacity = i >= 0 ? "1" : "0";
      setBallIdx(i);
      setOnIdx(i);
    };

    cancelAnimationFrame(a.raf);
    const widthChanged = a.W !== W;
    a.W = W;
    // tanpa animasi: muat pertama, lebar berubah, tanpa menu aktif sebelum/sesudah, atau reduced motion
    if (a.cur === active || a.cur < 0 || active < 0 || widthChanged || reducedMotion()) {
      settle(active);
      return undefined;
    }

    const from = a.x;
    const to = cx(active);
    let swapped = false;
    setOnIdx(-1); // ikon menu lama muncul lagi di bar
    const t0 = performance.now();
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / DUR);
      const lift = Math.min(1, t / 0.2);
      const fly = Math.min(1, Math.max(0, (t - 0.12) / 0.5));
      const land = Math.max(0, (t - 0.55) / 0.45);
      const x = from + (to - from) * ease(fly);
      const arc = Math.sin(Math.PI * fly) * 46;
      const y = REST - 16 * ease(lift) * (1 - land) - arc + (land > 0 ? (1 - spring(land)) * 6 : 0);
      place(x, y);
      draw([
        [from, 1 - ease(lift)],
        [to, land > 0 ? Math.min(1.18, spring(land)) : 0],
      ]);
      if (!swapped && fly > 0.5) {
        swapped = true;
        setBallIdx(active);
      }
      if (t < 1) a.raf = requestAnimationFrame(frame);
      else settle(active);
    };
    a.raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(a.raf);
  }, [active, W]);

  const g = W ? geom(W) : null;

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
            <path ref={pathRef} fill="#fff" />
          </svg>

          {/* bola biru menu aktif (penanda menu yang sedang dibuka) */}
          <div
            ref={ballRef}
            aria-hidden="true"
            className="absolute left-0 top-0 rounded-full bg-[#001DF3] text-white flex items-center justify-center shadow-[0_8px_18px_rgba(0,29,243,0.35)] will-change-transform opacity-0"
            style={{ width: BALL, height: BALL }}
          >
            {ballIdx >= 0 && <Icon name={tabs[ballIdx].icon} strong size={23} />}
          </div>

          <ul className="absolute inset-x-0 bottom-0" style={{ top: TOP }}>
            {g &&
              tabs.map(({ to, label, icon, chat }, i) => {
                const isActive = i === active;
                const on = i === onIdx;
                const middle = roleNav && i === 2;
                const badge = role === "agent" && label === "Profil" && level;
                const unread = chat ? ldUnread : 0;
                const Tag = chat ? "a" : Link;
                const dest = chat ? { href: to, target: "_blank", rel: "noopener noreferrer", "data-livedesk": "" } : { to };
                return (
                  <li key={label} className="absolute top-0 bottom-0" style={{ left: g.cx(i) - g.slot / 2, width: g.slot }}>
                    <Tag
                      {...dest}
                      onClick={buzz}
                      aria-label={badge ? `${label}, level ${level}` : unread ? `${label}, ${unread} pesan baru` : label}
                      title={label}
                      aria-current={isActive ? "page" : undefined}
                      className="pointer-events-auto absolute inset-x-0 top-0 bottom-0 min-h-[44px] flex items-center justify-center rounded-2xl text-[#344054] hover:text-[#001DF3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40"
                    >
                      {/* ikon saja; disembunyikan saat aktif karena ikon pindah ke bola biru */}
                      <span className={chat ? "relative flex flex-col items-center justify-center gap-[3px] pt-0.5" : "relative w-10 h-10 flex items-center justify-center"}>
                        {middle && (
                          <span aria-hidden="true" className={`absolute inset-0 rounded-full bg-[#001DF3]/[0.09] ring-1 ring-[#001DF3]/20 transition-opacity duration-200 motion-reduce:transition-none ${on ? "opacity-0" : "opacity-100"}`} />
                        )}
                        <Icon name={icon} size={chat ? 21 : 23} className={`relative transition-opacity duration-200 motion-reduce:transition-none ${middle ? "text-[#001DF3]" : ""} ${on ? "opacity-0" : "opacity-100"}`} />
                        {badge && !on && (
                          <span aria-hidden="true" className="absolute -top-1.5 left-1/2 ml-1 max-w-[56px] truncate rounded-full bg-[#00B512] px-1.5 py-px text-[9px] font-bold leading-[13px] text-white shadow-sm">
                            {level}
                          </span>
                        )}
                        {unread > 0 && (
                          <span aria-hidden="true" className="absolute -top-1.5 left-1/2 ml-1.5 min-w-[18px] h-[18px] rounded-full bg-[#E11D48] px-1 text-[10px] font-extrabold leading-[14px] text-white text-center border-2 border-white">
                            {unread > 9 ? "9+" : unread}
                          </span>
                        )}
                        {chat && (
                          <span className="block text-center text-[9.5px] font-bold leading-[10px] tracking-[-0.01em]">
                            Customer
                            <br />
                            Care
                          </span>
                        )}
                      </span>
                    </Tag>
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
