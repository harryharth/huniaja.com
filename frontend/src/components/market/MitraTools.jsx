import React, { useMemo, useState } from "react";
import { Share2, Copy, Download, QrCode, CalendarClock, BadgeCheck, MessageCircle, Check, Trash2, Clock, Printer, ExternalLink } from "lucide-react";
import { Badge, Button, Empty, Field, Loading, PageHeader, Panel, TextArea, TextInput, useNotify } from "../../pages/admin/dashboard/ui";
import { useFetch } from "./Sections";
import { userApi, errText, fmtDate, LEAD_STATUS } from "../../lib/market";
import { projectPath } from "../../lib/seo";
import { qrMatrix, qrPath } from "../../lib/qr";
import HjSelect from "../HjSelect";

/* Alat kerja Mitra Affiliate: profil + QR, QR link referral proyek, pengingat tindak lanjut, Paspor Kompetensi.
   Huniaja tidak pernah mengirim pesan atas nama mitra: tombol WhatsApp hanya membuka aplikasi mitra sendiri. */

const ROLE_NOTE = "Sebagai Mitra Affiliate (referral), Anda mengenalkan proyek dan meneruskan calon pembeli ke Huniaja. Negosiasi harga dan penutupan transaksi dilakukan tim Huniaja bersama developer.";

const profileUrl = (code) => `${window.location.origin}/mitra/${encodeURIComponent(code)}`;
const referralUrl = (p, code) => `${window.location.origin}${projectPath(p)}?ref=${code}`;

function QrImage({ text, size = 200, label }) {
  const qr = useMemo(() => qrMatrix(text), [text]);
  const dim = qr.size + 8;
  return (
    <svg viewBox={`0 0 ${dim} ${dim}`} width={size} height={size} role="img" aria-label={label || `Kode QR untuk ${text}`} shapeRendering="crispEdges" className="rounded-xl border border-slate-200 bg-white">
      <rect width="100%" height="100%" fill="#ffffff" />
      <path d={qrPath(qr, 4)} fill="#0b1b3f" />
    </svg>
  );
}

// PNG for WhatsApp status, print or a banner. Drawn straight onto a canvas.
function downloadQrPng(text, filename, caption) {
  const qr = qrMatrix(text);
  const scale = 12;
  const dim = (qr.size + 8) * scale;
  const extra = caption ? 56 : 0;
  const c = document.createElement("canvas");
  c.width = dim;
  c.height = dim + extra;
  const g = c.getContext("2d");
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#0b1b3f";
  qr.modules.forEach((row, y) => row.forEach((dark, x) => { if (dark) g.fillRect((x + 4) * scale, (y + 4) * scale, scale, scale); }));
  if (caption) {
    g.font = "bold 26px sans-serif";
    g.textAlign = "center";
    g.fillText(caption.slice(0, 48), dim / 2, dim + 20);
  }
  const a = document.createElement("a");
  a.href = c.toDataURL("image/png");
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function useShare() {
  const notify = useNotify();
  const copy = async (text, msg = "Link disalin.") => {
    try {
      await navigator.clipboard.writeText(text);
      notify(msg);
    } catch (e) {
      window.prompt("Salin link ini:", text);
    }
  };
  const share = async ({ title, text, url }) => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (e) {
        if (e && e.name === "AbortError") return;
      }
    }
    copy(url, "Perangkat ini belum mendukung tombol bagikan, jadi link disalin. Tempel di pesan Anda.");
  };
  return { copy, share };
}

