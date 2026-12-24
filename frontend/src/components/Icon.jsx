import React from "react";
import * as I from "./HjIcons";

/* Ikon antarmuka Huniaja: SVG inline bergaya Streamline Flex (garis bulat, satu warna).
   Nama mengikuti nama Material Symbols yang sudah dipakai di kode, jadi pemanggil tidak perlu diubah.
   size: angka (px) atau "1em" agar ukuran mengikuti kelas teks (mis. text-[20px]).
   fill: versi isi bila ada (hati); strong: garis lebih tebal (ikon putih di lingkaran aktif). */
const BY_NAME = {
  account_balance: I.Landmark,
  account_balance_wallet: I.Wallet,
  add_box: I.PlusSquare,
  apartment: I.Building2,
  apps: I.LayoutGrid,
  arrow_back: I.ArrowLeft,
  arrow_forward: I.ArrowRight,
  attach_file: I.Paperclip,
  badge: I.IdCard,
  bathtub: I.Bath,
  bed: I.BedDouble,
  block: I.Ban,
  business_center: I.Briefcase,
  calculate: I.Calculator,
  calendar_month: I.Calendar,
  call: I.Phone,
  campaign: I.Megaphone,
  chat: I.MessageCircle,
  check: I.Check,
  check_circle: I.CheckCircle2,
  close: I.X,
  compare_arrows: I.ArrowLeftRight,
  receipt_check: I.FileCheckSoft,
  description: I.FileText,
  domain: I.Hotel,
  download: I.Download,
  edit: I.Pencil,
  expand_more: I.ChevronDown,
  factory: I.Factory,
  family_restroom: I.Users,
  favorite: I.Heart,
  filter_list: I.SlidersHorizontal,
  gavel: I.Scale,
  handshake: I.Handshake,
  help: I.HelpCircle,
  history: I.History,
  home: I.Home,
  home_work: I.Building2,
  hotel: I.Hotel,
  image: I.Image,
  ios_share: I.ShareIos,
  key: I.KeyRound,
  landscape: I.LandPlot,
  language: I.Globe,
  local_fire_department: I.Flame,
  location_on: I.MapPin,
  map: I.Map,
  menu: I.Menu,
  menu_book: I.BookOpen,
  notifications: I.Bell,
  more_horiz: I.MoreHorizontal,
  new_releases: I.NewBadge,
  palette: I.Palette,
  payments: I.CreditCard,
  person: I.User,
  pin_drop: I.MapPin,
  receipt: I.Receipt,
  receipt_long: I.Receipt,
  refresh: I.RefreshCw,
  savings: I.Savings,
  schedule: I.Clock,
  school: I.GraduationCap,
  search: I.Search,
  sell: I.Tag,
  shopping_bag: I.Bag,
  square_foot: I.Ruler,
  store: I.Store,
  storefront: I.Store,
  support_agent: I.Headphones,
  swap_vert: I.ArrowUpDown,
  travel_explore: I.Globe,
  trending_down: I.TrendingDown,
  trending_up: I.TrendingUp,
  tune: I.SlidersHorizontal,
  verified: I.BadgeCheck,
  verified_user: I.ShieldCheck,
  villa: I.Palmtree,
  warehouse: I.Warehouse,
  work: I.Briefcase,
  workspace_premium: I.Award,
};

export default function Icon({ name, size = 20, fill = false, strong = false, className = "", style, label, ...rest }) {
  const C = BY_NAME[name];
  const a11y = label ? { role: "img", "aria-label": label, "aria-hidden": undefined } : { "aria-hidden": "true" };
  if (C) {
    return (
      <C
        size={size}
        strokeWidth={strong ? 2.25 : 1.75}
        fill={fill && name === "favorite" ? "currentColor" : undefined}
        className={`shrink-0 ${className}`}
        style={style}
        {...a11y}
        {...rest}
      />
    );
  }
  // Nama yang belum dipetakan tetap tampil lewat font Material Symbols.
  return (
    <span
      translate="no"
      className={`ms notranslate shrink-0 overflow-hidden ${fill ? "ms-fill" : ""} ${className}`}
      style={{ fontSize: size, width: size, height: size, ...style }}
      {...a11y}
      {...rest}
    >
      {name}
    </span>
  );
}
