import React from "react";
import { FileText, Users, Scale, Shield, AlertTriangle, RefreshCw } from "lucide-react";
import LegalPage from "../components/site/LegalPage";

const SECTIONS = [
  {
    id: "pendahuluan",
    Icon: FileText,
    title: "Pendahuluan",
    body: [
      'Selamat datang di Huniaja.com. Dokumen ini mengatur hubungan antara pengguna ("Anda") dengan PT Harry Harth Corporation selaku pengelola Huniaja.com.',
      "Dengan mengakses atau menggunakan layanan kami, Anda setuju untuk terikat dengan Syarat & Ketentuan ini serta Kebijakan Privasi kami.",
    ],
  },
  {
    id: "akun",
    Icon: Users,
    title: "Akun Pengguna",
    body: [
      "Anda bertanggung jawab menjaga kerahasiaan kredensial akun Anda.",
      "Data yang Anda daftarkan wajib akurat, lengkap, dan diperbarui secara berkala.",
      "Huniaja berhak menangguhkan atau menghapus akun yang terindikasi melanggar S&K ini.",
    ],
  },
  {
    id: "iklan",
    Icon: Scale,
    title: "Pemasangan Iklan",
    body: [
      "Iklan yang dipasang wajib menampilkan informasi properti yang benar dan tidak menyesatkan.",
      "Dilarang memasang iklan properti fiktif, duplikat, atau melanggar hukum yang berlaku di Indonesia.",
      "Huniaja berhak menurunkan atau menghapus iklan yang tidak sesuai standar kualitas kami.",
    ],
  },
  {
    id: "privasi",
    Icon: Shield,
    title: "Privasi & Data",
    body: [
      "Kami mengumpulkan data pribadi hanya sebatas yang diperlukan untuk memberikan layanan terbaik.",
      "Data Anda tidak akan dijual ke pihak ketiga. Rincian selengkapnya terdapat pada Kebijakan Privasi.",
    ],
  },
  {
    id: "tanggung-jawab",
    Icon: AlertTriangle,
    title: "Batasan Tanggung Jawab",
    body: [
      "Huniaja berperan sebagai platform yang menghubungkan pembeli, penjual, agen, dan developer.",
      "Transaksi properti tetap terjadi antar pihak; Huniaja tidak bertanggung jawab atas kerugian yang timbul dari perjanjian di luar platform.",
    ],
  },
  {
    id: "perubahan",
    Icon: RefreshCw,
    title: "Perubahan Ketentuan",
    body: [
      "Kami dapat memperbarui S&K ini dari waktu ke waktu. Perubahan signifikan akan diumumkan melalui email atau di halaman ini.",
      "Penggunaan layanan setelah perubahan berlaku dianggap sebagai persetujuan atas versi terbaru.",
    ],
  },
];

export default function SKPage() {
  return (
    <LegalPage
      title="Syarat & Ketentuan"
      desc="Aturan main yang jelas supaya setiap transaksi di Huniaja berjalan aman dan adil untuk semua pihak."
      sections={SECTIONS}
      ctaMessage="Halo Huniaja, saya ingin bertanya tentang Syarat & Ketentuan."
    />
  );
}
