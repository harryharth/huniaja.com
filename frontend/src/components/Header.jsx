import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Menu, X, MessageCircle, User, ArrowRight, ChevronDown, Search, Building2, Building, Scale, Calculator, Megaphone,
  BookOpen, LifeBuoy, Phone, Handshake, GraduationCap, Wallet, ShoppingBag, CalendarClock, ShieldCheck,
} from "lucide-react";
import { LOGO_BLUE } from "../mock";
import { WA_URL } from "./ChatWidget";
import { useAuth } from "../context/AuthContext";
import LangSwitcher from "./LangSwitcher";
import { InstallButton } from "./InstallApp";

// Daftar halaman utama (datar). Header memakai MEGA di bawah; daftar ini tetap diekspor untuk pemakai lain.
export const NAV_ITEMS = [
  { to: "/", label: "Beranda", end: true },
  { to: "/cari-properti", label: "Cari Properti" },
  { to: "/untuk-developer", label: "Untuk Developer" },
  { to: "/untuk-agen", label: "Untuk Mitra" },
  { to: "/tentang-kami", label: "Tentang Kami", wide: true },
];

/* Menu dropdown. Isinya hanya halaman yang ada di App.js. */
const MEGA = [
  {
    id: "cari",
    label: "Cari Properti",
    paths: ["/cari-properti", "/beli", "/properti", "/proyek", "/developer", "/bandingkan", "/berita", "/faq", "/kontak"],
    main: {
      title: "Cari properti",
      items: [
        { to: "/cari-properti", icon: Search, title: "Cari Properti", desc: "Telusuri listing properti" },
        { to: "/proyek", icon: Building2, title: "Proyek Baru", desc: "Proyek perumahan dari developer" },
        { to: "/developer", icon: Building, title: "Direktori Developer", desc: "Kenali developer dan proyeknya" },
        { to: "/bandingkan", icon: Scale, title: "Bandingkan Proyek", desc: "Lihat proyek pilihan berdampingan" },
      ],
    },
    side: {
      title: "Bantuan",
      items: [
        { to: "/berita", icon: BookOpen, title: "Panduan", desc: "Artikel dan tips membeli rumah" },
        { to: "/faq", icon: LifeBuoy, title: "FAQ", desc: "Pertanyaan yang sering diajukan" },
        { to: "/kontak", icon: Phone, title: "Kontak", desc: "Hubungi tim Huniaja" },
      ],
    },
  },
  {
    id: "solusi",
    label: "Solusi",
    paths: ["/developer-partnership", "/untuk-developer", "/untuk-agen", "/akademi-agen", "/sertifikat", "/pasang-iklan", "/titip-jual", "/kpr"],
    main: {
      title: "Solusi",
      items: [
        { to: "/untuk-developer", icon: Building2, title: "Untuk Developer", desc: "Pasarkan proyek bersama Huniaja" },
        { to: "/untuk-agen", icon: Handshake, title: "Untuk Mitra", desc: "Gabung jadi mitra penjualan" },
        { to: "/akademi-agen", icon: GraduationCap, title: "Akademi Mitra", desc: "Materi belajar untuk mitra" },
        { to: "/pasang-iklan", icon: Megaphone, title: "Untuk Pemilik", desc: "Titip jual atau pasang iklan" },
      ],
    },
    side: {
      title: "Untuk pembeli",
      items: [
        { to: "/proyek", icon: Wallet, title: "Simulasi DP", desc: "Pilih unit di halaman proyek" },
        { to: "/kpr", icon: Calculator, title: "Simulasi KPR", desc: "Perkirakan cicilan bulanan" },
        { to: "/dashboard?menu=pembelian", icon: ShoppingBag, title: "Pembelian Saya", desc: "Booking dan cicilan DP Anda" },
      ],
      note: "Pembelian Saya perlu masuk dengan akun pembeli.",
    },
    spotlight: true,
  },
];

const inPaths = (pathname, paths) => paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

// Tombol header: pill putih bergaris tipis, ikon biru Huniaja
const PILL =
  "h-9 px-3.5 rounded-full border border-slate-200 bg-white text-[#101828] text-[13px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.04] transition";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40";

const DASH_LABEL = { buyer: "Dashboard Pembeli", agent: "Dashboard Mitra", developer: "Dashboard Developer" };
const dashLabel = (user) => DASH_LABEL[user.role] || "Dashboard";

