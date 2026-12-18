import React, { useRef, useState } from "react";
import {
  Video,
  TrendingUp,
  Palette,
  Megaphone,
  Headphones,
  Code2,
  MapPin,
  Clock,
  Send,
  CheckCircle2,
  BellRing,
  Briefcase,
} from "lucide-react";
import { PageShell, PageHero, Container, SectionTitle, btn } from "../components/site/ui";
import { WA_URL } from "../components/ChatWidget";
import { submitLead } from "../lib/publicApi";
import { useContent } from "../content/SiteContent";
import HjSelect from "../components/HjSelect";

/* Lowongan diatur dari dashboard (Konten halaman > Karir): "Sedang dibuka" dan "Segera dibuka".
   Ikon dipilih otomatis dari nama posisi. */
const ICONS = [
  [/video|foto|konten/i, Video],
  [/sales|penjual|agen|marketing executive/i, TrendingUp],
  [/desain|design|grafis/i, Palette],
  [/marketing|pemasaran|sosial/i, Megaphone],
  [/support|customer|admin|cs\b/i, Headphones],
  [/develop|web|program|it\b/i, Code2],
];
const iconFor = (name) => (ICONS.find(([re]) => re.test(name || "")) || [null, Briefcase])[1];

const emptyForm = { name: "", phone: "", email: "", link: "", message: "" };

