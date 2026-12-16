import React from "react";
import { Link } from "react-router-dom";
import { Heart, ShieldCheck, Handshake, Compass, Quote, ArrowRight } from "lucide-react";
import {
  PageShell,
  PageHero,
  Container,
  SectionTitle,
  CtaBand,
  btn,
} from "../components/site/ui";

const HERO_IMG =
  "https://images.unsplash.com/photo-1449034446853-66c86144b0ad?w=1600&q=85";
// Foto pemilik, diunggah oleh klien
const OWNER_IMG =
  "https://customer-assets-gfyr7b9c.emergentagent.net/job_branding-suite-6/artifacts/u7wrh4m8_image.png";

const TIMELINE = [
  {
    year: "2024",
    title: "Berawal dari obrolan di warung kopi",
    desc: "Empat sahabat melihat kerabat mereka gagal membeli rumah karena tertipu oknum agen. Malam itu lahir satu janji: siapa pun berhak membeli rumah dengan aman.",
  },
  {
    year: "2025",
    title: "Turun ke lapangan",
    desc: "Kami mendengar langsung keluhan pembeli dan penjual, lalu berdiskusi dengan developer dan bank. Masalahnya selalu sama: transparansi hilang di setiap tahap transaksi.",
  },
  {
    year: "2026",
    title: "Membangun cara kerja agen yang baru",
    desc: "Verifikasi listing, pemeriksaan legalitas, dan pendampingan KPR kami jadikan standar, bukan layanan tambahan.",
  },
  {
    year: "9 Sep 2026",
    title: "Huniaja resmi melayani",
    desc: "Huniaja.com resmi online. Satu janji berubah menjadi layanan yang bisa dirasakan keluarga Indonesia.",
  },
];

const VALUES = [
  { Icon: ShieldCheck, title: "Jujur soal harga dan legalitas", desc: "Kami sampaikan kondisi properti apa adanya, termasuk kekurangannya." },
  { Icon: Heart, title: "Berpihak pada keluarga", desc: "Rumah adalah tempat anak-anak tumbuh. Keputusan ini kami perlakukan dengan serius." },
  { Icon: Handshake, title: "Adil untuk pembeli dan penjual", desc: "Negosiasi terbuka dengan data, supaya kedua pihak sama-sama merasa dihargai." },
  { Icon: Compass, title: "Mendampingi sampai tuntas", desc: "Kami tidak menghilang setelah tanda jadi, kami ada sampai kunci diserahkan." },
];

const FOUNDERS = [
  { name: "Reza Pratama", role: "CEO & Co-Founder", initial: "R", quote: "Rumah bukan tentang bata dan semen, tetapi tempat kita tumbuh dan menua bersama orang yang kita cintai." },
  { name: "Sinta Larasati", role: "COO & Co-Founder", initial: "S", quote: "Setiap proses kami tulis dengan satu pertanyaan: apakah klien kami akan merasa dihargai?" },
  { name: "Bagas Wicaksana", role: "CTO & Co-Founder", initial: "B", quote: "Teknologi terbaik adalah yang membuat urusan rumit terasa sederhana." },
  { name: "Kirana Ayu", role: "CMO & Co-Founder", initial: "K", quote: "Cerita yang jujur selalu menang. Itu cara kami memasarkan setiap properti." },
];

