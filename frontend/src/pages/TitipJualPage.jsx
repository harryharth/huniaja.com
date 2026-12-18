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
import { submitLead } from "../lib/publicApi";
import { useContent } from "../content/SiteContent";
import HjSelect from "../components/HjSelect";

const PAIN_ICONS = [Clock, EyeOff, BadgeDollarSign];
const OFFER_ICONS = [LineChart, Camera, Users, FileCheck2];

const TYPES = ["Rumah", "Apartemen", "Ruko", "Tanah", "Villa"];

function LeadForm() {
  const [form, setForm] = useState({ nama: "", hp: "", tipe: "Rumah", lokasi: "", harga: "", catatan: "" });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const valid = form.nama.trim() && form.hp.trim() && form.lokasi.trim();

  const message = [
    "Halo Huniaja, saya ingin menitipkan properti untuk dijual.",
    `Nama: ${form.nama}`,
    `No. WhatsApp: ${form.hp}`,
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
    // Buka WhatsApp dulu agar tidak diblokir browser, lalu catat di dashboard (menu Pengajuan)
    window.open(WA_URL(message), "_blank", "noopener,noreferrer");
    submitLead("titip", { name: form.nama, phone: form.hp, type: form.tipe, location: form.lokasi, price: form.harga, message: form.catatan }).catch(() => {});
  };

  const input =
    "w-full h-12 rounded-lg border border-slate-300 px-4 text-[15px] text-slate-900 outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15 transition";

  return (
    <form onSubmit={submit} className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-4">
      <div>
        <h3 className="text-xl font-extrabold text-[#101828]">Mulai titip jual</h3>
        <p className="mt-1 text-sm text-slate-500">Isi singkat, agen kami lanjutkan lewat WhatsApp.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm font-semibold text-slate-700">Nama Anda</span>
          <input className={`${input} mt-1.5`} value={form.nama} onChange={set("nama")} placeholder="Nama lengkap" required />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-slate-700">No. WhatsApp</span>
          <input className={`${input} mt-1.5`} value={form.hp} onChange={set("hp")} placeholder="08xx" inputMode="tel" required />
        </label>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm font-semibold text-slate-700">Jenis properti</span>
          <HjSelect icon="home_work" aria-label="Tipe properti" className={`${input} mt-1.5 bg-white`} value={form.tipe} onChange={set("tipe")}>
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </HjSelect>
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
  const c = useContent("titip");
  const PAINS = (c.pains || []).map((p, i) => ({ ...p, Icon: PAIN_ICONS[i % PAIN_ICONS.length] }));
  const OFFERS = (c.offers || []).map((p, i) => ({ ...p, Icon: OFFER_ICONS[i % OFFER_ICONS.length] }));
  const STEPS = c.steps || [];
  const FAQS = (c.faqs || []).filter((x) => x && x.q);
  return (
    <PageShell>
      <PageHero eyebrow="Titip Jual Properti" title={c.hero_title} desc={c.hero_desc} image={c.hero_image}>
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
            title={c.pains_title}
          />
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {PAINS.map(({ Icon, title, desc }, i) => (
              <div key={`${i}-${title}`} className="rounded-2xl border border-slate-200 p-6">
                <Icon className="w-6 h-6 text-slate-400" />
                <h3 className="mt-4 text-lg font-bold text-[#101828]">{title}</h3>
                <p className="mt-2 text-[15px] text-slate-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Solusi */}
      <section className="py-16 md:py-24 bg-[#001DF3]">
        <Container>
          <SectionTitle
            light
            eyebrow="Yang kami kerjakan untuk Anda"
            title={c.offers_title}
          />
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {OFFERS.map(({ Icon, title, desc }, i) => (
              <div key={`${i}-${title}`} className="rounded-2xl bg-white/5 border border-white/10 p-6 md:p-7 flex gap-5">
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
          <SectionTitle align="center" eyebrow="Alur titip jual" title={c.steps_title} />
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
              title={c.form_title}
              desc={c.form_desc}
            />
            <ul className="mt-6 space-y-3">
              {(c.form_points || []).map((t) => (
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
        title={c.cta_title}
        desc={c.cta_desc}
        message="Halo Huniaja, saya ingin konsultasi soal menjual properti."
        secondary={null}
      />
    </PageShell>
  );
}
