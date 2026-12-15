import React, { useState } from "react";
import { KeyRound, Tag, Landmark, FileCheck2 } from "lucide-react";
import { PageShell, PageHero, Container, FaqList, CtaBand } from "../components/site/ui";

const GROUPS = [
  {
    key: "beli",
    label: "Membeli",
    Icon: KeyRound,
    items: [
      {
        q: "Apakah konsultasi dengan agen Huniaja berbayar?",
        a: "Konsultasi awal gratis. Kami membantu memahami kebutuhan, budget, dan area yang cocok sebelum Anda memutuskan survei.",
      },
      {
        q: "Bagaimana cara menjadwalkan survei properti?",
        a: "Tekan tombol “Jadwalkan survei” di halaman properti atau hubungi kami via WhatsApp. Agen akan mengatur waktu yang sesuai dengan Anda dan pemilik.",
      },
      {
        q: "Apa arti label “Terverifikasi”?",
        a: "Properti tersebut sudah ditinjau agen kami, baik kondisi fisiknya maupun kelengkapan dokumen dasarnya.",
      },
      {
        q: "Bisakah saya minta dicarikan properti yang belum ada di website?",
        a: "Bisa. Ceritakan kriteria Anda dan kami bantu carikan dari jaringan pemilik dan developer kami.",
      },
    ],
  },
  {
    key: "jual",
    label: "Menjual",
    Icon: Tag,
    items: [
      {
        q: "Bagaimana cara menitipkan properti untuk dijual?",
        a: "Isi form di halaman Titip Jual atau hubungi kami via WhatsApp. Agen akan menjadwalkan survei dan memberi penilaian harga.",
      },
      {
        q: "Bagaimana harga jual ditentukan?",
        a: "Kami membandingkan listing dan transaksi di sekitar properti Anda, mempertimbangkan kondisi dan legalitas, lalu menyepakati harga bersama Anda.",
      },
      {
        q: "Kapan komisi agen dibayarkan?",
        a: "Besaran dan waktu pembayaran komisi disepakati secara tertulis di perjanjian titip jual sebelum pemasaran dimulai.",
      },
    ],
  },
  {
    key: "kpr",
    label: "KPR",
    Icon: Landmark,
    items: [
      {
        q: "Apakah Huniaja membantu pengajuan KPR?",
        a: "Ya. Kami bantu simulasi, cek kelengkapan dokumen, membandingkan program dari beberapa bank, sampai akad kredit.",
      },
      {
        q: "Berapa lama proses KPR?",
        a: "Umumnya 2–4 minggu sejak dokumen lengkap, tergantung bank dan hasil appraisal.",
      },
      {
        q: "Apakah simulasi cicilan di website sudah pasti?",
        a: "Belum. Simulasi adalah perkiraan. Angka akhir mengikuti penawaran bank, termasuk bunga setelah masa fix dan biaya lainnya.",
      },
    ],
  },
  {
    key: "legal",
    label: "Legalitas",
    Icon: FileCheck2,
    items: [
      {
        q: "Dokumen apa yang perlu dicek sebelum membeli?",
        a: "Sertifikat (SHM/HGB) yang datanya sesuai di BPN, PBG/IMB, bukti lunas PBB, serta identitas pemilik. Kami bantu memeriksanya sebelum Anda membayar tanda jadi.",
      },
      {
        q: "Apa beda SHM dan HGB?",
        a: "SHM adalah hak milik penuh tanpa batas waktu. HGB adalah hak membangun di atas tanah untuk jangka waktu tertentu dan dapat diperpanjang atau ditingkatkan menjadi SHM sesuai ketentuan.",
      },
      {
        q: "Siapa yang mengurus AJB dan balik nama?",
        a: "AJB dibuat di hadapan notaris/PPAT. Agen kami membantu koordinasi jadwal dan kelengkapan dokumen sampai proses balik nama.",
      },
    ],
  },
];

export default function FAQPage() {
  const [active, setActive] = useState(GROUPS[0].key);
  const group = GROUPS.find((g) => g.key === active);

  return (
    <PageShell>
      <PageHero
        eyebrow="Pusat Bantuan"
        title="Jawaban jujur untuk pertanyaan yang paling sering kami terima."
        desc="Pilih topik di bawah. Kalau jawabannya belum ada, agen kami siap membantu lewat WhatsApp."
      />
      <section className="py-14 md:py-20 bg-white">
        <Container className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8 lg:gap-14">
          <nav className="flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:sticky lg:top-24 self-start">
            {GROUPS.map(({ key, label, Icon }) => (
              <button
                key={key}
                onClick={() => setActive(key)}
                className={`flex items-center gap-3 h-12 px-4 rounded-lg text-[15px] font-semibold whitespace-nowrap transition ${
                  active === key ? "bg-[#000066] text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className={`w-5 h-5 ${active === key ? "text-[#00B512]" : "text-slate-400"}`} /> {label}
              </button>
            ))}
          </nav>
          <div>
            <h2 className="text-2xl font-extrabold text-[#000066]">{group.label}</h2>
            <div className="mt-4">
              <FaqList items={group.items} />
            </div>
          </div>
        </Container>
      </section>
      <CtaBand
        title="Pertanyaan Anda belum terjawab?"
        desc="Tanyakan langsung ke agen kami. Gratis dan tanpa kewajiban."
        message="Halo Huniaja, saya punya pertanyaan."
        secondary={{ label: "Halaman kontak", to: "/kontak" }}
      />
    </PageShell>
  );
}
