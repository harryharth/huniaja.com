import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Settings } from "lucide-react";
import Icon from "./Icon";
import { LOGO_BLUE } from "../mock";
import { WA_URL } from "./ChatWidget";
import { useAuth } from "../context/AuthContext";
import LangSwitcher from "./LangSwitcher";
import { useT } from "../lib/i18n";
import HeaderBell from "./HeaderBell";
import { InstallButton } from "./InstallApp";
import { PILLARS, PILLAR_STATUS, pillarHref } from "../lib/pillars";
import { ROLE_LINKS, ROLE_UI, DASH_LABEL } from "../lib/roles";

// Daftar halaman utama (datar). Header memakai MEGA di bawah; daftar ini tetap diekspor untuk pemakai lain.
export const NAV_ITEMS = [
  { to: "/", label: "Beranda", end: true },
  { to: "/cari-properti", label: "Cari Properti" },
  { to: "/developer-partnership", label: "Untuk Developer" },
  { to: "/untuk-agen", label: "Untuk Mitra" },
  { to: "/tentang-kami", label: "Tentang Kami", wide: true },
];

/* Menu tengah (revisi owner 25-12-2026): tiga grup saja, seperti Ekosistem. Beranda lewat logo.
   - Properti: cari, proyek baru, developer, bandingkan, simulasi KPR/DP, pasarkan properti.
   - Ekosistem: 8 pilar (tanpa nomor). Pilar yang sudah ada fiturnya langsung ke fiturnya (pillarHref);
     pilar "Segera hadir" tampil dengan label, tanpa link.
   - Tentang: Insight, Tentang Kami, Kontak.
   Entri { mega } adalah tempat tombol grup di urutan menu. Hanya rute yang sudah ada di App.js. */
const PUBLIC_LINKS = [{ mega: "properti" }, { mega: "ekosistem" }, { mega: "tentang" }];

const PILLAR_ICON = {
  marketplace: "storefront",
  intelligence: "travel_explore",
  mitra: "handshake",
  developer: "apartment",
  transaksi: "receipt_long",
  pembiayaan: "account_balance",
  pengelolaan: "key",
  investasi: "trending_up",
};
const PILLAR_DESC = {
  marketplace: "Cari properti dan proyek baru",
  intelligence: "Insight, panduan, dan data pasar",
  mitra: "Gabung Mitra dan Mitra Academy",
  developer: "Tayangkan dan kelola proyek",
  transaksi: "Booking dan pantau prosesnya",
  pembiayaan: "Simulasi dan pengajuan KPR ke bank",
  pengelolaan: "Pengelolaan properti",
  investasi: "Kemitraan untuk investor",
};
const MEGA = [
  {
    id: "properti",
    label: "Properti",
    paths: ["/cari-properti", "/beli", "/properti", "/proyek", "/developer", "/bandingkan", "/kpr", "/pasang-iklan", "/titip-jual"],
    main: {
      title: "Cari properti",
      items: [
        { to: "/cari-properti", icon: "search", title: "Cari Properti", desc: "Rumah dan apartemen dari developer" },
        { to: "/proyek", icon: "new_releases", title: "Proyek Baru", desc: "Proyek developer yang sudah diperiksa" },
        { to: "/developer", icon: "domain", title: "Developer", desc: "Direktori developer di Huniaja" },
        { to: "/bandingkan", icon: "compare_arrows", title: "Bandingkan", desc: "Lihat proyek pilihan berdampingan" },
      ],
    },
    side: {
      title: "Hitung & pasarkan",
      items: [
        { to: "/kpr", icon: "calculate", title: "Simulasi KPR", desc: "Perkirakan cicilan bulanan" },
        { to: "/proyek", icon: "savings", title: "Simulasi DP", desc: "Pilih unit di halaman proyek" },
        { to: "/pasang-iklan", icon: "campaign", title: "Pasarkan Properti", desc: "Titip jual atau pasang iklan" },
      ],
    },
    spotlight: true,
  },
  {
    id: "ekosistem",
    label: "Ekosistem",
    paths: ["/ekosistem", "/mitra", "/mitra-academy", "/sertifikat", "/developer-partnership", "/permintaan-booking", "/investor-partnership"],
    main: {
      title: "Huniaja Property Ecosystem",
      items: PILLARS.map((p) => ({
        to: pillarHref(p),
        icon: PILLAR_ICON[p.slug] || "apps",
        title: p.name.id,
        desc: PILLAR_DESC[p.slug],
        badge: p.status === "available" ? null : PILLAR_STATUS[p.status].id,
      })),
    },
    side: {
      title: "Mulai dari sini",
      items: [
        { to: "/ekosistem", icon: "apps", title: "Semua pilar", desc: "Ringkasan dan catatan izin tiap pilar" },
        { to: "/mitra", icon: "handshake", title: "Jadi Mitra", desc: "Pasarkan properti bersama Huniaja" },
        { to: "/mitra-academy", icon: "school", title: "Mitra Academy", desc: "Belajar dan dapatkan sertifikat" },
      ],
    },
  },
  {
    id: "tentang",
    label: "Tentang",
    paths: ["/insight", "/tentang-kami", "/kontak"],
    main: {
      title: "Tentang Huniaja",
      items: [
        { to: "/insight", icon: "menu_book", title: "Insight", desc: "Artikel dan panduan properti" },
        { to: "/tentang-kami", icon: "verified", title: "Tentang Kami", desc: "Siapa kami dan cara kami bekerja" },
        { to: "/kontak", icon: "call", title: "Kontak", desc: "Hubungi tim Huniaja" },
      ],
    },
  },
];

