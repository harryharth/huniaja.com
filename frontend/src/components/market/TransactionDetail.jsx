import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft, Check, Circle, X as XIcon, FileText, Upload, Download, Receipt, CalendarClock, MessageSquare,
  ChevronRight, History, Send, Ban, Loader2, Pause, Play, Scale, ShieldCheck, CreditCard, RefreshCw, RotateCcw, ExternalLink, AlertTriangle,
} from "lucide-react";
import { Badge, Button, Field, Loading, Panel, Select, TextArea, TextInput, useNotify } from "../../pages/admin/dashboard/ui";
import {
  rupiah, fmtDateTime, fmtDate, errText, fileUrl, openProtected, uploadTo, TX_STATUS, PAY_STATUS, DOC_STATUS, COMMISSION_STATUS, ROLE_LABEL,
} from "../../lib/market";
import DangerDelete from "./DangerDelete";
import HjSelect from "../HjSelect";

/* Detail satu transaksi. Dipakai pembeli, agen, developer, dan admin: isi dan tombol mengikuti hak akses dari server. */

const DOC_ACTION = {
  uploaded: "diunggah", downloaded: "dibuka", viewed: "dilihat", verify: "diverifikasi", verified: "diverifikasi",
  reject: "ditolak", rejected: "ditolak",
};

const TABS = [
  ["ringkasan", "Ringkasan"],
  ["booking", "Booking & tugas"],
  ["bayar", "Pembayaran"],
  ["dokumen", "Dokumen"],
  ["jadwal", "Jadwal"],
  ["chat", "Pesan"],
];

const SUB_FIELDS = [
  ["financing_status", "KPR / pembiayaan"],
  ["legal_status", "Legalitas"],
  ["contract_status", "PPJB / akad / AJB"],
  ["handover_status", "Serah terima"],
];