export default function KarirPage() {
  const c = useContent("careers");
  const OPEN = (c.open || []).filter((j) => j && j.position).map((j) => ({ ...j, Icon: iconFor(j.position) }));
  const LATER = (c.later || []).filter((j) => j && j.position).map((j) => ({ ...j, Icon: iconFor(j.position) }));
  const [position, setPosition] = useState(OPEN[0]?.position || LATER[0]?.position || "");
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const formRef = useRef(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const choose = (p) => {
    setPosition(p);
    setSent(false);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const isOpen = OPEN.some((j) => j.position === position);

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) {
      setError("Isi nama dan nomor WhatsApp.");
      return;
    }
    setError("");
    const label = isOpen ? position : `${position} (belum dibuka)`;
    const waMsg =
      (isOpen
        ? `Halo Huniaja, saya ingin melamar posisi ${position}.\n\n`
        : `Halo Huniaja, kabari saya kalau posisi ${position} dibuka.\n\n`) +
      `Nama: ${form.name}\nNo. WhatsApp: ${form.phone}` +
      (form.email ? `\nEmail: ${form.email}` : "") +
      (form.link ? `\nCV/Portofolio: ${form.link}` : "") +
      (form.message ? `\n\n${form.message}` : "");
    // Buka WhatsApp dulu agar tidak diblokir browser, simpan ke backend di belakang layar
    window.open(WA_URL(waMsg), "_blank", "noopener,noreferrer");
    submitLead("karir", { ...form, position: label }).catch(() => {});
    setSent(true);
    setForm(emptyForm);
  };

  const input =
    "w-full h-12 rounded-lg border border-slate-300 px-4 text-[15px] text-slate-900 outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15 transition";

  return (
    <PageShell>
      <PageHero
        eyebrow="Karir"
        title={c.hero_title}
        desc={c.hero_desc}
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <a href="#lowongan" className={btn.wa}>
            Lihat lowongan
          </a>
        </div>
      </PageHero>

      <section id="lowongan" className="py-16 md:py-20 bg-[#F6F7F9] scroll-mt-20">
        <Container>
          <SectionTitle eyebrow="Sedang dibuka" title="Posisi yang kami cari sekarang" />
          {OPEN.length === 0 && (
            <p className="mt-6 text-[15px] text-slate-600">
              Belum ada lowongan yang dibuka saat ini. Tinggalkan kontak di bawah, kami kabari saat ada posisi baru.
            </p>
          )}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {OPEN.map((j) => (
              <article key={j.position} className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8 flex flex-col">
                <div className="flex items-start gap-4">
                  <span className="w-12 h-12 rounded-xl bg-[#001DF3] text-white flex items-center justify-center shrink-0">
                    <j.Icon className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-xl font-extrabold text-[#101828]">{j.position}</h3>
                    <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
                      {j.location && <span className="inline-flex items-center gap-1.5"><MapPin className="w-4 h-4" /> {j.location}</span>}
                      {j.type && <span className="inline-flex items-center gap-1.5"><Clock className="w-4 h-4" /> {j.type}</span>}
                    </p>
                  </div>
                </div>
                <p className="mt-5 text-[15px] text-slate-600 leading-relaxed">{j.desc}</p>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <p className="text-sm font-bold text-[#101828]">Yang dikerjakan</p>
                    <ul className="mt-2 space-y-2">
                      {(j.tasks || []).map((t) => (
                        <li key={t} className="flex gap-2 text-sm text-slate-600">
                          <CheckCircle2 className="w-4 h-4 mt-0.5 text-[#00B512] shrink-0" /> {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#101828]">Yang kami cari</p>
                    <ul className="mt-2 space-y-2">
                      {(j.needs || []).map((t) => (
                        <li key={t} className="flex gap-2 text-sm text-slate-600">
                          <CheckCircle2 className="w-4 h-4 mt-0.5 text-[#001DF3] shrink-0" /> {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <button type="button" onClick={() => choose(j.position)} className={`${btn.primary} mt-6 self-start`}>
                  <Send className="w-4 h-4" /> Lamar sebagai {j.position}
                </button>
              </article>
            ))}
          </div>

          {LATER.length > 0 && <div className="mt-14">
            <SectionTitle
              eyebrow="Segera dibuka"
              title="Posisi berikutnya"
              desc="Belum menerima lamaran untuk posisi ini. Tinggalkan kontak, kami kabari saat dibuka."
            />
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {LATER.map(({ position: p, Icon }) => (
                <div key={p} className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </span>
                    <div>
                      <p className="font-bold text-[#101828]">{p}</p>
                      <p className="text-xs font-semibold text-slate-400">Belum dibuka</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => choose(p)}
                    className="mt-4 text-sm font-semibold text-[#001DF3] inline-flex items-center gap-1.5 hover:underline self-start"
                  >
                    <BellRing className="w-4 h-4" /> Kabari saya
                  </button>
                </div>
              ))}
            </div>
          </div>}
        </Container>
      </section>

      <section className="py-16 md:py-20 bg-white">
        <Container className="max-w-3xl">
          <form ref={formRef} onSubmit={submit} className="scroll-mt-24 rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm">
            <SectionTitle
              eyebrow={isOpen ? "Form lamaran" : "Kabari saya"}
              title={isOpen ? `Lamar sebagai ${position}` : `Kabari saya saat ${position} dibuka`}
              desc="Data dikirim ke tim Huniaja dan WhatsApp akan terbuka untuk melanjutkan percakapan."
            />

            <label className="block mt-6">
              <span className="text-sm font-semibold text-slate-700">Posisi</span>
              <HjSelect icon="work" aria-label="Posisi" className={`${input} mt-1.5 bg-white`} value={position} onChange={(e) => setPosition(e.target.value)}>
                {OPEN.length > 0 && (
                  <optgroup label="Sedang dibuka">
                    {OPEN.map((j) => <option key={j.position} value={j.position}>{j.position}</option>)}
                  </optgroup>
                )}
                {LATER.length > 0 && (
                  <optgroup label="Belum dibuka">
                    {LATER.map((j) => <option key={j.position} value={j.position}>{j.position}</option>)}
                  </optgroup>
                )}
                {!OPEN.length && !LATER.length && <option value="">Posisi lain</option>}
              </HjSelect>
            </label>

            <div className="mt-4 space-y-4">
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Nama</span>
                <input className={`${input} mt-1.5`} value={form.name} onChange={set("name")} placeholder="Nama lengkap" />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700">No. WhatsApp</span>
                  <input className={`${input} mt-1.5`} value={form.phone} onChange={set("phone")} placeholder="08xx" inputMode="tel" />
                </label>
                <label className="block">
                  <span className="text-sm font-semibold text-slate-700">Email (opsional)</span>
                  <input className={`${input} mt-1.5`} value={form.email} onChange={set("email")} placeholder="nama@email.com" type="email" />
                </label>
              </div>
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Link CV atau portofolio (opsional)</span>
                <input className={`${input} mt-1.5`} value={form.link} onChange={set("link")} placeholder="Google Drive, Instagram, YouTube, LinkedIn" />
              </label>
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Ceritakan sedikit tentang Anda (opsional)</span>
                <textarea
                  className={`${input} mt-1.5 h-28 py-3 resize-none`}
                  value={form.message}
                  onChange={set("message")}
                  placeholder="Pengalaman, domisili, kapan bisa mulai"
                />
              </label>
            </div>

            {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
            {sent && (
              <p className="mt-4 text-sm text-[#00B512] font-semibold inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Terkirim. Lanjutkan di WhatsApp yang terbuka.
              </p>
            )}
            <button type="submit" className={`${btn.primary} w-full mt-6`}>
              <Send className="w-4 h-4" /> {isOpen ? "Kirim lamaran" : "Kabari saya"}
            </button>
          </form>
        </Container>
      </section>
    </PageShell>
  );
}