const inPaths = (pathname, paths) => paths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

// Tombol header: pill putih bergaris tipis, ikon biru Huniaja
const PILL =
  "h-9 px-3.5 rounded-full border border-slate-200 bg-white text-[#101828] text-[13px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.04] transition";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3]/40";

const dashLabel = (user) => DASH_LABEL[user.role] || "Dashboard";

// Peran: label UI dari lib/roles.js ("Mitra", bukan "Agen")
const roleLabel = (u) => ROLE_UI[u.role] || u.role_label || "Pengguna";

// Menu profil per peran (master prompt bagian 2). Hanya rute yang sudah ada; satu tujuan per label.
// Pusat Bantuan selalu ke /faq. Pembelian Saya vs Transaksi Saya ditinjau setelah ada akun uji pembeli.
function accountLinks(user) {
  const help = { to: "/faq", icon: "help", label: "Pusat Bantuan" };
  if (user.role === "developer")
    return [
      { to: "/akun", icon: "person", label: "Profil Saya" },
      { to: "/dashboard", Lucide: LayoutDashboard, label: "Dashboard Developer" },
      { to: "/dashboard?menu=profil", icon: "verified_user", label: "Profil Perusahaan & Verifikasi" },
      help,
    ];
  if (user.role === "agent")
    return [
      { to: "/dashboard?menu=akademi&tab=status", icon: "badge", label: "Profil Mitra" },
      { to: "/dashboard", Lucide: LayoutDashboard, label: "Dashboard Mitra" },
      { to: "/dashboard?menu=akademi&tab=karier", icon: "workspace_premium", label: "Level Saya" },
      { to: "/dashboard?menu=akademi&tab=pemasaran", icon: "ios_share", label: "Link Referral" },
      { to: "/dashboard?menu=profil", Lucide: Settings, label: "Pengaturan Akun" },
      help,
    ];
  return [
    { to: "/akun", icon: "person", label: "Profil Saya" },
    { to: "/dashboard", Lucide: LayoutDashboard, label: "Dashboard Pembeli" },
    { to: "/wishlist", icon: "favorite", label: "Properti Favorit" },
    { to: "/dashboard?menu=jejak", icon: "history", label: "Properti yang Dilihat" },
    { to: "/dashboard?menu=pembelian", icon: "shopping_bag", label: "Pembelian Saya" },
    { to: "/dashboard?menu=transaksi", icon: "receipt_check", label: "Transaksi Saya" },
    { to: "/dashboard?menu=profil", Lucide: Settings, label: "Pengaturan Akun" },
    help,
  ];
}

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

