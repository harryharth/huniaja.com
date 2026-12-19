/* Phase 5: document center, financing (KPR) tracking, legal process, contracts,
 * electronic signatures, akad and handover.
 *
 * Ground rules:
 * - Huniaja records and monitors. It does not replace a notary, PPAT, bank or any official.
 *   Generated contract text is always a draft; a PPJB/AJB only counts as approved after an
 *   authorised person validated a final file uploaded to the deal.
 * - A bank approval is only recorded with evidence (the SP3K document in the deal).
 * - Certified electronic signatures need a registered provider (PSrE). Until one is connected,
 *   Huniaja offers in-app electronic approval and records wet-ink signing, and labels them as such.
 * - Private files are only reachable through the deal's permissions or a short-lived signed link.
 */
"use strict";
const crypto = require("crypto");

const FINANCING_TYPES = {
  kpr_konvensional: "KPR konvensional", kpr_syariah: "KPR syariah", kpr_subsidi: "KPR subsidi (FLPP)", kpa: "KPA (apartemen)",
  inhouse: "Cicilan developer (in-house)", other: "Lainnya",
};
const FIN_STATUS = {
  draft: "Draf", submitted: "Diajukan ke bank", under_review: "Diperiksa bank", survey: "Survei / penilaian",
  approved: "Disetujui bank", rejected: "Ditolak bank", cancelled: "Dibatalkan",
};
const FIN_NEXT = {
  draft: ["submitted", "cancelled"],
  submitted: ["under_review", "survey", "approved", "rejected", "cancelled"],
  under_review: ["survey", "approved", "rejected", "cancelled"],
  survey: ["under_review", "approved", "rejected", "cancelled"],
  approved: ["cancelled"], rejected: [], cancelled: [],
};
const FIN_ACTIVE = ["submitted", "under_review", "survey"];
const BANK_VERIFICATION = { pending: "Belum diperiksa", in_progress: "Sedang diperiksa", done: "Selesai", issue: "Ada kekurangan" };
const SURVEY_STATUS = { not_scheduled: "Belum dijadwalkan", scheduled: "Dijadwalkan", done: "Selesai", not_needed: "Tidak perlu" };
const FIN_REQUIRED_DOCS = ["ktp", "npwp", "kk", "slip_gaji", "dokumen_kpr"];

const LEGAL_STEPS = [
  { key: "property_docs", label: "Pemeriksaan dokumen properti", party: "Developer", docs: ["dokumen_properti", "dokumen_developer"] },
  { key: "party_identity", label: "Pemeriksaan identitas para pihak", party: "Developer", docs: ["ktp", "npwp", "kk"] },
  { key: "certificate_check", label: "Pemeriksaan sertifikat", party: "Notaris / PPAT", docs: ["sertifikat", "legal_check"] },
  { key: "ppjb_prep", label: "Persiapan PPJB", party: "Developer / notaris", docs: ["ppjb"] },
  { key: "ppjb_process", label: "Proses PPJB (penandatanganan)", party: "Notaris", docs: ["ppjb"] },
  { key: "ajb_prep", label: "Persiapan AJB", party: "PPAT", docs: ["ajb", "sertifikat"] },
  { key: "ajb_process", label: "Proses AJB (penandatanganan)", party: "PPAT", docs: ["ajb"] },
  { key: "legal_done", label: "Pencatatan legalitas selesai", party: "PPAT / developer", docs: ["sertifikat", "legal_check"] },
];
// Which steps do not apply by default per purchase method (staff can still change any step).
const LEGAL_SKIP = { secondary: ["ppjb_prep", "ppjb_process"] };
const STEP_STATUS = { pending: "Belum mulai", in_progress: "Berjalan", done: "Selesai", issue: "Ada masalah", not_applicable: "Tidak berlaku" };
const CHECK_STEPS = ["property_docs", "party_identity", "certificate_check"];

const CONTRACT_KINDS = { booking: "Surat pemesanan / booking", ppjb: "PPJB", ajb: "AJB", addendum: "Addendum", other: "Lainnya" };
const CONTRACT_STATUS = {
  draft: "Draf", under_review: "Ditinjau para pihak", revision_required: "Perlu revisi", approved: "Disetujui",
  signing: "Proses tanda tangan", signed: "Sudah ditandatangani", cancelled: "Dibatalkan",
};
// Deeds that only count once an authorised person (notary/PPAT) validated a final file.
const NEEDS_VALIDATION = ["ppjb", "ajb", "addendum"];
const SIGN_METHODS = {
  electronic_approval: { label: "Persetujuan elektronik di Huniaja", certified: false,
    note: "Tanda tangan elektronik tidak tersertifikasi: penanda tangan masuk ke akun, membaca berkas, mengetik nama, dan menyetujui. Huniaja mencatat waktu, alamat IP, perangkat, dan sidik berkas (SHA-256)." },
  wet_ink: { label: "Tanda tangan basah (dicatat)", certified: false,
    note: "Ditandatangani langsung, misalnya di depan notaris/PPAT. Hasil pindaian diunggah sebagai bukti." },
  certified: { label: "Tanda tangan elektronik tersertifikasi (PSrE)", certified: true,
    note: "Lewat penyelenggara sertifikasi elektronik yang terdaftar. Belum aktif sampai penyedia dihubungkan." },
};
const SIGN_STATUS = { waiting: "Menunggu giliran", pending: "Menunggu tanda tangan", signed: "Sudah ditandatangani", declined: "Ditolak", cancelled: "Dibatalkan" };
// Candidate certified providers. None is connected; the list helps choose one.
const SIGN_PROVIDERS = [
  { key: "privy", label: "Privy" }, { key: "vida", label: "VIDA" }, { key: "peruri", label: "Peruri Sign" },
  { key: "digisign", label: "Digisign" }, { key: "tekenaja", label: "TekenAja" },
];

const HANDOVER_CHECKLIST = [
  ["kunci", "Kunci unit lengkap"], ["listrik", "Listrik dan meteran berfungsi"], ["air", "Air bersih mengalir"],
  ["dinding", "Dinding dan cat rapi"], ["lantai", "Lantai dan keramik baik"], ["pintu_jendela", "Pintu dan jendela berfungsi"],
  ["atap", "Atap dan plafon tidak bocor"], ["sanitasi", "Kamar mandi dan saluran air baik"], ["kebersihan", "Unit bersih"],
  ["garansi", "Kartu garansi / dokumen pemeliharaan diserahkan"],
];
const HANDOVER_STATUS = {
  preparing: "Persiapan", scheduled: "Dijadwalkan", ready: "Siap diserahkan", handed_over: "Sudah diserahterimakan", issues: "Ada catatan pembeli",
};

const PRIVACY_VERSION = "2026-12-19";
const PRIVACY_NOTICE = [
  "Dokumen pribadi (KTP, NPWP, Kartu Keluarga, slip gaji, dokumen KPR) dipakai hanya untuk transaksi ini: verifikasi identitas, pengajuan pembiayaan, dan proses legal.",
  "Yang bisa membuka: Anda, developer transaksi ini, dan admin Huniaja. Agen tidak bisa melihat dokumen pribadi.",
  "Setiap kali dokumen dibuka atau diunduh, waktunya dan siapa yang membuka dicatat.",
  "File disimpan tertutup, hanya dibuka lewat tautan sementara yang berlaku 5 menit.",
  "Jika transaksi batal, dokumen pribadi dihapus setelah masa simpan berakhir. Anda bisa meminta penghapusan lebih awal lewat admin.",
  "Huniaja adalah platform pengelolaan transaksi, bukan notaris, PPAT, atau bank.",
];
const LINK_MINUTES = 5;

