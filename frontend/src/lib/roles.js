import {
  UserRound, LayoutDashboard, FileCheckSoft, Receipt, Bell, LifeBuoy, KeyRound, Heart, Scale, History, ClipboardList,
  GraduationCap, Store, Megaphone, Contact, Briefcase, Users, Wallet, Building2, CalendarClock, FileSignature,
  FileText, BarChart3,
} from "lucide-react";

/* Registri peran (P1-8): satu sumber untuk label peran, menu dashboard, dan menu kerja di header.
   Server memakai daftar yang sama di api/roles.js; ubah keduanya bersamaan.
   owner_manager dan investor sudah terdaftar tetapi nonaktif (enabled: false) sampai fase berikutnya:
   tidak bisa dipilih saat daftar dan tidak punya menu. Label UI memakai "Mitra", bukan "Agen". */
export const ROLES = {
  buyer: { label: "Pembeli", labelEn: "Buyer", dashboard: "Dashboard Pembeli", enabled: true },
  agent: { label: "Mitra", labelEn: "Partner", dashboard: "Dashboard Mitra", enabled: true },
  developer: { label: "Developer", labelEn: "Developer", dashboard: "Dashboard Developer", enabled: true },
  owner_manager: { label: "Pemilik & Pengelola", labelEn: "Owner & Manager", dashboard: "", enabled: false },
  investor: { label: "Investor", labelEn: "Investor", dashboard: "", enabled: false },
};

// Peran akun pengguna yang aktif (admin punya login sendiri).
export const USER_ROLES = Object.keys(ROLES).filter((r) => ROLES[r].enabled);
export const isUserRole = (r) => USER_ROLES.includes(r);
// Label singkat (lencana peran) dan label lengkap (tabel admin, notifikasi).
export const ROLE_UI = { ...Object.fromEntries(USER_ROLES.map((r) => [r, ROLES[r].label])), admin: "Admin" };
export const ROLE_LABEL = { ...ROLE_UI, admin: "Admin Huniaja" };
export const DASH_LABEL = Object.fromEntries(USER_ROLES.map((r) => [r, ROLES[r].dashboard]));

/* Menu dashboard (/dashboard?menu=...). Menu yang tidak ada di daftar peran akun tidak bisa dibuka:
   DashboardPage kembali ke Ringkasan, jadi peran lain tidak melihat menu milik peran berbeda. */
export const COMMON_TOP = [
  { id: "akun", label: "Profil saya", Icon: UserRound },
  { id: "home", label: "Ringkasan", Icon: LayoutDashboard },
  { id: "transaksi", label: "Transaksi", Icon: FileCheckSoft },
  { id: "keuangan", label: "Keuangan", Icon: Receipt },
];
export const COMMON_BOTTOM = [
  { id: "notifikasi", label: "Notifikasi", Icon: Bell },
  { id: "bantuan", label: "Pengaduan", Icon: LifeBuoy },
  { id: "profil", label: "Profil & verifikasi", Icon: UserRound },
];
export const ROLE_NAV = {
  buyer: [
    { id: "pembelian", label: "Pembelian Saya", Icon: KeyRound },
    { id: "favorit", label: "Favorit", Icon: Heart },
    { id: "bandingkan", label: "Bandingkan", Icon: Scale },
    { id: "jejak", label: "Properti yang dilihat", Icon: History },
    { id: "riwayat", label: "Riwayat pengajuan", Icon: ClipboardList },
  ],
  agent: [
    { id: "akademi", label: "Mitra Academy", Icon: GraduationCap },
    { id: "katalog", label: "Katalog proyek", Icon: Store },
    { id: "pemasaran", label: "Daftar pemasaran", Icon: Megaphone },
    { id: "prospek", label: "Prospek", Icon: Contact },
    { id: "alat", label: "Alat kerja", Icon: Briefcase },
    { id: "pembeli", label: "Pembeli", Icon: Users },
    { id: "komisi", label: "Komisi", Icon: Wallet },
  ],
  developer: [
    { id: "proyek", label: "Proyek & unit", Icon: Building2 },
    { id: "cicilan", label: "Cicilan DP", Icon: CalendarClock },
    { id: "pks", label: "Perjanjian kerja sama", Icon: FileSignature },
    { id: "prospek", label: "Prospek", Icon: Contact },
    { id: "agen", label: "Mitra", Icon: Users },
    { id: "pembeli", label: "Pembeli", Icon: UserRound },
    { id: "komisi", label: "Komisi mitra", Icon: Wallet },
    { id: "kontrak", label: "Template kontrak", Icon: FileText },
    { id: "laporan", label: "Laporan", Icon: BarChart3 },
  ],
};