function AccountMenu({ user, onPick, onLogout }) {
  const t = useT();
  return (
    <>
      <div className="flex items-center gap-3 px-2.5 pb-3 border-b border-slate-100">
        <Avatar user={user} size={44} />
        <div className="min-w-0">
          <p className="text-[14px] font-bold text-[#101828] truncate">{user.name || t("Pengguna Huniaja")}</p>
          <p className="text-[12px] text-slate-500 truncate">{user.email}</p>
          <span className="mt-1 inline-flex rounded-full bg-[#001DF3]/[0.08] px-2 py-0.5 text-[11px] font-bold text-[#001DF3]">{t("Peran aktif:")} {t(roleLabel(user))}</span>
        </div>
      </div>
      <div className="py-2">
        {accountLinks(user).map(({ to, icon, Lucide, label }) => (
          <Link key={to} to={to} onClick={onPick} className={`flex items-center gap-3 h-11 px-2.5 rounded-xl text-[14px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#101828] ${FOCUS}`}>
            {Lucide ? <Lucide className="w-[19px] h-[19px] text-slate-500" /> : <Icon name={icon} size={19} className="text-slate-500" />}
            {t(label)}
          </Link>
        ))}
      </div>
      <div className="pt-2 border-t border-slate-100">
        <button type="button" onClick={onLogout} className={`w-full flex items-center gap-3 h-11 px-2.5 rounded-xl text-[14px] font-semibold text-red-600 hover:bg-red-50 ${FOCUS}`}>
          <LogOut className="w-[19px] h-[19px]" />
          {t("Keluar")}
        </button>
      </div>
    </>
  );
}

const IconBox = ({ icon, small }) => (
  <span className={`${small ? "w-7 h-7 rounded-lg" : "w-9 h-9 rounded-xl"} shrink-0 bg-[#001DF3]/[0.08] text-[#001DF3] flex items-center justify-center`}>
    <Icon name={icon} size={small ? 18 : 21} />
  </span>
);

// Tombol ikon bulat di header (target sentuh 44px lewat ::after)
const IconLink = ({ to, icon, label }) => (
  <Link
    to={to}
    aria-label={label}
    title={label}
    className={`relative w-9 h-9 rounded-full border border-slate-200 bg-white flex items-center justify-center text-[#101828] hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.04] transition after:absolute after:-inset-1 after:content-[''] ${FOCUS}`}
  >
    <Icon name={icon} size={19} />
  </Link>
);

const Heading = ({ children }) => (
  <p className="mb-2 px-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">{children}</p>
);

const MegaItem = ({ item, onPick }) => {
  const t = useT();
  const inner = (
    <>
      <IconBox icon={item.icon} />
      <span className="min-w-0">
        <span className="flex items-center gap-2 text-[14px] font-semibold text-[#101828] group-hover:text-[#001DF3]">
          {t(item.title)}
          {item.badge && (
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">{t(item.badge)}</span>
          )}
        </span>
        <span className="block text-[12.5px] leading-snug text-slate-500">{t(item.desc)}</span>
      </span>
    </>
  );
  // Pilar "Segera hadir": tampil dengan label, tanpa link.
  if (!item.to) return <div className="flex items-start gap-3 rounded-2xl p-2.5 opacity-75">{inner}</div>;
  return (
    <Link to={item.to} onClick={onPick} className={`group flex items-start gap-3 rounded-2xl p-2.5 hover:bg-[#001DF3]/[0.04] transition ${FOCUS}`}>
      {inner}
    </Link>
  );
};