function Timeline({ flow }) {
  return (
    <ol className="relative">
      {flow.map((s, i) => {
        const last = i === flow.length - 1;
        const icon =
          s.state === "done" ? (
            <span className="w-7 h-7 rounded-full bg-[#00B512] text-white flex items-center justify-center"><Check className="w-4 h-4" /></span>
          ) : s.state === "current" ? (
            <span className="w-7 h-7 rounded-full bg-[#001DF3] text-white flex items-center justify-center ring-4 ring-[#001DF3]/15"><Circle className="w-2.5 h-2.5 fill-white" /></span>
          ) : s.state === "cancelled" ? (
            <span className="w-7 h-7 rounded-full bg-red-100 text-red-600 flex items-center justify-center"><XIcon className="w-4 h-4" /></span>
          ) : (
            <span className="w-7 h-7 rounded-full border-2 border-slate-200 bg-white" />
          );
        return (
          <li key={s.key} className="relative flex gap-3 pb-4">
            {!last && <span className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${s.state === "done" ? "bg-[#00B512]" : "bg-slate-200"}`} aria-hidden />}
            <div className="relative shrink-0">{icon}</div>
            <div className="min-w-0 pt-0.5">
              <p className={`text-sm font-bold ${s.state === "todo" ? "text-slate-400" : "text-[#101828]"}`}>
                {s.label}
                {s.state === "current" && <span className="ml-2 text-[11px] font-bold text-[#001DF3]">Sekarang</span>}
              </p>
              <p className="text-[12px] text-slate-500">
                {s.at ? `${fmtDateTime(s.at)}${s.by ? `, ${s.by}` : ""}` : `Penanggung jawab: ${s.owner}`}
              </p>
              {s.note && s.state !== "todo" && <p className="text-[12px] text-slate-600 mt-0.5">{s.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Person({ label, p, extra }) {
  if (!p) return null;
  return (
    <div className="rounded-2xl border border-slate-200 p-3.5">
      <p className="text-[12px] text-slate-500">{label}</p>
      <p className="font-bold text-[#101828] truncate">{p.name || "-"}</p>
      {extra && <p className="text-[12px] text-slate-500 truncate">{extra}</p>}
      {p.phone && <a href={`https://wa.me/${p.phone.replace(/\D/g, "").replace(/^0/, "62")}`} target="_blank" rel="noopener noreferrer" className="text-[12px] font-semibold text-[#00B512]">WhatsApp {p.phone}</a>}
      {p.pending_account && <p className="text-[12px] text-amber-700">Belum punya akun Huniaja</p>}
    </div>
  );
}

/* ------------------------------ Ringkasan ------------------------------ */
function Overview({ tx, api, reload }) {
  const notify = useNotify();
  const [note, setNote] = useState("");
  const [to, setTo] = useState("");
  const [force, setForce] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cancel, setCancel] = useState(null);
  const admin = tx.my_role === "admin";
  const cur = tx.flow.findIndex((s) => s.key === tx.stage);
  const nextStage = tx.flow[cur + 1];

  const advance = async () => {
    setBusy(true);
    try {
      await api.post(`/tx/${tx.id}/advance`, { note, ...(admin && to ? { to, force } : {}) });
      setNote("");
      setTo("");
      notify("Tahap transaksi diperbarui. Semua pihak mendapat notifikasi.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const setSub = async (field, value) => {
    try {
      await api.patch(`/tx/${tx.id}/status`, { field, value });
      notify("Status diperbarui.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };

  const doCancel = async () => {
    try {
      await api.post(`/tx/${tx.id}/cancel`, { reason: cancel });
      notify("Transaksi dibatalkan dan unit kembali tersedia.");
      setCancel(null);
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.1fr] gap-4 items-start">
      <Panel title="Perjalanan transaksi" desc={`${tx.type_label}. Setiap perubahan tercatat permanen.`}>
        <Timeline flow={tx.flow} />
      </Panel>
      <div className="space-y-4">
        <Panel title="Status saat ini">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-[#F5F6FA] p-3">
              <p className="text-[12px] text-slate-500">Pembayaran</p>
              <p className="font-bold text-[#101828]">{tx.sub_labels[tx.payment_status] || tx.payment_status}</p>
              <p className="text-[12px] text-slate-500 tabular-nums">Sisa {rupiah(tx.outstanding)}</p>
            </div>
            {SUB_FIELDS.map(([f, label]) => (
              <div key={f} className="rounded-2xl bg-[#F5F6FA] p-3">
                <p className="text-[12px] text-slate-500">{label}</p>
                {tx.can.set_status ? (
                  <HjSelect
                    value={tx[f]}
                    onChange={(e) => setSub(f, e.target.value)}
                    optionIcon="flag" className="mt-0.5 w-full bg-transparent font-bold text-[#101828] text-sm outline-none cursor-pointer"
                    aria-label={`Ubah status ${label}`}
                  >
                    {tx.can.sub_status[f].map((v) => (
                      <option key={v} value={v}>{tx.sub_labels[v] || v}</option>
                    ))}
                  </HjSelect>
                ) : (
                  <p className="font-bold text-[#101828]">{tx.sub_labels[tx[f]] || tx[f]}</p>
                )}
                {f === "financing_status" && tx.financing_bank && <p className="text-[12px] text-slate-500">{tx.financing_bank}</p>}
              </div>
            ))}
          </div>
          {tx.can.advance && (
            <div className="mt-4 rounded-2xl border border-[#001DF3]/30 bg-[#001DF3]/[0.04] p-4 space-y-3">
              {admin ? (
                <Field label="Pindah ke tahap" hint="Admin bisa melompat atau mengoreksi tahap, wajib dengan catatan.">
                  <Select value={to || (nextStage && nextStage.key) || ""} onChange={setTo} options={tx.flow.map((s) => ({ value: s.key, label: s.label }))} />
                </Field>
              ) : (
                <p className="text-sm text-[#101828]">Tahap berikutnya: <b>{nextStage ? nextStage.label : "-"}</b></p>
              )}
              <TextArea rows={2} value={note} onChange={setNote} placeholder="Catatan untuk semua pihak (opsional)" />
              {admin && (
                <label className="flex items-center gap-2 text-[13px] text-slate-600">
                  <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} className="accent-[#001DF3]" /> Lewati pengecekan pembayaran/jadwal (wajib catatan)
                </label>
              )}
              <Button onClick={advance} loading={busy} icon={ChevronRight}>{admin && to ? "Pindahkan tahap" : "Lanjutkan tahap"}</Button>
            </div>
          )}
          {tx.status === "cancelled" && <p className="mt-4 rounded-2xl bg-red-50 text-red-700 p-3 text-sm">Dibatalkan: {tx.cancel_reason}</p>}
        </Panel>

        <Panel title="Pihak yang terlibat">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <Person label="Pembeli" p={tx.buyer} extra={tx.buyer_email} />
            <Person label="Agen" p={tx.agent} extra={tx.agent ? `${tx.agent.agent_code}${tx.agent.agency ? `, ${tx.agent.agency}` : ""}` : ""} />
            <Person label="Developer" p={tx.developer} extra={tx.developer && tx.developer.company_name} />
          </div>
          {!tx.agent && <p className="mt-2 text-[12px] text-slate-500">Transaksi ini tanpa agen.</p>}
        </Panel>

        <Panel title="Unit">
          <div className="flex gap-3">
            {tx.project && tx.project.image && <img src={fileUrl(tx.project.image)} alt="" className="w-24 h-16 rounded-xl object-cover bg-slate-100" />}
            <div className="min-w-0">
              <p className="font-bold text-[#101828]">{tx.project_name}, unit {tx.unit_code}</p>
              <p className="text-[13px] text-slate-500">{tx.project && tx.project.location}</p>
              {tx.unit && <p className="text-[13px] text-slate-500">{[tx.unit.lt && `LT ${tx.unit.lt} m²`, tx.unit.lb && `LB ${tx.unit.lb} m²`, tx.unit.kt && `${tx.unit.kt} KT`].filter(Boolean).join(" · ")}</p>}
              <p className="mt-1 font-extrabold text-[#001DF3] tabular-nums">{rupiah(tx.value)}</p>
            </div>
          </div>
        </Panel>

        {tx.commission && (
          <Panel title="Komisi agen">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-extrabold text-[#101828] tabular-nums">{rupiah(tx.commission.amount)}</p>
                <p className="text-[12px] text-slate-500">{tx.commission.agreement}</p>
              </div>
              <Badge tone={(COMMISSION_STATUS[tx.commission.status] || {}).tone}>{(COMMISSION_STATUS[tx.commission.status] || {}).label}</Badge>
            </div>
          </Panel>
        )}

        {tx.can.cancel && (
          <div className="text-right">
            {cancel === null ? (
              <Button variant="danger" size="sm" icon={Ban} onClick={() => setCancel("")}>Batalkan transaksi</Button>
            ) : (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 space-y-2 text-left">
                <TextArea rows={2} value={cancel} onChange={setCancel} placeholder="Alasan pembatalan (dibagikan ke semua pihak)" />
                <div className="flex gap-2 justify-end">
                  <Button variant="ghost" size="sm" onClick={() => setCancel(null)}>Tidak jadi</Button>
                  <Button variant="danger" size="sm" onClick={doCancel} disabled={cancel.trim().length < 3}>Ya, batalkan</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------ Pembayaran ------------------------------ */
function Payments({ tx, api, reload }) {
  const notify = useNotify();
  const feeAmount = (kind) => (kind === "booking_fee" && tx.project && tx.project.booking_fee ? String(tx.project.booking_fee) : "");
  const [bill, setBill] = useState(() => ({ kind: "booking_fee", amount: feeAmount("booking_fee"), due_date: "", description: "" }));
  const [busy, setBusy] = useState("");
  const [reject, setReject] = useState({});
  const fileRef = useRef(null);
  const [target, setTarget] = useState(null);

  const create = async () => {
    setBusy("bill");
    try {
      await api.post(`/tx/${tx.id}/payments`, bill);
      setBill({ kind: "dp", amount: "", due_date: "", description: "" });
      notify("Tagihan dibuat dan dikirim ke pembeli.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };

  const pickProof = (p) => {
    setTarget(p);
    if (fileRef.current) fileRef.current.click();
  };
  const sendProof = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f || !target) return;
    setBusy(target.id);
    try {
      await uploadTo(api, `/tx/${tx.id}/payments/${target.id}/proof`, f);
      notify("Bukti transfer terkirim. Status: menunggu verifikasi developer.");
      reload();
    } catch (err) {
      notify(errText(err), "error");
    } finally {
      setBusy("");
    }
  };

  const act = async (p, action) => {
    setBusy(p.id);
    try {
      await api.patch(`/tx/${tx.id}/payments/${p.id}`, { action, reason: reject[p.id] || "" });
      notify(action === "verify" ? "Pembayaran diverifikasi." : "Status pembayaran diperbarui.");
      setReject((r) => ({ ...r, [p.id]: undefined }));
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };

  const open = async (path) => {
    try {
      await openProtected(api, path);
    } catch (e) {
      notify(e.message, "error");
    }
  };

  // --- online payment (Midtrans) ---
  const fin = tx.finance || {};
  const gw = fin.gateway || {};
  const orders = fin.orders || [];
  const refunds = fin.refunds || [];
  const orderOf = (p) => orders.find((o) => o.payment_id === p.id);
  const idem = useRef({});

  const payOnline = async (p) => {
    // The tab is opened right away so the browser does not block it as a popup.
    const w = window.open("", "_blank");
    setBusy("pay" + p.id);
    try {
      idem.current[p.id] = idem.current[p.id] || `${p.id}-${Date.now()}`;
      const r = await api.post(`/tx/${tx.id}/payments/${p.id}/checkout`, {}, { headers: { "Idempotency-Key": idem.current[p.id] } });
      if (w) w.location.href = r.data.redirect_url;
      else window.location.href = r.data.redirect_url;
      notify("Halaman pembayaran Midtrans dibuka. Status lunas muncul otomatis setelah Midtrans mengonfirmasi.");
      reload();
    } catch (e) {
      if (w) w.close();
      idem.current[p.id] = undefined;
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };

  const checkOrder = async (o, quiet) => {
    setBusy("chk" + o.id);
    try {
      const r = await api.post(`/payment-orders/${o.id}/check`, {});
      if (!quiet) notify(r.data.status === "paid" ? "Pembayaran sudah diterima." : `Status: ${r.data.status_label}.`);
      if (r.data.changed || !quiet) reload();
    } catch (e) {
      if (!quiet) notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };

  // Coming back from the payment page: ask the gateway once about open orders.
  const checked = useRef(false);
  useEffect(() => {
    if (checked.current || tx.my_role === "agent") return;
    checked.current = true;
    orders.filter((o) => o.status === "pending").slice(0, 3).forEach((o) => checkOrder(o, true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- refunds ---
  const [rfForm, setRfForm] = useState(null); // { payment, amount, reason }
  const [rfNote, setRfNote] = useState({});
  const sendRefund = async () => {
    setBusy("rf");
    try {
      await api.post(`/tx/${tx.id}/payments/${rfForm.payment.id}/refunds`, { amount: rfForm.amount, reason: rfForm.reason });
      notify("Pengajuan refund terkirim. Developer akan memeriksanya.");
      setRfForm(null);
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const decideRefund = async (rf, action) => {
    setBusy(rf.id + action);
    try {
      const n = rfNote[rf.id] || "";
      await api.patch(`/tx/${tx.id}/refunds/${rf.id}`, { action, note: n, transfer_reference: n });
      notify("Refund diperbarui.");
      setRfNote((x) => ({ ...x, [rf.id]: "" }));
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const RF_TONE = { requested: "amber", approved: "blue", processing: "blue", completed: "green", rejected: "red", failed: "red" };
  const ORDER_TONE = { pending: "amber", paid: "green", expired: "slate", failed: "red", cancelled: "slate", refunded: "slate", partially_refunded: "amber", amount_mismatch: "red", created: "amber" };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[["Nilai transaksi", tx.value], ["Sudah terverifikasi", tx.paid_amount], ["Sisa", tx.outstanding]].map(([l, v]) => (
          <div key={l} className="bg-white rounded-[20px] border border-slate-200/80 p-4">
            <p className="text-[13px] text-slate-500">{l}</p>
            <p className="text-[22px] font-extrabold text-[#101828] tabular-nums">{rupiah(v)}</p>
          </div>
        ))}
      </div>
      {tx.my_role !== "agent" && (
        <div className="rounded-2xl bg-white border border-slate-200 p-4 text-sm text-[#101828] space-y-1.5">
          {gw.enabled ? (
            <p className="flex items-start gap-2">
              <CreditCard className="w-4 h-4 mt-0.5 text-[#001DF3] shrink-0" />
              <span>Bayar online lewat <b>Midtrans</b> (virtual account bank, QRIS, e-wallet). Status lunas berubah otomatis setelah Midtrans mengonfirmasi.
                {gw.sandbox && <b className="text-amber-700"> Mode uji coba (sandbox): tidak ada uang sungguhan.</b>}</span>
            </p>
          ) : (
            <p className="text-slate-500">Pembayaran online belum aktif. Bayar dengan transfer lalu unggah buktinya.</p>
          )}
          {tx.developer && tx.developer.bank && tx.developer.bank.account && (
            <p className="text-slate-600">
              Transfer manual ke rekening developer: <b>{tx.developer.bank.bank_name} {tx.developer.bank.account}</b> a.n. {tx.developer.bank.holder}. Huniaja tidak menerima atau menahan dana.
            </p>
          )}
        </div>
      )}
      <Panel title="Tagihan & pembayaran" desc="Status lunas hanya setelah dikonfirmasi Midtrans atau diverifikasi developer, bukan saat bukti diunggah.">
        {tx.payments.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada tagihan.</p>
        ) : (
          <ul className="divide-y divide-slate-100 -my-2">
            {tx.payments.map((p) => {
              const st = PAY_STATUS[p.status] || PAY_STATUS.pending;
              return (
                <li key={p.id} className="py-3 space-y-2">
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                    <div className="flex-1 min-w-[180px]">
                      <p className="font-bold text-[#101828]">{p.description}</p>
                      <p className="text-[12px] text-slate-500">Ref {p.reference} · {p.invoice_number}{p.due_date ? ` · jatuh tempo ${fmtDate(p.due_date)}` : ""}</p>
                      {p.reject_reason && <p className="text-[12px] text-red-600">Alasan: {p.reject_reason}</p>}
                    </div>
                    <p className="font-extrabold text-[#101828] tabular-nums">{rupiah(p.amount)}</p>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  {(() => {
                    const o = orderOf(p);
                    if (!o || tx.my_role === "agent") return null;
                    return (
                      <div className="rounded-xl bg-slate-50 px-3 py-2 text-[12px] text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>Pembayaran online {o.order_id}</span>
                        <Badge tone={ORDER_TONE[o.status] || "slate"}>{o.status_label}</Badge>
                        {o.payment_type && <span>lewat {o.payment_type.replace(/_/g, " ")}</span>}
                        {o.status === "pending" && <span>berlaku s/d {fmtDateTime(o.expires_at)}</span>}
                        {o.duplicate_payment && (
                          <span className="w-full flex items-center gap-1.5 text-red-600 font-semibold">
                            <AlertTriangle className="w-3.5 h-3.5" /> Dana masuk untuk tagihan yang sudah lunas/dibatalkan. Perlu dikembalikan.
                          </span>
                        )}
                      </div>
                    );
                  })()}
                  {p.refunded_amount > 0 && <p className="text-[12px] text-slate-500">Sudah dikembalikan (refund): {rupiah(p.refunded_amount)}</p>}
                  <div className="flex flex-wrap gap-2">
                    {tx.my_role !== "agent" && (
                      <Button size="sm" variant="outline" icon={Receipt} onClick={() => open(`/tx/${tx.id}/payments/${p.id}/invoice`)}>
                        {p.status === "verified" ? "Kwitansi" : "Invoice"}
                      </Button>
                    )}
                    {tx.can.pay && gw.enabled && ["pending", "rejected"].includes(p.status) && (() => {
                      const o = orderOf(p);
                      const live = o && o.status === "pending" && new Date(o.expires_at) > new Date();
                      return live ? (
                        <>
                          <Button size="sm" variant="green" icon={ExternalLink} onClick={() => window.open(o.redirect_url, "_blank", "noopener")}>Lanjutkan pembayaran</Button>
                          <Button size="sm" variant="outline" icon={RefreshCw} loading={busy === "chk" + o.id} onClick={() => checkOrder(o)}>Cek status</Button>
                        </>
                      ) : (
                        <Button size="sm" variant="green" icon={CreditCard} loading={busy === "pay" + p.id} onClick={() => payOnline(p)}>Bayar online</Button>
                      );
                    })()}
                    {p.proof_doc_id && (
                      <Button size="sm" variant="ghost" icon={FileText} onClick={() => open(`/tx/${tx.id}/documents/${p.proof_doc_id}/download`)}>Lihat bukti</Button>
                    )}
                    {tx.can.pay && ["pending", "rejected"].includes(p.status) && (
                      <Button size="sm" icon={Upload} loading={busy === p.id} onClick={() => pickProof(p)}>Unggah bukti transfer</Button>
                    )}
                    {tx.can.verify_payment && p.status === "submitted" && (
                      <>
                        <Button size="sm" variant="green" icon={Check} loading={busy === p.id} onClick={() => act(p, "verify")}>Verifikasi</Button>
                        {reject[p.id] === undefined ? (
                          <Button size="sm" variant="danger" onClick={() => setReject((r) => ({ ...r, [p.id]: "" }))}>Tolak</Button>
                        ) : (
                          <span className="flex gap-2 w-full sm:w-auto">
                            <TextInput value={reject[p.id]} onChange={(v) => setReject((r) => ({ ...r, [p.id]: v }))} placeholder="Alasan penolakan" className="h-9" />
                            <Button size="sm" variant="danger" disabled={!reject[p.id]} onClick={() => act(p, "reject")}>Kirim</Button>
                          </span>
                        )}
                      </>
                    )}
                    {tx.can.bill && p.status === "pending" && (
                      <Button size="sm" variant="ghost" onClick={() => act(p, "cancel")}>Batalkan tagihan</Button>
                    )}
                    {tx.can.refund_request && p.status === "verified" && (p.refunded_amount || 0) < p.amount && (
                      <Button size="sm" variant="ghost" icon={RotateCcw} onClick={() => setRfForm({ payment: p, amount: "", reason: "" })}>Ajukan refund</Button>
                    )}
                  </div>
                  {rfForm && rfForm.payment.id === p.id && (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                      <p className="text-[13px] font-bold text-[#101828]">Pengajuan refund untuk {p.reference}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <TextInput inputMode="numeric" value={rfForm.amount} onChange={(v) => setRfForm({ ...rfForm, amount: v.replace(/\D/g, "") })} placeholder={`Nominal, maks ${rupiah(p.amount - (p.refunded_amount || 0))}`} />
                        <div className="sm:col-span-2"><TextInput value={rfForm.reason} onChange={(v) => setRfForm({ ...rfForm, reason: v })} placeholder="Alasan refund (sesuai kontrak / kebijakan developer)" /></div>
                      </div>
                      <p className="text-[12px] text-slate-500">Refund harus disetujui developer. Pembayaran lewat kartu, QRIS, atau e-wallet dikembalikan lewat Midtrans; transfer bank dikembalikan developer dengan transfer.</p>
                      <div className="flex gap-2 justify-end">
                        <Button size="sm" variant="ghost" onClick={() => setRfForm(null)}>Batal</Button>
                        <Button size="sm" loading={busy === "rf"} disabled={!rfForm.amount || rfForm.reason.trim().length < 5} onClick={sendRefund}>Kirim pengajuan</Button>
                      </div>
                    </div>
                  )}
                  {p.history && p.history.length > 1 && (
                    <details className="text-[12px] text-slate-500">
                      <summary className="cursor-pointer">Riwayat</summary>
                      <ul className="mt-1 space-y-0.5">{p.history.map((h, i) => <li key={i}>{fmtDateTime(h.at)}: {h.action}{h.by ? ` oleh ${h.by}` : ""}{h.reason ? ` (${h.reason})` : ""}</li>)}</ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={sendProof} />
      </Panel>
      {refunds.length > 0 && (
        <Panel title="Refund" desc="Diajukan, disetujui developer, diproses, lalu dikonfirmasi. Semua langkah tercatat.">
          <ul className="divide-y divide-slate-100 -my-2">
            {refunds.map((rf) => {
              const staff = tx.can.refund_decide;
              const mine = !staff && ["requested"].includes(rf.status);
              return (
                <li key={rf.id} className="py-3 space-y-2">
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                    <div className="flex-1 min-w-[180px]">
                      <p className="font-bold text-[#101828]">{rf.reference}: {rf.reason}</p>
                      <p className="text-[12px] text-slate-500">
                        Untuk {rf.payment_reference} · {rf.method === "gateway" ? "dikembalikan lewat Midtrans" : "dikembalikan dengan transfer"}
                        {rf.transfer_reference ? ` · ref ${rf.transfer_reference}` : ""}
                      </p>
                    </div>
                    <p className="font-extrabold text-[#101828] tabular-nums">{rupiah(rf.amount)}</p>
                    <Badge tone={RF_TONE[rf.status] || "slate"}>{rf.status_label}</Badge>
                  </div>
                  {staff && ["requested", "approved", "processing"].includes(rf.status) && (
                    <div className="flex flex-wrap gap-2 items-center">
                      <div className="flex-1 min-w-[200px]">
                        <TextInput value={rfNote[rf.id] || ""} onChange={(v) => setRfNote((x) => ({ ...x, [rf.id]: v }))}
                          placeholder={rf.status === "processing" ? "Nomor referensi transfer pengembalian" : "Catatan / dasar keputusan"} className="h-9" />
                      </div>
                      {rf.status === "requested" && <Button size="sm" variant="green" loading={busy === rf.id + "approve"} onClick={() => decideRefund(rf, "approve")}>Setujui</Button>}
                      {rf.status === "approved" && <Button size="sm" loading={busy === rf.id + "process"} onClick={() => decideRefund(rf, "process")}>{rf.method === "gateway" ? "Proses lewat Midtrans" : "Tandai sedang ditransfer"}</Button>}
                      {rf.status === "processing" && <Button size="sm" variant="green" loading={busy === rf.id + "confirm"} disabled={!rfNote[rf.id]} onClick={() => decideRefund(rf, "confirm")}>Dana sudah dikembalikan</Button>}
                      {["requested", "approved"].includes(rf.status) && <Button size="sm" variant="danger" disabled={!rfNote[rf.id]} onClick={() => decideRefund(rf, "reject")}>Tolak</Button>}
                    </div>
                  )}
                  {mine && <Button size="sm" variant="ghost" onClick={() => decideRefund(rf, "cancel")}>Batalkan pengajuan</Button>}
                  {rf.last_error && <p className="text-[12px] text-red-600">{rf.last_error}</p>}
                  <details className="text-[12px] text-slate-500">
                    <summary className="cursor-pointer">Riwayat</summary>
                    <ul className="mt-1 space-y-0.5">{(rf.history || []).map((h, i) => <li key={i}>{fmtDateTime(h.at)}: {h.action}{h.by ? ` oleh ${h.by}` : ""}{h.note ? ` (${h.note})` : ""}</li>)}</ul>
                  </details>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
      {tx.can.bill && (
        <Panel title="Buat tagihan" desc="Pembeli mendapat notifikasi dan invoice digital.">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <Field label="Jenis">
              <Select value={bill.kind} onChange={(v) => setBill({ ...bill, kind: v, amount: feeAmount(v) || (bill.kind === "booking_fee" ? "" : bill.amount) })} options={[
                { value: "booking_fee", label: "Booking fee" }, { value: "dp", label: "Uang muka (DP)" }, { value: "dp_installment", label: "Cicilan DP" },
                { value: "final", label: "Pelunasan" }, { value: "other", label: "Biaya lainnya" },
              ]} />
            </Field>
            <Field label="Nominal (Rp)"><TextInput inputMode="numeric" value={bill.amount} onChange={(v) => setBill({ ...bill, amount: v.replace(/\D/g, "") })} /></Field>
            <Field label="Jatuh tempo"><TextInput type="date" value={bill.due_date} onChange={(v) => setBill({ ...bill, due_date: v })} /></Field>
            <Field label="Keterangan"><TextInput value={bill.description} onChange={(v) => setBill({ ...bill, description: v })} placeholder="Opsional" /></Field>
          </div>
          <Button className="mt-4" onClick={create} loading={busy === "bill"} disabled={!bill.amount}>Buat tagihan</Button>
        </Panel>
      )}
    </div>
  );
}

/* ------------------------------ Dokumen ------------------------------ */
function Documents({ tx, api, reload }) {
  const notify = useNotify();
  const [cat, setCat] = useState(tx.can.doc_categories[0] ? tx.can.doc_categories[0].key : "");
  const [busy, setBusy] = useState("");
  const [reject, setReject] = useState({});
  const [hist, setHist] = useState(null);
  const fileRef = useRef(null);

  const upload = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setBusy("up");
    try {
      await uploadTo(api, `/tx/${tx.id}/documents?category=${encodeURIComponent(cat)}`, f);
      notify("Dokumen diunggah.");
      reload();
    } catch (err) {
      notify(errText(err), "error");
    } finally {
      setBusy("");
    }
  };
  const act = async (d, action) => {
    setBusy(d.id);
    try {
      await api.patch(`/tx/${tx.id}/documents/${d.id}`, { action, reason: reject[d.id] || "" });
      notify(action === "verify" ? "Dokumen diverifikasi." : "Dokumen ditolak, pengunggah mendapat notifikasi.");
      setReject((r) => ({ ...r, [d.id]: undefined }));
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const open = async (d, v) => {
    try {
      await openProtected(api, `/tx/${tx.id}/documents/${d.id}/download${v ? `?v=${v}` : ""}`);
    } catch (e) {
      notify(e.message, "error");
    }
  };
  const showHistory = async (d) => {
    try {
      const { data } = await api.get(`/tx/${tx.id}/documents/${d.id}/versions`);
      setHist({ doc: d, ...data });
    } catch (e) {
      notify(errText(e), "error");
    }
  };

  return (
    <div className="space-y-4">
      <Panel title="Dokumen transaksi" desc="Dokumen pribadi (KTP, KK, NPWP, dokumen KPR) hanya bisa dilihat pembeli, developer, dan admin.">
        {tx.documents.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada dokumen.</p>
        ) : (
          <ul className="divide-y divide-slate-100 -my-2">
            {tx.documents.map((d) => {
              const st = DOC_STATUS[d.status] || DOC_STATUS.uploaded;
              return (
                <li key={d.id} className="py-3 space-y-2">
                  <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                    <FileText className="w-5 h-5 text-[#001DF3] mt-0.5" />
                    <div className="flex-1 min-w-[180px]">
                      <p className="font-bold text-[#101828]">{d.category_label} <span className="text-[12px] font-semibold text-slate-400">v{d.current_version}</span></p>
                      <p className="text-[12px] text-slate-500">{d.filename} · {d.uploaded_by} ({ROLE_LABEL[d.uploaded_by_role] || d.uploaded_by_role}) · {fmtDateTime(d.updated_at)}</p>
                      {d.reject_reason && <p className="text-[12px] text-red-600">Ditolak: {d.reject_reason}</p>}
                    </div>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-2 pl-8">
                    <Button size="sm" variant="outline" icon={Download} onClick={() => open(d)}>Buka</Button>
                    <Button size="sm" variant="ghost" icon={History} onClick={() => showHistory(d)}>Versi & akses</Button>
                    {tx.can.verify_doc && d.status === "uploaded" && (
                      <>
                        <Button size="sm" variant="green" icon={Check} loading={busy === d.id} onClick={() => act(d, "verify")}>Verifikasi</Button>
                        {reject[d.id] === undefined ? (
                          <Button size="sm" variant="danger" onClick={() => setReject((r) => ({ ...r, [d.id]: "" }))}>Tolak</Button>
                        ) : (
                          <span className="flex gap-2 w-full sm:w-auto">
                            <TextInput value={reject[d.id]} onChange={(v) => setReject((r) => ({ ...r, [d.id]: v }))} placeholder="Alasan penolakan" className="h-9" />
                            <Button size="sm" variant="danger" disabled={!reject[d.id]} onClick={() => act(d, "reject")}>Kirim</Button>
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      {tx.can.upload_doc && (
        <Panel title="Unggah dokumen" desc="PDF, JPG, PNG, atau WebP, maksimal 8 MB. Unggah ulang di jenis yang sama menjadi versi baru.">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
            <Field label="Jenis dokumen" className="sm:w-72">
              <Select value={cat} onChange={setCat} options={tx.can.doc_categories.map((c) => ({ value: c.key, label: c.label }))} />
            </Field>
            <Button icon={Upload} loading={busy === "up"} onClick={() => fileRef.current && fileRef.current.click()}>Pilih file</Button>
          </div>
          <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={upload} />
          <p className="mt-3 text-[12px] text-slate-500">Tanda tangan elektronik resmi belum terhubung. Dokumen yang ditandatangani di notaris/PPAT diunggah sebagai hasil pindaian.</p>
        </Panel>
      )}
      {hist && (
        <Panel title={`Riwayat ${hist.doc.category_label}`} actions={<Button size="sm" variant="ghost" onClick={() => setHist(null)}>Tutup</Button>}>
          <h3 className="text-sm font-bold text-[#101828]">Versi</h3>
          <ul className="mt-2 space-y-1.5 text-sm">
            {hist.versions.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">v{v.version}</span>
                <span className="text-slate-500">{v.filename}, {v.uploaded_by}, {fmtDateTime(v.at)}</span>
                <button type="button" className="text-[#001DF3] font-semibold" onClick={() => open(hist.doc, v.version)}>Buka</button>
              </li>
            ))}
          </ul>
          {hist.access.length > 0 && (
            <>
              <h3 className="mt-4 text-sm font-bold text-[#101828]">Riwayat akses</h3>
              <ul className="mt-2 space-y-1 text-[12px] text-slate-600 max-h-48 overflow-y-auto">
                {hist.access.map((l, i) => (
                  <li key={i}>{fmtDateTime(l.at)}: {DOC_ACTION[l.action.replace("document.", "")] || l.action.replace("document.", "")} oleh {l.by} ({ROLE_LABEL[l.role] || l.role})</li>
                ))}
              </ul>
            </>
          )}
        </Panel>
      )}
    </div>
  );
}

/* ------------------------------ Jadwal ------------------------------ */
function Schedule({ tx, api, reload }) {
  const notify = useNotify();
  const [f, setF] = useState({ kind: "akad", at: "", place: "", notary: "", note: "" });
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try {
      await api.post(`/tx/${tx.id}/appointments`, { ...f, at: f.at ? new Date(f.at).toISOString() : "" });
      setF({ kind: "akad", at: "", place: "", notary: "", note: "" });
      notify("Jadwal dibuat. Semua pihak mendapat notifikasi.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const mark = async (a, status) => {
    try {
      await api.patch(`/tx/${tx.id}/appointments/${a.id}`, { status });
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  return (
    <div className="space-y-4">
      <Panel title="Jadwal" desc="Survei, akad, pertemuan notaris, dan serah terima.">
        {tx.appointments.length === 0 ? (
          <p className="text-sm text-slate-500">Belum ada jadwal.</p>
        ) : (
          <ul className="divide-y divide-slate-100 -my-2">
            {tx.appointments.map((a) => (
              <li key={a.id} className="py-3 flex flex-wrap items-start gap-3">
                <CalendarClock className="w-5 h-5 text-[#001DF3] mt-0.5" />
                <div className="flex-1 min-w-[180px]">
                  <p className="font-bold text-[#101828]">{a.kind_label}: {fmtDateTime(a.at)}</p>
                  <p className="text-[13px] text-slate-500">{[a.place, a.notary && `Notaris/PPAT ${a.notary}`, a.note].filter(Boolean).join(" · ")}</p>
                </div>
                <Badge tone={a.status === "done" ? "green" : a.status === "cancelled" ? "red" : "blue"}>{{ scheduled: "Terjadwal", done: "Selesai", cancelled: "Batal" }[a.status]}</Badge>
                {tx.can.schedule && a.status === "scheduled" && (
                  <span className="flex gap-1">
                    <Button size="sm" variant="outline" onClick={() => mark(a, "done")}>Selesai</Button>
                    <Button size="sm" variant="ghost" onClick={() => mark(a, "cancelled")}>Batal</Button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {tx.can.schedule && (
        <Panel title="Buat jadwal">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Jenis">
              <Select value={f.kind} onChange={(v) => setF({ ...f, kind: v })} options={[
                { value: "survey", label: "Survei lokasi" }, { value: "akad", label: "Akad" }, { value: "notary", label: "Pertemuan notaris" },
                { value: "handover", label: "Serah terima" }, { value: "other", label: "Lainnya" },
              ]} />
            </Field>
            <Field label="Tanggal & jam"><TextInput type="datetime-local" value={f.at} onChange={(v) => setF({ ...f, at: v })} /></Field>
            <Field label="Tempat"><TextInput value={f.place} onChange={(v) => setF({ ...f, place: v })} /></Field>
            <Field label="Notaris / PPAT"><TextInput value={f.notary} onChange={(v) => setF({ ...f, notary: v })} placeholder="Opsional" /></Field>
          </div>
          <Button className="mt-4" onClick={create} loading={busy} disabled={!f.at}>Simpan jadwal</Button>
        </Panel>
      )}
    </div>
  );
}

/* ------------------------------ Pesan ------------------------------ */
function Chat({ tx, api }) {
  const notify = useNotify();
  const channels = tx.can.channels;
  const [ch, setCh] = useState(channels[0] ? channels[0].key : "all");
  const [list, setList] = useState(null);
  const [text, setText] = useState("");
  const [attach, setAttach] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/tx/${tx.id}/messages?channel=${ch}`);
      setList(data);
    } catch (e) {
      setList([]);
    }
  }, [api, tx.id, ch]);

  useEffect(() => {
    setList(null);
    load();
    const t = setInterval(() => !document.hidden && load(), 8000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => {
    if (end.current) end.current.scrollIntoView({ block: "nearest" });
  }, [list]);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim() && !attach) return;
    setBusy(true);
    try {
      await api.post(`/tx/${tx.id}/messages`, { channel: ch, body: text, document_id: attach });
      setText("");
      setAttach("");
      load();
    } catch (err) {
      notify(errText(err), "error");
    } finally {
      setBusy(false);
    }
  };
  const docName = (id) => (tx.documents.find((d) => d.id === id) || {}).category_label || "Dokumen";

  return (
    <Panel title="Pesan transaksi" desc="Setiap percakapan hanya terlihat oleh pihak di dalamnya (dan admin). Riwayat tersimpan.">
      <div className="flex gap-1.5 overflow-x-auto pb-2 -mx-1 px-1">
        {channels.map((c) => (
          <button key={c.key} type="button" onClick={() => setCh(c.key)} className={`shrink-0 h-9 px-3.5 rounded-full text-[13px] font-semibold transition ${ch === c.key ? "bg-[#101828] text-white" : "bg-[#F5F6FA] text-slate-600 hover:bg-slate-200"}`}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="mt-2 h-80 overflow-y-auto rounded-2xl bg-[#F5F6FA] p-3 space-y-2">
        {list === null ? (
          <div className="h-full flex items-center justify-center text-slate-400"><Loader2 className="w-5 h-5 animate-spin" /></div>
        ) : list.length === 0 ? (
          <p className="h-full flex items-center justify-center text-sm text-slate-500">Belum ada pesan di percakapan ini.</p>
        ) : (
          list.map((m) => {
            const mine = m.sender_role === tx.my_role;
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 ${mine ? "bg-[#001DF3] text-white" : "bg-white text-[#101828] border border-slate-200"}`}>
                  <p className={`text-[11px] font-bold ${mine ? "text-white/75" : "text-slate-500"}`}>{m.sender_name} · {ROLE_LABEL[m.sender_role] || m.sender_role}</p>
                  {m.body && <p className="text-sm whitespace-pre-line break-words">{m.body}</p>}
                  {m.document_id && <p className={`text-[12px] font-semibold ${mine ? "text-white" : "text-[#001DF3]"}`}>📎 {docName(m.document_id)}</p>}
                  <p className={`text-[10px] mt-0.5 ${mine ? "text-white/60" : "text-slate-400"}`}>{fmtDateTime(m.at)}</p>
                </div>
              </div>
            );
          })
        )}
        <div ref={end} />
      </div>
      {tx.status !== "cancelled" && (
        <form onSubmit={send} className="mt-3 flex flex-col sm:flex-row gap-2">
          <TextInput value={text} onChange={setText} placeholder="Tulis pesan..." className="flex-1" />
          {tx.documents.length > 0 && (
            <HjSelect value={attach} onChange={(e) => setAttach(e.target.value)} icon="attach_file" className="h-11 rounded-xl border border-slate-300 px-3 text-sm sm:w-44" aria-label="Lampirkan dokumen">
              <option value="">Tanpa lampiran</option>
              {tx.documents.map((d) => <option key={d.id} value={d.id}>{d.category_label}</option>)}
            </HjSelect>
          )}
          <Button type="submit" icon={Send} loading={busy}>Kirim</Button>
        </form>
      )}
    </Panel>
  );
}

/* ------------------------- Booking, atribusi, tugas ------------------------- */
const BOOKING_TONE = { requested: "amber", confirmed: "green", rejected: "red", expired: "slate", cancelled: "red" };
const DISPUTE_TONE = { open: "red", resolved: "green", rejected: "slate", withdrawn: "slate" };
const NOTE_VIS = { all: "Semua pihak", internal: "Developer & admin", private: "Hanya saya" };

function Row({ k, v }) {
  return (
    <div className="flex justify-between gap-3 py-2.5 text-sm">
      <dt className="text-slate-500">{k}</dt>
      <dd className="font-semibold text-[#101828] text-right">{v}</dd>
    </div>
  );
}

function Room({ tx, api, reload }) {
  const notify = useNotify();
  const [busy, setBusy] = useState("");
  const [ask, setAsk] = useState(null); // { kind: reject|hold, text }
  const [dsp, setDsp] = useState(null);
  const [decide, setDecide] = useState({});
  const [task, setTask] = useState(null);
  const [note, setNote] = useState({ body: "", visibility: "all" });
  const role = tx.my_role;
  const staff = role === "admin" || role === "developer";
  const bk = tx.booking;
  const at = tx.attribution;
  // Older API versions do not send these lists yet.
  const disputes = tx.disputes || [];
  const tasks = tx.tasks || [];
  const notes = tx.notes || [];
  const participants = tx.participants || [];
  const noteVis = tx.can.note_visibility || ["all"];

  const run = async (key, fn, ok) => {
    setBusy(key);
    try {
      await fn();
      if (ok) notify(ok);
      reload();
      return true;
    } catch (e) {
      notify(errText(e), "error");
      return false;
    } finally {
      setBusy("");
    }
  };

  const sendAsk = () =>
    run("ask", () => api.post(`/tx/${tx.id}/${ask.kind}`, { reason: ask.text }), ask.kind === "reject" ? "Booking ditolak, unit kembali tersedia." : "Transaksi ditahan.").then((ok) => ok && setAsk(null));
  const openDispute = () =>
    run("dsp", () => api.post(`/tx/${tx.id}/disputes`, { kind: dsp.kind, reason: dsp.reason, evidence: dsp.evidence ? [dsp.evidence] : [], proposed_agent_code: dsp.agent || undefined }),
      "Sengketa diajukan. Transaksi dikunci sampai sengketa selesai.").then((ok) => ok && setDsp(null));
  const act = (d, action) =>
    run(d.id + action, () => api.patch(`/tx/${tx.id}/disputes/${d.id}`, { action, note: decide[d.id] || "" }), "Sengketa diperbarui.");
  const addTask = () =>
    run("task", () => api.post(`/tx/${tx.id}/tasks`, task), "Tugas ditambahkan.").then((ok) => ok && setTask(null));
  const addNote = () =>
    run("note", () => api.post(`/tx/${tx.id}/notes`, note), "Catatan disimpan.").then((ok) => ok && setNote({ body: "", visibility: note.visibility }));

  const kinds = [["price", "Harga / pembayaran"], ["document", "Dokumen"], ["other", "Lainnya"]];
  if (role !== "buyer") kinds.unshift(["attribution", "Atribusi agen"]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
      <div className="space-y-4">
        <Panel title="Booking" desc="Unit dikunci saat booking dibuat. Harga dan spesifikasi dicatat saat itu.">
          {bk ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-lg font-extrabold text-[#101828] tabular-nums">{bk.code}</p>
                <Badge tone={BOOKING_TONE[bk.status]}>{bk.status_label}</Badge>
              </div>
              <dl className="mt-2 divide-y divide-slate-100">
                <Row k="Dibuat" v={fmtDateTime(bk.requested_at)} />
                {bk.status === "requested" && <Row k="Konfirmasi developer sebelum" v={bk.on_hold ? "Dijeda (transaksi ditahan)" : fmtDateTime(tx.booking_expires_at || bk.expires_at)} />}
                {bk.confirmed_at && <Row k="Dikonfirmasi" v={fmtDateTime(bk.confirmed_at)} />}
                {bk.closed_at && <Row k="Ditutup" v={`${fmtDateTime(bk.closed_at)}${bk.close_reason ? `, ${bk.close_reason}` : ""}`} />}
                <Row k="Metode bayar" v={tx.type_label} />
                <Row k="Harga saat booking" v={tx.price_snapshot ? rupiah(tx.price_snapshot.price) : rupiah(tx.value)} />
                {tx.agreed_price > 0 && <Row k="Harga disepakati" v={rupiah(tx.agreed_price)} />}
                <Row k="Syarat booking" v={bk.terms_accepted ? `Disetujui ${fmtDateTime(bk.terms_accepted_at)}` : "Tidak tercatat"} />
              </dl>
            </>
          ) : (
            <p className="text-sm text-slate-500">Transaksi ini dibuat sebelum fitur booking baru, jadi tidak punya catatan booking terpisah.</p>
          )}
          {(tx.can.reject || tx.can.hold || tx.can.resume) && (
            <div className="mt-4 flex flex-wrap gap-2">
              {tx.can.reject && <Button variant="danger" size="sm" icon={Ban} onClick={() => setAsk({ kind: "reject", text: "" })}>Tolak booking</Button>}
              {tx.can.hold && <Button variant="ghost" size="sm" icon={Pause} onClick={() => setAsk({ kind: "hold", text: "" })}>Tahan transaksi</Button>}
              {tx.can.resume && <Button size="sm" icon={Play} loading={busy === "resume"} onClick={() => run("resume", () => api.post(`/tx/${tx.id}/resume`, {}), "Transaksi dilanjutkan.")}>Lanjutkan transaksi</Button>}
            </div>
          )}
          {ask && (
            <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <TextArea rows={2} value={ask.text} onChange={(v) => setAsk({ ...ask, text: v })} placeholder={ask.kind === "reject" ? "Alasan penolakan (dibagikan ke pembeli dan agen)" : "Alasan transaksi ditahan"} />
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setAsk(null)}>Batal</Button>
                <Button variant={ask.kind === "reject" ? "danger" : "primary"} size="sm" loading={busy === "ask"} disabled={ask.text.trim().length < 3} onClick={sendAsk}>
                  {ask.kind === "reject" ? "Ya, tolak" : "Tahan"}
                </Button>
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Atribusi agen" desc="Dicatat saat booking dan dikunci. Perubahan hanya lewat sengketa.">
          {at ? (
            <>
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#001DF3]/10 text-[#001DF3] flex items-center justify-center"><ShieldCheck className="w-5 h-5" /></span>
                <div className="min-w-0">
                  <p className="font-extrabold text-[#101828]">{at.agent_code}{at.version > 1 ? ` (versi ${at.version})` : ""}</p>
                  <p className="text-[13px] text-slate-500">{at.source_label}</p>
                </div>
              </div>
              <dl className="mt-2 divide-y divide-slate-100">
                {at.referred_at && <Row k="Waktu referral" v={fmtDateTime(at.referred_at)} />}
                <Row k="Dicatat" v={fmtDateTime(at.recorded_at)} />
              </dl>
              {Array.isArray(at.evidence) && at.evidence.length > 0 && (
                <ul className="mt-2 space-y-1 text-[13px] text-slate-600">
                  {at.evidence.map((e, i) => <li key={i} className="flex gap-2"><Check className="w-4 h-4 mt-0.5 shrink-0 text-[#00B512]" />{e.note}</li>)}
                </ul>
              )}
              {tx.attribution_history && tx.attribution_history.length > 0 && (
                <p className="mt-3 text-[12px] text-slate-500">Sebelumnya: {tx.attribution_history.map((h) => h.agent_code || "tanpa agen").join(", ")}</p>
              )}
            </>
          ) : (
            <p className="text-sm text-slate-500">Transaksi ini tanpa agen.</p>
          )}
        </Panel>

        <Panel title="Sengketa" desc="Selama ada sengketa terbuka, tahap transaksi tidak bisa diubah.">
          {disputes.length === 0 && <p className="text-sm text-slate-500">Belum ada sengketa.</p>}
          <ul className="space-y-3">
            {disputes.map((d) => (
              <li key={d.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-[#101828]">{d.code} · {d.kind_label}</p>
                  <Badge tone={DISPUTE_TONE[d.status]}>{d.status_label}</Badge>
                </div>
                <p className="mt-1 text-[13px] text-slate-600">{d.reason}</p>
                <p className="mt-1 text-[12px] text-slate-500">Oleh {d.opened_by_name} ({ROLE_LABEL[d.opened_by_role] || d.opened_by_role}), {fmtDateTime(d.created_at)}</p>
                {d.kind === "attribution" && <p className="mt-1 text-[12px] text-slate-500">Usulan: {d.current_agent_code || "tanpa agen"} → {d.proposed_agent_code || "tanpa agen"}{d.approvals && d.approvals.length ? `. Disetujui: ${d.approvals.map((x) => x.name || x.side).join(", ")}` : ""}</p>}
                {d.resolution && <p className="mt-1 text-[13px] text-[#101828]"><b>Keputusan:</b> {d.resolution}</p>}
                {d.status === "open" && (
                  <div className="mt-3 space-y-2">
                    {(role === "admin" || (d.kind === "attribution" && (role === "developer" || role === "agent"))) && (
                      <TextInput value={decide[d.id] || ""} onChange={(v) => setDecide({ ...decide, [d.id]: v })} placeholder={role === "admin" ? "Keputusan dan alasannya" : "Catatan persetujuan (opsional)"} />
                    )}
                    <div className="flex flex-wrap gap-2">
                      {d.kind === "attribution" && (role === "developer" || role === "agent") && <Button size="sm" loading={busy === d.id + "approve"} onClick={() => act(d, "approve")}>Setujui usulan</Button>}
                      {role === "admin" && <Button size="sm" loading={busy === d.id + "resolve"} onClick={() => act(d, "resolve")}>Putuskan & terapkan</Button>}
                      {role === "admin" && <Button size="sm" variant="ghost" loading={busy === d.id + "reject"} onClick={() => act(d, "reject")}>Tolak sengketa</Button>}
                      {(role === "admin" || d.opened_by_role === role) && <Button size="sm" variant="ghost" loading={busy === d.id + "withdraw"} onClick={() => act(d, "withdraw")}>Tarik</Button>}
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {tx.can.dispute && (dsp === null ? (
            <Button className="mt-3" variant="ghost" size="sm" icon={Scale} onClick={() => setDsp({ kind: kinds[0][0], reason: "", evidence: "", agent: "" })}>Ajukan sengketa</Button>
          ) : (
            <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <Select value={dsp.kind} onChange={(v) => setDsp({ ...dsp, kind: v })} options={kinds.map(([value, label]) => ({ value, label }))} />
              {dsp.kind === "attribution" && <TextInput value={dsp.agent} onChange={(v) => setDsp({ ...dsp, agent: v.toUpperCase() })} placeholder="Kode agen yang seharusnya (kosongkan = tanpa agen)" />}
              <TextArea rows={3} value={dsp.reason} onChange={(v) => setDsp({ ...dsp, reason: v })} placeholder="Jelaskan masalahnya (minimal 10 huruf)" />
              <TextInput value={dsp.evidence} onChange={(v) => setDsp({ ...dsp, evidence: v })} placeholder="Bukti singkat, mis. tanggal chat atau nomor dokumen (opsional)" />
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setDsp(null)}>Batal</Button>
                <Button size="sm" loading={busy === "dsp"} disabled={dsp.reason.trim().length < 10} onClick={openDispute}>Kirim</Button>
              </div>
            </div>
          ))}
        </Panel>
      </div>

      <div className="space-y-4">
        <Panel title="Tugas" desc="Dibuat otomatis per tahap dan ditutup saat tahap berlanjut.">
          {tasks.length === 0 && <p className="text-sm text-slate-500">Belum ada tugas.</p>}
          <ul className="divide-y divide-slate-100">
            {tasks.map((t) => (
              <li key={t.id} className="py-3 flex items-start gap-3">
                <span className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${t.status === "done" ? "bg-[#00B512] text-white" : t.status === "cancelled" ? "bg-slate-100 text-slate-400" : t.overdue ? "bg-red-100 text-red-600" : "border-2 border-slate-200"}`}>
                  {t.status === "done" ? <Check className="w-3.5 h-3.5" /> : t.status === "cancelled" ? <XIcon className="w-3.5 h-3.5" /> : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-semibold ${t.status === "open" ? "text-[#101828]" : "text-slate-400 line-through"}`}>{t.title}</p>
                  <p className={`text-[12px] ${t.overdue ? "text-red-600 font-semibold" : "text-slate-500"}`}>
                    {t.responsible_label}
                    {t.due_at && t.status === "open" ? `, tenggat ${fmtDateTime(t.due_at)}${t.overdue ? " (lewat)" : ""}` : ""}
                    {t.completed_at && t.status === "done" ? `, selesai ${fmtDateTime(t.completed_at)}` : ""}
                  </p>
                </div>
                {t.status === "open" && (staff || t.responsible_role === role) && (
                  <Button size="sm" variant="ghost" loading={busy === t.id} onClick={() => run(t.id, () => api.patch(`/tx/${tx.id}/tasks/${t.id}`, { action: "done" }), "Tugas selesai.")}>Selesai</Button>
                )}
              </li>
            ))}
          </ul>
          {tx.can.add_task && (task === null ? (
            <Button className="mt-2" variant="ghost" size="sm" onClick={() => setTask({ title: "", responsible_role: "buyer", due_at: "" })}>Tambah tugas</Button>
          ) : (
            <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
              <TextInput value={task.title} onChange={(v) => setTask({ ...task, title: v })} placeholder="Nama tugas" />
              <div className="grid grid-cols-2 gap-2">
                <Select value={task.responsible_role} onChange={(v) => setTask({ ...task, responsible_role: v })}
                  options={[{ value: "buyer", label: "Pembeli" }, ...(tx.agent ? [{ value: "agent", label: "Agen" }] : []), { value: "developer", label: "Developer" }, { value: "admin", label: "Admin Huniaja" }]} />
                <TextInput type="date" value={task.due_at} onChange={(v) => setTask({ ...task, due_at: v })} aria-label="Tenggat" />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setTask(null)}>Batal</Button>
                <Button size="sm" loading={busy === "task"} disabled={task.title.trim().length < 3} onClick={addTask}>Simpan</Button>
              </div>
            </div>
          ))}
        </Panel>

        <Panel title="Catatan" desc="Catatan tidak bisa diubah atau dihapus.">
          {notes.length === 0 && <p className="text-sm text-slate-500">Belum ada catatan.</p>}
          <ul className="space-y-2.5">
            {notes.map((n) => (
              <li key={n.id} className="rounded-2xl bg-[#F5F6FA] p-3.5">
                <p className="text-sm text-[#101828] whitespace-pre-line">{n.body}</p>
                <p className="mt-1 text-[12px] text-slate-500">{n.author_name} ({ROLE_LABEL[n.author_role] || n.author_role}), {fmtDateTime(n.at)} · {NOTE_VIS[n.visibility]}</p>
              </li>
            ))}
          </ul>
          {tx.can.add_note && (
            <div className="mt-3 space-y-2">
              <TextArea rows={2} value={note.body} onChange={(v) => setNote({ ...note, body: v })} placeholder="Tulis catatan" />
              <div className="flex gap-2">
                <Select className="flex-1" value={note.visibility} onChange={(v) => setNote({ ...note, visibility: v })} options={noteVis.map((v) => ({ value: v, label: NOTE_VIS[v] }))} />
                <Button size="sm" className="h-11" loading={busy === "note"} disabled={!note.body.trim()} onClick={addNote}>Simpan</Button>
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Peserta">
          <ul className="divide-y divide-slate-100">
            {participants.map((p) => (
              <li key={p.id} className={`py-2.5 flex justify-between gap-3 text-sm ${p.active ? "" : "opacity-50"}`}>
                <span className="font-semibold text-[#101828] truncate">{p.name || "Belum punya akun"}{p.agent_code ? ` (${p.agent_code})` : ""}</span>
                <span className="text-slate-500 shrink-0">{p.role_label}{p.active ? "" : ", tidak aktif"}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

/* ------------------------------ halaman ------------------------------ */
export default function TransactionDetail({ api, id, onBack, initialTab, canDelete = false }) {
  const [tx, setTx] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(TABS.some(([k]) => k === initialTab) ? initialTab : "ringkasan");

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/tx/${id}`);
      setTx(data);
      setError("");
    } catch (e) {
      setError(errText(e, "Transaksi tidak bisa dibuka."));
    }
  }, [api, id]);

  useEffect(() => {
    load();
    // Keep all parties in sync without reloading the page.
    const t = setInterval(() => !document.hidden && load(), 30000);
    return () => clearInterval(t);
  }, [load]);

  if (error)
    return (
      <div>
        <Button variant="ghost" icon={ArrowLeft} onClick={onBack}>Kembali</Button>
        <p className="mt-6 rounded-2xl bg-red-50 text-red-700 p-4">{error}</p>
      </div>
    );
  if (!tx) return <Loading />;

  const st = TX_STATUS[tx.status] || TX_STATUS.active;
  const progress = Math.round((tx.flow.filter((s) => s.state === "done").length / tx.flow.length) * 100);

  return (
    <div>
      <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-[#001DF3]">
        <ArrowLeft className="w-4 h-4" /> Semua transaksi
      </button>
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 mb-5">
        <div>
          <p className="text-[13px] font-semibold text-slate-500">{tx.code} · dibooking {fmtDate(tx.booking_date)} · Anda: {ROLE_LABEL[tx.my_role]}</p>
          <h1 className="text-[24px] md:text-[30px] font-extrabold text-[#101828] tracking-[-0.03em] leading-tight">{tx.project_name}, unit {tx.unit_code}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge tone={st.tone}>{st.label}</Badge>
            <Badge tone="blue">{tx.stage_label}</Badge>
          </div>
        </div>
        <div className="md:w-64">
          <div className="flex justify-between text-[12px] font-semibold text-slate-500"><span>Progres</span><span>{progress}%</span></div>
          <div className="mt-1 h-2.5 rounded-full bg-slate-200 overflow-hidden" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-[#00B512] rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      {["on_hold", "disputed", "rejected", "expired"].includes(tx.status) && (
        <p className={`mb-4 rounded-2xl p-3.5 text-sm ${tx.status === "on_hold" ? "bg-amber-50 text-amber-900" : tx.status === "disputed" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-700"}`}>
          {tx.status === "on_hold" && <>Transaksi ditahan: {tx.hold_reason}. Tahap tidak bisa diubah sampai dilanjutkan.</>}
          {tx.status === "disputed" && <>Ada sengketa terbuka. Tahap tidak bisa diubah sampai sengketa selesai. Lihat tab Booking &amp; tugas.</>}
          {tx.status === "rejected" && <>Booking ditolak developer: {tx.close_reason}. Unit sudah kembali tersedia.</>}
          {tx.status === "expired" && <>Booking kedaluwarsa karena belum dikonfirmasi sampai batas waktu. Unit sudah kembali tersedia.</>}
        </p>
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-3 -mx-1 px-1 mb-2" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`shrink-0 h-10 px-4 rounded-full text-sm font-semibold transition inline-flex items-center gap-1.5 ${tab === k ? "bg-[#001DF3] text-white" : "bg-white border border-slate-200 text-slate-600 hover:border-slate-300"}`}>
            {k === "chat" && <MessageSquare className="w-4 h-4" />}
            {l}
            {k === "bayar" && tx.payments.some((p) => p.status === "submitted") && <span className="w-2 h-2 rounded-full bg-amber-400" />}
          </button>
        ))}
      </div>

      {tab === "ringkasan" && <Overview tx={tx} api={api} reload={load} />}
      {tab === "booking" && <Room tx={tx} api={api} reload={load} />}
      {tab === "bayar" && <Payments tx={tx} api={api} reload={load} />}
      {tab === "dokumen" && <Documents tx={tx} api={api} reload={load} />}
      {tab === "jadwal" && <Schedule tx={tx} api={api} reload={load} />}
      {tab === "chat" && <Chat tx={tx} api={api} />}
      {canDelete && tx.my_role === "admin" && tab === "ringkasan" && (
        <DangerDelete
          title="Hapus transaksi permanen"
          desc="Untuk data uji atau salah input. Pembayaran, dokumen, pesan, jadwal, komisi, dan notifikasinya ikut terhapus, dan unit kembali tersedia."
          confirmText={tx.code}
          onDelete={(confirm) => api.delete(`/admin/tx/${tx.id}`, { data: { confirm } })}
          onDone={onBack}
        />
      )}
    </div>
  );
}
