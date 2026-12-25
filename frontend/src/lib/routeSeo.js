import { useLocation } from "react-router-dom";
import { useSeo } from "./seo";
import { META_DEFAULT } from "./brand";

/* Judul dan deskripsi untuk halaman publik yang belum memasang useSeo sendiri (P1-3).
   Halaman yang sudah punya useSeo (beranda, cari properti, proyek detail, developer, kemitraan,
   akademi, sertifikat, tentang kami, favorit, profil mitra, detail properti, detail artikel) TIDAK dicantumkan
   di sini, supaya tidak saling menimpa. /promo/:slug mengatur judulnya sendiri.
   Kata-kata: tanpa klaim izin yang belum ada (perantara/KBLI 68200, escrow, pinjaman). */
const s = (title, description) => ({ title: `${title}${META_DEFAULT.titleSuffix}`, description });

export const ROUTE_SEO = {
  "/proyek": s(
    "Proyek Perumahan Baru dari Developer",
    "Jelajahi proyek perumahan baru dari developer: harga mulai, tipe unit, lokasi, dan ketersediaan unit langsung dari data proyek."
  ),
  "/untuk-agen": s(
    "Gabung Huniaja Mitra",
    "Jadi Huniaja Mitra: pasarkan proyek developer, ikuti Mitra Academy, dan pantau prospek Anda dari satu dashboard."
  ),
  "/titip-jual": s(
    "Titip Jual atau Pasang Iklan Properti",
    "Pasang iklan rumah, tanah, atau apartemen Anda di Huniaja. Isi data properti, tim kami memeriksa lalu menayangkannya."
  ),
  // Halaman yang sama dengan /titip-jual: canonical diarahkan ke /titip-jual.
  "/pasang-iklan": {
    ...s(
      "Pasang Iklan Properti",
      "Pasang iklan rumah, tanah, atau apartemen Anda di Huniaja. Isi data properti, tim kami memeriksa lalu menayangkannya."
    ),
    path: "/titip-jual",
  },
  "/kpr": s(
    "Simulasi KPR",
    "Hitung perkiraan cicilan KPR: harga, uang muka, tenor, dan bunga. Pengajuan KPR tetap diputuskan oleh bank."
  ),
  "/berita": s(
    "Insight Properti",
    "Artikel, panduan membeli rumah, tips KPR, dan kabar pasar properti dari tim Huniaja."
  ),
  "/kontak": s(
    "Hubungi Huniaja",
    "Hubungi tim Huniaja lewat WhatsApp, email, atau formulir untuk pertanyaan properti, kemitraan, dan bantuan akun."
  ),
  "/karir": s(
    "Karier di Huniaja",
    "Lowongan dan peluang berkarier bersama tim Huniaja Property Ecosystem."
  ),
  "/faq": s(
    "Pertanyaan Umum (FAQ)",
    "Jawaban atas pertanyaan yang sering diajukan tentang mencari properti, survei, booking, KPR, dan akun Huniaja."
  ),
  "/syarat-ketentuan": s(
    "Syarat dan Ketentuan",
    "Syarat dan ketentuan penggunaan situs dan layanan Huniaja."
  ),
  "/kebijakan-privasi": s(
    "Kebijakan Privasi",
    "Cara Huniaja mengumpulkan, memakai, dan melindungi data pribadi pengguna."
  ),
  "/bandingkan": s("Bandingkan Properti", "Bandingkan harga, luas, dan spesifikasi beberapa properti sekaligus."),
  "/login": s("Masuk atau Daftar", "Masuk atau buat akun Huniaja untuk menyimpan properti, menjadwalkan survei, dan memantau booking."),
};

// Komponen tanpa tampilan: dipasang sekali di App.js, di dalam BrowserRouter.
export default function RouteSeo() {
  const { pathname } = useLocation();
  const key = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const seo = ROUTE_SEO[key];
  useSeo(seo ? { path: key, ...seo } : {});
  return null;
}
