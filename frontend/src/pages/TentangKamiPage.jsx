import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  Check,
  EyeOff,
  FileWarning,
  HeartHandshake,
  Home,
  KeyRound,
  Landmark,
  Lock,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { PageShell, Container, WaButton } from "../components/site/ui";
import { useSeo } from "../lib/seo";

/* Halaman Tentang Kami.
   Hanya berisi fakta yang benar-benar ada di platform (fitur, alur, badan usaha di footer).
   Sesuai arahan Permendag 33/2025: Huniaja tidak disebut agen/perantara berizin; agen = Mitra Referral. */

const PROBLEMS = [
  {
    Icon: FileWarning,
    title: "Legalitas yang belum jelas",
    desc: "Banyak pembeli baru tahu ada masalah dokumen setelah uang muka dibayar.",
  },
  {
    Icon: EyeOff,
    title: "Proses yang tidak terlihat",
    desc: "Setelah booking, pembeli sering hanya bisa menunggu kabar tanpa tahu sudah sampai tahap mana.",
  },
  {
    Icon: Wallet,
    title: "Cemas soal uang sampai terima kunci",
    desc: "Booking fee, uang muka, dan KPR melibatkan uang besar, sementara kepastiannya baru datang di akhir.",
  },
];

const STEPS = [
  { Icon: Search, title: "Cari", desc: "Bandingkan rumah berdasarkan lokasi, harga, luas, dan jumlah kamar." },
  { Icon: Home, title: "Survey gratis", desc: "Jadwalkan kunjungan ke lokasi sebelum memutuskan." },
  { Icon: CalendarCheck, title: "Booking online", desc: "Unit yang Anda booking langsung dikunci agar tidak dipesan orang lain." },
  { Icon: Landmark, title: "Dibantu urus KPR", desc: "Simulasikan cicilan, siapkan dokumen, dan ajukan KPR dengan pendampingan." },
  { Icon: KeyRound, title: "Pantau sampai serah terima", desc: "Ikuti pembayaran, dokumen, akad, sampai kunci diserahkan, langsung dari HP." },
];

const AUDIENCES = [
  {
    Icon: Users,
    who: "Untuk pembeli",
    title: "Membeli rumah dengan tenang",
    desc: "Cari, survey, booking, dan pantau setiap tahap pembelian di satu akun.",
    cta: { to: "/cari-properti", label: "Cari properti" },
  },
  {
    Icon: Building2,
    who: "Untuk developer",
    title: "Proyek tampil di depan pembeli",
    desc: "Tampilkan proyek dan unit yang tersedia, terima prospek, dan kelola booking secara rapi.",
    cta: { to: "/untuk-developer", label: "Pelajari untuk developer" },
  },
  {
    Icon: HeartHandshake,
    who: "Untuk Mitra Referral",
    title: "Rekomendasikan, komisi tercatat",
    desc: "Bagikan link proyek kepada calon pembeli. Komisi referral mengikuti ketentuan program Mitra Referral Huniaja.",
    cta: { to: "/untuk-agen", label: "Jadi Mitra Referral" },
  },
];

const COMMITMENTS = [
  { Icon: ShieldCheck, title: "Developer kami periksa", desc: "Developer kami periksa sebelum proyeknya tampil di Huniaja." },
  { Icon: Check, title: "Terbuka di setiap tahap", desc: "Status transaksi bisa Anda lihat sendiri, bukan hanya diceritakan." },
  { Icon: Lock, title: "Data pribadi dijaga", desc: "Data pribadi Anda kami kelola sesuai Kebijakan Privasi Huniaja." },
  { Icon: HeartHandshake, title: "Didampingi sampai selesai", desc: "Kami menemani dari pencarian pertama sampai kunci ada di tangan Anda." },
];

function Kicker({ children, light = false }) {
  return (
    <p className={`text-[13px] font-semibold tracking-[0.08em] uppercase ${light ? "text-white/70" : "text-[#001DF3]"}`}>
      {children}
    </p>
  );
}

function H2({ children, light = false, className = "" }) {
  return (
    <h2
      className={`mt-3 text-[28px] md:text-[40px] font-semibold leading-[1.12] tracking-[-0.025em] ${
        light ? "text-white" : "text-[#101828]"
      } ${className}`}
    >
      {children}
    </h2>
  );
}

