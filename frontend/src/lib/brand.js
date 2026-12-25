/* Satu sumber identitas merek Huniaja (Fase 1 Property Ecosystem, P1-1).
   Warna dan huruf ada di brandTokens.json, yang juga dibaca tailwind.config.js:
   pakai kelas Tailwind `bg-hj-blue`, `text-hj-navy`, `font-hj` dan seterusnya, atau variabel CSS
   `var(--hj-blue)`, bukan kode warna yang ditulis di banyak tempat.
   Berkas ini belum mengubah tampilan apa pun. Halaman memakainya bertahap di P1-3 s.d. P1-7. */
import tokens from "./brandTokens.json";

export const BRAND = {
  name: "Huniaja",
  category: "Property Ecosystem",
  // Tagline utama (master prompt 25-12-2026), tetap berbahasa Inggris.
  tagline: "One Ecosystem. Every Property Journey.",
  // Tagline kampanye lama, masih dipakai di materi pemasaran.
  campaignTag: "#BeliRumahJadiMudah",
  siteUrl: "https://www.huniaja.com",
  // Yang ditampilkan sebagai pengelola di situs (footer, tentang kami).
  operator: "Haotian Group",
  operatorLine: "dikelola oleh Haotian Group",
  // Badan hukum: HANYA untuk konteks hukum (S&K, kebijakan privasi). Jangan ditampilkan sebagai operator
  // atau pemegang izin properti/perantara: KBLI 68200 belum ada.
  legalName: "PT Woodoo Kreatif Digital",
  email: "halo@huniaja.com",
};

// Nilai bawaan meta SEO. Halaman tetap mengisi judul dan deskripsinya sendiri lewat useSeo (P1-3).
export const META_DEFAULT = {
  title: "Huniaja | Property Ecosystem",
  titleSuffix: " | Huniaja",
  description:
    "Huniaja adalah ekosistem properti: cari dan beli rumah langsung dari developer, bersama Mitra Huniaja, developer, dan layanan pendukung dalam satu platform.",
  locale: "id_ID",
  themeColor: tokens.colors.blue,
};

export const COLORS = tokens.colors;
export const FONTS = tokens.fonts;

// Judul halaman dengan akhiran merek: pageTitle("Cari Properti") -> "Cari Properti | Huniaja".
export const pageTitle = (title) => (title ? `${title}${META_DEFAULT.titleSuffix}` : META_DEFAULT.title);
