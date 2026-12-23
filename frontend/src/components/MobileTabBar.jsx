import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Icon from "./Icon";

/* Menu bawah HP/tablet (bagian dari kerangka global): bar putih dengan lekukan U; menu aktif menjadi
   bola biru di dalam lekukan. Pindah menu: bola terangkat, melompat melengkung ke menu baru, lalu
   mendarat dengan pegas; lekukan lama menutup dan lekukan baru terbuka dengan sedikit overshoot.
   Tampil juga di Profil dan Dashboard. Disembunyikan saat keyboard HP atau jendela modal terbuka.
   Notifikasi ada di header (lonceng). */

const H = 96; // tinggi area menu (bar + ruang bola di atasnya)
const TOP = 40; // garis atas bar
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

const DASH = (p) => p === "/dashboard" || p === "/akun";
const TX_MENUS = ["transaksi", "pembelian", "keuangan"];
const loginTo = (next) => `/login?next=${encodeURIComponent(next)}`;

export default function MobileTabBar() {
  const { pathname, search } = useLocation();
  const { user } = useAuth();
  const hidden = useShouldHide();
  const menu = DASH(pathname) ? new URLSearchParams(search).get("menu") || "" : "";

  const tabs = [
    { to: "/", label: "Beranda", icon: "home", match: (p) => p === "/" },
    {
      to: "/cari-properti",
      label: "Cari",
      icon: "search",
      match: (p) => ["/cari-properti", "/beli", "/properti/", "/proyek", "/bandingkan"].some((x) => p === x || p.startsWith(x.endsWith("/") ? x : `${x}/`)),
    },
    { to: "/wishlist", label: "Favorit", icon: "favorite", match: (p) => p.startsWith("/wishlist") || (DASH(p) && menu === "favorit") },
    {
      to: user ? "/dashboard?menu=transaksi" : loginTo("/dashboard?menu=transaksi"),
      label: "Transaksi",
      icon: "compare_arrows",
      match: (p) => DASH(p) && TX_MENUS.includes(menu),
    },
    {
      to: user ? "/akun" : loginTo("/akun"),
      label: "Profil",
      icon: "person",
      match: (p) => DASH(p) && menu !== "favorit" && !TX_MENUS.includes(menu),
    },
  ];
  const active = tabs.findIndex((t) => t.match(pathname));

  const wrapRef = useRef(null);
  const pathRef = useRef(null);
  const ballRef = useRef(null);
  const anim = useRef({ raf: 0, cur: -1, x: 0, W: 0 });
  const [W, setW] = useState(0);
  const [ballIdx, setBallIdx] = useState(active); // ikon di dalam bola
  const [onIdx, setOnIdx] = useState(active); // menu yang ikonnya disembunyikan dan labelnya tampil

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
      {/* ruang kosong agar isi halaman tidak tertutup menu (warna mengikuti footer / latar dashboard) */}
      <div className={`lg:hidden h-[calc(3.5rem+env(safe-area-inset-bottom))] ${DASH(pathname) ? "bg-[#F5F6FA]" : "bg-[#0A1033]"}`} aria-hidden="true" />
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

          {/* bola biru menu aktif */}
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
              tabs.map(({ to, label, icon }, i) => {
                const isActive = i === active;
                const on = i === onIdx;
                return (
                  <li key={label} className="absolute top-0 bottom-0" style={{ left: g.cx(i) - g.slot / 2, width: g.slot }}>
                    <Link
                      to={to}
                      onClick={buzz}
                      aria-label={label}
                      aria-current={isActive ? "page" : undefined}
                      className="pointer-events-auto absolute inset-x-0 top-0 h-14 flex items-center justify-center rounded-2xl text-[#344054] hover:text-[#001DF3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40"
                    >
                      <Icon name={icon} size={24} className={`transition-opacity duration-200 motion-reduce:transition-none ${on ? "opacity-0" : "opacity-100"}`} />
                      <span
                        aria-hidden="true"
                        className={`absolute -inset-x-2 bottom-1 text-center whitespace-nowrap text-[11px] font-bold leading-none text-[#001DF3] transition-opacity duration-200 motion-reduce:transition-none ${on ? "opacity-100" : "opacity-0"}`}
                      >
                        {label}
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