export default function TentangKamiPage() {
  useSeo({
    title: "Tentang Huniaja | One Ecosystem. Every Property Journey.",
    description:
      "Huniaja menyatukan pencarian rumah, survey gratis, booking online, bantuan KPR, dan pemantauan transaksi sampai serah terima kunci dalam satu ekosistem.",
    path: "/tentang-kami",
  });

  return (
    <PageShell>
      {/* 1. Pembuka */}
      <section className="relative overflow-hidden bg-[#F5F7FC]">
        <Container className="py-14 md:py-24 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-[13px] font-medium text-[#101828]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00B512]" aria-hidden="true" />
              Tentang Huniaja
            </span>
            <h1 className="mt-6 text-[36px] sm:text-[48px] lg:text-[58px] font-semibold leading-[1.05] tracking-[-0.035em] text-[#101828]">
              One Ecosystem.
              <br />
              <span className="text-[#001DF3]">Every Property Journey.</span>
            </h1>
            <p className="mt-6 text-[17px] md:text-[18px] leading-relaxed text-slate-600 max-w-xl">
              Huniaja menyatukan seluruh perjalanan membeli rumah dalam satu tempat: dari mencari, survey, booking, KPR,
              sampai kunci diserahkan. Semua langkahnya bisa Anda lihat sendiri.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link
                to="/cari-properti"
                className="h-12 px-6 rounded-full bg-[#001DF3] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0017C4] transition"
              >
                Cari properti <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/konsultasi"
                className="h-12 px-6 rounded-full bg-white border border-slate-300 text-[#101828] text-[15px] font-semibold inline-flex items-center justify-center hover:border-[#001DF3] hover:text-[#001DF3] transition"
              >
                Konsultasi gratis
              </Link>
            </div>
          </div>

          {/* Panel biru: perjalanan dalam satu layar */}
          <div className="relative rounded-[28px] bg-gradient-to-br from-[#0A3BFF] via-[#001DF3] to-[#0016C4] p-6 sm:p-8 text-white overflow-hidden">
            <div
              className="absolute right-6 top-6 w-28 h-20 opacity-60"
              style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.5) 2px, transparent 2.4px)", backgroundSize: "14px 14px" }}
              aria-hidden="true"
            />
            <p className="relative text-[13px] font-medium text-white/75">Perjalanan Anda di Huniaja</p>
            <ol className="relative mt-5 space-y-3">
              {STEPS.map(({ Icon, title }, i) => (
                <li key={title} className="flex items-center gap-3 rounded-2xl bg-white text-[#101828] px-4 py-3 shadow-[0_10px_24px_-14px_rgba(10,18,64,.5)]">
                  <span className="w-9 h-9 rounded-xl bg-[#001DF3]/10 text-[#001DF3] inline-flex items-center justify-center shrink-0">
                    <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                  </span>
                  <span className="text-[15px] font-medium">{title}</span>
                  <span
                    className={`ml-auto w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 ${
                      i === STEPS.length - 1 ? "bg-[#00B512] text-white" : "bg-slate-100 text-slate-500"
                    }`}
                    aria-hidden="true"
                  >
                    {i === STEPS.length - 1 ? <Check className="w-3.5 h-3.5" /> : <span className="text-[11px] font-semibold">{i + 1}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </section>

      {/* 2. Masalah */}
      <section className="py-16 md:py-24 bg-white">
        <Container>
          <div className="max-w-2xl">
            <Kicker>Masalahnya</Kicker>
            <H2>Membeli rumah seharusnya tidak membuat cemas.</H2>
            <p className="mt-4 text-[16px] leading-relaxed text-slate-600">
              Rumah adalah pembelian terbesar bagi banyak keluarga. Sayangnya, tiga hal ini masih sering membuat prosesnya
              terasa berat.
            </p>
          </div>
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {PROBLEMS.map(({ Icon, title, desc }) => (
              <div key={title} className="rounded-3xl border border-slate-200 p-6 md:p-7">
                <span className="w-11 h-11 rounded-2xl bg-[#F2F4F7] text-[#101828] inline-flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-[18px] font-semibold text-[#101828]">{title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* 3. Mengapa Huniaja ada */}
      <section className="py-16 md:py-24 bg-[#F5F7FC]">
        <Container className="grid grid-cols-1 lg:grid-cols-[1fr_1fr] gap-10 lg:gap-16 items-start">
          <div>
            <Kicker>Mengapa Huniaja ada</Kicker>
            <H2>
              Kami membangun Huniaja agar setiap langkah membeli rumah <span className="text-[#001DF3]">terlihat jelas</span>.
            </H2>
          </div>
          <div className="space-y-5 text-[16px] md:text-[17px] leading-relaxed text-slate-600 lg:pt-9">
            <p>
              Masalah terbesar dalam membeli rumah bukan kurangnya pilihan, tetapi kurangnya kejelasan. Pembeli perlu tahu
              apa yang sedang terjadi dengan uang dan dokumennya, di setiap tahap.
            </p>
            <p>
              Karena itu Huniaja dibuat sebagai satu ekosistem: pembeli, developer, dan Mitra Referral bekerja di sistem yang
              sama, dengan status transaksi yang tercatat dan bisa dipantau, sampai serah terima kunci.
            </p>
          </div>
        </Container>
      </section>

      {/* 4. Cara kerja */}
      <section className="py-16 md:py-24 bg-white">
        <Container>
          <div className="max-w-2xl">
            <Kicker>Cara kerjanya</Kicker>
            <H2>Lima langkah, satu akun.</H2>
          </div>
          <ol className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {STEPS.map(({ Icon, title, desc }, i) => (
              <li key={title} className="relative rounded-3xl bg-[#F5F7FC] p-6">
                <div className="flex items-center justify-between">
                  <span className="w-11 h-11 rounded-2xl bg-white text-[#001DF3] inline-flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-[13px] font-medium text-slate-400">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <h3 className="mt-5 text-[17px] font-semibold text-[#101828]">{title}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-slate-600">{desc}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* 5. Untuk siapa */}
      <section className="py-16 md:py-24 bg-[#F5F7FC]">
        <Container>
          <div className="max-w-2xl">
            <Kicker>Untuk siapa</Kicker>
            <H2>Satu ekosistem untuk semua pihak dalam transaksi rumah.</H2>
          </div>
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {AUDIENCES.map(({ Icon, who, title, desc, cta }) => (
              <div key={who} className="flex flex-col rounded-3xl bg-white border border-slate-200 p-6 md:p-7">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-2xl bg-[#001DF3] text-white inline-flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-[14px] font-medium text-[#001DF3]">{who}</span>
                </div>
                <h3 className="mt-5 text-[19px] font-semibold text-[#101828]">{title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-600 flex-1">{desc}</p>
                <Link
                  to={cta.to}
                  className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#001DF3] hover:underline underline-offset-4"
                >
                  {cta.label} <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* 6. Komitmen */}
      <section className="py-16 md:py-24 bg-[#101828]">
        <Container>
          <div className="max-w-2xl">
            <Kicker light>Komitmen kami</Kicker>
            <H2 light>Yang kami jaga di setiap transaksi.</H2>
          </div>
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {COMMITMENTS.map(({ Icon, title, desc }) => (
              <div key={title} className="rounded-3xl bg-white/[0.04] border border-white/10 p-6">
                <span className="w-11 h-11 rounded-2xl bg-[#00B512] text-white inline-flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-[17px] font-semibold text-white">{title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-white/70">{desc}</p>
              </div>
            ))}
          </div>
          <p className="mt-10 pt-6 border-t border-white/10 text-[14px] text-white/60">
            Huniaja.com dikelola oleh PT Woodoo Kreatif Digital.
          </p>
        </Container>
      </section>

      {/* 7. Ajakan */}
      <section className="bg-white py-16 md:py-20">
        <Container>
          <div className="relative overflow-hidden rounded-[28px] md:rounded-[36px] bg-gradient-to-br from-[#0A3BFF] via-[#001DF3] to-[#0016C4] px-6 py-12 md:px-14 md:py-16 flex flex-col lg:flex-row lg:items-center gap-8 lg:justify-between">
            <div
              className="absolute right-8 bottom-6 w-36 h-24 opacity-40"
              style={{ backgroundImage: "radial-gradient(rgba(255,255,255,.5) 2px, transparent 2.4px)", backgroundSize: "14px 14px" }}
              aria-hidden="true"
            />
            <div className="relative max-w-xl">
              <h2 className="text-[26px] md:text-[36px] font-semibold leading-[1.12] tracking-[-0.025em] text-white">
                Mulai perjalanan rumah Anda bersama Huniaja.
              </h2>
              <p className="mt-3 text-[16px] text-white/80">
                Konsultasi gratis tanpa komitmen. Ceritakan kebutuhan Anda, tim Huniaja bantu sampai tuntas.
              </p>
            </div>
            <div className="relative flex flex-col sm:flex-row gap-3 shrink-0">
              <WaButton message="Halo Huniaja, saya ingin berkenalan dan konsultasi properti." />
              <Link
                to="/cari-properti"
                className="h-12 px-6 rounded-full bg-white text-[#001DF3] text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-white/90 transition"
              >
                Lihat properti <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </PageShell>
  );
}