const MegaCard = ({ item, onPick }) => {
  const t = useT();
  return (
  <Link
    to={item.to}
    onClick={onPick}
    className={`group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 hover:border-[#001DF3]/40 transition ${FOCUS}`}
  >
    <IconBox icon={item.icon} small />
    <span className="min-w-0">
      <span className="block text-[13.5px] font-semibold text-[#101828] group-hover:text-[#001DF3]">{t(item.title)}</span>
      <span className="block text-[12px] leading-snug text-slate-500">{t(item.desc)}</span>
    </span>
  </Link>
  );
};

// Kartu sorotan Flexi-Pay tahap 1: DP bertahap, dibayar langsung ke developer.
const Spotlight = ({ onPick }) => {
  const t = useT();
  return (
  <div className="flex h-full flex-col rounded-[20px] bg-[#001DF3]/[0.05] p-5">
    <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#001DF3]">{t("Cicilan DP")}</p>
    <p className="mt-2 text-[16px] font-bold leading-snug text-[#101828]">{t("Bayar DP bertahap, langsung ke developer")}</p>
    <p className="mt-2 text-[12.5px] leading-relaxed text-slate-600">
      {t("Di proyek yang developernya membuka cicilan DP, Anda bisa mengajukan jadwal bayar uang muka bertahap. Pembayaran ditransfer langsung ke rekening developer. Huniaja bukan pemberi pinjaman.")}
    </p>
    <Link to="/proyek" onClick={onPick} className={`mt-3 inline-flex items-center gap-1.5 self-start rounded-full text-[13px] font-semibold text-[#001DF3] hover:underline underline-offset-4 ${FOCUS}`}>
      {t("Lihat proyek")} <Icon name="arrow_forward" size={16} />
    </Link>
    <div className="mt-auto pt-4" aria-hidden="true">
      <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_10px_24px_-18px_rgba(16,24,40,0.5)]">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#001DF3] text-white">
          <Icon name="calendar_month" size={22} />
        </span>
        <span className="flex-1 space-y-1.5">
          <span className="block h-2 w-3/4 rounded-full bg-slate-200" />
          <span className="block h-2 w-1/2 rounded-full bg-slate-100" />
        </span>
        <Icon name="verified_user" size={22} className="text-[#00B512]" />
      </div>
    </div>
  </div>
  );
};

function MegaPanel({ menu, onPick }) {
  const t = useT();
  return (
    <div
      id={`mega-${menu.id}`}
      className="hidden lg:block absolute inset-x-0 top-full px-4 md:px-6 pt-2"
    >
      <div
        className={`mx-auto ${menu.spotlight ? "max-w-[1120px] grid-cols-[1.45fr_1fr_1fr]" : menu.side ? "max-w-[860px] grid-cols-[1.45fr_1fr]" : "max-w-[560px] grid-cols-1"} grid gap-6 rounded-[24px] border border-slate-200 bg-white p-5 shadow-[0_24px_60px_-28px_rgba(16,24,40,0.4)]`}
      >
        <div>
          <Heading>{t(menu.main.title)}</Heading>
          <div className="grid grid-cols-2 gap-1">
            {menu.main.items.map((it) => (
              <MegaItem key={it.to + it.title} item={it} onPick={onPick} />
            ))}
          </div>
        </div>
        {menu.side && (
        <div>
          <Heading>{t(menu.side.title)}</Heading>
          <div className="space-y-2">
            {menu.side.items.map((it) => (
              <MegaCard key={it.to + it.title} item={it} onPick={onPick} />
            ))}
          </div>
          {menu.side.note && <p className="mt-2 px-1 text-[11.5px] text-slate-400">{t(menu.side.note)}</p>}
        </div>
        )}
        {menu.spotlight && <Spotlight onPick={onPick} />}
      </div>
    </div>
  );
}

