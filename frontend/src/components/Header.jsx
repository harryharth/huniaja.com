import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Settings } from "lucide-react";
import Icon from "./Icon";
import { LOGO_BLUE } from "../mock";
import { WA_URL } from "./ChatWidget";
import { useAuth } from "../context/AuthContext";
import LangSwitcher from "./LangSwitcher";
import HeaderBell from "./HeaderBell";
import { InstallButton } from "./InstallApp";
import { userApi } from "../lib/market";

/* Header global Huniaja (bagian dari kerangka global, dipakai semua halaman termasuk Dashboard).
   Desktop: logo | menu utama | favorit, notifikasi, akun (atau Masuk/Daftar) + CTA sesuai peran.
   HP/tablet: logo | bahasa, cari, notifikasi, menu ☰. Isi menu hanya halaman yang ada di App.js. */

// Daftar halaman utama (datar), tetap diekspor untuk pemakai lain.
export const NAV_ITEMS = [
  { to: "/", label: "Beranda", end: true },
  { to: "/cari-properti", label: "Cari Properti" },
  { to: "/proyek", label: "Proyek Baru" },
  { to: "/developer", label: "Developer" },
  { to: "/untuk-agen", label: "Mitra" },
  { to: "/berita", label: "Panduan" },
];

const inPaths = (pathname, paths) => paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

// Menu utama desktop. xl: tampil di bar mulai lebar xl; di bawahnya masuk ke "Lainnya".
const MAIN = [
  { to: "/", label: "Beranda", icon: "home", active: (p) => p === "/" },
  {
    to: "/cari-properti",
    label: "Cari Properti",
    icon: "search",
    active: (p) => (inPaths(p, ["/cari-properti", "/beli", "/properti"]) && !p.startsWith("/cari-properti/lokasi")),
  },
  { to: "/proyek", label: "Proyek Baru", icon: "apartment", active: (p) => inPaths(p, ["/proyek", "/bandingkan"]) },
  { id: "lokasi", label: "Lokasi", icon: "location_on", active: (p) => p.startsWith("/cari-properti/lokasi") },
  { to: "/developer", label: "Developer", icon: "domain", xl: true, active: (p) => inPaths(p, ["/developer"]) },
  { to: "/untuk-agen", label: "Mitra", icon: "handshake", xl: true, active: (p) => inPaths(p, ["/untuk-agen", "/akademi-agen", "/sertifikat", "/mitra"]) },
  { to: "/berita", label: "Panduan", icon: "menu_book", xl: true, active: (p) => inPaths(p, ["/berita"]) },
];

// Menu sekunder di dropdown "Lainnya"
const MORE = [
  {
    title: "Untuk pembeli",
    items: [
      { to: "/bandingkan", icon: "compare_arrows", title: "Bandingkan Proyek", desc: "Lihat proyek pilihan berdampingan" },
      { to: "/kpr", icon: "calculate", title: "Simulasi KPR", desc: "Perkirakan cicilan bulanan" },
      { to: "/dashboard?menu=pembelian", icon: "shopping_bag", title: "Pembelian Saya", desc: "Booking dan cicilan DP (akun pembeli)" },
    ],
  },
  {
    title: "Kerja sama",
    items: [
      { to: "/developer-partnership", icon: "business_center", title: "Untuk Developer", desc: "Daftarkan dan pasarkan proyek" },
      { to: "/akademi-agen", icon: "school", title: "Akademi Mitra", desc: "Materi belajar untuk mitra" },
      { to: "/pasang-iklan", icon: "campaign", title: "Untuk Pemilik", desc: "Titip jual atau pasang iklan" },
    ],
  },
  {
    title: "Tentang Huniaja",
    items: [
      { to: "/tentang-kami", icon: "home_work", title: "Tentang Kami", desc: "Siapa kami dan cara kerja Huniaja" },
      { to: "/faq", icon: "help", title: "Pusat Bantuan", desc: "Pertanyaan yang sering diajukan" },
      { to: "/kontak", icon: "call", title: "Kontak", desc: "Hubungi tim Huniaja" },
      { to: "/karir", icon: "work", title: "Karir", desc: "Lowongan di Huniaja" },
    ],
  },
];
const MORE_PATHS = MORE.flatMap((g) => g.items.map((i) => i.to)).filter((t) => !t.includes("?"));

