import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, CheckCircle2, Loader2, MessageCircle, X } from "lucide-react";
import { submitLead } from "../../lib/publicApi";
import { errText } from "../../lib/market";
import { useAuth } from "../../context/AuthContext";
import { WA_URL } from "../ChatWidget";

/* "Jadwalkan survei gratis": calon pembeli memilih tanggal & jam survei untuk satu listing.
   Tersimpan sebagai formulir "konsultasi" (POST /api/submissions/konsultasi, subject "Permintaan survei"),
   jadi langsung masuk menu Formulir masuk di dashboard admin dan riwayat di /akun. Tidak perlu API baru.
   Setelah terkirim, pembeli bisa lanjut chat WhatsApp dengan tim Huniaja (pesan sudah terisi). */

const SLOTS = [
  ["pagi", "Pagi (09.00–12.00)"],
  ["siang", "Siang (12.00–15.00)"],
  ["sore", "Sore (15.00–17.00)"],
];

// YYYY-MM-DD di waktu Jakarta, `plus` hari dari hari ini.
const dayJakarta = (plus = 0) => new Date(Date.now() + 7 * 3600e3 + plus * 864e5).toISOString().slice(0, 10);

const fmtDate = (iso) => {
  try {
    return new Date(`${iso}T00:00:00+07:00`).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  } catch (e) {
    return iso;
  }
};

const inputCls =
  "w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15";

