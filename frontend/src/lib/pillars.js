/* Registri 8 pilar Huniaja Property Ecosystem (Fase 1, P1-2): satu sumber untuk menu Ekosistem,
   halaman /ekosistem, halaman tiap pilar dan grid beranda.

   Aturan isi (audit 25-12-2026 §4 dan §9):
   - status "available" hanya bila fiturnya nyata dan bisa dipakai hari ini;
     "early" = sebagian / sandbox; "soon" = belum ada (tampil "Segera hadir", tanpa tombol palsu).
   - features[].to hanya rute yang benar-benar ada di App.js. Sejak P1-5 memakai /mitra, /mitra-academy dan
     /insight; alamat lama (/untuk-agen, /akademi-agen, /berita) hanya mengarah ke sana.
   - license: catatan izin yang WAJIB tampil di halaman pilar. Huniaja belum punya KBLI 68200;
     komisi transaksi dan layanan keuangan = "butuh izin / mitra berizin". Tidak ada escrow, wallet, pinjaman,
     atau produk investasi.
   - icon: nama ikon lucide-react (dipetakan ke komponen di tempat pemakaian). */

export const PILLAR_STATUS = {
  available: { id: "Tersedia", en: "Available" },
  early: { id: "Tahap awal", en: "Early access" },
  soon: { id: "Segera hadir", en: "Coming soon" },
};

