import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BadgeCheck,
  Bath,
  BedDouble,
  CheckCircle2,
  Layers,
  MapPin,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { LOGO_BLUE } from "../mock";
import { WA_URL } from "../components/ChatWidget";
import { fetchProperty, submitLead } from "../lib/publicApi";
import { useSettings } from "../content/SiteContent";
import { initPixel, track, trackCustom, initGoogleAds, gadsConversion } from "../lib/pixel";

/* Landing page iklan: satu properti + kuis penyaring.
   Hanya calon pembeli HOT yang mendapat tombol WhatsApp; semua jawaban
   tetap tersimpan di dashboard (Pesan masuk) lengkap dengan suhunya. */

// Asumsi perkiraan cicilan KPR (hanya untuk penyaringan, bukan penawaran bank)
const KPR = { dp: 0.1, rate: 0.075, years: 20, maxRatio: 0.4 };

const rupiah = (n) => "Rp " + Math.round(n).toLocaleString("id-ID");
const jt = (n) => `${Math.round(n / 1e6).toLocaleString("id-ID")} Jt`;
const round25 = (n) => Math.round(n / 25e6) * 25e6;

function monthlyInstallment(price) {
  const loan = price * (1 - KPR.dp);
  const r = KPR.rate / 12;
  const n = KPR.years * 12;
  return (loan * r) / (1 - Math.pow(1 + r, -n));
}

function buildQuestions(price) {
  const lo = round25(price * 0.85);
  const hi = round25(price * 1.15);
  return {
    budget: {
      text: "Berapa budget Anda untuk membeli rumah?",
      options: [
        { label: `Di bawah ${jt(lo)}`, value: "low" },
        { label: `${jt(lo)} – ${jt(hi)}`, value: "fit" },
        { label: `Di atas ${jt(hi)}`, value: "above" },
        { label: "Belum tahu", value: "unknown" },
      ],
    },
    waktu: {
      text: "Kapan rencana Anda membeli?",
      options: [
        { label: "Bulan ini", value: 1 },
        { label: "1–3 bulan lagi", value: 3 },
        { label: "3–6 bulan lagi", value: 6 },
        { label: "Masih lihat-lihat", value: 12 },
      ],
    },
    bayar: {
      text: "Bagaimana rencana pembayarannya?",
      options: [
        { label: "KPR, dana DP sudah siap", value: "kpr_siap" },
        { label: "KPR, dana DP belum siap", value: "kpr_belum" },
        { label: "Cash / tunai", value: "cash" },
        { label: "Belum tahu", value: "belum" },
      ],
    },
    penghasilan: {
      text: "Penghasilan bulanan Anda (boleh gabungan suami-istri)?",
      options: [
        { label: "Di bawah 5 Jt", value: 5e6 },
        { label: "5 – 8 Jt", value: 8e6 },
        { label: "8 – 12 Jt", value: 12e6 },
        { label: "12 – 20 Jt", value: 20e6 },
        { label: "Di atas 20 Jt", value: 1e12 },
      ],
    },
  };
}

function scoreLead(a, price) {
  const budgetOk = a.budget === "fit" || a.budget === "above";
  const cicilan = monthlyInstallment(price);
  const incomeOk = a.penghasilan ? a.penghasilan * KPR.maxRatio >= cicilan : false;
  const payOk = a.bayar === "cash" || (a.bayar === "kpr_siap" && incomeOk);
  if (a.waktu <= 3 && budgetOk && payOk) return "HOT";
  if (a.waktu <= 6) return "WARM";
  return "COOL";
}

const labelOf = (q, v) => (q.options.find((o) => o.value === v) || {}).label || "";

