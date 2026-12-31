import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { MapPin, ShieldCheck, Heart, Scale, Video, Map as MapIcon, Check, X, Loader2, BadgeCheck } from "lucide-react";
import { PageShell, Container, btn } from "../../components/site/ui";
import { useAuth } from "../../context/AuthContext";
import { userApi, rupiah, fileUrl, rememberRef, installment, errText, UNIT_STATUS, TX_TYPES } from "../../lib/market";
import { toggleCompare, useCompare, CompareBar } from "./ProjectsPage";
import { useSeo, projectIdOf, projectPath, SITE_URL } from "../../lib/seo";
import HjSelect from "../../components/HjSelect";
import ReportListing from "../../components/market/ReportListing";
import { FlexiPayDialog } from "../../components/market/FlexiPay";
import { askLogin } from "../../lib/loginPrompt";
import { useFavoritesChanged } from "../../components/LoginPrompt";

/* Halaman proyek: unit & ketersediaan, simulasi cicilan, daftar minat, booking. */

const tone = { green: "bg-[#00B512]/10 text-[#007A0C]", amber: "bg-amber-100 text-amber-800", blue: "bg-[#001DF3]/10 text-[#001DF3]", slate: "bg-slate-100 text-slate-500" };
const field = "w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15";

function Simulator({ price }) {
  const [dp, setDp] = useState(10);
  const [years, setYears] = useState(15);
  const [rate, setRate] = useState(7.5);
  const loan = price * (1 - dp / 100);
  const monthly = installment(loan, rate, years);
  return (
    <div className="rounded-[24px] bg-white border border-slate-200/80 p-5 md:p-6">
      <h3 className="text-[17px] font-extrabold text-[#101828]">Simulasi cicilan KPR</h3>
      <p className="text-[13px] text-slate-500 mt-0.5">Perkiraan dengan bunga tetap. Angka akhir mengikuti bank.</p>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <label className="text-[12px] font-semibold text-slate-600">DP (%)<input type="number" min="0" max="90" value={dp} onChange={(e) => setDp(Math.min(90, Math.max(0, Number(e.target.value))))} className={`${field} mt-1`} /></label>
        <label className="text-[12px] font-semibold text-slate-600">Tenor (thn)<input type="number" min="1" max="30" value={years} onChange={(e) => setYears(Math.min(30, Math.max(1, Number(e.target.value))))} className={`${field} mt-1`} /></label>
        <label className="text-[12px] font-semibold text-slate-600">Bunga (%)<input type="number" step="0.1" min="0" max="20" value={rate} onChange={(e) => setRate(Number(e.target.value))} className={`${field} mt-1`} /></label>
      </div>
      <div className="mt-4 rounded-2xl hj-dark-panel text-white p-4">
        <p className="text-[12px] text-white/70">Cicilan per bulan sekitar</p>
        <p className="text-[26px] font-extrabold tabular-nums">{rupiah(monthly)}</p>
        <p className="text-[12px] text-white/70 mt-1">DP {rupiah(price * dp / 100)}, pinjaman {rupiah(loan)}</p>
      </div>
    </div>
  );
}