export const PILLARS = [
  {
    no: "01",
    slug: "marketplace",
    href: "/cari-properti",
    icon: "Building2",
    status: "available",
    name: { id: "Property Marketplace", en: "Property Marketplace" },
    summary: {
      id: "Cari, bandingkan, dan simpan rumah baru langsung dari developer.",
      en: "Search, compare and save new homes directly from developers.",
    },
    features: [
      { to: "/cari-properti", label: { id: "Cari properti", en: "Search properties" } },
      { to: "/proyek", label: { id: "Proyek developer", en: "Developer projects" } },
      { to: "/bandingkan", label: { id: "Bandingkan", en: "Compare" } },
      { to: "/pasang-iklan", label: { id: "Pasang iklan", en: "List a property" } },
    ],
    license: null,
  },
  {
    no: "02",
    slug: "intelligence",
    href: null,
    icon: "LineChart",
    status: "soon",
    name: { id: "Intelligence & Valuation", en: "Intelligence & Valuation" },
    summary: {
      id: "Data harga, tren pasar, dan perkiraan nilai properti.",
      en: "Price data, market trends and property value estimates.",
    },
    // Yang sudah ada hanya artikel/panduan; data dan estimasi nilai belum ada.
    features: [{ to: "/insight", label: { id: "Insight & panduan", en: "Insights & guides" } }],
    license: {
      id: "Estimasi nilai nantinya berupa perkiraan, bukan penilaian resmi KJPP.",
      en: "Value estimates will be indicative only, not an official KJPP appraisal.",
    },
  },
  {
    no: "03",
    slug: "mitra",
    href: "/mitra",
    icon: "Users",
    status: "available",
    name: { id: "Mitra Ecosystem", en: "Mitra Ecosystem" },
    summary: {
      id: "Belajar, bersertifikat, dan memasarkan properti sebagai Mitra Huniaja.",
      en: "Learn, get certified and market properties as a Huniaja Mitra.",
    },
    features: [
      { to: "/mitra", label: { id: "Jadi Mitra", en: "Become a Mitra" } },
      { to: "/mitra-academy", label: { id: "Mitra Academy", en: "Mitra Academy" } },
      { to: "/sertifikat", label: { id: "Cek sertifikat", en: "Verify certificate" } },
    ],
    license: {
      id: "Komisi dari transaksi properti butuh izin atau mitra berizin. Huniaja belum memegang izin perantara properti.",
      en: "Commission on property transactions requires a licence or a licensed partner. Huniaja does not yet hold a property brokerage licence.",
    },
  },
  {
    no: "04",
    slug: "developer",
    href: "/developer-partnership",
    icon: "HardHat",
    status: "available",
    name: { id: "Developer Ecosystem", en: "Developer Ecosystem" },
    summary: {
      id: "Dashboard proyek, unit, prospek, dan penjualan untuk developer.",
      en: "Project, unit, lead and sales dashboard for developers.",
    },
    features: [
      { to: "/developer-partnership", label: { id: "Kemitraan developer", en: "Developer partnership" } },
      { to: "/developer", label: { id: "Direktori developer", en: "Developer directory" } },
    ],
    license: null,
  },
  {
    no: "05",
    slug: "transaksi",
    href: "/permintaan-booking",
    icon: "ArrowLeftRight",
    status: "early",
    name: { id: "Transaction & Financial", en: "Transaction & Financial" },
    summary: {
      id: "Permintaan booking, ruang transaksi, dan dokumen dalam satu alur.",
      en: "Booking requests, transaction room and documents in one flow.",
    },
    features: [{ to: "/permintaan-booking", label: { id: "Permintaan booking", en: "Booking requests" } }],
    license: {
      id: "Huniaja bukan bank dan tidak menyimpan dana (bukan escrow atau dompet). Pembayaran langsung ke developer. Komisi transaksi butuh izin atau mitra berizin.",
      en: "Huniaja is not a bank and does not hold funds (no escrow or wallet). Payments go directly to the developer. Transaction commissions require a licence or a licensed partner.",
    },
  },
  {
    no: "06",
    slug: "pembiayaan",
    href: "/kpr",
    icon: "Landmark",
    status: "early",
    name: { id: "Mortgage & Financing", en: "Mortgage & Financing" },
    summary: {
      id: "Simulasi KPR dan cicilan uang muka langsung ke developer.",
      en: "Mortgage simulation and down-payment instalments paid directly to the developer.",
    },
    features: [{ to: "/kpr", label: { id: "Simulasi KPR", en: "Mortgage simulator" } }],
    license: {
      id: "Huniaja tidak memberi pinjaman. Pengajuan KPR hanya lewat bank atau lembaga berizin OJK.",
      en: "Huniaja does not lend. Mortgage applications go only through banks or OJK-licensed institutions.",
    },
  },
  {
    no: "07",
    slug: "pengelolaan",
    href: null,
    icon: "KeyRound",
    status: "soon",
    name: { id: "Property Management", en: "Property Management" },
    summary: {
      id: "Pengelolaan properti setelah serah terima.",
      en: "Managing a property after handover.",
    },
    features: [],
    license: {
      id: "Pengelolaan sewa atas nama pemilik bisa termasuk jasa perantara; izinnya dicek sebelum fitur dibuka.",
      en: "Managing rentals on an owner's behalf may count as brokerage; licensing will be checked before launch.",
    },
  },
  {
    no: "08",
    slug: "investasi",
    href: null,
    icon: "Briefcase",
    status: "soon",
    name: { id: "Business & Investment", en: "Business & Investment" },
    summary: {
      id: "Kemitraan korporasi dengan Huniaja.",
      en: "Corporate partnerships with Huniaja.",
    },
    // Hanya formulir ajakan kemitraan; bukan produk investasi.
    features: [{ to: "/investor-partnership", label: { id: "Ajukan kemitraan", en: "Partnership inquiry" } }],
    license: {
      id: "Bukan produk investasi atau urun dana. Penawaran investasi ke publik butuh izin OJK.",
      en: "Not an investment or crowdfunding product. Public investment offers require an OJK licence.",
    },
  },
];

export const pillarBySlug = (slug) => PILLARS.find((p) => p.slug === slug) || null;
export const pillarPath = (p) => `/ekosistem/${p.slug}`;
// Revisi owner 25-12: klik pilar langsung ke fitur aslinya. null = "Segera hadir" (tampil tanpa link).
// /ekosistem/:pilar hanya mengalihkan ke sini (atau ke /ekosistem).
export const pillarHref = (p) => p.href || null;
// Teks sesuai bahasa: t(p.name, "en"). Bahasa lain jatuh ke Indonesia.
export const t = (v, lang = "id") => (v && typeof v === "object" ? v[lang] || v.id : v || "");
