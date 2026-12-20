import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { GraduationCap, ShieldCheck, Check, BookOpen, Award, Route, Scale, Info, Loader2, AlertCircle, ChevronRight } from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import { Heading, CtaPrimary, CtaLink } from "../../components/market/Brand";
import { useAuth } from "../../context/AuthContext";
import { useSeo } from "../../lib/seo";
import { userApi, errText } from "../../lib/market";

/* Halaman publik Huniaja Agent Academy & Affiliate Career Program, sekaligus formulir pendaftaran agen.
   Semua angka (usia minimal, nilai lulus, level affiliate) diambil dari server. */

const COURSE_NAMES = ["Starter", "Basic Agent", "Junior Agent", "Intermediate Agent", "Advanced Agent", "Professional Agent"];

const PRINCIPLES = [
  "Tidak boleh menipu calon pembeli.",
  "Tidak boleh mengarang legalitas atau spesifikasi properti.",
  "Tidak boleh menjanjikan KPR pasti disetujui.",
  "Tidak boleh menerima uang pelanggan ke rekening pribadi.",
  "Wajib transparan soal harga dan biaya.",
  "Wajib menjaga data pribadi calon pembeli.",
];

const inputCls = "w-full h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-[15px] text-slate-900 outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15 transition placeholder:text-slate-400";

function ageOf(iso) {
  const b = new Date(iso + "T00:00:00");
  if (Number.isNaN(b.getTime())) return -1;
  const t = new Date();
  let a = t.getFullYear() - b.getFullYear();
  const m = t.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && t.getDate() < b.getDate())) a--;
  return a;
}

