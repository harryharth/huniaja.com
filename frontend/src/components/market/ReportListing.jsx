import React, { useEffect, useRef, useState } from "react";
import { Flag, X, Loader2 } from "lucide-react";
import { userApi, errText } from "../../lib/market";
import { useAuth } from "../../context/AuthContext";

/* "Laporkan listing": anyone can tell Huniaja that a listing is sold, mispriced, wrong or fake.
   Reports go to POST /api/listing-reports and show up in the admin dashboard (menu Laporan listing). */

const REASONS = [
  ["sold", "Sudah terjual / tidak tersedia"],
  ["wrong_price", "Harga tidak sesuai"],
  ["wrong_info", "Informasi atau foto tidak sesuai"],
  ["fake", "Listing palsu atau penipuan"],
  ["duplicate", "Listing ganda"],
  ["other", "Lainnya"],
];

export default function ReportListing({ itemId, title }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState("");
  const firstRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => firstRef.current && firstRef.current.focus(), 30);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const send = async (e) => {
    e.preventDefault();
    setState("sending");
    try {
      await userApi.post("/listing-reports", { item_id: itemId, reason, note, email: user ? "" : email });
      setState("sent");
    } catch (err) {
      setState(errText(err, "Laporan belum terkirim. Coba lagi."));
    }
  };

  const close = () => {
    setOpen(false);
    if (state === "sent") {
      setReason("");
      setNote("");
      setState("");
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-slate-500 hover:text-red-600">
        <Flag className="w-4 h-4" aria-hidden="true" /> Laporkan listing
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] bg-[#101828]/45 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={close}>
          <div role="dialog" aria-modal="true" aria-labelledby="rep-title" className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-white p-5 md:p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="rep-title" className="text-[18px] font-semibold text-[#101828]">Laporkan listing</h2>
                <p className="mt-0.5 text-[13px] text-slate-500 line-clamp-1">{title}</p>
              </div>
              <button type="button" onClick={close} aria-label="Tutup" className="w-9 h-9 shrink-0 rounded-full border border-slate-200 inline-flex items-center justify-center"><X className="w-4 h-4" /></button>
            </div>
            {state === "sent" ? (
              <div className="mt-5">
                <p className="rounded-2xl bg-[#00B512]/10 text-[#065F0D] p-4 text-sm font-semibold">Laporan terkirim. Tim Huniaja akan memeriksa listing ini{user ? " dan memberi tahu hasilnya lewat notifikasi" : ""}.</p>
                <button type="button" onClick={close} className="mt-4 w-full h-11 rounded-xl bg-[#001DF3] text-white font-semibold">Tutup</button>
              </div>
            ) : (
              <form onSubmit={send} className="mt-4 space-y-3">
                <fieldset>
                  <legend className="text-[13px] font-semibold text-slate-700 mb-2">Apa masalahnya?</legend>
                  <div className="space-y-1.5">
                    {REASONS.map(([k, l], i) => (
                      <label key={k} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[14px] cursor-pointer ${reason === k ? "border-[#001DF3] bg-[#001DF3]/5" : "border-slate-200"}`}>
                        <input ref={i === 0 ? firstRef : undefined} type="radio" name="rep-reason" value={k} checked={reason === k} onChange={() => setReason(k)} className="accent-[#001DF3]" />
                        {l}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label htmlFor="rep-note" className="block text-[13px] font-semibold text-slate-700 mb-1">Keterangan {reason === "other" ? "(wajib)" : "(opsional)"}</label>
                  <textarea id="rep-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15" placeholder="Contoh: harga di lokasi Rp 1,2 M, bukan Rp 900 Jt" />
                </div>
                {!user && (
                  <div>
                    <label htmlFor="rep-email" className="block text-[13px] font-semibold text-slate-700 mb-1">Email Anda (opsional)</label>
                    <input id="rep-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15" />
                  </div>
                )}
                {state && state !== "sending" && <p role="alert" className="text-sm text-red-600">{state}</p>}
                <button type="submit" disabled={!reason || state === "sending" || (reason === "other" && note.trim().length < 10)} className="w-full h-11 rounded-xl bg-[#001DF3] text-white font-semibold disabled:opacity-50 inline-flex items-center justify-center gap-2">
                  {state === "sending" && <Loader2 className="w-4 h-4 animate-spin" />} Kirim laporan
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