function BookingDialog({ project, unit, user, refCode, onClose }) {
  const navigate = useNavigate();
  const [type, setType] = useState((project.payment_methods || ["kpr"])[0] || "kpr");
  const [buyer, setBuyer] = useState({ buyer_name: "", buyer_email: "", buyer_phone: "" });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const forOther = user.role !== "buyer";
  // Permendag 33/2025: an agent sends a request; the buyer approves it from their own account.
  const asRequest = user.role === "agent";
  const pending = user.role !== "buyer" && user.status !== "active";
  // Agents and developers can start the booking from one of their open leads for this project.
  const [leads, setLeads] = useState([]);
  const [leadId, setLeadId] = useState("");
  useEffect(() => {
    if (!forOther || pending) return;
    let live = true;
    userApi.get("/leads")
      .then(({ data }) => {
        if (live) setLeads((data || []).filter((l) => l.project_id === project.id && !l.transaction_id && !["booked", "lost"].includes(l.status)));
      })
      .catch(() => {});
    return () => { live = false; };
  }, [forOther, pending, project.id]);
  const pickLead = (id) => {
    setLeadId(id);
    const l = leads.find((x) => x.id === id);
    setBuyer(l ? { buyer_name: l.name || "", buyer_email: l.email || "", buyer_phone: l.phone || "" } : { buyer_name: "", buyer_email: "", buyer_phone: "" });
  };
  // Price, fee, terms and deadline come from the server so the buyer sees exactly what will be recorded.
  const [quote, setQuote] = useState(null);
  const [agree, setAgree] = useState(false);
  const [consent, setConsent] = useState(false); // UU PDP: buyer agreed to share their contact
  const [done, setDone] = useState(null);
  useEffect(() => {
    let live = true;
    userApi.get(`/units/${unit.id}/booking-quote`)
      .then(({ data }) => {
        if (!live) return;
        setQuote(data);
        const keys = (data.methods || []).map((m) => m.key);
        if (keys.length) setType((cur) => (keys.includes(cur) ? cur : keys[0]));
      })
      .catch(() => {});
    return () => { live = false; };
  }, [unit.id]);
  const methods = quote && quote.methods && quote.methods.length
    ? quote.methods.map((m) => ({ value: m.key, label: m.label, steps: m.flow.length }))
    : TX_TYPES.filter((t) => !project.payment_methods || !project.payment_methods.length || project.payment_methods.includes(t.value));
  const fee = quote ? quote.booking_fee : project.booking_fee;
  const hold = quote ? quote.hold_hours : 48;

  const submit = async () => {
    if (!agree && !asRequest) {
      setErr("Centang persetujuan syarat booking dulu.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      if (asRequest) {
        const { data } = await userApi.post("/booking-requests", { unit_id: unit.id, type, note, buyer_consent: consent, ...buyer, ...(leadId ? { lead_id: leadId } : {}) });
        setDone({ ...data, isRequest: true });
        return;
      }
      const { data } = await userApi.post("/tx",{ unit_id: unit.id, type, note, ref: refCode, accept_terms: true, ...(forOther ? { ...buyer, ...(leadId ? { lead_id: leadId } : {}) } : {}) });
      setDone(data);
    } catch (e) {
      setErr(errText(e, "Booking gagal. Coba lagi."));
    } finally {
      setBusy(false);
    }
  };
  const until = (iso) => new Date(iso).toLocaleString("id-ID", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

  if (done && done.isRequest) {
    return (
      <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Permintaan booking terkirim">
        <button type="button" aria-label="Tutup" onClick={onClose} className="absolute inset-0 bg-[#0A1033]/50 backdrop-blur-[2px]" />
        <div className="relative w-full sm:max-w-lg bg-white rounded-t-[28px] sm:rounded-[28px] p-6 md:p-7 hj-pop">
          <span className="w-12 h-12 rounded-2xl bg-[#001DF3]/10 text-[#001DF3] flex items-center justify-center"><Check className="w-6 h-6" /></span>
          <h2 className="mt-4 text-[22px] font-extrabold text-[#101828]">Permintaan terkirim ke pembeli</h2>
          <p className="mt-1 text-sm text-slate-600">
            {done.email_status === "sent"
              ? `Email berisi tautan persetujuan sudah dikirim ke ${done.buyer_email}.`
              : `Email ke ${done.buyer_email} belum terkirim. Coba kirim ulang dari halaman permintaan.`}{" "}
            Unit {unit.code} belum dikunci. Unit baru dikunci setelah pembeli menyetujui lewat akunnya sendiri.
          </p>
          <dl className="mt-5 rounded-2xl border border-slate-200 divide-y divide-slate-100 text-sm">
            <div className="flex justify-between gap-3 p-3.5"><dt className="text-slate-500">Status</dt><dd className="font-bold text-amber-700">{done.status_label}</dd></div>
            <div className="flex justify-between gap-3 p-3.5"><dt className="text-slate-500">Berlaku sampai</dt><dd className="font-semibold text-[#101828] text-right">{until(done.expires_at)}</dd></div>
          </dl>
          <p className="mt-3 text-[12px] text-slate-500">Sesuai Permendag 33/2025, mitra Huniaja tidak membooking atas nama pembeli. Kalau unit keburu dibooking orang lain, permintaan ini gagal otomatis.</p>
          <button type="button" onClick={() => navigate(`/permintaan-booking/${done.id}`)} className={`${btn.primary} w-full mt-5`}>Lihat permintaan</button>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Booking terkirim">
        <button type="button" aria-label="Tutup" onClick={onClose} className="absolute inset-0 bg-[#0A1033]/50 backdrop-blur-[2px]" />
        <div className="relative w-full sm:max-w-lg bg-white rounded-t-[28px] sm:rounded-[28px] p-6 md:p-7 hj-pop">
          <span className="w-12 h-12 rounded-2xl bg-[#00B512]/12 text-[#00B512] flex items-center justify-center"><Check className="w-6 h-6" /></span>
          <h2 className="mt-4 text-[22px] font-extrabold text-[#101828]">Unit {unit.code} dikunci</h2>
          <p className="mt-1 text-sm text-slate-600">Booking terkirim ke developer. Status di bawah juga terlihat di halaman transaksi.</p>
          <dl className="mt-5 rounded-2xl border border-slate-200 divide-y divide-slate-100 text-sm">
            <div className="flex justify-between gap-3 p-3.5"><dt className="text-slate-500">Kode booking</dt><dd className="font-bold text-[#101828] tabular-nums">{done.booking ? done.booking.code : "-"}</dd></div>
            <div className="flex justify-between gap-3 p-3.5"><dt className="text-slate-500">Kode transaksi</dt><dd className="font-bold text-[#101828] tabular-nums">{done.code}</dd></div>
            <div className="flex justify-between gap-3 p-3.5"><dt className="text-slate-500">Status</dt><dd className="font-bold text-amber-700">Menunggu konfirmasi developer</dd></div>
            <div className="flex justify-between gap-3 p-3.5"><dt className="text-slate-500">Harga tercatat</dt><dd className="font-bold text-[#001DF3] tabular-nums">{done.value_label}</dd></div>
            {done.booking_expires_at && (
              <div className="flex justify-between gap-3 p-3.5"><dt className="text-slate-500">Konfirmasi sebelum</dt><dd className="font-semibold text-[#101828] text-right">{until(done.booking_expires_at)}</dd></div>
            )}
          </dl>
          <p className="mt-3 text-[12px] text-slate-500">Jika developer belum mengonfirmasi sampai batas itu, booking otomatis kedaluwarsa dan unit kembali tersedia.</p>
          <button type="button" onClick={() => navigate(`/dashboard?menu=transaksi&tx=${done.id}`)} className={`${btn.primary} w-full mt-5`}>Buka ruang transaksi</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Booking unit">
      <button type="button" aria-label="Tutup" onClick={onClose} className="absolute inset-0 bg-[#0A1033]/50 backdrop-blur-[2px]" />
      <div className="relative w-full sm:max-w-lg bg-white rounded-t-[28px] sm:rounded-[28px] p-6 md:p-7 max-h-[92vh] overflow-y-auto">
        <button type="button" onClick={onClose} aria-label="Tutup" className="absolute right-4 top-4 w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center"><X className="w-5 h-5" /></button>
        <p className="text-[13px] font-semibold text-slate-500">{project.name}</p>
        <h2 className="text-[22px] font-extrabold text-[#101828]">Booking unit {unit.code}</h2>
        <p className="mt-1 text-[#001DF3] font-extrabold text-lg tabular-nums">{unit.price_label}</p>
        {pending ? (
          <p className="mt-5 rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">Akun Anda masih menunggu verifikasi tim Huniaja, jadi belum bisa membuat booking.</p>
        ) : (
          <div className="mt-5 space-y-4">
            <label className="block text-[13px] font-semibold text-slate-700">Cara pembayaran
              <HjSelect icon="payments" aria-label="Cara bayar" value={type} onChange={(e) => setType(e.target.value)} className={`${field} mt-1.5`}>
                {methods.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}{t.steps ? ` (${t.steps} tahap)` : ""}</option>
                ))}
              </HjSelect>
            </label>
            {forOther && (
              <div className="space-y-3 rounded-2xl bg-slate-50 p-4">
                <p className="text-[13px] font-bold text-[#101828]">Data pembeli</p>
                {leads.length > 0 && (
                  <label className="block text-[13px] font-semibold text-slate-700">Dari prospek
                    <HjSelect icon="person" aria-label="Pembeli" value={leadId} onChange={(e) => pickLead(e.target.value)} className={`${field} mt-1.5 bg-white`}>
                      <option value="">Pembeli baru (bukan dari prospek)</option>
                      {leads.map((l) => (
                        <option key={l.id} value={l.id}>{l.name}{l.phone ? `, ${l.phone}` : ""}</option>
                      ))}
                    </HjSelect>
                    <span className="mt-1 block text-[12px] font-normal text-slate-500">Status prospek otomatis berubah menjadi Booking dan masuk hitungan konversi.</span>
                  </label>
                )}
                <input className={field} placeholder="Nama pembeli" value={buyer.buyer_name} onChange={(e) => setBuyer({ ...buyer, buyer_name: e.target.value })} />
                <input className={field} type="email" placeholder="Email pembeli" value={buyer.buyer_email} onChange={(e) => setBuyer({ ...buyer, buyer_email: e.target.value })} />
                <input className={field} type="tel" placeholder="Nomor HP pembeli" value={buyer.buyer_phone} onChange={(e) => setBuyer({ ...buyer, buyer_phone: e.target.value })} />
                <p className="text-[12px] text-slate-500">
                  {asRequest
                    ? "Pembeli menerima email berisi tautan persetujuan. Unit baru dikunci setelah pembeli menyetujui lewat akunnya sendiri."
                    : "Pembeli bisa memantau transaksi setelah mendaftar dengan email yang sama."}
                </p>
              </div>
            )}
            <label className="block text-[13px] font-semibold text-slate-700">Catatan (opsional)
              <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={`${field} h-auto py-2.5 mt-1.5`} />
            </label>
            <div className="rounded-2xl border border-slate-200 overflow-hidden">
              <div className="grid grid-cols-2 divide-x divide-slate-100 border-b border-slate-100">
                <div className="p-3.5">
                  <p className="text-[12px] text-slate-500">Booking fee</p>
                  <p className="font-extrabold text-[#101828] tabular-nums">{fee ? rupiah(fee) : "Ditentukan developer"}</p>
                </div>
                <div className="p-3.5">
                  <p className="text-[12px] text-slate-500">Unit dikunci</p>
                  <p className="font-extrabold text-[#101828] tabular-nums">{hold} jam</p>
                </div>
              </div>
              <div className="p-4 text-[13px] text-slate-600 leading-relaxed">
                <p className="font-bold text-[#101828]">Syarat booking</p>
                <ul className="mt-2 space-y-1.5">
                  {(quote ? quote.standard_terms : ["Developer akan mengonfirmasi booking dan mengirim tagihan booking fee.", "Pembayaran ke rekening developer, bukan ke Huniaja."]).map((t) => (
                    <li key={t} className="flex gap-2"><Check className="w-4 h-4 mt-0.5 shrink-0 text-[#00B512]" />{t}</li>
                  ))}
                </ul>
                {quote && quote.terms && <p className="mt-3 rounded-xl bg-slate-50 p-3 whitespace-pre-line"><span className="font-semibold text-[#101828]">Dari developer: </span>{quote.terms}</p>}
              </div>
            </div>
            {asRequest ? (
              <>
                <p className="text-[12.5px] text-slate-600">Syarat di atas dibaca dan disetujui sendiri oleh pembeli saat menyetujui permintaan.</p>
                <label className="flex items-start gap-3 text-[13px] text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#001DF3]" />
                  <span>Pembeli sudah setuju data kontaknya (nama, email, HP) saya berikan ke Huniaja untuk permintaan booking ini.</span>
                </label>
              </>
            ) : (
              <label className="flex items-start gap-3 text-[13px] text-slate-700 cursor-pointer">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#001DF3]" />
                <span>Saya sudah membaca dan menyetujui syarat booking di atas.</span>
              </label>
            )}
            {err && <p className="text-sm font-semibold text-red-600" role="alert">{err}</p>}
            <button type="button" onClick={submit} disabled={busy || (asRequest ? !consent : !agree)} className={`${btn.primary} w-full disabled:opacity-60`}>
              {busy && <Loader2 className="w-4 h-4 animate-spin" />} {asRequest ? "Kirim permintaan ke pembeli" : "Booking sekarang"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProjectDetailPage() {
  const { id: rawId } = useParams();
  const id = projectIdOf(rawId);
  const { user } = useAuth();
  const [p, setP] = useState(null);
  const [missing, setMissing] = useState(false);
  const [photo, setPhoto] = useState(0);
  const [onlyAvail, setOnlyAvail] = useState(true);
  const [booking, setBooking] = useState(null);
  const [simUnit, setSimUnit] = useState(null); // Flexi-Pay: simulasi cicilan DP per unit
  const [lead, setLead] = useState({ name: "", phone: "", email: "", note: "", consent: false });
  const [leadState, setLeadState] = useState("");
  const [fav, setFav] = useState(false);
  const [refAgent, setRefAgent] = useState(null);
  const compare = useCompare();
  const refCode = useMemo(() => rememberRef(), []);

  const load = () =>
    userApi
      .get(`/projects/${id}`)
      .then((r) => setP(r.data))
      .catch(() => setMissing(true));

  useEffect(() => {
    load();
    if (refCode) {
      userApi.get(`/agents/${refCode}`).then((r) => setRefAgent(r.data)).catch(() => {});
      // Counts a referral visit for the agent (once per page view; the server rate-limits).
      userApi.post("/referrals/hit", { code: refCode, project_id: id }).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Signed-in buyers see this project in "Terakhir dilihat" on their dashboard.
  const pid = p && p.id;
  useEffect(() => {
    if (user && pid) userApi.post("/me/viewed", { item_id: pid }).catch(() => {});
  }, [user, pid]);

  const [favTick, setFavTick] = useState(0);
  useFavoritesChanged(() => setFavTick((n) => n + 1)); // favorit dilanjutkan setelah masuk
  useEffect(() => {
    if (user) userApi.get("/user/favorites").then((r) => setFav((r.data || []).some((x) => x.id === id))).catch(() => {});
  }, [user, id, favTick]);

  // Stock changes often: refresh unit status every 20 seconds while the page is open.
  useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) userApi.get(`/projects/${id}`).then((r) => setP(r.data)).catch(() => {});
    }, 20000);
    return () => clearInterval(t);
  }, [id]);

  const seoImage = p && (p.images || [])[0] ? fileUrl(p.images[0]) : undefined;
  useSeo(
    p
      ? {
          title: `${p.name}, ${p.city || p.location} | Huniaja`,
          description: `${p.name} di ${p.location} oleh ${p.developer_name}. ${p.price_from ? `Harga mulai ${rupiah(p.price_from)}. ` : ""}${p.unit_available} unit tersedia. Lihat unit, harga resmi, dan booking online di Huniaja.`.slice(0, 300),
          path: projectPath(p),
          image: seoImage,
          jsonLd: {
            "@context": "https://schema.org",
            "@type": "Product",
            name: p.name,
            description: (p.description || "").slice(0, 500),
            image: (p.images || []).slice(0, 5).map(fileUrl),
            url: SITE_URL + projectPath(p),
            brand: { "@type": "Organization", name: p.developer_name },
            category: p.category_name || "Properti",
            ...(p.price_from
              ? {
                  offers: {
                    "@type": "AggregateOffer",
                    priceCurrency: "IDR",
                    lowPrice: p.price_from,
                    offerCount: p.unit_available,
                    availability: p.unit_available > 0 ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
                  },
                }
              : {}),
          },
        }
      : {}
  );

  const toggleFav = async () => {
    if (!user) return askLogin({ kind: "favorite", fav: id });
    const { data } = await userApi.post(`/user/favorites/${id}`);
    setFav(data.favorited);
  };

  const sendLead = async (e) => {
    e.preventDefault();
    setLeadState("sending");
    try {
      await userApi.post(`/projects/${id}/leads`, { ...lead, ref: refCode });
      setLeadState("sent");
    } catch (err) {
      setLeadState(errText(err, "Gagal mengirim. Coba lagi."));
    }
  };

  if (missing)
    return (
      <PageShell>
        <Container className="py-24 text-center">
          <h1 className="text-2xl font-extrabold text-[#101828]">Proyek tidak ditemukan</h1>
          <p className="mt-2 text-slate-500">Mungkin sudah tidak dipasarkan atau sedang ditinjau.</p>
          <Link to="/proyek" className={`${btn.primary} mt-6`}>Lihat proyek lain</Link>
        </Container>
      </PageShell>
    );
  if (!p)
    return (
      <PageShell>
        <div className="py-32 flex justify-center text-slate-400"><Loader2 className="w-7 h-7 animate-spin" /></div>
      </PageShell>
    );

  const images = (p.images || []).map(fileUrl);
  const rent = p.offer_type === "rent";
  const per = rent ? ` / ${p.rent_period === "tahun" ? "tahun" : "bulan"}` : "";
  const area = [p.district && `Kec. ${p.district}`, p.city, p.province].filter(Boolean).join(", ");
  const units = p.units.filter((u) => !onlyAvail || u.status === "available");
  const startBooking = (u) => {
    if (!user) return askLogin({ kind: "booking" });
    setBooking(u);
  };

  return (
    <PageShell>
      <section className="hj-dots border-b border-slate-200/70">
        <Container className="py-8 md:py-12">
          <Link to="/proyek" className="text-[13px] font-semibold text-slate-500 hover:text-[#001DF3]">← Semua proyek</Link>
          {refAgent && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3 py-1.5 text-[13px] text-[#101828]">
              <BadgeCheck className="w-4 h-4 text-[#00B512]" /> Dibantu mitra <b>{refAgent.name}</b>{refAgent.agency ? `, ${refAgent.agency}` : ""}
            </p>
          )}
          <div className="mt-4 grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6 lg:gap-10 items-start">
            <div>
              <div className="rounded-[28px] overflow-hidden bg-slate-200 aspect-[16/10]">
                {images[photo] ? <img src={images[photo]} alt={p.name} className="w-full h-full object-cover" /> : null}
              </div>
              {images.length > 1 && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {images.map((src, i) => (
                    <button key={src} type="button" onClick={() => setPhoto(i)} className={`shrink-0 w-20 h-14 rounded-xl overflow-hidden border-2 ${i === photo ? "border-[#001DF3]" : "border-transparent"}`}>
                      <img src={src} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div>
              <p className="text-[13px] font-semibold text-slate-600 inline-flex items-center gap-1.5 flex-wrap"><ShieldCheck className="w-4 h-4 text-[#00B512]" /> {p.developer_name}, developer terverifikasi{p.category_name && <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[12px] text-slate-600">{p.category_name}</span>}<span className={`rounded-full px-2 py-0.5 text-[12px] ${rent ? "bg-amber-100 text-amber-800" : "bg-[#001DF3]/10 text-[#001DF3]"}`}>{rent ? "Disewakan" : "Dijual"}</span></p>
              <h1 className="hj-display mt-2 text-[30px] md:text-[44px] font-extrabold text-[#101828]">{p.name}</h1>
              <p className="mt-2 text-slate-600 inline-flex items-start gap-1.5"><MapPin className="w-4 h-4 mt-1 shrink-0" /> <span>{p.location}{area && <span className="block text-[13px] text-slate-500">{area}</span>}</span></p>
              <div className="mt-5 flex flex-wrap items-end gap-x-6 gap-y-2">
                <div>
                  <p className="text-[12px] text-slate-500">{rent ? "Sewa mulai" : "Harga mulai"}</p>
                  <p className="text-[28px] font-extrabold text-[#001DF3] tabular-nums">{p.price_from ? rupiah(p.price_from) : "-"}{p.price_from && per ? <span className="text-[15px] font-semibold text-slate-500">{per}</span> : null}</p>
                </div>
                <p className="text-sm font-semibold text-[#101828] pb-1.5">{p.unit_available} dari {p.unit_total} unit tersedia</p>
              </div>
              {p.brochure_url && (
                <a href={fileUrl(p.brochure_url)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex text-[13px] font-semibold text-[#001DF3] hover:underline">Unduh brosur proyek</a>
              )}
              {p.promo && <p className="mt-4 rounded-2xl bg-[#00B512]/10 text-[#065F0D] text-sm font-semibold px-4 py-3">{p.promo}</p>}
              <div className="mt-5 flex flex-wrap gap-2">
                <a href="#unit" className={btn.primary}>Pilih unit</a>
                <button type="button" onClick={toggleFav} className={btn.outline} aria-pressed={fav}>
                  <Heart className={`w-4 h-4 ${fav ? "fill-red-500 text-red-500" : ""}`} /> {fav ? "Tersimpan" : "Simpan"}
                </button>
                <button type="button" onClick={() => toggleCompare(p.id)} className={btn.outline} aria-pressed={compare.includes(p.id)}>
                  <Scale className="w-4 h-4" /> {compare.includes(p.id) ? "Dibandingkan" : "Bandingkan"}
                </button>
              </div>
              <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-white border border-slate-200 p-3"><dt className="text-[12px] text-slate-500">Legalitas</dt><dd className="font-bold text-[#101828]">{p.legal || "-"}</dd></div>
                <div className="rounded-2xl bg-white border border-slate-200 p-3"><dt className="text-[12px] text-slate-500">Pembayaran</dt><dd className="font-bold text-[#101828]">{(p.payment_methods || []).map((m) => (TX_TYPES.find((t) => t.value === m) || {}).label).join(", ")}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-4 text-[13px] font-semibold">
                {p.map_url && <a href={p.map_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[#001DF3] hover:underline"><MapIcon className="w-4 h-4" /> Lihat peta</a>}
                {p.video_url && <a href={p.video_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[#001DF3] hover:underline"><Video className="w-4 h-4" /> Video</a>}
                {p.tour_url && <a href={p.tour_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[#001DF3] hover:underline"><Video className="w-4 h-4" /> Virtual tour</a>}
                <ReportListing itemId={p.id} title={p.name} />
              </div>
            </div>
          </div>
        </Container>
      </section>

      <Container className="py-10 md:py-14 grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-8 lg:gap-10 items-start">
        <div className="space-y-10 min-w-0">
          <section id="unit" className="scroll-mt-24">
            <div className="flex items-end justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-[24px] md:text-[30px] font-extrabold text-[#101828] tracking-[-0.02em]">Unit & ketersediaan</h2>
                <p className="text-sm text-slate-500 mt-1">Status diperbarui otomatis. Unit yang sedang dipesan tidak bisa dibooking orang lain.</p>
              </div>
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={onlyAvail} onChange={(e) => setOnlyAvail(e.target.checked)} className="w-4 h-4 accent-[#001DF3]" /> Hanya yang tersedia
              </label>
            </div>
            {units.length === 0 ? (
              <p className="mt-6 rounded-2xl bg-slate-50 p-6 text-center text-slate-500">Belum ada unit tersedia saat ini.</p>
            ) : (
              <ul className="mt-5 divide-y divide-slate-200 rounded-[24px] border border-slate-200 bg-white overflow-hidden">
                {units.map((u) => {
                  const st = UNIT_STATUS[u.status] || UNIT_STATUS.unavailable;
                  return (
                    <li key={u.id} className="p-4 md:p-5 flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="font-extrabold text-[#101828]">Unit {u.code} {u.type && <span className="font-semibold text-slate-500">· {u.type}</span>}</p>
                        <p className="text-[13px] text-slate-500 mt-0.5">
                          {[u.lt && `LT ${u.lt} m²`, u.lb && `LB ${u.lb} m²`, u.kt && `${u.kt} KT`, u.km && `${u.km} KM`, u.facing && `Hadap ${u.facing}`].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <p className="font-extrabold text-[#001DF3] tabular-nums">{u.price_label}{per && <span className="text-[12px] font-semibold text-slate-500">{per}</span>}</p>
                      <span className={`text-[12px] font-bold rounded-full px-2.5 py-1 w-fit ${tone[st.tone]}`}>{st.label}</span>
                      {u.status === "available" && (
                        <span className="flex flex-wrap gap-2">
                          {!rent && <button type="button" onClick={() => setSimUnit(u)} className="h-10 px-4 rounded-full border border-[#001DF3]/30 text-[#001DF3] text-sm font-bold hover:bg-[#001DF3]/5">Simulasi DP</button>}
                          <button type="button" onClick={() => startBooking(u)} className="h-10 px-5 rounded-full bg-[#001DF3] text-white text-sm font-bold hover:bg-[#0017C4]">Booking</button>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {p.description && (
            <section>
              <h2 className="text-[22px] font-extrabold text-[#101828]">Tentang proyek</h2>
              <p className="mt-3 text-slate-600 leading-relaxed whitespace-pre-line">{p.description}</p>
            </section>
          )}
          {p.facilities && p.facilities.length > 0 && (
            <section>
              <h2 className="text-[22px] font-extrabold text-[#101828]">Fasilitas</h2>
              <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {p.facilities.map((f) => (
                  <li key={f} className="flex items-center gap-2 text-slate-700"><Check className="w-4 h-4 text-[#00B512]" /> {f}</li>
                ))}
              </ul>
            </section>
          )}
          {p.specification && (
            <section>
              <h2 className="text-[22px] font-extrabold text-[#101828]">Spesifikasi bangunan</h2>
              <p className="mt-3 text-slate-600 leading-relaxed whitespace-pre-line">{p.specification}</p>
            </section>
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24">
          {!rent && <Simulator price={p.price_from || 0} />}
          <form id="konsultasi" onSubmit={sendLead} className="scroll-mt-24 rounded-[24px] bg-white border border-slate-200/80 p-5 md:p-6 space-y-3">
            <h3 className="text-[17px] font-extrabold text-[#101828]">Tanya atau jadwalkan survei</h3>
            {leadState === "sent" ? (
              <p className="rounded-2xl bg-[#00B512]/10 text-[#065F0D] p-4 text-sm font-semibold">Terima kasih. Tim {refAgent ? "Huniaja" : "developer"} akan menghubungi Anda.</p>
            ) : (
              <>
                <input required className={field} placeholder="Nama" value={lead.name} onChange={(e) => setLead({ ...lead, name: e.target.value })} />
                <input required className={field} type="tel" placeholder="Nomor HP / WhatsApp" value={lead.phone} onChange={(e) => setLead({ ...lead, phone: e.target.value })} />
                <input className={field} type="email" placeholder="Email (opsional)" value={lead.email} onChange={(e) => setLead({ ...lead, email: e.target.value })} />
                <textarea rows={2} className={`${field} h-auto py-2.5`} placeholder="Pertanyaan atau jadwal survei" value={lead.note} onChange={(e) => setLead({ ...lead, note: e.target.value })} />
                <label className="flex items-start gap-2 text-[12px] text-slate-600 cursor-pointer">
                  <input type="checkbox" checked={lead.consent} onChange={(e) => setLead({ ...lead, consent: e.target.checked })} className="mt-0.5 w-4 h-4 accent-[#001DF3]" />
                  <span>Saya setuju data ini dibagikan ke developer{refAgent ? " dan tim Huniaja" : ""} untuk dihubungi, sesuai <Link to="/kebijakan-privasi" className="text-[#001DF3] font-semibold">Kebijakan Privasi</Link>.</span>
                </label>
                {leadState && leadState !== "sending" && <p className="text-sm text-red-600 font-semibold" role="alert">{leadState}</p>}
                <button type="submit" disabled={leadState === "sending" || !lead.consent} className={`${btn.primary} w-full disabled:opacity-50`}>Kirim</button>
              </>
            )}
          </form>
        </aside>
      </Container>
      {booking && user && <BookingDialog project={p} unit={booking} user={user} refCode={refCode} onClose={() => { setBooking(null); load(); }} />}
      {simUnit && (
        <FlexiPayDialog
          project={p}
          unit={simUnit}
          onClose={() => setSimUnit(null)}
          onBook={() => { const u = simUnit; setSimUnit(null); startBooking(u); }}
          onConsult={() => {
            const u = simUnit;
            setSimUnit(null);
            setLead((l) => ({ ...l, note: l.note || `Konsultasi pembelian unit ${u.code} (cicilan DP)` }));
            setTimeout(() => { const el = document.getElementById("konsultasi"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 50);
          }}
        />
      )}
      <CompareBar />
    </PageShell>
  );
}
