import React, { useState } from "react";
import {
  Camera,
  LineChart,
  Users,
  FileCheck2,
  CheckCircle2,
  Clock,
  EyeOff,
  BadgeDollarSign,
  Send,
} from "lucide-react";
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
import { WA_URL } from "../components/ChatWidget";

const HERO_IMG =
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=1600&q=80";

const PAINS = [
  {
    Icon: Clock,
    title: "Iklan berbulan-bulan tanpa hasil",
    desc: "Harga yang tidak sesuai pasar membuat properti dilewati calon pembeli.",
  },
  {
    Icon: EyeOff,
    title: "Waktu habis melayani yang tidak serius",
    desc: "Telepon dan survei dari orang yang sekadar melihat-lihat.",
  },
  {
    Icon: BadgeDollarSign,
    title: "Ditawar jauh di bawah nilai",
    desc: "Tanpa data pembanding, posisi tawar penjual jadi lemah.",
  },
];

const OFFERS = [
  {
    Icon: LineChart,
    title: "Penilaian harga berbasis data",
    desc: "Kami bandingkan dengan listing dan transaksi di sekitar properti Anda, lalu sepakati harga yang realistis.",
  },
  {
    Icon: Camera,
    title: "Foto & deskripsi profesional",
    desc: "Properti ditampilkan dengan foto yang rapi dan informasi lengkap supaya pembeli langsung paham nilainya.",
  },
  {
    Icon: Users,
    title: "Calon pembeli yang terseleksi",
    desc: "Kami saring kemampuan dan keseriusan pembeli sebelum menjadwalkan survei ke properti Anda.",
  },
  {
    Icon: FileCheck2,
    title: "Transaksi aman di notaris/PPAT",
    desc: "Kami dampingi negosiasi, PPJB/AJB, hingga balik nama, dan memberi kabar perkembangan secara berkala.",
  },
];

const STEPS = [
  { title: "Konsultasi", desc: "Ceritakan properti dan target Anda. Kami jelaskan proses dan biaya secara terbuka." },
  { title: "Survei & penilaian", desc: "Agen datang, memeriksa kondisi dan dokumen, lalu memberi rekomendasi harga." },
  { title: "Pemasaran", desc: "Listing tayang di Huniaja dan jaringan pembeli kami, lengkap dengan foto profesional." },
  { title: "Negosiasi & closing", desc: "Kami negosiasikan penawaran terbaik dan urus transaksi sampai dana diterima." },
];

const FAQS = [
  {
    q: "Apakah ada biaya di awal?",
    a: "Tidak ada biaya untuk konsultasi dan penilaian harga. Komisi agen hanya dibayarkan setelah properti berhasil terjual, dengan besaran yang disepakati tertulis di awal.",
  },
  {
    q: "Dokumen apa yang perlu disiapkan?",
    a: "Sertifikat (SHM/HGB), PBG atau IMB, bukti PBB terakhir, KTP dan KK pemilik. Jika ada dokumen yang belum lengkap, kami bantu arahkan cara melengkapinya.",
  },
  {
    q: "Berapa lama properti biasanya terjual?",
    a: "Tergantung lokasi, kondisi, dan harga. Properti dengan harga sesuai pasar umumnya lebih cepat mendapat penawaran serius. Kami memberi laporan perkembangan secara berkala.",
  },
  {
    q: "Apakah saya tetap bisa menjual sendiri?",
    a: "Ketentuannya dibahas dan disepakati bersama di perjanjian titip jual, sehingga kedua pihak sama-sama jelas sejak awal.",
  },
];

const TYPES = ["Rumah", "Apartemen", "Ruko", "Tanah", "Villa"];

function LeadForm() {
  const [form, setForm] = useState({ nama: "", tipe: "Rumah", lokasi: "", harga: "", catatan: "" });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const valid = form.nama.trim() && form.lokasi.trim();

  const message = [
    "Halo Huniaja, saya ingin menitipkan properti untuk dijual.",
    `Nama: ${form.nama}`,
    `Jenis properti: ${form.tipe}`,
    `Lokasi: ${form.lokasi}`,
    form.harga && `Harga yang diharapkan: ${form.harga}`,
    form.catatan && `Catatan: ${form.catatan}`,
  ]
    .filter(Boolean)
    .join("\n");

  const submit = (e) => {
    e.preventDefault();
    if (!valid) return;
    window.open(WA_URL(message), "_blank", "noopener,noreferrer");
  };

  const input =
    "w-full h-12 rounded-lg border border-slate-300 px-4 text-[15px] text-slate-900 outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15 transition";

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-4">
      <div>
        <h3 className="text-xl font-extrabold text-[#000066]">Mulai titip jual</h3>
        <p className="mt-1 text-sm text-slate-500">Isi singkat, agen kami lanjutkan lewat WhatsApp.</p>
      </div>
      <label className="block">
        <span className="text-sm font-semibold text-slate-700">Nama Anda</span>
        <input className={`${input} mt-1.5`} value={form.nama} onChange={set("nama")} placeholder="Nama lengkap" required />
      </label>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm font-semibold text-slate-700">Jenis properti</span>
          <select className={`${input} mt-1.5 bg-white`} value={form.tipe} onChange={set("tipe")}>
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-slate-700">Harga harapan</span>
          <input className={`${input} mt-1.5`} value={form.harga} onChange={set("harga")} placeholder="mis. Rp 850 Jt" />
        </label>
      </div>
      <label className="block">
        <span className="text-sm font-semibold text-slate-700">Lokasi properti</span>
        <input className={`${input} mt-1.5`} value={form.lokasi} onChange={set("lokasi")} placeholder="Perumahan, kecamatan, kota" required />
      </label>
      <label className="block">
        <span className="text-sm font-semibold text-slate-700">Catatan (opsional)</span>
        <textarea
          className={`${input} mt-1.5 h-24 py-3 resize-none`}
          value={form.catatan}
          onChange={set("catatan")}
          placeholder="Luas tanah/bangunan, kondisi, alasan menjual, dll."
        />
      </label>
      <button type="submit" disabled={!valid} className={`${btn.wa} w-full disabled:opacity-50 disabled:cursor-not-allowed`}>
        <Send className="w-4 h-4" /> Kirim ke agen via WhatsApp
      </button>
      <p className="text-xs text-slate-400 text-center">Data Anda hanya digunakan untuk menghubungi Anda terkait properti ini.</p>
    </form>
  );
}

