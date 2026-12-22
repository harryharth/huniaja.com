import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Award, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import { Heading } from "../../components/market/Brand";
import { useSeo } from "../../lib/seo";
import { userApi, errText, fmtDateTime } from "../../lib/market";

/* Halaman publik untuk mengecek keaslian sertifikat Huniaja Mitra Academy lewat nomornya. */

const CODE_RE = /^HJA-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/;

export default function SertifikatPage() {
  const { code: urlCode } = useParams();
  const navigate = useNavigate();
  const [code, setCode] = useState(urlCode || "");
  const [state, setState] = useState({ loading: false, cert: null, error: "" });

  useSeo({
    title: "Cek Sertifikat Huniaja Mitra Academy",
    description: "Masukkan nomor sertifikat untuk memastikan sertifikat mitra benar diterbitkan oleh Huniaja Mitra Academy (sebelumnya Huniaja Agent Academy).",
    path: "/sertifikat",
  });

  useEffect(() => {
    const c = String(urlCode || "").trim().toUpperCase();
    if (!c) return;
    setCode(c);
    if (!CODE_RE.test(c)) {
      setState({ loading: false, cert: null, error: "Format nomor sertifikat: HJA-XXXX-XXXX-XXXX" });
      return;
    }
    setState({ loading: true, cert: null, error: "" });
    userApi
      .get(`/academy/certificates/verify/${c}`)
      .then(({ data }) => setState({ loading: false, cert: data, error: "" }))
      .catch((e) => setState({ loading: false, cert: null, error: errText(e, "Sertifikat tidak bisa dicek saat ini.") }));
  }, [urlCode]);

  const submit = (e) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (c) navigate(`/sertifikat/${encodeURIComponent(c)}`);
  };

  const cert = state.cert;
  return (
    <PageShell>
      <section className="hj-dots min-h-[70vh]">
        <Container className="py-14 md:py-20 max-w-2xl">
          <Heading level={1} Icon={Award} eyebrow="Huniaja Mitra Academy" title="Cek keaslian" accent="sertifikat mitra." desc="Nomor sertifikat tercetak di sertifikat mitra, dengan format HJA-XXXX-XXXX-XXXX." />
          <form onSubmit={submit} className="mt-8 flex flex-col sm:flex-row gap-3">
            <label htmlFor="cert-code" className="sr-only">Nomor sertifikat</label>
            <input id="cert-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="HJA-XXXX-XXXX-XXXX" autoComplete="off"
              className="flex-1 h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-[15px] uppercase tracking-wide outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15" />
            <button type="submit" className="h-12 px-6 rounded-full bg-[#001DF3] text-white font-bold hover:bg-[#0017C4]">Cek sertifikat</button>
          </form>

          <div className="mt-8" aria-live="polite">
            {state.loading && <p className="flex items-center gap-2 text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Memeriksa…</p>}
            {state.error && <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-[14.5px] text-red-700">{state.error}</p>}
            {cert && (
              <div className={`rounded-[24px] border bg-white p-6 ${cert.status === "valid" ? "border-[#00B512]/40" : "border-red-200"}`}>
                <p className={`flex items-center gap-2 text-[18px] font-bold ${cert.status === "valid" ? "text-[#007A0C]" : "text-red-700"}`}>
                  {cert.status === "valid" ? <CheckCircle2 className="w-6 h-6" /> : <XCircle className="w-6 h-6" />}
                  {cert.status === "valid" ? "Sertifikat sah" : "Sertifikat sudah dicabut"}
                </p>
                <dl className="mt-4 grid grid-cols-[140px_1fr] gap-y-2 text-[14.5px]">
                  <dt className="text-slate-500">Nomor</dt><dd className="font-semibold tabular-nums">{cert.code}</dd>
                  <dt className="text-slate-500">Nama</dt><dd className="font-semibold">{cert.name}</dd>
                  <dt className="text-slate-500">Jenjang</dt><dd>Level {cert.level} · {cert.course_name}</dd>
                  <dt className="text-slate-500">Terbit</dt><dd>{fmtDateTime(cert.issued_at)}</dd>
                  <dt className="text-slate-500">Penerbit</dt><dd>{cert.issuer}</dd>
                  {cert.status !== "valid" && (<><dt className="text-slate-500">Dicabut</dt><dd>{fmtDateTime(cert.revoked_at)}{cert.revoke_reason ? ` · ${cert.revoke_reason}` : ""}</dd></>)}
                </dl>
                <p className="mt-5 text-[12.5px] text-slate-500 leading-relaxed">
                  <strong className="font-semibold text-slate-700">Sertifikat internal Huniaja Mitra Academy (sertifikat lama terbit atas nama Huniaja Agent Academy dan tetap sah). Bukan Sertifikat Kompetensi Kerja BNSP dan bukan lisensi broker properti.</strong>{" "}
                  Sertifikat menunjukkan pemegang lulus materi, ujian, dan praktik jenjang tersebut. Sertifikat bukan izin usaha dan bukan bukti hubungan kerja dengan Huniaja.
                </p>
              </div>
            )}
          </div>
        </Container>
      </section>
    </PageShell>
  );
}
