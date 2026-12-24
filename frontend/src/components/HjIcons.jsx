import React, { forwardRef } from "react";
// "lucide-real" = paket lucide-react asli (alias di craco.config.js). Semua impor "lucide-react" di situs
// diarahkan ke file ini, jadi ikon di seluruh halaman, dashboard, dan aplikasi ikut bergaya Streamline Flex.
import {
  ArrowDown as LArrowDown, ArrowLeft as LArrowLeft, ArrowLeftRight as LArrowLeftRight, ArrowRight as LArrowRight,
  ArrowUp as LArrowUp, ArrowUpDown as LArrowUpDown, ArrowUpRight as LArrowUpRight, Bath as LBath, BedDouble as LBedDouble,
  Check as LCheck, CheckCheck as LCheckCheck, ChevronDown as LChevronDown, ChevronLeft as LChevronLeft,
  ChevronRight as LChevronRight, ChevronUp as LChevronUp, FileCheck2 as LFileCheck2, Circle as LCircle, Cookie as LCookie, Copyright as LCopyright,
  Eye as LEye, Flame as LFlame, GripVertical as LGripVertical, KeyRound as LKeyRound, Loader2 as LLoader2, Menu as LMenu,
  Minus as LMinus, MoreHorizontal as LMoreHorizontal, Play as LPlay, PlayCircle as LPlayCircle, Plus as LPlus,
  PlusSquare as LPlusSquare, Quote as LQuote, Send as LSend, Star as LStar, TrendingDown as LTrendingDown, Wind as LWind,
  X as LX, XCircle as LXCircle,
} from "lucide-real";
import FLEX from "./FlexIconData";

export * from "lucide-real";

/* Ikon Streamline Flex: garis bulat satu warna, viewBox 14x14.
   strokeWidth mengikuti skala lucide (24px): 1.75 ≈ garis asli Flex (1 dari 14). */
const flex = (key, displayName) => {
  const C = forwardRef(function FlexIcon(
    { size = 24, color = "currentColor", strokeWidth = 1.75, absoluteStrokeWidth, fill, children, className = "", style, ...rest },
    ref
  ) {
    const labelled = rest["aria-label"] || rest["aria-labelledby"];
    // fill="currentColor" (mis. hati favorit yang tersimpan) memakai versi isi bila ada.
    const body = fill && fill !== "none" && FLEX[`${key}-solid`] ? FLEX[`${key}-solid`] : FLEX[key];
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 14 14"
        fill="none"
        strokeWidth={(Number(strokeWidth) * 14) / 24}
        className={`lucide hj-flex ${className}`}
        style={color === "currentColor" ? style : { color, ...style }}
        aria-hidden={labelled ? undefined : "true"}
        role={labelled ? "img" : undefined}
        focusable="false"
        {...rest}
        dangerouslySetInnerHTML={{ __html: body }}
      />
    );
  });
  C.displayName = displayName;
  return C;
};

/* Ikon dasar yang tidak ada di set Flex gratis (panah, chevron, centang, silang, plus, menu, dll.):
   tetap lucide, dengan garis bulat yang ditipiskan agar serasi dengan Flex. */
const soft = (L, displayName) => {
  // fill={undefined} dari pemanggil tidak boleh menghapus fill="none" bawaan lucide (ikon jadi blok hitam).
  const C = forwardRef(function SoftIcon({ strokeWidth = 1.75, fill, ...rest }, ref) {
    return <L ref={ref} strokeWidth={strokeWidth} fill={fill || "none"} aria-hidden={rest["aria-label"] ? undefined : "true"} {...rest} />;
  });
  C.displayName = displayName;
  return C;
};