export default function TentangKamiPage() {
  return (
    <PageShell>
      <PageHero
        eyebrow="Tentang Huniaja"
        title="Kami ada supaya membeli dan menjual rumah tidak lagi menakutkan."
        desc="Huniaja adalah agen properti yang mendampingi pembeli dan penjual dengan satu prinsip sederhana: transparan di setiap langkah."
        image={HERO_IMG}
      />

      {/* Awal cerita */}
      <section className="py-16 md:py-24 bg-white">
        <Container className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-10 lg:gap-16 items-center">
          <figure className="w-full max-w-[280px] mx-auto lg:mx-0">
            <img
              src={OWNER_IMG}
              alt="Harry Harth, pendiri Huniaja"
              className="w-full aspect-[4/5] object-cover rounded-2xl bg-slate-100"
            />
            <figcaption className="mt-4">
              <p className="text-lg font-bold text-[#000066]">Harry Harth</p>
              <p className="text-sm font-semibold text-[#001DF3]">Pendiri Huniaja</p>
              <p className="mt-3 flex gap-2 text-sm text-slate-600 leading-relaxed italic">
                <Quote className="w-4 h-4 mt-0.5 shrink-0 text-[#00B512]" />
                “Setiap keluarga berhak membeli rumah tanpa rasa was-was.”
              </p>
            </figcaption>
          </figure>
          <div>
            <SectionTitle
              eyebrow="Cerita kami"
              title="Semua berawal dari satu kejadian yang seharusnya tidak terjadi."
            />
            <div className="mt-5 space-y-4 text-[16px] text-slate-600 leading-relaxed">
              <p>
                Seorang kerabat kami kehilangan uang muka karena membeli rumah dari agen yang tidak jujur.
                Dokumennya bermasalah, dan agennya menghilang.
              </p>
              <p>
                Dari situ kami sadar: masalah terbesar dalam jual beli rumah bukan kurangnya pilihan, tetapi
                kurangnya pendamping yang bisa dipercaya. Maka kami membangun Huniaja dengan standar yang
                kami sendiri ingin dapatkan sebagai pembeli.
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* Perjalanan */}
      <section className="py-16 md:py-24 bg-[#F6F7F9]">
        <Container>
          <SectionTitle eyebrow="Perjalanan" title="Dari sebuah janji menjadi layanan" />
          <ol className="mt-12 relative border-l-2 border-[#001DF3]/20 ml-3 space-y-10">
            {TIMELINE.map((t, i) => (
              <li key={t.year} className="pl-8 relative">
                <span
                  className={`absolute -left-[9px] top-1.5 w-4 h-4 rounded-full border-4 border-[#F6F7F9] ${
                    i === TIMELINE.length - 1 ? "bg-[#00B512]" : "bg-[#001DF3]"
                  }`}
                />
                <p className="text-sm font-extrabold text-[#001DF3]">{t.year}</p>
                <h3 className="mt-1 text-xl font-bold text-[#000066]">{t.title}</h3>
                <p className="mt-2 text-[15px] text-slate-600 leading-relaxed max-w-2xl">{t.desc}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* Nilai */}
      <section className="py-16 md:py-24 bg-[#000066]">
        <Container>
          <SectionTitle light eyebrow="Yang kami pegang" title="Empat prinsip yang menjadi kompas kerja agen kami" />
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {VALUES.map(({ Icon, title, desc }) => (
              <div key={title} className="rounded-2xl bg-white/5 border border-white/10 p-6">
                <span className="w-11 h-11 rounded-xl bg-[#001DF3] text-white flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </span>
                <h3 className="mt-5 text-lg font-bold text-white">{title}</h3>
                <p className="mt-2 text-[15px] text-white/70 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Tim */}
      <section className="py-16 md:py-24 bg-white">
        <Container>
          <SectionTitle eyebrow="Tim pendiri" title="Orang-orang di balik Huniaja" />
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FOUNDERS.map((f) => (
              <div key={f.name} className="rounded-2xl border border-slate-200 p-6 flex flex-col">
                <span className="w-14 h-14 rounded-full bg-[#000066] text-white text-xl font-extrabold flex items-center justify-center">
                  {f.initial}
                </span>
                <h3 className="mt-4 text-lg font-bold text-[#000066]">{f.name}</h3>
                <p className="text-sm font-semibold text-[#001DF3]">{f.role}</p>
                <p className="mt-4 text-[15px] text-slate-600 leading-relaxed italic flex-1">“{f.quote}”</p>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-col sm:flex-row gap-3">
            <Link to="/cari-properti" className={btn.navy}>
              Lihat properti dijual <ArrowRight className="w-4 h-4" />
            </Link>
            <Link to="/pasang-iklan" className={btn.outline}>
              Titip jual properti
            </Link>
          </div>
        </Container>
      </section>

      <CtaBand
        title="Mari mulai cerita rumah Anda bersama kami."
        message="Halo Huniaja, saya ingin berkenalan dan konsultasi properti."
      />
    </PageShell>
  );
}