/* ------------------------------ Profil & QR ------------------------------ */
function ProfileCard({ user }) {
  const { copy, share } = useShare();
  const code = user.agent_code;
  if (!code) {
    return <Panel><Empty title="Kode mitra belum tersedia" desc="Kode mitra muncul setelah akun Anda aktif. Lengkapi verifikasi di menu Profil & verifikasi." /></Panel>;
  }
  const url = profileUrl(code);
  const text = `Halo, saya ${user.name}, Mitra Affiliate Huniaja. Lihat profil saya dan proyek dari developer terverifikasi di Huniaja:`;
  return (
    <Panel title="Bagikan profil saya" desc="Profil publik berisi nama, kode mitra, dan sertifikat Academy Anda. Data kontak pribadi tidak ditampilkan.">
      <div className="px-5 pb-5 flex flex-col sm:flex-row gap-5 items-center sm:items-start">
        <QrImage text={url} size={190} label="Kode QR profil mitra" />
        <div className="min-w-0 flex-1 w-full">
          <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
            <code className="flex-1 truncate text-[12.5px] text-slate-600">{url}</code>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button icon={Share2} onClick={() => share({ title: "Profil Mitra Huniaja", text, url })}>Bagikan profil saya</Button>
            <Button variant="outline" icon={Copy} onClick={() => copy(url, "Link profil disalin.")}>Salin link</Button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`} target="_blank" rel="noopener noreferrer" className="h-11 px-5 rounded-full border border-slate-300 text-sm font-bold inline-flex items-center gap-2 hover:border-[#00B512]"><MessageCircle className="w-4 h-4" /> Kirim lewat WhatsApp</a>
            <Button variant="outline" icon={Download} onClick={() => downloadQrPng(url, `qr-profil-${code}.png`, `Mitra Huniaja · ${code}`)}>Unduh QR</Button>
            <a href={`/mitra/${encodeURIComponent(code)}`} target="_blank" rel="noopener noreferrer" className="h-11 px-5 rounded-full border border-slate-300 text-sm font-bold inline-flex items-center gap-2"><ExternalLink className="w-4 h-4" /> Lihat profil</a>
          </div>
          <p className="mt-3 text-[12.5px] text-slate-500">Tombol WhatsApp membuka aplikasi Anda; Anda sendiri yang memilih penerima dan mengirim. Kirim hanya ke orang yang bersedia menerima informasi properti.</p>
        </div>
      </div>
    </Panel>
  );
}

/* ------------------------------ QR link referral proyek ------------------------------ */
function ProjectQr({ user }) {
  const { data } = useFetch(userApi, "/agent/marketing");
  const { copy, share } = useShare();
  const [pick, setPick] = useState("");
  const live = (Array.isArray(data) ? data : []).filter((r) => r.live && r.project);
  const cur = live.find((r) => r.project_id === pick) || live[0];
  if (data === null) return <Loading />;
  if (!user.agent_code) return null;
  if (!live.length) {
    return <Panel title="QR link referral proyek"><Empty title="Belum ada proyek yang tayang di daftar pemasaran" desc="Tambahkan proyek dari Katalog proyek. QR muncul di sini untuk setiap proyek." /></Panel>;
  }
  const p = cur.project;
  const url = referralUrl(p, user.agent_code);
  return (
    <Panel title="QR link referral proyek" desc="Pengunjung yang memindai QR ini dan mengisi minat tercatat sebagai prospek referral Anda.">
      <div className="px-5 pb-5">
        <Field label="Proyek">
          <HjSelect icon="apartment" value={cur.project_id} onChange={(e) => setPick(e.target.value)} aria-label="Pilih proyek" className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold">
            {live.map((r) => <option key={r.project_id} value={r.project_id}>{r.project.name}</option>)}
          </HjSelect>
        </Field>
        <div className="mt-4 flex flex-col sm:flex-row gap-5 items-center sm:items-start">
          <QrImage text={url} size={190} label={`Kode QR referral ${p.name}`} />
          <div className="min-w-0 flex-1 w-full">
            <div className="rounded-xl bg-slate-50 px-3 py-2"><code className="block truncate text-[12.5px] text-slate-600">{url}</code></div>
            <p className="mt-2 text-[12.5px] text-slate-500">{cur.clicks} klik, {cur.leads} prospek dari link ini.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button icon={Download} onClick={() => downloadQrPng(url, `qr-${p.slug || p.id}-${user.agent_code}.png`, p.name)}>Unduh QR</Button>
              <Button variant="outline" icon={Share2} onClick={() => share({ title: p.name, text: `Info resmi ${p.name} di Huniaja:`, url })}>Bagikan</Button>
              <Button variant="outline" icon={Copy} onClick={() => copy(url, "Link referral disalin.")}>Salin link</Button>
            </div>
            <p className="mt-3 text-[12.5px] text-slate-500">Pakai harga dan materi resmi dari halaman proyek. Jangan menjanjikan diskon atau harga di luar yang tercantum.</p>
          </div>
        </div>
      </div>
    </Panel>
  );
}

/* ------------------------------ Pengingat tindak lanjut ------------------------------ */
const WHEN = { overdue: ["red", "Lewat tanggal"], today: ["amber", "Hari ini"], upcoming: ["blue", "Akan datang"], closed: ["slate", "Ditutup"] };
const plusDays = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);

function FollowUps() {
  const notify = useNotify();
  const { data, error, reload } = useFetch(userApi, "/agent/followups");
  const leads = useFetch(userApi, "/leads");
  const [form, setForm] = useState({ lead_id: "", title: "", due_date: "", channel: "wa", note: "" });
  const [busy, setBusy] = useState("");
  const [showDone, setShowDone] = useState(false);
  const today = (data && data.today) || new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  const run = async (key, fn, msg) => {
    setBusy(key);
    try {
      await fn();
      if (msg) notify(msg);
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const add = () => run("add", async () => {
    await userApi.post("/agent/followups", { ...form, due_date: form.due_date || today });
    setForm({ lead_id: "", title: "", due_date: "", channel: "wa", note: "" });
  }, "Pengingat disimpan.");
  if (data === null) return <Loading />;
  if (error || !data.items) return <Panel><Empty title="Pengingat belum bisa dimuat" desc={error || "Coba lagi sebentar."} /></Panel>;
  const openLeads = (Array.isArray(leads.data) ? leads.data : []).filter((l) => l.status !== "lost" && l.status !== "booked");
  const items = data.items.filter((f) => showDone || f.status === "open");
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {[["overdue", "Lewat tanggal"], ["today", "Hari ini"], ["upcoming", "Akan datang"]].map(([k, l]) => (
          <div key={k} className="rounded-[18px] bg-white border border-slate-200/80 px-4 py-3">
            <p className="text-[22px] font-extrabold text-[#101828] tabular-nums">{data.summary[k]}</p>
            <p className="text-[12px] text-slate-500">{l}</p>
          </div>
        ))}
      </div>
      <Panel title="Tambah pengingat" desc="Catat kapan Anda akan menghubungi prospek lagi. Huniaja mengingatkan lewat notifikasi pada hari itu.">
        <div className="px-5 pb-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Prospek (boleh dikosongkan)">
            <HjSelect icon="person" value={form.lead_id} onChange={(e) => setForm({ ...form, lead_id: e.target.value })} aria-label="Pilih prospek" className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold">
              <option value="">Tanpa prospek</option>
              {openLeads.map((l) => <option key={l.id} value={l.id}>{l.name} · {l.project_name}</option>)}
            </HjSelect>
          </Field>
          <Field label="Yang akan dilakukan">
            <TextInput value={form.title} onChange={(v) => setForm({ ...form, title: v })} placeholder="Contoh: tanya jadwal survei lokasi" maxLength={120} />
          </Field>
          <Field label="Tanggal">
            <input type="date" min={today} value={form.due_date || today} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm" />
          </Field>
          <Field label="Cara menghubungi">
            <HjSelect icon="call" value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} aria-label="Cara menghubungi" className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold">
              {data.channels.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </HjSelect>
          </Field>
          <Field label="Catatan (tanpa nomor HP, email, atau NIK)" className="sm:col-span-2">
            <TextArea value={form.note} onChange={(v) => setForm({ ...form, note: v })} rows={2} maxLength={500} />
          </Field>
          <div className="sm:col-span-2"><Button icon={CalendarClock} onClick={add} loading={busy === "add"} disabled={form.title.trim().length < 3}>Simpan pengingat</Button></div>
        </div>
      </Panel>
      <Panel title="Daftar tindak lanjut" actions={<label className="text-[13px] text-slate-600 inline-flex items-center gap-2"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Tampilkan yang selesai</label>}>
        {items.length === 0 ? <Empty title="Belum ada pengingat" desc="Pengingat yang Anda buat muncul di sini, diurutkan dari tanggal terdekat." /> : (
          <ul className="divide-y divide-slate-100">
            {items.map((f) => {
              const [tone, label] = WHEN[f.when] || WHEN.upcoming;
              return (
                <li key={f.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-[#101828]">{f.title}</p>
                    <Badge tone={tone}>{f.status === "open" ? label : f.status_label}</Badge>
                    <span className="text-[12.5px] text-slate-500">{fmtDate(f.due_date)} · {f.channel_label}</span>
                  </div>
                  {f.lead && <p className="mt-1 text-[13px] text-slate-600">{f.lead.name} · {f.lead.project_name}{LEAD_STATUS && LEAD_STATUS[f.lead.status] ? ` · ${LEAD_STATUS[f.lead.status].label}` : ""}</p>}
                  {f.note && <p className="mt-1 text-[13px] text-slate-500">{f.note}</p>}
                  {f.status === "open" && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {f.wa_link && <a href={f.wa_link} target="_blank" rel="noopener noreferrer" className="h-9 px-3.5 rounded-full border border-slate-300 text-[13px] font-bold inline-flex items-center gap-1.5 hover:border-[#00B512]"><MessageCircle className="w-4 h-4" /> Buka WhatsApp</a>}
                      <Button size="sm" icon={Check} loading={busy === f.id + "d"} onClick={() => run(f.id + "d", () => userApi.patch(`/agent/followups/${f.id}`, { status: "done" }), "Ditandai selesai.")}>Selesai</Button>
                      <Button size="sm" variant="outline" icon={Clock} loading={busy === f.id + "t"} onClick={() => run(f.id + "t", () => userApi.patch(`/agent/followups/${f.id}`, { due_date: plusDays(f.due_date < today ? today : f.due_date, 1) }), "Ditunda 1 hari.")}>Tunda 1 hari</Button>
                      <Button size="sm" variant="outline" icon={Trash2} loading={busy === f.id + "x"} onClick={() => window.confirm("Hapus pengingat ini?") && run(f.id + "x", () => userApi.delete(`/agent/followups/${f.id}`), "Pengingat dihapus.")}>Hapus</Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
      <p className="text-[12.5px] text-slate-500">{data.note}</p>
    </div>
  );
}

/* ------------------------------ Paspor Kompetensi ------------------------------ */
const LEVEL_STATUS = { passed: ["green", "Lulus"], in_progress: ["amber", "Sedang belajar"], not_started: ["slate", "Belum mulai"], locked: ["slate", "Terkunci"] };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function printPassport(pp) {
  const w = window.open("", "_blank");
  if (!w) return;
  const rows = pp.levels.map((l) => `<tr><td>Level ${l.level}</td><td>${esc(l.name)}<br><small>Kurikulum ${esc(l.curriculum)}</small></td><td>${l.certificate ? `Lulus<br><small>No. ${esc(l.certificate.code)} · ${esc(String(l.certificate.issued_at).slice(0, 10))}</small>` : esc((LEVEL_STATUS[l.status] || [])[1] || "")}</td><td>${l.missions.approved}/${l.missions.total}</td></tr>`).join("");
  w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Paspor Kompetensi ${esc(pp.holder.agent_code)}</title><style>body{font-family:system-ui,sans-serif;color:#101828;margin:32px}h1{font-size:22px;margin:0}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}td,th{border:1px solid #d0d5dd;padding:8px;text-align:left;vertical-align:top}small{color:#667085}.note{font-size:12px;color:#475467;margin-top:16px}</style></head><body>
<h1>Paspor Kompetensi Huniaja Mitra Academy</h1><p>${esc(pp.holder.name)} · Kode ${esc(pp.holder.agent_code)} · ${esc(pp.holder.role_label)}</p>
<p>${pp.totals.certificates} sertifikat sah · level tertinggi ${pp.totals.highest_level} · ${pp.totals.missions_approved} misi diterima · dicetak ${esc(String(pp.generated_at).slice(0, 10))}</p>
<table><thead><tr><th>Level</th><th>Jenjang</th><th>Status</th><th>Misi</th></tr></thead><tbody>${rows}</tbody></table>
<p class="note">${esc(pp.verify_hint)}</p><p class="note">${esc(pp.disclaimer)}</p></body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

function Passport() {
  const { data, error } = useFetch(userApi, "/academy/passport");
  if (data === null) return <Loading />;
  if (error || !data.levels) return <Panel><Empty title="Paspor belum bisa dimuat" desc={error || "Coba lagi sebentar."} /></Panel>;
  const pp = data;
  return (
    <div className="space-y-4">
      <Panel>
        <div className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#001DF3]/10 text-[#001DF3] flex items-center justify-center shrink-0"><BadgeCheck className="w-7 h-7" /></div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-wide text-slate-500">Paspor Kompetensi</p>
            <p className="text-[18px] font-extrabold text-[#101828]">{pp.holder.name}</p>
            <p className="text-[13px] text-slate-600">Kode {pp.holder.agent_code || "-"} · {pp.holder.role_label}</p>
          </div>
          <Button variant="outline" icon={Printer} onClick={() => printPassport(pp)}>Cetak / simpan PDF</Button>
        </div>
        <div className="px-5 pb-5 grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-slate-50 px-3 py-2"><p className="text-[20px] font-extrabold tabular-nums">{pp.totals.certificates}</p><p className="text-[11.5px] text-slate-500">sertifikat sah</p></div>
          <div className="rounded-xl bg-slate-50 px-3 py-2"><p className="text-[20px] font-extrabold tabular-nums">{pp.totals.highest_level || "-"}</p><p className="text-[11.5px] text-slate-500">level tertinggi</p></div>
          <div className="rounded-xl bg-slate-50 px-3 py-2"><p className="text-[20px] font-extrabold tabular-nums">{pp.totals.missions_approved}</p><p className="text-[11.5px] text-slate-500">misi diterima</p></div>
        </div>
      </Panel>
      <ul className="space-y-3">
        {pp.levels.map((l) => {
          const [tone, label] = LEVEL_STATUS[l.status] || LEVEL_STATUS.locked;
          return (
            <li key={l.course_id} className="bg-white rounded-[20px] border border-slate-200/80 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-extrabold text-[#101828]">Level {l.level} · {l.name}</p>
                <Badge tone={tone}>{label}</Badge>
                <span className="text-[12px] text-slate-500">Kurikulum {l.curriculum}</span>
              </div>
              {l.certificate ? (
                <p className="mt-1 text-[13px] text-slate-600">Sertifikat No. <span className="font-semibold">{l.certificate.code}</span> · terbit {fmtDate(l.certificate.issued_at)}</p>
              ) : l.status !== "locked" ? (
                <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden" aria-label={`Kemajuan ${l.percent}%`}><div className="h-full bg-[#001DF3]" style={{ width: `${l.percent}%` }} /></div>
              ) : null}
              {l.missions.total > 0 && <p className="mt-1 text-[12.5px] text-slate-500">Misi diterima: {l.missions.approved} dari {l.missions.total}</p>}
              {l.modules.length > 0 && l.status === "passed" && <p className="mt-1 text-[12.5px] text-slate-500">Kompetensi: {l.modules.join(" · ")}</p>}
            </li>
          );
        })}
      </ul>
      <p className="text-[12.5px] text-slate-500">{pp.verify_hint}</p>
      <p className="text-[12.5px] text-slate-500">{pp.disclaimer}</p>
    </div>
  );
}

/* ------------------------------ Halaman ------------------------------ */
const TABS = [
  ["profil", "Profil & QR", QrCode],
  ["tindaklanjut", "Tindak lanjut", CalendarClock],
  ["paspor", "Paspor kompetensi", BadgeCheck],
];

export function MitraToolsSection({ user, initialTab = "" }) {
  const [tab, setTab] = useState(TABS.some((t) => t[0] === initialTab) ? initialTab : "profil");
  return (
    <div>
      <PageHeader title="Alat kerja mitra" desc={ROLE_NOTE} />
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`h-10 px-4 rounded-full text-[13.5px] font-bold inline-flex items-center gap-2 border ${tab === id ? "bg-[#001DF3] text-white border-[#001DF3]" : "bg-white text-slate-700 border-slate-300 hover:border-[#001DF3]"}`}>
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>
      {tab === "profil" && <div className="space-y-4"><ProfileCard user={user} /><ProjectQr user={user} /></div>}
      {tab === "tindaklanjut" && <FollowUps />}
      {tab === "paspor" && <Passport />}
    </div>
  );
}

export default MitraToolsSection;