// Peran: label UI memakai "Mitra" (bukan "Agen")
const ROLE_UI = { buyer: "Pembeli", agent: "Mitra", developer: "Developer", admin: "Admin" };
const roleLabel = (u) => ROLE_UI[u.role] || u.role_label || "Pengguna";

// CTA kanan sesuai peran
function ctaFor(user) {
  if (!user) return { to: "/untuk-agen", label: "Gabung Mitra", icon: "handshake" };
  if (user.role === "developer") return { to: "/dashboard?menu=proyek", label: "Tambahkan Proyek", icon: "add_box" };
  if (user.role === "agent") return { to: "/dashboard?menu=katalog", label: "Tambahkan Properti", icon: "add_box" };
  if (user.role === "buyer") return { to: "/pasang-iklan", label: "Tambahkan Properti", icon: "add_box" };
  return null;
}

// Menu akun. Hanya rute yang sudah ada; Riwayat Pencarian hanya ada di dashboard pembeli.
function accountLinks(user) {
  return [
    { to: "/akun", icon: "person", label: "Profil Saya" },
    { to: "/dashboard", Lucide: LayoutDashboard, label: "Dashboard Saya" },
    { to: "/wishlist", icon: "favorite", label: "Properti Favorit" },
    user.role === "buyer" && { to: "/dashboard?menu=jejak", icon: "history", label: "Riwayat Pencarian" },
    { to: "/dashboard?menu=transaksi", icon: "receipt_check", label: "Transaksi Saya" },
    { to: "/dashboard?menu=profil", Lucide: Settings, label: "Pengaturan Akun" },
    { to: "/faq", icon: "help", label: "Pusat Bantuan" },
  ].filter(Boolean);
}

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40";
const PILL =
  "h-9 px-3.5 rounded-full border border-slate-200 bg-white text-[#101828] text-[13px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.04] transition";
// Tombol ikon bulat 36px dengan area sentuh 44px
const ICON_BTN = `relative w-9 h-9 rounded-full border border-slate-200 bg-white flex items-center justify-center text-[#101828] hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.04] transition after:absolute after:-inset-1 after:content-[''] ${FOCUS}`;

const IconBox = ({ icon, small }) => (
  <span className={`${small ? "w-7 h-7 rounded-lg" : "w-9 h-9 rounded-xl"} shrink-0 bg-[#001DF3]/[0.08] text-[#001DF3] flex items-center justify-center`}>
    <Icon name={icon} size={small ? 18 : 21} />
  </span>
);

const Heading = ({ children }) => <p className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">{children}</p>;

const PanelItem = ({ item, onPick }) => (
  <Link to={item.to} onClick={onPick} className={`group flex items-start gap-3 rounded-2xl p-2.5 hover:bg-[#001DF3]/[0.04] transition ${FOCUS}`}>
    <IconBox icon={item.icon} small />
    <span className="min-w-0">
      <span className="block text-[13.5px] font-semibold text-[#101828] group-hover:text-[#001DF3]">{item.title}</span>
      {item.desc && <span className="block text-[12px] leading-snug text-slate-500">{item.desc}</span>}
    </span>
  </Link>
);

