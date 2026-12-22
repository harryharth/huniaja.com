import React, { useState } from "react";
import { Eye, ShieldCheck, Handshake, BadgeCheck, UserCheck, Ban, FileSearch, CheckCircle2, Send } from "lucide-react";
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

/* Pasang iklan oleh pemilik (/pasang-iklan, /titip-jual).
   Sesuai Permendag 33/2025: Huniaja hanya menyediakan tempat iklan, bukan perantara jual beli,
   tidak menjanjikan properti terjual, dan tidak memungut komisi penjualan.
   Teks bisa diubah dari dashboard admin (bagian "Pasang Iklan"). */

const BENEFIT_ICONS = [Eye, ShieldCheck, Handshake];
const ROLE_ICONS = [UserCheck, Ban, FileSearch, BadgeCheck];

const TYPES = ["Rumah", "Apartemen", "Ruko", "Tanah", "Villa"];

function AdForm() {
  const [form, setForm] = useState({ nama: "", hp: "", tipe: "Rumah", lokasi: "", harga: "", catatan: "" });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const valid = form.nama.trim() && form.hp.trim() && form.lokasi.trim();

  const message = [
    "Halo Huniaja, saya pemilik properti dan ingin memasang iklan di Huniaja.",
    `Nama: ${form.nama}`,
    `No. WhatsApp: ${form.hp}`,
    `Jenis properti: ${form.tipe}`,
    `Lokasi: ${form.lokasi}`,
    form.harga && `Harga yang saya pasang: ${form.harga}`,
    form.catatan && `Keterangan: ${form.catatan}`,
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
        <h3 className="text-xl font-extrabold text-[#101828]">Data iklan properti</h3>
        <p className="mt-1 text-sm text-slate-500">Isi singkat, tim kami memeriksa kelengkapan data lewat WhatsApp sebelum iklan tayang.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block">
          <span className="text-sm font-semibold text-slate-700">Nama pemilik</span>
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
          <HjSelect className={`${input} mt-1.5 bg-white`} value={form.tipe} onChange={set("tipe")}>
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </HjSelect>
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-slate-700">Harga yang Anda pasang</span>
          <input className={`${input} mt-1.5`} value={form.harga} onChange={set("harga")} placeholder="mis. Rp 850 Jt" />
        </label>
      </div>
      <label className="block">
        <span className="text-sm font-semibold text-slate-700">Lokasi properti</span>
        <input className={`${input} mt-1.5`} value={form.lokasi} onChange={set("lokasi")} placeholder="Perumahan, kecamatan, kota" required />
      </label>
      <label className="block">
        <span className="text-sm font-semibold text-slate-700">Keterangan (opsional)</span>
        <textarea
          className={`${input} mt-1.5 h-24 py-3 resize-none`}
          value={form.catatan}
          onChange={set("catatan")}
          placeholder="Luas tanah/bangunan, kamar, kondisi, sertifikat, dll."
        />
      </label>
      <button type="submit" disabled={!valid} className={`${btn.wa} w-full disabled:opacity-50 disabled:cursor-not-allowed`}>
        <Send className="w-4 h-4" /> Kirim data iklan via WhatsApp
      </button>
      <p className="text-xs text-slate-400 text-center">
        Data Anda hanya digunakan untuk memeriksa dan menayangkan iklan ini. Huniaja tidak bertindak sebagai perantara jual beli.
      </p>
    </form>
  );
}

export default function TitipJualPage() {
  const c = useContent("titip");
  const BENEFITS = (c.pains || []).map((p, i) => ({ ...p, Icon: BENEFIT_ICONS[i % BENEFIT_ICONS.length] }));
  const ROLES = (c.offers || []).map((p, i) => ({ ...p, Icon: ROLE_ICONS[i % ROLE_ICONS.length] }));
  const STEPS = c.steps || [];
  const FAQS = (c.faqs || []).filter((x) => x && x.q);
  return (
    <PageShell>
      <PageHero eyebrow="Pasang Iklan oleh Pemilik" title={c.hero_title} desc={c.hero_desc} image={c.hero_image}>
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <a href="#form-pasang-iklan" className={btn.primary}>
            Pasang iklan sekarang
          </a>
          <a
            href={WA_URL("Halo Huniaja, saya pemilik properti dan ingin bertanya tentang pemasangan iklan.")}
            target="_blank"
            rel="noopener noreferrer"
            className={btn.ghostLight}
          >
            Tanya dulu via WhatsApp
          </a>
        </div>
      </PageHero>

      {/* Manfaat */}
      <section className="py-16 md:py-20 bg-white">
        <Container>
          <SectionTitle eyebrow="Kenapa pasang di Huniaja" title={c.pains_title} />
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {BENEFITS.map(({ Icon, title, desc }, i) => (
              <div key={`${i}-${title}`} className="rounded-2xl border border-slate-200 p-6">
                <Icon className="w-6 h-6 text-[#001DF3]" />
                <h3 className="mt-4 text-lg font-bold text-[#101828]">{title}</h3>
                <p className="mt-2 text-[15px] text-slate-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Peran Huniaja */}
      <section className="py-16 md:py-24 bg-[#001DF3]">
        <Container>
          <SectionTitle light eyebrow="Yang perlu Anda tahu" title={c.offers_title} />
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-5">
            {ROLES.map(({ Icon, title, desc }, i) => (
              <div key={`${i}-${title}`} className="rounded-2xl bg-white/5 border border-white/10 p-6 md:p-7 flex gap-5">
                <span className="w-12 h-12 rounded-xl bg-white/10 text-white flex items-center justify-center shrink-0">
                  <Icon className="w-6 h-6" />
                </span>
                <div>
                  <h3 className="text-lg font-bold text-white">{title}</h3>
                  <p className="mt-1.5 text-[15px] text-white/75 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Alur */}
      <section className="py-16 md:py-24 bg-[#F6F7F9]">
        <Container>
          <SectionTitle align="center" eyebrow="Alur pasang iklan" title={c.steps_title} />
          <div className="mt-10">
            <Steps items={STEPS} />
          </div>
        </Container>
      </section>

      {/* Form */}
      <section id="form-pasang-iklan" className="py-16 md:py-24 bg-white scroll-mt-20">
        <Container className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start">
          <div>
            <SectionTitle eyebrow="Mulai sekarang" title={c.form_title} desc={c.form_desc} />
            <ul className="mt-6 space-y-3">
              {(c.form_points || []).map((t) => (
                <li key={t} className="flex items-start gap-3 text-[15px] text-slate-700">
                  <CheckCircle2 className="w-5 h-5 text-[#00B512] shrink-0 mt-0.5" /> {t}
                </li>
              ))}
            </ul>
          </div>
          <AdForm />
        </Container>
      </section>

      {/* FAQ */}
      <section className="py-16 md:py-24 bg-[#F6F7F9]">
        <Container className="grid grid-cols-1 lg:grid-cols-[1fr_1.4fr] gap-10 lg:gap-16">
          <SectionTitle eyebrow="Tanya Jawab" title="Seputar pasang iklan" />
          <FaqList items={FAQS} />
        </Container>
      </section>

      <CtaBand
        title={c.cta_title}
        desc={c.cta_desc}
        message="Halo Huniaja, saya pemilik properti dan ingin bertanya tentang pemasangan iklan."
        secondary={null}
      />
    </PageShell>
  );
}