const IconBox = ({ icon: Icon, small }) => (
  <span className={`${small ? "w-7 h-7 rounded-lg" : "w-9 h-9 rounded-xl"} shrink-0 bg-[#001DF3]/[0.08] text-[#001DF3] flex items-center justify-center`}>
    <Icon className={small ? "w-4 h-4" : "w-[18px] h-[18px]"} aria-hidden="true" />
  </span>
);

const Heading = ({ children }) => (
  <p className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">{children}</p>
);

const MegaItem = ({ item, onPick }) => (
  <Link to={item.to} onClick={onPick} className={`group flex items-start gap-3 rounded-2xl p-2.5 hover:bg-[#001DF3]/[0.04] transition ${FOCUS}`}>
    <IconBox icon={item.icon} />
    <span className="min-w-0">
      <span className="block text-[14px] font-semibold text-[#101828] group-hover:text-[#001DF3]">{item.title}</span>
      <span className="block text-[12.5px] leading-snug text-slate-500">{item.desc}</span>
    </span>
  </Link>
);

const MegaCard = ({ item, onPick }) => (
  <Link
    to={item.to}
    onClick={onPick}
    className={`group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 hover:border-[#001DF3]/40 transition ${FOCUS}`}
  >
    <IconBox icon={item.icon} small />
    <span className="min-w-0">
      <span className="block text-[13.5px] font-semibold text-[#101828] group-hover:text-[#001DF3]">{item.title}</span>
      <span className="block text-[12px] leading-snug text-slate-500">{item.desc}</span>
    </span>
  </Link>
);

// Kartu sorotan Flexi-Pay tahap 1: DP bertahap, dibayar langsung ke developer.
const Spotlight = ({ onPick }) => (
  <div className="flex h-full flex-col rounded-[20px] bg-[#001DF3]/[0.05] p-5">
    <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#001DF3]">Cicilan DP</p>
    <p className="mt-2 text-[16px] font-bold leading-snug text-[#101828]">Bayar DP bertahap, langsung ke developer</p>
    <p className="mt-2 text-[12.5px] leading-relaxed text-slate-600">
      Di proyek yang developernya membuka cicilan DP, Anda bisa mengajukan jadwal bayar uang muka bertahap. Pembayaran
      ditransfer langsung ke rekening developer. Huniaja bukan pemberi pinjaman.
    </p>
    <Link to="/proyek" onClick={onPick} className={`mt-3 inline-flex items-center gap-1.5 self-start rounded-full text-[13px] font-semibold text-[#001DF3] hover:underline underline-offset-4 ${FOCUS}`}>
      Lihat proyek <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
    </Link>
    <div className="mt-auto pt-4" aria-hidden="true">
      <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_10px_24px_-18px_rgba(16,24,40,0.5)]">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#001DF3] text-white">
          <CalendarClock className="h-5 w-5" />
        </span>
        <span className="flex-1 space-y-1.5">
          <span className="block h-2 w-3/4 rounded-full bg-slate-200" />
          <span className="block h-2 w-1/2 rounded-full bg-slate-100" />
        </span>
        <ShieldCheck className="h-5 w-5 text-[#00B512]" />
      </div>
    </div>
  </div>
);

function MegaPanel({ menu, onPick }) {
  return (
    <div
      id={`mega-${menu.id}`}
      className="hidden lg:block absolute inset-x-0 top-full px-4 md:px-6 pt-2"
    >
      <div
        className={`mx-auto ${menu.spotlight ? "max-w-[1120px] grid-cols-[1.45fr_1fr_1fr]" : "max-w-[860px] grid-cols-[1.45fr_1fr]"} grid gap-6 rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_24px_60px_-28px_rgba(16,24,40,0.4)]`}
      >
        <div>
          <Heading>{menu.main.title}</Heading>
          <div className="grid grid-cols-2 gap-1">
            {menu.main.items.map((it) => (
              <MegaItem key={it.to + it.title} item={it} onPick={onPick} />
            ))}
          </div>
        </div>
        <div>
          <Heading>{menu.side.title}</Heading>
          <div className="space-y-2">
            {menu.side.items.map((it) => (
              <MegaCard key={it.to + it.title} item={it} onPick={onPick} />
            ))}
          </div>
          {menu.side.note && <p className="mt-2 px-1 text-[11.5px] text-slate-400">{menu.side.note}</p>}
        </div>
        {menu.spotlight && <Spotlight onPick={onPick} />}
      </div>
    </div>
  );
}