export default function SurveyRequest({ item, priceLabel = "", className = "", children }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", date: "", slot: "", people: "1-2", note: "", consent: false });
  const [state, setState] = useState("");
  const firstRef = useRef(null);
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e && e.target ? (e.target.type === "checkbox" ? e.target.checked : e.target.value) : e }));

  useEffect(() => {
    if (!open) return undefined;
    setF((o) => ({ ...o, name: o.name || (user && user.name) || "", phone: o.phone || (user && (user.phone || user.whatsapp)) || "" }));
    const t = setTimeout(() => firstRef.current && firstRef.current.focus(), 30);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, user]);

  const minDate = dayJakarta(1);
  const maxDate = dayJakarta(60);
  const phoneOk = f.phone.replace(/\D/g, "").length >= 9;
  const ready = f.name.trim().length >= 2 && phoneOk && f.date >= minDate && f.date <= maxDate && f.slot && f.consent;
  const slotLabel = (SLOTS.find(([k]) => k === f.slot) || [])[1] || "";

  const send = async (e) => {
    e.preventDefault();
    if (!ready) return;
    setState("sending");
    try {
      await submitLead("konsultasi", {
        name: f.name.trim(),
        phone: f.phone.trim(),
        subject: "Permintaan survei",
        suhu: "HOT",
        property_title: item.title,
        property: item.title,
        location: item.location || "",
        price: priceLabel,
        survei: "Mau survei",
        tanggal_survei: `${fmtDate(f.date)} (${f.date})`,
        jam_survei: slotLabel,
        peserta: `${f.people} orang`,
        message: f.note.trim(),
        page: typeof window !== "undefined" ? window.location.pathname : "",
        persetujuan: "Setuju Kebijakan Privasi & data dibagikan ke developer/pemilik",
      });
      setState("sent");
    } catch (err) {
      setState(errText(err, "Permintaan belum terkirim. Coba lagi atau chat tim Huniaja."));
    }
  };

  const waText =
    `Halo tim Huniaja, saya ${f.name.trim() || "calon pembeli"}. Saya ingin survei ${item.title}` +
    `${item.location ? ` (${item.location})` : ""}` +
    `${f.date ? ` pada ${fmtDate(f.date)}` : ""}${slotLabel ? `, ${slotLabel.toLowerCase()}` : ""}. Mohon konfirmasinya.`;

  const close = () => {
    setOpen(false);
    if (state === "sent") {
      setF((o) => ({ ...o, date: "", slot: "", note: "" }));
      setState("");
    }
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children || (
          <>
            <CalendarCheck className="w-5 h-5" aria-hidden="true" /> Jadwalkan survei gratis
          </>
        )}
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] bg-[#0A1240]/50 flex items-end sm:items-center justify-center p-0 sm:p-4 text-[#0A1240] font-normal" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="survey-title"
            className="w-full sm:max-w-md max-h-[92vh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] bg-white p-5 md:p-6 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-block rounded-full bg-[#FFC928] text-[#0A1240] text-[11.5px] font-extrabold px-3 py-1">Survei gratis</span>
                <h2 id="survey-title" className="mt-2 text-[19px] font-extrabold tracking-[-0.02em] text-[#0A1240]">
                  Jadwalkan survei lokasi
                </h2>
                <p className="mt-0.5 text-[13px] text-slate-500 line-clamp-1">{item.title}{item.location ? ` · ${item.location}` : ""}</p>
              </div>
              <button type="button" onClick={close} aria-label="Tutup" className="w-9 h-9 shrink-0 rounded-full border border-slate-200 inline-flex items-center justify-center">
                <X className="w-4 h-4" />
              </button>
            </div>

            {state === "sent" ? (
              <div className="mt-5">
                <div className="rounded-2xl bg-[#19C24A]/10 p-4 flex gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#19C24A] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="text-sm text-[#0A1240]">
                    <p className="font-bold" role="status">Permintaan survei terkirim.</p>
                    <p className="mt-1 text-slate-600">
                      {fmtDate(f.date)}, {slotLabel.toLowerCase()}. Tim Huniaja akan menghubungi {f.phone} untuk konfirmasi jadwal dengan developer atau pemilik.
                    </p>
                  </div>
                </div>
                <a
                  href={WA_URL(waText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 w-full h-12 rounded-full bg-[#19C24A] text-white font-extrabold inline-flex items-center justify-center gap-2 hover:brightness-95"
                >
                  <MessageCircle className="w-5 h-5" aria-hidden="true" /> Lanjut chat tim Huniaja
                </a>
                {user ? (
                  <Link to="/akun" onClick={close} className="mt-2 w-full h-11 rounded-full bg-[#F5F7FC] text-[#001DF3] text-sm font-bold inline-flex items-center justify-center">
                    Lihat riwayat di akun saya
                  </Link>
                ) : (
                  <button type="button" onClick={close} className="mt-2 w-full h-11 rounded-full bg-[#F5F7FC] text-[#001DF3] text-sm font-bold">
                    Tutup
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={send} className="mt-4 space-y-3.5" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="sv-name" className="block text-[13px] font-semibold text-slate-700 mb-1">Nama</label>
                    <input id="sv-name" ref={firstRef} value={f.name} onChange={set("name")} maxLength={120} autoComplete="name" className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="sv-phone" className="block text-[13px] font-semibold text-slate-700 mb-1">Nomor WhatsApp</label>
                    <input id="sv-phone" type="tel" inputMode="tel" value={f.phone} onChange={set("phone")} maxLength={20} autoComplete="tel" placeholder="08…" className={inputCls} />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="sv-date" className="block text-[13px] font-semibold text-slate-700 mb-1">Tanggal survei</label>
                    <input id="sv-date" type="date" min={minDate} max={maxDate} value={f.date} onChange={set("date")} className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="sv-people" className="block text-[13px] font-semibold text-slate-700 mb-1">Jumlah yang ikut</label>
                    <select id="sv-people" value={f.people} onChange={set("people")} className={`${inputCls} bg-white`}>
                      <option value="1-2">1–2 orang</option>
                      <option value="3-4">3–4 orang</option>
                      <option value="5+">5 orang atau lebih</option>
                    </select>
                  </div>
                </div>
                <fieldset>
                  <legend className="text-[13px] font-semibold text-slate-700 mb-1.5">Jam</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {SLOTS.map(([k, l]) => (
                      <label
                        key={k}
                        className={`rounded-xl border px-2 py-2.5 text-center text-[12.5px] font-semibold cursor-pointer leading-tight ${
                          f.slot === k ? "border-[#001DF3] bg-[#001DF3]/5 text-[#001DF3]" : "border-slate-200 text-slate-700"
                        }`}
                      >
                        <input type="radio" name="sv-slot" value={k} checked={f.slot === k} onChange={() => set("slot")(k)} className="sr-only" />
                        {l.split(" (")[0]}
                        <span className="block text-[11px] font-normal text-slate-500">{l.split(" (")[1].replace(")", "")}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div>
                  <label htmlFor="sv-note" className="block text-[13px] font-semibold text-slate-700 mb-1">Catatan (opsional)</label>
                  <textarea id="sv-note" rows={2} maxLength={500} value={f.note} onChange={set("note")} placeholder="Mis. ingin lihat unit hook, atau tanya soal KPR" className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#001DF3] focus:ring-2 focus:ring-[#001DF3]/15" />
                </div>
                <label className="flex items-start gap-2.5 text-[12.5px] text-slate-600 leading-snug">
                  <input type="checkbox" checked={f.consent} onChange={set("consent")} className="mt-0.5 accent-[#001DF3]" />
                  <span>
                    Saya setuju data ini dipakai tim Huniaja untuk mengatur survei dan dibagikan ke developer/pemilik listing ini, sesuai{" "}
                    <Link to="/kebijakan-privasi" target="_blank" className="text-[#001DF3] font-semibold hover:underline">Kebijakan Privasi</Link>.
                  </span>
                </label>
                {f.phone && !phoneOk && <p className="text-[12.5px] text-red-600">Nomor WhatsApp minimal 9 angka.</p>}
                {state && state !== "sending" && <p role="alert" className="text-sm text-red-600">{state}</p>}
                <button
                  type="submit"
                  disabled={!ready || state === "sending"}
                  className="w-full h-12 rounded-full bg-[#001DF3] text-white font-extrabold disabled:opacity-50 inline-flex items-center justify-center gap-2"
                >
                  {state === "sending" && <Loader2 className="w-4 h-4 animate-spin" />} Kirim permintaan survei
                </button>
                <p className="text-[11.5px] text-slate-500 text-center">Gratis, tanpa kewajiban membeli. Jadwal dikonfirmasi tim Huniaja lewat WhatsApp.</p>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
