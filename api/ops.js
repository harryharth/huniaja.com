/*
 * Phase 6: monitoring, notifications and automation.
 *
 *   notification_preferences  per user: which categories also go out by email (WhatsApp is
 *                             stored but not sent: no provider is connected)
 *   notification_deliveries   every email attempt: queued -> sent / failed / skipped
 *   automation_runs           one row per reminder ever sent, keyed so a rule never repeats
 *                             itself for the same thing (idempotent)
 *   automation_logs           one row per rule run: found, sent, skipped, errors, duration
 *   settings (key automation) which rules are switched on
 *
 * Nothing here changes a transaction's status. The health monitor and the rules only read
 * the records and remind people; people decide.
 */
"use strict";

const NOTIF_CATEGORIES = {
  transaction: "Transaksi dan tahapnya",
  payment: "Tagihan dan pembayaran",
  document: "Dokumen, KPR, dan legal",
  schedule: "Jadwal, akad, dan serah terima",
  message: "Pesan baru",
  commission: "Komisi",
  account: "Akun dan pengumuman",
};

// Which category a notification belongs to, from what the caller already sends.
function categorize(n) {
  if (n.category && NOTIF_CATEGORIES[n.category]) return n.category;
  const text = `${n.title || ""} ${n.link || ""}`.toLowerCase();
  if (n.kind === "message" || /tab=chat/.test(text)) return "message";
  if (/komisi/.test(text)) return "commission";
  if (/tab=bayar|tagihan|pembayaran|pelunasan|refund|bayar/.test(text)) return "payment";
  if (/tab=dokumen|tab=legal|tab=kpr|dokumen|kontrak|tanda tangan|kpr|sp3k|legal/.test(text)) return "document";
  if (/tab=jadwal|jadwal|akad|serah terima|survei|kehadiran/.test(text)) return "schedule";
  if (n.transaction_id || /transaksi|booking/.test(text)) return "transaction";
  return "account";
}

const SEVERITY = { high: "Tinggi", medium: "Sedang", low: "Rendah" };
const KIND_LABEL = {
  dispute: "Sengketa terbuka", on_hold: "Transaksi ditahan", stuck: "Tidak bergerak 14 hari+", payment_overdue: "Tagihan lewat jatuh tempo",
  doc_expired: "Dokumen kedaluwarsa", doc_expiring: "Dokumen segera kedaluwarsa", doc_rejected: "Dokumen perlu diperbaiki",
  legal_issue: "Masalah legal", legal_overdue: "Tahap legal lewat tenggat", appointment_unclosed: "Jadwal lewat belum ditutup",
  attendance_declined: "Pihak tidak bisa hadir", attendance_pending: "Belum konfirmasi hadir", handover_issues: "Kekurangan unit dari pembeli",
  financing_rejected: "KPR ditolak semua",
};
const DAY = 86400000;

// Rules. Each finds what needs a reminder and returns { key, to, title, body, tx }; the key
// makes the reminder idempotent: the same key is never sent twice.
const RULES = {
  payment_due: { label: "Pengingat tagihan jatuh tempo (3 hari sebelum)", who: "Pembeli dan developer" },
  payment_overdue: { label: "Tagihan lewat jatuh tempo", who: "Pembeli, developer, admin" },
  document_expiring: { label: "Dokumen akan kedaluwarsa (14 hari)", who: "Pembeli dan developer" },
  appointment_reminder: { label: "Pengingat jadwal (24 jam sebelum)", who: "Semua pihak transaksi" },
  attendance_pending: { label: "Konfirmasi kehadiran belum diisi (3 hari sebelum)", who: "Pihak yang belum konfirmasi" },
  legal_overdue: { label: "Tahap legal lewat tenggat", who: "Developer dan admin" },
  stuck_transaction: { label: "Transaksi tanpa perubahan 14 hari", who: "Developer dan admin" },
};