export const Activity = flex("heart-rate", "Activity");
export const AlertCircle = flex("warning-diamond", "AlertCircle");
export const AlertTriangle = flex("warning-diamond", "AlertTriangle");
export const Award = flex("star-badge", "Award");
export const BadgeCheck = flex("warranty-badge-highlight", "BadgeCheck");
export const Ban = flex("block-2", "Ban");
export const BarChart3 = flex("graph-bar-increase-square", "BarChart3");
// Lonceng notifikasi biasa (bukan "bell" Flex yang berbentuk lonceng meja).
export const Bell = flex("bell-notification", "Bell");
export const BellRing = flex("bell-notification", "BellRing");
export const BookOpen = flex("book-reading", "BookOpen");
export const Bot = flex("ai-chip-robot", "Bot");
export const Boxes = flex("cube", "Boxes");
export const Briefcase = flex("bag-suitcase-4", "Briefcase");
export const Brush = flex("paintbrush-2", "Brush");
export const Building2 = flex("building-1", "Building2");
export const Calculator = flex("calculator-1", "Calculator");
export const Calendar = flex("blank-calendar", "Calendar");
export const CalendarCheck = flex("calendar-mark", "CalendarCheck");
export const CalendarClock = flex("blank-calendar", "CalendarClock");
export const Camera = flex("photo-camera", "Camera");
export const CheckCircle2 = flex("check-square", "CheckCircle2");
export const ClipboardCheck = flex("empty-clipboard", "ClipboardCheck");
export const ClipboardList = flex("empty-clipboard", "ClipboardList");
export const Clock = flex("time-lapse", "Clock");
export const Code2 = flex("code-monitor-1", "Code2");
export const Compass = flex("location-compass-1", "Compass");
export const Contact = flex("contact-book", "Contact");
export const Copy = flex("copy-2", "Copy");
export const CopyCheck = flex("copy-2", "CopyCheck");
export const Cpu = flex("computer-chip-1", "Cpu");
export const CreditCard = flex("credit-card-4", "CreditCard");
export const Database = flex("database", "Database");
export const DollarSign = flex("dollar-increase", "DollarSign");
export const Download = flex("download-arrow", "Download");
export const ExternalLink = flex("share-link", "ExternalLink");
export const EyeOff = flex("invisible-1", "EyeOff");
export const Factory = flex("warehouse-1", "Factory");
export const FileCheck2 = flex("text-file", "FileCheck2");
export const FileLock2 = flex("padlock-square-1", "FileLock2");
export const FileSearch = flex("definition-search-book", "FileSearch");
export const FileSignature = flex("feather-pen", "FileSignature");
export const FileText = flex("text-file", "FileText");
export const FileWarning = flex("warning-diamond", "FileWarning");
export const Fingerprint = flex("fingerprint-1", "Fingerprint");
export const Flag = flex("triangle-flag", "Flag");
export const GalleryHorizontalEnd = flex("gallery", "GalleryHorizontalEnd");
export const Gift = flex("gift-2", "Gift");
export const GraduationCap = flex("graduation-cap", "GraduationCap");
export const HandHeart = flex("user-feedback-heart", "HandHeart");
export const Handshake = flex("user-collaborate-group", "Handshake");
export const Headphones = flex("customer-support-5", "Headphones");
export const Heart = flex("heart", "Heart");
export const HeartHandshake = flex("user-feedback-heart", "HeartHandshake");
export const HeartPulse = flex("heart-rate", "HeartPulse");
export const HelpCircle = flex("help-chat-1", "HelpCircle");
export const History = flex("rotate-left", "History");
export const Home = flex("home-2", "Home");
export const Hotel = flex("office-building-1", "Hotel");
export const IdCard = flex("user-identifier-card", "IdCard");
export const Image = flex("landscape-2", "Image");
export const ImagePlus = flex("gallery", "ImagePlus");
export const Inbox = flex("inbox-tray-1", "Inbox");
export const Info = flex("information-circle", "Info");
export const LandPlot = flex("map-location", "LandPlot");
export const Landmark = flex("city-hall", "Landmark");
export const Laptop = flex("laptop", "Laptop");
export const Layers = flex("layers-1", "Layers");
export const LayoutDashboard = flex("dashboard-3", "LayoutDashboard");
export const LayoutGrid = flex("layout-window-1", "LayoutGrid");
export const Library = flex("book-reading", "Library");
export const LifeBuoy = flex("customer-support-7", "LifeBuoy");
export const Lightbulb = flex("lightbulb", "Lightbulb");
export const LineChart = flex("graph-dot", "LineChart");
export const Link2 = flex("link-chain", "Link2");
export const ListChecks = flex("empty-clipboard", "ListChecks");
export const ListOrdered = flex("notepad-text", "ListOrdered");
export const Lock = flex("padlock-square-1", "Lock");
export const LogOut = flex("logout-1", "LogOut");
export const Mail = flex("mail-send-envelope", "Mail");
export const MailCheck = flex("mail-send-envelope", "MailCheck");
export const Map = flex("map-location", "Map");
export const MapPin = flex("location-pin-3", "MapPin");
export const Megaphone = flex("megaphone-1", "Megaphone");
export const MessageCircle = flex("chat-bubble-typing-oval", "MessageCircle");
export const MessageSquare = flex("chat-bubble-text-square", "MessageSquare");
export const MessagesSquare = flex("discussion-converstion-reply", "MessagesSquare");
export const Network = flex("network", "Network");
export const Newspaper = flex("news-paper", "Newspaper");
export const Palette = flex("color-swatches", "Palette");
export const Palmtree = flex("pine-tree", "Palmtree");
export const Paperclip = flex("paperclip-1", "Paperclip");
export const Pause = flex("button-pause-circle", "Pause");
export const PenLine = flex("pen-1", "PenLine");
export const Pencil = flex("pencil-square", "Pencil");
export const Percent = flex("discount-percent-coupon", "Percent");
export const Phone = flex("phone", "Phone");
export const Printer = flex("printer", "Printer");
export const QrCode = flex("qr-code", "QrCode");
export const Receipt = flex("receipt", "Receipt");
export const RefreshCw = flex("rotate-right-circle", "RefreshCw");
export const Repeat = flex("repeat-single", "Repeat");
export const Rocket = flex("rocket", "Rocket");
export const RotateCcw = flex("rotate-left", "RotateCcw");
export const Route = flex("arrow-roadmap", "Route");
export const Ruler = flex("package-dimension", "Ruler");
export const Save = flex("floppy-disk", "Save");
export const Scale = flex("justice-scale-1", "Scale");
export const Scissors = flex("scissors", "Scissors");
export const ScrollText = flex("script-2", "ScrollText");
export const Search = flex("magnifying-glass", "Search");
export const Settings = flex("cog", "Settings");
export const Settings2 = flex("horizontal-slider-2", "Settings2");
export const Share2 = flex("share-link", "Share2");
export const ShieldCheck = flex("shield-2", "ShieldCheck");
export const SlidersHorizontal = flex("horizontal-slider-2", "SlidersHorizontal");
export const Smartphone = flex("iphone", "Smartphone");
export const Sparkles = flex("multiple-stars", "Sparkles");
export const Sprout = flex("flower", "Sprout");
export const Store = flex("store-1", "Store");
export const Tag = flex("tag", "Tag");
export const Tags = flex("tag-alt", "Tags");
export const Target = flex("target", "Target");
export const Ticket = flex("tickets", "Ticket");
export const Timer = flex("stopwatch", "Timer");
export const Trash2 = flex("recycle-bin", "Trash2");
export const TreePine = flex("pine-tree", "TreePine");
export const Trees = flex("pine-tree", "Trees");
export const TrendingUp = flex("graph-bar-increase-square", "TrendingUp");
export const Trophy = flex("trophy", "Trophy");
export const Upload = flex("upload-box-1", "Upload");
export const User = flex("user-circle-single", "User");
export const UserCheck = flex("user-circle-single", "UserCheck");
export const UserPlus = flex("user-circle-single", "UserPlus");
export const UserRound = flex("user-circle-single", "UserRound");
export const Users = flex("user-collaborate-group", "Users");
export const UtensilsCrossed = flex("fork-knife", "UtensilsCrossed");
export const Video = flex("camera-video", "Video");
export const Wallet = flex("wallet", "Wallet");
export const Warehouse = flex("warehouse-1", "Warehouse");
export const Workflow = flex("hierarchy-2", "Workflow");
export const Wrench = flex("screwdriver-wrench", "Wrench");
export const Zap = flex("flash-3", "Zap");

