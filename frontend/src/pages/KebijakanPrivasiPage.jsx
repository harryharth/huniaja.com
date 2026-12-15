import React from "react";
import { Database, UserCog, Share2, Cookie, ShieldCheck, UserCheck } from "lucide-react";
import LegalPage from "../components/site/LegalPage";

const SECTIONS = [
  {
    id: "data-dikumpulkan",
    Icon: Database,
    title: "Data yang Kami Kumpulkan",
    body: [
      "Kami hanya menyimpan data yang benar-benar diperlukan agar layanan Huniaja bisa berjalan: nama, alamat email, nomor WhatsApp, dan preferensi pencarian properti. Kalau kamu upload dokumen KPR atau foto properti, semuanya dienkripsi dan diakses hanya oleh tim terkait.",
    ],
  },
  {
    id: "penggunaan-data",
    Icon: UserCog,
    title: "Bagaimana Data Digunakan",
    body: [
      "Data kamu kami pakai untuk mencocokkan properti relevan, mengirim penawaran, menghubungkan dengan agen manusia kami, dan meningkatkan pengalamanmu. Tidak akan pernah kami jual atau tukar ke pihak ketiga tanpa persetujuanmu.",
    ],
  },
  {
    id: "mitra",
    Icon: Share2,
    title: "Berbagi dengan Mitra",
    body: [
      "Kalau kamu setuju terhubung dengan mitra bank atau developer (misalnya lewat pengajuan KPR), kami hanya membagikan data yang perlu untuk proses tersebut — bukan seluruh riwayat kamu.",
    ],
  },
  {
    id: "cookie",
    Icon: Cookie,
    title: "Cookie & Analitik",
    body: [
      "Kami menggunakan cookie standar untuk mengingat preferensimu (misal: kota favorit) dan analitik anonim (Google Analytics) untuk memperbaiki pengalaman pengguna. Kamu bisa nonaktifkan cookie kapan saja via pengaturan browser.",
    ],
  },
  {
    id: "keamanan",
    Icon: ShieldCheck,
    title: "Keamanan",
    body: [
      "Semua transmisi data via HTTPS. Password admin di-hash dengan bcrypt, dan kami rutin melakukan audit keamanan. Kalau kamu mendeteksi anomali atau kebocoran, hubungi kami segera lewat WhatsApp.",
    ],
  },
  {
    id: "hak",
    Icon: UserCheck,
    title: "Hak-Hakmu",
    body: [
      "Kamu bisa meminta akses, koreksi, atau penghapusan datamu kapan saja. Cukup kirim permintaan via halaman Kontak atau WhatsApp resmi Huniaja, dan tim kami akan memprosesnya dalam 7 hari kerja.",
    ],
  },
];

export default function KebijakanPrivasiPage() {
  return (
    <LegalPage
      title="Kebijakan Privasi"
      desc="Bagaimana kami mengumpulkan, menggunakan, dan melindungi data pribadi Anda."
      sections={SECTIONS}
      ctaMessage="Halo Huniaja, saya ingin bertanya tentang Kebijakan Privasi."
    />
  );
}
