// Mock data for Huniaja website
import { greenparkListings } from "./data/greenpark";

export const LOGO_BLUE = "https://customer-assets-m6fa6gv7.emergentagent.net/job_4eed1f12-2d88-44f4-9aaa-62ae00ad5a06/artifacts/mpyq92af_LOGO%20HUNIAJA%20blue.png";
// Logo putih resmi (PNG transparan 339x94), disimpan di repo: public/logo-huniaja-putih.png
export const LOGO_WHITE = "/logo-huniaja-putih.png";
export const LOGO_WHITE_W = 339;
export const LOGO_WHITE_H = 94;
export const LOGO_MAIN = "https://customer-assets-m6fa6gv7.emergentagent.net/job_4eed1f12-2d88-44f4-9aaa-62ae00ad5a06/artifacts/jousiv9l_LOGO%20HUNIAJA.png";
export const HERO_BANNER = "https://customer-assets-m6fa6gv7.emergentagent.net/job_4eed1f12-2d88-44f4-9aaa-62ae00ad5a06/artifacts/wle75380_Huniaja%201.webp";

export const ICON_CARIYUK = "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/6ahv5sq0_listing%20baru.png";
export const ICON_LISTING_BARU = "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/kjaom8ge_listing%20baru.png";
export const ICON_SUBSIDI = "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/d5dbjva7_subsidi.png";
export const ICON_POPULER = "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/fazpd8ej_populer.png";
export const ICON_BELI_PROPERTI = "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/rwzcb4o4_logo%20beli%20properti.png";
export const ICON_KERJASAMA = "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/sjy1m24v_logo%20kerjasama.png";
export const ICON_POTONG_RUMPUT = "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/4igyedeh_potong%20rumput.png";
export const ICON_HOME_CLEANING = "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/bo9eddcu_home%20cleaning.png";
export const ICON_SERVICE_AC = "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/nl0kdg72_service%20ac.png";
export const ICON_JAGA_RUMAH = "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/dwm082xp_security.png";

export const navLinks = [
  { label: "Beli", href: "/cari-properti" },
  { label: "KPR", href: "/kpr" },
];

export const searchTabs = ["Beli", "Sewa", "Baru"];

export const quickCategories = [
  { label: "Beli Properti", icon: "Home", color: "bg-[#001DF3]" },
  { label: "Kerjasama", icon: "House", color: "bg-[#00B512]" },
];

export const propertyTypes = [
  { label: "Rumah", icon: "Home" },
  { label: "Tanah", icon: "Trees" },
  { label: "Apartemen", icon: "Building2" },
  { label: "Ruko", icon: "Store" },
  { label: "Perkantoran", icon: "Briefcase" },
  { label: "Gudang", icon: "Warehouse" },
  { label: "Pabrik", icon: "Factory" },
  { label: "Hotel", icon: "Hotel" },
  { label: "Kost", icon: "BedDouble" },
  { label: "Villa", icon: "Palmtree" },
];

export const promoCards = [
  { title: "#BeliRumahJadiMudah", accent: "JadiMudah", bg: "bg-[#001DF3]" },
  { title: "BUKA PILIH SUKA", bg: "bg-[#00B512]" },
];

/* ---------------- Listing: proyek Greenpark Group (partner resmi) ---------------- */
export const allListings = greenparkListings;

// Properti pilihan di beranda: urut dari harga terjangkau
export const newListings = [...greenparkListings].sort((a, b) => a.priceValue - b.priceValue);

export const subsidiListings = newListings.slice(0, 4);
export const popularListings = greenparkListings.slice(0, 9);

export const listingTabs = ["Depok", "Jakarta Selatan", "Tangerang Selatan", "Kab. Bogor"];

export const favoriteLocations = [
  "Jakarta",
  "Bogor",
  "Depok",
  "Tangerang",
  "Bekasi",
  "BSD",
  "Jakarta Timur",
  "Cibubur",
  "PIK",
  "Bandung",
];

export const testimonials = [
  {
    name: "Harry Harth",
    role: "Pembeli Perumahan Didepok via huniaja.com",
    avatar: "https://i.pravatar.cc/150?img=12",
    text: "Cari hunian via huniaja.com lancar banget! Fitur pencarian terkategorisasi dengan baik. Setelah saya isi data diri untuk mencari info lebih lanjut soal rumah idepok, saya diarahkan untuk berkomunikasi langsung dengan agen. Agennya responsif dan ahli dalam pekerjaannya. Itu yang bikin saya yakin.",
  },
  {
    name: "Siti Rahmawati",
    role: "Pembeli Rumah di BSD via huniaja.com",
    avatar: "https://i.pravatar.cc/150?img=45",
    text: "Proses pembelian rumah pertama saya sangat mudah dengan Huniaja. Timnya membantu dari awal sampai akhir, semua transparan dan cepat. Sangat direkomendasikan untuk keluarga muda!",
  },
  {
    name: "Budi Santoso",
    role: "Investor Properti via huniaja.com",
    avatar: "https://i.pravatar.cc/150?img=33",
    text: "Sebagai investor, saya butuh informasi properti yang akurat dan cepat. Huniaja memberikan semua itu dengan ekosistem yang lengkap. Sudah 3 transaksi berhasil saya lakukan disini.",
  },
];

export const whyFeatures = [
  { title: "Platform Properti Tumbuh Paling Cepat", icon: "TrendingUp", color: "text-green-600" },
  { title: "Paling Inovatif dengan Teknologi AI", icon: "Cpu", color: "text-blue-600" },
  { title: "Ekosistem Properti Paling Tepercaya", icon: "ShieldCheck", color: "text-blue-700" },
  { title: "Jaringan Agen & Developer Terluas", icon: "Users", color: "text-amber-500" },
  { title: "Sistem Afiliasi Properti Terbaik", icon: "Megaphone", color: "text-red-500" },
];

export const footerCols = [
  { title: "Tentang Kami", links: ["Karir", "Afiliasi", "Edukasi Agen", "Acara", "Artikel"] },
  { title: "Transaksi", links: ["Komunitas", "Tips Jual/Sewa", "KPR Syariah", "Home Service", "Cuan Dari Rumah"] },
  {
    title: "Mobile App",
    links: ["Kerjasama", "Pusat Bantuan", "Syarat & Ketentuan", "Kebijakan Privasi", "Estimasi Nilai Properti"],
  },
];
