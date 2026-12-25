import React, { useState } from "react";
import { CreditCard, RefreshCw, ChevronRight, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Badge, Button, Empty, Loading, PageHeader, Panel, useNotify } from "../../pages/admin/dashboard/ui";
import { Stat, useFetch } from "./Sections";
import { rupiah, fmtDateTime, fmtDate, errText, PAY_STATUS } from "../../lib/market";

/* Ringkasan keuangan per peran. Huniaja tidak memegang dana: angka di sini adalah catatan
   tagihan, pembayaran lewat Midtrans/transfer ke developer, dan refund. */

const ORDER_TONE = { pending: "amber", created: "amber", paid: "green", expired: "slate", failed: "red", cancelled: "slate", refunded: "slate", partially_refunded: "amber", amount_mismatch: "red" };
const RF_TONE = { requested: "amber", approved: "blue", processing: "blue", completed: "green", rejected: "red", failed: "red", cancelled: "slate" };
const PAY_LABEL = { unpaid: "Belum bayar", partial: "Sebagian", paid_off: "Lunas" };

function Table({ head, rows, empty = "Belum ada data." }) {
  if (!rows.length) return <p className="text-sm text-slate-500">{empty}</p>;
  return (
    <div className="overflow-x-auto -mx-1">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[12px] text-slate-500">
            {head.map((h, i) => <th key={i} className={`px-1 py-2 font-semibold ${h.right ? "text-right" : ""}`}>{h.label || h}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{rows}</tbody>
      </table>
    </div>
  );
}

function GatewayStatus({ api, g, reload }) {
  const notify = useNotify();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const r = await api.post("/admin/payments/reconcile", {});
      notify(`Rekonsiliasi selesai: ${r.data.checked} order dicek, ${r.data.changed || 0} berubah.`);
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const rec = g.last_reconciliation;
  return (
    <Panel title="Status Midtrans" desc="Kunci rahasia tidak pernah ditampilkan. Pengaturan ada di environment server.">
      <div className="flex flex-wrap items-center gap-3 mb-3">
        {g.enabled ? (
          <Badge tone={g.sandbox ? "amber" : "green"}>{g.sandbox ? "Aktif, mode uji coba (sandbox)" : "Aktif, mode produksi"}</Badge>
        ) : (
          <Badge tone="slate">Belum aktif</Badge>
        )}
        {!g.enabled && g.reason && <span className="text-[13px] text-slate-500">{g.reason}</span>}
        <Button size="sm" variant="outline" icon={RefreshCw} loading={busy} disabled={!g.enabled} onClick={run} className="ml-auto">Rekonsiliasi sekarang</Button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
        {[
          ["Order menunggu bayar", g.open_orders],
          ["Order gagal", g.failed_orders],
          ["Nominal tidak cocok", g.mismatches, g.mismatches > 0],
          ["Dana perlu dikembalikan", g.duplicates, g.duplicates > 0],
          ["Webhook ditolak", g.rejected_webhooks, g.rejected_webhooks > 0],
          ["Webhook terakhir", g.last_webhook_at ? fmtDateTime(g.last_webhook_at) : "belum ada"],
          ["Rekonsiliasi terakhir", rec ? fmtDateTime(rec.at) : "belum ada"],
          ["Hasil rekonsiliasi", rec ? `${rec.checked} dicek, ${rec.changed || 0} berubah` : "-"],
        ].map(([l, v, warn]) => (
          <div key={l} className={`rounded-xl px-3 py-2 ${warn ? "bg-red-50 text-red-700" : "bg-slate-50"}`}>
            <p className="text-[12px] text-slate-500">{l}</p>
            <p className="font-bold tabular-nums">{v === undefined || v === null ? "-" : v}</p>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function FinanceSection({ api, role, openTx }) {
  const { data, error, reload } = useFetch(api, "/finance/summary");
  const [tab, setTab] = useState("tagihan");
  if (data === null) return <Loading />;
  if (error || !data.role) return <Panel><Empty title="Data keuangan belum bisa dimuat" desc={error || "Coba muat ulang halaman."} /></Panel>;

  const go = (id) => openTx && openTx(id);
  const header = (
    <PageHeader title="Keuangan"
      desc={role === "buyer" ? "Semua tagihan, pembayaran, dan refund Anda." : role === "agent" ? "Perkembangan pembayaran transaksi yang Anda tangani." : "Tagihan, uang masuk, refund, dan settlement Midtrans. Huniaja tidak menahan dana."} />
  );

  if (data.role === "agent") {
    return (
      <div>
        {header}
        <Panel title="Progres pembayaran" desc="Mitra hanya melihat persentase, bukan rincian tagihan pembeli.">
          <Table head={["Transaksi", "Unit", "Status", { label: "Terbayar", right: true }]} empty="Belum ada transaksi."
            rows={data.transactions.map((t) => (
              <tr key={t.id} className="cursor-pointer hover:bg-slate-50" onClick={() => go(t.id)}>
                <td className="px-1 py-2.5 font-semibold text-[#101828]">{t.code}</td>
                <td className="px-1 py-2.5">{t.project_name}, {t.unit_code}</td>
                <td className="px-1 py-2.5">{PAY_LABEL[t.payment_status] || t.payment_status}</td>
                <td className="px-1 py-2.5 text-right">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-20 h-1.5 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full bg-[#00B512]" style={{ width: `${t.paid_percent}%` }} /></span>
                    <span className="tabular-nums font-semibold">{t.paid_percent}%</span>
                  </span>
                </td>
              </tr>
            ))} />
        </Panel>
      </div>
    );
  }

  const t = data.totals;
  const staff = data.role !== "buyer";
  const tabs = [["tagihan", "Tagihan"], ["refund", `Refund (${data.refunds.length})`]];
  if (staff) tabs.splice(1, 0, ["proyek", "Per proyek & unit"], ["settlement", "Settlement Midtrans"]);
  if (data.role === "admin") tabs.push(["order", "Order pembayaran"]);

  return (
    <div>
      {header}
      {data.gateway && !staff && (
        <p className="mb-4 flex items-start gap-2 rounded-2xl bg-white border border-slate-200 p-4 text-sm text-[#101828]">
          <CreditCard className="w-4 h-4 mt-0.5 text-[#001DF3] shrink-0" />
          {data.gateway.enabled
            ? <span>Tagihan bisa dibayar online lewat Midtrans dari halaman transaksi.{data.gateway.sandbox && <b className="text-amber-700"> Saat ini mode uji coba.</b>}</span>
            : <span>Pembayaran online belum aktif. Bayar dengan transfer ke rekening developer lalu unggah buktinya.</span>}
        </p>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {staff ? (
          <>
            <Stat label="Nilai transaksi aktif" value={rupiah(t.transaction_value)} />
            <Stat label="Uang masuk terverifikasi" value={rupiah(t.net_received)} note={t.refunded ? `setelah refund ${rupiah(t.refunded)}` : undefined} />
            <Stat label="Tagihan belum dibayar" value={rupiah(t.pending)} />
            <Stat label="Sisa piutang" value={rupiah(t.outstanding)} />
          </>
        ) : (
          <>
            <Stat label="Total ditagih" value={rupiah(t.billed)} />
            <Stat label="Sudah dibayar" value={rupiah(t.net_received)} note={t.refunded ? `setelah refund ${rupiah(t.refunded)}` : undefined} />
            <Stat label="Menunggu pembayaran" value={rupiah(t.pending)} />
            <Stat label="Sisa sampai lunas" value={rupiah(t.outstanding)} />
          </>
        )}
      </div>
      {data.role === "admin" && data.gateway_status && <div className="mb-4"><GatewayStatus api={api} g={data.gateway_status} reload={reload} /></div>}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)}
            className={`h-9 px-4 rounded-full text-[13px] font-bold transition ${tab === id ? "bg-[#101828] text-white" : "bg-white border border-slate-200 text-slate-600 hover:text-[#101828]"}`}>{label}</button>
        ))}
      </div>

      {tab === "tagihan" && (
        <Panel>
          <Table head={["Tagihan", "Transaksi", "Status", { label: "Nominal", right: true }, ""]} empty="Belum ada tagihan."
            rows={data.bills.map((b) => {
              const st = PAY_STATUS[b.status] || PAY_STATUS.pending;
              return (
                <tr key={b.id} className="cursor-pointer hover:bg-slate-50" onClick={() => go(b.transaction_id)}>
                  <td className="px-1 py-2.5">
                    <p className="font-semibold text-[#101828]">{b.description}</p>
                    <p className="text-[12px] text-slate-500">{b.invoice_number}{b.due_date ? ` · jatuh tempo ${fmtDate(b.due_date)}` : ""}{b.method === "gateway_midtrans" ? " · Midtrans" : ""}</p>
                  </td>
                  <td className="px-1 py-2.5 text-[13px]">{b.transaction_code}<br /><span className="text-slate-500">{b.project_name}, {b.unit_code}</span></td>
                  <td className="px-1 py-2.5"><Badge tone={st.tone}>{st.label}</Badge>{b.refunded_amount > 0 && <p className="text-[11px] text-slate-500 mt-1">refund {rupiah(b.refunded_amount)}</p>}</td>
                  <td className="px-1 py-2.5 text-right font-bold tabular-nums">{rupiah(b.amount)}</td>
                  <td className="px-1 py-2.5 text-right"><ChevronRight className="w-4 h-4 text-slate-400 inline" /></td>
                </tr>
              );
            })} />
        </Panel>
      )}

      {tab === "proyek" && staff && (
        <div className="space-y-4">
          <Panel title="Per proyek">
            <Table head={["Proyek", { label: "Transaksi", right: true }, { label: "Nilai", right: true }, { label: "Masuk", right: true }, { label: "Sisa", right: true }]}
              rows={data.by_project.map((p) => (
                <tr key={p.project_id}>
                  <td className="px-1 py-2.5 font-semibold text-[#101828]">{p.project_name}</td>
                  <td className="px-1 py-2.5 text-right tabular-nums">{p.transactions}</td>
                  <td className="px-1 py-2.5 text-right tabular-nums">{rupiah(p.value)}</td>
                  <td className="px-1 py-2.5 text-right tabular-nums text-[#007A0C]">{rupiah(p.verified)}</td>
                  <td className="px-1 py-2.5 text-right tabular-nums">{rupiah(p.outstanding)}</td>
                </tr>
              ))} />
          </Panel>
          <Panel title="Per unit">
            <Table head={["Transaksi", "Unit", "Status", { label: "Nilai", right: true }, { label: "Masuk", right: true }, { label: "Sisa", right: true }]}
              rows={data.by_unit.map((u) => (
                <tr key={u.transaction_id} className="cursor-pointer hover:bg-slate-50" onClick={() => go(u.transaction_id)}>
                  <td className="px-1 py-2.5 font-semibold text-[#101828]">{u.code}</td>
                  <td className="px-1 py-2.5">{u.project_name}, {u.unit_code}</td>
                  <td className="px-1 py-2.5">{PAY_LABEL[u.payment_status] || u.payment_status}</td>
                  <td className="px-1 py-2.5 text-right tabular-nums">{rupiah(u.value)}</td>
                  <td className="px-1 py-2.5 text-right tabular-nums text-[#007A0C]">{rupiah(u.paid)}</td>
                  <td className="px-1 py-2.5 text-right tabular-nums">{rupiah(u.outstanding)}</td>
                </tr>
              ))} />
          </Panel>
          {data.monthly.length > 0 && (
            <Panel title="Uang masuk per bulan">
              <ul className="space-y-2">
                {data.monthly.map((m) => {
                  const max = Math.max(...data.monthly.map((x) => x.received)) || 1;
                  return (
                    <li key={m.month} className="grid grid-cols-[70px_1fr_auto] items-center gap-3 text-sm">
                      <span className="text-slate-500 tabular-nums">{m.month}</span>
                      <span className="h-2.5 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full bg-[#001DF3]" style={{ width: `${(m.received / max) * 100}%` }} /></span>
                      <span className="font-semibold tabular-nums">{rupiah(m.received)} <span className="text-slate-400 font-normal">({m.count})</span></span>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}
        </div>
      )}

      {tab === "settlement" && staff && (
        <Panel title="Pembayaran lewat Midtrans" desc="Dana dari Midtrans dicairkan ke rekening yang terdaftar di akun Midtrans sesuai jadwal settlement Midtrans.">
          <Table head={["Order", "Transaksi", "Metode", "Dibayar", { label: "Nominal", right: true }, "Status"]} empty="Belum ada pembayaran online."
            rows={data.settlements.map((s) => (
              <tr key={s.order_id}>
                <td className="px-1 py-2.5 font-semibold text-[#101828]">{s.order_id}</td>
                <td className="px-1 py-2.5">{s.transaction_code}</td>
                <td className="px-1 py-2.5">{(s.payment_type || "-").replace(/_/g, " ")}</td>
                <td className="px-1 py-2.5 text-[13px]">{s.paid_at ? fmtDateTime(s.paid_at) : "-"}</td>
                <td className="px-1 py-2.5 text-right font-bold tabular-nums">{rupiah(s.amount)}</td>
                <td className="px-1 py-2.5">{s.status === "paid" ? <span className="inline-flex items-center gap-1 text-[#007A0C] font-semibold"><CheckCircle2 className="w-4 h-4" /> Lunas</span> : s.status.replace(/_/g, " ")}</td>
              </tr>
            ))} />
        </Panel>
      )}

      {tab === "order" && data.role === "admin" && (
        <Panel title="Semua order pembayaran online">
          <Table head={["Order", "Transaksi", "Status", { label: "Nominal", right: true }, "Dibuat"]} empty="Belum ada order."
            rows={(data.orders || []).map((o) => (
              <tr key={o.id} className="cursor-pointer hover:bg-slate-50" onClick={() => go(o.transaction_id)}>
                <td className="px-1 py-2.5 font-semibold text-[#101828]">{o.order_id}{o.duplicate_payment && <AlertTriangle className="w-4 h-4 text-red-600 inline ml-1" />}</td>
                <td className="px-1 py-2.5">{o.transaction_code}</td>
                <td className="px-1 py-2.5"><Badge tone={ORDER_TONE[o.status] || "slate"}>{o.status_label || o.status}</Badge></td>
                <td className="px-1 py-2.5 text-right tabular-nums">{rupiah(o.amount)}</td>
                <td className="px-1 py-2.5 text-[13px]">{fmtDateTime(o.created_at)}</td>
              </tr>
            ))} />
        </Panel>
      )}

      {tab === "refund" && (
        <Panel desc="Refund diajukan dan diproses dari halaman transaksi.">
          <Table head={["Refund", "Transaksi", "Status", { label: "Nominal", right: true }]} empty="Belum ada refund."
            rows={data.refunds.map((r) => (
              <tr key={r.id} className="cursor-pointer hover:bg-slate-50" onClick={() => go(r.transaction_id)}>
                <td className="px-1 py-2.5"><p className="font-semibold text-[#101828]">{r.reference}</p><p className="text-[12px] text-slate-500">{r.reason}</p></td>
                <td className="px-1 py-2.5">{r.transaction_code || r.payment_reference}</td>
                <td className="px-1 py-2.5"><Badge tone={RF_TONE[r.status] || "slate"}>{r.status_label || r.status}</Badge></td>
                <td className="px-1 py-2.5 text-right font-bold tabular-nums">{rupiah(r.amount)}</td>
              </tr>
            ))} />
        </Panel>
      )}
    </div>
  );
}

export default FinanceSection;
