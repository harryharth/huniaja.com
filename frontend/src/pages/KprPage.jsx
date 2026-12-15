import React from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Briefcase, Store, Lightbulb, ArrowRight } from "lucide-react";
import {
  PageShell,
  PageHero,
  Container,
  SectionTitle,
  Steps,
  FaqList,
  CtaBand,
  btn,
} from "../components/site/ui";
import { KprCalculator } from "../components/AgentHome";

const HERO_IMG =
  "https://images.unsplash.com/photo-1560520653-9e0e4c89eb11?w=1600&q=80";

const JOURNEY = [
  { title: "Hitung kemampuan", desc: "Idealnya cicilan tidak lebih dari sekitar 30–35% penghasilan bulanan. Mulai dari simulasi di atas." },
  { title: "Siapkan dokumen", desc: "Kami bantu cek kelengkapan berkas sesuai status pekerjaan Anda sebelum diajukan." },
  { title: "Pilih bank & program", desc: "Bandingkan bunga, masa fix, biaya provisi, dan penalti pelunasan dari beberapa bank." },
  { title: "Appraisal & persetujuan", desc: "Bank menilai properti dan profil Anda, lalu menerbitkan surat persetujuan kredit." },
  { title: "Akad & serah terima", desc: "Tanda tangan akad kredit dan AJB di notaris, lalu kunci rumah berpindah tangan." },
];

const DOCS = [
  {
    Icon: Briefcase,
    title: "Karyawan",
    items: ["KTP, KK, NPWP", "Surat nikah (jika sudah menikah)", "Slip gaji 3 bulan terakhir", "Surat keterangan kerja", "Rekening koran 3–6 bulan"],
  },
  {
    Icon: Store,
    title: "Wiraswasta / Profesional",
    items: ["KTP, KK, NPWP", "Surat nikah (jika sudah menikah)", "Izin usaha (NIB/SIUP)", "Laporan keuangan usaha", "Rekening koran 6–12 bulan"],
  },
];

const TIPS = [
  "Cek riwayat kredit (SLIK OJK) lebih dulu dan lunasi tunggakan kecil.",
  "Siapkan dana di luar DP untuk biaya notaris, provisi, asuransi, dan pajak (BPHTB).",
  "Perhatikan bunga setelah masa fix berakhir, bukan hanya bunga promo.",
  "Hindari mengambil pinjaman baru selama proses pengajuan KPR.",
];

const FAQS = [
  {
    q: "Berapa DP minimal untuk KPR?",
    a: "Tergantung bank dan program. Ada program dengan DP rendah, tetapi DP yang lebih besar membuat cicilan lebih ringan dan peluang persetujuan lebih baik.",
  },
  {
    q: "Apakah angka simulasi sudah pasti?",
    a: "Belum. Simulasi memakai bunga tetap sebagai perkiraan. Angka akhir mengikuti penawaran bank, termasuk masa bunga fix, bunga floating, dan biaya-biaya.",
  },
  {
    q: "Berapa lama proses KPR?",
    a: "Umumnya 2–4 minggu sejak dokumen lengkap, tergantung bank dan hasil appraisal.",
  },
  {
    q: "Apakah Huniaja membantu KPR syariah?",
    a: "Ya. Kami bisa membantu membandingkan program pembiayaan syariah dari bank yang tersedia sesuai kebutuhan Anda.",
  },
];

export default function KprPage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="Simulasi & Pendampingan KPR"
        title="Rumah impian dimulai dari cicilan yang nyaman."
        desc="Hitung perkiraan cicilan, ketahui dokumen yang perlu disiapkan, lalu biarkan agen kami membantu mencari program KPR yang paling sesuai untuk Anda."
        image={HERO_IMG}
      />

      <KprCalculator />

      <section className="py-16 md:py-24 bg-white">
        <Container>
          <SectionTitle
            eyebrow="Perjalanan KPR"
            title="Lima langkah dari simulasi sampai kunci di tangan"
            desc="Kami mendampingi setiap tahap, jadi Anda tidak perlu menebak-nebak apa yang harus dilakukan berikutnya."
          />
          <div className="mt-10">
            <Steps items={JOURNEY} columns={5} />
          </div>
        </Container>
      </section>

      <section className="py-16 md:py-24 bg-[#F6F7F9]">
        <Container>
          <SectionTitle eyebrow="Checklist dokumen" title="Siapkan berkas ini supaya pengajuan lebih cepat" />
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-5">
            {DOCS.map(({ Icon, title, items }) => (
              <div key={title} className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-xl bg-[#000066] text-white flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </span>
                  <h3 className="text-lg font-bold text-[#000066]">{title}</h3>
                </div>
                <ul className="mt-6 space-y-3">
                  {items.map((t) => (
                    <li key={t} className="flex items-start gap-3 text-[15px] text-slate-700">
                      <CheckCircle2 className="w-5 h-5 text-[#00B512] shrink-0 mt-0.5" /> {t}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-slate-500">Persyaratan dapat berbeda di setiap bank.</p>
        </Container>
      </section>

      <section className="py-16 md:py-24 bg-white">
        <Container className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16">
          <div>
            <SectionTitle eyebrow="Tips dari agen" title="Supaya KPR Anda lebih mudah disetujui" />
            <ul className="mt-8 space-y-4">
              {TIPS.map((t) => (
                <li key={t} className="flex items-start gap-4">
                  <span className="w-9 h-9 rounded-lg bg-[#001DF3]/10 text-[#001DF3] flex items-center justify-center shrink-0">
                    <Lightbulb className="w-5 h-5" />
                  </span>
                  <p className="text-[15px] text-slate-700 leading-relaxed pt-1.5">{t}</p>
                </li>
              ))}
            </ul>
            <Link to="/berita" className={`${btn.outline} mt-8`}>
              Baca panduan KPR lainnya <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div>
            <SectionTitle eyebrow="Tanya Jawab" title="Pertanyaan seputar KPR" />
            <div className="mt-8">
              <FaqList items={FAQS} />
            </div>
          </div>
        </Container>
      </section>

      <CtaBand
        title="Bingung pilih bank? Biar agen kami yang bandingkan."
        desc="Ceritakan penghasilan dan rumah incaran Anda, kami bantu cari program KPR yang paling masuk akal."
        message="Halo Huniaja, saya ingin dibantu mengajukan KPR."
      />
    </PageShell>
  );
}
