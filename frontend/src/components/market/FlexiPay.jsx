import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, ShieldCheck, X, Loader2, Receipt, LifeBuoy, ExternalLink, RefreshCw, Play } from "lucide-react";
import { Badge, Button, Empty, Field, Loading, Panel, PageHeader, TextArea, TextInput, Toggle, useNotify } from "../../pages/admin/dashboard/ui";
import { userApi, rupiah, fmtDate, fmtDateTime, errText, openProtected, UNIT_STATUS, TX_STATUS, PAY_STATUS } from "../../lib/market";

/* Huniaja Flexi-Pay tahap 1: cicilan DP langsung ke developer.
   Semua angka datang dari server (label siap tampil). Frontend tidak menghitung apa pun. */

export const FLEXI_PRINCIPLES = [
  "Huniaja bukan pemberi pinjaman dan tidak menerima atau menyimpan dana Anda.",
  "Semua pembayaran ditransfer langsung ke rekening resmi developer.",
  "Status lunas hanya muncul setelah pembayaran diverifikasi developer.",
];

export function FlexiPrinciples({ disclaimer, compact = false }) {
  return (
    <div className={`rounded-2xl bg-[#001DF3]/[0.05] border border-[#001DF3]/15 ${compact ? "p-3" : "p-4"} text-[12.5px] text-slate-700`}>
      <p className="flex items-center gap-1.5 font-bold text-[#101828]"><ShieldCheck className="w-4 h-4 text-[#001DF3]" /> Penting dibaca</p>
      <ul className="mt-1.5 space-y-1 list-disc pl-5">
        {FLEXI_PRINCIPLES.map((t) => <li key={t}>{t}</li>)}
      </ul>
      {disclaimer && <p className="mt-2 text-slate-500 whitespace-pre-line">{disclaimer}</p>}
    </div>
  );
}

const optLabel = (o) => (o && typeof o === "object" ? o.label || o.key || o.value : String(o));
const optKey = (o) => (o && typeof o === "object" ? o.key || o.value : o);
// settlements may come as ["kpr","cash"] with labels in a parallel array, or as [{key,label}].
const settlementOptions = (policy) => {
  const list = (policy && policy.settlements) || [];
  const labels = (policy && policy.settlement_labels) || [];
  return list.map((s, i) => ({ key: optKey(s), label: typeof s === "object" ? optLabel(s) : optLabel(labels[i] || s) }));
};
const feeText = (f) => f.amount_label || (f.amount != null ? rupiah(f.amount) : "");
const dateText = (d) => (d ? fmtDate(d) : "-");

function Row({ k, v, strong }) {
  if (v == null || v === "") return null;
  return (
    <div className="flex justify-between gap-3 py-2">
      <dt className="text-slate-500">{k}</dt>
      <dd className={`text-right tabular-nums ${strong ? "font-extrabold text-[#001DF3]" : "font-semibold text-[#101828]"}`}>{v}</dd>
    </div>
  );
}