function RegisterForm({ program }) {
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [f, setF] = useState({ name: "", email: "", phone: "", domicile: "", birth_date: "", sales_experience: "", heard_from: "", password: "", consent: false, terms: false });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    const age = ageOf(f.birth_date);
    if (!f.birth_date || age < 0) return setErr("Isi tanggal lahir.");
    if (age < program.min_age) return setErr(`Usia minimal untuk program ini ${program.min_age} tahun.`);
    if (f.domicile.trim().length < 3) return setErr("Isi domisili (kota/kabupaten).");
    if (!f.heard_from) return setErr("Pilih dari mana Anda mengetahui program ini.");
    if (!f.consent) return setErr("Setujui Syarat & Ketentuan dan Kebijakan Privasi.");
    if (!f.terms) return setErr("Setujui ketentuan Program Agen Affiliate Huniaja.");
    setBusy(true);
    try {
      await userApi.post("/auth/register", {
        role: "agent", name: f.name, email: f.email, phone: f.phone, password: f.password, consent: true, area: f.domicile,
      });
      await userApi.put("/academy/profile", {
        domicile: f.domicile, birth_date: f.birth_date, sales_experience: f.sales_experience || "", heard_from: f.heard_from, accept_terms: true,
      });
      await refresh();
      navigate("/dashboard?menu=akademi", { replace: true });
    } catch (e2) {
      setErr(errText(e2, "Pendaftaran gagal. Coba lagi."));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-[24px] bg-white border border-slate-200 p-6 md:p-8 shadow-[0_24px_60px_-40px_rgba(16,24,40,0.5)] space-y-4" noValidate>
      <div>
        <h2 className="text-[22px] font-bold text-[#101828]">Daftar calon agen</h2>
        <p className="mt-1 text-[14px] text-slate-500">Gratis. Setelah daftar, Anda bisa langsung mulai belajar.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="block sm:col-span-2"><span className="block text-[13px] font-semibold text-slate-700 mb-1.5">Nama lengkap (sesuai KTP)</span>
          <input className={inputCls} value={f.name} onChange={set("name")} autoComplete="name" required /></label>
        <label className="block"><span className="block text-[13px] font-semibold text-slate-700 mb-1.5">Email</span>
          <input className={inputCls} type="email" value={f.email} onChange={set("email")} autoComplete="email" required /></label>
        <label className="block"><span className="block text-[13px] font-semibold text-slate-700 mb-1.5">Nomor WhatsApp</span>
          <input className={inputCls} type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} placeholder="08…" autoComplete="tel" required /></label>
        <label className="block"><span className="block text-[13px] font-semibold text-slate-700 mb-1.5">Domisili (kota/kabupaten)</span>
          <input className={inputCls} value={f.domicile} onChange={set("domicile")} placeholder="Contoh: Depok" required /></label>
        <label className="block"><span className="block text-[13px] font-semibold text-slate-700 mb-1.5">Tanggal lahir</span>
          <input className={inputCls} type="date" value={f.birth_date} onChange={set("birth_date")} required />
          <span className="block mt-1 text-[12px] text-slate-500">Hanya untuk memastikan usia minimal {program.min_age} tahun.</span></label>
        <label className="block"><span className="block text-[13px] font-semibold text-slate-700 mb-1.5">Pengalaman jualan (opsional)</span>
          <select className={inputCls} value={f.sales_experience} onChange={set("sales_experience")}>
            <option value="">Pilih…</option>
            {program.experience.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select></label>
        <label className="block"><span className="block text-[13px] font-semibold text-slate-700 mb-1.5">Tahu program ini dari</span>
          <select className={inputCls} value={f.heard_from} onChange={set("heard_from")} required>
            <option value="">Pilih…</option>
            {program.heard_from.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select></label>
        <label className="block sm:col-span-2"><span className="block text-[13px] font-semibold text-slate-700 mb-1.5">Buat password</span>
          <input className={inputCls} type="password" value={f.password} onChange={set("password")} minLength={8} autoComplete="new-password" required />
          <span className="block mt-1 text-[12px] text-slate-500">Minimal 8 karakter.</span></label>
      </div>
      <label className="flex gap-3 text-[14px] text-slate-600 leading-relaxed">
        <input type="checkbox" className="mt-1 w-4 h-4 accent-[#001DF3]" checked={f.consent} onChange={set("consent")} />
        <span>Saya menyetujui <Link to="/syarat-ketentuan" target="_blank" className="text-[#001DF3] underline">Syarat & Ketentuan</Link> dan <Link to="/kebijakan-privasi" target="_blank" className="text-[#001DF3] underline">Kebijakan Privasi</Link> Huniaja.</span>
      </label>
      <label className="flex gap-3 text-[14px] text-slate-600 leading-relaxed">
        <input type="checkbox" className="mt-1 w-4 h-4 accent-[#001DF3]" checked={f.terms} onChange={set("terms")} />
        <span>Saya sudah membaca dan menyetujui <a href="#ketentuan-program" className="text-[#001DF3] underline">ketentuan Program Agen Affiliate</a>, termasuk bahwa program ini bukan pekerjaan bergaji tetap dan tidak menjamin penghasilan.</span>
      </label>
      {err && <p role="alert" className="flex gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-[14px] text-red-700"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />{err}</p>}
      <button type="submit" disabled={busy} className="w-full h-12 rounded-xl bg-[#00B512] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#009A10] disabled:opacity-60">
        {busy && <Loader2 className="w-4 h-4 animate-spin" />} Daftar dan mulai belajar
      </button>
      <p className="text-center text-[13px] text-slate-500">Sudah punya akun? <Link to="/login" className="text-[#001DF3] font-semibold">Masuk</Link></p>
    </form>
  );
}

export default function AkademiAgenPage() {
  const { user } = useAuth();
  const [program, setProgram] = useState(null);
  const [loadErr, setLoadErr] = useState("");
  useSeo({
    title: "Huniaja Agent Academy | Belajar Jadi Agen Properti dari Nol",
    description: "Program pendidikan dan kemitraan affiliate properti Huniaja. Gratis, terbuka untuk pemula, dengan ujian dan sertifikat yang bisa diverifikasi.",
    path: "/akademi-agen",
  });
  useEffect(() => {
    userApi.get("/academy/program").then(({ data }) => setProgram(data)).catch((e) => setLoadErr(errText(e, "Info program belum bisa dimuat.")));
  }, []);
  // Tautan dari halaman agen (/untuk-agen) membawa #daftar, #komisi, atau #ketentuan-program:
  // gulir ke bagian itu setelah isi program termuat.
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash || !program) return undefined;
    const t = setTimeout(() => {
      const el = document.getElementById(hash.slice(1));
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 88, behavior: "smooth" });
    }, 60);
    return () => clearTimeout(t);
  }, [hash, program]);

  const courses = program && program.courses && program.courses.length ? program.courses : COURSE_NAMES.map((name, i) => ({ level: i + 1, name }));
  const levels = (program && program.affiliate_levels) || [];

  return (
    <PageShell>
      <section className="hj-dots border-b border-slate-200/70">
        <Container className="py-14 md:py-20">
          <Heading level={1} Icon={GraduationCap} eyebrow="Huniaja Agent Academy" title="Belum punya pengalaman jualan properti?" accent="Mulai dari nol bersama Huniaja."
            desc="Belajar gratis dari dasar sampai profesional, ikut ujian dan praktik yang dinilai sungguhan, lalu pasarkan properti resmi sebagai mitra affiliate Huniaja." />
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {user && user.role === "agent" ? <CtaPrimary to="/dashboard?menu=akademi">Buka Academy saya</CtaPrimary> : !user ? (
              <a href="#daftar" className="group h-12 pl-5 pr-2 rounded-xl bg-[#00B512] text-white text-[15px] font-semibold inline-flex items-center gap-3 shadow-[0_12px_28px_-12px_rgba(0,181,18,0.85)] hover:bg-[#009A10] transition">
                Daftar gratis <span className="w-8 h-8 rounded-lg bg-white text-[#00B512] inline-flex items-center justify-center"><ChevronRight className="w-4 h-4" aria-hidden="true" /></span>
              </a>
            ) : null}
            <CtaLink to="/sertifikat">Cek keaslian sertifikat</CtaLink>
          </div>
          <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-slate-500">
            {["Tanpa biaya pendaftaran", "Tanpa beli paket atau stok", "Sertifikat bisa diverifikasi"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#00B512]" aria-hidden="true" />{t}</li>
            ))}
          </ul>
          <p className="mt-6 max-w-2xl mx-auto flex gap-2.5 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-[13.5px] text-amber-900 leading-relaxed">
            <Info className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            {program ? program.disclaimer : "Program ini adalah peluang kemitraan berbasis kompetensi dan hasil, bukan janji pekerjaan atau penghasilan."}
          </p>
        </Container>
      </section>

      <section className="py-16 md:py-20">
        <Container>
          <Heading Icon={BookOpen} eyebrow="Enam jenjang pendidikan" title="Dari kenal properti," accent="sampai agen profesional." desc="Setiap jenjang punya materi, contoh kasus, kuis, ujian akhir, dan tugas praktik. Lulus minimal 80 untuk membuka jenjang berikutnya." />
          <ol className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl mx-auto">
            {courses.map((c) => (
              <li key={c.level} className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-[0_18px_40px_-30px_rgba(16,24,40,0.45)]">
                <span className="text-[13px] font-semibold text-[#001DF3]">Level {c.level}</span>
                <h3 className="mt-1 text-[18px] font-bold text-[#101828]">{c.name}</h3>
                {c.summary && <p className="mt-1.5 text-[14px] text-slate-500 leading-relaxed">{c.summary}</p>}
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="hj-dots py-16 md:py-20 border-y border-slate-200/70">
        <Container>
          <Heading Icon={ShieldCheck} eyebrow="Tanggung jawab agen" title="Kami mendidik tenaga pemasaran" accent="yang jujur dan bertanggung jawab." />
          <ul className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-4xl mx-auto">
            {PRINCIPLES.map((p) => (
              <li key={p} className="flex gap-3 rounded-2xl bg-white border border-slate-200/80 px-5 py-4 text-[15px] text-slate-700">
                <ShieldCheck className="w-5 h-5 text-[#00B512] shrink-0 mt-0.5" aria-hidden="true" />{p}
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {levels.length > 0 && (
        <section id="komisi" className="py-16 md:py-20 scroll-mt-20">
          <Container>
            <Heading Icon={Award} eyebrow="Level affiliate" title="Komisi mengikuti kinerja," accent="dari transaksi yang benar-benar selesai." desc="Persentase adalah bagian Anda dari komisi bersih yang diterima Huniaja dari developer, bukan dari harga properti." />
            <div className="mt-10 max-w-3xl mx-auto overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full text-[14px]">
                <thead className="bg-slate-50 text-slate-500 text-left"><tr><th className="px-4 py-3 font-semibold">Level</th><th className="px-4 py-3 font-semibold">Transaksi selesai / bulan</th><th className="px-4 py-3 font-semibold text-right">Bagian agen</th></tr></thead>
                <tbody>
                  {levels.map((l) => (
                    <tr key={l.key} className="border-t border-slate-100"><td className="px-4 py-3 font-semibold text-[#101828]">{l.name}</td><td className="px-4 py-3 text-slate-600">{l.range_label}</td><td className="px-4 py-3 text-right tabular-nums">{l.share_pct}%</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Container>
        </section>
      )}

      <section id="ketentuan-program" className="py-16 md:py-20 bg-white border-t border-slate-200/70">
        <Container>
          <Heading Icon={Scale} eyebrow="Ketentuan program" title="Baca sebelum mendaftar," accent="supaya jelas sejak awal." />
          {loadErr && <p className="mt-6 text-center text-[14px] text-red-600">{loadErr}</p>}
          {program && (
            <ol className="mt-10 max-w-3xl mx-auto space-y-3 list-decimal pl-5 text-[15px] text-slate-700 leading-relaxed">
              {program.terms.map((t) => <li key={t}>{t}</li>)}
            </ol>
          )}
          {program && <p className="mt-4 max-w-3xl mx-auto text-[12.5px] text-slate-400">Versi ketentuan: {program.terms_version}</p>}
        </Container>
      </section>

      <section id="daftar" className="hj-dots py-16 md:py-20 border-t border-slate-200/70">
        <Container className="max-w-2xl">
          {user ? (
            <div className="rounded-[24px] bg-white border border-slate-200 p-8 text-center">
              <Route className="w-8 h-8 mx-auto text-[#001DF3]" aria-hidden="true" />
              <p className="mt-3 text-[16px] font-semibold text-[#101828]">
                {user.role === "agent" ? "Anda sudah terdaftar sebagai agen." : "Anda masuk dengan akun non-agen. Untuk ikut program, daftar dengan email lain sebagai agen."}
              </p>
              {user.role === "agent" && <div className="mt-5 flex justify-center"><CtaPrimary to="/dashboard?menu=akademi">Lanjut ke Academy</CtaPrimary></div>}
            </div>
          ) : program ? (
            <RegisterForm program={program} />
          ) : (
            <div className="py-10 flex justify-center text-slate-400"><Loader2 className="w-6 h-6 animate-spin" /></div>
          )}
        </Container>
      </section>
    </PageShell>
  );
}