// Tambahan khusus Huniaja (bukan nama lucide).
export const Savings = flex("piggy-bank", "Savings");
export const Bag = flex("shopping-bag-hand-bag-2", "Bag");
export const Globe = flex("earth-1", "Globe");
export const ShareIos = flex("upload-box-1", "ShareIos");
export const NewBadge = flex("new-badge-highlight", "NewBadge");
export const HeartSolid = flex("heart-solid", "HeartSolid");

export const ArrowDown = soft(LArrowDown, "ArrowDown");
export const ArrowLeft = soft(LArrowLeft, "ArrowLeft");
export const ArrowLeftRight = soft(LArrowLeftRight, "ArrowLeftRight");
// Ikon Transaksi (dokumen bercentang). Set Flex gratis tidak punya file-check, jadi lucide bergaris bulat.
export const FileCheckSoft = soft(LFileCheck2, "FileCheckSoft");
export const ArrowRight = soft(LArrowRight, "ArrowRight");
export const ArrowUp = soft(LArrowUp, "ArrowUp");
export const ArrowUpDown = soft(LArrowUpDown, "ArrowUpDown");
export const ArrowUpRight = soft(LArrowUpRight, "ArrowUpRight");
export const Bath = soft(LBath, "Bath");
export const BedDouble = soft(LBedDouble, "BedDouble");
export const Check = soft(LCheck, "Check");
export const CheckCheck = soft(LCheckCheck, "CheckCheck");
export const ChevronDown = soft(LChevronDown, "ChevronDown");
export const ChevronLeft = soft(LChevronLeft, "ChevronLeft");
export const ChevronRight = soft(LChevronRight, "ChevronRight");
export const ChevronUp = soft(LChevronUp, "ChevronUp");
export const Circle = soft(LCircle, "Circle");
export const Cookie = soft(LCookie, "Cookie");
export const Copyright = soft(LCopyright, "Copyright");
export const Eye = soft(LEye, "Eye");
export const Flame = soft(LFlame, "Flame");
export const GripVertical = soft(LGripVertical, "GripVertical");
export const KeyRound = soft(LKeyRound, "KeyRound");
export const Loader2 = soft(LLoader2, "Loader2");
export const Menu = soft(LMenu, "Menu");
export const Minus = soft(LMinus, "Minus");
export const MoreHorizontal = soft(LMoreHorizontal, "MoreHorizontal");
export const Play = soft(LPlay, "Play");
export const PlayCircle = soft(LPlayCircle, "PlayCircle");
export const Plus = soft(LPlus, "Plus");
export const PlusSquare = soft(LPlusSquare, "PlusSquare");
export const Quote = soft(LQuote, "Quote");
export const Send = soft(LSend, "Send");
export const Star = soft(LStar, "Star");
export const TrendingDown = soft(LTrendingDown, "TrendingDown");
export const Wind = soft(LWind, "Wind");
export const X = soft(LX, "X");
export const XCircle = soft(LXCircle, "XCircle");