export default function Header() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [mega, setMega] = useState(null);
  const [acc, setAcc] = useState(null);
  const { pathname, search } = useLocation();
  const navRef = useRef(null);
  const closeTimer = useRef(0);
  const hoverAt = useRef(0);

  useEffect(() => {
    setOpen(false);
    setMega(null);
  }, [pathname, search]);

  // Menu HP: grup halaman yang sedang dibuka langsung terbuka
  useEffect(() => {
    if (open) setAcc(MEGA.find((m) => inPaths(pathname, m.paths))?.id || null);
  }, [open, pathname]);

  // Tutup panel saat klik di luar menu atau tekan Esc
  useEffect(() => {
    if (!mega) return undefined;
    const onDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) setMega(null);
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      const btn = document.getElementById(`mega-btn-${mega}`);
      setMega(null);
      btn?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [mega]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const cancelClose = () => clearTimeout(closeTimer.current);
  const closeSoon = (e) => {
    if (e.pointerType !== "mouse") return;
    cancelClose();
    closeTimer.current = setTimeout(() => setMega(null), 160);
  };
  const hoverOpen = (id) => (e) => {
    if (e.pointerType !== "mouse") return;
    cancelClose();
    if (mega !== id) hoverAt.current = Date.now();
    setMega(id);
  };
  const clickToggle = (id) => {
    // Klik sesaat setelah panel dibuka oleh hover tidak langsung menutupnya
    if (mega === id && Date.now() - hoverAt.current < 400) return;
    setMega((m) => (m === id ? null : id));
  };
  const closeMega = () => setMega(null);

  const linkClass = ({ isActive }) =>
    `h-9 px-3 rounded-full inline-flex items-center whitespace-nowrap text-[13.5px] font-semibold transition ${FOCUS} ${
      isActive ? "bg-[#001DF3]/[0.08] text-[#001DF3]" : "text-slate-700 hover:text-[#101828] hover:bg-slate-100"
    }`;

  return (
    <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-md border-b border-slate-200/70" onPointerLeave={closeSoon} onPointerEnter={cancelClose}>
      <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 md:h-[72px] flex items-center gap-3 lg:gap-4 xl:gap-6">
        <Link to="/" className="flex items-center shrink-0" aria-label="Huniaja - Beranda">
          <img src={LOGO_BLUE} alt="Huniaja" className="h-[27px] md:h-[30px] w-auto" />
        </Link>

        <nav ref={navRef} aria-label="Menu utama" className="hidden lg:flex items-center gap-1 mx-auto">
          <NavLink to="/" end className={linkClass} onPointerEnter={(e) => e.pointerType === "mouse" && closeMega()}>
            Beranda
          </NavLink>
          {MEGA.map((m) => {
            const isOpen = mega === m.id;
            const active = inPaths(pathname, m.paths);
            return (
              <div
                key={m.id}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setMega((cur) => (cur === m.id ? null : cur));
                }}
              >
                <button
                  type="button"
                  id={`mega-btn-${m.id}`}
                  aria-expanded={isOpen}
                  aria-controls={`mega-${m.id}`}
                  onClick={() => clickToggle(m.id)}
                  onPointerEnter={hoverOpen(m.id)}
                  className={`h-9 pl-3 pr-2.5 rounded-full inline-flex items-center gap-1 whitespace-nowrap text-[13.5px] font-semibold transition ${FOCUS} ${
                    isOpen || active ? "text-[#001DF3]" : "text-slate-700 hover:text-[#101828]"
                  } ${isOpen ? "bg-[#001DF3]/[0.08]" : active ? "bg-[#001DF3]/[0.08]" : "hover:bg-slate-100"}`}
                >
                  {m.label}
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
                {isOpen && <MegaPanel menu={m} onPick={closeMega} />}
              </div>
            );
          })}
          <NavLink to="/tentang-kami" className={linkClass} onPointerEnter={(e) => e.pointerType === "mouse" && closeMega()}>
            Tentang Kami
          </NavLink>
        </nav>

        <div className="hidden lg:flex items-center gap-2">
          <InstallButton variant="header" />
          <LangSwitcher />
          {user ? (
            <Link to="/dashboard" className="h-9 px-4 rounded-full bg-[#101828] text-white text-[13px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 hover:bg-[#001DF3] transition">
              <User className="w-3.5 h-3.5" />
              {dashLabel(user)}
            </Link>
          ) : (
            <>
              <Link to="/login" className={PILL}>
                <User className="w-3.5 h-3.5 text-[#001DF3]" />
                Masuk
              </Link>
              <Link to="/login?daftar" className="h-9 pl-4 pr-3.5 rounded-full bg-[#001DF3] text-white text-[13px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 shadow-[0_6px_16px_-8px_rgba(0,29,243,0.75)] hover:bg-[#0017C4] transition">
                Daftar
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </>
          )}
        </div>

        {/* HP & tablet: bahasa, tombol hubungi (tablet), tombol menu */}
        <div className="lg:hidden ml-auto flex items-center gap-2">
          <LangSwitcher />
          <a
            href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex h-9 px-4 rounded-full bg-[#101828] text-white text-[13px] font-semibold whitespace-nowrap items-center gap-1.5 hover:bg-[#001DF3] transition"
          >
            <MessageCircle className="w-4 h-4" />
            Hubungi Tim Huniaja
          </a>
          <button
            onClick={() => setOpen((v) => !v)}
            className="w-9 h-9 rounded-full border border-slate-200 bg-white flex items-center justify-center text-[#101828] hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.04] transition"
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
          >
            {open ? <X className="w-[18px] h-[18px]" /> : <Menu className="w-[18px] h-[18px]" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden absolute inset-x-0 top-full px-4 md:px-6 pt-2 pb-4">
          <nav
            aria-label="Menu"
            className="max-w-xl md:ml-auto max-h-[calc(100dvh-88px)] overflow-y-auto overscroll-contain rounded-[24px] bg-white border border-slate-200 shadow-[0_24px_50px_-24px_rgba(16,24,40,0.45)] p-2"
          >
            <MobileLink to="/" end>Beranda</MobileLink>
            {MEGA.map((m) => {
              const isOpen = acc === m.id;
              const subs = [...m.main.items, ...m.side.items];
              return (
                <div key={m.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`acc-${m.id}`}
                    onClick={() => setAcc(isOpen ? null : m.id)}
                    className={`w-full flex items-center justify-between h-12 px-4 rounded-2xl text-[15px] font-semibold transition ${
                      inPaths(pathname, m.paths) ? "text-[#001DF3]" : "text-[#101828]"
                    } hover:bg-slate-50`}
                  >
                    {m.label}
                    <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                  </button>
                  {isOpen && (
                    <div id={`acc-${m.id}`} className="pb-2 pl-2">
                      {subs.map((it) => (
                        <NavLink
                          key={it.to + it.title}
                          to={it.to}
                          end
                          onClick={() => setOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center gap-3 h-11 px-3 rounded-2xl text-[14px] font-semibold transition ${
                              isActive && !it.to.includes("?") ? "bg-[#001DF3]/[0.08] text-[#001DF3]" : "text-slate-700 hover:bg-slate-50"
                            }`
                          }
                        >
                          <IconBox icon={it.icon} small />
                          {it.title}
                        </NavLink>
                      ))}
                      {m.spotlight && (
                        <Link
                          to="/proyek"
                          onClick={() => setOpen(false)}
                          className="mt-1 mx-1 flex items-start gap-3 rounded-2xl bg-[#001DF3]/[0.05] p-3"
                        >
                          <IconBox icon={CalendarClock} small />
                          <span className="text-[12.5px] leading-relaxed text-slate-600">
                            <b className="block text-[13.5px] text-[#101828]">Cicilan DP langsung ke developer</b>
                            Tersedia di proyek yang developernya membukanya. Huniaja bukan pemberi pinjaman.
                          </span>
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <MobileLink to="/tentang-kami">Tentang Kami</MobileLink>
            <div className="mt-2 pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
              <InstallButton variant="menu" />
              <Link
                to={user ? "/dashboard" : "/login"}
                className="h-12 rounded-full border border-slate-300 text-[#101828] text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <User className="w-4 h-4" />
                {user ? dashLabel(user) : "Masuk / Daftar"}
              </Link>
              <a
                href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
                target="_blank"
                rel="noopener noreferrer"
                className="h-12 rounded-full bg-[#00B512] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                Chat Tim Huniaja
              </a>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

const MobileLink = ({ to, end, children }) => (
  <NavLink
    to={to}
    end={end}
    className={({ isActive }) =>
      `flex items-center h-12 px-4 rounded-2xl text-[15px] font-semibold transition ${
        isActive ? "bg-[#001DF3]/[0.08] text-[#001DF3]" : "text-[#101828] hover:bg-slate-50"
      }`
    }
  >
    {children}
  </NavLink>
);