function Schedule({ items, estimate }) {
  if (!items || !items.length) return null;
  return (
    <div className="mt-3">
      <p className="text-[13px] font-bold text-[#101828]">Jadwal pembayaran{estimate ? " (perkiraan)" : ""}</p>
      <div className="mt-1.5 rounded-2xl border border-slate-200 overflow-hidden">
        <table className="w-full text-[12.5px]">
          <thead className="bg-slate-50 text-slate-500">
            <tr><th className="text-left font-semibold px-3 py-2">Tagihan</th><th className="text-left font-semibold px-3 py-2">Jatuh tempo</th><th className="text-right font-semibold px-3 py-2">Jumlah</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((s, i) => {
              const ps = s.payment_status && PAY_STATUS[s.payment_status];
              return (
                <tr key={s.no || i} className={s.overdue ? "bg-red-50/60" : ""}>
                  <td className="px-3 py-2 text-slate-700">
                    {s.label || `Cicilan ${s.no || i + 1}`}
                    {(ps || s.overdue) && (
                      <span className="flex flex-wrap gap-1 mt-0.5">
                        {ps && <Badge tone={ps.tone}>{ps.label}</Badge>}
                        {s.overdue && <Badge tone="red">Terlambat</Badge>}
                      </span>
                    )}
                    {s.receipt_number && <span className="block text-[11px] text-slate-500">Kwitansi {s.receipt_number}</span>}
                  </td>
                  <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{dateText(s.due_date)}</td>
                  <td className="px-3 py-2 text-right font-semibold text-[#101828] tabular-nums whitespace-nowrap">{s.amount_label || "-"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {estimate && <p className="mt-1 text-[11.5px] text-slate-500">Tanggal pasti mengikuti rencana yang disetujui developer.</p>}
    </div>
  );
}

function SimResult({ r }) {
  if (!r) return null;
  return (
    <div className="mt-4">
      <div className="rounded-2xl hj-dark-panel text-white p-4">
        <p className="text-[12px] text-white/70">Cicilan DP per bulan</p>
        <p className="text-[26px] font-extrabold tabular-nums">{r.installment_amount_label || "-"}</p>
        <p className="text-[12px] text-white/70 mt-1">
          {r.tenor} kali bayar{r.last_installment_amount_label && r.last_installment_amount_label !== r.installment_amount_label ? `, cicilan terakhir ${r.last_installment_amount_label}` : ""}
        </p>
      </div>
      <dl className="mt-3 divide-y divide-slate-100 text-[13px]">
        <Row k="Harga unit" v={r.price_label} />
        <Row k="Booking fee" v={r.booking_fee_label && `${r.booking_fee_label}${r.booking_fee_treatment_label ? ` (${r.booking_fee_treatment_label})` : ""}`} />
        <Row k={`DP ${r.dp_pct != null ? r.dp_pct + "%" : ""}`} v={r.dp_amount_label} />
        <Row k="Total dicicil" v={r.dp_installments_total_label} />
        <Row k={`Sisa harga${r.settlement_label ? `, dilunasi ${String(r.settlement_label).toLowerCase()}` : ""}`} v={r.remaining_label} />
        <Row k="Perkiraan pembiayaan" v={r.estimated_financing_label} />
        {(r.extra_fees || []).map((f, i) => <Row key={i} k={f.label} v={feeText(f)} />)}
        <Row k="Total" v={r.total_label} strong />
      </dl>
      <Schedule items={r.schedule} estimate={r.schedule_is_estimate} />
    </div>
  );
}

function PolicyText({ policy }) {
  if (!policy) return null;
  const parts = [
    ["Ketentuan pembelian", policy.purchase_terms],
    ["Jika terlambat bayar", policy.late_policy],
    ["Jika batal", policy.cancellation_policy],
    ["Pengembalian dana (refund)", policy.refund_policy],
  ].filter(([, t]) => t);
  return (
    <div className="space-y-2 text-[12.5px] text-slate-700">
      {policy.due_day ? <p>Jatuh tempo setiap tanggal <b>{policy.due_day}</b>.</p> : null}
      {(policy.extra_fees || []).length > 0 && (
        <p>Biaya lain: {policy.extra_fees.map((f) => `${f.label}${feeText(f) ? ` ${feeText(f)}` : ""}`).join(", ")}.</p>
      )}
      {parts.map(([k, t]) => (
        <div key={k}><p className="font-bold text-[#101828]">{k}</p><p className="whitespace-pre-line">{t}</p></div>
      ))}
    </div>
  );
}

/* Kalkulator cicilan DP. Setiap perubahan dikirim ke server; hasilnya ditampilkan apa adanya. */
function Calculator({ unitId, policy, initial, settlementDefault }) {
  const settlements = settlementOptions(policy);
  const tenors = (policy && policy.tenors) || [];
  const min = Number(policy && policy.min_dp_pct) || 0;
  const max = Number(policy && policy.max_dp_pct) || min;
  const [dp, setDp] = useState(initial && initial.dp_pct != null ? initial.dp_pct : min);
  const [tenor, setTenor] = useState(initial && initial.tenor ? initial.tenor : tenors[0]);
  const [settlement, setSettlement] = useState(
    settlements.some((s) => s.key === settlementDefault) ? settlementDefault : settlements[0] && settlements[0].key
  );
  const [res, setRes] = useState(initial || null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const first = useRef(!!initial);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    let live = true;
    const t = setTimeout(async () => {
      setBusy(true);
      try {
        const { data } = await userApi.post(`/units/${unitId}/flexipay/simulate`, { dp_pct: Number(dp), tenor: Number(tenor), settlement });
        if (live) {
          setRes(data);
          setErr("");
        }
      } catch (e) {
        if (live) setErr(errText(e, "Simulasi gagal. Coba lagi."));
      } finally {
        if (live) setBusy(false);
      }
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [unitId, dp, tenor, settlement]);

  return (
    <div>
      <label className="block text-[13px] font-semibold text-slate-700">
        <span className="flex justify-between"><span>Uang muka (DP)</span><span className="text-[#001DF3] font-extrabold">{dp}%</span></span>
        <input type="range" min={min} max={max} step="1" value={dp} onChange={(e) => setDp(Number(e.target.value))} className="w-full mt-2 accent-[#001DF3]" aria-label="Persen DP" />
        <span className="flex justify-between text-[11px] text-slate-400"><span>{min}%</span><span>{max}%</span></span>
      </label>
      <div className="mt-3">
        <p className="text-[13px] font-semibold text-slate-700">Lama cicilan DP</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {tenors.map((t) => (
            <button key={t} type="button" onClick={() => setTenor(t)} aria-pressed={Number(tenor) === Number(t)}
              className={`h-9 px-3.5 rounded-full text-[13px] font-semibold border ${Number(tenor) === Number(t) ? "bg-[#001DF3] border-[#001DF3] text-white" : "bg-white border-slate-200 text-slate-600"}`}>
              {t} bulan
            </button>
          ))}
        </div>
      </div>
      {settlements.length > 0 && (
        <div className="mt-3">
          <p className="text-[13px] font-semibold text-slate-700">Sisa harga dilunasi dengan</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {settlements.map((s) => (
              <button key={s.key} type="button" onClick={() => setSettlement(s.key)} aria-pressed={settlement === s.key}
                className={`h-9 px-3.5 rounded-full text-[13px] font-semibold border ${settlement === s.key ? "bg-[#001DF3] border-[#001DF3] text-white" : "bg-white border-slate-200 text-slate-600"}`}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {busy && <p className="mt-3 text-[12px] text-slate-500 flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Menghitung di server...</p>}
      {err && <p className="mt-3 rounded-xl bg-red-50 text-red-700 p-3 text-[13px] font-semibold" role="alert">{err}</p>}
      <SimResult r={res} />
    </div>
  );
}

/* Halaman proyek: "Simulasi DP" per unit. */
export function FlexiPayDialog({ project, unit, onClose, onBook, onConsult }) {
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    userApi.get(`/units/${unit.id}/flexipay`)
      .then(({ data }) => live && setInfo(data))
      .catch((e) => live && setErr(errText(e, "Info cicilan DP belum bisa dimuat.")));
    return () => { live = false; };
  }, [unit.id]);
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const u = (info && info.unit) || {};
  const policy = info && info.policy;
  const bookable = info ? u.bookable !== false : unit.status === "available";
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Simulasi cicilan DP">
      <button type="button" aria-label="Tutup" onClick={onClose} className="absolute inset-0 bg-[#0A1033]/50 backdrop-blur-[2px]" />
      <div className="relative w-full sm:max-w-lg bg-white rounded-t-[28px] sm:rounded-[28px] p-6 md:p-7 max-h-[92vh] overflow-y-auto">
        <button type="button" onClick={onClose} aria-label="Tutup" className="absolute right-4 top-4 w-9 h-9 rounded-full hover:bg-slate-100 flex items-center justify-center"><X className="w-5 h-5" /></button>
        <p className="text-[13px] font-semibold text-slate-500">{(info && info.project && info.project.name) || project.name}</p>
        <h2 className="text-[22px] font-extrabold text-[#101828] pr-8">Simulasi DP unit {u.code || unit.code}</h2>
        <p className="mt-1 text-[#001DF3] font-extrabold text-lg tabular-nums">{u.price_label || unit.price_label}</p>

        {!info && !err && <Loading />}
        {err && <p className="mt-5 rounded-2xl bg-red-50 text-red-700 p-4 text-sm">{err}</p>}

        {info && (
          <>
            {(info.payment_options || []).length > 0 && (
              <div className="mt-4">
                <p className="text-[13px] font-semibold text-slate-700">Cara bayar yang tersedia</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {info.payment_options.map((o) => (
                    <span key={o.key} className={`h-8 px-3 inline-flex items-center rounded-full text-[12.5px] font-semibold ${o.available ? "bg-[#00B512]/10 text-[#007A0C]" : "bg-slate-100 text-slate-400 line-through"}`}>{o.label}</span>
                  ))}
                </div>
              </div>
            )}

            {info.available && policy ? (
              <div className="mt-5">
                <Calculator unitId={unit.id} policy={policy} initial={info.simulation} />
                {info.payee && info.payee.name && (
                  <p className="mt-4 text-[12.5px] text-slate-600">Pembayaran langsung ke rekening resmi <b className="text-[#101828]">{info.payee.name}</b>.{info.payee.note ? ` ${info.payee.note}` : ""}</p>
                )}
                <details className="mt-3 rounded-2xl border border-slate-200 p-3.5">
                  <summary className="cursor-pointer text-[13px] font-bold text-[#101828]">Ketentuan cicilan DP dari developer</summary>
                  <div className="mt-2"><PolicyText policy={policy} /></div>
                </details>
              </div>
            ) : (
              <p className="mt-5 rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
                Cicilan DP belum tersedia untuk unit ini.{info.reason ? ` ${info.reason}` : ""}
              </p>
            )}

            <div className="mt-4"><FlexiPrinciples disclaimer={info.disclaimer} compact /></div>
          </>
        )}

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {bookable && (
            <button type="button" onClick={onBook} className="h-11 rounded-full bg-[#001DF3] text-white text-sm font-bold hover:bg-[#0017C4]">Booking unit ini</button>
          )}
          <button type="button" onClick={onConsult} className={`h-11 rounded-full border border-slate-300 text-[#101828] text-sm font-bold hover:border-[#001DF3] ${bookable ? "" : "sm:col-span-2"}`}>Konsultasi pembelian</button>
        </div>
        <p className="mt-2 text-[11.5px] text-slate-500 text-center">Pembelian dimulai dengan booking. Pilihan cicilan DP diajukan di ruang transaksi setelah booking.</p>
      </div>
    </div>
  );
}

/* Ringkasan rencana (dipakai di ruang transaksi dan "Pembelian Saya"). Nilai yang disaring server (untuk mitra) tidak ditampilkan. */
export function PlanSummary({ plan }) {
  if (!plan) return null;
  const pct = Math.max(0, Math.min(100, Number(plan.dp_progress_pct) || 0));
  const nd = plan.next_due;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={{ active: "blue", completed: "green", proposed: "amber", rejected: "red", cancelled: "slate", withdrawn: "slate" }[plan.status] || "slate"}>{plan.status_label || plan.status}</Badge>
        {plan.overdue_count > 0 && <Badge tone="red">{plan.overdue_count} tagihan terlambat</Badge>}
      </div>
      <div className="mt-3">
        <div className="flex justify-between text-[12px] font-semibold text-slate-500"><span>DP terbayar (terverifikasi developer)</span><span>{pct}%</span></div>
        <div className="mt-1 h-2.5 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full bg-[#00B512] rounded-full" style={{ width: `${pct}%` }} />
        </div>
      </div>
      {(plan.dp_total_label || plan.dp_paid_label || plan.dp_remaining_label) && (
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[["Total DP", plan.dp_total_label], ["Sudah dibayar", plan.dp_paid_label], ["Sisa DP", plan.dp_remaining_label]].map(([k, v]) => (
            <div key={k} className="rounded-2xl bg-slate-50 p-2.5">
              <p className="text-[11px] text-slate-500">{k}</p>
              <p className="text-[13.5px] font-extrabold text-[#101828] tabular-nums">{v || "-"}</p>
            </div>
          ))}
        </div>
      )}
      {nd && (nd.amount_label || nd.due_date) && (
        <p className={`mt-3 rounded-2xl p-3 text-[13px] ${nd.overdue ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-900"}`}>
          Tagihan berikutnya: <b>{nd.label}</b>{nd.amount_label ? `, ${nd.amount_label}` : ""}, jatuh tempo {dateText(nd.due_date)}{nd.overdue ? " (terlambat)" : ""}.
        </p>
      )}
    </div>
  );
}

function PlanDetail({ plan }) {
  if (!plan) return null;
  const payee = plan.payee || {};
  const terms = plan.terms;
  return (
    <>
      <Schedule items={plan.schedule} />
      {(payee.bank_name || payee.account) && (
        <div className="mt-3 rounded-2xl border border-slate-200 p-3.5 text-[13px]">
          <p className="font-bold text-[#101828]">Transfer ke rekening resmi developer</p>
          <dl className="mt-1 divide-y divide-slate-100">
            <Row k="Developer" v={payee.name} />
            <Row k="Bank" v={payee.bank_name} />
            <Row k="Nomor rekening" v={payee.account} />
            <Row k="Atas nama" v={payee.holder} />
          </dl>
          <p className="mt-1 text-[12px] text-slate-500">Huniaja tidak pernah meminta transfer ke rekening lain.</p>
        </div>
      )}
      {terms && typeof terms === "object" && (
        <details className="mt-3 rounded-2xl border border-slate-200 p-3.5">
          <summary className="cursor-pointer text-[13px] font-bold text-[#101828]">Ketentuan yang disetujui{terms.version ? ` (versi ${terms.version})` : ""}</summary>
          <div className="mt-2"><PolicyText policy={terms} /></div>
        </details>
      )}
      <History items={plan.history} />
    </>
  );
}

function History({ items }) {
  if (!items || !items.length) return null;
  return (
    <div className="mt-3">
      <p className="text-[13px] font-bold text-[#101828]">Riwayat</p>
      <ol className="mt-1.5 space-y-1.5 border-l-2 border-slate-200 pl-3">
        {items.map((h, i) => (
          <li key={i} className="text-[12.5px]">
            <span className="font-semibold text-[#101828]">{h.label || h.action || h.status}</span>
            {(h.at || h.created_at) && <span className="text-slate-500"> · {fmtDateTime(h.at || h.created_at)}</span>}
            {(h.by_name || h.by) && <span className="text-slate-500"> · {h.by_name || h.by}</span>}
            {(h.note || h.reason) && <span className="block text-slate-600">{h.note || h.reason}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* Ruang transaksi, tab Pembayaran: panel "Cicilan DP". */
export function TxFlexiPayPanel({ tx, api, reload }) {
  const notify = useNotify();
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState("");
  const [form, setForm] = useState(null);
  const [agree, setAgree] = useState(false);
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/tx/${tx.id}/flexipay`);
      setD(data);
    } catch (e) {
      setD({ error: errText(e, "Info cicilan DP belum bisa dimuat.") });
    }
  }, [api, tx.id]);
  useEffect(() => { load(); }, [load]);

  if (!d) return null;
  if (d.error) return <Panel title="Cicilan DP"><p className="text-sm text-slate-500">{d.error}</p></Panel>;
  const { plan, offer = {}, past = [], can = {} } = d;
  if (!plan && !offer.available && !past.length) return null; // proyek tanpa cicilan DP: panel tidak perlu tampil

  const policy = offer.policy || {};
  const act = async (key, fn, ok) => {
    setBusy(key);
    setMsg("");
    try {
      await fn();
      notify(ok);
      setForm(null);
      setAgree(false);
      setReason("");
      await load();
      reload && reload();
    } catch (e) {
      if (e && e.response && e.response.status === 409) {
        setAgree(false);
        setMsg("Ketentuan dari developer baru saja diperbarui. Baca ulang ringkasan di bawah, lalu centang lagi.");
        await load();
      } else setMsg(errText(e));
    } finally {
      setBusy("");
    }
  };
  const tenors = policy.tenors || [];
  const startForm = () => setForm({ dp_pct: policy.min_dp_pct || 0, tenor: tenors[0] });

  return (
    <Panel title="Cicilan DP" desc="Bayar uang muka bertahap, langsung ke developer." actions={<CalendarClock className="w-5 h-5 text-[#001DF3]" />} className="mb-4">
      {plan ? (
        <>
          <PlanSummary plan={plan} />
          <PlanDetail plan={plan} />
          {can.decide && (
            <div className="mt-4 rounded-2xl border border-slate-200 p-3.5 space-y-2">
              <p className="text-[13px] font-bold text-[#101828]">Keputusan developer</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" loading={busy === "approve"} onClick={() => act("approve", () => api.post(`/tx/${tx.id}/flexipay/plan/decide`, { action: "approve" }), "Rencana cicilan DP disetujui. Tagihan dibuat otomatis.")}>Setujui rencana</Button>
              </div>
              <Field label="Atau tolak dengan alasan">
                <TextArea rows={2} value={reason} onChange={setReason} placeholder="Contoh: tenor terlalu panjang untuk unit ini" />
              </Field>
              <Button size="sm" variant="outline" disabled={reason.trim().length < 3} loading={busy === "reject"} onClick={() => act("reject", () => api.post(`/tx/${tx.id}/flexipay/plan/decide`, { action: "reject", reason }), "Rencana ditolak.")}>Tolak rencana</Button>
            </div>
          )}
          {can.withdraw && (
            <div className="mt-3">
              <Button size="sm" variant="ghost" loading={busy === "withdraw"} onClick={() => act("withdraw", () => api.post(`/tx/${tx.id}/flexipay/plan/withdraw`, {}), "Pengajuan ditarik.")}>Tarik pengajuan</Button>
            </div>
          )}
          <p className="mt-3 text-[12px] text-slate-500">Setiap cicilan muncul sebagai tagihan di daftar pembayaran di bawah. Unggah bukti transfer di sana. Kwitansi terbit setelah developer memverifikasi.</p>
        </>
      ) : offer.available ? (
        can.propose ? (
          form ? (
            <div className="space-y-3">
              <label className="block text-[13px] font-semibold text-slate-700">
                <span className="flex justify-between"><span>Uang muka (DP)</span><span className="text-[#001DF3] font-extrabold">{form.dp_pct}%</span></span>
                <input type="range" min={policy.min_dp_pct} max={policy.max_dp_pct} step="1" value={form.dp_pct} onChange={(e) => setForm({ ...form, dp_pct: Number(e.target.value) })} className="w-full mt-2 accent-[#001DF3]" aria-label="Persen DP" />
              </label>
              <div className="flex flex-wrap gap-1.5">
                {tenors.map((t) => (
                  <button key={t} type="button" onClick={() => setForm({ ...form, tenor: t })} aria-pressed={Number(form.tenor) === Number(t)}
                    className={`h-9 px-3.5 rounded-full text-[13px] font-semibold border ${Number(form.tenor) === Number(t) ? "bg-[#001DF3] border-[#001DF3] text-white" : "bg-white border-slate-200 text-slate-600"}`}>{t} bulan</button>
                ))}
              </div>
              {tx.unit_id && <PlanPreview unitId={tx.unit_id} dp={form.dp_pct} tenor={form.tenor} settlement={tx.type} policy={policy} />}
              <div className="rounded-2xl border border-slate-200 p-3.5 max-h-64 overflow-y-auto">
                <p className="text-[13px] font-bold text-[#101828] mb-2">Ringkasan perjanjian{policy.version ? ` (versi ${policy.version})` : ""}</p>
                <PolicyText policy={policy} />
              </div>
              <label className="flex items-start gap-2 text-[13px] text-slate-700 cursor-pointer">
                <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 w-4 h-4 accent-[#001DF3]" />
                <span>Saya sudah membaca ringkasan perjanjian, aturan keterlambatan, pembatalan, dan pengembalian dana di atas, dan setuju mengajukan rencana ini ke developer.</span>
              </label>
              {msg && <p className="rounded-xl bg-amber-50 text-amber-900 p-3 text-[13px] font-semibold" role="alert">{msg}</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={!agree} loading={busy === "propose"} onClick={() => act("propose", () => api.post(`/tx/${tx.id}/flexipay/plan`, { dp_pct: form.dp_pct, tenor: Number(form.tenor), accept_terms: true, policy_version: policy.version }), "Rencana cicilan DP dikirim ke developer.")}>Ajukan ke developer</Button>
                <Button size="sm" variant="ghost" onClick={() => { setForm(null); setMsg(""); }}>Batal</Button>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-sm text-slate-600">Developer proyek ini menerima cicilan DP{offer.price ? ` untuk harga ${offer.price.label || offer.price}` : ""}: DP {policy.min_dp_pct}–{policy.max_dp_pct}%, {tenors.join("/")} bulan.</p>
              <Button size="sm" className="mt-3" icon={CalendarClock} onClick={startForm}>Ajukan cicilan DP</Button>
            </div>
          )
        ) : (
          <p className="text-sm text-slate-600">Cicilan DP tersedia untuk transaksi ini. Pembeli yang mengajukan dari akunnya sendiri.</p>
        )
      ) : (
        <p className="text-sm text-slate-600">Cicilan DP tidak tersedia.{offer.reason ? ` ${offer.reason}` : ""}</p>
      )}
      {msg && !form && <p className="mt-3 rounded-xl bg-red-50 text-red-700 p-3 text-[13px] font-semibold" role="alert">{msg}</p>}
      {past.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-[13px] font-semibold text-slate-600">Pengajuan sebelumnya ({past.length})</summary>
          <ul className="mt-2 space-y-1.5 text-[12.5px]">
            {past.map((p, i) => (
              <li key={p.id || i} className="flex flex-wrap gap-2 items-center">
                <Badge>{p.status_label || p.status}</Badge>
                {p.calc && p.calc.tenor && <span className="text-slate-600">DP {p.calc.dp_pct}% · {p.calc.tenor} bulan</span>}
                {(p.decided_at || p.created_at) && <span className="text-slate-500">{fmtDateTime(p.decided_at || p.created_at)}</span>}
                {p.reject_reason && <span className="text-slate-600">· {p.reject_reason}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="mt-4"><FlexiPrinciples disclaimer={d.disclaimer} compact /></div>
    </Panel>
  );
}

function PlanPreview({ unitId, dp, tenor, settlement, policy }) {
  const keys = settlementOptions(policy).map((s) => s.key);
  const st = keys.includes(settlement) ? settlement : keys[0];
  const [r, setR] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      userApi.post(`/units/${unitId}/flexipay/simulate`, { dp_pct: Number(dp), tenor: Number(tenor), settlement: st })
        .then(({ data }) => { if (live) { setR(data); setErr(""); } })
        .catch((e) => live && setErr(errText(e, "")));
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [unitId, dp, tenor, st]);
  if (err) return <p className="text-[12.5px] text-red-600">{err}</p>;
  if (!r) return null;
  return <SimResult r={r} />;
}

/* Dashboard pembeli: "Pembelian Saya". */
export function MyPurchases() {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const notify = useNotify();
  useEffect(() => {
    userApi.get("/me/purchases").then(({ data }) => setList(data || [])).catch((e) => { setErr(errText(e)); setList([]); });
  }, []);
  const openReceipt = async (path) => {
    try {
      await openProtected(userApi, path);
    } catch (e) {
      notify(e.message, "error");
    }
  };
  return (
    <div>
      <PageHeader title="Pembelian Saya" desc="Semua properti yang Anda booking atau beli, lengkap dengan status DP dan tagihan." />
      {list === null ? <Loading /> : err ? (
        <Panel><p className="text-sm text-red-600">{err}</p></Panel>
      ) : list.length === 0 ? (
        <Panel><Empty title="Belum ada pembelian" desc="Setelah Anda booking unit, statusnya muncul di sini." action={<Link to="/proyek" className="text-[#001DF3] font-bold text-sm">Lihat proyek</Link>} /></Panel>
      ) : (
        <div className="space-y-4">
          {list.map((p) => {
            const us = UNIT_STATUS[p.unit_status];
            const ts = TX_STATUS[p.status];
            const ps = PAY_STATUS[p.payment_status];
            const plan = p.flexipay;
            return (
              <Panel key={p.code} title={`${p.project_name}, unit ${p.unit_code}`} desc={`Kode transaksi ${p.code}${p.booking_code ? ` · booking ${p.booking_code}` : ""}`}>
                <div className="flex flex-wrap gap-1.5">
                  {ts && <Badge tone={ts.tone}>{ts.label}</Badge>}
                  {p.stage && <Badge tone="blue">{p.stage}</Badge>}
                  {us && <Badge tone={us.tone}>Unit: {us.label}</Badge>}
                  {p.financing_status && <Badge>KPR: {p.financing_status}</Badge>}
                </div>
                <dl className="mt-3 divide-y divide-slate-100 text-[13px]">
                  <Row k="Harga" v={p.price_label} strong />
                  <Row k="Status pembayaran" v={ps ? ps.label : p.payment_status} />
                  <Row k="Sudah dibayar (terverifikasi)" v={p.paid_amount != null ? rupiah(p.paid_amount) : null} />
                  <Row k="Belum dibayar" v={p.outstanding != null ? rupiah(p.outstanding) : null} />
                </dl>
                {plan && (
                  <div className="mt-4 rounded-2xl border border-slate-200 p-3.5">
                    <p className="text-[14px] font-extrabold text-[#101828] mb-2">Cicilan DP</p>
                    <PlanSummary plan={plan} />
                    <Schedule items={plan.schedule} />
                    <History items={plan.history} />
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  {p.link && <Link to={p.link} className="h-9 px-3.5 rounded-full bg-[#001DF3] text-white text-[13px] font-bold inline-flex items-center gap-1.5"><ExternalLink className="w-4 h-4" /> Buka transaksi</Link>}
                  {p.link && <Link to={`${p.link}${p.link.includes("?") ? "&" : "?"}tab=bayar`} className="h-9 px-3.5 rounded-full border border-slate-300 text-[#101828] text-[13px] font-bold inline-flex items-center gap-1.5"><Receipt className="w-4 h-4" /> Tagihan & kwitansi</Link>}
                  {(plan && plan.schedule ? plan.schedule : []).filter((s) => s.receipt_url).map((s, i) => (
                    <Button key={i} size="sm" variant="outline" icon={Receipt} onClick={() => openReceipt(s.receipt_url.replace(/^\/api/, ""))}>Kwitansi {s.label}</Button>
                  ))}
                  {p.support_link && <Link to={p.support_link} className="h-9 px-3.5 rounded-full border border-slate-300 text-[#101828] text-[13px] font-bold inline-flex items-center gap-1.5"><LifeBuoy className="w-4 h-4" /> Bantuan</Link>}
                </div>
              </Panel>
            );
          })}
          <FlexiPrinciples />
        </div>
      )}
    </div>
  );
}

/* Laporan cicilan DP (developer dan admin). */
function ReportView({ r }) {
  if (!r) return null;
  const plans = r.plans || {};
  const stats = [
    ["Total booking", r.total_booking],
    ["Rencana diajukan", plans.proposed],
    ["Rencana berjalan", plans.active],
    ["Rencana lunas", plans.completed],
    ["Ditolak / batal", (plans.rejected || 0) + (plans.cancelled || 0)],
    ["Konversi", r.conversion_pct != null ? `${r.conversion_pct}%` : null],
    ["DP ditagihkan", r.dp_billed_label],
    ["DP diterima developer", r.dp_received_label],
    ["Sisa DP", r.dp_outstanding_label],
    ["Tagihan terlambat", r.overdue_count != null ? `${r.overdue_count}${r.overdue_amount_label ? ` · ${r.overdue_amount_label}` : ""}` : null],
    ["Unit dipesan", r.unit_reserved],
    ["Unit terjual", r.unit_sold],
    ["Total refund", r.refund_total_label],
  ].filter(([, v]) => v != null && v !== "");
  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-slate-50 p-3">
            <p className="text-[12px] text-slate-500">{k}</p>
            <p className="text-[17px] font-extrabold text-[#101828] tabular-nums">{v}</p>
          </div>
        ))}
      </div>
      {(r.overdue || []).length > 0 && (
        <div className="mt-4">
          <p className="text-[13px] font-bold text-[#101828]">Tagihan terlambat</p>
          <ul className="mt-1.5 divide-y divide-slate-100 rounded-2xl border border-slate-200 text-[12.5px]">
            {r.overdue.map((o, i) => (
              <li key={i} className="p-2.5 flex flex-wrap justify-between gap-2">
                <span className="text-[#101828] font-semibold">{[o.tx_code || o.code, o.project_name, o.unit_code && `unit ${o.unit_code}`, o.label].filter(Boolean).join(" · ")}</span>
                <span className="text-red-700 font-semibold">{[o.amount_label, o.due_date && `jatuh tempo ${dateText(o.due_date)}`, o.days_overdue != null && `${o.days_overdue} hari`].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const optionList = (raw) => (raw || []).map((o) => ({ key: optKey(o), label: optLabel(o) }));
const EMPTY_CFG = {
  enabled: false, booking_fee: "", booking_fee_treatment: "part_of_dp", min_dp_pct: 10, max_dp_pct: 30, tenors: [6, 12], due_day: 10,
  settlements: ["kpr"], late_policy: "", cancellation_policy: "", refund_policy: "", purchase_terms: "", agreement_doc_id: "", extra_fees: [],
};

/* Dashboard developer: "Cicilan DP" per proyek, laporan, dan saklar per unit. */
export function DevFlexiPay() {
  const notify = useNotify();
  const [projects, setProjects] = useState(null);
  const [pid, setPid] = useState("");
  const [d, setD] = useState(null);
  const [cfg, setCfg] = useState(EMPTY_CFG);
  const [tenorText, setTenorText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [report, setReport] = useState(null);

  useEffect(() => {
    userApi.get("/dev/projects").then(({ data }) => {
      const list = (data || []).filter((p) => p.offer_type !== "rent");
      setProjects(list);
      if (list[0]) setPid(list[0].id);
    }).catch((e) => { setProjects([]); setErr(errText(e)); });
  }, []);

  const load = useCallback(async () => {
    if (!pid) return;
    setD(null);
    try {
      const { data } = await userApi.get(`/dev/projects/${pid}/flexipay`);
      const c = { ...EMPTY_CFG, ...(data.config || data.policy || data.settings || data) };
      setD(data);
      setCfg({ ...c, booking_fee: c.booking_fee ?? "", agreement_doc_id: c.agreement_doc_id || "", extra_fees: c.extra_fees || [], tenors: c.tenors || [] });
      setTenorText((c.tenors || []).join(", "));
      setErr("");
    } catch (e) {
      setErr(errText(e));
    }
    userApi.get(`/dev/flexipay/report?project_id=${encodeURIComponent(pid)}`).then(({ data }) => setReport(data)).catch(() => setReport(null));
  }, [pid]);
  useEffect(() => { load(); }, [load]);

  const set = (k) => (v) => setCfg((c) => ({ ...c, [k]: v }));
  const treatments = optionList(d && d.treatments).length ? optionList(d.treatments) : [
    { key: "part_of_dp", label: "Bagian dari DP" }, { key: "part_of_price", label: "Mengurangi harga" }, { key: "separate", label: "Terpisah" },
  ];
  const settlementList = optionList(d && d.settlements).length ? optionList(d.settlements) : [{ key: "kpr", label: "KPR" }, { key: "cash", label: "Tunai" }];
  const toggleSettlement = (k) => setCfg((c) => ({ ...c, settlements: c.settlements.includes(k) ? c.settlements.filter((x) => x !== k) : [...c.settlements, k] }));

  const save = async () => {
    setBusy("save");
    setErr("");
    try {
      const tenors = tenorText.split(/[\s,;]+/).map(Number).filter((n) => n > 0);
      await userApi.put(`/dev/projects/${pid}/flexipay`, {
        enabled: !!cfg.enabled,
        booking_fee: Number(cfg.booking_fee) || 0,
        booking_fee_treatment: cfg.booking_fee_treatment,
        min_dp_pct: Number(cfg.min_dp_pct),
        max_dp_pct: Number(cfg.max_dp_pct),
        tenors,
        due_day: Number(cfg.due_day),
        settlements: cfg.settlements,
        late_policy: cfg.late_policy,
        cancellation_policy: cfg.cancellation_policy,
        refund_policy: cfg.refund_policy,
        purchase_terms: cfg.purchase_terms,
        agreement_doc_id: cfg.agreement_doc_id || null,
        extra_fees: (cfg.extra_fees || []).filter((f) => f.label).map((f) => ({ label: f.label, amount: Number(f.amount) || 0 })),
        change_note: note,
      });
      notify("Pengaturan cicilan DP disimpan sebagai versi baru.");
      setNote("");
      load();
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy("");
    }
  };
  const toggleUnit = async (u, enabled) => {
    setBusy(u.id);
    try {
      await userApi.put(`/dev/units/${u.id}/flexipay`, { enabled });
      setD((x) => ({ ...x, units: x.units.map((y) => (y.id === u.id ? { ...y, flexipay_enabled: enabled } : y)) }));
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };

  if (projects === null) return <Loading />;
  const policyShort = cfg.enabled && [cfg.late_policy, cfg.cancellation_policy, cfg.refund_policy].some((t) => (t || "").trim().length < 10);
  return (
    <div>
      <PageHeader title="Cicilan DP" desc="Atur cicilan uang muka per proyek. Pembeli membayar langsung ke rekening resmi Anda; Huniaja hanya mencatat dan mengingatkan." />
      {projects.length === 0 ? (
        <Panel><Empty title="Belum ada proyek" desc="Buat proyek di menu Proyek & unit dulu." /></Panel>
      ) : (
        <div className="space-y-4">
          <Panel>
            <Field label="Proyek">
              <select value={pid} onChange={(e) => setPid(e.target.value)} className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[14px]">
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          </Panel>

          {report && <Panel title="Laporan cicilan DP" actions={<Button size="sm" variant="ghost" icon={RefreshCw} onClick={load}>Muat ulang</Button>}><ReportView r={report} /></Panel>}

          {!d && !err ? <Loading /> : (
            <Panel title="Pengaturan Cicilan DP" desc="Perubahan berlaku untuk pengajuan baru. Rencana yang sudah disetujui tidak ikut berubah.">
              <div className="space-y-4">
                <Toggle checked={cfg.enabled} onChange={set("enabled")} label="Aktifkan cicilan DP untuk proyek ini" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="Booking fee (Rp)"><TextInput type="number" min="0" value={cfg.booking_fee} onChange={set("booking_fee")} /></Field>
                  <Field label="Booking fee diperlakukan sebagai">
                    <select value={cfg.booking_fee_treatment} onChange={(e) => set("booking_fee_treatment")(e.target.value)} className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[14px]">
                      {treatments.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                    </select>
                  </Field>
                  <Field label="DP minimum (%)"><TextInput type="number" min="0" max="100" value={cfg.min_dp_pct} onChange={set("min_dp_pct")} /></Field>
                  <Field label="DP maksimum (%)"><TextInput type="number" min="0" max="100" value={cfg.max_dp_pct} onChange={set("max_dp_pct")} /></Field>
                  <Field label="Pilihan lama cicilan (bulan)" hint="Pisahkan dengan koma, misalnya 6, 12, 18, 24"><TextInput value={tenorText} onChange={setTenorText} /></Field>
                  <Field label="Tanggal jatuh tempo tiap bulan (1–28)"><TextInput type="number" min="1" max="28" value={cfg.due_day} onChange={set("due_day")} /></Field>
                </div>
                <Field label="Sisa harga boleh dilunasi dengan">
                  <div className="flex flex-wrap gap-3">
                    {settlementList.map((s) => (
                      <label key={s.key} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
                        <input type="checkbox" checked={cfg.settlements.includes(s.key)} onChange={() => toggleSettlement(s.key)} className="w-4 h-4 accent-[#001DF3]" /> {s.label}
                      </label>
                    ))}
                  </div>
                </Field>
                <Field label="Aturan keterlambatan" hint="Wajib diisi (minimal 10 huruf) bila aktif."><TextArea value={cfg.late_policy} onChange={set("late_policy")} /></Field>
                <Field label="Aturan pembatalan" hint="Wajib diisi (minimal 10 huruf) bila aktif."><TextArea value={cfg.cancellation_policy} onChange={set("cancellation_policy")} /></Field>
                <Field label="Aturan pengembalian dana (refund)" hint="Wajib diisi (minimal 10 huruf) bila aktif."><TextArea value={cfg.refund_policy} onChange={set("refund_policy")} /></Field>
                <Field label="Ringkasan ketentuan pembelian"><TextArea rows={4} value={cfg.purchase_terms} onChange={set("purchase_terms")} /></Field>
                {(d && d.documents && d.documents.length > 0) && (
                  <Field label="Dokumen perjanjian (opsional)">
                    <select value={cfg.agreement_doc_id} onChange={(e) => set("agreement_doc_id")(e.target.value)} className="w-full h-11 rounded-xl border border-slate-300 bg-white px-3.5 text-[14px]">
                      <option value="">Tidak ada</option>
                      {d.documents.map((doc) => <option key={doc.id} value={doc.id}>{doc.name || doc.title || doc.filename || doc.id}</option>)}
                    </select>
                  </Field>
                )}
                <Field label="Biaya lain (opsional)">
                  <div className="space-y-2">
                    {(cfg.extra_fees || []).map((f, i) => (
                      <div key={i} className="flex gap-2">
                        <TextInput placeholder="Nama biaya" value={f.label} onChange={(v) => set("extra_fees")(cfg.extra_fees.map((x, j) => (j === i ? { ...x, label: v } : x)))} />
                        <TextInput type="number" min="0" placeholder="Rp" className="max-w-[160px]" value={f.amount} onChange={(v) => set("extra_fees")(cfg.extra_fees.map((x, j) => (j === i ? { ...x, amount: v } : x)))} />
                        <button type="button" aria-label="Hapus biaya" onClick={() => set("extra_fees")(cfg.extra_fees.filter((_, j) => j !== i))} className="w-11 h-11 shrink-0 rounded-full hover:bg-slate-100 flex items-center justify-center"><X className="w-4 h-4" /></button>
                      </div>
                    ))}
                    <Button size="sm" variant="ghost" onClick={() => set("extra_fees")([...(cfg.extra_fees || []), { label: "", amount: "" }])}>+ Tambah biaya</Button>
                  </div>
                </Field>
                <Field label="Catatan perubahan" hint="Tercatat di riwayat versi."><TextInput value={note} onChange={setNote} placeholder="Contoh: tambah tenor 24 bulan" /></Field>
                {policyShort && <p className="text-[13px] text-amber-800 bg-amber-50 rounded-xl p-3">Isi aturan keterlambatan, pembatalan, dan refund (masing-masing minimal 10 huruf) sebelum mengaktifkan.</p>}
                {err && <p className="text-[13px] text-red-700 bg-red-50 rounded-xl p-3 font-semibold" role="alert">{err}</p>}
                <Button loading={busy === "save"} onClick={save}>Simpan sebagai versi baru</Button>
              </div>
            </Panel>
          )}

          {d && (d.units || []).length > 0 && (
            <Panel title="Unit yang bisa dicicil DP-nya" desc="Matikan untuk unit tertentu bila perlu.">
              <ul className="divide-y divide-slate-100">
                {d.units.map((u) => (
                  <li key={u.id} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-[#101828]">Unit {u.code}</span>
                    {busy === u.id ? <Loader2 className="w-4 h-4 animate-spin text-slate-400" /> : <Toggle checked={u.flexipay_enabled !== false} onChange={(v) => toggleUnit(u, v)} label={u.flexipay_enabled !== false ? "Aktif" : "Mati"} />}
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {d && (d.history || []).length > 0 && (
            <Panel title="Riwayat versi ketentuan">
              <ul className="divide-y divide-slate-100 text-[13px]">
                {d.history.map((h, i) => (
                  <li key={h.version || i} className="py-2">
                    <span className="font-bold text-[#101828]">Versi {h.version}</span>
                    {(h.created_at || h.at) && <span className="text-slate-500"> · {fmtDateTime(h.created_at || h.at)}</span>}
                    {(h.by_name || h.by) && <span className="text-slate-500"> · {h.by_name || h.by}</span>}
                    {(h.change_note || h.note) && <span className="block text-slate-600">{h.change_note || h.note}</span>}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <FlexiPrinciples />
        </div>
      )}
    </div>
  );
}

/* Admin: laporan semua proyek dan pemeriksaan jatuh tempo manual. */
export function AdminFlexiPay({ api }) {
  const notify = useNotify();
  const [r, setR] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ran, setRan] = useState(null);
  const load = useCallback(() => {
    api.get("/admin/flexipay/report").then(({ data }) => { setR(data); setErr(""); }).catch((e) => setErr(errText(e)));
  }, [api]);
  useEffect(() => { load(); }, [load]);
  const run = async () => {
    if (!window.confirm("Jalankan pemeriksaan jatuh tempo dan pengingat cicilan DP sekarang?")) return;
    setBusy(true);
    try {
      const { data } = await api.post("/admin/flexipay/run", {});
      setRan(data);
      notify("Pemeriksaan cicilan DP selesai.");
      load();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <PageHeader title="Cicilan DP (Flexi-Pay)" desc="Pantauan semua rencana cicilan DP. Dana tidak melewati Huniaja." actions={<Button size="sm" icon={Play} loading={busy} onClick={run}>Jalankan pemeriksaan</Button>} />
      {err && <Panel><p className="text-sm text-red-600">{err}</p></Panel>}
      {!r && !err && <Loading />}
      {r && <Panel title="Ringkasan"><ReportView r={r.summary || r} /></Panel>}
      {r && Array.isArray(r.projects) && r.projects.length > 0 && (
        <div className="mt-4 space-y-3">
          {r.projects.map((p, i) => <Panel key={p.project_id || i} title={p.project_name || p.name}><ReportView r={p} /></Panel>)}
        </div>
      )}
      {ran && <p className="mt-4 text-[12.5px] text-slate-600">Hasil pemeriksaan terakhir: {Object.entries(ran).filter(([, v]) => typeof v !== "object").map(([k, v]) => `${k}: ${v}`).join(", ") || "selesai"}.</p>}
      <div className="mt-4"><FlexiPrinciples /></div>
    </div>
  );
}
