import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

/**
 * Minimal i18n system. Keys are the Indonesian phrase itself, so untranslated
 * text still falls back gracefully. Only ADD keys here when you actually
 * translate them in a component (via useT()) — this keeps the file scannable.
 */
export const LANGS = {
  id: { label: "Indonesia", short: "ID", flag: "🇮🇩" },
  en: { label: "English (US)", short: "EN", flag: "🇺🇸" },
};

const dict = {
  en: {
    // Header nav
    "Beli": "Buy",
    "Konsultasi": "Consult",
    "KPR": "Mortgage",
    "Kerjasama": "Partner",
    "Karir": "Career",
    "Berita": "Article",
    "Artikel": "Article",
    "Tentang Kami": "About Us",
    "Kontak": "Contact",
    "Pasang Iklan": "List Property",
    "Masuk/Daftar": "Sign In / Up",
    "Masuk / Daftar": "Sign In / Up",
    "Masuk": "Sign In",
    "Daftar": "Sign Up",
    "Keluar": "Sign Out",
    "Akunku": "My Account",
    "Favorit": "Favorites",
    "Riwayat Pengajuan": "Submission History",
    "Cari properti...": "Search properties...",
    "Cari": "Search",

    // Search tabs
    "Rumah": "House",
    "Apartemen": "Apartment",
    "Tanah": "Land",
    "Kavling": "Plot",

    // Home hero
    "Klaim Voucher": "Claim Voucher",
    "Beli Properti": "Buy Property",
    "Cari Properti": "Find Property",
    "Potong Rumput": "Lawn Care",
    "Home Cleaning": "Home Cleaning",
    "Service AC": "AC Service",
    "Jaga Rumah": "House Sitting",
    "LIHAT SEMUA": "SEE ALL",
    "Lihat Semua": "See All",
    "Chat AI": "AI Chat",

    // Sections
    "Listing Baru": "New Listings",
    "Populer": "Popular",
    "Properti yang paling banyak Diskonya": "Properties with the biggest discounts",
    "Kenapa Huniaja?": "Why Huniaja?",
    "Kenapa Huniaja": "Why Huniaja",

    // CTAs common
    "Hubungi Kami": "Contact Us",
    "Chat WhatsApp": "Chat on WhatsApp",
    "Chat WhatsApp Sekarang": "Chat on WhatsApp Now",
    "Ajukan via Form": "Submit Form",
    "Kirim": "Send",
    "Kirim Pesan": "Send Message",
    "Kirim Lamaran": "Submit Application",
    "Mengirim...": "Sending...",
    "Batal": "Cancel",
    "Simpan": "Save",
    "Hapus": "Delete",
    "Kembali ke Beranda": "Back to Home",

    // Property detail
    "Fasilitas & Lingkungan": "Facilities & Neighborhood",
    "Deskripsi": "Description",
    "Spesifikasi": "Specifications",
    "Kamar Tidur": "Bedrooms",
    "Kamar Mandi": "Bathrooms",
    "Luas Tanah": "Land Area",
    "Luas Bangunan": "Building Area",
    "Terverifikasi": "Verified",
    "Download Brosur": "Download Brochure",

    // Auth / Login
    "Satu klik dengan Google — tanpa password, tanpa ribet.": "One click with Google — no password, no hassle.",
    "Lanjutkan dengan Google": "Continue with Google",
    "ATAU MASUK DENGAN EMAIL": "OR SIGN IN WITH EMAIL",
    "ATAU": "OR",
    "Email": "Email",
    "Password": "Password",
    "Masuk sebagai Admin →": "Sign in as Admin →",
    "Dengan masuk, kamu menyetujui": "By signing in, you agree to",
    "Syarat & Ketentuan": "Terms & Conditions",
    "Email & password wajib diisi.": "Email & password are required.",
    "Email atau password salah.": "Wrong email or password.",

    // Account page
    "Halo": "Hello",
    "AKUN HUNIAJA": "HUNIAJA ACCOUNT",
    "Profil": "Profile",
    "Profilmu": "Your Profile",
    "Data ini berasal dari akun Google-mu.": "This data comes from your Google account.",
    "Nama Lengkap": "Full Name",
    "ID Akun": "Account ID",
    "Keluar dari akun": "Sign out of account",
    "Belum ada properti favorit": "No favorite properties yet",
    "Klik ikon hati di properti manapun untuk menyimpannya di sini.": "Tap the heart icon on any property to save it here.",
    "Jelajahi Properti": "Browse Properties",
    "Belum ada pengajuan": "No submissions yet",
    "Form konsultasi, brosur, kontak, dan lamaran karir kamu akan muncul di sini.": "Your consult, brochure, contact & career forms will appear here.",
    "Mulai Konsultasi": "Start a Consult",

    // Footer
    "Beranda": "Home",
    "Pusat Bantuan": "Help Center",
    "FAQ": "FAQ",
    "S&K": "T&C",
    "Ikuti Kami": "Follow Us",

    // Language switcher itself
    "Bahasa": "Language",

    // Hero / Home extras
    "Ajukan Sekarang": "Apply Now",
    "Lihat Promo": "See Promo",
    "Berlaku s/d 31 Des": "Valid until Dec 31",
    "Tenor s/d 20 Tahun": "Tenor up to 20 Years",
    "Untuk Rumah Terpilih": "For Selected Homes",

    // KPR page
    "KPR SYARIAH · BEBAS RIBA": "SHARIA MORTGAGE · RIBA-FREE",
    "Cicilan tetap.": "Fixed installments.",
    "Hati tenang.": "Peace of mind.",
    "Rumah jadi milikmu.": "Your home, secured.",
    "Simulasi Cicilan Gratis": "Free Installment Simulation",
    "Lihat Cerita Mereka": "See Their Stories",
    "Fatwa DSN-MUI": "DSN-MUI Fatwa",
    "10+ Bank Rekanan": "10+ Partner Banks",
    "12.500+ Keluarga": "12,500+ Families",
    "PRINSIP KAMI": "OUR PRINCIPLES",
    "CERITA MEREKA": "THEIR STORIES",
    "Kenapa harus KPR syariah di Huniaja": "Why choose Sharia mortgage at Huniaja",
    "Simulasi Cicilan KPR": "Mortgage Installment Simulator",
    "dan Take Over Syariah": "and Sharia Take Over",
    "KPR Syariah": "Sharia Mortgage",
    "KPR Take Over Syariah": "Sharia Mortgage Take Over",
    "Simulasikan Cicilan KPR Syariah": "Simulate Sharia Mortgage",
    "Simulasikan Take Over Syariah": "Simulate Sharia Take Over",
    "Cicilan mulai": "Starting from",
    "Approval rate": "Approval rate",
    "92% disetujui": "92% approved",
    "Bank yang bekerjasama dengan": "Banks partnering with",
    "Langkah Mudah Mengajukan": "Easy Steps to Apply",
    "KPR Syariah di": "Sharia Mortgage at",

    // Konsultasi
    "KONSULTASI GRATIS": "FREE CONSULTATION",
    "Bingung mulai dari mana?": "Not sure where to start?",
    "Kami dengar dulu.": "We listen first.",
    "Pesan Sesi Konsultasi": "Book a Consultation",
    "Nomor WhatsApp": "WhatsApp Number",
    "Tujuan": "Goal",
    "Budget": "Budget",
    "Timeline": "Timeline",
    "Beli Rumah Pertama": "Buy First Home",
    "Investasi Properti": "Property Investment",
    "Refinancing / Take Over": "Refinancing / Take Over",
    "Dalam 3 Bulan": "Within 3 Months",
    "Dalam 6 Bulan": "Within 6 Months",
    "Belum Pasti": "Not Sure Yet",
    "Ceritakan sedikit kondisimu": "Tell us a bit about your situation",
    "Nama & nomor WhatsApp wajib diisi.": "Name & WhatsApp are required.",
    "Gagal mengirim data. Coba lagi ya.": "Failed to send. Please try again.",

    // Karir
    "KARIR HUNIAJA": "CAREERS AT HUNIAJA",
    "Bangun karir": "Build your career",
    "yang bermakna.": "that matters.",
    "Lamar Sekarang": "Apply Now",
    "Daftar Talent Pool": "Join Talent Pool",
    "Bab": "Chapter",
    "Bergabung": "Join",
    "Berkembang": "Grow",
    "Berkarya": "Create",
    "Berdampak": "Impact",
    "Nama, email & nomor WhatsApp wajib diisi.": "Name, email & WhatsApp are required.",
    "Gagal mengirim lamaran. Coba lagi ya.": "Failed to submit application. Please try again.",
    "Lamaran terkirim! Tim rekrutmen akan menghubungimu via WhatsApp.": "Application sent! Our team will contact you via WhatsApp.",

    // Property Detail
    "Deskripsi Properti": "Property Description",
    "Fasilitas Properti": "Property Facilities",
    "Utilitas": "Utilities",
    "Keamanan & Cluster": "Security & Cluster",
    "Interior": "Interior",
    "Dekat Dengan": "Nearby",
    "Belum ada fasilitas yang ditandai untuk properti ini.": "No facilities marked yet for this property.",
    "Simulasi KPR Properti Ini": "Simulate mortgage for this property",
    "Chat Agen": "Chat Huniaja Team",
    "Chat Tim Huniaja": "Chat Huniaja Team",

    // Akun page (extra)
    "Diterima": "Received",
    "Baru": "New",
    "Diproses": "In Progress",
    "Selesai": "Completed",
    "Pengajuan": "Submission",
    "Konsultasi": "Consultation",
    "Karir": "Career",
    "Kontak": "Contact",
    "Brosur": "Brochure",
    "Download Brosur": "Download Brochure",

    // P1-9: header (3 grup), footer, tombol instal, menu akun
    "Properti": "Property",
    "Ekosistem": "Ecosystem",
    "Tentang": "About",
    "Cari properti": "Search properties",
    "Rumah dan apartemen dari developer": "Homes and apartments from developers",
    "Proyek Baru": "New Projects",
    "Proyek developer yang sudah diperiksa": "Developer projects checked by Huniaja",
    "Developer": "Developer",
    "Direktori developer di Huniaja": "Directory of developers on Huniaja",
    "Bandingkan": "Compare",
    "Lihat proyek pilihan berdampingan": "See selected projects side by side",
    "Hitung & pasarkan": "Calculate & market",
    "Simulasi KPR": "Mortgage Calculator",
    "Perkirakan cicilan bulanan": "Estimate your monthly instalment",
    "Simulasi DP": "Down Payment Plan",
    "Pilih unit di halaman proyek": "Choose a unit on the project page",
    "Pasarkan Properti": "Market a Property",
    "Titip jual atau pasang iklan": "Consign or list a property",
    "Huniaja Property Ecosystem": "Huniaja Property Ecosystem",
    "Mulai dari sini": "Start here",
    "Semua pilar": "All pillars",
    "Ringkasan dan catatan izin tiap pilar": "Overview and licensing notes for each pillar",
    "Jadi Mitra": "Become a Mitra",
    "Pasarkan properti bersama Huniaja": "Market properties with Huniaja",
    "Mitra Academy": "Mitra Academy",
    "Belajar dan dapatkan sertifikat": "Learn and get certified",
    "Tentang Huniaja": "About Huniaja",
    "Insight": "Insight",
    "Artikel dan panduan properti": "Property articles and guides",
    "Siapa kami dan cara kami bekerja": "Who we are and how we work",
    "Hubungi tim Huniaja": "Contact the Huniaja team",
    "Cari properti dan proyek baru": "Find properties and new projects",
    "Insight, panduan, dan data pasar": "Insights, guides and market data",
    "Gabung Mitra dan Mitra Academy": "Join as a Mitra and Mitra Academy",
    "Tayangkan dan kelola proyek": "List and manage projects",
    "Booking dan pantau prosesnya": "Book and track the process",
    "Simulasi dan pengajuan KPR ke bank": "Mortgage simulation and bank applications",
    "Pengelolaan properti": "Property management",
    "Kemitraan untuk investor": "Partnerships for investors",
    "Segera hadir": "Coming soon",
    "Tahap awal": "Early access",
    "Tersedia": "Available",
    "Cicilan DP": "Down payment instalments",
    "Bayar DP bertahap, langsung ke developer": "Pay the down payment in stages, directly to the developer",
    "Di proyek yang developernya membuka cicilan DP, Anda bisa mengajukan jadwal bayar uang muka bertahap. Pembayaran ditransfer langsung ke rekening developer. Huniaja bukan pemberi pinjaman.": "On projects whose developer offers down payment instalments, you can request a staged payment schedule. Payments go straight to the developer's account. Huniaja is not a lender.",
    "Lihat proyek": "View projects",
    "Cicilan DP langsung ke developer": "Down payment instalments paid directly to the developer",
    "Tersedia di proyek yang developernya membukanya. Huniaja bukan pemberi pinjaman.": "Available on projects whose developer offers it. Huniaja is not a lender.",
    "Profil Saya": "My Profile",
    "Dashboard Developer": "Developer Dashboard",
    "Profil Perusahaan & Verifikasi": "Company Profile & Verification",
    "Profil Mitra": "Mitra Profile",
    "Dashboard Mitra": "Mitra Dashboard",
    "Level Saya": "My Level",
    "Link Referral": "Referral Link",
    "Pengaturan Akun": "Account Settings",
    "Dashboard Pembeli": "Buyer Dashboard",
    "Properti Favorit": "Favorite Properties",
    "Properti yang Dilihat": "Viewed Properties",
    "Pembelian Saya": "My Purchases",
    "Transaksi Saya": "My Transactions",
    "Pengguna Huniaja": "Huniaja user",
    "Peran aktif:": "Active role:",
    "Pembeli": "Buyer",
    "Mitra": "Mitra",
    "Admin": "Admin",
    "Pengguna": "User",
    "Dashboard": "Dashboard",
    "Proyek": "Projects",
    "Prospek": "Leads",
    "Penjualan": "Sales",
    "Laporan": "Reports",
    "Academy": "Academy",
    "Komisi": "Commission",
    "Hubungi Tim Huniaja": "Contact the Huniaja Team",
    "Buka menu": "Open menu",
    "Tutup menu": "Close menu",
    "Menu utama": "Main menu",
    "Menu akun": "Account menu",
    "Huniaja - Beranda": "Huniaja - Home",
    "Instal App": "Install App",
    "Install Aplikasi Huniaja": "Install the Huniaja App",
    "Direktori Developer": "Developer Directory",
    "Kerja Sama": "Partnerships",
    "Kerja Sama Developer": "Developer Partnership",
    "Bergabung sebagai Mitra": "Join as a Mitra",
    "Kerja Sama Investor": "Investor Partnership",
    "Kemitraan Strategis": "Strategic Partnerships",
    "Pasang Iklan oleh Pemilik": "List Your Own Property",
    "Perusahaan": "Company",
    "Bantuan": "Help",
    "Kebijakan Privasi": "Privacy Policy",
    "Huniaja di": "Huniaja on",
    "Konsultasi dengan tim Huniaja": "Talk to the Huniaja team",
    "dikelola oleh": "operated by",
    "Huniaja, Property Ecosystem: satu ekosistem untuk setiap perjalanan properti, dari mencari rumah, bermitra, sampai memantau prosesnya.": "Huniaja Property Ecosystem: one ecosystem for every property journey, from finding a home and partnering to tracking the process.",
    "Harga dan ketersediaan properti dapat berubah sewaktu-waktu.": "Property prices and availability may change at any time.",
  },
};

const LangContext = createContext({
  lang: "id",
  setLang: () => {},
  t: (s) => s,
});

const STORAGE_KEY = "huniaja_lang";

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    if (typeof window === "undefined") return "id";
    // P1-9: pemilih bahasa (LangSwitcher) menyimpan pilihan di cookie "googtrans" (/id/en).
    // Teks milik kita (header, footer, hero, Ekosistem) mengikuti cookie itu; tanpa cookie = Indonesia.
    // Bagian itu diberi translate="no" supaya Google Translate tidak menerjemahkan ulang.
    const m = document.cookie.match(/(?:^|;\s*)googtrans=\/[^/]*\/([^;]+)/);
    const code = m ? decodeURIComponent(m[1]) : "id";
    return LANGS[code] ? code : "id";
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, lang);
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((l) => {
    if (LANGS[l]) setLangState(l);
  }, []);

  const t = useCallback(
    (key) => {
      if (lang === "id") return key;
      return (dict[lang] && dict[lang][key]) || key;
    },
    [lang]
  );

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  return useContext(LangContext);
}

export function useT() {
  return useContext(LangContext).t;
}