export default function PromoPage() {
  const { slug } = useParams();
  const location = useLocation();
  const settings = useSettings();
  const [p, setP] = useState(undefined);
  const [step, setStep] = useState(0);
  const [ans, setAns] = useState({});
  const [form, setForm] = useState({ name: "", phone: "" });
  const [err, setErr] = useState("");
  const [result, setResult] = useState(null);
  const [sending, setSending] = useState(false);
  const quizRef = useRef(null);

  // Muat properti: /promo/lehauz-limo atau /promo/gp-lehauz-limo
  useEffect(() => {
    let alive = true;
    (async () => {
      let data = await fetchProperty(slug);
      if (!data && !slug.startsWith("gp-")) data = await fetchProperty(`gp-${slug}`);
      if (alive) setP(data || null);
    })();
    return () => {
      alive = false;
    };
  }, [slug]);

  // Meta Pixel (jika ID sudah diisi di dashboard)
  useEffect(() => {
    if (p && initPixel(settings.meta_pixel_id)) {
      track("PageView");
      track("ViewContent", { content_name: p.title, content_ids: [p.id], content_type: "product" });
    }
  }, [p, settings.meta_pixel_id]);

  // Google Ads (jika ID sudah diisi di dashboard)
  useEffect(() => {
    if (p) initGoogleAds(settings.gads_id);
  }, [p, settings.gads_id]);

  useEffect(() => {
    if (p) document.title = `${p.title} – Cek Kelayakan | Huniaja`;
  }, [p]);

  const price = (p && p.price_value) || 0;
  const Q = useMemo(() => buildQuestions(price), [price]);
  const needIncome = ans.bayar === "kpr_siap" || ans.bayar === "kpr_belum";
  const keys = ["budget", "waktu", "bayar", ...(needIncome ? ["penghasilan"] : []), "kontak"];
  const current = keys[step];
  const progress = result ? 100 : Math.round((step / keys.length) * 100);

  const choose = (k, v) => {
    setAns((s) => ({ ...s, [k]: v }));
    if (step === 0) trackCustom("KuisMulai", { properti: p.title });
    setStep((s) => s + 1);
  };

  const utm = useMemo(() => {
    const q = new URLSearchParams(location.search);
    return ["utm_source", "utm_campaign", "utm_content"].map((k) => q.get(k)).filter(Boolean).join(" / ");
  }, [location.search]);

  const submit = async (e) => {
    e.preventDefault();
    const digits = form.phone.replace(/\D/g, "");
    if (form.name.trim().length < 2) return setErr("Mohon isi nama Anda.");
    if (!/^(08|628|8)\d{7,12}$/.test(digits)) return setErr("Mohon isi nomor WhatsApp yang benar, contoh 0812xxxxxxx.");
    setErr("");
    setSending(true);
    const suhu = scoreLead(ans, price);
    const cicilan = monthlyInstallment(price);
    const info = {
      budget: labelOf(Q.budget, ans.budget),
      waktu: labelOf(Q.waktu, ans.waktu),
      pembayaran: labelOf(Q.bayar, ans.bayar),
      penghasilan: needIncome ? labelOf(Q.penghasilan, ans.penghasilan) : "",
    };
    try {
      await submitLead("konsultasi", {
        name: form.name.trim(),
        phone: digits,
        suhu,
        subject: "Iklan / landing page",
        property: p.title,
        location: p.location,
        ...info,
        estimasi_cicilan: needIncome ? `± ${rupiah(cicilan)}/bln` : "",
        page: location.pathname,
        sumber: utm,
      });
    } catch (e2) {
      // Tetap tampilkan hasil; data gagal tersimpan tidak boleh menghalangi pembeli.
    }
    trackCustom("KuisSelesai", { suhu, properti: p.title });
    if (suhu === "HOT") {
      track("Lead", { content_name: p.title, content_category: "HOT" });
      gadsConversion(settings.gads_label);
    }
    setResult({ suhu, info, cicilan });
    setSending(false);
  };

  const waMessage = result
    ? `Halo Huniaja, saya tertarik dengan ${p.title} (${p.location}).\n\n` +
      `Nama: ${form.name.trim()}\n` +
      `Budget: ${result.info.budget}\n` +
      `Rencana beli: ${result.info.waktu}\n` +
      `Pembayaran: ${result.info.pembayaran}` +
      (result.info.penghasilan ? `\nPenghasilan: ${result.info.penghasilan}` : "") +
      `\n\nSaya ingin jadwalkan survei.`
    : "";

  if (p === undefined) {
    return <div className="min-h-screen grid place-items-center text-slate-500 text-sm">Memuat…</div>;
  }
  if (p === null) {
    return (
      <div className="min-h-screen grid place-items-center px-6 text-center">
        <div>
          <p className="text-slate-700 font-semibold">Promo ini sudah tidak tersedia.</p>
          <Link to="/cari-properti" className="mt-4 inline-block text-[#1C3AC6] font-semibold">
            Lihat rumah lain di Huniaja
          </Link>
        </div>
      </div>
    );
  }

  const gallery = [p.image, ...(p.gallery || [])].filter((x, i, arr) => x && arr.indexOf(x) === i);
  const specs = p.specs || {};
  const highlights = (p.highlights || []).slice(0, 3);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <img src={LOGO_BLUE} alt="Huniaja" className="h-7 w-auto" />
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <ShieldCheck className="w-4 h-4 text-[#00B512]" />
            Listing dari developer terverifikasi
          </span>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 md:py-10 grid md:grid-cols-2 gap-6 md:gap-10 items-start">
        {/* Properti */}
        <section>
          <div className="rounded-2xl overflow-hidden bg-slate-200 aspect-[4/3]">
            <img src={gallery[0]} alt={p.title} className="w-full h-full object-cover" />
          </div>
          {gallery.length > 1 && (
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {gallery.slice(1, 6).map((g) => (
                <img key={g} src={g} alt="" loading="lazy" className="h-16 w-24 flex-none rounded-lg object-cover" />
              ))}
            </div>
          )}

          <div className="mt-5">
            {p.developer && <p className="text-sm text-slate-500">{p.developer}</p>}
            <h1 className="text-2xl md:text-3xl font-extrabold text-[#0D1650] leading-tight">{p.title}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="w-4 h-4" />
              {p.location}
            </p>
            <p className="mt-3 text-2xl font-extrabold text-[#1C3AC6]">{p.price || rupiah(price)}</p>
            {p.installment && <p className="text-sm font-semibold text-[#00B512]">{p.installment}</p>}

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-700">
              {specs.kt && (
                <span className="inline-flex items-center gap-1.5">
                  <BedDouble className="w-4 h-4 text-slate-400" /> {specs.kt} KT
                </span>
              )}
              {specs.km && (
                <span className="inline-flex items-center gap-1.5">
                  <Bath className="w-4 h-4 text-slate-400" /> {specs.km} KM
                </span>
              )}
              {specs.lantai && (
                <span className="inline-flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-slate-400" /> {specs.lantai} lantai
                </span>
              )}
              {specs.lt && <span>LT {specs.lt}</span>}
              {specs.lb && <span>LB {specs.lb}</span>}
            </div>

            {highlights.length > 0 && (
              <ul className="mt-4 space-y-2">
                {highlights.map((h) => (
                  <li key={h} className="flex gap-2 text-sm text-slate-700">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 flex-none text-[#00B512]" />
                    {h}
                  </li>
                ))}
              </ul>
            )}

            <button
              type="button"
              onClick={() => quizRef.current && quizRef.current.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="md:hidden mt-6 w-full h-12 rounded-full bg-[#1C3AC6] text-white font-semibold"
            >
              Cek kelayakan & jadwalkan survei
            </button>
          </div>
        </section>

        {/* Kuis */}
        <section ref={quizRef} className="md:sticky md:top-6 scroll-mt-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 pt-5">
              <h2 className="text-lg font-extrabold text-[#0D1650]">Cek kelayakan Anda</h2>
              <p className="text-sm text-slate-500">30 detik. Yang memenuhi syarat langsung terhubung ke tim Huniaja.</p>
              <div className="mt-4 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-[#1C3AC6] transition-all duration-300" style={{ width: `${progress}%` }} />
              </div>
            </div>

            <div className="p-5">
              {!result && current !== "kontak" && (
                <div>
                  <p className="font-semibold text-slate-900">{Q[current].text}</p>
                  <div className="mt-3 grid gap-2">
                    {Q[current].options.map((o) => (
                      <button
                        key={o.label}
                        type="button"
                        onClick={() => choose(current, o.value)}
                        className={`h-12 px-4 rounded-lg border text-left text-[15px] transition ${
                          ans[current] === o.value
                            ? "border-[#1C3AC6] bg-[#1C3AC6]/5 text-[#1C3AC6] font-semibold"
                            : "border-slate-300 hover:border-[#1C3AC6]"
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                  {step > 0 && (
                    <button
                      type="button"
                      onClick={() => setStep((s) => s - 1)}
                      className="mt-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
                    >
                      <ArrowLeft className="w-4 h-4" /> Kembali
                    </button>
                  )}
                </div>
              )}

              {!result && current === "kontak" && (
                <form onSubmit={submit} className="space-y-3">
                  <p className="font-semibold text-slate-900">Terakhir, ke mana kami kirim hasilnya?</p>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Nama Anda"
                    autoComplete="name"
                    className="w-full h-12 rounded-lg border border-slate-300 px-4 text-[15px] outline-none focus:border-[#1C3AC6] focus:ring-2 focus:ring-[#1C3AC6]/15"
                  />
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="Nomor WhatsApp, contoh 0812xxxxxxx"
                    inputMode="tel"
                    autoComplete="tel"
                    className="w-full h-12 rounded-lg border border-slate-300 px-4 text-[15px] outline-none focus:border-[#1C3AC6] focus:ring-2 focus:ring-[#1C3AC6]/15"
                  />
                  {err && <p className="text-sm text-red-600">{err}</p>}
                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full h-12 rounded-full bg-[#1C3AC6] text-white font-semibold hover:bg-[#152EA3] disabled:opacity-60"
                  >
                    {sending ? "Memeriksa…" : "Lihat hasil"}
                  </button>
                  <p className="text-xs text-slate-500">
                    Dengan mengirim, Anda setuju dihubungi tim Huniaja sesuai{" "}
                    <Link to="/kebijakan-privasi" className="underline">
                      Kebijakan Privasi
                    </Link>
                    .
                  </p>
                  <button
                    type="button"
                    onClick={() => setStep((s) => s - 1)}
                    className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
                  >
                    <ArrowLeft className="w-4 h-4" /> Kembali
                  </button>
                </form>
              )}

              {result && result.suhu === "HOT" && (
                <div>
                  <div className="flex items-start gap-3">
                    <BadgeCheck className="w-8 h-8 flex-none text-[#00B512]" />
                    <div>
                      <p className="font-extrabold text-slate-900">Anda memenuhi syarat untuk survei prioritas</p>
                      <p className="mt-1 text-sm text-slate-600">
                        Tim Huniaja siap membantu jadwal survei dan simulasi KPR untuk {p.title}.
                      </p>
                    </div>
                  </div>
                  {result.info.penghasilan && (
                    <p className="mt-4 text-sm text-slate-600">
                      Perkiraan cicilan: <b>± {rupiah(result.cicilan)}/bulan</b>
                    </p>
                  )}
                  <a
                    href={WA_URL(waMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => track("Contact", { content_name: p.title })}
                    className="mt-5 w-full h-12 rounded-full bg-[#00B512] hover:bg-[#009E0F] text-white font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-5 h-5" />
                    Chat tim Huniaja sekarang
                  </a>
                </div>
              )}

              {result && result.suhu !== "HOT" && (
                <div>
                  <p className="font-extrabold text-slate-900">Terima kasih, {form.name.trim().split(" ")[0]}!</p>
                  <p className="mt-1 text-sm text-slate-600">
                    Data Anda sudah kami terima. Tim Huniaja akan mengirimkan info {p.title} dan pilihan yang sesuai
                    dengan rencana Anda lewat WhatsApp.
                  </p>
                  {result.info.penghasilan && (
                    <p className="mt-4 text-sm text-slate-600">
                      Perkiraan cicilan rumah ini: <b>± {rupiah(result.cicilan)}/bulan</b>
                    </p>
                  )}
                  <div className="mt-5 grid gap-2">
                    <Link
                      to="/kpr"
                      className="h-12 rounded-lg border border-[#1C3AC6] text-[#1C3AC6] font-semibold inline-flex items-center justify-center"
                    >
                      Hitung simulasi KPR
                    </Link>
                    <Link
                      to="/cari-properti"
                      className="h-12 rounded-lg border border-slate-300 text-slate-700 font-semibold inline-flex items-center justify-center"
                    >
                      Lihat rumah lain
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-500 leading-relaxed">
            Perkiraan cicilan memakai asumsi DP {KPR.dp * 100}%, bunga {String(KPR.rate * 100).replace(".", ",")}% per
            tahun, tenor {KPR.years} tahun. Keputusan KPR sepenuhnya ada pada bank. Harga dan promo dapat berubah
            sewaktu-waktu.
          </p>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-5xl mx-auto px-4 py-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} Huniaja</span>
          <Link to="/syarat-ketentuan" className="hover:text-slate-800">
            Syarat & Ketentuan
          </Link>
          <Link to="/kebijakan-privasi" className="hover:text-slate-800">
            Kebijakan Privasi
          </Link>
        </div>
      </footer>
    </div>
  );
}
