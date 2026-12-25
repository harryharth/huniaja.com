import React, { useState } from "react";
import { RefreshCw, Play, ShieldCheck, Send, Download } from "lucide-react";
import { adminApi } from "../adminApi";
import { Badge, Button, Empty, Loading, PageHeader, Panel, Select, TextInput, Toggle, useNotify } from "./ui";
import { useFetch, Stat } from "../../../components/market/Sections";
import { fmtDateTime, errText, ROLE_LABEL } from "../../../lib/market";

/* Fase 6: kesehatan transaksi, otomasi pengingat, kesehatan sistem, pusat komunikasi. */

const LEVEL_TONE = { high: "red", medium: "amber", low: "blue", ok: "green" };
const txLink = (id, tab) => `/admin/dashboard?menu=transactions&tx=${id}${tab && tab !== "ringkasan" ? `&tab=${tab}` : ""}`;

/* ------------------------------ Kesehatan transaksi ------------------------------ */
export function TransactionHealthSection() {
  const [level, setLevel] = useState("");
  const { data, error, reload } = useFetch(adminApi, `/admin/transaction-health${level ? `?level=${level}` : ""}`);
  return (
    <div className="space-y-4">
      <PageHeader title="Kesehatan transaksi" desc="Tanda bahaya dari transaksi yang masih berjalan. Halaman ini hanya membaca data; status transaksi tidak pernah diubah otomatis."
        actions={<Button variant="outline" icon={RefreshCw} onClick={reload}>Muat ulang</Button>} />
      {error && <Panel><Empty title="Belum bisa dibuka" desc={error} /></Panel>}
      {!data || Array.isArray(data) ? !error && <Loading /> : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Stat label="Transaksi berjalan" value={data.summary.open} />
            <Stat label="Risiko tinggi" value={data.summary.high} />
            <Stat label="Risiko sedang" value={data.summary.medium} />
            <Stat label="Perlu dicek" value={data.summary.low} />
            <Stat label="Sehat" value={data.summary.ok} />
          </div>
          {data.by_kind.length > 0 && (
            <Panel title="Jenis masalah">
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-1.5">
                {data.by_kind.map((k) => <li key={k.kind} className="flex justify-between text-sm"><span>{k.label}</span><span className="font-bold tabular-nums">{k.count}</span></li>)}
              </ul>
            </Panel>
          )}
          <Panel title="Transaksi yang perlu perhatian" actions={
            <Select value={level} onChange={setLevel} className="w-44" options={[{ value: "", label: "Semua tingkat" }, { value: "high", label: "Tinggi" }, { value: "medium", label: "Sedang" }, { value: "low", label: "Perlu dicek" }]} />
          }>
            {data.items.length === 0 ? <Empty title="Tidak ada tanda bahaya" desc="Semua transaksi berjalan tanpa masalah yang terdeteksi." /> : (
              <ul className="-my-2 divide-y divide-slate-100">
                {data.items.map((t) => (
                  <li key={t.id} className="py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={LEVEL_TONE[t.level]}>{t.level_label}</Badge>
                      <a href={txLink(t.id)} className="text-sm font-bold text-[#101828] hover:text-[#001DF3]">{t.code}</a>
                      <span className="text-sm text-slate-600">{t.project_name}, unit {t.unit_code}, {t.buyer_name}</span>
                      <span className="text-[12px] text-slate-500 ml-auto">{t.stage_label}</span>
                    </div>
                    <ul className="mt-1.5 space-y-0.5">
                      {t.issues.map((i, n) => (
                        <li key={n} className="text-[13px] text-slate-700">
                          <a href={txLink(t.id, i.tab)} className="hover:text-[#001DF3]"><span className="font-semibold">{i.title}</span>{i.detail ? `: ${i.detail}` : ""}</a>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <p className="text-[12px] text-slate-500">{data.note}</p>
        </>
      )}
    </div>
  );
}

/* ------------------------------ Otomasi pengingat ------------------------------ */
export function AutomationSection({ isSuper }) {
  const notify = useNotify();
  const { data, error, reload } = useFetch(adminApi, "/admin/automation");
  const [busy, setBusy] = useState("");
  const toggle = async (r) => {
    try {
      await adminApi.patch(`/admin/automation/${r.key}`, { enabled: !r.enabled });
      notify(!r.enabled ? "Aturan dinyalakan." : "Aturan dimatikan.");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    }
  };
  const run = async (rule) => {
    setBusy(rule || "all");
    try {
      const out = (await adminApi.post("/admin/automation/run", rule ? { rule } : {})).data;
      if (out.skipped) notify(out.reason, "error");
      else notify(`Selesai: ${out.results.reduce((s, r) => s + r.sent, 0)} pengingat baru dikirim.`);
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="space-y-4">
      <PageHeader title="Otomasi pengingat" desc={data ? (data.timer ? `Berjalan sendiri setiap ${data.interval_minutes} menit.` : "Pengatur waktu dimatikan di server (AUTOMATION=off). Jalankan manual bila perlu.") : ""}
        actions={isSuper && <Button icon={Play} onClick={() => run("")} disabled={!!busy}>{busy === "all" ? "Menjalankan..." : "Jalankan semua sekarang"}</Button>} />
      {error && <Panel><Empty title="Belum bisa dibuka" desc={error} /></Panel>}
      {!data || Array.isArray(data) ? !error && <Loading /> : (
        <>
          <Panel title="Aturan">
            <ul className="-my-2 divide-y divide-slate-100">
              {data.rules.map((r) => (
                <li key={r.key} className="py-3 flex flex-col md:flex-row md:items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-[#101828]">{r.label}</p>
                    <p className="text-[12px] text-slate-500">Dikirim ke: {r.who}. {r.last_run ? `Terakhir ${fmtDateTime(r.last_run.at)}: ${r.last_run.found} ditemukan, ${r.last_run.sent} dikirim, ${r.last_run.already} sudah pernah${r.last_run.errors ? `, galat: ${r.last_run.error}` : ""}.` : "Belum pernah berjalan."}</p>
                  </div>
                  {isSuper ? (
                    <div className="flex items-center gap-3">
                      <Toggle checked={r.enabled} onChange={() => toggle(r)} label={r.enabled ? "Aktif" : "Mati"} />
                      <Button variant="outline" onClick={() => run(r.key)} disabled={!!busy}>{busy === r.key ? "..." : "Jalankan"}</Button>
                    </div>
                  ) : <Badge tone={r.enabled ? "green" : "slate"}>{r.enabled ? "Aktif" : "Mati"}</Badge>}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Riwayat jalan">
            {data.logs.length === 0 ? <p className="text-sm text-slate-500">Belum ada.</p> : (
              <ul className="-my-2 divide-y divide-slate-100">
                {data.logs.map((l) => (
                  <li key={l.id} className="py-2 flex flex-wrap gap-x-3 text-sm">
                    <span className="text-[12px] text-slate-500 tabular-nums w-36">{fmtDateTime(l.at)}</span>
                    <span className="font-semibold">{(data.rules.find((r) => r.key === l.rule) || {}).label || l.rule}</span>
                    <span className="text-slate-600">{l.trigger === "manual" ? "manual" : "terjadwal"}, {l.sent} dikirim, {l.already} sudah pernah, {l.ms} ms</span>
                    {l.errors > 0 && <span className="text-red-600">{l.error}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <p className="text-[12px] text-slate-500">{data.note}</p>
        </>
      )}
    </div>
  );
}

/* ------------------------------ Kesehatan sistem ------------------------------ */
const COUNT_LABEL = { users: "Pengguna", projects: "Proyek", property_units: "Unit", transactions: "Transaksi", payments: "Tagihan", documents: "Dokumen", notifications: "Notifikasi", audit_logs: "Log aktivitas", messages: "Pesan" };
export function SystemHealthSection() {
  const notify = useNotify();
  const { data, error, reload } = useFetch(adminApi, "/admin/system-health");
  const [checking, setChecking] = useState(false);
  const [testTo, setTestTo] = useState("");
  const [sending, setSending] = useState(false);
  const sendTest = async () => {
    setSending(true);
    try {
      const r = (await adminApi.post("/admin/notification-test", { to: testTo })).data;
      notify(r.ok ? `Email tes terkirim ke ${testTo}. Cek kotak masuk (dan folder spam).` : `Gagal: ${r.error}`, r.ok ? undefined : "error");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setSending(false);
    }
  };
  const [backingUp, setBackingUp] = useState("");
  const downloadBackup = async (withFiles) => {
    setBackingUp(withFiles ? "full" : "data");
    try {
      const r = await adminApi.get(`/admin/backup${withFiles ? "" : "?files=0"}`, { responseType: "blob", timeout: 0 });
      const name = (/filename="([^"]+)"/.exec(r.headers["content-disposition"] || "") || [])[1] || "huniaja-cadangan.ndjson.gz";
      const url = URL.createObjectURL(r.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      notify(`Cadangan diunduh: ${name}. Simpan di tempat aman yang hanya bisa Anda buka.`);
    } catch (e) {
      // Errors arrive as a Blob because of responseType; read the server's message from it.
      let msg = errText(e);
      const d = e.response && e.response.data;
      if (d instanceof Blob) {
        try { msg = JSON.parse(await d.text()).detail || msg; } catch (_) { /* keep msg */ }
      }
      notify(msg, "error");
    } finally {
      setBackingUp("");
    }
  };
  const verify = async () => {
    setChecking(true);
    try {
      const r = (await adminApi.get("/admin/audit-logs/verify")).data;
      notify(r.ok ? `Log aktivitas utuh: ${r.checked} catatan diperiksa.` : `Masalah: ${r.problem.detail}`, r.ok ? undefined : "error");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setChecking(false);
    }
  };
  return (
    <div className="space-y-4">
      <PageHeader title="Kesehatan sistem" desc="Kondisi server, database, dan sambungan layanan luar saat ini."
        actions={<><Button variant="outline" icon={RefreshCw} onClick={reload}>Muat ulang</Button><Button icon={ShieldCheck} onClick={verify} disabled={checking}>{checking ? "Memeriksa..." : "Cek keutuhan log"}</Button></>} />
      {error && <Panel><Empty title="Belum bisa dibuka" desc={error} /></Panel>}
      {!data || Array.isArray(data) ? !error && <Loading /> : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Database" value={data.database.ok ? "Tersambung" : "Bermasalah"} note={data.database.ok ? `jawab dalam ${data.database.ping_ms} ms` : data.database.error} />
            <Stat label="Server menyala" value={`${Math.floor(data.server.uptime_s / 3600)} jam`} note={`Node ${data.server.node}, memori ${data.server.memory_mb} MB`} />
            <Stat label="Permintaan sejak menyala" value={data.requests.total} note={`${data.requests.errors_recent.length} galat server tercatat`} />
            <Stat label="Log aktivitas" value={data.audit.ok === undefined ? "Belum dicek" : data.audit.ok ? "Utuh" : "Bermasalah"} note={data.audit.ok === undefined ? data.audit.note : `${data.audit.checked} catatan, dicek ${fmtDateTime(data.audit.at)}${data.audit.legacy ? `, ${data.audit.legacy} catatan lama tanpa rantai` : ""}`} />
          </div>
          {data.audit.problem && <Panel><p className="text-sm text-red-700 font-semibold">{data.audit.problem.detail}</p></Panel>}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Panel title="Layanan luar" desc="Hanya menunjukkan apakah pengaturannya sudah diisi. Isi kunci tidak pernah ditampilkan.">
              <ul className="space-y-2">
                {data.integrations.map((i) => (
                  <li key={i.key} className="flex items-center justify-between gap-3 text-sm">
                    <span>{i.label}<span className="block text-[12px] text-slate-500">{i.detail}</span></span>
                    <Badge tone={i.configured ? "green" : "slate"}>{i.configured ? "Terpasang" : "Belum"}</Badge>
                  </li>
                ))}
              </ul>
              {data.integrations.some((i) => i.key === "email" && i.configured) && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <p className="text-sm font-semibold text-[#101828]">Kirim email tes</p>
                  <div className="mt-2 flex flex-col sm:flex-row gap-2">
                    <TextInput type="email" value={testTo} onChange={setTestTo} placeholder="alamat@email.com" className="flex-1" aria-label="Alamat email tujuan tes" />
                    <Button variant="outline" icon={Send} onClick={sendTest} disabled={sending || !testTo}>{sending ? "Mengirim..." : "Kirim email tes"}</Button>
                  </div>
                </div>
              )}
            </Panel>
            <Panel title="Jumlah data">
              <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5">
                {Object.entries(data.counts).map(([k, v]) => <li key={k} className="flex justify-between text-sm"><span>{COUNT_LABEL[k] || k}</span><span className="font-bold tabular-nums">{v}</span></li>)}
              </ul>
              <p className="mt-3 text-[12px] text-slate-500">{data.backup.note}</p>
            </Panel>
          </div>
          <Panel title="Unduh cadangan" desc="Salinan seluruh database ke komputer Anda, sebagai cadangan kedua di luar Atlas. Sebaiknya seminggu sekali.">
            <ul className="text-sm text-slate-700 list-disc pl-5 space-y-1">
              <li>Berkas berisi data pribadi pengguna. Simpan di tempat yang hanya bisa Anda buka (misalnya Google Drive pribadi), jangan dibagikan.</li>
              <li>Password, sesi login, dan token tidak ikut. Setelah pemulihan, pengguna masuk lagi atau mengatur ulang password.</li>
              <li>Paling banyak 3 kali per jam. Setiap unduhan tercatat di log aktivitas.</li>
            </ul>
            <div className="mt-3 flex flex-col sm:flex-row gap-2">
              <Button icon={Download} onClick={() => downloadBackup(true)} disabled={!!backingUp}>{backingUp === "full" ? "Menyiapkan..." : "Unduh cadangan lengkap"}</Button>
              <Button variant="outline" icon={Download} onClick={() => downloadBackup(false)} disabled={!!backingUp}>{backingUp === "data" ? "Menyiapkan..." : "Tanpa berkas dokumen (lebih kecil)"}</Button>
            </div>
          </Panel>
          <Panel title="Halaman paling lambat" desc={`Sejak ${fmtDateTime(data.requests.since)}. P95 = 95% permintaan lebih cepat dari angka ini.`}>
            {data.requests.slowest.length === 0 ? <p className="text-sm text-slate-500">Belum ada.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-[12px] text-slate-500"><th className="py-1 pr-3">Alamat API</th><th className="pr-3 text-right">Jumlah</th><th className="pr-3 text-right">Rata-rata</th><th className="pr-3 text-right">P95</th><th className="text-right">Galat</th></tr></thead>
                  <tbody>
                    {data.requests.slowest.map((r) => (
                      <tr key={r.route} className="border-t border-slate-100"><td className="py-1.5 pr-3 font-mono text-[12px]">{r.route}</td><td className="pr-3 text-right tabular-nums">{r.count}</td><td className="pr-3 text-right tabular-nums">{r.avg_ms} ms</td><td className="pr-3 text-right tabular-nums">{r.p95_ms} ms</td><td className="text-right tabular-nums">{r.errors}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
          <Panel title="Galat server terakhir">
            {data.requests.errors_recent.length === 0 ? <p className="text-sm text-slate-500">Tidak ada galat sejak server menyala.</p> : (
              <ul className="space-y-1 text-sm">{data.requests.errors_recent.map((e, i) => <li key={i}><span className="text-[12px] text-slate-500">{fmtDateTime(e.at)}</span> <span className="font-mono text-[12px]">{e.route}</span> {e.message}</li>)}</ul>
            )}
          </Panel>
          <Panel title="Otomasi">
            <p className="text-sm text-slate-700">{data.automation.timer ? "Pengatur waktu aktif." : "Pengatur waktu mati."} {data.automation.last ? `Terakhir berjalan ${fmtDateTime(data.automation.last.at)}.` : "Belum pernah berjalan sejak dipasang."}</p>
          </Panel>
        </>
      )}
    </div>
  );
}

/* ------------------------------ Pusat komunikasi ------------------------------ */
const CHANNEL_LABEL = { all: "Semua pihak", buyer_agent: "Pembeli & mitra", buyer_developer: "Pembeli & developer", agent_developer: "Mitra & developer", support: "Bantuan admin" };
export function CommunicationsSection() {
  const { data, error, reload } = useFetch(adminApi, "/admin/communications");
  return (
    <div className="space-y-4">
      <PageHeader title="Pusat komunikasi" desc="Sengketa terbuka, pengaduan, dan percakapan transaksi 30 hari terakhir di satu tempat." actions={<Button variant="outline" icon={RefreshCw} onClick={reload}>Muat ulang</Button>} />
      {error && <Panel><Empty title="Belum bisa dibuka" desc={error} /></Panel>}
      {!data || Array.isArray(data) ? !error && <Loading /> : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Stat label="Sengketa terbuka" value={data.summary.disputes} />
            <Stat label="Pengaduan terbuka" value={data.summary.complaints} />
            <Stat label="Chat bantuan menunggu" value={data.summary.support_waiting} />
            <Stat label="Percakapan aktif" value={data.summary.conversations} />
          </div>
          <Panel title="Sengketa terbuka">
            {data.disputes.length === 0 ? <p className="text-sm text-slate-500">Tidak ada.</p> : (
              <ul className="-my-2 divide-y divide-slate-100">
                {data.disputes.map((d) => (
                  <li key={d.id} className="py-2.5 text-sm">
                    <a href={txLink(d.transaction_id)} className="font-bold text-[#101828] hover:text-[#001DF3]">{d.code}, {d.transaction_code}</a>
                    <span className="text-slate-500"> dibuka {d.opened_by_name} ({ROLE_LABEL[d.opened_by_role] || d.opened_by_role}), {d.days} hari lalu</span>
                    <p className="text-slate-700">{d.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Pengaduan terbuka" actions={<a href="/admin/dashboard?menu=complaints" className="text-sm font-semibold text-[#001DF3]">Buka menu pengaduan</a>}>
            {data.complaints.length === 0 ? <p className="text-sm text-slate-500">Tidak ada.</p> : (
              <ul className="-my-2 divide-y divide-slate-100">
                {data.complaints.map((c) => (
                  <li key={c.id} className="py-2.5 flex flex-wrap gap-x-3 text-sm items-center">
                    <span className="font-semibold">{c.subject}</span>
                    <span className="text-slate-500">{c.user_name} ({ROLE_LABEL[c.user_role] || c.user_role}){c.transaction_code ? `, ${c.transaction_code}` : ""}</span>
                    {c.waiting_admin && <Badge tone="amber">Menunggu balasan</Badge>}
                    <span className="text-[12px] text-slate-500 ml-auto">{fmtDateTime(c.updated_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Percakapan transaksi">
            {data.conversations.length === 0 ? <p className="text-sm text-slate-500">Belum ada pesan 30 hari terakhir.</p> : (
              <ul className="-my-2 divide-y divide-slate-100">
                {data.conversations.map((c) => (
                  <li key={`${c.transaction_id}-${c.channel}`} className="py-2.5 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <a href={txLink(c.transaction_id, "chat")} className="font-bold text-[#101828] hover:text-[#001DF3]">{c.code}</a>
                      <span className="text-slate-500">{c.project_name}, {CHANNEL_LABEL[c.channel] || c.channel}, {c.count} pesan</span>
                      {c.waiting_admin && <Badge tone="amber">Menunggu admin</Badge>}
                      <span className="text-[12px] text-slate-500 ml-auto">{fmtDateTime(c.last.at)}</span>
                    </div>
                    <p className="text-slate-700 truncate">{c.last.sender_name}: {c.last.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}

/* ------------------------------ Pengiriman notifikasi ------------------------------ */
const DELIVERY = { sent: ["green", "Terkirim"], failed: ["red", "Gagal"], skipped: ["slate", "Dilewati"], queued: ["blue", "Antre"] };
export function DeliveriesPanel() {
  const { data } = useFetch(adminApi, "/admin/notification-deliveries");
  if (!data || Array.isArray(data)) return null;
  return (
    <Panel title="Pengiriman email notifikasi" desc={data.email_ready ? `${data.counts.sent} terkirim, ${data.counts.failed} gagal, ${data.counts.skipped} dilewati.` : "Email belum diaktifkan: EMAIL_API_KEY dan EMAIL_FROM belum diisi di server."}>
      {data.items.length === 0 ? <p className="text-sm text-slate-500">Belum ada email yang dikirim.</p> : (
        <ul className="-my-2 divide-y divide-slate-100">
          {data.items.slice(0, 50).map((d) => (
            <li key={d.id} className="py-2 flex flex-wrap gap-x-3 text-sm items-center">
              <Badge tone={DELIVERY[d.status][0]}>{DELIVERY[d.status][1]}</Badge>
              <span className="font-semibold">{d.subject}</span>
              <span className="text-slate-500">{d.to}</span>
              {d.error && <span className="text-[12px] text-red-600">{d.error}</span>}
              <span className="text-[12px] text-slate-500 ml-auto">{fmtDateTime(d.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