// ---------------------------------------------------------------------------
// Email template. Table layout and inline styles only, so it looks the same in
// Gmail, Outlook and phone mail apps. No remote images (often blocked by default).
// ---------------------------------------------------------------------------
const EMAIL_THEME = {
  transaction: { label: "Transaksi", icon: "&#127968;", cta: "Lihat transaksi" },
  payment: { label: "Tagihan dan pembayaran", icon: "&#128179;", cta: "Lihat tagihan" },
  document: { label: "Dokumen dan legal", icon: "&#128196;", cta: "Lihat dokumen" },
  schedule: { label: "Jadwal", icon: "&#128197;", cta: "Lihat jadwal" },
  message: { label: "Pesan baru", icon: "&#128172;", cta: "Baca pesan" },
  commission: { label: "Komisi", icon: "&#128176;", cta: "Lihat komisi" },
  account: { label: "Akun", icon: "&#128276;", cta: "Buka Huniaja" },
  test: { label: "Tes sistem", icon: "&#128236;", cta: "Buka Huniaja" },
};
const EMAIL_LOGO = "https://customer-assets-m6fa6gv7.emergentagent.net/job_4eed1f12-2d88-44f4-9aaa-62ae00ad5a06/artifacts/nqqtamij_LOGO%20HUNIAJA%20white.png";
const escHtml = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const fmtDate = (iso) => {
  const d = new Date(iso || Date.now());
  const m = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const w = new Date(d.getTime() + 7 * 3600000); // WIB
  return `${w.getUTCDate()} ${m[w.getUTCMonth()]} ${w.getUTCFullYear()}, ${String(w.getUTCHours()).padStart(2, "0")}.${String(w.getUTCMinutes()).padStart(2, "0")} WIB`;
};
// Looks like the website: deep-blue hero with the white logo, bold white title,
// then a white body with blue-dot points and a full-width blue button.
function renderEmail({ title, body, link, category, siteUrl, sentAt, cta }) {
  const th = EMAIL_THEME[category] || EMAIL_THEME.account;
  const F = "'Plus Jakarta Sans','Segoe UI',Helvetica,Arial,sans-serif";
  const button = cta || th.cta;
  const lines = String(body || "").split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const lead = lines.length ? `<p style="margin:0 0 18px;font-family:${F};font-size:16px;line-height:26px;color:#1D2939;text-align:center">${escHtml(lines[0])}</p>` : "";
  const points = lines.slice(1).map((x) => `<tr><td width="22" valign="top" style="padding:9px 0 0"><div style="width:7px;height:7px;border-radius:7px;background:#001DF3;font-size:0;line-height:0">&nbsp;</div></td>
<td style="padding:0 0 12px;font-family:${F};font-size:14px;line-height:22px;color:#475467">${escHtml(x)}</td></tr>`).join("");
  const settings = `${siteUrl}/dashboard?menu=notifikasi`;
  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${escHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#EEF2FA">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escHtml(lines.join(" ").slice(0, 120))}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#EEF2FA" style="background:#EEF2FA"><tr><td align="center" style="padding:36px 14px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#FFFFFF" style="max-width:520px;background:#FFFFFF;border-radius:26px;box-shadow:0 18px 40px rgba(16,24,64,0.10)">
<tr><td style="padding:10px 10px 0">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#001DF3" style="background:#001DF3;background-image:linear-gradient(155deg,#060B33 0%,#0A1A8F 48%,#001DF3 100%);border-radius:20px">
  <tr><td align="center" style="padding:30px 28px 0"><img src="${EMAIL_LOGO}" width="118" alt="Huniaja" style="display:block;width:118px;height:auto;border:0"></td></tr>
  <tr><td align="center" style="padding:26px 28px 0">
    <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td style="background:rgba(255,255,255,0.14);border:1px solid rgba(255,255,255,0.28);border-radius:999px;padding:6px 14px;font-family:${F};font-size:12px;font-weight:600;color:#FFFFFF">${escHtml(th.label)}</td></tr></table>
  </td></tr>
  <tr><td align="center" style="padding:16px 32px 0;font-family:${F};font-size:30px;line-height:38px;font-weight:800;letter-spacing:-0.8px;color:#FFFFFF">${escHtml(title)}</td></tr>
  <tr><td align="center" style="padding:10px 32px 0;font-family:${F};font-size:13px;line-height:20px;color:#C7D0FF">${escHtml(fmtDate(sentAt))}</td></tr>
  <tr><td align="center" style="padding:26px 0 30px">
    <table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" width="92" height="92" style="width:92px;height:92px;border-radius:92px;background:#FFFFFF;box-shadow:0 14px 30px rgba(0,0,0,0.35);font-size:46px;line-height:92px;text-align:center">${th.icon}</td></tr></table>
  </td></tr>
  </table>
</td></tr>
<tr><td style="padding:34px 34px 6px">
  ${lead}
  ${points ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:6px 0 8px">${points}</table>` : ""}
</td></tr>
<tr><td style="padding:0 34px"><div style="height:1px;background:#EAECF0;font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td align="center" style="padding:20px 34px 14px;font-family:${F};font-size:14px;line-height:21px;color:#667085">Detail lengkapnya ada di akun Huniaja Anda.</td></tr>
<tr><td style="padding:0 16px 16px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="#001DF3" style="background:#001DF3;border-radius:14px">
    <a href="${escHtml(link)}" style="display:block;padding:18px 20px;font-family:${F};font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none">${escHtml(button)}</a>
  </td></tr></table>
</td></tr>
</table>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px">
<tr><td align="center" style="padding:26px 24px 0;font-family:${F};font-size:12px;line-height:19px;color:#667085">
  Huniaja tidak pernah meminta kata sandi, kode OTP, atau transfer ke rekening pribadi lewat email.<br><br>
  Anda menerima email ini karena mengaktifkan notifikasi email. <a href="${escHtml(settings)}" style="color:#001DF3;text-decoration:underline">Atur notifikasi</a><br>
  &copy; ${new Date(sentAt || Date.now()).getUTCFullYear()} Huniaja &middot; <a href="${escHtml(siteUrl)}" style="color:#667085;text-decoration:none">huniaja.com</a>
</td></tr></table>
</td></tr></table></body></html>`;
  const text = `${title}\n\n${lines.join("\n")}\n\n${button}: ${link}\n\nHuniaja tidak pernah meminta kata sandi, kode OTP, atau transfer ke rekening pribadi lewat email.\nAtur notifikasi: ${settings}`;
  return { html, text };
}
function register(h) {
  const { route, col, cfg, HttpError, readJson, requireAdmin, requireSuperAdmin, requireUser, actor, isAdmin, loadTx, audit,
    verifyAuditChain, metrics, systemCtx, txParties, CLOSED_STATUS, TX_STATUS, stageLabel, DOC_CATEGORIES, hooks } = h;
  const { uuid, nowIso, str, NO_ID } = h.util;
  const fetchImpl = cfg.fetch || globalThis.fetch;
  const emailConf = cfg.email || {};
  const emailReady = () => !!(emailConf.apiKey && emailConf.from);
  const siteUrl = cfg.publicSiteUrl || "https://www.huniaja.com";

  // ======================================================================
  // Notification preferences and email delivery
  // ======================================================================
  const defaultPrefs = () => ({
    email: Object.fromEntries(Object.keys(NOTIF_CATEGORIES).map((k) => [k, false])),
    whatsapp: Object.fromEntries(Object.keys(NOTIF_CATEGORIES).map((k) => [k, false])),
  });
  async function prefsOf(userId) {
    const p = await col("notification_preferences").findOne({ user_id: userId }, NO_ID);
    const d = defaultPrefs();
    return { email: { ...d.email, ...((p && p.email) || {}) }, whatsapp: { ...d.whatsapp, ...((p && p.whatsapp) || {}) }, updated_at: (p && p.updated_at) || "" };
  }

  const pending = new Set();
  // Called by notify() after the in-app notification is saved. Email goes out in the
  // background so a slow mail provider never slows down the action that caused it.
  hooks.onNotified = async (userId, n) => {
    if (!userId || userId === "admin" || !emailReady()) return;
    const category = categorize(n);
    const prefs = await prefsOf(userId);
    if (!prefs.email[category]) return;
    const user = await col("users").findOne({ user_id: userId }, { projection: { _id: 0, email: 1, name: 1, test_account: 1 } });
    if (!user || !user.email) return;
    const d = { id: uuid(), notification_id: n.id, user_id: userId, channel: "email", category, to: user.email, subject: n.title,
      status: "queued", attempts: 0, error: "", created_at: nowIso(), sent_at: "" };
    // Test accounts use @huniaja.test, which cannot receive mail: record and skip.
    if (user.test_account || /@huniaja\.test$/i.test(user.email)) d.status = "skipped", d.error = "Alamat akun tes tidak menerima email";
    await col("notification_deliveries").insertOne({ ...d });
    if (d.status === "queued") {
      const p = sendEmail(d, n, user).finally(() => pending.delete(p));
      pending.add(p);
    }
  };

  async function sendEmail(d, n, user) {
    const link = n.link ? (n.link.startsWith("http") ? n.link : siteUrl + n.link) : siteUrl + "/dashboard";
    const { html, text } = renderEmail({ title: n.title, body: n.body, link, category: d.category, siteUrl, sentAt: d.created_at, cta: n.cta });
    try {
      const r = await fetchImpl("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${emailConf.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": d.id },
        body: JSON.stringify({ from: emailConf.from, to: [user.email], subject: n.title.slice(0, 150), html, text }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((body && (body.message || body.error)) || `HTTP ${r.status}`);
      await col("notification_deliveries").updateOne({ id: d.id }, { $set: { status: "sent", attempts: 1, provider_id: str(body.id), sent_at: nowIso() } });
    } catch (e) {
      await col("notification_deliveries").updateOne({ id: d.id }, { $set: { status: "failed", attempts: 1, error: String(e.message || e).slice(0, 200) } });
    }
  }
  const flushDeliveries = () => Promise.all([...pending]);

  // Super admin: send one test email to prove the provider works. Waits for the result.
  route("POST", "/api/admin/notification-test", async (ctx) => {
    await requireSuperAdmin(ctx);
    if (!emailReady()) throw new HttpError(409, "Email belum diaktifkan: EMAIL_API_KEY dan EMAIL_FROM belum diisi di server");
    const b = await readJson(ctx.req);
    const to = str(b.to).trim().toLowerCase();
    if (!/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(to) || to.length > 200) throw new HttpError(400, "Alamat email tidak valid");
    if (/@huniaja\.test$/i.test(to)) throw new HttpError(400, "Alamat akun tes tidak bisa menerima email");
    const n = { id: uuid(), title: "Email Huniaja sudah aktif", body: "Kalau email ini sampai di kotak masuk Anda, notifikasi email Huniaja sudah berjalan dengan baik.\nKabar penting soal transaksi, tagihan, dokumen, dan jadwal kini bisa dikirim lewat email.\nSetiap pengguna memilih sendiri kabar mana yang ingin diterima di Pengaturan notifikasi.\nEmail ini tidak perlu dibalas.", link: "/dashboard?menu=notifikasi", cta: "Buka pengaturan notifikasi" };
    const d = { id: uuid(), notification_id: n.id, user_id: "", channel: "email", category: "test", to, subject: n.title,
      status: "queued", attempts: 0, error: "", created_at: nowIso(), sent_at: "", test: true };
    await col("notification_deliveries").insertOne({ ...d });
    await sendEmail(d, n, { email: to });
    const out = await col("notification_deliveries").findOne({ id: d.id }, NO_ID);
    await audit(ctx, "notification.test_sent", "notification_deliveries", d.id, null, { to, status: out.status, error: out.error || "" });
    return { ok: out.status === "sent", status: out.status, error: out.error || "", provider_id: out.provider_id || "" };
  });

  route("GET", "/api/notification-preferences", async (ctx) => {
    const a = await requireUser(ctx);
    const prefs = await prefsOf(a.id);
    return {
      categories: Object.entries(NOTIF_CATEGORIES).map(([key, label]) => ({ key, label })),
      channels: {
        in_app: { label: "Di Huniaja (lonceng)", available: true, note: "Selalu aktif" },
        email: { label: "Email", available: emailReady(), note: emailReady() ? `Dikirim ke ${a.email}` : "Pengiriman email belum diaktifkan oleh Huniaja" },
        whatsapp: { label: "WhatsApp", available: false, note: "Belum tersedia: Huniaja belum terhubung ke penyedia WhatsApp resmi" },
      },
      email: prefs.email, whatsapp: prefs.whatsapp, updated_at: prefs.updated_at,
    };
  });

  route("PUT", "/api/notification-preferences", async (ctx) => {
    const a = await requireUser(ctx);
    const b = await readJson(ctx.req);
    const cur = await prefsOf(a.id);
    const pick = (src, base) => Object.fromEntries(Object.keys(NOTIF_CATEGORIES).map((k) => [k, src && typeof src[k] === "boolean" ? src[k] : base[k]]));
    const next = { email: pick(b.email, cur.email), whatsapp: pick(b.whatsapp, cur.whatsapp) };
    await col("notification_preferences").replaceOne({ user_id: a.id }, { user_id: a.id, ...next, updated_at: nowIso() }, { upsert: true });
    await audit(ctx, "notification.preferences_updated", "notification_preferences", a.id, { email: cur.email, whatsapp: cur.whatsapp }, next);
    return { ok: true, ...next };
  });

  route("GET", "/api/admin/notification-deliveries", async (ctx) => {
    await requireAdmin(ctx);
    const q = {};
    if (ctx.query.get("status")) q.status = ctx.query.get("status");
    const list = await col("notification_deliveries").find(q, NO_ID).sort({ created_at: -1 }).limit(200).toArray();
    const count = async (s) => col("notification_deliveries").countDocuments({ status: s });
    return { email_ready: emailReady(), counts: { sent: await count("sent"), failed: await count("failed"), skipped: await count("skipped"), queued: await count("queued") }, items: list };
  });

  // ======================================================================
  // Transaction health monitor (read only)
  // ======================================================================
  const OPEN = ["active", "on_hold", "disputed"];
  const ms = (iso) => (iso ? new Date(iso).getTime() : NaN);
  const day = (d) => new Date(d).toISOString().slice(0, 10);

  async function relatedFor(ids) {
    const byTx = (list) => {
      const m = new Map();
      list.forEach((x) => m.set(x.transaction_id, [...(m.get(x.transaction_id) || []), x]));
      return m;
    };
    if (!ids.length) return { pay: new Map(), docs: new Map(), legal: new Map(), appt: new Map(), disp: new Map(), ho: new Map(), fin: new Map(), book: new Map() };
    const q = { transaction_id: { $in: ids } };
    const [pay, docs, legal, appt, disp, ho, fin] = await Promise.all([
      col("payments").find({ ...q, status: { $in: ["pending", "rejected"] } }, NO_ID).toArray(),
      col("documents").find(q, { projection: { _id: 0, id: 1, transaction_id: 1, category: 1, category_label: 1, title: 1, status: 1, expires_at: 1 } }).toArray(),
      col("legal_processes").find(q, NO_ID).toArray(),
      col("appointments").find(q, NO_ID).toArray(),
      col("transaction_disputes").find({ ...q, status: "open" }, NO_ID).toArray(),
      col("handover_records").find(q, NO_ID).toArray(),
      col("financing_applications").find(q, NO_ID).toArray(),
    ]);
    return { pay: byTx(pay), docs: byTx(docs), legal: byTx(legal), appt: byTx(appt), disp: byTx(disp), ho: byTx(ho), fin: byTx(fin) };
  }

  function healthOf(tx, rel, now = Date.now()) {
    const issues = [];
    const add = (severity, kind, title, detail, tab) => issues.push({ severity, severity_label: SEVERITY[severity], kind, title, detail, tab: tab || "ringkasan" });
    const g = (m) => m.get(tx.id) || [];
    if (tx.status === "disputed" || g(rel.disp).length) add("high", "dispute", "Ada sengketa terbuka", g(rel.disp).map((d) => `${d.code}: ${d.reason.slice(0, 80)}`).join("; ") || "Menunggu keputusan admin", "ringkasan");
    if (tx.status === "on_hold") add("medium", "on_hold", "Transaksi ditahan", tx.hold_reason || "", "ringkasan");
    const idle = Math.floor((now - ms(tx.updated_at)) / DAY);
    if (tx.status === "active" && idle >= 14) add(idle >= 30 ? "high" : "medium", "stuck", `Tidak ada perubahan ${idle} hari`, `Tahap: ${stageLabel(tx.stage, tx.type)}`, "booking");
    for (const p of g(rel.pay)) {
      if (!p.due_date) continue;
      const late = Math.floor((now - ms(p.due_date + "T23:59:59+07:00")) / DAY);
      if (late >= 0) add(late >= 7 ? "high" : "medium", "payment_overdue", `Tagihan lewat jatuh tempo ${late + 1} hari`, `${p.description}, ${p.status === "rejected" ? "bukti ditolak" : "belum dibayar"}`, "bayar");
    }
    for (const d of g(rel.docs)) {
      const st = d.status === "verified" ? "approved" : d.status;
      const exp = ms(d.expires_at);
      if (st === "expired" || (st === "approved" && exp < now)) add("medium", "doc_expired", `Dokumen kedaluwarsa: ${d.title || d.category_label}`, "Perlu diunggah ulang", "dokumen");
      else if (st === "approved" && exp - now < 14 * DAY) add("low", "doc_expiring", `Dokumen segera kedaluwarsa: ${d.title || d.category_label}`, `Berlaku sampai ${day(exp)}`, "dokumen");
      else if (["rejected", "revision_required"].includes(st)) add("low", "doc_rejected", `Dokumen perlu diperbaiki: ${d.title || d.category_label}`, "", "dokumen");
    }
    for (const s of g(rel.legal)) {
      if (["done", "not_applicable"].includes(s.status)) continue;
      if (s.status === "issue") add("high", "legal_issue", `Masalah legal: ${s.label}`, s.evidence_note || "", "legal");
      else if (s.due_date && ms(s.due_date + "T23:59:59+07:00") < now) add("medium", "legal_overdue", `Tahap legal lewat tenggat: ${s.label}`, `Tenggat ${s.due_date}`, "legal");
    }
    for (const a of g(rel.appt)) {
      const st = a.status === "done" ? "completed" : a.status;
      if (["completed", "cancelled"].includes(st)) continue;
      const t = ms(a.at);
      if (t < now - DAY) add("medium", "appointment_unclosed", `${a.kind_label} sudah lewat tapi belum ditandai selesai`, day(t), "jadwal");
      else if (t > now && t - now < 3 * DAY) {
        const waiting = (a.attendees || []).filter((x) => x.status === "pending").map((x) => x.name || x.role);
        const declined = (a.attendees || []).filter((x) => x.status === "declined").map((x) => x.name || x.role);
        if (declined.length) add("high", "attendance_declined", `${a.kind_label}: ada pihak tidak bisa hadir`, declined.join(", "), "jadwal");
        else if (waiting.length) add("low", "attendance_pending", `${a.kind_label} ${day(t)}: belum konfirmasi hadir`, waiting.join(", "), "jadwal");
      }
    }
    const ho = g(rel.ho)[0];
    if (ho && ho.buyer_confirmation && ho.buyer_confirmation.status === "issues") add("medium", "handover_issues", "Pembeli mencatat kekurangan unit", ho.buyer_confirmation.note || "", "jadwal");
    const fins = g(rel.fin);
    if (tx.type === "kpr" && fins.length && fins.every((f) => ["rejected", "cancelled"].includes(f.status))) add("high", "financing_rejected", "Semua pengajuan KPR ditolak atau batal", "Perlu bank lain atau ganti cara bayar", "kpr");
    const order = { high: 0, medium: 1, low: 2 };
    issues.sort((x, y) => order[x.severity] - order[y.severity]);
    const level = issues.length ? issues[0].severity : "ok";
    return { level, level_label: level === "ok" ? "Sehat" : SEVERITY[level], issues };
  }

  async function healthList(filter = {}) {
    const q = { status: { $in: OPEN } };
    if (filter.developer) q.developer_id = filter.developer;
    if (filter.agent) q.agent_id = filter.agent;
    const txs = await col("transactions").find(q, NO_ID).limit(5000).toArray();
    const rel = await relatedFor(txs.map((t) => t.id));
    const now = Date.now();
    return txs.map((t) => ({ tx: t, health: healthOf(t, rel, now) }));
  }

  route("GET", "/api/admin/transaction-health", async (ctx) => {
    await requireAdmin(ctx);
    const lv = ctx.query.get("level") || "";
    const list = await healthList({ developer: ctx.query.get("developer") || "", agent: ctx.query.get("agent") || "" });
    const count = (l) => list.filter((x) => x.health.level === l).length;
    const kinds = {};
    for (const x of list) {
      for (const i of x.health.issues) {
        if (!kinds[i.kind]) kinds[i.kind] = { kind: i.kind, label: KIND_LABEL[i.kind] || i.kind, count: 0 };
        kinds[i.kind].count++;
      }
    }
    return {
      summary: { open: list.length, high: count("high"), medium: count("medium"), low: count("low"), ok: count("ok") },
      by_kind: Object.values(kinds).sort((a, b) => b.count - a.count),
      items: list.filter((x) => x.health.level !== "ok" && (!lv || x.health.level === lv))
        .sort((a, b) => ({ high: 0, medium: 1, low: 2 })[a.health.level] - ({ high: 0, medium: 1, low: 2 })[b.health.level])
        .slice(0, 300)
        .map(({ tx, health }) => ({ id: tx.id, code: tx.code, project_name: tx.project_name, unit_code: tx.unit_code, buyer_name: tx.buyer_name,
          status: tx.status, status_label: TX_STATUS[tx.status], stage_label: stageLabel(tx.stage, tx.type), updated_at: tx.updated_at, ...health })),
      note: "Pemantau hanya membaca data dan memberi tanda. Status transaksi tidak pernah diubah otomatis.",
    };
  });

  route("GET", "/api/tx/:id/health", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!OPEN.includes(tx.status)) return { level: "ok", level_label: "Sehat", issues: [], closed: true };
    const rel = await relatedFor([tx.id]);
    // Agents never see the buyer's personal documents, so not their warnings either.
    if (role === "agent" && rel.docs.get(tx.id)) rel.docs.set(tx.id, rel.docs.get(tx.id).filter((d) => !(DOC_CATEGORIES[d.category] || {}).personal));
    return healthOf(tx, rel);
  });

  // ======================================================================
  // Automation engine (idempotent reminders)
  // ======================================================================
  async function automationSettings() {
    const s = await col("settings").findOne({ key: "automation" }, NO_ID);
    const enabled = (s && s.enabled) || {};
    return Object.fromEntries(Object.keys(RULES).map((k) => [k, enabled[k] !== false]));
  }

  // Each rule returns reminders; the engine sends the ones whose key was never used.
  async function collect(rule, now) {
    const out = [];
    const txs = await col("transactions").find({ status: { $in: OPEN } }, NO_ID).limit(5000).toArray();
    const byId = new Map(txs.map((t) => [t.id, t]));
    const ids = txs.map((t) => t.id);
    if (!ids.length) return out;
    const inTx = { transaction_id: { $in: ids } };
    if (rule === "payment_due" || rule === "payment_overdue") {
      const pays = await col("payments").find({ ...inTx, status: { $in: ["pending", "rejected"] } }, NO_ID).toArray();
      for (const p of pays) {
        if (!p.due_date) continue;
        const due = ms(p.due_date + "T23:59:59+07:00");
        const tx = byId.get(p.transaction_id);
        if (rule === "payment_due" && due > now && due - now <= 3 * DAY) {
          out.push({ key: `payment_due:${p.id}:${p.due_date}`, tx, to: [tx.buyer_id, tx.developer_id], title: `Tagihan ${tx.code} jatuh tempo ${p.due_date}`, body: `${p.description}. Abaikan bila sudah dibayar dan buktinya diunggah.`, link: `/dashboard?menu=transaksi&tx=${tx.id}&tab=bayar` });
        }
        if (rule === "payment_overdue" && due < now) {
          out.push({ key: `payment_overdue:${p.id}:${p.due_date}`, tx, to: [tx.buyer_id, tx.developer_id, "admin"], title: `Tagihan ${tx.code} lewat jatuh tempo`, body: `${p.description}, jatuh tempo ${p.due_date}.`, link: `/dashboard?menu=transaksi&tx=${tx.id}&tab=bayar` });
        }
      }
    }
    if (rule === "document_expiring") {
      const docs = await col("documents").find({ ...inTx, status: { $in: ["approved", "verified"] } }, NO_ID).toArray();
      for (const d of docs) {
        const exp = ms(d.expires_at);
        if (!(exp > now && exp - now <= 14 * DAY)) continue;
        const tx = byId.get(d.transaction_id);
        out.push({ key: `document_expiring:${d.id}:${d.expires_at}`, tx, to: [DOC_CATEGORIES[d.category] && DOC_CATEGORIES[d.category].personal ? tx.buyer_id : d.uploaded_by_id, tx.developer_id], title: `Dokumen ${d.title || d.category_label} segera kedaluwarsa`, body: `Berlaku sampai ${day(exp)} (${tx.code}). Siapkan versi baru.`, link: `/dashboard?menu=transaksi&tx=${tx.id}&tab=dokumen` });
      }
    }
    if (rule === "appointment_reminder" || rule === "attendance_pending") {
      const appts = await col("appointments").find({ ...inTx, status: { $in: ["scheduled", "rescheduled", "confirmed"] } }, NO_ID).toArray();
      for (const a of appts) {
        const t = ms(a.at);
        const tx = byId.get(a.transaction_id);
        if (rule === "appointment_reminder" && t > now && t - now <= DAY) {
          out.push({ key: `appointment_reminder:${a.id}:${a.at}`, tx, to: txParties(tx), title: `Pengingat: ${a.kind_label} besok`, body: `${new Date(a.at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB, ${a.place || ""}`, link: `/dashboard?menu=transaksi&tx=${tx.id}&tab=jadwal` });
        }
        if (rule === "attendance_pending" && t > now && t - now <= 3 * DAY) {
          for (const x of (a.attendees || []).filter((y) => y.status === "pending" && y.user_id)) {
            out.push({ key: `attendance_pending:${a.id}:${a.at}:${x.user_id}`, tx, to: [x.user_id], title: `Mohon konfirmasi kehadiran ${a.kind_label.toLowerCase()}`, body: `${tx.code}, ${new Date(a.at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`, link: `/dashboard?menu=transaksi&tx=${tx.id}&tab=jadwal` });
          }
        }
      }
    }
    if (rule === "legal_overdue") {
      const steps = await col("legal_processes").find({ ...inTx, status: { $in: ["pending", "in_progress"] } }, NO_ID).toArray();
      for (const s of steps) {
        if (!s.due_date || ms(s.due_date + "T23:59:59+07:00") >= now) continue;
        const tx = byId.get(s.transaction_id);
        out.push({ key: `legal_overdue:${s.id}:${s.due_date}`, tx, to: [tx.developer_id, "admin"], title: `Tahap legal ${tx.code} lewat tenggat`, body: `${s.label}, tenggat ${s.due_date}`, link: `/dashboard?menu=transaksi&tx=${tx.id}&tab=legal` });
      }
    }
    if (rule === "stuck_transaction") {
      for (const tx of txs) {
        if (tx.status !== "active") continue;
        const idle = now - ms(tx.updated_at);
        if (idle < 14 * DAY) continue;
        // Once per transaction per 14-day period without change.
        out.push({ key: `stuck_transaction:${tx.id}:${tx.updated_at}:${Math.floor(idle / (14 * DAY))}`, tx, to: [tx.developer_id, "admin"], title: `Transaksi ${tx.code} belum bergerak ${Math.floor(idle / DAY)} hari`, body: `Tahap: ${stageLabel(tx.stage, tx.type)}. Perbarui tahapnya atau beri catatan.`, link: `/dashboard?menu=transaksi&tx=${tx.id}` });
      }
    }
    return out;
  }

  let running = null;
  async function runAutomation(only, trigger = "timer") {
    if (running) return { skipped: true, reason: "Sedang berjalan" };
    running = (async () => {
      const settings = await automationSettings();
      const now = Date.now();
      const results = [];
      for (const rule of Object.keys(RULES)) {
        if (only && rule !== only) continue;
        if (!only && !settings[rule]) continue;
        const t0 = Date.now();
        const r = { id: uuid(), rule, trigger, found: 0, sent: 0, already: 0, errors: 0, error: "", at: nowIso() };
        try {
          const items = await collect(rule, now);
          r.found = items.length;
          for (const it of items) {
            if (await col("automation_runs").findOne({ key: it.key }, NO_ID)) {
              r.already++;
              continue;
            }
            try {
              // Claim the key first; a unique index makes a second claim fail, so a reminder
              // can't go out twice even if two runs overlap.
              await col("automation_runs").insertOne({ key: it.key, rule, transaction_id: it.tx.id, at: nowIso(), recipients: it.to.filter(Boolean).length });
            } catch (e) {
              r.already++;
              continue;
            }
            await h.notify(it.to.filter((x) => x && !String(x).startsWith("admin:")), { title: it.title, body: it.body, tx: it.tx, link: it.link, kind: "action", sender: "Pengingat otomatis" });
            r.sent++;
          }
        } catch (e) {
          r.errors++;
          r.error = String(e.message || e).slice(0, 200);
        }
        r.ms = Date.now() - t0;
        await col("automation_logs").insertOne({ ...r });
        results.push(r);
      }
      return { ok: true, results };
    })();
    try {
      return await running;
    } finally {
      running = null;
    }
  }

  route("GET", "/api/admin/automation", async (ctx) => {
    await requireAdmin(ctx);
    const settings = await automationSettings();
    const logs = await col("automation_logs").find({}, NO_ID).sort({ at: -1 }).limit(100).toArray();
    return {
      timer: cfg.automation !== false, interval_minutes: 15,
      rules: Object.entries(RULES).map(([key, r]) => {
        const last = logs.find((l) => l.rule === key);
        return { key, label: r.label, who: r.who, enabled: settings[key], last_run: last || null };
      }),
      logs: logs.slice(0, 50),
      note: "Aturan hanya mengirim pengingat. Tidak ada status transaksi yang diubah otomatis. Satu pengingat tidak pernah dikirim dua kali untuk hal yang sama.",
    };
  });

  route("PATCH", "/api/admin/automation/:rule", async (ctx) => {
    await requireSuperAdmin(ctx);
    if (!RULES[ctx.params.rule]) throw new HttpError(404, "Aturan tidak ditemukan");
    const b = await readJson(ctx.req);
    const before = await automationSettings();
    const enabled = { ...before, [ctx.params.rule]: !!b.enabled };
    await col("settings").replaceOne({ key: "automation" }, { key: "automation", enabled, updated_at: nowIso() }, { upsert: true });
    await audit(ctx, "automation.rule_toggled", "settings", ctx.params.rule, { enabled: before[ctx.params.rule] }, { enabled: !!b.enabled });
    return { ok: true, enabled: !!b.enabled };
  });

  route("POST", "/api/admin/automation/run", async (ctx) => {
    await requireSuperAdmin(ctx);
    const b = await readJson(ctx.req);
    if (b.rule && !RULES[b.rule]) throw new HttpError(404, "Aturan tidak ditemukan");
    const out = await runAutomation(b.rule || "", "manual");
    await audit(ctx, "automation.run_manual", "automation_logs", b.rule || "all", null, { results: (out.results || []).map((r) => ({ rule: r.rule, sent: r.sent, already: r.already, errors: r.errors })) });
    return out;
  });

  let timer = null;
  if (cfg.automation !== false && !cfg.noTimers) {
    timer = setInterval(() => runAutomation("", "timer").catch((e) => console.error("[automation]", e.message)), 15 * 60 * 1000);
    if (timer.unref) timer.unref();
  }

  // ======================================================================
  // Audit chain verification and system health
  // ======================================================================
  let lastVerify = null;
  route("GET", "/api/admin/audit-logs/verify", async (ctx) => {
    await requireSuperAdmin(ctx);
    lastVerify = await verifyAuditChain();
    await audit(ctx, "audit.verified", "audit_logs", "", null, { ok: lastVerify.ok, checked: lastVerify.checked, problem: lastVerify.problem });
    return lastVerify;
  });

  route("GET", "/api/admin/system-health", async (ctx) => {
    await requireSuperAdmin(ctx);
    const t0 = Date.now();
    let db = { ok: true, ping_ms: 0, error: "" };
    try {
      await col("settings").findOne({ key: "__ping__" }, NO_ID);
      db.ping_ms = Date.now() - t0;
    } catch (e) {
      db = { ok: false, ping_ms: Date.now() - t0, error: "Database tidak menjawab" };
    }
    const counts = {};
    for (const c of ["users", "projects", "property_units", "transactions", "payments", "documents", "notifications", "audit_logs", "messages"]) {
      counts[c] = await col(c).countDocuments({});
    }
    const m = metrics.snapshot();
    const lastAuto = await col("automation_logs").find({}, NO_ID).sort({ at: -1 }).limit(1).toArray();
    const mem = process.memoryUsage();
    const deliveries = { failed: await col("notification_deliveries").countDocuments({ status: "failed" }), sent: await col("notification_deliveries").countDocuments({ status: "sent" }) };
    return {
      at: nowIso(),
      server: { node: process.version, uptime_s: Math.round(process.uptime()), memory_mb: Math.round(mem.rss / 1048576), heap_mb: Math.round(mem.heapUsed / 1048576) },
      database: db,
      counts,
      requests: { since: m.since, total: m.requests, slowest: m.routes.slice(0, 15), errors_recent: m.errors },
      audit: lastVerify || { checked_at: "", note: "Belum dicek sejak server menyala. Tekan Cek keutuhan." },
      automation: { timer: cfg.automation !== false, last: lastAuto[0] || null },
      // Booleans only: whether each integration has its settings. Values are never shown.
      integrations: [
        { key: "midtrans", label: "Midtrans (pembayaran)", configured: !!(cfg.midtrans && cfg.midtrans.serverKey), detail: cfg.midtrans && cfg.midtrans.serverKey ? (cfg.midtrans.env === "production" ? "produksi" : "sandbox") : "kunci belum diisi" },
        { key: "email", label: "Email notifikasi (Resend)", configured: emailReady(), detail: emailReady() ? `${deliveries.sent} terkirim, ${deliveries.failed} gagal` : "EMAIL_API_KEY dan EMAIL_FROM belum diisi" },
        { key: "encryption", label: "Enkripsi file dokumen", configured: !!process.env.DOC_ENCRYPTION_KEY, detail: process.env.DOC_ENCRYPTION_KEY ? "aktif untuk file baru" : "DOC_ENCRYPTION_KEY belum diisi" },
        { key: "whatsapp", label: "WhatsApp otomatis", configured: false, detail: "belum ada penyedia resmi" },
        { key: "signature", label: "Tanda tangan elektronik tersertifikasi", configured: false, detail: "belum ada penyedia PSrE" },
      ],
      backup: { note: "Cadangan data mengikuti paket MongoDB Atlas. Paket gratis (M0) tidak punya cadangan otomatis; cek di Atlas > Backup." },
    };
  });

  // ======================================================================
  // Communication center (admin): open disputes, complaints, support chats
  // ======================================================================
  route("GET", "/api/admin/communications", async (ctx) => {
    await requireAdmin(ctx);
    const disputes = await col("transaction_disputes").find({ status: "open" }, NO_ID).sort({ created_at: -1 }).limit(200).toArray();
    const complaints = await col("complaints").find({ status: { $in: ["open", "in_progress"] } }, NO_ID).sort({ updated_at: -1 }).limit(200).toArray();
    const since = new Date(Date.now() - 30 * DAY);
    const msgs = await col("messages").find({ at: { $gt: since } }, NO_ID).sort({ at: -1 }).limit(1000).toArray();
    // Latest message per conversation (transaction + channel); support chats first.
    const threads = new Map();
    for (const mm of msgs) {
      const k = `${mm.transaction_id}:${mm.channel}`;
      if (!threads.has(k)) threads.set(k, { transaction_id: mm.transaction_id, channel: mm.channel, last: { body: mm.body.slice(0, 160), sender_name: mm.sender_name, sender_role: mm.sender_role, at: mm.at }, count: 0, waiting_admin: false });
      const t = threads.get(k);
      t.count++;
    }
    const txIds = [...new Set([...threads.values()].map((t) => t.transaction_id).concat(disputes.map((d) => d.transaction_id)))];
    const txs = txIds.length ? await col("transactions").find({ id: { $in: txIds } }, { projection: { _id: 0, id: 1, code: 1, project_name: 1 } }).toArray() : [];
    const txMap = new Map(txs.map((t) => [t.id, t]));
    const list = [...threads.values()].map((t) => ({ ...t, code: (txMap.get(t.transaction_id) || {}).code || "", project_name: (txMap.get(t.transaction_id) || {}).project_name || "",
      waiting_admin: t.channel === "support" && t.last.sender_role !== "admin" }));
    list.sort((a, b) => (b.waiting_admin - a.waiting_admin) || (new Date(b.last.at) - new Date(a.last.at)));
    return {
      summary: { disputes: disputes.length, complaints: complaints.length, support_waiting: list.filter((t) => t.waiting_admin).length, conversations: list.length },
      disputes: disputes.map((d) => ({ id: d.id, code: d.code, transaction_id: d.transaction_id, transaction_code: d.transaction_code, kind: d.kind, reason: d.reason, opened_by_name: d.opened_by_name, opened_by_role: d.opened_by_role, created_at: d.created_at, days: Math.floor((Date.now() - ms(d.created_at)) / DAY) })),
      complaints: complaints.map((c) => ({ id: c.id, subject: c.subject, user_name: c.user_name, user_role: c.user_role, status: c.status, transaction_code: c.transaction_code, updated_at: c.updated_at, replies: (c.replies || []).length, waiting_admin: !(c.replies || []).length || !c.replies[c.replies.length - 1].from_admin })),
      conversations: list.slice(0, 200),
    };
  });

  return { runAutomation, flushDeliveries, healthOf, healthList, relatedFor, categorize, stop: () => timer && clearInterval(timer), NOTIF_CATEGORIES, RULES };
}

module.exports = { register, renderEmail, NOTIF_CATEGORIES, RULES, KIND_LABEL, categorize };