function register(h) {
  const { route, col, HttpError, readJson, audit, limiter, ipOf, requireSuperAdmin, actor, isAdmin, loadTx, addEvent, notify, txParties,
    readPrivateFile, sendBlob, readBlob, storeDocument, setDocStatus, logDocAccess, sha256, canSeeDoc, docStatus, expireDocs,
    DOC_CATEGORIES, DOC_STATUS, DOC_GROUPS, advanceSub, txDocIds, publicAppt, hasPrivacyConsent, esc, systemCtx, TX_TYPES, ROLE_NAME } = h;
  const { uuid, hex, nowIso, str, int, strList, NO_ID, formatPrice } = h.util;
  const staff = (role) => role === "admin" || role === "developer";
  const num = (v) => {
    const n = Number(String(v == null ? "" : v).replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  };
  const dateOnly = (v) => {
    if (!v) return "";
    const d = new Date(str(v));
    if (isNaN(d)) throw new HttpError(400, "Tanggal tidak valid");
    return d.toISOString().slice(0, 10);
  };
  const others = (tx, ctx, filter) => txParties(tx).filter((x) => x !== ctx.actor.id && (!filter || filter(x)));

  // =========================================================================
  // Privacy notice and consent
  // =========================================================================
  route("GET", "/api/privacy-notice", async () => ({ version: PRIVACY_VERSION, points: PRIVACY_NOTICE }));

  route("POST", "/api/tx/:id/privacy-consent", async (ctx) => {
    const { a, tx } = await loadTx(ctx, ctx.params.id);
    const b = await readJson(ctx.req);
    if (b.agree !== true) throw new HttpError(400, "Centang persetujuan dulu");
    if (await hasPrivacyConsent(a.id, tx.id)) return { ok: true, already: true };
    const rec = { id: uuid(), user_id: a.id, transaction_id: tx.id, version: PRIVACY_VERSION, at: nowIso(), ip: ipOf(ctx.req),
      user_agent: str(ctx.req.headers["user-agent"]).slice(0, 200), withdrawn_at: "" };
    await col("privacy_consents").insertOne({ ...rec });
    await audit(ctx, "privacy.consented", "privacy_consents", rec.id, null, { transaction_id: tx.id, version: PRIVACY_VERSION });
    return { ok: true };
  });

  route("DELETE", "/api/tx/:id/privacy-consent", async (ctx) => {
    const { a, tx } = await loadTx(ctx, ctx.params.id);
    await col("privacy_consents").updateMany({ user_id: a.id, transaction_id: tx.id, withdrawn_at: { $in: [null, ""] } }, { $set: { withdrawn_at: nowIso() } });
    await audit(ctx, "privacy.withdrawn", "privacy_consents", tx.id, null, { transaction_id: tx.id });
    await notify(["admin"], { title: `Persetujuan privasi ditarik ${tx.code}`, body: "Pembeli menarik persetujuan. Tinjau apakah dokumen pribadinya perlu dihapus.", tx, kind: "warning" });
    return { ok: true };
  });

  // =========================================================================
  // Document center: every category the deal expects, with its status
  // =========================================================================
  route("GET", "/api/tx/:id/document-center", async (ctx) => {
    const { a, tx, role } = await loadTx(ctx, ctx.params.id);
    await expireDocs(tx);
    const docs = (await col("documents").find({ transaction_id: tx.id, is_deleted: { $ne: true } }, NO_ID).sort({ created_at: 1 }).toArray())
      .filter((d) => canSeeDoc(role, d));
    const groups = Object.entries(DOC_GROUPS).map(([key, label]) => {
      const cats = Object.entries(DOC_CATEGORIES).filter(([, c]) => (c.group || "lain") === key && !(role === "agent" && c.personal));
      const items = cats.map(([cat, c]) => {
        const list = docs.filter((d) => d.category === cat).map((d) => ({ ...d, status: docStatus(d), status_label: DOC_STATUS[docStatus(d)] }));
        const expected = (c.need || []).includes(tx.type);
        return { category: cat, label: c.label, personal: !!c.personal, expected, multi: !!c.multi, staff_only: !!c.staff, images: !!c.images,
          status: list.length ? list[list.length - 1].status : expected ? "not_uploaded" : "", documents: list };
      }).filter((x) => x.documents.length || x.expected);
      return { key, label, items };
    }).filter((g) => g.items.length);
    const flat = groups.flatMap((g) => g.items).filter((i) => i.expected);
    const count = (s) => flat.filter((i) => i.status === s).length;
    return {
      groups,
      summary: { expected: flat.length, approved: count("approved"), waiting: count("uploaded") + count("under_review"),
        missing: count("not_uploaded"), problem: count("rejected") + count("revision_required") + count("expired") },
      statuses: DOC_STATUS,
      consent: role === "buyer" ? { needed: true, given: await hasPrivacyConsent(a.id, tx.id), version: PRIVACY_VERSION, points: PRIVACY_NOTICE } : { needed: false },
      encryption: !!process.env.DOC_ENCRYPTION_KEY,
      link_minutes: LINK_MINUTES,
    };
  });

  // =========================================================================
  // Signed links: a private file opens through a random link valid for a few minutes
  // =========================================================================
  const tokenHash = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");

  route("POST", "/api/tx/:id/documents/:did/link", async (ctx) => {
    const { a, tx, role } = await loadTx(ctx, ctx.params.id);
    const doc = await col("documents").findOne({ id: ctx.params.did, transaction_id: tx.id, is_deleted: { $ne: true } }, NO_ID);
    if (!doc || !canSeeDoc(role, doc) || doc.retention_deleted) throw new HttpError(404, "Dokumen tidak ditemukan");
    limiter.hit("doclink:" + a.id, 300, 3600 * 1000);
    const b = await readJson(ctx.req).catch(() => ({}));
    const v = int(b.v, doc.current_version);
    const ver = await col("document_versions").findOne({ document_id: doc.id, version: v }, NO_ID);
    if (!ver) throw new HttpError(404, "Versi tidak ditemukan");
    const token = crypto.randomBytes(32).toString("base64url");
    const expires_at = new Date(Date.now() + LINK_MINUTES * 60000).toISOString();
    await col("document_links").insertOne({
      id: uuid(), token_hash: tokenHash(token), document_id: doc.id, transaction_id: tx.id, version: v, path: ver.path, filename: ver.filename,
      created_by: a.id, created_by_name: ctx.actor.name, created_by_role: role, created_at: nowIso(), expires_at, opened: 0,
    });
    await logDocAccess(ctx, doc, "link_created", v);
    return { url: `/api/doc-links/${token}`, expires_at, minutes: LINK_MINUTES };
  });

  route("GET", "/api/doc-links/:token", async (ctx) => {
    limiter.hit("doclinkopen:" + ipOf(ctx.req), 600, 3600 * 1000);
    const link = await col("document_links").findOne({ token_hash: tokenHash(ctx.params.token) }, NO_ID);
    if (!link || link.expires_at < nowIso()) throw new HttpError(410, "Tautan dokumen sudah kedaluwarsa. Buka lagi dari halaman transaksi.");
    const doc = await col("documents").findOne({ id: link.document_id }, NO_ID);
    if (!doc || doc.is_deleted || doc.retention_deleted) throw new HttpError(404, "Dokumen tidak ditemukan");
    await col("document_links").updateOne({ token_hash: link.token_hash }, { $inc: { opened: 1 }, $set: { last_opened_at: nowIso() } });
    const lctx = { req: ctx.req, actor: { id: link.created_by, name: link.created_by_name, role: link.created_by_role } };
    await logDocAccess(lctx, doc, "link_opened", link.version);
    return sendBlob(link.path, link.filename);
  });

  // =========================================================================
  // Financing (KPR) tracking
  // =========================================================================
  async function syncFinancing(ctx, tx) {
    const apps = await col("financing_applications").find({ transaction_id: tx.id }, NO_ID).toArray();
    const live = apps.filter((x) => x.status !== "cancelled" && x.status !== "draft");
    let status = tx.financing_status;
    const approved = apps.find((x) => x.status === "approved");
    if (approved) status = "approved";
    else if (live.some((x) => FIN_ACTIVE.includes(x.status))) status = "in_process";
    else if (live.length && live.every((x) => x.status === "rejected")) status = "rejected";
    else if (tx.type === "kpr") status = "not_started";
    const bank = (approved || live.find((x) => FIN_ACTIVE.includes(x.status)) || {}).bank_name || tx.financing_bank || "";
    if (status !== tx.financing_status || bank !== (tx.financing_bank || "")) {
      await col("transactions").updateOne({ id: tx.id }, { $set: { financing_status: status, financing_bank: bank, updated_at: nowIso() } });
      if (status !== tx.financing_status) {
        await addEvent(ctx, tx, { kind: "status", field: "financing_status", from: tx.financing_status, to: status, note: `Status KPR: ${FIN_STATUS[approved ? "approved" : ""] || status}${bank ? ` (${bank})` : ""}` });
      }
    }
  }

  // Agents follow progress but not the buyer's loan figures or the bank's reasons.
  const publicApp = (x, role) => {
    const out = { ...x, status_label: FIN_STATUS[x.status], type_label: FINANCING_TYPES[x.financing_type] || x.financing_type,
      bank_verification_label: BANK_VERIFICATION[x.bank_verification], survey_status_label: SURVEY_STATUS[x.survey_status] };
    if (role === "agent") for (const k of ["loan_amount", "tenor_months", "interest_info", "rejection_reason", "note", "approval_doc_id", "application_ref"]) delete out[k];
    return out;
  };

  route("GET", "/api/tx/:id/financing", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    const apps = await col("financing_applications").find({ transaction_id: tx.id }, NO_ID).sort({ created_at: 1 }).toArray();
    const events = await col("financing_status_events").find({ transaction_id: tx.id }, NO_ID).sort({ at: 1 }).toArray();
    const docs = role === "agent" ? [] : await col("documents").find({ transaction_id: tx.id, category: { $in: [...FIN_REQUIRED_DOCS, "sp3k"] }, is_deleted: { $ne: true } }, NO_ID).toArray();
    return {
      applies: tx.type === "kpr" || apps.length > 0,
      applications: apps.map((x) => ({ ...publicApp(x, role), events: events.filter((e) => e.application_id === x.id).map((e) => ({
        ...e, from_label: FIN_STATUS[e.from] || e.from, to_label: FIN_STATUS[e.to] || e.to, ...(role === "agent" ? { note: "" } : {}) })) })),
      required_docs: role === "agent" ? [] : FIN_REQUIRED_DOCS.map((k) => {
        const d = docs.find((x) => x.category === k);
        return { category: k, label: DOC_CATEGORIES[k].label, status: d ? docStatus(d) : "not_uploaded", status_label: DOC_STATUS[d ? docStatus(d) : "not_uploaded"] };
      }),
      sp3k_docs: docs.filter((d) => d.category === "sp3k").map((d) => ({ id: d.id, title: d.title, filename: d.filename, status: docStatus(d) })),
      can_edit: role !== "agent" && tx.status !== "cancelled",
      meta: { types: FINANCING_TYPES, status: FIN_STATUS, next: FIN_NEXT, bank_verification: BANK_VERIFICATION, survey: SURVEY_STATUS },
      notice: "Huniaja mencatat proses KPR, bukan memutuskan. Persetujuan bank hanya bisa dicatat dengan SP3K dari bank yang diunggah ke transaksi.",
    };
  });

  route("POST", "/api/tx/:id/financing", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (role === "agent") throw new HttpError(403, "Pengajuan KPR dicatat pembeli, developer, atau admin");
    if (["cancelled", "rejected", "expired"].includes(tx.status)) throw new HttpError(409, "Transaksi ini sudah ditutup");
    const b = await readJson(ctx.req);
    const bank = str(b.bank_name).trim().slice(0, 80);
    if (!bank) throw new HttpError(400, "Isi nama bank");
    const type = FINANCING_TYPES[b.financing_type] ? b.financing_type : "kpr_konvensional";
    const app = {
      id: "fin_" + hex(6), transaction_id: tx.id, bank_name: bank, financing_type: type, status: "draft",
      application_date: "", application_ref: "", loan_amount: Math.max(0, num(b.loan_amount)), tenor_months: Math.max(0, int(b.tenor_months, 0)),
      interest_info: str(b.interest_info).trim().slice(0, 200), bank_verification: "pending", survey_status: "not_scheduled", survey_at: "",
      rejection_reason: "", approval_doc_id: "", note: str(b.note).trim().slice(0, 500),
      created_by: ctx.actor.name, created_by_role: role, created_at: nowIso(), updated_at: nowIso(),
    };
    await col("financing_applications").insertOne({ ...app });
    await col("financing_status_events").insertOne({ id: uuid(), application_id: app.id, transaction_id: tx.id, from: "", to: "draft",
      note: `Pengajuan ke ${bank} dibuat`, actor_id: ctx.actor.id, actor_name: ctx.actor.name, actor_role: role, at: nowIso() });
    await addEvent(ctx, tx, { kind: "status", field: "financing", to: "draft", note: `Pengajuan KPR ke ${bank} dicatat (draf)` });
    await audit(ctx, "financing.created", "financing_applications", app.id, null, { bank, type });
    return publicApp(app, role);
  });

  route("PATCH", "/api/tx/:id/financing/:fid", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (role === "agent") throw new HttpError(403, "Status KPR dicatat pembeli, developer, atau admin");
    const app = await col("financing_applications").findOne({ id: ctx.params.fid, transaction_id: tx.id }, NO_ID);
    if (!app) throw new HttpError(404, "Pengajuan tidak ditemukan");
    if (["rejected", "cancelled"].includes(app.status)) throw new HttpError(409, "Pengajuan ini sudah selesai. Buat pengajuan baru bila perlu.");
    const b = await readJson(ctx.req);
    const reason = str(b.reason).trim().slice(0, 500);
    const set = { updated_at: nowIso() };
    if (b.bank_name !== undefined && app.status === "draft") set.bank_name = str(b.bank_name).trim().slice(0, 80) || app.bank_name;
    if (b.financing_type !== undefined && FINANCING_TYPES[b.financing_type]) set.financing_type = b.financing_type;
    if (b.application_ref !== undefined) set.application_ref = str(b.application_ref).trim().slice(0, 80);
    if (b.application_date !== undefined) set.application_date = dateOnly(b.application_date);
    if (b.loan_amount !== undefined) set.loan_amount = Math.max(0, num(b.loan_amount));
    if (b.tenor_months !== undefined) set.tenor_months = Math.max(0, int(b.tenor_months, 0));
    if (b.interest_info !== undefined) set.interest_info = str(b.interest_info).trim().slice(0, 200);
    if (b.note !== undefined) set.note = str(b.note).trim().slice(0, 500);
    if (b.bank_verification !== undefined) {
      if (!BANK_VERIFICATION[b.bank_verification]) throw new HttpError(400, "Status verifikasi bank tidak valid");
      set.bank_verification = b.bank_verification;
    }
    if (b.survey_status !== undefined) {
      if (!SURVEY_STATUS[b.survey_status]) throw new HttpError(400, "Status survei tidak valid");
      set.survey_status = b.survey_status;
    }
    if (b.survey_at !== undefined) set.survey_at = dateOnly(b.survey_at);
    const to = b.status !== undefined && b.status !== app.status ? str(b.status) : "";
    let evidence = "";
    if (to) {
      if (!FIN_STATUS[to]) throw new HttpError(400, "Status KPR tidak valid");
      if (!(FIN_NEXT[app.status] || []).includes(to)) throw new HttpError(409, `Dari "${FIN_STATUS[app.status]}" tidak bisa langsung ke "${FIN_STATUS[to]}"`);
      if (to === "submitted" && !set.application_date && !app.application_date) set.application_date = nowIso().slice(0, 10);
      if (to === "approved") {
        // No bank approval without the bank's letter in the deal.
        const docId = str(b.approval_doc_id || app.approval_doc_id);
        const d = docId ? await col("documents").findOne({ id: docId, transaction_id: tx.id, is_deleted: { $ne: true } }, NO_ID) : null;
        if (!d || d.category !== "sp3k" || ["rejected", "revision_required", "expired"].includes(docStatus(d))) {
          throw new HttpError(400, "Persetujuan bank hanya bisa dicatat dengan SP3K. Unggah SP3K di tab Dokumen, lalu pilih di sini.");
        }
        if (!((set.loan_amount !== undefined ? set.loan_amount : app.loan_amount) > 0)) throw new HttpError(400, "Isi plafon kredit yang disetujui sesuai SP3K");
        set.approval_doc_id = d.id;
        set.approved_at = nowIso();
        evidence = d.id;
      }
      if (["rejected", "cancelled"].includes(to) && !reason) throw new HttpError(400, to === "rejected" ? "Tulis alasan penolakan yang disampaikan bank (sebatas yang boleh dibagikan)" : "Tulis alasan pembatalan");
      if (to === "rejected") set.rejection_reason = reason;
      set.status = to;
    }
    await col("financing_applications").updateOne({ id: app.id }, { $set: set });
    const changes = ["bank_verification", "survey_status"].filter((k) => set[k] && set[k] !== app[k]);
    if (to || changes.length) {
      const note = [to ? `${FIN_STATUS[app.status]} → ${FIN_STATUS[to]}` : "", ...changes.map((k) => k === "bank_verification" ? `verifikasi bank: ${BANK_VERIFICATION[set[k]]}` : `survei: ${SURVEY_STATUS[set[k]]}`), reason].filter(Boolean).join("; ");
      await col("financing_status_events").insertOne({ id: uuid(), application_id: app.id, transaction_id: tx.id, from: app.status, to: to || app.status,
        note, evidence_doc_id: evidence, actor_id: ctx.actor.id, actor_name: ctx.actor.name, actor_role: role, at: nowIso() });
    }
    await audit(ctx, "financing.updated", "financing_applications", app.id, app, set);
    if (to) {
      await addEvent(ctx, tx, { kind: "status", field: "financing", from: app.status, to, note: `KPR ${app.bank_name}: ${FIN_STATUS[to]}${reason ? ` (${reason})` : ""}`, doc_ids: evidence ? [evidence] : [] });
      await notify(others(tx, ctx, (x) => x !== tx.agent_id || !["rejected"].includes(to)), {
        title: `KPR ${app.bank_name}: ${FIN_STATUS[to].toLowerCase()}`, body: tx.code, tx, kind: to === "approved" ? "success" : to === "rejected" ? "warning" : "info" });
      await syncFinancing(ctx, await col("transactions").findOne({ id: tx.id }, NO_ID));
    }
    return publicApp({ ...app, ...set }, role);
  });

  // =========================================================================
  // Legal process tracking
  // =========================================================================
  async function ensureSteps(tx) {
    const have = await col("legal_processes").find({ transaction_id: tx.id }, NO_ID).sort({ order: 1 }).toArray();
    if (have.length) return have;
    const skip = LEGAL_SKIP[tx.type] || [];
    const rows = LEGAL_STEPS.map((s, i) => ({
      id: "lgl_" + hex(6), transaction_id: tx.id, key: s.key, label: s.label, order: i + 1, responsible_party: s.party, responsible_name: "",
      status: skip.includes(s.key) ? "not_applicable" : "pending", due_date: "", evidence_note: skip.includes(s.key) ? "Tidak berlaku untuk jenis pembelian ini" : "",
      doc_ids: [], related_categories: s.docs, completed_at: "", completed_by: "", history: [], created_at: nowIso(), updated_at: nowIso(),
    }));
    try {
      await col("legal_processes").insertMany(rows.map((r) => ({ ...r })));
    } catch (e) {
      return col("legal_processes").find({ transaction_id: tx.id }, NO_ID).sort({ order: 1 }).toArray();
    }
    return rows;
  }

  // Steps decide the legal status; the contract status only moves forward.
  async function syncLegal(ctx, tx, steps) {
    const by = Object.fromEntries(steps.map((s) => [s.key, s.status]));
    const checks = CHECK_STEPS.map((k) => by[k]);
    let legal = "not_started";
    if (checks.includes("issue")) legal = "issue";
    else if (checks.every((s) => s === "done" || s === "not_applicable")) legal = "verified";
    else if (checks.some((s) => s && s !== "pending")) legal = "in_review";
    if (legal !== tx.legal_status) {
      await col("transactions").updateOne({ id: tx.id }, { $set: { legal_status: legal, updated_at: nowIso() } });
      await addEvent(ctx, tx, { kind: "status", field: "legal_status", from: tx.legal_status, to: legal, note: `Status legalitas diperbarui dari tahapan legal` });
    }
    const go = (k, ...st) => st.includes(by[k]);
    if (go("ppjb_prep", "in_progress", "done") || go("ppjb_process", "in_progress")) await advanceSub(tx.id, "contract_status", "ppjb_process");
    if (go("ppjb_process", "done")) await advanceSub(tx.id, "contract_status", "ppjb_signed");
    if (go("ajb_prep", "in_progress", "done") || go("ajb_process", "in_progress")) await advanceSub(tx.id, "contract_status", "ajb_process");
    if (go("ajb_process", "done")) await advanceSub(tx.id, "contract_status", "ajb_done");
  }

  async function legalView(tx, role) {
    const steps = await ensureSteps(tx);
    const docs = (await col("documents").find({ transaction_id: tx.id, is_deleted: { $ne: true } }, NO_ID).toArray()).filter((d) => canSeeDoc(role, d));
    const today = nowIso().slice(0, 10);
    return steps.map((s) => ({
      ...s, status_label: STEP_STATUS[s.status],
      overdue: !!s.due_date && s.due_date < today && !["done", "not_applicable"].includes(s.status),
      related_documents: docs.filter((d) => (s.related_categories || []).includes(d.category) || (s.doc_ids || []).includes(d.id))
        .map((d) => ({ id: d.id, title: d.title, category: d.category, status: docStatus(d), status_label: DOC_STATUS[docStatus(d)] })),
    }));
  }

  route("GET", "/api/tx/:id/legal", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    return {
      steps: await legalView(tx, role), status: STEP_STATUS, can_edit: staff(role) && !["cancelled", "rejected", "expired"].includes(tx.status),
      notice: "Huniaja memantau tahapan legal. Pemeriksaan sertifikat, PPJB, dan AJB tetap dilakukan notaris/PPAT dan pejabat berwenang.",
    };
  });

  route("PATCH", "/api/tx/:id/legal/:key", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!staff(role)) throw new HttpError(403, "Tahapan legal diperbarui developer atau admin");
    if (["cancelled", "rejected", "expired"].includes(tx.status)) throw new HttpError(409, "Transaksi ini sudah ditutup");
    const steps = await ensureSteps(tx);
    const step = steps.find((s) => s.key === ctx.params.key);
    if (!step) throw new HttpError(404, "Tahapan tidak ditemukan");
    const b = await readJson(ctx.req);
    const reason = str(b.reason || b.evidence_note).trim().slice(0, 1000);
    const set = { updated_at: nowIso() };
    if (b.responsible_name !== undefined) set.responsible_name = str(b.responsible_name).trim().slice(0, 150);
    if (b.responsible_party !== undefined) set.responsible_party = str(b.responsible_party).trim().slice(0, 80) || step.responsible_party;
    if (b.due_date !== undefined) set.due_date = dateOnly(b.due_date);
    const newDocs = b.doc_ids !== undefined ? await txDocIds(tx, b.doc_ids) : [];
    if (newDocs.length) set.doc_ids = [...new Set([...(step.doc_ids || []), ...newDocs])];
    const to = b.status !== undefined && b.status !== step.status ? str(b.status) : "";
    if (to) {
      if (!STEP_STATUS[to]) throw new HttpError(400, "Status tahapan tidak valid");
      if (to === "done") {
        const hasEvidence = reason || (set.doc_ids || step.doc_ids || []).length;
        if (!hasEvidence) throw new HttpError(400, "Lampirkan bukti (dokumen) atau tulis catatan hasilnya sebelum menandai selesai");
        set.completed_at = nowIso();
        set.completed_by = ctx.actor.name;
      } else {
        set.completed_at = "";
        set.completed_by = "";
      }
      if (["issue", "not_applicable"].includes(to) && !reason) throw new HttpError(400, to === "issue" ? "Jelaskan masalahnya" : "Tulis kenapa tahapan ini tidak berlaku");
      set.status = to;
    }
    if (reason) set.evidence_note = reason;
    set.history = [...(step.history || []), { at: nowIso(), by: ctx.actor.name, role, from: step.status, to: to || step.status, note: reason, doc_ids: newDocs }];
    await col("legal_processes").updateOne({ id: step.id }, { $set: set });
    await audit(ctx, "legal.step_updated", "legal_processes", step.id, step, set);
    if (to) {
      await addEvent(ctx, tx, { kind: "status", field: "legal", from: step.status, to, note: `${step.label}: ${STEP_STATUS[to].toLowerCase()}${reason ? ` (${reason})` : ""}`, doc_ids: set.doc_ids || [] });
      await notify(others(tx, ctx), { title: `Legal: ${step.label} ${STEP_STATUS[to].toLowerCase()}`, body: tx.code, tx, kind: to === "issue" ? "warning" : "info" });
      const fresh = await col("legal_processes").find({ transaction_id: tx.id }, NO_ID).toArray();
      await syncLegal(ctx, await col("transactions").findOne({ id: tx.id }, NO_ID), fresh);
    }
    return { ok: true };
  });

  // =========================================================================
  // Contract templates
  // =========================================================================
  const PLACEHOLDERS = {
    kode_transaksi: (t) => t.code, nama_pembeli: (t) => t.buyer_name, nama_developer: (t) => t.developer_name, proyek: (t) => t.project_name,
    unit: (t) => t.unit_code, harga: (t) => formatPrice(t.agreed_price || t.value), jenis_pembelian: (t) => (TX_TYPES[t.type] || {}).label || t.type,
    tanggal: () => new Date().toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "long" }),
    tanggal_booking: (t) => (t.booking_date ? new Date(t.booking_date).toLocaleDateString("id-ID", { dateStyle: "long" }) : ""),
  };

  async function templateFor(a, id) {
    const t = await col("contract_templates").findOne({ id }, NO_ID);
    if (!t) throw new HttpError(404, "Template tidak ditemukan");
    if (!isAdmin(a) && t.owner !== "huniaja" && t.owner !== a.id) throw new HttpError(404, "Template tidak ditemukan");
    return t;
  }

  route("GET", "/api/contract-templates", async (ctx) => {
    const a = await actor(ctx);
    if (!isAdmin(a) && a.role !== "developer") throw new HttpError(403, "Template kontrak dikelola developer dan admin");
    const q = isAdmin(a) ? {} : { $or: [{ owner: "huniaja" }, { owner: a.id }] };
    const list = await col("contract_templates").find(q, NO_ID).sort({ updated_at: -1 }).limit(200).toArray();
    return { templates: list.map((t) => ({ ...t, kind_label: CONTRACT_KINDS[t.kind], editable: isAdmin(a) || t.owner === a.id })), kinds: CONTRACT_KINDS, placeholders: Object.keys(PLACEHOLDERS) };
  });

  route("POST", "/api/contract-templates", async (ctx) => {
    const a = await actor(ctx);
    if (!isAdmin(a) && a.role !== "developer") throw new HttpError(403, "Template kontrak dikelola developer dan admin");
    const b = await readJson(ctx.req);
    const name = str(b.name).trim().slice(0, 120);
    const body = str(b.body).slice(0, 60000);
    if (!name || !body.trim()) throw new HttpError(400, "Isi nama dan isi template");
    if (!CONTRACT_KINDS[b.kind]) throw new HttpError(400, "Jenis kontrak tidak valid");
    const t = { id: "tpl_" + hex(6), owner: isAdmin(a) ? "huniaja" : a.id, owner_name: isAdmin(a) ? "Huniaja" : a.name, kind: b.kind, name, body, version: 1, active: true,
      history: [{ version: 1, body, by: ctx.actor.name, at: nowIso() }], created_by: ctx.actor.name, created_at: nowIso(), updated_at: nowIso() };
    await col("contract_templates").insertOne({ ...t });
    await audit(ctx, "contract_template.created", "contract_templates", t.id, null, { name, kind: t.kind });
    return t;
  });

  route("PATCH", "/api/contract-templates/:id", async (ctx) => {
    const a = await actor(ctx);
    const t = await templateFor(a, ctx.params.id);
    if (!isAdmin(a) && t.owner !== a.id) throw new HttpError(403, "Template Huniaja hanya bisa diubah admin");
    const b = await readJson(ctx.req);
    const set = { updated_at: nowIso() };
    if (b.name !== undefined) set.name = str(b.name).trim().slice(0, 120) || t.name;
    if (b.active !== undefined) set.active = !!b.active;
    if (b.body !== undefined && str(b.body) !== t.body) {
      if (!str(b.body).trim()) throw new HttpError(400, "Isi template tidak boleh kosong");
      set.body = str(b.body).slice(0, 60000);
      set.version = (t.version || 1) + 1;
      set.history = [...(t.history || []), { version: set.version, body: set.body, by: ctx.actor.name, at: nowIso() }].slice(-30);
    }
    await col("contract_templates").updateOne({ id: t.id }, { $set: set });
    await audit(ctx, "contract_template.updated", "contract_templates", t.id, { version: t.version, active: t.active }, { version: set.version, active: set.active });
    return { ...t, ...set };
  });

  // Draft text from a template. Everything is escaped; the page carries a "draft" mark that cannot be removed.
  function draftHtml(tpl, tx, title) {
    const filled = esc(tpl.body).replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k) => (PLACEHOLDERS[k] ? `<b>${esc(PLACEHOLDERS[k](tx) || "[....]")}</b>` : "[....]"));
    return `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>body{font-family:Georgia,serif;max-width:760px;margin:24px auto;padding:0 20px;color:#111;line-height:1.7}
.mark{border:2px solid #b91c1c;color:#b91c1c;padding:10px 14px;font:bold 13px Arial,sans-serif;border-radius:8px}
pre{white-space:pre-wrap;font:inherit}footer{margin-top:32px;font:12px Arial,sans-serif;color:#555}</style></head><body>
<p class="mark">DRAF, BUKAN DOKUMEN HUKUM FINAL. Isi wajib diperiksa dan disahkan pihak berwenang (notaris/PPAT atau bagian legal) sebelum ditandatangani.</p>
<h1 style="font-size:20px">${esc(title)}</h1><pre>${filled}</pre>
<footer>Dibuat dari template "${esc(tpl.name)}" versi ${tpl.version} untuk transaksi ${esc(tx.code)} pada ${esc(new Date().toISOString())}. Huniaja bukan notaris, PPAT, atau konsultan hukum.</footer>
</body></html>`;
  }

  // =========================================================================
  // Contracts and signatures
  // =========================================================================
  async function loadContract(tx, cid) {
    const c = await col("contracts").findOne({ id: cid, transaction_id: tx.id }, NO_ID);
    if (!c) throw new HttpError(404, "Kontrak tidak ditemukan");
    return c;
  }
  function current(c) {
    return (c.versions || [])[(c.versions || []).length - 1] || null;
  }
  async function contractEvent(ctx, tx, c, to, note) {
    const h = { at: nowIso(), by: ctx.actor.name, role: ctx.actor.role || ctx.actor.kind || "", from: c.status, to, note };
    const fresh = (await col("contracts").findOne({ id: c.id }, NO_ID)) || c;
    await col("contracts").updateOne({ id: c.id }, { $set: { status: to, updated_at: nowIso(), history: [...(fresh.history || []), h].slice(-200) } });
    await addEvent(ctx, tx, { kind: "document", field: "contract", from: c.status, to, note: `${c.title}: ${CONTRACT_STATUS[to].toLowerCase()}${note ? ` (${note})` : ""}`, doc_ids: c.document_id ? [c.document_id] : [] });
    await audit(ctx, `contract.${to}`, "contracts", c.id, { status: c.status }, { status: to, note });
  }
  // Approved = buyer and developer approved the current version, plus (for deeds) a validation by an authorised person.
  function approvalState(c) {
    const v = current(c);
    if (!v) return { complete: false, missing: ["versi"] };
    const ok = (role) => (c.approvals || []).some((x) => x.version === v.version && x.role === role && x.decision === "approve");
    const missing = ["buyer", "developer"].filter((r) => !ok(r)).map((r) => ROLE_NAME[r]);
    const needValidation = NEEDS_VALIDATION.includes(c.kind);
    const validated = (c.validations || []).some((x) => x.version === v.version);
    if (needValidation && !validated) missing.push("validasi notaris/PPAT");
    return { complete: !missing.length, missing, need_validation: needValidation, validated };
  }

  async function blobHash(tx, c, version) {
    const v = (c.versions || []).find((x) => x.version === version);
    if (!v) return "";
    const dv = await col("document_versions").findOne({ document_id: c.document_id, version: v.doc_version }, NO_ID);
    try {
      const blob = dv ? await readBlob(dv.path) : null;
      return blob ? sha256(blob.data) : "";
    } catch (e) {
      return "unreadable"; // an encrypted file that fails its integrity tag was altered
    }
  }

  route("GET", "/api/tx/:id/contracts", async (ctx) => {
    const { tx, role, a } = await loadTx(ctx, ctx.params.id);
    const list = await col("contracts").find({ transaction_id: tx.id }, NO_ID).sort({ created_at: 1 }).toArray();
    const sigs = await col("contract_signatures").find({ transaction_id: tx.id }, NO_ID).sort({ order: 1 }).toArray();
    const tpls = staff(role) ? (await col("contract_templates").find({ active: true }, NO_ID).toArray()).filter((t) => t.owner === "huniaja" || t.owner === tx.developer_id)
      .map((t) => ({ id: t.id, name: t.name, kind: t.kind, version: t.version, owner_name: t.owner_name })) : [];
    const provider = str(process.env.SIGNATURE_PROVIDER).trim();
    return {
      contracts: list.map((c) => {
        const mine = sigs.filter((s) => s.contract_id === c.id && s.version === (current(c) || {}).version);
        return {
          ...c, kind_label: CONTRACT_KINDS[c.kind], status_label: CONTRACT_STATUS[c.status], current_version: (current(c) || {}).version || 0,
          approval: approvalState(c),
          signatures: mine.map((s) => ({ ...s, status_label: SIGN_STATUS[s.status], method_label: (SIGN_METHODS[s.method] || {}).label,
            is_me: s.signer_user_id === a.id, evidence: role === "agent" ? undefined : s.evidence })),
          can_review: ["buyer", "developer", "admin"].includes(role) && c.status === "under_review",
        };
      }),
      templates: tpls, kinds: CONTRACT_KINDS, status: CONTRACT_STATUS,
      sign_methods: Object.entries(SIGN_METHODS).map(([key, m]) => ({ key, ...m, available: key !== "certified" || !!provider })),
      certified_provider: provider || "", provider_candidates: SIGN_PROVIDERS,
      can_manage: staff(role) && !["cancelled", "rejected", "expired"].includes(tx.status),
      notice: "Huniaja tidak membuat dokumen hukum final. Draf dari template wajib diperiksa, lalu berkas final diunggah dan disahkan notaris/PPAT atau bagian legal.",
    };
  });

  route("POST", "/api/tx/:id/contracts", async (ctx) => {
    const { a, tx, role } = await loadTx(ctx, ctx.params.id);
    if (!staff(role)) throw new HttpError(403, "Kontrak dibuat developer atau admin");
    if (["cancelled", "rejected", "expired"].includes(tx.status)) throw new HttpError(409, "Transaksi ini sudah ditutup");
    const b = await readJson(ctx.req);
    if (!CONTRACT_KINDS[b.kind]) throw new HttpError(400, "Jenis kontrak tidak valid");
    const title = str(b.title).trim().slice(0, 150) || `${CONTRACT_KINDS[b.kind]} ${tx.code}`;
    const c = { id: "ctr_" + hex(6), transaction_id: tx.id, kind: b.kind, title, status: "draft", document_id: "", versions: [], approvals: [], validations: [],
      history: [{ at: nowIso(), by: ctx.actor.name, role, from: "", to: "draft", note: "Kontrak dibuat" }], created_by: ctx.actor.name, created_at: nowIso(), updated_at: nowIso() };
    if (b.template_id) {
      const tpl = await templateFor(a, str(b.template_id));
      if (tpl.owner !== "huniaja" && tpl.owner !== tx.developer_id) throw new HttpError(404, "Template tidak ditemukan");
      const html = Buffer.from(draftHtml(tpl, tx, title), "utf8");
      const doc = await storeDocument(ctx, tx, "kontrak",
        { data: html, contentType: "text/html; charset=utf-8", filename: `draf-${b.kind}-${tx.code}.html` }, `Draf dari template ${tpl.name} v${tpl.version}`, { separate: true, title: `Draf ${title}` });
      c.document_id = doc.id;
      c.versions.push({ version: 1, source: "template", template_id: tpl.id, template_name: tpl.name, template_version: tpl.version, doc_version: doc.current_version,
        sha256: doc.sha256, by: ctx.actor.name, at: nowIso(), note: "Draf otomatis dari template, belum final" });
    }
    await col("contracts").insertOne({ ...c });
    await addEvent(ctx, tx, { kind: "document", field: "contract", to: "draft", note: `${title} dibuat${b.template_id ? " dari template (draf)" : ""}`, doc_ids: c.document_id ? [c.document_id] : [] });
    await audit(ctx, "contract.created", "contracts", c.id, null, { kind: c.kind, title, template: b.template_id || "" });
    return c;
  });

  // Upload a (new) version of the contract file: a final file from the notary, or a revised draft.
  route("POST", "/api/tx/:id/contracts/:cid/versions", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!staff(role)) throw new HttpError(403, "Berkas kontrak diunggah developer atau admin");
    const c = await loadContract(tx, ctx.params.cid);
    if (["signing", "signed", "cancelled"].includes(c.status)) throw new HttpError(409, "Kontrak yang sedang/sudah ditandatangani tidak bisa diganti. Buat addendum bila perlu.");
    const file = await readPrivateFile(ctx);
    const note = str(ctx.query.get("note")).trim().slice(0, 300);
    const doc = await storeDocument(ctx, tx, "kontrak", file, note || `Versi baru ${c.title}`, { document_id: c.document_id || undefined, separate: !c.document_id, title: c.title });
    const version = (current(c) || { version: 0 }).version + 1;
    const v = { version, source: "upload", doc_version: doc.current_version, sha256: doc.sha256, filename: file.filename, by: ctx.actor.name, role, at: nowIso(), note };
    await col("contracts").updateOne({ id: c.id }, { $set: { document_id: doc.id, updated_at: nowIso(), versions: [...(c.versions || []), v] } });
    // A new version needs everyone to review again.
    if (c.status !== "draft") await contractEvent(ctx, tx, { ...c, document_id: doc.id }, "draft", `Versi ${version} diunggah, perlu ditinjau ulang`);
    else await addEvent(ctx, tx, { kind: "document", field: "contract", to: "draft", note: `${c.title} versi ${version} diunggah`, doc_ids: [doc.id] });
    return { ok: true, version };
  });

  route("POST", "/api/tx/:id/contracts/:cid/submit", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!staff(role)) throw new HttpError(403, "Kontrak diajukan developer atau admin");
    const c = await loadContract(tx, ctx.params.cid);
    if (!["draft", "revision_required"].includes(c.status)) throw new HttpError(409, "Kontrak ini tidak sedang draf");
    if (!current(c)) throw new HttpError(400, "Unggah berkas kontrak atau buat dari template dulu");
    await contractEvent(ctx, tx, c, "under_review", `Versi ${current(c).version} diajukan untuk ditinjau`);
    await notify(others(tx, ctx, (x) => x !== tx.agent_id), { title: `${c.title} perlu ditinjau`, body: "Buka tab Legal & kontrak untuk menyetujui atau meminta revisi.", tx, kind: "action" });
    return { ok: true };
  });

  route("POST", "/api/tx/:id/contracts/:cid/review", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!["buyer", "developer", "admin"].includes(role)) throw new HttpError(403, "Kontrak ditinjau pembeli dan developer");
    const c = await loadContract(tx, ctx.params.cid);
    if (c.status !== "under_review") throw new HttpError(409, "Kontrak ini tidak sedang ditinjau");
    const b = await readJson(ctx.req);
    const note = str(b.note).trim().slice(0, 1000);
    if (!["approve", "revision"].includes(b.decision)) throw new HttpError(400, "Pilih setuju atau minta revisi");
    if (b.decision === "revision" && !note) throw new HttpError(400, "Tulis bagian yang perlu direvisi");
    const v = current(c);
    // Admin reviews on behalf of the developer side only when asked to (as_role).
    const asRole = role === "admin" ? (b.as_role === "buyer" ? "buyer" : "developer") : role;
    const rec = { version: v.version, role: asRole, by: ctx.actor.name, by_id: ctx.actor.id, actual_role: role, decision: b.decision, note, at: nowIso() };
    const approvals = [...(c.approvals || []).filter((x) => !(x.version === v.version && x.role === asRole)), rec];
    await col("contracts").updateOne({ id: c.id }, { $set: { approvals, updated_at: nowIso() } });
    const next = { ...c, approvals };
    if (b.decision === "revision") await contractEvent(ctx, tx, next, "revision_required", note);
    else {
      await addEvent(ctx, tx, { kind: "document", field: "contract", to: "approve", note: `${c.title} v${v.version} disetujui ${ROLE_NAME[asRole].toLowerCase()}`, doc_ids: [c.document_id] });
      if (approvalState(next).complete) await contractEvent(ctx, tx, next, "approved", "Semua pihak menyetujui");
    }
    await notify(others(tx, ctx, (x) => x !== tx.agent_id), { title: `${c.title}: ${b.decision === "approve" ? "disetujui" : "perlu revisi"} oleh ${ROLE_NAME[asRole].toLowerCase()}`, body: note, tx });
    return { ok: true, approval: approvalState(next) };
  });

  // An authorised person (notary/PPAT/legal) checked the final file. Generated drafts cannot be validated.
  route("POST", "/api/tx/:id/contracts/:cid/validate", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!staff(role)) throw new HttpError(403, "Validasi dicatat developer atau admin");
    const c = await loadContract(tx, ctx.params.cid);
    if (!["under_review", "draft"].includes(c.status)) throw new HttpError(409, "Kontrak ini tidak sedang ditinjau");
    const v = current(c);
    if (!v) throw new HttpError(400, "Belum ada berkas kontrak");
    if (v.source !== "upload") throw new HttpError(400, "Draf dari template tidak bisa disahkan. Unggah berkas final yang sudah diperiksa notaris/PPAT.");
    const b = await readJson(ctx.req);
    const name = str(b.validator_name).trim().slice(0, 150);
    const vrole = str(b.validator_role).trim().slice(0, 80);
    if (!name || !vrole) throw new HttpError(400, "Isi nama dan jabatan pihak yang mengesahkan (misalnya Notaris/PPAT)");
    const rec = { version: v.version, validator_name: name, validator_role: vrole, note: str(b.note).trim().slice(0, 500), recorded_by: ctx.actor.name, at: nowIso() };
    const validations = [...(c.validations || []), rec];
    await col("contracts").updateOne({ id: c.id }, { $set: { validations, updated_at: nowIso() } });
    await addEvent(ctx, tx, { kind: "document", field: "contract", to: "validated", note: `${c.title} v${v.version} disahkan ${vrole} ${name}`, doc_ids: [c.document_id] });
    await audit(ctx, "contract.validated", "contracts", c.id, null, rec);
    const next = { ...c, validations };
    if (c.status === "under_review" && approvalState(next).complete) await contractEvent(ctx, tx, next, "approved", "Disetujui para pihak dan disahkan");
    return { ok: true, approval: approvalState(next) };
  });

  route("POST", "/api/tx/:id/contracts/:cid/cancel", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!staff(role)) throw new HttpError(403, "Kontrak dibatalkan developer atau admin");
    const c = await loadContract(tx, ctx.params.cid);
    if (["signed", "cancelled"].includes(c.status)) throw new HttpError(409, "Kontrak ini sudah ditandatangani atau dibatalkan");
    const b = await readJson(ctx.req);
    const reason = str(b.reason).trim().slice(0, 500);
    if (!reason) throw new HttpError(400, "Tulis alasan pembatalan");
    await col("contract_signatures").updateMany({ contract_id: c.id, status: { $in: ["waiting", "pending"] } }, { $set: { status: "cancelled", updated_at: nowIso() } });
    await contractEvent(ctx, tx, c, "cancelled", reason);
    return { ok: true };
  });

  // --- signatures -----------------------------------------------------------
  route("POST", "/api/tx/:id/contracts/:cid/signature-requests", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!staff(role)) throw new HttpError(403, "Permintaan tanda tangan dibuat developer atau admin");
    const c = await loadContract(tx, ctx.params.cid);
    if (c.status !== "approved") throw new HttpError(409, "Kontrak harus disetujui para pihak dulu");
    const b = await readJson(ctx.req);
    const method = str(b.method);
    if (!SIGN_METHODS[method]) throw new HttpError(400, "Metode tanda tangan tidak valid");
    if (method === "certified") {
      throw new HttpError(503, "Tanda tangan elektronik tersertifikasi belum tersedia: penyedia PSrE belum dihubungkan. Pakai persetujuan elektronik atau tanda tangan basah.");
    }
    const v = current(c);
    if (method === "electronic_approval" && v.source !== "upload" && NEEDS_VALIDATION.includes(c.kind)) throw new HttpError(400, "Tanda tangan butuh berkas final, bukan draf");
    const hash = await blobHash(tx, c, v.version);
    if (!hash) throw new HttpError(500, "Berkas kontrak tidak terbaca");
    const ids = { buyer: tx.buyer_id, developer: tx.developer_id };
    const names = { buyer: tx.buyer_name, developer: tx.developer_name };
    const raw = Array.isArray(b.signers) && b.signers.length ? b.signers : [{ role: "buyer", order: 1 }, { role: "developer", order: 2 }];
    const signers = raw.slice(0, 6).map((s, i) => {
      const r = str(s.role);
      if (!["buyer", "developer", "notary", "bank", "witness"].includes(r)) throw new HttpError(400, "Penanda tangan tidak valid");
      if (method === "electronic_approval" && !ids[r]) throw new HttpError(400, "Persetujuan elektronik hanya untuk pembeli dan developer yang punya akun. Notaris/saksi pakai tanda tangan basah.");
      const name = str(s.name).trim().slice(0, 150) || names[r] || "";
      if (!name) throw new HttpError(400, "Isi nama penanda tangan");
      return { role: r, name, user_id: ids[r] || "", order: Math.max(1, int(s.order, i + 1)) };
    });
    await col("contract_signatures").updateMany({ contract_id: c.id, status: { $in: ["waiting", "pending"] } }, { $set: { status: "cancelled", updated_at: nowIso() } });
    const minOrder = Math.min(...signers.map((s) => s.order));
    const rows = signers.map((s) => ({
      id: "sig_" + hex(6), contract_id: c.id, transaction_id: tx.id, version: v.version, sha256: hash, method, certified: false,
      signer_role: s.role, signer_name: s.name, signer_user_id: s.user_id, order: s.order, status: s.order === minOrder ? "pending" : "waiting",
      requested_by: ctx.actor.name, requested_at: nowIso(), signed_at: "", evidence: null, updated_at: nowIso(),
    }));
    await col("contract_signatures").insertMany(rows.map((r) => ({ ...r })));
    await contractEvent(ctx, tx, c, "signing", `${SIGN_METHODS[method].label}, ${rows.length} penanda tangan`);
    const first = rows.filter((r) => r.status === "pending" && r.signer_user_id).map((r) => r.signer_user_id);
    if (first.length) await notify(first, { title: `Giliran Anda menandatangani ${c.title}`, body: "Buka tab Legal & kontrak.", tx, kind: "action" });
    return { ok: true, signatures: rows };
  });

  async function afterSign(ctx, tx, c) {
    const sigs = await col("contract_signatures").find({ contract_id: c.id, version: current(c).version, status: { $ne: "cancelled" } }, NO_ID).sort({ order: 1 }).toArray();
    if (sigs.length && sigs.every((s) => s.status === "signed")) {
      await contractEvent(ctx, tx, c, "signed", "Semua pihak sudah menandatangani");
      if (c.kind === "ppjb") await advanceSub(tx.id, "contract_status", "ppjb_signed");
      if (c.kind === "ajb") await advanceSub(tx.id, "contract_status", "ajb_done");
      await notify(txParties(tx), { title: `${c.title} sudah ditandatangani semua pihak`, tx, kind: "success" });
      return;
    }
    // Next in line.
    const pendingOrders = sigs.filter((s) => s.status !== "signed").map((s) => s.order);
    const nextOrder = Math.min(...pendingOrders);
    const turn = sigs.filter((s) => s.order === nextOrder && s.status === "waiting");
    if (turn.length) {
      await col("contract_signatures").updateMany({ id: { $in: turn.map((s) => s.id) } }, { $set: { status: "pending", updated_at: nowIso() } });
      const users = turn.map((s) => s.signer_user_id).filter(Boolean);
      if (users.length) await notify(users, { title: `Giliran Anda menandatangani ${c.title}`, tx, kind: "action" });
    }
  }

  route("POST", "/api/tx/:id/contracts/:cid/signatures/:sid/sign", async (ctx) => {
    const { a, tx } = await loadTx(ctx, ctx.params.id);
    const c = await loadContract(tx, ctx.params.cid);
    const s = await col("contract_signatures").findOne({ id: ctx.params.sid, contract_id: c.id }, NO_ID);
    if (!s) throw new HttpError(404, "Permintaan tanda tangan tidak ditemukan");
    if (s.method !== "electronic_approval") throw new HttpError(400, "Tanda tangan ini dicatat oleh developer/admin");
    if (s.signer_user_id !== a.id) throw new HttpError(403, "Ini bukan permintaan tanda tangan untuk Anda");
    if (c.status !== "signing" || s.status !== "pending") throw new HttpError(409, s.status === "waiting" ? "Belum giliran Anda" : "Permintaan ini tidak menunggu tanda tangan");
    const b = await readJson(ctx.req);
    const typed = str(b.typed_name).trim().slice(0, 150);
    if (b.agree !== true || !typed) throw new HttpError(400, "Ketik nama lengkap dan centang persetujuan");
    // Integrity: the file must be exactly the one approved.
    const now = await blobHash(tx, c, s.version);
    if (now !== s.sha256) {
      await audit(ctx, "contract.integrity_failed", "contract_signatures", s.id, null, { expected: s.sha256, found: now });
      throw new HttpError(409, "Berkas kontrak berubah sejak permintaan dibuat. Tanda tangan dibatalkan demi keamanan; hubungi developer.");
    }
    const evidence = {
      typed_name: typed, consent_text: "Saya sudah membaca berkas ini dan menyetujuinya secara elektronik.", document_sha256: now, ip: ipOf(ctx.req),
      user_agent: str(ctx.req.headers["user-agent"]).slice(0, 200), at: nowIso(), account_email: a.email || "",
    };
    const done = await col("contract_signatures").updateOne({ id: s.id, status: "pending" }, { $set: { status: "signed", signed_at: evidence.at, evidence, updated_at: nowIso() } });
    if (done && done.matchedCount === 0) throw new HttpError(409, "Sudah ditandatangani");
    await audit(ctx, "contract.signed", "contract_signatures", s.id, null, { method: s.method, sha256: now });
    await addEvent(ctx, tx, { kind: "document", field: "signature", to: "signed", note: `${c.title} disetujui secara elektronik oleh ${s.signer_name}`, doc_ids: [c.document_id] });
    await afterSign(ctx, tx, c);
    return { ok: true };
  });

  route("POST", "/api/tx/:id/contracts/:cid/signatures/:sid/record", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!staff(role)) throw new HttpError(403, "Tanda tangan basah dicatat developer atau admin");
    const c = await loadContract(tx, ctx.params.cid);
    const s = await col("contract_signatures").findOne({ id: ctx.params.sid, contract_id: c.id }, NO_ID);
    if (!s) throw new HttpError(404, "Permintaan tanda tangan tidak ditemukan");
    if (s.method !== "wet_ink") throw new HttpError(400, "Persetujuan elektronik dilakukan sendiri oleh penanda tangan");
    if (c.status !== "signing" || !["pending", "waiting"].includes(s.status)) throw new HttpError(409, "Permintaan ini tidak menunggu tanda tangan");
    const b = await readJson(ctx.req);
    const evidenceDocs = await txDocIds(tx, b.evidence_doc_ids);
    if (!evidenceDocs.length) throw new HttpError(400, "Lampirkan hasil pindaian yang sudah ditandatangani sebagai bukti");
    const signedAt = b.signed_at ? new Date(str(b.signed_at)) : new Date();
    if (isNaN(signedAt)) throw new HttpError(400, "Tanggal tanda tangan tidak valid");
    const evidence = { evidence_doc_ids: evidenceDocs, note: str(b.note).trim().slice(0, 500), recorded_by: ctx.actor.name, recorded_at: nowIso(), document_sha256: s.sha256 };
    await col("contract_signatures").updateOne({ id: s.id }, { $set: { status: "signed", signed_at: signedAt.toISOString(), evidence, updated_at: nowIso() } });
    await audit(ctx, "contract.signature_recorded", "contract_signatures", s.id, null, evidence);
    await addEvent(ctx, tx, { kind: "document", field: "signature", to: "signed", note: `${c.title}: tanda tangan basah ${s.signer_name} dicatat`, doc_ids: evidenceDocs });
    await afterSign(ctx, tx, c);
    return { ok: true };
  });

  route("POST", "/api/tx/:id/contracts/:cid/signatures/:sid/decline", async (ctx) => {
    const { a, tx } = await loadTx(ctx, ctx.params.id);
    const c = await loadContract(tx, ctx.params.cid);
    const s = await col("contract_signatures").findOne({ id: ctx.params.sid, contract_id: c.id }, NO_ID);
    if (!s || s.signer_user_id !== a.id) throw new HttpError(403, "Ini bukan permintaan tanda tangan untuk Anda");
    if (!["pending", "waiting"].includes(s.status) || c.status !== "signing") throw new HttpError(409, "Permintaan ini tidak menunggu tanda tangan");
    const b = await readJson(ctx.req);
    const reason = str(b.reason).trim().slice(0, 500);
    if (!reason) throw new HttpError(400, "Tulis alasannya");
    await col("contract_signatures").updateOne({ id: s.id }, { $set: { status: "declined", decline_reason: reason, updated_at: nowIso() } });
    await col("contract_signatures").updateMany({ contract_id: c.id, status: { $in: ["waiting", "pending"] } }, { $set: { status: "cancelled", updated_at: nowIso() } });
    await contractEvent(ctx, tx, c, "revision_required", `${s.signer_name} menolak menandatangani: ${reason}`);
    await notify(others(tx, ctx, (x) => x !== tx.agent_id), { title: `${c.title} ditolak saat tanda tangan`, body: reason, tx, kind: "warning" });
    return { ok: true };
  });

  // Is the file still exactly what was signed?
  route("GET", "/api/tx/:id/contracts/:cid/verify", async (ctx) => {
    const { tx } = await loadTx(ctx, ctx.params.id);
    const c = await loadContract(tx, ctx.params.cid);
    const v = current(c);
    if (!v) throw new HttpError(400, "Belum ada berkas kontrak");
    const nowHash = await blobHash(tx, c, v.version);
    const sigs = await col("contract_signatures").find({ contract_id: c.id, version: v.version, status: "signed" }, NO_ID).toArray();
    const checks = sigs.map((s) => ({ signer: s.signer_name, method: (SIGN_METHODS[s.method] || {}).label, signed_at: s.signed_at, matches: s.sha256 === nowHash }));
    await audit(ctx, "contract.verified", "contracts", c.id, null, { intact: checks.every((x) => x.matches) });
    return { version: v.version, document_sha256: nowHash, recorded_sha256: v.sha256, file_unchanged: v.sha256 === nowHash, signatures: checks,
      intact: v.sha256 === nowHash && checks.every((x) => x.matches) };
  });

  // =========================================================================
  // Handover (serah terima)
  // =========================================================================
  async function ensureHandover(tx) {
    let r = await col("handover_records").findOne({ transaction_id: tx.id }, NO_ID);
    if (r) return r;
    r = { id: "ho_" + hex(6), transaction_id: tx.id, status: "preparing",
      checklist: HANDOVER_CHECKLIST.map(([key, label]) => ({ key, label, done: false, note: "", by: "", at: "" })),
      final_payment: { confirmed: false }, keys: { handed_over: false, count: 0, received_by: "", at: "", by: "" },
      buyer_confirmation: { status: "pending", note: "", at: "" }, notes: "", report_number: "", history: [], created_at: nowIso(), updated_at: nowIso() };
    try {
      await col("handover_records").insertOne({ ...r });
    } catch (e) {
      r = await col("handover_records").findOne({ transaction_id: tx.id }, NO_ID);
    }
    return r;
  }
  const readyFor = (r) => r.final_payment.confirmed && r.keys.handed_over && r.checklist.every((c) => c.done);

  async function handoverView(tx, role) {
    const r = await ensureHandover(tx);
    const steps = await col("legal_processes").find({ transaction_id: tx.id, key: { $in: ["ajb_prep", "ajb_process"] } }, NO_ID).toArray();
    const appt = (await col("appointments").find({ transaction_id: tx.id, kind: "handover" }, NO_ID).sort({ created_at: -1 }).limit(1).toArray())[0] || null;
    const photos = (await col("documents").find({ transaction_id: tx.id, category: "foto_serah_terima", is_deleted: { $ne: true } }, NO_ID).sort({ created_at: 1 }).toArray());
    const bast = await col("documents").findOne({ transaction_id: tx.id, category: "bast", is_deleted: { $ne: true } }, NO_ID);
    return {
      ...r, status_label: HANDOVER_STATUS[r.status], ready: readyFor(r),
      ajb: steps.map((s) => ({ key: s.key, label: s.label, status: s.status, status_label: STEP_STATUS[s.status], completed_at: s.completed_at })),
      payment: { status: tx.payment_status, paid: tx.paid_amount || 0, outstanding: tx.outstanding || 0, billed: tx.billed_amount || 0 },
      appointment: appt ? publicAppt(appt) : null,
      photos: photos.map((d) => ({ id: d.id, title: d.title, note: d.note, at: d.created_at, by: d.uploaded_by })),
      bast: bast ? { id: bast.id, status: docStatus(bast), status_label: DOC_STATUS[docStatus(bast)], filename: bast.filename } : null,
      can_edit: staff(role) && !["cancelled", "rejected", "expired"].includes(tx.status) && r.status !== "handed_over",
      can_confirm: role === "buyer" && r.status !== "handed_over",
    };
  }

  async function saveHandover(ctx, tx, r, set, note) {
    const next = { ...r, ...set };
    if (next.status !== "handed_over") {
      const appt = await col("appointments").findOne({ transaction_id: tx.id, kind: "handover", status: { $nin: ["cancelled"] } }, NO_ID);
      next.status = next.buyer_confirmation.status === "issues" ? "issues" : readyFor(next) ? "ready" : appt ? "scheduled" : "preparing";
    }
    set.status = next.status;
    set.updated_at = nowIso();
    set.history = [...(r.history || []), { at: nowIso(), by: ctx.actor.name, note }].slice(-100);
    await col("handover_records").updateOne({ id: r.id }, { $set: set });
    await audit(ctx, "handover.updated", "handover_records", r.id, { status: r.status }, { status: next.status, note });
    return next;
  }

  route("GET", "/api/tx/:id/handover", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    return handoverView(tx, role);
  });

  route("PATCH", "/api/tx/:id/handover", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!staff(role)) throw new HttpError(403, "Persiapan serah terima diisi developer atau admin");
    if (["cancelled", "rejected", "expired"].includes(tx.status)) throw new HttpError(409, "Transaksi ini sudah ditutup");
    const r = await ensureHandover(tx);
    if (r.status === "handed_over") throw new HttpError(409, "Unit sudah diserahterimakan");
    const b = await readJson(ctx.req);
    const set = {};
    const notes = [];
    if (Array.isArray(b.checklist)) {
      const checklist = r.checklist.map((c) => {
        const u = b.checklist.find((x) => x && x.key === c.key);
        if (!u) return c;
        const done = !!u.done;
        if (done !== c.done) notes.push(`${c.label}: ${done ? "beres" : "belum"}`);
        return { ...c, done, note: u.note !== undefined ? str(u.note).trim().slice(0, 300) : c.note, by: ctx.actor.name, at: nowIso() };
      });
      set.checklist = checklist;
    }
    if (b.add_item) {
      const label = str(b.add_item).trim().slice(0, 120);
      if (label) {
        set.checklist = [...(set.checklist || r.checklist), { key: "x_" + hex(3), label, done: false, note: "", by: ctx.actor.name, at: nowIso() }].slice(0, 40);
        notes.push(`Poin ditambah: ${label}`);
      }
    }
    if (b.keys) {
      const handed = !!b.keys.handed_over;
      const receivedBy = str(b.keys.received_by).trim().slice(0, 120);
      if (handed && !receivedBy) throw new HttpError(400, "Tulis nama penerima kunci");
      set.keys = { handed_over: handed, count: Math.max(0, int(b.keys.count, 0)), received_by: receivedBy, at: handed ? nowIso() : "", by: handed ? ctx.actor.name : "" };
      notes.push(handed ? `Kunci (${set.keys.count}) diserahkan ke ${receivedBy}` : "Kunci belum diserahkan");
    }
    if (b.notes !== undefined) set.notes = str(b.notes).trim().slice(0, 2000);
    const next = await saveHandover(ctx, tx, r, set, notes.join("; ") || "Catatan serah terima diperbarui");
    if (notes.length) await addEvent(ctx, tx, { kind: "status", field: "handover", to: next.status, note: `Serah terima: ${notes.join("; ")}` });
    if (next.status === "ready" && r.status !== "ready") await notify([tx.buyer_id].filter(Boolean), { title: "Unit siap diserahterimakan", body: "Periksa daftar serah terima lalu konfirmasi penerimaan.", tx, kind: "action" });
    return handoverView(tx, role);
  });

  // Final payment check before handover: the bills must be settled, or an admin records why not.
  route("POST", "/api/tx/:id/handover/final-payment", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!staff(role)) throw new HttpError(403, "Pelunasan dikonfirmasi developer atau admin");
    const r = await ensureHandover(tx);
    if (r.status === "handed_over") throw new HttpError(409, "Unit sudah diserahterimakan");
    const b = await readJson(ctx.req);
    const reason = str(b.override_reason).trim().slice(0, 500);
    const outstanding = tx.outstanding || 0;
    if (outstanding > 0 && !(role === "admin" && reason)) {
      throw new HttpError(409, `Masih ada sisa tagihan ${formatPrice(outstanding)}. Selesaikan dulu, atau admin mencatat alasannya (misalnya pelunasan lewat pencairan KPR).`);
    }
    const final_payment = { confirmed: true, by: ctx.actor.name, role, at: nowIso(), paid: tx.paid_amount || 0, outstanding, override_reason: reason };
    const next = await saveHandover(ctx, tx, r, { final_payment }, outstanding > 0 ? `Pelunasan dikonfirmasi dengan catatan: ${reason}` : "Pelunasan dikonfirmasi");
    await addEvent(ctx, tx, { kind: "payment", to: "final_confirmed", note: outstanding > 0 ? `Pelunasan dikonfirmasi admin dengan catatan (${reason})` : "Pelunasan dikonfirmasi sebelum serah terima" });
    void next;
    return handoverView(tx, role);
  });

  route("POST", "/api/tx/:id/handover/confirm", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (role !== "buyer") throw new HttpError(403, "Penerimaan unit dikonfirmasi pembeli");
    const r = await ensureHandover(tx);
    if (r.status === "handed_over") throw new HttpError(409, "Sudah dikonfirmasi");
    const b = await readJson(ctx.req);
    const note = str(b.note).trim().slice(0, 1000);
    if (b.decision === "issues") {
      if (!note) throw new HttpError(400, "Tulis catatan kekurangan unit");
      await saveHandover(ctx, tx, r, { buyer_confirmation: { status: "issues", note, at: nowIso() } }, `Pembeli memberi catatan: ${note}`);
      await addEvent(ctx, tx, { kind: "status", field: "handover", to: "issues", note: `Pembeli memberi catatan serah terima: ${note}` });
      await notify([tx.developer_id, "admin"], { title: `Catatan serah terima dari pembeli ${tx.code}`, body: note, tx, kind: "warning" });
      return handoverView(tx, role);
    }
    if (b.decision !== "accept") throw new HttpError(400, "Pilih terima unit atau beri catatan");
    if (!r.final_payment.confirmed) throw new HttpError(409, "Pelunasan belum dikonfirmasi developer");
    if (!r.keys.handed_over) throw new HttpError(409, "Penyerahan kunci belum dicatat");
    const pending = r.checklist.filter((c) => !c.done);
    if (pending.length) throw new HttpError(409, `Masih ada ${pending.length} poin yang belum beres: ${pending.map((c) => c.label).join(", ")}`);
    const report_number = `BAST-HJ/${new Date().getFullYear()}/${hex(3).toUpperCase()}`;
    await saveHandover(ctx, tx, r, { status: "handed_over", buyer_confirmation: { status: "accepted", note, at: nowIso(), by: ctx.actor.name, ip: ipOf(ctx.req) },
      report_number, handed_over_at: nowIso() }, "Pembeli menerima unit");
    await advanceSub(tx.id, "handover_status", "done");
    await addEvent(ctx, tx, { kind: "status", field: "handover_status", from: tx.handover_status, to: "done", note: `Unit diterima pembeli. Laporan ${report_number}` });
    await notify(txParties(tx).filter((x) => x !== ctx.actor.id), { title: `Serah terima selesai ${tx.code}`, body: `Laporan ${report_number}`, tx, kind: "success" });
    return handoverView(tx, role);
  });

  route("GET", "/api/tx/:id/handover/report", async (ctx) => {
    const { tx } = await loadTx(ctx, ctx.params.id);
    const v = await handoverView(tx, "buyer");
    const row = (k, val) => `<tr><td>${esc(k)}</td><td>${esc(val)}</td></tr>`;
    const dt = (iso) => (iso ? new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) : "-");
    const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Laporan serah terima ${esc(tx.code)}</title>
<style>body{font-family:Arial,sans-serif;max-width:760px;margin:24px auto;padding:0 20px;color:#101828}h1{font-size:20px}table{width:100%;border-collapse:collapse;margin:12px 0}
td,th{border-bottom:1px solid #e4e7ec;padding:7px 4px;text-align:left;font-size:14px;vertical-align:top}.note{font-size:12px;color:#475467}.sig{display:flex;gap:24px;margin-top:40px}.sig div{flex:1;border-top:1px solid #101828;padding-top:6px;font-size:13px}</style></head><body>
<h1>Laporan serah terima unit</h1><p class="note">${esc(v.report_number || "Belum final (menunggu konfirmasi pembeli)")}</p>
<table>${row("Transaksi", tx.code)}${row("Properti", `${tx.project_name}, unit ${tx.unit_code}`)}${row("Pembeli", tx.buyer_name)}${row("Developer", tx.developer_name)}
${row("Status", v.status_label)}${row("Jadwal serah terima", v.appointment ? dt(v.appointment.at) : "-")}
${row("Pelunasan", v.final_payment.confirmed ? `Dikonfirmasi ${v.final_payment.by}, ${dt(v.final_payment.at)}${v.final_payment.override_reason ? ` (catatan: ${v.final_payment.override_reason})` : ""}` : "Belum dikonfirmasi")}
${row("Kunci", v.keys.handed_over ? `${v.keys.count} kunci diterima ${v.keys.received_by}, ${dt(v.keys.at)}` : "Belum diserahkan")}
${row("Konfirmasi pembeli", v.buyer_confirmation.status === "accepted" ? `Diterima ${dt(v.buyer_confirmation.at)}` : v.buyer_confirmation.status === "issues" ? `Catatan: ${v.buyer_confirmation.note}` : "Belum")}</table>
<h2 style="font-size:16px">Daftar periksa</h2><table><tr><th>Poin</th><th>Status</th><th>Catatan</th></tr>
${v.checklist.map((c) => `<tr><td>${esc(c.label)}</td><td>${c.done ? "Beres" : "Belum"}</td><td>${esc(c.note || "")}</td></tr>`).join("")}</table>
<p class="note">Foto kondisi unit: ${v.photos.length} foto tersimpan di transaksi. ${v.notes ? `Catatan: ${esc(v.notes)}` : ""}</p>
<div class="sig"><div>Pembeli<br>${esc(tx.buyer_name)}</div><div>Developer<br>${esc(tx.developer_name)}</div></div>
<p class="note" style="margin-top:28px">Laporan ini catatan dari Huniaja. Berita acara serah terima resmi tetap ditandatangani para pihak dan diunggah ke transaksi sebagai dokumen BAST.</p>
<button onclick="window.print()" style="margin-top:12px;padding:10px 22px;border-radius:99px;border:0;background:#1C3AC6;color:#fff;font-weight:bold">Cetak / simpan PDF</button>
</body></html>`;
    await audit(ctx, "handover.report_viewed", "handover_records", v.id);
    return { raw: Buffer.from(html, "utf8"), headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'" } };
  });

  // =========================================================================
  // Data retention (super admin): personal papers of deals that were cancelled long ago
  // =========================================================================
  const PERSONAL = Object.entries(DOC_CATEGORIES).filter(([, c]) => c.personal).map(([k]) => k);
  const retentionDays = () => Math.max(30, int(process.env.DOC_RETENTION_DAYS, 365));
  async function retentionCandidates() {
    const cutoff = new Date(Date.now() - retentionDays() * 86400000).toISOString();
    const txs = await col("transactions").find({ status: { $in: ["cancelled", "rejected", "expired"] } }, NO_ID).toArray();
    const old = txs.filter((t) => (t.closed_at || t.updated_at || t.created_at || "") < cutoff);
    const out = [];
    for (const t of old) {
      const docs = await col("documents").find({ transaction_id: t.id, category: { $in: PERSONAL }, retention_deleted: { $ne: true } }, NO_ID).toArray();
      if (docs.length) out.push({ tx: t, docs });
    }
    return out;
  }

  route("GET", "/api/admin/documents/retention", async (ctx) => {
    await requireSuperAdmin(ctx);
    const list = await retentionCandidates();
    return {
      days: retentionDays(),
      policy: [
        `Dokumen pribadi (KTP, NPWP, KK, slip gaji, dokumen KPR) dari transaksi yang batal, ditolak, atau kedaluwarsa boleh dihapus setelah ${retentionDays()} hari.`,
        "Dokumen transaksi yang berjalan atau selesai tidak dihapus otomatis karena menjadi catatan hukum para pihak.",
        "Penghapusan dijalankan super admin, tercatat di log audit, dan tidak bisa dibatalkan.",
      ],
      candidates: list.map(({ tx, docs }) => ({ transaction_id: tx.id, code: tx.code, status: tx.status, closed_at: tx.closed_at || tx.updated_at, documents: docs.length })),
    };
  });

  route("POST", "/api/admin/documents/retention/apply", async (ctx) => {
    await requireSuperAdmin(ctx);
    const b = await readJson(ctx.req);
    if (str(b.confirm).trim() !== "HAPUS") throw new HttpError(400, "Ketik HAPUS untuk konfirmasi");
    const list = await retentionCandidates();
    let files = 0;
    for (const { tx, docs } of list) {
      for (const d of docs) {
        const vers = await col("document_versions").find({ document_id: d.id }, NO_ID).toArray();
        if (vers.length) await col("private_blobs").deleteMany({ path: { $in: vers.map((v) => v.path) } });
        files += vers.length;
        await col("documents").updateOne({ id: d.id }, { $set: { retention_deleted: true, retention_deleted_at: nowIso(), filename: "(dihapus sesuai kebijakan retensi)", updated_at: nowIso() } });
        await col("document_links").deleteMany({ document_id: d.id });
      }
      await addEvent(ctx, tx, { kind: "document", to: "retention_deleted", note: `${docs.length} dokumen pribadi dihapus sesuai kebijakan retensi` });
    }
    await audit(ctx, "documents.retention_applied", "documents", "retention", null, { transactions: list.length, files });
    return { ok: true, transactions: list.length, files };
  });

  // Reference data.
  route("GET", "/api/legal/meta", async () => ({
    financing_types: FINANCING_TYPES, financing_status: FIN_STATUS, legal_steps: LEGAL_STEPS, step_status: STEP_STATUS, contract_kinds: CONTRACT_KINDS,
    contract_status: CONTRACT_STATUS, sign_methods: SIGN_METHODS, sign_status: SIGN_STATUS, handover_status: HANDOVER_STATUS, doc_status: DOC_STATUS, doc_groups: DOC_GROUPS,
  }));

  return { ensureSteps, ensureHandover, systemCtx };
}

module.exports = { register, FIN_STATUS, FIN_NEXT, LEGAL_STEPS, CONTRACT_STATUS, SIGN_METHODS, HANDOVER_STATUS, PRIVACY_VERSION };
