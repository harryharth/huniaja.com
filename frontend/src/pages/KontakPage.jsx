import React, { useState } from "react";
import { MessageCircle, Mail, Clock, KeyRound, Tag, Landmark, HelpCircle, Send, CheckCircle2 } from "lucide-react";
import { PageShell, PageHero, Container, SectionTitle, btn } from "../components/site/ui";
import { WA_URL, WA_DISPLAY } from "../components/ChatWidget";
import { submitLead } from "../lib/publicApi";

const EMAIL = "halo@huniaja.com";

const TOPICS = [
  { key: "Beli properti", Icon: KeyRound, desc: "Saya sedang mencari rumah" },
  { key: "Jual properti", Icon: Tag, desc: "Saya ingin menitipkan properti" },
  { key: "KPR", Icon: Landmark, desc: "Saya butuh bantuan KPR" },
  { key: "Lainnya", Icon: HelpCircle, desc: "Pertanyaan atau kerja sama" },
];

const CHANNELS = [
  { Icon: MessageCircle, label: "WhatsApp", value: WA_DISPLAY, href: WA_URL("Halo Huniaja, saya ingin bertanya."), note: "Respons tercepat" },
  { Icon: Mail, label: "Email", value: EMAIL, href: `mailto:${EMAIL}`, note: "Untuk dokumen & kerja sama" },
  { Icon: Clock, label: "Jam layanan", value: "Senin – Jumat, 09.00 – 18.00", note: "Pesan di luar jam dibalas hari kerja berikutnya" },
];

export default function KontakPage() {
  const [topic, setTopic] = useState(TOPICS[0].key);
  const [form, setForm] = useState({ name: "", phone: "", email: "", message: "" });
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.message.trim() || (!form.phone.trim() && !form.email.trim())) {
      setError("Isi nama, pesan, dan minimal satu kontak (WhatsApp atau email).");
      return;
    }
    setError("");
    const waMsg =
      `Halo Huniaja, saya ingin konsultasi: ${topic}.\n\n` +
      `Nama: ${form.name}` +
      (form.phone ? `\nNo. WhatsApp: ${form.phone}` : "") +
      (form.email ? `\nEmail: ${form.email}` : "") +
      `\n\n${form.message}`;
    // Buka WhatsApp langsung (agar tidak diblokir browser), simpan ke backend di belakang layar
    window.open(WA_URL(waMsg), "_blank", "noopener,noreferrer");
    submitLead("kontak", { ...form, subject: topic }).catch(() => {});
    setSent(true);
    setForm({ name: "", phone: "", email: "", message: "" });
  };

  const input =
    "w-full h-12 rounded-lg border border-slate-300 px-4 text-[15px] text-slate-900 outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15 transition";

  return (
    <PageShell>
      <PageHero
        eyebrow="Hubungi Kami"
        title="Ceritakan kebutuhan Anda. Agen kami yang akan mengurus sisanya."
        desc="Tidak ada pertanyaan yang terlalu kecil. Konsultasi awal dengan agen Huniaja selalu gratis."
      />

      <section className="py-16 md:py-20 bg-[#F6F7F9]">
        <Container className="grid grid-cols-1 lg:grid-cols-[1fr_1.3fr] gap-8 lg:gap-12 items-start">
          <div className="space-y-4">
            {CHANNELS.map(({ Icon, label, value, href, note }) => {
              const Inner = (
                <>
                  <span className="w-12 h-12 rounded-xl bg-[#000066] text-white flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-500">{label}</p>
                    <p className="text-[17px] font-bold text-[#000066] break-words">{value}</p>
                    <p className="text-[13px] text-slate-500">{note}</p>
                  </div>
                </>
              );
              return href ? (
                <a
                  key={label}
                  href={href}
                  target={href.startsWith("http") ? "_blank" : undefined}
                  rel="noopener noreferrer"
                  className="flex items-center gap-4 rounded-2xl bg-white border border-slate-200 p-5 hover:border-[#001DF3] transition"
                >
                  {Inner}
                </a>
              ) : (
                <div key={label} className="flex items-center gap-4 rounded-2xl bg-white border border-slate-200 p-5">
                  {Inner}
                </div>
              );
            })}
            <a href={WA_URL("Halo Huniaja, saya ingin konsultasi properti.")} target="_blank" rel="noopener noreferrer" className={`${btn.wa} w-full`}>
              <MessageCircle className="w-5 h-5" /> Chat agen sekarang
            </a>
          </div>

          <form onSubmit={submit} className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm">
            <SectionTitle eyebrow="Form konsultasi" title="Apa yang bisa kami bantu?" />
            <div className="mt-6 grid grid-cols-2 gap-3">
              {TOPICS.map(({ key, Icon, desc }) => (
                <button
                  type="button"
                  key={key}
                  onClick={() => setTopic(key)}
                  className={`text-left rounded-xl border p-4 transition ${
                    topic === key ? "border-[#001DF3] bg-[#001DF3]/5 ring-1 ring-[#001DF3]" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <Icon className={`w-5 h-5 ${topic === key ? "text-[#001DF3]" : "text-slate-400"}`} />
                  <p className="mt-2 text-sm font-bold text-[#000066]">{key}</p>
                  <p className="text-xs text-slate-500">{desc}</p>
                </button>
              ))}
            </div>

            <div className="mt-6 space-y-4">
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
                  <span className="text-sm font-semibold text-slate-700">Email</span>
                  <input className={`${input} mt-1.5`} value={form.email} onChange={set("email")} placeholder="nama@email.com" type="email" />
                </label>
              </div>
              <label className="block">
                <span className="text-sm font-semibold text-slate-700">Pesan</span>
                <textarea
                  className={`${input} mt-1.5 h-32 py-3 resize-none`}
                  value={form.message}
                  onChange={set("message")}
                  placeholder="mis. Cari rumah 3 kamar di Depok, budget sekitar Rp 800 Jt"
                />
              </label>
            </div>

            {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
            {sent && (
              <p className="mt-4 text-sm text-[#00B512] font-semibold inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" /> Terima kasih! Lanjutkan percakapan di WhatsApp yang terbuka.
              </p>
            )}
            <button type="submit" className={`${btn.primary} w-full mt-6`}>
              <Send className="w-4 h-4" /> Kirim pesan
            </button>
          </form>
        </Container>
      </section>
    </PageShell>
  );
}