/* Menu samping dikelompokkan: Profil dan Ringkasan di atas, sisanya dalam grup buka-tutup.
   Grup yang berisi halaman aktif terbuka otomatis; hanya satu grup terbuka sekaligus.
   Menu yang belum masuk grup mana pun tetap tampil di atas, jadi tidak ada menu yang hilang. */
export const NAV_TOP = ["akun", "home"];
export const ACCOUNT_GROUP = { id: "g-akun", label: "Akun & bantuan", Icon: LifeBuoy, items: ["notifikasi", "bantuan", "profil"] };
export const NAV_GROUPS = {
  buyer: [
    { id: "g-beli", label: "Pembelian", Icon: KeyRound, items: ["transaksi", "pembelian", "keuangan"] },
    { id: "g-simpan", label: "Tersimpan", Icon: Heart, items: ["favorit", "bandingkan", "jejak", "riwayat"] },
    ACCOUNT_GROUP,
  ],
  agent: [
    { id: "g-belajar", label: "Belajar & alat", Icon: GraduationCap, items: ["akademi", "alat"] },
    { id: "g-pasar", label: "Pemasaran", Icon: Megaphone, items: ["katalog", "pemasaran"] },
    { id: "g-jual", label: "Penjualan", Icon: Contact, items: ["prospek", "pembeli", "transaksi"] },
    { id: "g-uang", label: "Keuangan", Icon: Wallet, items: ["komisi", "keuangan"] },
    ACCOUNT_GROUP,
  ],
  developer: [
    { id: "g-jual", label: "Penjualan", Icon: FileCheckSoft, items: ["transaksi", "prospek", "pembeli", "cicilan"] },
    { id: "g-proyek", label: "Proyek", Icon: Building2, items: ["proyek", "kontrak", "pks"] },
    { id: "g-mitra", label: "Mitra", Icon: Users, items: ["agen", "komisi"] },
    { id: "g-uang", label: "Keuangan", Icon: Receipt, items: ["keuangan", "laporan"] },
    ACCOUNT_GROUP,
  ],
};

export const navFor = (role) => (isUserRole(role) ? [...COMMON_TOP, ...(ROLE_NAV[role] || []), ...COMMON_BOTTOM] : [...COMMON_TOP, ...COMMON_BOTTOM]);

// Developer dan mitra: menu kerja di header desktop (components/Header.jsx). Satu-satunya sumber; label sama
// dengan yang sudah tayang. "Penjualan" developer belum punya halaman sendiri, jadi ke Transaksi.
export const ROLE_LINKS = {
  developer: [
    { to: "/", label: "Beranda Marketplace", short: "Marketplace", end: true },
    { to: "/dashboard", label: "Dashboard", menu: "home" },
    { to: "/dashboard?menu=proyek", label: "Proyek", menu: ["proyek", "kontrak", "pks"] },
    { to: "/dashboard?menu=prospek", label: "Prospek", menu: ["prospek", "pembeli"] },
    { to: "/dashboard?menu=transaksi", label: "Penjualan", menu: ["transaksi", "cicilan", "keuangan"] },
    { to: "/dashboard?menu=laporan", label: "Laporan", menu: ["laporan"] },
  ],
  agent: [
    { to: "/", label: "Beranda Marketplace", short: "Marketplace", end: true },
    { to: "/dashboard", label: "Dashboard", menu: "home" },
    { to: "/cari-properti", label: "Cari Properti", paths: ["/cari-properti", "/beli", "/properti"] },
    { to: "/dashboard?menu=katalog", label: "Proyek", menu: ["katalog", "pemasaran"] },
    { to: "/dashboard?menu=prospek", label: "Prospek", menu: ["prospek", "pembeli"] },
    { to: "/dashboard?menu=akademi", label: "Academy", menu: ["akademi", "alat"] },
  ],
};