// onMenu (opsional): halaman seperti Dashboard memberi fungsi ini supaya tombol ☰ di HP membuka drawer
// halaman itu, sehingga hanya ada satu tombol ☰. Drawer tersebut wajib memuat tautan halaman situs.
export default function Header({ onMenu, menuOpen = false } = {}) {
  const t = useT();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [akun, setAkun] = useState(false); // dropdown avatar desktop
  const akunRef = useRef(null);
  const [mega, setMega] = useState(null);
  const [acc, setAcc] = useState(null);
  const { pathname, search } = useLocation();
  const navRef = useRef(null);
  const closeTimer = useRef(0);
  // Cara panel terakhir dibuka: "hover" atau "click"
  const openedBy = useRef(null);

  useEffect(() => {
    setOpen(false);
    setMega(null);
    setAkun(false);
  }, [pathname, search]);

  // Dropdown akun: tutup saat klik di luar atau tekan Esc (fokus kembali ke avatar)
  useEffect(() => {
    if (!akun) return undefined;
    const onDown = (e) => {
      if (akunRef.current && !akunRef.current.contains(e.target)) setAkun(false);
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setAkun(false);
      const btn = document.getElementById("hdr-btn-akun");
      if (btn) btn.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [akun]);

  const doLogout = async () => {
    setAkun(false);
    setOpen(false);
    await logout();
    navigate("/", { replace: true });
  };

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
    if (mega !== id) openedBy.current = "hover";
    setMega(id);
  };
  const clickToggle = (id) => {
    // Panel yang terbuka karena hover tetap terbuka saat diklik; klik berikutnya baru menutup.
    if (mega === id && openedBy.current === "hover") {
      openedBy.current = "click";
      return;
    }
    openedBy.current = "click";
    setMega((m) => (m === id ? null : id));
  };
  const closeMega = () => setMega(null);

  // Menu tengah: menu kerja untuk developer/mitra, menu publik untuk pengunjung dan pembeli
  const dashMenu = pathname === "/dashboard" || pathname === "/akun" ? new URLSearchParams(search).get("menu") || (pathname === "/akun" ? "akun" : "home") : null;
  const isOn = (l) =>
    l.menu ? dashMenu !== null && (l.menu === "home" ? dashMenu === "home" : l.menu.includes(dashMenu)) : l.end ? pathname === l.to : inPaths(pathname, l.paths || [l.to]);
  const roleLinks = user ? ROLE_LINKS[user.role] : null;
  const centerLinks = roleLinks || PUBLIC_LINKS;
  const work = Boolean(roleLinks);

  const linkClass = ({ isActive }) =>
    `h-9 px-2 xl:px-3 rounded-full inline-flex items-center whitespace-nowrap text-[13.5px] font-semibold transition ${FOCUS} ${
      isActive ? "bg-[#001DF3]/[0.08] text-[#001DF3]" : "text-slate-700 hover:text-[#101828] hover:bg-slate-100"
    }`;

  // Tombol mega menu desktop dan akordeon HP, dipanggil di tempat entri { mega } pada PUBLIC_LINKS.
  const megaButton = (m) => {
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
            className={`h-9 pl-2 pr-2 xl:pl-3 xl:pr-2.5 rounded-full inline-flex items-center gap-1 whitespace-nowrap text-[13.5px] font-semibold transition ${FOCUS} ${
              isOpen || active ? "text-[#001DF3]" : "text-slate-700 hover:text-[#101828]"
            } ${isOpen ? "bg-[#001DF3]/[0.08]" : active ? "bg-[#001DF3]/[0.08]" : "hover:bg-slate-100"}`}
          >
            {t(m.label)}
            <Icon name="expand_more" size={18} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
          </button>
          {isOpen && <MegaPanel menu={m} onPick={closeMega} />}
        </div>
      );
  };
  const megaAccordion = (m) => {
      const isOpen = acc === m.id;
      const subs = [...m.main.items, ...(m.side ? m.side.items : [])];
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
            {t(m.label)}
            <Icon name="expand_more" size={20} className={`transition-transform ${isOpen ? "rotate-180" : ""}`} />
          </button>
          {isOpen && (
            <div id={`acc-${m.id}`} className="pb-2 pl-2">
              {subs.map((it) => !it.to ? (
                <div key={"soon-" + it.title} className="flex items-center gap-3 h-11 px-3 rounded-2xl text-[14px] font-semibold text-slate-500">
                  <IconBox icon={it.icon} small />
                  {t(it.title)}
                  {it.badge && (
                    <span className="ml-auto shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">{t(it.badge)}</span>
                  )}
                </div>
              ) : (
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
                  {t(it.title)}
                  {it.badge && (
                    <span className="ml-auto shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                      {t(it.badge)}
                    </span>
                  )}
                </NavLink>
              ))}
              {m.spotlight && (
                <Link
                  to="/proyek"
                  onClick={() => setOpen(false)}
                  className="mt-1 mx-1 flex items-start gap-3 rounded-2xl bg-[#001DF3]/[0.05] p-3"
                >
                  <IconBox icon="calendar_month" small />
                  <span className="text-[12.5px] leading-relaxed text-slate-600">
                    <b className="block text-[13.5px] text-[#101828]">{t("Cicilan DP langsung ke developer")}</b>
                    {t("Tersedia di proyek yang developernya membukanya. Huniaja bukan pemberi pinjaman.")}
                  </span>
                </Link>
              )}
            </div>
          )}
        </div>
      );
  };

  return (
    <header translate="no" className="notranslate sticky top-0 z-50 bg-white/85 backdrop-blur-md border-b border-slate-200/70" onPointerLeave={closeSoon} onPointerEnter={cancelClose}>
      <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 md:h-[72px] flex items-center gap-3 lg:gap-4 xl:gap-6">
        <Link to="/" className="flex items-center shrink-0" aria-label={t("Huniaja - Beranda")}>
          <img src={LOGO_BLUE} alt="Huniaja" className="h-[27px] md:h-[30px] w-auto" />
        </Link>

        <nav ref={navRef} aria-label={t("Menu utama")} className="hidden lg:flex items-center gap-1 mx-auto">
          {centerLinks.map((l) => l.mega ? (work ? null : megaButton(MEGA.find((m) => m.id === l.mega))) : (
            <Link
              key={l.to}
              to={l.to}
              aria-current={isOn(l) ? "page" : undefined}
              className={linkClass({ isActive: isOn(l) })}
              onPointerEnter={(e) => e.pointerType === "mouse" && closeMega()}
            >
              {l.short ? (
                <>
                  <span className="xl:hidden">{t(l.short)}</span>
                  <span className="hidden xl:inline">{t(l.label)}</span>
                </>
              ) : (
                l.label
              )}
            </Link>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-2">
          {!work && (
            <span className="hidden xl:contents">
              <InstallButton variant="header" />
            </span>
          )}
          {/* Kanan: pengunjung = Favorit, Masuk, Daftar; pembeli = Cari, Favorit, Notifikasi, avatar;
              developer = Notifikasi, Bantuan, avatar; mitra = Notifikasi, Komisi, Bantuan, avatar */}
          {user && user.role === "buyer" && <IconLink to="/cari-properti" icon="search" label={t("Cari properti")} />}
          {(!user || user.role === "buyer") && <IconLink to="/wishlist" icon="favorite" label={t("Favorit")} />}
          {user && <HeaderBell />}
          {user && user.role === "agent" && <IconLink to="/dashboard?menu=komisi" icon="payments" label={t("Komisi")} />}
          {work && <IconLink to="/faq" icon="help" label={t("Pusat Bantuan")} />}
          <LangSwitcher />
          {user ? (
            <div ref={akunRef} className="relative">
              <button
                type="button"
                id="hdr-btn-akun"
                aria-expanded={akun}
                aria-controls="hdr-akun"
                aria-label={`${t("Menu akun")} ${user.name || ""}`.trim()}
                onClick={() => setAkun((v) => !v)}
                className={`relative block rounded-full ring-2 ring-white hover:ring-[#001DF3]/30 transition after:absolute after:-inset-1 after:content-[''] ${FOCUS}`}
              >
                <Avatar user={user} size={36} />
              </button>
              {akun && (
                <div id="hdr-akun" className="absolute right-0 top-full mt-3 w-72 rounded-[20px] border border-slate-200 bg-white p-3 shadow-[0_24px_60px_-28px_rgba(16,24,40,0.45)]">
                  <AccountMenu user={user} onPick={() => setAkun(false)} onLogout={doLogout} />
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className={PILL} aria-label={t("Masuk")}>
                <Icon name="person" size={17} className="text-[#001DF3]" />
                <span className="hidden xl:inline">{t("Masuk")}</span>
              </Link>
              <Link to="/login?daftar" className="h-9 pl-4 pr-3.5 rounded-full bg-[#001DF3] text-white text-[13px] font-semibold whitespace-nowrap inline-flex items-center gap-1.5 shadow-[0_6px_16px_-8px_rgba(0,29,243,0.75)] hover:bg-[#0017C4] transition">
                {t("Daftar")}
                <Icon name="arrow_forward" size={16} />
              </Link>
            </>
          )}
        </div>

        {/* HP & tablet: bahasa, cari, tombol hubungi (tablet), notifikasi, tombol menu */}
        <div className="lg:hidden ml-auto flex items-center gap-2">
          <LangSwitcher />
          <Link
            to="/cari-properti"
            aria-label={t("Cari properti")}
            className={`relative w-9 h-9 rounded-full border border-slate-200 bg-white flex items-center justify-center text-[#101828] hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.04] transition after:absolute after:-inset-1 after:content-[''] ${FOCUS}`}
          >
            <Icon name="search" size={20} />
          </Link>
          <a
            href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden md:inline-flex h-9 px-4 rounded-full bg-[#101828] text-white text-[13px] font-semibold whitespace-nowrap items-center gap-1.5 hover:bg-[#001DF3] transition"
          >
            <Icon name="chat" size={18} />
            {t("Hubungi Tim Huniaja")}
          </a>
          <HeaderBell />
          <button
            type="button"
            onClick={() => (onMenu ? onMenu() : setOpen((v) => !v))}
            className={`relative w-9 h-9 rounded-full border border-slate-200 bg-white flex items-center justify-center text-[#101828] hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.04] transition after:absolute after:-inset-1 after:content-[''] ${FOCUS}`}
            aria-label={t(onMenu ? "Buka menu" : open ? "Tutup menu" : "Buka menu")}
            aria-expanded={onMenu ? menuOpen : open}
          >
            <Icon name={!onMenu && open ? "close" : "menu"} size={21} />
          </button>
        </div>
      </div>

      {open && (
        <div className="lg:hidden absolute inset-x-0 top-full px-4 md:px-6 pt-2 pb-4">
          <nav
            aria-label="Menu"
            className="max-w-xl md:ml-auto max-h-[calc(100dvh-88px)] overflow-y-auto overscroll-contain rounded-[24px] bg-white border border-slate-200 shadow-[0_24px_50px_-24px_rgba(16,24,40,0.45)] p-2"
          >
            {user && (
              <div className="mb-1 rounded-[20px] bg-[#F2F4F7] p-3">
                <AccountMenu user={user} onPick={() => setOpen(false)} onLogout={doLogout} />
              </div>
            )}
            {PUBLIC_LINKS.map((l) =>
              l.mega ? (
                megaAccordion(MEGA.find((m) => m.id === l.mega))
              ) : (
                <MobileLink key={l.to} to={l.to}>
                  {t(l.label)}
                </MobileLink>
              )
            )}
            <div className="mt-2 pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
              <InstallButton variant="menu" />
              <Link
                to={user ? "/dashboard" : "/login"}
                className="h-12 rounded-full border border-slate-300 text-[#101828] text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <Icon name="person" size={19} />
                {user ? t(dashLabel(user)) : t("Masuk / Daftar")}
              </Link>
              <a
                href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")}
                target="_blank"
                rel="noopener noreferrer"
                className="h-12 rounded-full bg-[#00B512] text-white text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <Icon name="chat" size={19} />
                {t("Chat Tim Huniaja")}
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