export function Avatar({ user, size = 36 }) {
  const [broken, setBroken] = useState(false);
  const initials = (user.name || user.email || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join("");
  const style = { width: size, height: size };
  if (user.picture && !broken)
    return <img src={user.picture} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="rounded-full object-cover bg-slate-100 shrink-0" style={style} />;
  return (
    <span className="rounded-full bg-[#001DF3] text-white font-bold flex items-center justify-center shrink-0" style={{ ...style, fontSize: size * 0.38 }} aria-hidden="true">
      {initials}
    </span>
  );
}

// Kota dengan listing aktif (data asli /api/market/home), dimuat saat menu Lokasi pertama kali dibuka.
let cityCache = null;
function useCities(enabled) {
  const [cities, setCities] = useState(cityCache);
  useEffect(() => {
    if (!enabled || cityCache) return undefined;
    let alive = true;
    userApi
      .get("/market/home", { timeout: 15000 })
      .then(({ data }) => {
        cityCache = (data && data.locations) || [];
        if (alive) setCities(cityCache);
      })
      .catch(() => alive && setCities([]));
    return () => {
      alive = false;
    };
  }, [enabled]);
  return cities;
}

function CityList({ cities, onPick, compact }) {
  if (cities === null) return <p className="px-2.5 py-2 text-[13px] text-slate-500">Memuat lokasi...</p>;
  return (
    <div className={compact ? "" : "grid grid-cols-2 gap-1"}>
      {cities.map((c) => (
        <Link
          key={c.slug}
          to={`/cari-properti/lokasi/${c.slug}`}
          onClick={onPick}
          className={`flex items-center gap-2.5 rounded-2xl ${compact ? "h-11 px-3" : "p-2.5"} text-[13.5px] font-semibold text-[#101828] hover:bg-[#001DF3]/[0.04] hover:text-[#001DF3] ${FOCUS}`}
        >
          <Icon name="location_on" size={18} className="text-[#001DF3]" />
          <span className="flex-1 min-w-0 truncate">{c.name}</span>
          <span className="text-[12px] font-medium text-slate-400 tabular-nums">{c.count} listing</span>
        </Link>
      ))}
      <Link
        to="/cari-properti"
        onClick={onPick}
        className={`flex items-center gap-2.5 rounded-2xl ${compact ? "h-11 px-3" : "p-2.5"} text-[13.5px] font-semibold text-[#001DF3] hover:bg-[#001DF3]/[0.04] ${FOCUS}`}
      >
        <Icon name="search" size={18} />
        Semua lokasi
      </Link>
    </div>
  );
}

function AccountMenu({ user, onPick, onLogout }) {
  return (
    <>
      <div className="flex items-center gap-3 px-2.5 pb-3 border-b border-slate-100">
        <Avatar user={user} size={44} />
        <div className="min-w-0">
          <p className="text-[14px] font-bold text-[#101828] truncate">{user.name || "Pengguna Huniaja"}</p>
          <p className="text-[12px] text-slate-500 truncate">{user.email}</p>
          <span className="mt-1 inline-flex rounded-full bg-[#001DF3]/[0.08] px-2 py-0.5 text-[11px] font-bold text-[#001DF3]">Peran aktif: {roleLabel(user)}</span>
        </div>
      </div>
      <div className="py-2">
        {accountLinks(user).map(({ to, icon, Lucide, label }) => (
          <Link key={to} to={to} onClick={onPick} className={`flex items-center gap-3 h-11 px-2.5 rounded-xl text-[14px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#101828] ${FOCUS}`}>
            {Lucide ? <Lucide className="w-[19px] h-[19px] text-slate-500" /> : <Icon name={icon} size={19} className="text-slate-500" />}
            {label}
          </Link>
        ))}
      </div>
      <div className="pt-2 border-t border-slate-100">
        <button type="button" onClick={onLogout} className={`w-full flex items-center gap-3 h-11 px-2.5 rounded-xl text-[14px] font-semibold text-red-600 hover:bg-red-50 ${FOCUS}`}>
          <LogOut className="w-[19px] h-[19px]" />
          Keluar
        </button>
      </div>
    </>
  );
}

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false); // menu HP
  const [drop, setDrop] = useState(null); // dropdown desktop: "lokasi" | "lainnya" | "akun"
  const [acc, setAcc] = useState(null); // akordeon menu HP
  const { pathname, search } = useLocation();
  const barRef = useRef(null);
  const closeTimer = useRef(0);
  const openedBy = useRef(null);
  const cities = useCities(drop === "lokasi" || acc === "lokasi");
  const cta = ctaFor(user);

  useEffect(() => {
    setOpen(false);
    setDrop(null);
  }, [pathname, search]);

  // Tutup dropdown saat klik di luar atau tekan Esc (fokus kembali ke tombolnya)
  useEffect(() => {
    if (!drop) return undefined;
    const onDown = (e) => {
      if (barRef.current && !barRef.current.contains(e.target)) setDrop(null);
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      const btn = document.getElementById(`hdr-btn-${drop}`);
      setDrop(null);
      if (btn) btn.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [drop]);

  // Menu HP: tutup dengan Esc
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const cancelClose = () => clearTimeout(closeTimer.current);
  const closeSoon = (e) => {
    if (e.pointerType !== "mouse" || drop === "akun") return;
    cancelClose();
    closeTimer.current = setTimeout(() => setDrop(null), 160);
  };
  const hoverOpen = (id) => (e) => {
    if (e.pointerType !== "mouse") return;
    cancelClose();
    if (drop !== id) openedBy.current = "hover";
    setDrop(id);
  };
  const clickToggle = (id) => {
    // Dropdown yang terbuka karena hover tetap terbuka saat diklik; klik berikutnya baru menutup.
    if (drop === id && openedBy.current === "hover") {
      openedBy.current = "click";
      return;
    }
    openedBy.current = "click";
    setDrop((m) => (m === id ? null : id));
  };
  const close = () => setDrop(null);
  const doLogout = async () => {
    setDrop(null);
    setOpen(false);
    await logout();
    navigate("/", { replace: true });
  };

  const linkClass = (on) =>
    `h-9 px-2.5 2xl:px-3 rounded-full inline-flex items-center whitespace-nowrap text-[13.5px] font-semibold transition ${FOCUS} ${
      on ? "bg-[#001DF3]/[0.08] text-[#001DF3]" : "text-slate-700 hover:text-[#101828] hover:bg-slate-100"
    }`;
  const dropBtn = (id, label, on, extra = "") => (
    <button
      type="button"
      id={`hdr-btn-${id}`}
      aria-expanded={drop === id}
      aria-controls={`hdr-${id}`}
      onClick={() => clickToggle(id)}
      onPointerEnter={hoverOpen(id)}
      className={`h-9 pl-2.5 2xl:pl-3 pr-2 rounded-full inline-flex items-center gap-1 whitespace-nowrap text-[13.5px] font-semibold transition ${FOCUS} ${
        drop === id || on ? "text-[#001DF3] bg-[#001DF3]/[0.08]" : "text-slate-700 hover:text-[#101828] hover:bg-slate-100"
      } ${extra}`}
    >
      {label}
      <Icon name="expand_more" size={18} className={`transition-transform ${drop === id ? "rotate-180" : ""}`} />
    </button>
  );
  const moreActive = inPaths(pathname, MORE_PATHS);

  return (
    <header className="sticky top-0 z-50 bg-white/85 backdrop-blur-md border-b border-slate-200/70" onPointerLeave={closeSoon} onPointerEnter={cancelClose}>
      <div ref={barRef} className="relative max-w-7xl mx-auto px-4 md:px-6 h-16 md:h-[72px] flex items-center gap-3 lg:gap-4">
        <Link to="/" className={`flex items-center shrink-0 rounded-lg ${FOCUS}`} aria-label="Huniaja - Beranda">
          <img src={LOGO_BLUE} alt="Huniaja" className="h-[27px] md:h-[30px] w-auto" />
        </Link>

        {/* Desktop: menu utama */}
        <nav aria-label="Menu utama" className="hidden lg:flex min-w-0 items-center gap-0.5 mx-auto">
          {MAIN.map((m) =>
            m.id === "lokasi" ? (
              <div key="lokasi">{dropBtn("lokasi", "Lokasi", m.active(pathname))}</div>
            ) : (
              <Link
                key={m.to}
                to={m.to}
                aria-current={m.active(pathname) ? "page" : undefined}
                className={`${linkClass(m.active(pathname))} ${m.xl ? "hidden xl:inline-flex" : ""}`}
                onPointerEnter={(e) => e.pointerType === "mouse" && close()}
              >
                {m.label}
              </Link>
            )
          )}
          <div>{dropBtn("lainnya", "Lainnya", moreActive)}</div>
        </nav>

        {/* Desktop: kanan */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <div className="hidden 2xl:block">
            <LangSwitcher />
          </div>
          <Link to="/wishlist" aria-label="Favorit" title="Favorit" className={ICON_BTN}>
            <Icon name="favorite" size={20} />
          </Link>
          <HeaderBell />
          {cta && (
            <Link
              to={cta.to}
              className={`hidden xl:inline-flex h-9 px-4 rounded-full bg-[#001DF3] text-white text-[13px] font-semibold whitespace-nowrap items-center gap-1.5 shadow-[0_6px_16px_-8px_rgba(0,29,243,0.75)] hover:bg-[#0017C4] transition ${FOCUS}`}
            >
              <Icon name={cta.icon} size={17} />
              {cta.label}
            </Link>
          )}
          {user ? (
            <div className="relative">
              <button
                type="button"
                id="hdr-btn-akun"
                aria-expanded={drop === "akun"}
                aria-controls="hdr-akun"
                aria-label={`Akun ${user.name || ""}`.trim()}
                onClick={() => clickToggle("akun")}
                className={`relative rounded-full ring-2 ring-white hover:ring-[#001DF3]/30 transition after:absolute after:-inset-1 after:content-[''] ${FOCUS}`}
              >
                <Avatar user={user} size={36} />
              </button>
              {drop === "akun" && (
                <div id="hdr-akun" className="absolute right-0 top-full mt-3 w-72 rounded-[20px] border border-slate-200 bg-white p-3 shadow-[0_24px_60px_-28px_rgba(16,24,40,0.45)]">
                  <AccountMenu user={user} onPick={close} onLogout={doLogout} />
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to={`/login?next=${encodeURIComponent(pathname + search)}`} className={PILL}>
                <Icon name="person" size={17} className="text-[#001DF3]" />
                Masuk
              </Link>
              <Link to="/login?daftar" className="h-9 px-4 rounded-full bg-[#101828] text-white text-[13px] font-semibold whitespace-nowrap inline-flex items-center hover:bg-[#001DF3] transition">
                Daftar
              </Link>
            </>
          )}
        </div>

        {/* Desktop: panel Lokasi */}
        {drop === "lokasi" && (
          <div id="hdr-lokasi" className="hidden lg:block absolute inset-x-0 top-full px-4 md:px-6 pt-2">
            <div className="mx-auto max-w-[560px] rounded-[24px] border border-slate-200 bg-white p-4 shadow-[0_24px_60px_-28px_rgba(16,24,40,0.4)]">
              <Heading>Lokasi dengan listing aktif</Heading>
              <CityList cities={cities} onPick={close} />
            </div>
          </div>
        )}

        {/* Desktop: panel Lainnya */}
        {drop === "lainnya" && (
          <div id="hdr-lainnya" className="hidden lg:block absolute inset-x-0 top-full px-4 md:px-6 pt-2">
            <div className="mx-auto max-w-[1040px] rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_24px_60px_-28px_rgba(16,24,40,0.4)]">
              <div className="xl:hidden mb-4 pb-4 border-b border-slate-100">
                <Heading>Menu utama</Heading>
                <div className="grid grid-cols-3 gap-1">
                  {MAIN.filter((m) => m.xl).map((m) => (
                    <PanelItem key={m.to} item={{ to: m.to, icon: m.icon, title: m.label }} onPick={close} />
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-6">
                {MORE.map((g) => (
                  <div key={g.title}>
                    <Heading>{g.title}</Heading>
                    <div className="space-y-0.5">
                      {g.items.map((it) => (
                        <PanelItem key={it.to} item={it} onPick={close} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
                <div className="2xl:hidden">
                  <LangSwitcher />
                </div>
                <InstallButton variant="header" />
                {cta && (
                  <Link to={cta.to} onClick={close} className="xl:hidden h-9 px-4 rounded-full bg-[#001DF3] text-white text-[13px] font-semibold inline-flex items-center gap-1.5">
                    <Icon name={cta.icon} size={17} />
                    {cta.label}
                  </Link>
                )}
                <p className="ml-auto text-[12px] text-slate-500">Cicilan DP dibayar langsung ke developer. Huniaja bukan pemberi pinjaman.</p>
              </div>
            </div>
          </div>
        )}

        {/* HP & tablet: bahasa, cari, hubungi (tablet), notifikasi, menu */}
        <div className="lg:hidden ml-auto flex items-center gap-2">
          <LangSwitcher />
          <Link to="/cari-properti" aria-label="Cari properti" className={ICON_BTN}>
            <Icon name="search" size={20} />
          </Link>
          <a
            href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex h-9 px-4 rounded-full bg-[#101828] text-white text-[13px] font-semibold whitespace-nowrap items-center gap-1.5 hover:bg-[#001DF3] transition"
          >
            <Icon name="chat" size={18} />
            Hubungi Tim Huniaja
          </a>
          <HeaderBell />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className={ICON_BTN}
            aria-label={open ? "Tutup menu" : "Buka menu"}
            aria-expanded={open}
            aria-controls="hdr-mobile"
          >
            <Icon name={open ? "close" : "menu"} size={21} />
          </button>
        </div>
      </div>

      {open && (
        <div id="hdr-mobile" className="lg:hidden absolute inset-x-0 top-full px-4 md:px-6 pt-2 pb-4">
          <nav
            aria-label="Menu"
            className="max-w-xl md:ml-auto max-h-[calc(100dvh-88px)] overflow-y-auto overscroll-contain rounded-[24px] bg-white border border-slate-200 shadow-[0_24px_50px_-24px_rgba(16,24,40,0.45)] p-2"
          >
            {user && (
              <div className="mb-1 rounded-[20px] bg-[#F2F4F7] p-3">
                <AccountMenu user={user} onPick={() => setOpen(false)} onLogout={doLogout} />
              </div>
            )}
            {MAIN.filter((m) => m.to).map((m) => (
              <MobileLink key={m.to} to={m.to} on={m.active(pathname)} icon={m.icon}>
                {m.label}
              </MobileLink>
            ))}
            {[{ id: "lokasi", title: "Lokasi", icon: "location_on" }, { id: "lainnya", title: "Lainnya", icon: "apps" }].map((s) => {
              const isOpen = acc === s.id;
              return (
                <div key={s.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`acc-${s.id}`}
                    onClick={() => setAcc(isOpen ? null : s.id)}
                    className="w-full flex items-center gap-3 h-12 px-3 rounded-2xl text-[15px] font-semibold text-[#101828] hover:bg-slate-50"
                  >
                    <IconBox icon={s.icon} small />
                    <span className="flex-1 text-left">{s.title}</span>
                    <Icon name="expand_more" size={20} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div id={`acc-${s.id}`} className="pb-2 pl-2">
                      {s.id === "lokasi" ? (
                        <CityList cities={cities} onPick={() => setOpen(false)} compact />
                      ) : (
                        MORE.flatMap((g) => g.items).map((it) => (
                          <MobileLink key={it.to} to={it.to} on={!it.to.includes("?") && inPaths(pathname, [it.to])} icon={it.icon} small>
                            {it.title}
                          </MobileLink>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="mt-2 pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
              <InstallButton variant="menu" />
              {user ? (
                cta && (
                  <Link to={cta.to} className="h-12 rounded-full bg-[#001DF3] text-white text-sm font-bold inline-flex items-center justify-center gap-2">
                    <Icon name={cta.icon} size={19} />
                    {cta.label}
                  </Link>
                )
              ) : (
                <Link to={`/login?next=${encodeURIComponent(pathname + search)}`} className="h-12 rounded-full border border-slate-300 text-[#101828] text-sm font-bold inline-flex items-center justify-center gap-2">
                  <Icon name="person" size={19} />
                  Masuk / Daftar
                </Link>
              )}
              <a
                href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
                target="_blank"
                rel="noopener noreferrer"
                className="col-span-2 h-12 rounded-full bg-[#00B512] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <Icon name="chat" size={19} />
                Chat Tim Huniaja
              </a>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

const MobileLink = ({ to, on, icon, small, children }) => (
  <Link
    to={to}
    aria-current={on ? "page" : undefined}
    className={`flex items-center gap-3 ${small ? "h-11" : "h-12"} px-3 rounded-2xl ${small ? "text-[14px]" : "text-[15px]"} font-semibold transition ${
      on ? "bg-[#001DF3]/[0.08] text-[#001DF3]" : "text-[#101828] hover:bg-slate-50"
    }`}
  >
    {icon && <IconBox icon={icon} small />}
    {children}
  </Link>
);