export default function TitipJualPage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="Titip Jual Properti"
        title="Jual properti Anda di harga yang tepat, tanpa repot mengurus semuanya sendiri."
        desc="Dari penilaian harga sampai tanda tangan di notaris, agen Huniaja mengurus prosesnya. Anda cukup memantau perkembangannya."
        image={HERO_IMG}
      >
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <a href="#form-titip-jual" className={btn.primary}>
            Mulai titip jual
          </a>
          <a
            href={WA_URL("Halo Huniaja, saya ingin bertanya tentang titip jual properti.")}
            target="_blank"
            rel="noopener noreferrer"
            className={btn.ghostLight}
          >
            Tanya dulu via WhatsApp
          </a>
        </div>
      </PageHero>

      {/* Masalah */}
      <section className="py-16 md:py-20 bg-white">
        <Container>
          <SectionTitle
            eyebrow="Kami paham rasanya"
            title="Menjual properti sendiri sering lebih melelahkan dari yang dibayangkan."
          />
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {PAINS.map(({ Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-slate-200 p-6">
                <Icon className="w-6 h-6 text-slate-400" />
                <h3 className="mt-4 text-lg font-bold text-[#000066]">{title}</h3>
                <p className="mt-2 text-[15px] text-slate-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Solusi */}
      <section className="py-16 md:py-24 bg-[#000066]">
        <Container>
          <SectionTitle
            light
            eyebrow="Yang kami kerjakan untuk Anda"
            title="Satu agen, satu tanggung jawab: properti Anda terjual dengan aman."
          />
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {OFFERS.map(({ Icon, title, desc }) => (
              <div key={title} className="rounded-2xl bg-white/5 border border-white/10 p-6 md:p-7 flex gap-5">
                <span className="w-12 h-12 rounded-xl bg-[#001DF3] text-white flex items-center justify-center shrink-0">
                  <Icon className="w-6 h-6" />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-white">{title}</h3>
                  <p className="mt-1.5 text-[15px] text-white/70 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Proses */}
      <section className="py-16 md:py-24 bg-[#F6F7F9]">
        <Container>
          <SectionTitle align="center" eyebrow="Alur titip jual" title="Empat langkah, dari konsultasi sampai dana diterima" />
          <div className="mt-10">
            <Steps items={STEPS} />
          </div>
        </Container>
      </section>

      {/* Form */}
      <section id="form-titip-jual" className="py-16 md:py-24 bg-white scroll-mt-20">
        <Container className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start">
          <div>
            <SectionTitle
              eyebrow="Mulai sekarang"
              title="Ceritakan properti Anda, kami beri penilaian harga gratis."
              desc="Agen kami akan menghubungi Anda untuk menjadwalkan survei dan menjelaskan langkah selanjutnya."
            />
            <ul className="mt-6 space-y-3">
              {[
                "Konsultasi dan penilaian harga tanpa biaya",
                "Komisi dibayar hanya jika properti terjual",
                "Perjanjian tertulis yang jelas sejak awal",
              ].map((t) => (
                <li key={t} className="flex items-start gap-3 text-[15px] text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-[#00B512] shrink-0 mt-0.5" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <LeadForm />
        </Container>
      </section>

      {/* FAQ */}
      <section className="py-16 md:py-24 bg-[#F6F7F9]">
        <Container className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-10 lg:gap-16">
          <SectionTitle eyebrow="Tanya Jawab" title="Seputar titip jual" />
          <FaqList items={FAQS} />
        </Container>
      </section>

      <CtaBand
        title="Masih ragu? Ngobrol dulu saja."
        desc="Tanyakan apa pun soal menjual properti. Tanpa kewajiban apa pun."
        message="Halo Huniaja, saya ingin konsultasi soal menjual properti."
        secondary={null}
      />
    </PageShell>
  );
}
