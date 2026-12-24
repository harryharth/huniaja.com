import React, { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Check, Loader2, ShieldCheck, X, Clock } from "lucide-react";
import { PageShell, Container, btn } from "../../components/site/ui";
import { useAuth } from "../../context/AuthContext";
import { userApi, rupiah, errText } from "../../lib/market";

/* Permintaan booking dari mitra/agen (Permendag 33/2025).
   Agen tidak membooking atas nama pembeli. Pembeli membuka tautan dari email (berisi kode sekali
   pakai), masuk dengan akunnya sendiri, membaca syarat, lalu menyetujui atau menolak. Unit baru
   dikunci setelah pembeli menyetujui. Agen memakai halaman yang sama untuk melihat status. */

const TONE = {
  pending: "bg-amber-100 text-amber-800", approving: "bg-amber-100 text-amber-800", approved: "bg-[#00B512]/10 text-[#007A0C]",
  declined: "bg-red-50 text-red-700", cancelled: "bg-slate-100 text-slate-600", expired: "bg-slate-100 text-slate-600", unavailable: "bg-red-50 text-red-700",
};
const when = (iso) => (iso ? new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB" : "-");

function StatusPill({ r }) {
  return <span className={`inline-flex rounded-full px-3 py-1 text-[12.5px] font-semibold ${TONE[r.status] || TONE.cancelled}`}>{r.status_label}</span>;
}

function RequestList({ user }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    userApi.get("/booking-requests").then(({ data }) => setList(data || [])).catch((e) => setErr(errText(e)));
  }, []);
  return (
    <Container className="py-10 md:py-14 max-w-3xl">
      <h1 className="text-[28px] font-extrabold text-[#101828]">Permintaan booking</h1>
      <p className="mt-1 text-sm text-slate-600">
        {user.role === "agent" ? "Permintaan yang Anda kirim ke pembeli. Unit dikunci hanya setelah pembeli menyetujui." : "Permintaan booking yang ditujukan ke email Anda."}
      </p>
      {err && <p className="mt-6 text-sm text-red-600">{err}</p>}
      {list === null && !err ? (
        <Loader2 className="mt-8 w-6 h-6 animate-spin text-[#001DF3]" />
      ) : list && list.length === 0 ? (
        <p className="mt-8 rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">Belum ada permintaan booking.</p>
      ) : (
        <ul className="mt-6 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {(list || []).map((r) => (
            <li key={r.id}>
              <Link to={`/permintaan-booking/${r.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-slate-50">
                <div className="flex-1 min-w-[200px]">
                  <p className="font-bold text-[#101828]">{r.project_name}, unit {r.unit_code}</p>
                  <p className="text-[12.5px] text-slate-500">{user.role === "agent" ? `Untuk ${r.buyer_name} (${r.buyer_email})` : `Dari mitra ${r.agent_code || "Huniaja"}`} · {when(r.created_at)}</p>
                </div>
                <StatusPill r={r} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}

function RequestDetail({ id, user }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const kode = params.get("kode") || "";
  const [r, setR] = useState(null);
  const [err, setErr] = useState("");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const load = useCallback(() => userApi.get(`/booking-requests/${id}`).then(({ data }) => setR(data)).catch((e) => setErr(errText(e, "Permintaan tidak bisa dibuka."))), [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (path, body, done) => {
    setBusy(path);
    setMsg("");
    try {
      const { data } = await userApi.post(`/booking-requests/${id}/${path}`, body);
      if (done) done(data);
      await load();
    } catch (e) {
      setMsg(errText(e, "Gagal. Coba lagi."));
      await load();
    } finally {
      setBusy("");
    }
  };

  if (err) {
    return (
      <Container className="py-14 max-w-xl">
        <h1 className="text-[24px] font-extrabold text-[#101828]">Permintaan booking</h1>
        <p className="mt-3 rounded-2xl bg-red-50 p-4 text-sm text-red-700">{err}</p>
        <p className="mt-3 text-[13px] text-slate-600">Akun yang sedang masuk: {user.email}. Kalau permintaan ini untuk email lain, keluar lalu masuk dengan akun pembeli yang benar.</p>
      </Container>
    );
  }
  if (!r) return <Container className="py-14"><Loader2 className="w-6 h-6 animate-spin text-[#001DF3]" /></Container>;
  const q = r.quote;
  const open = r.status === "pending";

  return (
    <Container className="py-10 md:py-14 max-w-2xl">
      <p className="text-[13px] font-semibold text-[#001DF3]">Permintaan booking</p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <h1 className="text-[26px] md:text-[30px] font-extrabold text-[#101828]">{r.project_name}, unit {r.unit_code}</h1>
        <StatusPill r={r} />
      </div>
      <p className="mt-2 text-sm text-slate-600">
        Diajukan oleh mitra <b className="font-semibold text-[#101828]">{r.agent_code || "Huniaja"}</b> untuk {r.buyer_name} ({r.buyer_email}) pada {when(r.created_at)}.
        {open && <> Berlaku sampai {when(r.expires_at)}.</>}
      </p>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-3 divide-x divide-slate-100 border-b border-slate-100">
          <div className="p-4"><p className="text-[12px] text-slate-500">Harga unit</p><p className="font-extrabold text-[#001DF3] tabular-nums">{r.price_label}</p></div>
          <div className="p-4"><p className="text-[12px] text-slate-500">Booking fee</p><p className="font-extrabold text-[#101828] tabular-nums">{q && q.booking_fee ? rupiah(q.booking_fee) : "Ditentukan developer"}</p></div>
          <div className="p-4 col-span-2 sm:col-span-1 border-t sm:border-t-0 border-slate-100"><p className="text-[12px] text-slate-500">Cara bayar</p><p className="font-extrabold text-[#101828]">{r.type_label}</p></div>
        </div>
        {r.note && <p className="px-4 pt-4 text-[13px] text-slate-600"><span className="font-semibold text-[#101828]">Catatan mitra: </span>{r.note}</p>}
        {q && (
          <div className="p-4 text-[13px] text-slate-600 leading-relaxed">
            <p className="font-bold text-[#101828]">Syarat booking</p>
            <ul className="mt-2 space-y-1.5">
              {q.standard_terms.map((t) => <li key={t} className="flex gap-2"><Check className="w-4 h-4 mt-0.5 shrink-0 text-[#00B512]" />{t}</li>)}
            </ul>
            {q.terms && <p className="mt-3 rounded-xl bg-slate-50 p-3 whitespace-pre-line"><span className="font-semibold text-[#101828]">Dari developer: </span>{q.terms}</p>}
          </div>
        )}
        {!q && open && <p className="p-4 text-[13px] text-red-700">Unit ini sudah tidak bisa dibooking.</p>}
      </div>

      <p className="mt-4 flex gap-2 text-[12.5px] text-slate-500">
        <ShieldCheck className="w-4 h-4 shrink-0 text-[#001DF3]" />
        Mitra Huniaja tidak membooking, menawar harga, atau menerima uang atas nama Anda. Unit baru dikunci setelah Anda sendiri menyetujui. Pembayaran hanya ke rekening developer atau lewat Midtrans.
      </p>

      {r.is_buyer && open && (
        <div className="mt-6 rounded-2xl bg-slate-50 p-5">
          {!kode ? (
            <p className="text-sm text-slate-700">Untuk menyetujui atau menolak, buka tautan langsung dari email permintaan booking yang dikirim ke {r.buyer_email}.</p>
          ) : (
            <label className="flex items-start gap-3 text-[13.5px] text-slate-700 cursor-pointer">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#001DF3]" />
              <span>Saya sudah membaca syarat booking di atas dan ingin membooking unit ini atas nama saya sendiri.</span>
            </label>
          )}
          {msg && <p className="mt-3 text-sm font-semibold text-red-600" role="alert">{msg}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {kode && (
              <button type="button" disabled={!agree || !!busy} className={`${btn.primary} disabled:opacity-60`}
                onClick={() => act("approve", { kode, accept_terms: true }, (d) => navigate(`/dashboard?menu=transaksi&tx=${d.transaction_id}`))}>
                {busy === "approve" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Setujui dan booking
              </button>
            )}
            {kode && (
              <button type="button" disabled={!!busy} onClick={() => act("decline", { kode })}
                className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60">
                {busy === "decline" ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />} Tolak
              </button>
            )}
          </div>
        </div>
      )}

      {user.role === "agent" && open && (
        <div className="mt-6 rounded-2xl bg-slate-50 p-5">
          <p className="flex gap-2 text-sm text-slate-700">
            <Clock className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
            {r.email_status === "sent" ? `Menunggu ${r.buyer_name} menyetujui lewat email.` : "Email ke pembeli belum terkirim. Kirim ulang di bawah."}
          </p>
          {msg && <p className="mt-3 text-sm font-semibold text-red-600" role="alert">{msg}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" disabled={!!busy} onClick={() => act("resend", {}, () => setMsg("Email dikirim ulang. Tautan lama tidak berlaku lagi."))} className={`${btn.primary} disabled:opacity-60`}>
              {busy === "resend" && <Loader2 className="w-4 h-4 animate-spin" />} Kirim ulang email
            </button>
            <button type="button" disabled={!!busy} onClick={() => act("cancel", {})}
              className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60">
              Batalkan permintaan
            </button>
          </div>
        </div>
      )}

      {r.status === "approved" && r.transaction_id && (r.is_buyer || user.role === "agent") && (
        <button type="button" onClick={() => navigate(`/dashboard?menu=transaksi&tx=${r.transaction_id}`)} className={`${btn.primary} mt-6`}>Buka ruang transaksi</button>
      )}
      <p className="mt-8 text-[13px]"><Link to="/permintaan-booking" className="text-[#001DF3] font-semibold">Semua permintaan booking</Link></p>
    </Container>
  );
}

export default function BookingRequestPage() {
  const { id } = useParams();
  const { user, loading } = useAuth();
  if (loading) return <PageShell><Container className="py-14"><Loader2 className="w-6 h-6 animate-spin text-[#001DF3]" /></Container></PageShell>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`} replace />;
  return <PageShell>{id ? <RequestDetail id={id} user={user} /> : <RequestList user={user} />}</PageShell>;
}
