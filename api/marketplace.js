/*
 * Huniaja marketplace: developers, agents and buyers transact on one shared record.
 *
 *   projects ─┬─ property_units (Available/Reserved/Booked/Sold/Unavailable)
 *             └─ leads (prospects, optionally referred by an agent code)
 *   transactions (one per booked unit) ─┬─ transaction_events (timeline, never edited)
 *                                       ├─ payments + invoices
 *                                       ├─ documents + document_versions (private files)
 *                                       ├─ appointments (survey, akad, serah terima)
 *                                       ├─ commissions (agent)
 *                                       └─ messages (chat channels)
 *   notifications, complaints, audit_logs
 *
 * Access rule used everywhere: a user sees a transaction only when they are its
 * buyer, agent or developer; admins see all. Each section is then filtered by role.
 * Money is never held by Huniaja: payments are recorded and verified, the money
 * itself goes to the developer's account (or later a licensed payment gateway).
 */
"use strict";

// ---------------------------------------------------------------------------
// Transaction stages
// ---------------------------------------------------------------------------
const STAGES = [
  ["inquiry", "Pertanyaan masuk", "Pembeli"],
  ["prospect", "Calon pembeli terdaftar", "Agen / Developer"],
  ["agent_assignment", "Agen ditunjuk", "Developer"],
  ["unit_selection", "Pemilihan unit", "Pembeli"],
  ["booking_request", "Pengajuan booking", "Pembeli / Agen"],
  ["booking_confirmed", "Booking dikonfirmasi", "Developer"],
  ["buyer_verification", "Verifikasi data pembeli", "Developer"],
  ["booking_fee_payment", "Pembayaran booking fee", "Pembeli"],
  ["payment_verification", "Verifikasi pembayaran", "Developer"],
  ["financing_process", "Proses KPR di bank", "Pembeli / Bank"],
  ["kpr_approval", "Persetujuan KPR / konfirmasi cash", "Bank / Developer"],
  ["document_collection", "Kelengkapan dokumen", "Pembeli"],
  ["legal_verification", "Verifikasi legalitas", "Developer"],
  ["ppjb", "Proses PPJB", "Developer / Notaris"],
  ["akad_scheduling", "Penjadwalan akad", "Developer"],
  ["akad_completed", "Akad selesai", "Notaris / PPAT"],
  ["ajb", "AJB / proses notaris", "Notaris / PPAT"],
  ["final_payment", "Pelunasan", "Pembeli"],
  ["handover", "Serah terima unit", "Developer"],
  ["completed", "Transaksi selesai", "-"],
];
const STAGE_KEYS = STAGES.map((s) => s[0]);
const STAGE = Object.fromEntries(STAGES.map(([key, label, owner]) => [key, { key, label, owner }]));

// Default workflows per purchase method. Admins can change which stages each one skips
// (stored in transaction_statuses); a transaction keeps the flow it started with.
const TX_TYPES = {
  kpr: { label: "KPR", skip: [] },
  cash: { label: "Cash / tunai", skip: ["financing_process"] },
  land: { label: "Tanah / kavling", skip: ["financing_process"] },
  secondary: { label: "Properti sekunder", skip: ["ppjb"] },
  inhouse: { label: "Cicilan developer (in-house)", skip: ["financing_process"] },
};
const flowFor = (type) => STAGE_KEYS.filter((k) => !(TX_TYPES[type] || TX_TYPES.kpr).skip.includes(k));
// Stages every workflow must keep.
const REQUIRED_STAGES = ["booking_request", "booking_confirmed", "completed"];

// Overall transaction status, next to the stage. Only "active" moves forward.
const TX_STATUS = {
  active: "Berjalan", on_hold: "Ditahan", disputed: "Dalam sengketa", completed: "Selesai",
  cancelled: "Dibatalkan", rejected: "Ditolak developer", expired: "Kedaluwarsa",
};
const CLOSED_STATUS = ["completed", "cancelled", "rejected", "expired"];
const BOOKING_STATUS = { requested: "Menunggu konfirmasi", confirmed: "Dikonfirmasi", rejected: "Ditolak", expired: "Kedaluwarsa", cancelled: "Dibatalkan" };
const DEFAULT_HOLD_HOURS = 48;

const DISPUTE_KINDS = { attribution: "Atribusi agen", price: "Harga / pembayaran", document: "Dokumen", other: "Lainnya" };
const DISPUTE_STATUS = { open: "Terbuka", resolved: "Selesai", rejected: "Ditolak admin", withdrawn: "Ditarik" };
const ATTRIBUTION_SOURCES = {
  agent_booking: "Agen membuat booking untuk pembeli",
  agent_request: "Permintaan booking dari agen, disetujui pembeli lewat akunnya",
  lead_referral: "Prospek dari tautan referral agen",
  lead_agent: "Prospek didaftarkan agen",
  lead_assignment: "Agen ditunjuk developer untuk prospek",
  referral_link: "Pembeli booking lewat kode referral agen",
  dispute_resolution: "Diubah lewat penyelesaian sengketa",
};

const LEAD_SOURCES = [
  ["website", "Formulir website"], ["referral", "Tautan referral agen"], ["agent", "Didaftarkan agen"],
  ["developer", "Didaftarkan developer"], ["walk_in", "Datang ke kantor pemasaran"], ["social_media", "Media sosial"],
  ["event", "Pameran / acara"], ["other", "Lainnya"],
];

// Tasks created automatically when a transaction reaches a stage; closed when it moves on.
const TASK_TEMPLATES = {
  booking_request: [
    { key: "confirm_unit", title: "Developer mengonfirmasi unit dan booking", role: "developer", until: "expires" },
    { key: "agent_confirm_buyer", title: "Agen mengonfirmasi data calon pembeli", role: "agent", days: 1 },
  ],
  booking_confirmed: [{ key: "buyer_documents", title: "Pembeli melengkapi dokumen (KTP, NPWP, KK)", role: "buyer", days: 7 }],
  booking_fee_payment: [{ key: "pay_booking_fee", title: "Pembeli membayar booking fee dan mengunggah bukti", role: "buyer", days: 3 }],
  payment_verification: [{ key: "verify_booking_fee", title: "Developer memverifikasi pembayaran booking fee", role: "developer", days: 2 }],
  legal_verification: [{ key: "legal_docs", title: "Developer mengunggah dokumen legalitas", role: "developer", days: 7 }],
  akad_scheduling: [{ key: "schedule_akad", title: "Developer menjadwalkan akad", role: "developer", days: 7 }],
  final_payment: [{ key: "pay_final", title: "Pembeli melunasi pembayaran", role: "buyer", days: 14 }],
  handover: [{ key: "handover", title: "Developer menyerahkan unit dan berita acara", role: "developer", days: 14 }],
};
const TASK_STATUS = { open: "Belum selesai", done: "Selesai", cancelled: "Dibatalkan" };
const ROLE_NAME = { buyer: "Pembeli", agent: "Agen", developer: "Developer", admin: "Admin Huniaja" };
const stageLabel = (key, type) =>
  key === "kpr_approval" ? (type === "kpr" ? "Persetujuan KPR (SP3K)" : "Konfirmasi pembayaran cash") : (STAGE[key] || {}).label || key;

// Sub-statuses kept apart from the main stage (prompt: payment status is separate).
const SUB_STATUS = {
  financing_status: ["not_started", "in_process", "approved", "rejected", "cash", "not_needed"],
  legal_status: ["not_started", "in_review", "verified", "issue"],
  contract_status: ["none", "ppjb_process", "ppjb_signed", "akad_scheduled", "akad_done", "ajb_process", "ajb_done"],
  handover_status: ["not_ready", "scheduled", "done"],
};
const SUB_LABEL = {
  not_started: "Belum mulai", in_process: "Diproses", approved: "Disetujui", rejected: "Ditolak", cash: "Cash",
  not_needed: "Tidak perlu", in_review: "Diperiksa", verified: "Terverifikasi", issue: "Ada masalah", none: "Belum ada",
  ppjb_process: "PPJB diproses", ppjb_signed: "PPJB ditandatangani", akad_scheduled: "Akad dijadwalkan",
  akad_done: "Akad selesai", ajb_process: "AJB diproses", ajb_done: "AJB selesai", not_ready: "Belum siap",
  scheduled: "Dijadwalkan", done: "Selesai", unpaid: "Belum ada pembayaran", waiting: "Menunggu verifikasi",
  partial: "Sebagian lunas", paid_off: "Lunas",
};
// Reaching a stage moves the related sub-status along.
const STAGE_EFFECTS = {
  financing_process: { financing_status: "in_process" },
  kpr_approval: { financing_status: "approved" },
  legal_verification: { legal_status: "in_review" },
  ppjb: { legal_status: "verified", contract_status: "ppjb_process" },
  akad_scheduling: { contract_status: "akad_scheduled" },
  akad_completed: { contract_status: "akad_done" },
  ajb: { contract_status: "ajb_process" },
  handover: { handover_status: "scheduled" },
  completed: { handover_status: "done", contract_status: "ajb_done" },
};

const { COMMISSION_TRIGGERS } = require("./finance");
const UNIT_STATUS = ["available", "reserved", "booked", "sold", "unavailable"];
const PAYMENT_KINDS = { booking_fee: "Booking fee", dp: "Uang muka (DP)", dp_installment: "Cicilan DP", final: "Pelunasan", other: "Biaya lainnya" };

// Document categories (Phase 5 document center). `personal` ones are hidden from agents (privacy).
// `group` orders the document center; `staff` = only developer/admin upload; `multi` = many files, not versions of one;
// `need` = which purchase methods expect it (shown as "Belum diunggah" until it arrives).
const DOC_GROUPS = {
  identitas: "Identitas pembeli", developer: "Dokumen developer", properti: "Dokumen properti", pembayaran: "Bukti pembayaran",
  pemesanan: "Booking & pemesanan", kpr: "KPR", legal: "Legalitas & kontrak", serah_terima: "Serah terima", lain: "Lainnya",
};
const ALL_TYPES = ["kpr", "cash", "land", "secondary", "inhouse"];
const DOC_CATEGORIES = {
  ktp: { label: "KTP", personal: true, group: "identitas", need: ALL_TYPES },
  npwp: { label: "NPWP", personal: true, group: "identitas", need: ALL_TYPES },
  kk: { label: "Kartu Keluarga", personal: true, group: "identitas", need: ALL_TYPES },
  slip_gaji: { label: "Slip gaji / rekening koran", personal: true, group: "kpr", need: ["kpr"] },
  dokumen_developer: { label: "Dokumen developer (akta, NIB, izin)", group: "developer", staff: true, need: ["kpr", "cash", "land", "inhouse"] },
  dokumen_properti: { label: "Dokumen properti (PBG/IMB, site plan)", group: "properti", staff: true, need: ALL_TYPES },
  bukti_bayar: { label: "Bukti pembayaran", group: "pembayaran", multi: true },
  booking_form: { label: "Formulir booking", group: "pemesanan", need: ALL_TYPES },
  surat_pemesanan: { label: "Surat pemesanan", group: "pemesanan", need: ALL_TYPES },
  dokumen_kpr: { label: "Dokumen KPR", personal: true, group: "kpr", need: ["kpr"] },
  sp3k: { label: "Surat persetujuan kredit (SP3K)", group: "kpr", need: ["kpr"] },
  ppjb: { label: "PPJB", group: "legal", need: ["kpr", "cash", "land", "inhouse"] },
  sertifikat: { label: "Sertifikat", group: "legal", need: ALL_TYPES },
  legal_check: { label: "Dokumen legalitas / hasil pemeriksaan", group: "legal", staff: true, need: ALL_TYPES },
  ajb: { label: "AJB", group: "legal", staff: true, need: ALL_TYPES },
  bukti_legal: { label: "Bukti proses legal / akad", group: "legal", staff: true, multi: true },
  kontrak: { label: "Draf / berkas kontrak", group: "legal", staff: true, multi: true },
  bast: { label: "Berita acara serah terima", group: "serah_terima", need: ALL_TYPES },
  foto_serah_terima: { label: "Foto kondisi unit", group: "serah_terima", staff: true, multi: true, images: true },
  lainnya: { label: "Dokumen lainnya", group: "lain", multi: true },
};
const ALLOWED_DOC_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
// Seven document statuses (Phase 5). "not_uploaded" is shown for an expected category with no file yet.
const DOC_STATUS = {
  not_uploaded: "Belum diunggah", uploaded: "Diunggah", under_review: "Sedang diperiksa", approved: "Disetujui",
  rejected: "Ditolak", expired: "Kedaluwarsa", revision_required: "Perlu revisi",
};
// Older records used "verified"; documents whose validity date passed read as expired.
const docStatus = (d) => {
  const s = d.status === "verified" ? "approved" : d.status;
  return s === "approved" && d.expires_at && d.expires_at < new Date().toISOString() ? "expired" : s;
};

// Chat channels and who is in them.
const CHANNELS = {
  all: { label: "Semua pihak", roles: ["buyer", "agent", "developer"] },
  buyer_agent: { label: "Pembeli & agen", roles: ["buyer", "agent"] },
  buyer_developer: { label: "Pembeli & developer", roles: ["buyer", "developer"] },
  agent_developer: { label: "Agen & developer", roles: ["agent", "developer"] },
  support: { label: "Bantuan admin Huniaja", roles: ["buyer", "agent", "developer"] },
};

function register(h) {
  const { route, col, HttpError, readJson, readBody, parseMultipartFile, requireAdmin, requireSuperAdmin, currentUser, audit,
    limiter, ipOf, normRole, MAX_UPLOAD, dbClient } = h;
  const { uuid, hex, nowIso, str, int, strList, NO_ID, iregex, formatPrice } = h.util;

  // --- database transactions ----------------------------------------------------
  // Booking, rejection and expiry change several records at once (unit lock, booking,
  // transaction, lead). With a replica set (MongoDB Atlas) they run in one database
  // transaction; the guarded updates below stay correct even without one.
  const txnUnsupported = (e) => e && (e.code === 20 || /Transaction numbers are only allowed|replica set|does not support transactions/i.test(e.message || ""));
  // How the last multi-record write ran, for the admin system check.
  let atomicMode = "belum dipakai";
  async function runAtomic(fn) {
    if (!dbClient || typeof dbClient.startSession !== "function") {
      atomicMode = "cadangan: tanpa klien database";
      return fn(null);
    }
    atomicMode = "transaksi database";
    const session = dbClient.startSession();
    try {
      let out;
      await session.withTransaction(async () => {
        out = await fn(session);
      });
      return out;
    } catch (e) {
      if (txnUnsupported(e)) {
        atomicMode = "cadangan: database tidak mendukung transaksi";
        return fn(null);
      }
      throw e;
    } finally {
      await session.endSession();
    }
  }
  const S = (session) => (session ? { session } : {});
  // Payment and commission module (finance.js), set at the end of register().
  let fin = null;
  let ops = null;
  const isDupKey = (e) => e && (e.code === 11000 || /E11000|duplicate key/i.test(e.message || ""));
  // Work done by the server itself (expiry sweep) is logged as the system.
  const systemCtx = () => ({ actor: { kind: "system", id: "system", name: "Sistem Huniaja", role: "system" }, req: { headers: {}, socket: {} }, source: "system" });
  const num = (v) => {
    const n = Number(String(v == null ? "" : v).replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const strip = (d) => {
    if (d) delete d._id;
    return d;
  };

  // --- who is calling ---------------------------------------------------------
  // Admins send their bearer token; users send their session cookie.
  async function actor(ctx) {
    const auth = ctx.req.headers.authorization || "";
    if (auth.startsWith("Bearer ")) {
      const sess = await col("admin_sessions").findOne({ token: auth.slice(7) }, NO_ID);
      if (sess) {
        await requireAdmin(ctx);
        return ctx.actor;
      }
    }
    const u = await currentUser(ctx);
    return { ...ctx.actor, user: u };
  }
  const isAdmin = (a) => a.kind === "admin";

  async function requireUser(ctx, roles, { verified = false } = {}) {
    const a = await actor(ctx);
    if (isAdmin(a)) throw new HttpError(403, "Halaman ini untuk akun pengguna, bukan admin");
    if (roles && !roles.includes(a.role)) throw new HttpError(403, "Akun Anda tidak punya akses ke fitur ini");
    if (a.status === "suspended") throw new HttpError(403, "Akun Anda dinonaktifkan");
    if (verified && a.status !== "active") {
      throw new HttpError(403, "Akun Anda belum diverifikasi admin Huniaja. Lengkapi profil lalu tunggu verifikasi.");
    }
    return a;
  }

  async function userNames(ids) {
    const list = ids.filter(Boolean).length
      ? await col("users").find({ user_id: { $in: ids.filter(Boolean) } }, { projection: { _id: 0, password_hash: 0 } }).toArray()
      : [];
    return new Map(list.map((u) => [u.user_id, u]));
  }

  // --- notifications ----------------------------------------------------------
  // Recipients are user ids, or "admin" for the admin dashboard.
  async function notify(recipients, { title, body = "", tx = null, link = "", sender = "Sistem Huniaja", kind = "info", category = "" }) {
    const uniq = [...new Set(recipients.filter(Boolean))];
    for (const user_id of uniq) {
      const n = {
        id: uuid(), user_id, title, body, kind, sender, category: category || "",
        transaction_id: tx ? tx.id : "", transaction_code: tx ? tx.code : "",
        link: link || (tx ? `/dashboard?menu=transaksi&tx=${tx.id}` : ""), read: false, at: new Date(),
      };
      await col("notifications").insertOne({ ...n });
      // Phase 6: email copy when the user switched it on (never blocks or fails the action).
      if (hooks.onNotified) await hooks.onNotified(user_id, n).catch((e) => console.error("[notify] delivery:", e.message));
    }
  }
  const txParties = (tx) => [tx.buyer_id, tx.agent_id, tx.developer_id];

  const hooks = {
    async onRegistered(user) {
      if (user.role !== "buyer") {
        await notify(["admin"], {
          title: `${user.role === "developer" ? "Developer" : "Agen"} baru menunggu verifikasi`,
          body: `${user.name} (${user.email}) mendaftar dan perlu diverifikasi.`, link: "/admin/dashboard?menu=users", kind: "action",
        });
      }
      // A buyer who was booked for by an agent before registering gets linked now.
      const open = await col("transactions").find({ buyer_email: user.email, buyer_id: "" }, NO_ID).toArray();
      for (const tx of open) {
        // Linking the account fills in the buyer; it is not a change of attribution.
        const set = { buyer_id: user.user_id };
        if (tx.attribution) set.attribution = { ...tx.attribution, buyer_id: user.user_id };
        await col("transactions").updateOne({ id: tx.id }, { $set: set });
        if (tx.booking_id) await col("bookings").updateOne({ id: tx.booking_id }, { $set: { buyer_id: user.user_id } });
        await col("transaction_participants").updateOne({ transaction_id: tx.id, role: "buyer", user_id: "" }, { $set: { user_id: user.user_id, name: user.name, linked_at: nowIso() } });
        await notify([user.user_id], { title: `Transaksi ${tx.code} terhubung ke akun Anda`, tx });
      }
    },
    async onUserVerified(user, status, reason) {
      const msg = { active: "Akun Anda sudah diverifikasi. Semua fitur sudah bisa dipakai.",
        rejected: `Verifikasi akun ditolak: ${reason}`, suspended: `Akun Anda dinonaktifkan: ${reason}`, pending: "Akun Anda kembali menunggu verifikasi." };
      await notify([user.user_id], { title: "Status verifikasi akun", body: msg[status] || status, link: "/dashboard", kind: status === "active" ? "success" : "warning" });
    },
  };

  // =========================================================================
  // Profile
  // =========================================================================
  route("GET", "/api/me/profile", async (ctx) => {
    const a = await requireUser(ctx);
    const u = h.publicUser(a.user);
    const developer = a.role === "developer" ? strip(await col("developers").findOne({ user_id: a.id }, NO_ID)) : null;
    const agent = a.role === "agent" ? strip(await col("agents").findOne({ user_id: a.id }, NO_ID)) : null;
    return { user: u, developer, agent };
  });

  route("PUT", "/api/me/profile", async (ctx) => {
    const a = await requireUser(ctx);
    const b = await readJson(ctx.req);
    const set = {};
    if (b.name !== undefined) {
      if (str(b.name).trim().length < 2) throw new HttpError(400, "Nama wajib diisi");
      set.name = str(b.name).trim().slice(0, 120);
    }
    if (b.phone !== undefined) set.phone = str(b.phone).replace(/[^\d+]/g, "").slice(0, 20);
    const before = { name: a.user.name, phone: a.user.phone };
    if (Object.keys(set).length) await col("users").updateOne({ user_id: a.id }, { $set: { ...set, updated_at: nowIso() } });
    if (a.role === "developer" && b.developer) {
      const d = b.developer;
      const dset = {};
      for (const [k, max] of [["company_name", 150], ["nib", 40], ["npwp", 30], ["address", 300], ["phone", 30], ["website", 200], ["bank_name", 60], ["bank_account", 40], ["bank_holder", 120], ["about", 1500]]) {
        if (d[k] !== undefined) dset[k] = str(d[k]).trim().slice(0, max);
      }
      await col("developers").updateOne({ user_id: a.id }, { $set: { ...dset, updated_at: nowIso() } });
    }
    if (a.role === "agent" && b.agent) {
      const d = b.agent;
      const aset = {};
      for (const [k, max] of [["agency", 150], ["phone", 30], ["area", 150], ["nik_last4", 4], ["bank_name", 60], ["bank_account", 40], ["bank_holder", 120]]) {
        if (d[k] !== undefined) aset[k] = str(d[k]).trim().slice(0, max);
      }
      await col("agents").updateOne({ user_id: a.id }, { $set: { ...aset, updated_at: nowIso() } });
    }
    await audit(ctx, "profile.updated", "users", a.id, before, { ...set, developer: b.developer, agent: b.agent });
    return { ok: true };
  });

  // Verification papers for developers/agents (KTP, NIB, ...), stored privately.
  route("POST", "/api/me/verification-docs", async (ctx) => {
    const a = await requireUser(ctx, ["developer", "agent"]);
    const kind = str(ctx.query.get("kind"), "lainnya").slice(0, 30);
    const file = await readPrivateFile(ctx);
    const path = `private/verify/${a.id}/${hex(12)}`;
    await col("private_blobs").insertOne({ path, data: file.data, content_type: file.contentType, size: file.data.length, owner: a.id, created_at: nowIso() });
    const doc = { id: uuid(), kind, filename: file.filename, path, content_type: file.contentType, size: file.data.length, at: nowIso() };
    const target = a.role === "developer" ? "developers" : "agents";
    const cur = await col(target).findOne({ user_id: a.id }, NO_ID);
    await col(target).updateOne({ user_id: a.id }, { $set: { verification_docs: [...((cur && cur.verification_docs) || []), doc] } });
    await audit(ctx, "verification_doc.uploaded", target, a.id, null, { kind, filename: file.filename });
    await notify(["admin"], { title: "Dokumen verifikasi baru", body: `${a.name} mengunggah ${kind}.`, link: "/admin/dashboard?menu=users" });
    return { ok: true, doc: { ...doc, path: undefined } };
  });

  route("GET", "/api/verification-docs/:userId/:docId", async (ctx) => {
    const a = await actor(ctx);
    if (!isAdmin(a) && a.id !== ctx.params.userId) throw new HttpError(403, "Tidak boleh membuka dokumen ini");
    const owner = await col("users").findOne({ user_id: ctx.params.userId }, NO_ID);
    if (!owner) throw new HttpError(404, "Tidak ditemukan");
    const prof = await col(normRole(owner.role) === "developer" ? "developers" : "agents").findOne({ user_id: owner.user_id }, NO_ID);
    const doc = ((prof && prof.verification_docs) || []).find((d) => d.id === ctx.params.docId);
    if (!doc) throw new HttpError(404, "Tidak ditemukan");
    await audit(ctx, "verification_doc.viewed", "users", owner.user_id, null, { doc: doc.id });
    return sendBlob(doc.path, doc.filename);
  });

  // Public listing photos uploaded by a verified developer (shown on project pages).
  route("POST", "/api/me/upload-image", async (ctx) => {
    const a = await requireUser(ctx, ["developer"], { verified: true });
    limiter.hit("img:" + a.id, 200, 3600 * 1000);
    const buf = await readBody(ctx.req, MAX_UPLOAD + 64 * 1024);
    const file = parseMultipartFile(buf, ctx.req.headers["content-type"], "file");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.contentType)) throw new HttpError(400, "Hanya foto JPG, PNG, atau WebP");
    if (file.data.length > MAX_UPLOAD) throw new HttpError(413, "Ukuran file maksimal 8 MB");
    const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.contentType];
    const p = `huniaja/uploads/dev/${hex(16)}.${ext}`;
    await col("file_blobs").insertOne({ path: p, data: file.data, content_type: file.contentType, size: file.data.length, owner: a.id, created_at: nowIso() });
    await audit(ctx, "file.uploaded", "file", p, null, { filename: file.filename, size: file.data.length });
    return { url: `/api/files/${p}`, path: p };
  });

  // =========================================================================
  // Private files
  // =========================================================================
  // The file's first bytes must match its declared type, so a renamed script or archive is refused.
  function sniffType(data) {
    const b = data.subarray(0, 12);
    if (b.slice(0, 4).toString("latin1") === "%PDF") return "application/pdf";
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
    if (b[0] === 0x89 && b.slice(1, 4).toString("latin1") === "PNG") return "image/png";
    if (b.slice(0, 4).toString("latin1") === "RIFF" && b.slice(8, 12).toString("latin1") === "WEBP") return "image/webp";
    return "";
  }

  async function readPrivateFile(ctx) {
    const buf = await readBody(ctx.req, MAX_UPLOAD + 64 * 1024);
    const file = parseMultipartFile(buf, ctx.req.headers["content-type"], "file");
    if (!ALLOWED_DOC_TYPES.includes(file.contentType)) throw new HttpError(400, "Hanya PDF, JPG, PNG, atau WebP");
    if (file.data.length > MAX_UPLOAD) throw new HttpError(413, "Ukuran file maksimal 8 MB");
    if (!file.data.length) throw new HttpError(400, "File kosong");
    if (sniffType(file.data) !== file.contentType) throw new HttpError(400, "Isi file tidak sesuai jenisnya. Unggah PDF, JPG, PNG, atau WebP asli.");
    file.filename = str(file.filename).replace(/[^\w.\- ()]/g, "_").slice(0, 120) || "dokumen";
    return file;
  }

  // Optional encryption at rest for private files (AES-256-GCM). Set DOC_ENCRYPTION_KEY (32 bytes, base64 or hex)
  // to turn it on for new uploads; files stored before stay readable. Losing the key makes encrypted files unreadable.
  const nodeCrypto = require("crypto");
  const encKey = (() => {
    const raw = str(process.env.DOC_ENCRYPTION_KEY).trim();
    if (!raw) return null;
    const k = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
    return k.length === 32 ? k : null;
  })();
  const sha256 = (data) => nodeCrypto.createHash("sha256").update(data).digest("hex");
  function sealBlob(data) {
    if (!encKey) return { data };
    const iv = nodeCrypto.randomBytes(12);
    const c = nodeCrypto.createCipheriv("aes-256-gcm", encKey, iv);
    const enc = Buffer.concat([c.update(data), c.final()]);
    return { data: enc, enc: "aes-256-gcm", iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64") };
  }
  async function readBlob(path) {
    const blob = await col("private_blobs").findOne({ path });
    if (!blob) return null;
    let data = Buffer.isBuffer(blob.data) ? blob.data : Buffer.from(blob.data.buffer || blob.data);
    if (blob.enc === "aes-256-gcm") {
      if (!encKey) throw new HttpError(500, "Kunci enkripsi dokumen tidak tersedia di server");
      const d = nodeCrypto.createDecipheriv("aes-256-gcm", encKey, Buffer.from(blob.iv, "base64"));
      d.setAuthTag(Buffer.from(blob.tag, "base64"));
      data = Buffer.concat([d.update(data), d.final()]);
    }
    return { ...blob, data };
  }

  async function sendBlob(path, filename) {
    const blob = await readBlob(path);
    if (!blob) throw new HttpError(404, "File tidak ditemukan");
    const type = blob.content_type || "application/octet-stream";
    return {
      raw: blob.data,
      headers: {
        "Content-Type": type,
        "Content-Disposition": `inline; filename="${str(filename).replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        // Generated drafts are HTML: no scripts, no outside requests.
        ...(type.startsWith("text/html") ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:" } : {}),
      },
    };
  }

  // =========================================================================
  // Projects & units
  // =========================================================================
  function projectIn(b, partial) {
    const out = {};
    const s = (k, max) => {
      if (b[k] !== undefined) out[k] = str(b[k]).trim().slice(0, max);
    };
    s("name", 150); s("location", 200); s("city", 80); s("address", 300); s("description", 5000);
    s("legal", 120); s("promo", 500); s("specification", 3000); s("map_url", 500); s("video_url", 500); s("tour_url", 500);
    s("property_type", 60); s("category", 40); s("brochure_url", 500); s("province", 80); s("district", 80);
    // Phase 2 completion: for sale or for rent (rent prices are per month or per year).
    if (b.offer_type !== undefined) {
      if (!OFFER_TYPES[b.offer_type]) throw new HttpError(400, "Jenis transaksi harus Dijual atau Disewakan");
      out.offer_type = b.offer_type;
    }
    if (b.rent_period !== undefined) out.rent_period = b.rent_period === "tahun" ? "tahun" : "bulan";
    if (out.brochure_url && !/^(https:\/\/|\/api\/files\/)/.test(out.brochure_url)) out.brochure_url = "";
    // Marketing kit for agents: [{ title, url }] (brochures, price lists, photo folders).
    if (b.marketing_materials !== undefined) {
      out.marketing_materials = (Array.isArray(b.marketing_materials) ? b.marketing_materials : [])
        .map((m) => ({ title: str(m && m.title).trim().slice(0, 120), url: str(m && m.url).trim().slice(0, 500) }))
        .filter((m) => m.title && /^(https:\/\/|\/api\/files\/)/.test(m.url)).slice(0, 20);
    }
    if (b.facilities !== undefined) out.facilities = strList(b.facilities).map((x) => x.slice(0, 80)).slice(0, 40);
    if (b.images !== undefined) out.images = strList(b.images).filter((x) => /^(https:\/\/|\/api\/files\/)/.test(x)).slice(0, 30);
    if (b.payment_methods !== undefined) {
      out.payment_methods = strList(b.payment_methods).filter((m) => Object.keys(TX_TYPES).includes(m));
    }
    if (b.commission_type !== undefined) out.commission_type = b.commission_type === "fixed" ? "fixed" : "percent";
    if (b.commission_value !== undefined) out.commission_value = Math.max(0, num(b.commission_value));
    // When an agent's commission becomes payable (agreed before any transaction).
    if (b.commission_trigger !== undefined) out.commission_trigger = COMMISSION_TRIGGERS[b.commission_trigger] ? b.commission_trigger : "completed";
    if (b.booking_fee !== undefined) out.booking_fee = Math.max(0, num(b.booking_fee));
    // Booking rules shown to buyers before they book.
    if (b.booking_terms !== undefined) out.booking_terms = str(b.booking_terms).trim().slice(0, 3000);
    if (b.booking_hold_hours !== undefined) {
      const hrs = Math.round(num(b.booking_hold_hours));
      if (hrs < 1 || hrs > 720) throw new HttpError(400, "Batas waktu konfirmasi booking 1 sampai 720 jam");
      out.booking_hold_hours = hrs;
    }
    if (b.open_to_agents !== undefined) out.open_to_agents = b.open_to_agents !== false;
    if (b.lat !== undefined) out.lat = num(b.lat);
    if (b.lng !== undefined) out.lng = num(b.lng);
    if (!partial && (!out.name || !out.location)) throw new HttpError(422, "Nama proyek dan lokasi wajib diisi");
    if (out.commission_type === "percent" && out.commission_value > 10) throw new HttpError(400, "Komisi persen maksimal 10%");
    return out;
  }

  function unitIn(b, partial) {
    const out = {};
    if (b.code !== undefined) out.code = str(b.code).trim().slice(0, 40);
    if (b.type !== undefined) out.type = str(b.type).trim().slice(0, 60);
    for (const k of ["lt", "lb", "kt", "km", "floors", "price"]) if (b[k] !== undefined) out[k] = Math.max(0, num(b[k]));
    if (b.facing !== undefined) out.facing = str(b.facing).trim().slice(0, 30);
    if (b.note !== undefined) out.note = str(b.note).trim().slice(0, 500);
    if (b.specification !== undefined) out.specification = str(b.specification).trim().slice(0, 1000);
    if (!partial && (!out.code || !out.price)) throw new HttpError(422, "Kode unit dan harga wajib diisi");
    return out;
  }

  // --- offer types (Phase 2 completion) ---------------------------------------
  const OFFER_TYPES = { sale: "Dijual", rent: "Disewakan" };
  const offerOf = (p) => (p && OFFER_TYPES[p.offer_type] ? p.offer_type : "sale");

  // --- categories ------------------------------------------------------------
  const DEFAULT_CATEGORIES = [
    ["rumah", "Rumah"], ["tanah", "Tanah"], ["apartemen", "Apartemen"], ["ruko", "Ruko"], ["rukan", "Rukan"],
    ["villa", "Villa"], ["gudang", "Gudang"], ["komersial", "Properti komersial"], ["lainnya", "Properti lainnya"],
  ];
  // Projects made before categories existed only carry a free-text type.
  const TYPE_TO_CAT = { rumah: "rumah", townhouse: "rumah", apartemen: "apartemen", ruko: "ruko", rukan: "rukan", "tanah / kavling": "tanah", tanah: "tanah", villa: "villa", gudang: "gudang" };
  const categoryOf = (p) => p.category || TYPE_TO_CAT[str(p.property_type).toLowerCase()] || "lainnya";
  const slugify = (s) => str(s).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  let categoriesReady = false;
  async function loadCategories(includeInactive) {
    if (!categoriesReady) {
      for (const [slug, name] of DEFAULT_CATEGORIES) {
        if (!(await col("property_categories").findOne({ slug }, NO_ID))) {
          await col("property_categories").insertOne({ id: "cat_" + slug, slug, name, description: "", active: true, order: DEFAULT_CATEGORIES.findIndex((c) => c[0] === slug) + 1, created_at: nowIso(), updated_at: nowIso() });
        }
      }
      categoriesReady = true;
    }
    const list = await col("property_categories").find(includeInactive ? {} : { active: true }, NO_ID).sort({ order: 1 }).toArray();
    return list;
  }
  async function checkCategory(slug) {
    if (!slug) return;
    const cats = await loadCategories(false);
    if (!cats.some((c) => c.slug === slug)) throw new HttpError(400, "Kategori properti tidak dikenal");
  }

  // --- unit history (prices and availability) -----------------------------------
  const byOf = (ctx) => (ctx && ctx.actor && (ctx.actor.name || ctx.actor.email || ctx.actor.id)) || "Sistem";
  async function logUnit(ctx, unit, change, note, txId) {
    const base = { unit_id: unit.id, unit_code: unit.code, project_id: unit.project_id, by: byOf(ctx), note: str(note).slice(0, 300), at: nowIso() };
    if (change.price !== undefined && Number(change.price) !== Number(unit.price || 0)) {
      await col("property_prices").insertOne({ id: uuid(), ...base, old_price: unit.price || 0, new_price: Number(change.price) });
    }
    if (change.status !== undefined && change.status !== unit.status) {
      await col("property_availability").insertOne({ id: uuid(), ...base, from: unit.status || "", to: change.status, transaction_id: txId || "" });
    }
  }
  // Every status change outside a plain edit goes through here so the history stays complete.
  async function moveUnit(ctx, unitId, to, note, extra = {}, guard = {}, txId = "") {
    const u = await col("property_units").findOne({ id: unitId, ...guard }, NO_ID);
    if (!u) return false;
    await col("property_units").updateOne({ id: unitId, ...guard }, { $set: { status: to, updated_at: nowIso(), ...extra } });
    await logUnit(ctx, u, { status: to }, note, txId);
    return true;
  }

  async function refreshProjectSummary(projectId) {
    const units = await col("property_units").find({ project_id: projectId, is_deleted: { $ne: true } }, NO_ID).toArray();
    const avail = units.filter((u) => u.status === "available");
    const prices = units.map((u) => u.price).filter((p) => p > 0);
    await col("projects").updateOne({ id: projectId }, {
      $set: {
        unit_total: units.length, unit_available: avail.length,
        price_from: prices.length ? Math.min(...prices) : 0, price_to: prices.length ? Math.max(...prices) : 0,
      },
    });
  }

  async function ownProject(a, id) {
    const p = await col("projects").findOne({ id, is_deleted: { $ne: true } }, NO_ID);
    if (!p) throw new HttpError(404, "Proyek tidak ditemukan");
    if (!isAdmin(a) && p.developer_id !== a.id) throw new HttpError(403, "Ini bukan proyek Anda");
    return p;
  }

  route("GET", "/api/dev/projects", async (ctx) => {
    const a = await requireUser(ctx, ["developer"]);
    const list = await col("projects").find({ developer_id: a.id, is_deleted: { $ne: true } }, NO_ID).sort({ created_at: -1 }).toArray();
    // The developer sees the same publication checklist the admin uses.
    return Promise.all(list.map(async (p) => ({ ...p, publish_check: await publishCheck(p) })));
  });

  route("POST", "/api/dev/projects", async (ctx) => {
    const a = await requireUser(ctx, ["developer"], { verified: true });
    const p = projectIn(await readJson(ctx.req));
    await checkCategory(p.category);
    const dev = await col("developers").findOne({ user_id: a.id }, NO_ID);
    const rec = {
      id: "prj_" + hex(6), developer_id: a.id, developer_name: (dev && dev.company_name) || a.name,
      payment_methods: ["kpr", "cash"], commission_type: "percent", commission_value: 0, booking_fee: 0, open_to_agents: true,
      facilities: [], images: [], marketing_materials: [], offer_type: "sale", rent_period: "bulan", province: "", district: "", ...p, slug: slugify(p.name), status: "draft", verification: "pending", verification_reason: "",
      featured: false, unit_total: 0, unit_available: 0, price_from: 0, price_to: 0, views: 0, created_at: nowIso(), updated_at: nowIso(),
    };
    // Left empty unless chosen (or implied by the old type field): the publish checklist asks for it.
    rec.category = rec.category || TYPE_TO_CAT[str(rec.property_type).toLowerCase()] || "";
    await col("projects").insertOne({ ...rec });
    await audit(ctx, "project.created", "projects", rec.id, null, rec);
    await notify(["admin"], { title: "Proyek baru menunggu verifikasi", body: `${rec.name} oleh ${rec.developer_name}`, link: "/admin/dashboard?menu=projects" });
    return rec;
  });

  route("PUT", "/api/dev/projects/:id", async (ctx) => {
    const a = await actor(ctx);
    if (!isAdmin(a)) await requireUser(ctx, ["developer"], { verified: true });
    const before = await ownProject(a, ctx.params.id);
    const b = await readJson(ctx.req);
    const set = projectIn(b, true);
    if (set.category !== undefined) await checkCategory(set.category);
    if (set.name) set.slug = slugify(set.name);
    if (b.status !== undefined) {
      if (!["draft", "published", "archived"].includes(b.status)) throw new HttpError(400, "Status proyek tidak valid");
      set.status = b.status;
    }
    // Changing listing details sends a verified project back to review (admins excepted).
    // A rejected project goes back to review once the developer saves a fix; a suspended one waits for an admin.
    const material = ["name", "location", "legal", "description", "images", "specification", "category", "offer_type"].some((k) => k in set && JSON.stringify(set[k]) !== JSON.stringify(before[k]));
    if (!isAdmin(a) && material && before.verification === "verified") set.verification = "pending";
    if (!isAdmin(a) && before.verification === "rejected") set.verification = "pending";
    set.updated_at = nowIso();
    await col("projects").updateOne({ id: before.id }, { $set: set });
    const after = await col("projects").findOne({ id: before.id }, NO_ID);
    // New commission terms become a new agreement version at once; bookings made earlier keep theirs.
    if (["commission_type", "commission_value", "commission_trigger"].some((k) => k in set)) await fin.standardAgreement(after);
    await audit(ctx, "project.updated", "projects", before.id, before, after);
    return after;
  });

  route("GET", "/api/dev/projects/:id/units", async (ctx) => {
    const a = await actor(ctx);
    if (!isAdmin(a)) await requireUser(ctx, ["developer"]);
    await ownProject(a, ctx.params.id);
    return col("property_units").find({ project_id: ctx.params.id, is_deleted: { $ne: true } }, NO_ID).sort({ code: 1 }).toArray();
  });

  route("POST", "/api/dev/projects/:id/units", async (ctx) => {
    const a = await actor(ctx);
    if (!isAdmin(a)) await requireUser(ctx, ["developer"], { verified: true });
    const p = await ownProject(a, ctx.params.id);
    const b = await readJson(ctx.req);
    const list = Array.isArray(b.units) ? b.units : [b];
    if (list.length > 300) throw new HttpError(400, "Maksimal 300 unit sekali tambah");
    const existing = await col("property_units").find({ project_id: p.id, is_deleted: { $ne: true } }, NO_ID).toArray();
    const codes = new Set(existing.map((u) => u.code.toLowerCase()));
    const created = [];
    for (const raw of list) {
      const u = unitIn(raw);
      if (codes.has(u.code.toLowerCase())) throw new HttpError(409, `Kode unit ${u.code} sudah ada di proyek ini`);
      codes.add(u.code.toLowerCase());
      const rec = { id: "unit_" + hex(6), project_id: p.id, developer_id: p.developer_id, ...u, status: "available", transaction_id: "", created_at: nowIso(), updated_at: nowIso() };
      await col("property_units").insertOne({ ...rec });
      await logUnit(ctx, { ...rec, price: 0, status: "" }, { price: rec.price, status: "available" }, "Unit ditambahkan");
      created.push(rec);
    }
    await refreshProjectSummary(p.id);
    await audit(ctx, "units.created", "projects", p.id, null, { units: created.map((u) => ({ id: u.id, code: u.code, price: u.price })) });
    return created;
  });

  route("PUT", "/api/dev/units/:id", async (ctx) => {
    const a = await actor(ctx);
    if (!isAdmin(a)) await requireUser(ctx, ["developer"], { verified: true });
    const unit = await col("property_units").findOne({ id: ctx.params.id, is_deleted: { $ne: true } }, NO_ID);
    if (!unit) throw new HttpError(404, "Unit tidak ditemukan");
    await ownProject(a, unit.project_id);
    const b = await readJson(ctx.req);
    const set = unitIn(b, true);
    if (b.status !== undefined) {
      // Only free units can be switched on/off here; booked ones move through transactions.
      if (!["available", "unavailable"].includes(b.status)) throw new HttpError(400, "Status unit hanya bisa diubah ke Tersedia atau Tidak tersedia");
      if (!["available", "unavailable"].includes(unit.status)) throw new HttpError(409, "Unit sedang dalam transaksi");
      set.status = b.status;
    }
    if (set.code && set.code.toLowerCase() !== unit.code.toLowerCase()) {
      const dup = await col("property_units").findOne({ project_id: unit.project_id, code: set.code, is_deleted: { $ne: true } }, NO_ID);
      if (dup) throw new HttpError(409, "Kode unit sudah dipakai");
    }
    set.updated_at = nowIso();
    // Guard on the status we read: a booking that locked the unit meanwhile wins.
    const upd = await col("property_units").updateOne({ id: unit.id, status: unit.status }, { $set: set });
    if (!upd.matchedCount) throw new HttpError(409, "Status unit baru saja berubah (ada booking masuk). Muat ulang halaman.");
    await logUnit(ctx, unit, { price: set.price, status: set.status }, str(b.reason || b.history_note).slice(0, 300));
    await refreshProjectSummary(unit.project_id);
    const after = await col("property_units").findOne({ id: unit.id }, NO_ID);
    await audit(ctx, "unit.updated", "property_units", unit.id, unit, after);
    return after;
  });

  route("DELETE", "/api/dev/units/:id", async (ctx) => {
    const a = await actor(ctx);
    if (!isAdmin(a)) await requireUser(ctx, ["developer"], { verified: true });
    const unit = await col("property_units").findOne({ id: ctx.params.id, is_deleted: { $ne: true } }, NO_ID);
    if (!unit) throw new HttpError(404, "Unit tidak ditemukan");
    await ownProject(a, unit.project_id);
    if (!["available", "unavailable"].includes(unit.status)) throw new HttpError(409, "Unit sedang dalam transaksi, tidak bisa dihapus");
    await col("property_units").updateOne({ id: unit.id }, { $set: { is_deleted: true, updated_at: nowIso() } });
    await logUnit(ctx, unit, { status: "deleted" }, "Unit dihapus");
    await refreshProjectSummary(unit.project_id);
    await audit(ctx, "unit.deleted", "property_units", unit.id, unit, null);
    return { ok: true };
  });

  // --- public catalog ---------------------------------------------------------
  const publicProjectQuery = { is_deleted: { $ne: true }, status: "published", verification: "verified" };
  const publicUnit = (u) => ({
    id: u.id, code: u.code, type: u.type || "", lt: u.lt || 0, lb: u.lb || 0, kt: u.kt || 0, km: u.km || 0, floors: u.floors || 0,
    facing: u.facing || "", price: u.price, price_label: formatPrice(u.price), status: u.status, note: u.note || "",
  });

  // Fields the public may see. Commission terms, marketing kit and moderation notes stay internal.
  const publicProject = (p) => {
    const out = { ...p, category: categoryOf(p), offer_type: offerOf(p), rent_period: p.rent_period || "bulan", slug: p.slug || slugify(p.name), price_from_label: p.price_from ? formatPrice(p.price_from) : "" };
    for (const k of ["commission_type", "commission_value", "marketing_materials", "verified_by", "verification_reason", "featured_by"]) delete out[k];
    return out;
  };
  // Accepts "prj_abc123" or an SEO URL piece such as "griya-asri-prj_abc123".
  const projectIdOf = (raw) => {
    const m = /(prj_[0-9a-f]+)$/i.exec(str(raw));
    return m ? m[1] : str(raw);
  };

  route("GET", "/api/projects", async (ctx) => {
    const q = ctx.query.get("q");
    const city = ctx.query.get("city");
    const query = { ...publicProjectQuery };
    if (city && city !== "Semua") query.city = city;
    if (q) query.$or = [{ name: iregex(q) }, { location: iregex(q) }, { developer_name: iregex(q) }];
    const list = await col("projects").find(query, NO_ID).sort({ created_at: -1 }).limit(200).toArray();
    return list.map(publicProject);
  });

  route("GET", "/api/projects/:id", async (ctx) => {
    const p = await col("projects").findOne({ id: projectIdOf(ctx.params.id), ...publicProjectQuery }, NO_ID);
    if (!p) throw new HttpError(404, "Proyek tidak ditemukan");
    await col("projects").updateOne({ id: p.id }, { $inc: { views: 1 } });
    const units = await col("property_units").find({ project_id: p.id, is_deleted: { $ne: true } }, NO_ID).sort({ code: 1 }).toArray();
    const cats = await loadCategories(true);
    const cat = cats.find((c) => c.slug === categoryOf(p));
    return { ...publicProject(p), category_name: cat ? cat.name : "", units: units.map(publicUnit) };
  });

  // Agent referral code → public agent card.
  route("GET", "/api/agents/:code", async (ctx) => {
    const ag = await col("agents").findOne({ agent_code: str(ctx.params.code).toUpperCase() }, NO_ID);
    if (!ag) throw new HttpError(404, "Kode agen tidak ditemukan");
    const u = await col("users").findOne({ user_id: ag.user_id }, NO_ID);
    if (!u || (u.status || "active") !== "active") throw new HttpError(404, "Kode agen tidak ditemukan");
    return { agent_code: ag.agent_code, name: u.name, agency: ag.agency || "" };
  });

  // Projects an agent may market (with commission info).
  route("GET", "/api/agent/catalog", async (ctx) => {
    const a = await requireUser(ctx, ["agent"]);
    const list = await col("projects").find({ ...publicProjectQuery, open_to_agents: { $ne: false } }, NO_ID).sort({ created_at: -1 }).toArray();
    const mine = await col("agent_developer_partnerships").find({ agent_id: a.id, status: "active" }, NO_ID).toArray();
    return list.map((p) => ({
      ...p, category: categoryOf(p), slug: p.slug || slugify(p.name), price_from_label: p.price_from ? formatPrice(p.price_from) : "",
      in_marketing: mine.some((m) => m.project_id === p.id), verified_by: undefined, verification_reason: undefined, featured_by: undefined,
    }));
  });

  // --- admin: project verification -------------------------------------------
  // What a listing needs before it may be approved for the public catalog.
  async function publishCheck(p) {
    const units = await col("property_units").find({ project_id: p.id, is_deleted: { $ne: true } }, NO_ID).toArray();
    const dev = await col("users").findOne({ user_id: p.developer_id }, { projection: { _id: 0, status: 1 } });
    const items = [
      ["developer", "Developer sudah terverifikasi", !!dev && (dev.status || "active") === "active"],
      ["name", "Nama dan lokasi proyek", !!(p.name && p.location)],
      ["city", "Kota diisi", !!p.city],
      ["category", "Kategori properti dipilih", !!p.category],
      ["photo", "Minimal 1 foto", (p.images || []).length > 0],
      ["legal", "Legalitas tanah diisi", !!p.legal],
      ["units", "Minimal 1 unit dengan harga", units.some((u) => u.price > 0)],
    ];
    // Pilar 3: written partnership agreement (PKS), required once the PKS template is published.
    const pks = hooks.partners ? await hooks.partners.publishItem(p) : null;
    if (pks) items.push(pks);
    return items.map(([key, label, ok]) => ({ key, label, ok }));
  }

  route("GET", "/api/admin/projects", async (ctx) => {
    await requireAdmin(ctx);
    const query = { is_deleted: { $ne: true } };
    if (ctx.query.get("verification")) query.verification = ctx.query.get("verification");
    const list = await col("projects").find(query, NO_ID).sort({ created_at: -1 }).limit(500).toArray();
    const docs = await col("property_documents").find({}, { projection: { _id: 0, project_id: 1, status: 1 } }).toArray();
    for (const p of list) {
      p.publish_check = await publishCheck(p);
      p.documents_pending = docs.filter((d) => d.project_id === p.id && d.status === "uploaded").length;
      p.category = categoryOf(p);
    }
    return list;
  });

  // verified = approved for the catalog, rejected = needs fixing, suspended = taken down by an admin.
  route("PATCH", "/api/admin/projects/:id/verify", async (ctx) => {
    await requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const v = str(b.verification);
    if (!["verified", "rejected", "pending", "suspended"].includes(v)) throw new HttpError(400, "Status verifikasi tidak valid");
    const reason = str(b.reason).trim().slice(0, 500);
    if (["rejected", "suspended"].includes(v) && !reason) throw new HttpError(400, v === "rejected" ? "Tulis alasan penolakan" : "Tulis alasan penonaktifan");
    const p = await col("projects").findOne({ id: ctx.params.id }, NO_ID);
    if (!p) throw new HttpError(404, "Proyek tidak ditemukan");
    if (v === "verified") {
      const missing = (await publishCheck({ ...p, category: p.category || "" })).filter((c) => !c.ok);
      if (missing.length) throw new HttpError(422, `Belum memenuhi syarat tayang: ${missing.map((c) => c.label.toLowerCase()).join(", ")}`);
      // Proyek baru tayang bila email developernya sudah diverifikasi (tidak berlaku selama email belum aktif).
      if (p.verification !== "verified" && h.auth && h.auth.ownerGate) {
        const dev = await col("users").findOne({ user_id: p.developer_id }, NO_ID);
        if (dev) h.auth.ownerGate(dev, "proyek ini");
      }
    }
    const set = { verification: v, verification_reason: reason, verified_by: ctx.adminEmail, verified_at: nowIso() };
    await col("projects").updateOne({ id: p.id }, { $set: set });
    await audit(ctx, "project.verification_changed", "projects", p.id, { verification: p.verification }, set);
    const word = { verified: "terverifikasi", rejected: "ditolak", pending: "ditinjau ulang", suspended: "dinonaktifkan" }[v];
    await notify([p.developer_id], {
      title: `Proyek ${p.name}: ${word}`, body: reason, link: "/dashboard?menu=proyek", kind: v === "verified" ? "success" : "warning",
    });
    return { ok: true };
  });

  // Featured listings appear first on the marketplace home.
  route("PATCH", "/api/admin/projects/:id/feature", async (ctx) => {
    await requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const p = await col("projects").findOne({ id: ctx.params.id }, NO_ID);
    if (!p) throw new HttpError(404, "Proyek tidak ditemukan");
    const set = { featured: b.featured === true, featured_by: ctx.adminEmail, featured_at: nowIso() };
    await col("projects").updateOne({ id: p.id }, { $set: set });
    await audit(ctx, "project.featured_changed", "projects", p.id, { featured: !!p.featured }, set);
    return { ok: true, featured: set.featured };
  });

  // =========================================================================
  // Leads (prospects)
  // =========================================================================
  const LEAD_STATUS = ["new", "contacted", "survey", "negotiation", "booked", "lost"];

  // Lead history lives in its own collections: lead_activities (every change) and
  // lead_assignments (which agent handled the lead, and when). lead_sources is the catalog.
  let leadSourcesReady = false;
  async function leadSources() {
    if (!leadSourcesReady) {
      for (const [key, label] of LEAD_SOURCES) {
        if (!(await col("lead_sources").findOne({ key }, NO_ID))) {
          await col("lead_sources").insertOne({ id: "lsrc_" + key, key, label, active: true, created_at: nowIso() });
        }
      }
      leadSourcesReady = true;
    }
    return col("lead_sources").find({ active: true }, NO_ID).toArray();
  }
  async function leadActivity(ctx, lead, kind, { from = "", to = "", note = "" } = {}) {
    const a = (ctx && ctx.actor) || {};
    await col("lead_activities").insertOne({
      id: uuid(), lead_id: lead.id, project_id: lead.project_id, kind, from, to, note: str(note).slice(0, 1000),
      actor_id: a.id || "", actor_name: a.name || a.email || "Sistem", actor_role: a.role || a.kind || "public", at: nowIso(),
    });
  }
  async function leadAssign(ctx, lead, agentId, agentCode, reason) {
    await col("lead_assignments").updateMany({ lead_id: lead.id, active: true }, { $set: { active: false, ended_at: nowIso() } });
    if (!agentId) return;
    const a = (ctx && ctx.actor) || {};
    await col("lead_assignments").insertOne({
      id: uuid(), lead_id: lead.id, project_id: lead.project_id, agent_id: agentId, agent_code: agentCode || "",
      assigned_by: a.id || "", assigned_by_name: a.name || a.email || "Sistem", assigned_role: a.role || a.kind || "public",
      reason: str(reason).slice(0, 300), active: true, at: nowIso(),
    });
  }

  route("GET", "/api/lead-sources", async () => (await leadSources()).map(({ key, label }) => ({ key, label })));

  async function agentByCode(code) {
    if (!code) return null;
    const ag = await col("agents").findOne({ agent_code: str(code).toUpperCase() }, NO_ID);
    if (!ag) return null;
    const u = await col("users").findOne({ user_id: ag.user_id }, NO_ID);
    return u && (u.status || "active") === "active" ? ag : null;
  }

  function leadIn(b) {
    const name = str(b.name).trim().slice(0, 120);
    const phone = str(b.phone).replace(/[^\d+]/g, "").slice(0, 20);
    if (name.length < 2) throw new HttpError(400, "Nama wajib diisi");
    if (phone.replace(/\D/g, "").length < 9) throw new HttpError(400, "Nomor HP tidak valid");
    const email = str(b.email).trim().toLowerCase().slice(0, 150);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Email tidak valid");
    return { name, phone, email, note: str(b.note).trim().slice(0, 1000), budget: str(b.budget).trim().slice(0, 60), payment_plan: str(b.payment_plan).trim().slice(0, 30) };
  }

  // Public interest form on a project page (optionally via an agent's referral link).
  route("POST", "/api/projects/:id/leads", async (ctx) => {
    limiter.hit("lead:" + ipOf(ctx.req), 20, 3600 * 1000);
    const p = await col("projects").findOne({ id: ctx.params.id, ...publicProjectQuery }, NO_ID);
    if (!p) throw new HttpError(404, "Proyek tidak ditemukan");
    const b = await readJson(ctx.req);
    if (b.consent !== true) throw new HttpError(400, "Setujui Kebijakan Privasi untuk mengirim data");
    const data = leadIn(b);
    const ag = await agentByCode(b.ref);
    let buyerId = "";
    try {
      const u = await currentUser(ctx);
      buyerId = u.user_id;
    } catch (e) {
      /* visitor without account */
    }
    const lead = {
      id: "lead_" + hex(6), project_id: p.id, project_name: p.name, developer_id: p.developer_id,
      unit_id: str(b.unit_id), agent_id: ag ? ag.user_id : "", agent_code: ag ? ag.agent_code : "",
      buyer_id: buyerId, ...data, source: ag ? "referral" : "website", status: "new", history: [],
      consent_at: nowIso(), created_at: nowIso(), updated_at: nowIso(),
    };
    await col("leads").insertOne({ ...lead });
    ctx.actor = ctx.actor || { kind: "public", email: data.email, name: data.name };
    await leadActivity(ctx, lead, "created", { to: "new", note: ag ? `Masuk lewat referral ${ag.agent_code}` : "Formulir website" });
    if (ag) await leadAssign(ctx, lead, ag.user_id, ag.agent_code, "Referral link agen");
    await audit(ctx, "lead.created", "leads", lead.id, null, lead);
    await notify([p.developer_id, lead.agent_id], {
      title: `Prospek baru: ${data.name}`, body: `Tertarik ${p.name}${ag ? ` lewat agen ${ag.agent_code}` : ""}.`,
      link: "/dashboard?menu=prospek", kind: "action",
    });
    return { ok: true, id: lead.id };
  });

  // Agent or developer registers a prospect they met.
  route("POST", "/api/leads", async (ctx) => {
    const a = await requireUser(ctx, ["agent", "developer"], { verified: true });
    const b = await readJson(ctx.req);
    const p = await col("projects").findOne({ id: str(b.project_id), is_deleted: { $ne: true } }, NO_ID);
    if (!p) throw new HttpError(404, "Pilih proyek");
    if (a.role === "developer" && p.developer_id !== a.id) throw new HttpError(403, "Ini bukan proyek Anda");
    if (a.role === "agent" && (p.verification !== "verified" || p.status !== "published" || p.open_to_agents === false)) {
      throw new HttpError(403, "Proyek ini belum dibuka untuk agen");
    }
    const data = leadIn(b);
    const agentId = a.role === "agent" ? a.id : "";
    const ag = agentId ? await col("agents").findOne({ user_id: agentId }, NO_ID) : null;
    // Where the prospect came from: walk-in, social media, event... (defaults to the creator's role).
    const sources = (await leadSources()).map((s) => s.key);
    const source = b.source && sources.includes(str(b.source)) && !["website", "referral"].includes(str(b.source)) ? str(b.source) : a.role === "agent" ? "agent" : "developer";
    const lead = {
      id: "lead_" + hex(6), project_id: p.id, project_name: p.name, developer_id: p.developer_id, unit_id: str(b.unit_id),
      agent_id: agentId, agent_code: ag ? ag.agent_code : "", buyer_id: "", ...data,
      source, status: "new", history: [], created_by: a.id,
      created_at: nowIso(), updated_at: nowIso(),
    };
    await col("leads").insertOne({ ...lead });
    await leadActivity(ctx, lead, "created", { to: "new", note: `Didaftarkan ${a.role === "agent" ? "agen" : "developer"}` });
    if (agentId) await leadAssign(ctx, lead, agentId, lead.agent_code, "Agen mendaftarkan prospek sendiri");
    await audit(ctx, "lead.created", "leads", lead.id, null, lead);
    if (a.role === "agent") {
      await notify([p.developer_id], { title: `Agen mendaftarkan prospek: ${data.name}`, body: p.name, link: "/dashboard?menu=prospek" });
    }
    return lead;
  });

  route("GET", "/api/leads", async (ctx) => {
    const a = await actor(ctx);
    let query;
    if (isAdmin(a)) query = {};
    else if (a.role === "agent") query = { agent_id: a.id };
    else if (a.role === "developer") query = { developer_id: a.id };
    else throw new HttpError(403, "Akun Anda tidak punya akses ke fitur ini");
    if (ctx.query.get("status")) query.status = ctx.query.get("status");
    if (ctx.query.get("project_id")) query.project_id = ctx.query.get("project_id");
    const list = await col("leads").find(query, NO_ID).sort({ created_at: -1 }).limit(1000).toArray();
    const names = await userNames(list.map((l) => l.agent_id));
    return list.map((l) => ({ ...l, agent_name: l.agent_id ? (names.get(l.agent_id) || {}).name || "" : "" }));
  });

  route("PATCH", "/api/leads/:id", async (ctx) => {
    const a = await actor(ctx);
    const lead = await col("leads").findOne({ id: ctx.params.id }, NO_ID);
    if (!lead) throw new HttpError(404, "Prospek tidak ditemukan");
    const mine = isAdmin(a) || (a.role === "developer" && lead.developer_id === a.id) || (a.role === "agent" && lead.agent_id === a.id);
    if (!mine) throw new HttpError(403, "Ini bukan prospek Anda");
    const b = await readJson(ctx.req);
    const set = {};
    if (b.status !== undefined) {
      if (!LEAD_STATUS.includes(b.status)) throw new HttpError(400, "Status prospek tidak valid");
      set.status = b.status;
    }
    // Developer/admin assign an agent (Agent Assignment stage).
    if (b.agent_code !== undefined && (isAdmin(a) || a.role === "developer")) {
      // Once booked, the agent is locked in the transaction's attribution.
      if (lead.transaction_id && str(b.agent_code).toUpperCase() !== str(lead.agent_code).toUpperCase()) {
        throw new HttpError(409, "Prospek ini sudah dibooking. Agen hanya bisa diubah lewat pengajuan sengketa atribusi di ruang transaksi.");
      }
      if (b.agent_code === "") {
        set.agent_id = "";
        set.agent_code = "";
      } else {
        const ag = await agentByCode(b.agent_code);
        if (!ag) throw new HttpError(404, "Kode agen tidak ditemukan atau belum aktif");
        set.agent_id = ag.user_id;
        set.agent_code = ag.agent_code;
      }
    }
    const note = str(b.note).trim().slice(0, 1000);
    const entry = { at: nowIso(), by: a.name || a.email, role: a.role || "admin", status: set.status || lead.status, note };
    set.updated_at = nowIso();
    await col("leads").updateOne({ id: lead.id }, { $set: { ...set, history: [...(lead.history || []), entry] } });
    if (set.status && set.status !== lead.status) await leadActivity(ctx, lead, "status", { from: lead.status, to: set.status, note });
    else if (note) await leadActivity(ctx, lead, "note", { note });
    if (set.agent_id !== undefined && set.agent_id !== lead.agent_id) {
      await leadAssign(ctx, lead, set.agent_id, set.agent_code, note || "Ditunjuk developer");
      await leadActivity(ctx, lead, "assigned", { from: lead.agent_code || "", to: set.agent_code || "", note });
    }
    await audit(ctx, "lead.updated", "leads", lead.id, { status: lead.status, agent_id: lead.agent_id }, { ...set, note });
    if (set.agent_id && set.agent_id !== lead.agent_id) {
      await notify([set.agent_id], { title: `Anda ditunjuk menangani ${lead.name}`, body: lead.project_name, link: "/dashboard?menu=prospek" });
    }
    return { ok: true };
  });

  // One lead with its full activity and assignment history.
  route("GET", "/api/leads/:id", async (ctx) => {
    const a = await actor(ctx);
    const lead = await col("leads").findOne({ id: ctx.params.id }, NO_ID);
    if (!lead) throw new HttpError(404, "Prospek tidak ditemukan");
    const mine = isAdmin(a) || (a.role === "developer" && lead.developer_id === a.id) || (a.role === "agent" && lead.agent_id === a.id);
    if (!mine) throw new HttpError(403, "Ini bukan prospek Anda");
    const activities = await col("lead_activities").find({ lead_id: lead.id }, NO_ID).sort({ at: 1 }).toArray();
    const assignments = await col("lead_assignments").find({ lead_id: lead.id }, NO_ID).sort({ at: 1 }).toArray();
    const src = (await leadSources()).find((s) => s.key === lead.source);
    return { ...lead, source_label: src ? src.label : lead.source, activities, assignments };
  });

  // =========================================================================
  // Transactions
  // =========================================================================
  function newTxCode() {
    const d = new Date();
    return `HJ-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}-${hex(3).toUpperCase()}`;
  }

  // Role of the caller inside one transaction ("" when not a party).
  function partyRole(a, tx) {
    if (isAdmin(a)) return "admin";
    if (tx.buyer_id && tx.buyer_id === a.id) return "buyer";
    if (tx.agent_id && tx.agent_id === a.id) return "agent";
    if (tx.developer_id === a.id) return "developer";
    return "";
  }

  async function loadTx(ctx, id) {
    const a = await actor(ctx);
    const tx = await col("transactions").findOne({ id }, NO_ID);
    if (!tx) throw new HttpError(404, "Transaksi tidak ditemukan");
    const role = partyRole(a, tx);
    if (!role) throw new HttpError(403, "Anda tidak terlibat dalam transaksi ini");
    return { a, tx, role };
  }

  // Timeline entry. Append-only: there is no API that edits or deletes events.
  // Fields follow the spec: actor, action, timestamp, previous/new status, description,
  // evidence, related document and source.
  const EVENT_ACTION = {
    stage: "stage_changed", status: "sub_status_changed", cancel: "cancelled", payment: "payment", document: "document",
    appointment: "appointment", tx_status: "status_changed", booking: "booking", attribution: "attribution_changed",
    dispute: "dispute", task: "task", note: "note",
  };
  async function addEvent(ctx, tx, { kind = "stage", from = "", to = "", note = "", field = "", doc_ids = [], evidence = [], source = "" }) {
    const a = (ctx && ctx.actor) || {};
    const ev = {
      id: uuid(), transaction_id: tx.id, kind, action: EVENT_ACTION[kind] || kind, from, to, field,
      previous_status: from, new_status: to, note: str(note).slice(0, 2000), description: str(note).slice(0, 2000), doc_ids,
      related_document: doc_ids[0] || "", evidence: (evidence || []).slice(0, 10),
      source: source || (a.kind === "admin" ? "admin_dashboard" : a.kind === "system" ? "system" : a.id ? "web_app" : "system"),
      actor_id: a.id || "", actor_name: a.name || a.email || "Sistem", actor_role: a.role || a.kind || "", at: new Date(),
    };
    await col("transaction_events").insertOne({ ...ev });
    return ev;
  }

  // --- configurable workflows (transaction_statuses) ---------------------------
  // Reference rows (stages and alternative statuses) plus one editable workflow row per purchase method.
  let workflowCache = null;
  async function workflows() {
    if (workflowCache) return workflowCache;
    const tbl = col("transaction_statuses");
    if (!(await tbl.findOne({ kind: "stage", key: "completed" }, NO_ID))) {
      for (const [i, [key, label, owner]] of STAGES.entries()) {
        if (!(await tbl.findOne({ kind: "stage", key }, NO_ID))) await tbl.insertOne({ id: "st_" + key, kind: "stage", key, label, owner, order: i + 1, required: REQUIRED_STAGES.includes(key) });
      }
      for (const [key, label] of Object.entries(TX_STATUS)) {
        if (!(await tbl.findOne({ kind: "status", key }, NO_ID))) await tbl.insertOne({ id: "ss_" + key, kind: "status", key, label, closed: CLOSED_STATUS.includes(key) });
      }
    }
    const out = {};
    for (const [type, def] of Object.entries(TX_TYPES)) {
      let row = await tbl.findOne({ kind: "workflow", key: type }, NO_ID);
      if (!row) {
        row = { id: "wf_" + type, kind: "workflow", key: type, label: def.label, skip: def.skip, enabled: true, updated_at: nowIso(), updated_by: "Sistem" };
        await tbl.insertOne({ ...row });
      }
      out[type] = { label: row.label || def.label, skip: (row.skip || []).filter((k) => STAGE_KEYS.includes(k) && !REQUIRED_STAGES.includes(k)), enabled: row.enabled !== false, updated_at: row.updated_at, updated_by: row.updated_by };
    }
    workflowCache = out;
    return out;
  }
  async function flowOf(type) {
    const wf = (await workflows())[type] || (await workflows()).kpr;
    return STAGE_KEYS.filter((k) => !wf.skip.includes(k));
  }

  // --- tasks -----------------------------------------------------------------------
  const roleUser = (tx, role) => ({ buyer: tx.buyer_id, agent: tx.agent_id, developer: tx.developer_id }[role] || "");
  async function openStageTasks(ctx, tx, stage) {
    for (const t of TASK_TEMPLATES[stage] || []) {
      if (t.role === "agent" && !tx.agent_id) continue;
      if (await col("transaction_tasks").findOne({ transaction_id: tx.id, auto_key: t.key }, NO_ID)) continue;
      const due = t.until === "expires" && tx.booking_expires_at ? tx.booking_expires_at : new Date(Date.now() + (t.days || 3) * 86400000).toISOString();
      await col("transaction_tasks").insertOne({
        id: "tsk_" + hex(6), transaction_id: tx.id, title: t.title, description: "", stage, auto_key: t.key, auto: true,
        responsible_role: t.role, responsible_id: roleUser(tx, t.role), due_at: due, status: "open", evidence: [],
        completed_at: null, completed_by: "", created_by: "Sistem", created_at: nowIso(), updated_at: nowIso(),
      });
    }
  }
  // Leaving a stage closes the automatic tasks it opened (the stage change is the evidence).
  async function closeStageTasks(ctx, tx, stage, how = "done", note = "") {
    const a = (ctx && ctx.actor) || {};
    const list = await col("transaction_tasks").find({ transaction_id: tx.id, stage, auto: true, status: "open" }, NO_ID).toArray();
    for (const t of list) {
      await col("transaction_tasks").updateOne({ id: t.id, status: "open" }, {
        $set: {
          status: how, completed_at: nowIso(), completed_by: a.name || a.email || "Sistem", updated_at: nowIso(),
          evidence: [...(t.evidence || []), { note: note || (how === "done" ? "Selesai otomatis: tahap transaksi berlanjut" : "Ditutup otomatis"), at: nowIso(), by: a.name || "Sistem" }],
        },
      });
    }
  }
  async function closeAllTasks(ctx, tx, note) {
    await col("transaction_tasks").updateMany({ transaction_id: tx.id, status: "open" }, { $set: { status: "cancelled", completed_at: nowIso(), updated_at: nowIso(), cancel_note: str(note).slice(0, 300) } });
  }

  // --- participants ----------------------------------------------------------------
  async function addParticipant(txId, role, user_id, name, extra = {}) {
    await col("transaction_participants").insertOne({ id: uuid(), transaction_id: txId, role, user_id: user_id || "", name: name || "", active: true, joined_at: nowIso(), ...extra });
  }

  // --- releasing a booking (rejected, expired) -----------------------------------
  // Everything that must change together runs atomically; the unit is only released
  // when it is still locked by this very transaction.
  async function releaseBooking(ctx, tx, { status, reason, bookingFrom = ["requested"] }) {
    const now = nowIso();
    const done = await runAtomic(async (session) => {
      if (tx.booking_id) {
        let hit = { matchedCount: 0 };
        for (const from of bookingFrom) {
          hit = await col("bookings").updateOne({ id: tx.booking_id, status: from }, { $set: { status, closed_at: now, close_reason: reason, active_lock: false, updated_at: now } }, S(session));
          if (hit.matchedCount) break;
        }
        if (!hit.matchedCount) return false;
      }
      const t = await col("transactions").updateOne({ id: tx.id, status: tx.status }, { $set: { status, [`${status}_at`]: now, close_reason: reason, updated_at: now } }, S(session));
      if (!t.matchedCount) throw new HttpError(409, "Status transaksi baru saja berubah. Muat ulang halaman.");
      await col("property_units").updateOne({ id: tx.unit_id, transaction_id: tx.id }, { $set: { status: "available", transaction_id: "", updated_at: now } }, S(session));
      if (tx.lead_id) await col("leads").updateOne({ id: tx.lead_id, transaction_id: tx.id }, { $set: { status: "negotiation", transaction_id: "", updated_at: now } }, S(session));
      return true;
    });
    if (!done) return false;
    const unit = await col("property_units").findOne({ id: tx.unit_id }, NO_ID);
    if (unit) await logUnit(ctx, { ...unit, status: tx.stage === "booking_request" ? "reserved" : "booked" }, { status: "available" }, `${TX_STATUS[status]}: ${tx.code}`, tx.id);
    await refreshProjectSummary(tx.project_id);
    await col("commissions").updateOne({ transaction_id: tx.id, status: { $ne: "paid" } }, { $set: { status: "cancelled", updated_at: now } });
    await closeAllTasks(ctx, tx, reason);
    if (tx.lead_id) {
      const lead = await col("leads").findOne({ id: tx.lead_id }, NO_ID);
      if (lead) await leadActivity(ctx, lead, "booking_" + status, { from: "booked", to: "negotiation", note: `${tx.code}: ${reason}` });
    }
    await addEvent(ctx, tx, { kind: "tx_status", field: "status", from: tx.status, to: status, note: reason });
    await audit(ctx, `transaction.${status}`, "transactions", tx.id, { status: tx.status, stage: tx.stage }, { status, reason });
    await notify(txParties(tx).filter((x) => x !== ((ctx && ctx.actor) || {}).id), {
      title: `${tx.code} ${TX_STATUS[status].toLowerCase()}`, body: `${reason} Unit ${tx.unit_code} kembali tersedia.`, tx, kind: "warning",
    });
    return true;
  }

  // Bookings not confirmed in time free their unit. Runs every few minutes and before reads.
  let lastSweep = 0;
  async function expireStale(force = false) {
    if (!force && Date.now() - lastSweep < 20000) return 0;
    lastSweep = Date.now();
    const due = await col("bookings").find({ status: "requested", on_hold: { $ne: true }, expires_at: { $lt: nowIso() } }, NO_ID).limit(200).toArray();
    let n = 0;
    for (const bk of due) {
      const tx = await col("transactions").findOne({ id: bk.transaction_id }, NO_ID);
      if (!tx || tx.status !== "active" || tx.stage !== "booking_request") continue;
      try {
        if (await releaseBooking(systemCtx(), tx, { status: "expired", reason: "Developer belum mengonfirmasi booking sampai batas waktu." })) n++;
      } catch (e) {
        if (!(e instanceof HttpError)) console.error("[expire]", e.message);
      }
    }
    return n;
  }
  const sweepTimer = setInterval(() => expireStale(true).catch((e) => console.error("[expire]", e.message)), 5 * 60 * 1000);
  if (sweepTimer.unref) sweepTimer.unref();

  async function recalcPayments(tx) {
    const pays = await col("payments").find({ transaction_id: tx.id }, NO_ID).toArray();
    const active = pays.filter((p) => p.status !== "cancelled");
    // Money that was refunded no longer counts as paid.
    const verified = active.filter((p) => p.status === "verified").reduce((s, p) => s + p.amount - (p.refunded_amount || 0), 0);
    const billed = active.reduce((s, p) => s + p.amount, 0);
    let status = "unpaid";
    if (active.some((p) => p.status === "submitted")) status = "waiting";
    else if (verified > 0 && verified >= tx.value) status = "paid_off";
    else if (verified > 0) status = "partial";
    const set = { payment_status: status, paid_amount: verified, billed_amount: billed, outstanding: Math.max(0, tx.value - verified) };
    await col("transactions").updateOne({ id: tx.id }, { $set: set });
    return set;
  }

  // What a buyer sees before booking a unit: price, fee, terms, methods, hold time.
  async function bookingQuote(unitId) {
    const unit = await col("property_units").findOne({ id: str(unitId), is_deleted: { $ne: true } }, NO_ID);
    if (!unit) throw new HttpError(404, "Unit tidak ditemukan");
    const p = await col("projects").findOne({ id: unit.project_id, ...publicProjectQuery }, NO_ID);
    if (!p) throw new HttpError(404, "Proyek tidak ditemukan");
    const wf = await workflows();
    const methods = (p.payment_methods && p.payment_methods.length ? p.payment_methods : Object.keys(TX_TYPES)).filter((m) => wf[m] && wf[m].enabled);
    const flows = {};
    for (const m of methods) flows[m] = (await flowOf(m)).map((k) => ({ key: k, label: stageLabel(k, m) }));
    const hold = p.booking_hold_hours || DEFAULT_HOLD_HOURS;
    return {
      unit: publicUnit(unit), available: unit.status === "available",
      project: { id: p.id, name: p.name, location: p.location, city: p.city, developer_name: p.developer_name, legal: p.legal || "", image: (p.images || [])[0] || "" },
      price: unit.price, price_label: formatPrice(unit.price), booking_fee: num(p.booking_fee), booking_fee_label: num(p.booking_fee) ? formatPrice(num(p.booking_fee)) : "",
      hold_hours: hold, terms: p.booking_terms || "",
      standard_terms: [
        `Unit dikunci untuk Anda selama ${hold} jam sambil menunggu konfirmasi developer.`,
        "Jika developer tidak mengonfirmasi dalam batas waktu itu, booking kedaluwarsa dan unit kembali tersedia.",
        "Harga dan spesifikasi unit dicatat saat booking dan tidak berubah untuk transaksi ini.",
        "Huniaja tidak menerima atau menyimpan dana. Pembayaran ditransfer langsung ke rekening developer.",
      ],
      methods: methods.map((m) => ({ key: m, label: wf[m].label, flow: flows[m] })),
    };
  }

  route("GET", "/api/units/:id/booking-quote", async (ctx) => {
    await expireStale();
    return bookingQuote(ctx.params.id);
  });

  // Create a booking. Buyers book for themselves; agents/developers book for a buyer.
  // One request locks the unit, writes the booking, its item and the central transaction
  // record together, with snapshots of the price, specification and agent attribution.
  // Permendag 33/2025 (owner decision 22 Dec 2026): an agent without a BNSP certificate does not
  // book for a buyer. The agent sends a booking request; the buyer approves it from their own
  // account (link with a one-time code in the email) and only then is the unit locked.
  // cfg.flags.agentDirectBooking reopens the old path; only the older tests use it.
  const agentDirectBooking = () => !!(h.cfg && h.cfg.flags && h.cfg.flags.agentDirectBooking);
  route("POST", "/api/tx", async (ctx) => {
    const a = await actor(ctx);
    if (isAdmin(a)) throw new HttpError(403, "Booking dibuat oleh pembeli, agen, atau developer");
    if (a.role !== "buyer" && a.status !== "active") throw new HttpError(403, "Akun Anda belum diverifikasi");
    if (a.role === "agent" && !agentDirectBooking()) {
      throw new HttpError(409, "Agen tidak membooking atas nama pembeli (Permendag 33/2025). Kirim permintaan booking; pembeli menyetujuinya sendiri lewat akunnya.");
    }
    // Booking hanya untuk akun yang emailnya sudah diverifikasi (tidak berlaku selama email belum aktif).
    if (h.auth && h.auth.emailGate) h.auth.emailGate(a.user, "membooking unit");
    limiter.hit("tx:" + a.id, 20, 3600 * 1000);
    await expireStale();
    const b = await readJson(ctx.req);
    return createBooking(ctx, a, b, null);
  });

  // Shared by POST /api/tx and the buyer's approval of an agent's request (req).
  async function createBooking(ctx, a, b, req) {
    const unit = await col("property_units").findOne({ id: str(b.unit_id), is_deleted: { $ne: true } }, NO_ID);
    if (!unit) throw new HttpError(404, "Unit tidak ditemukan");
    const p = await col("projects").findOne({ id: unit.project_id }, NO_ID);
    if (!p || p.verification !== "verified" || p.status !== "published") throw new HttpError(409, "Proyek ini belum dibuka untuk booking");
    if (a.role === "developer" && p.developer_id !== a.id) throw new HttpError(403, "Ini bukan proyek Anda");
    if (a.role === "agent" && p.open_to_agents === false) throw new HttpError(403, "Proyek ini tidak dibuka untuk agen");
    const wf = await workflows();
    const type = Object.keys(TX_TYPES).includes(b.type) ? b.type : "kpr";
    if (!wf[type].enabled) throw new HttpError(400, `Metode ${wf[type].label} sedang tidak dipakai`);
    if (p.payment_methods && p.payment_methods.length && !p.payment_methods.includes(type)) {
      throw new HttpError(400, `Proyek ini tidak menerima pembayaran ${wf[type].label}`);
    }

    // Who is the buyer?
    let buyerId = "";
    let buyerName = "";
    let buyerEmail = "";
    let buyerPhone = "";
    if (a.role === "buyer") {
      buyerId = a.id;
      buyerName = a.user.name;
      buyerEmail = a.email;
      buyerPhone = a.user.phone || str(b.buyer_phone);
    } else {
      buyerEmail = str(b.buyer_email).trim().toLowerCase();
      buyerName = str(b.buyer_name).trim().slice(0, 120);
      buyerPhone = str(b.buyer_phone).replace(/[^\d+]/g, "").slice(0, 20);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail)) throw new HttpError(400, "Email pembeli wajib diisi dengan benar");
      if (buyerName.length < 2) throw new HttpError(400, "Nama pembeli wajib diisi");
      const bu = await col("users").findOne({ email: buyerEmail }, NO_ID);
      if (bu && normRole(bu.role) !== "buyer") throw new HttpError(400, "Email itu terdaftar sebagai akun agen/developer");
      if (bu) buyerId = bu.user_id;
    }

    // Agent attribution: the caller, the lead's agent, or a referral code. Recorded once.
    let agentId = a.role === "agent" ? a.id : "";
    let source = agentId ? "agent_booking" : "";
    let sourceRef = "";
    let referredAt = "";
    const evidence = [];
    let lead = null;
    if (b.lead_id && a.role !== "buyer") {
      lead = await col("leads").findOne({ id: str(b.lead_id) }, NO_ID);
      if (!lead || lead[a.role === "agent" ? "agent_id" : "developer_id"] !== a.id) throw new HttpError(404, "Prospek tidak ditemukan");
      if (lead.project_id !== p.id) throw new HttpError(400, "Prospek ini untuk proyek lain");
      if (lead.transaction_id) throw new HttpError(409, "Prospek ini sudah punya booking");
      if (!agentId && lead.agent_id) agentId = lead.agent_id;
      if (lead.agent_id && lead.agent_id === agentId) {
        source = lead.source === "referral" ? "lead_referral" : lead.source === "agent" ? "lead_agent" : "lead_assignment";
        sourceRef = lead.id;
        referredAt = lead.created_at;
        evidence.push({ type: "lead", ref: lead.id, note: `Prospek ${lead.name} tercatat ${lead.created_at.slice(0, 10)} (${lead.source})` });
      }
    }
    if (!agentId && b.ref) {
      const ag = await agentByCode(b.ref);
      if (ag) {
        agentId = ag.user_id;
        source = "referral_link";
        sourceRef = ag.agent_code;
        evidence.push({ type: "referral_code", ref: ag.agent_code, note: "Pembeli datang lewat tautan/kode referral agen" });
      }
    }
    if (req) {
      // The agent who sent the request is the attributed agent; the buyer made the booking.
      agentId = req.agent_id;
      source = "agent_request";
      sourceRef = req.id;
      referredAt = req.created_at;
      if (req.lead_id) {
        const l = await col("leads").findOne({ id: req.lead_id }, NO_ID);
        if (l && l.agent_id === req.agent_id && l.project_id === p.id && !l.transaction_id) {
          lead = l;
          evidence.push({ type: "lead", ref: l.id, note: `Prospek ${l.name} tercatat ${String(l.created_at).slice(0, 10)} (${l.source})` });
        }
      }
      evidence.push({ type: "agent_request", ref: req.id, note: `Permintaan booking agen ${req.agent_code || ""} dikirim ${String(req.created_at).slice(0, 16).replace("T", " ")} UTC, disetujui pembeli ${a.email} lewat akunnya` });
    }
    if (agentId && source === "agent_booking") evidence.push({ type: "agent_booking", ref: a.id, note: "Booking dibuat langsung dari akun agen" });
    const agentDoc = agentId ? await col("agents").findOne({ user_id: agentId }, NO_ID) : null;

    const now = nowIso();
    const hold = p.booking_hold_hours || DEFAULT_HOLD_HOURS;
    const expiresAt = new Date(Date.now() + hold * 3600 * 1000).toISOString();
    const priceSnapshot = { price: unit.price, price_label: formatPrice(unit.price), booking_fee: num(p.booking_fee), currency: "IDR", captured_at: now };
    const unitSnapshot = { ...publicUnit(unit), specification: unit.specification || "", project_name: p.name, location: p.location || "", legal: p.legal || "", captured_at: now };
    const attribution = agentId ? {
      agent_id: agentId, agent_code: agentDoc ? agentDoc.agent_code : "", buyer_id: buyerId, buyer_email: buyerEmail,
      property_id: p.id, project_id: p.id, unit_id: unit.id, referred_at: referredAt || now, source, source_label: ATTRIBUTION_SOURCES[source] || source,
      source_ref: sourceRef, evidence, recorded_at: now, recorded_by: a.id, locked: true, version: 1,
    } : null;

    const flow = await flowOf(type);
    const bookingId = "bk_" + hex(8);
    const tx = {
      id: "tx_" + hex(8), code: newTxCode(), type, type_label: wf[type].label,
      project_id: p.id, project_name: p.name, property_id: p.id, unit_id: unit.id, unit_code: unit.code,
      developer_id: p.developer_id, developer_name: p.developer_name, agent_id: agentId, lead_id: lead ? lead.id : "",
      buyer_id: buyerId, buyer_name: buyerName, buyer_email: buyerEmail, buyer_phone: buyerPhone,
      value: unit.price, value_label: formatPrice(unit.price), booking_date: now, flow, stage: "booking_request", status: "active",
      payment_method: type, booking_id: bookingId, booking_code: "", booking_expires_at: expiresAt,
      price_snapshot: priceSnapshot, unit_snapshot: unitSnapshot, attribution, attribution_history: [],
      agreed_price: 0, agreed_at: "",
      payment_status: "unpaid", paid_amount: 0, billed_amount: 0, outstanding: unit.price,
      financing_status: type === "kpr" ? "not_started" : "cash", legal_status: "not_started",
      contract_status: "none", handover_status: "not_ready", created_by: a.id, created_at: now, updated_at: now,
      ...(req ? { booking_request_id: req.id, requested_by_agent: req.agent_id } : {}),
    };
    const booking = {
      id: bookingId, code: "BK-" + now.slice(0, 7).replace("-", "") + "-" + hex(3).toUpperCase(), transaction_id: tx.id, transaction_code: tx.code,
      unit_id: unit.id, unit_code: unit.code, project_id: p.id, project_name: p.name, developer_id: p.developer_id,
      buyer_id: buyerId, buyer_name: buyerName, buyer_email: buyerEmail, agent_id: agentId, lead_id: tx.lead_id,
      payment_method: type, status: "requested", active_lock: true, requested_at: now, expires_at: expiresAt, hold_hours: hold,
      terms_accepted: b.accept_terms === true, terms_accepted_at: b.accept_terms === true ? now : "",
      terms_snapshot: { terms: p.booking_terms || "", hold_hours: hold, booking_fee: num(p.booking_fee) },
      price_snapshot: priceSnapshot, attribution, note: str(b.note).slice(0, 1000), created_by: a.id, created_at: now, updated_at: now,
      ...(req ? { booking_request_id: req.id } : {}),
    };
    tx.booking_code = booking.code;

    // Lock the unit atomically: only one booking can win. A partial unique index on
    // bookings(unit_id) where active_lock is true backs this up at database level.
    try {
      await runAtomic(async (session) => {
        const lock = await col("property_units").updateOne(
          { id: unit.id, status: "available", is_deleted: { $ne: true } },
          { $set: { status: "reserved", transaction_id: tx.id, updated_at: now } }, S(session)
        );
        if (!lock.matchedCount) throw new HttpError(409, "Unit ini baru saja dipesan orang lain. Pilih unit lain.");
        await col("bookings").insertOne({ ...booking }, S(session));
        await col("booking_items").insertOne({ id: uuid(), booking_id: booking.id, unit_id: unit.id, unit_code: unit.code, project_id: p.id, price: unit.price, unit_snapshot: unitSnapshot, created_at: now }, S(session));
        await col("transactions").insertOne({ ...tx }, S(session));
        if (lead) {
          const l = await col("leads").updateOne({ id: lead.id, transaction_id: { $in: ["", null] } }, { $set: { status: "booked", transaction_id: tx.id, updated_at: now } }, S(session));
          if (!l.matchedCount) throw new HttpError(409, "Prospek ini sudah punya booking");
        }
      });
    } catch (e) {
      // With a database transaction nothing was written; without one, undo the partial writes.
      await cleanupFailedBooking(unit.id, tx.id, booking.id);
      if (isDupKey(e)) throw new HttpError(409, "Unit ini baru saja dipesan orang lain. Pilih unit lain.");
      throw e;
    }
    await logUnit(ctx, { ...unit, status: "available" }, { status: "reserved" }, `Booking ${tx.code}`, tx.id);
    await refreshProjectSummary(p.id);
    if (lead) await leadActivity(ctx, lead, "booked", { from: lead.status, to: "booked", note: `Booking ${booking.code} / ${tx.code}` });

    await addParticipant(tx.id, "developer", p.developer_id, p.developer_name);
    await addParticipant(tx.id, "buyer", buyerId, buyerName, { email: buyerEmail });
    if (agentId) await addParticipant(tx.id, "agent", agentId, (await userNames([agentId])).get(agentId)?.name || "", { agent_code: attribution.agent_code });
    // The commission terms in force at booking are the ones that count later.
    if (agentId) await fin.snapshotAgreement(tx);

    // Earlier stages happened before the booking; record them as passed.
    for (const st of ["inquiry", "prospect", "agent_assignment", "unit_selection"]) {
      if (st === "agent_assignment" && !agentId) continue;
      if (!flow.includes(st)) continue;
      await addEvent(ctx, tx, { from: "", to: st, note: "Tercatat otomatis saat booking dibuat" });
    }
    await addEvent(ctx, tx, { from: "unit_selection", to: "booking_request", note: str(b.note).slice(0, 1000) || `Booking ${booking.code} unit ${unit.code}, berlaku sampai ${new Date(expiresAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}` });
    if (attribution) {
      await addEvent(ctx, tx, { kind: "attribution", from: "", to: attribution.agent_code, note: `Atribusi agen ${attribution.agent_code} dicatat: ${attribution.source_label}`, evidence });
    }
    await openStageTasks(ctx, tx, "booking_request");
    await audit(ctx, "transaction.created", "transactions", tx.id, null, tx);
    await audit(ctx, "booking.created", "bookings", booking.id, null, booking);
    await notify(txParties(tx).filter((x) => x !== a.id), {
      title: `Booking baru ${tx.code}`, body: `${buyerName} memesan unit ${unit.code} di ${p.name}. Konfirmasi sebelum ${new Date(expiresAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}.`, tx, kind: "action",
    });
    return { ...tx, booking: { id: booking.id, code: booking.code, status: booking.status, expires_at: expiresAt } };
  }

  // ---------------------------------------------------------------------------
  // Agent booking requests. The unit is NOT locked while a request waits; the buyer approves it
  // from their own account with the one-time code that only went to their email, and the booking
  // is then made by the buyer (createBooking) with the agent attributed.
  // ---------------------------------------------------------------------------
  const REQUEST_HOURS = 72;
  const REQUEST_STATUS = {
    pending: "Menunggu persetujuan pembeli", approving: "Sedang diproses", approved: "Disetujui pembeli", declined: "Ditolak pembeli",
    cancelled: "Dibatalkan agen", expired: "Kedaluwarsa", unavailable: "Unit sudah tidak tersedia",
  };
  const codeHash = (t) => nodeCrypto.createHash("sha256").update(String(t || "")).digest("hex");
  const sameHash = (x, y) => x.length === y.length && nodeCrypto.timingSafeEqual(Buffer.from(x), Buffer.from(y));
  const siteBase = () => (h.cfg && h.cfg.publicSiteUrl) || "https://www.huniaja.com";
  const brqWhen = (iso) => new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }) + " WIB";

  async function expireRequests() {
    await col("booking_requests").updateMany({ status: "pending", expires_at: { $lt: nowIso() } }, { $set: { status: "expired", decided_at: nowIso(), updated_at: nowIso() } });
  }
  const publicRequest = (r) => {
    const { token_hash, ...rest } = r; // eslint-disable-line no-unused-vars
    return { ...rest, status_label: REQUEST_STATUS[r.status] || r.status };
  };
  async function loadRequest(ctx, id) {
    const a = await actor(ctx);
    await expireRequests();
    const r = await col("booking_requests").findOne({ id: str(id) }, NO_ID);
    if (!r) throw new HttpError(404, "Permintaan booking tidak ditemukan");
    const isBuyer = a.role === "buyer" && String(a.email || "").toLowerCase() === r.buyer_email;
    const allowed = isAdmin(a) || isBuyer || (a.role === "agent" && r.agent_id === a.id) || (a.role === "developer" && r.developer_id === a.id);
    if (!allowed) throw new HttpError(a.role === "buyer" ? 403 : 404, a.role === "buyer" ? `Permintaan ini ditujukan ke email lain. Masuk dengan akun pembeli yang memakai email tujuan permintaan.` : "Permintaan booking tidak ditemukan");
    return { a, r, isBuyer };
  }
  async function sendRequestEmail(r, code, agentName) {
    if (!ops || !ops.sendDirect) return "disabled";
    return ops.sendDirect({
      to: r.buyer_email,
      title: `Permintaan booking unit ${r.unit_code} untuk Anda`,
      body: [
        `${agentName || "Mitra Huniaja"} (${r.agent_code || "mitra"}) mengajukan permintaan booking atas nama Anda. Unit belum dikunci dan belum ada yang dibayar.`,
        `Nama, email, dan nomor HP Anda diberikan ke Huniaja oleh mitra tersebut, yang menyatakan Anda sudah setuju. Data ini hanya dipakai untuk permintaan booking ini.`,
        `Proyek: ${r.project_name}, unit ${r.unit_code}, harga ${r.price_label}.`,
        "Kalau Anda setuju: buka tautan di bawah, masuk atau daftar dengan email ini, baca syarat booking, lalu tekan Setujui. Baru setelah itu unit dikunci untuk Anda.",
        `Permintaan berlaku sampai ${brqWhen(r.expires_at)}. Kalau Anda tidak mengenal permintaan ini, abaikan email ini atau tolak lewat tautan yang sama.`,
        "Jangan teruskan email ini: tautannya hanya untuk Anda.",
      ].join("\n"),
      link: `${siteBase()}/permintaan-booking/${r.id}?kode=${code}`,
      cta: "Lihat dan setujui",
    });
  }

  route("POST", "/api/booking-requests", async (ctx) => {
    const a = await actor(ctx);
    if (a.role !== "agent") throw new HttpError(403, "Permintaan booking dikirim oleh agen; pembeli membooking sendiri");
    if (a.status !== "active") throw new HttpError(403, "Akun Anda belum diverifikasi");
    limiter.hit("brq:" + a.id, 20, 3600 * 1000);
    await expireStale();
    await expireRequests();
    const b = await readJson(ctx.req);
    const unit = await col("property_units").findOne({ id: str(b.unit_id), is_deleted: { $ne: true } }, NO_ID);
    if (!unit) throw new HttpError(404, "Unit tidak ditemukan");
    const p = await col("projects").findOne({ id: unit.project_id }, NO_ID);
    if (!p || p.verification !== "verified" || p.status !== "published") throw new HttpError(409, "Proyek ini belum dibuka untuk booking");
    if (p.open_to_agents === false) throw new HttpError(403, "Proyek ini tidak dibuka untuk agen");
    if (unit.status !== "available") throw new HttpError(409, "Unit ini sedang tidak tersedia. Pilih unit lain.");
    const wf = await workflows();
    const type = Object.keys(TX_TYPES).includes(b.type) ? b.type : "kpr";
    if (!wf[type].enabled) throw new HttpError(400, `Metode ${wf[type].label} sedang tidak dipakai`);
    if (p.payment_methods && p.payment_methods.length && !p.payment_methods.includes(type)) throw new HttpError(400, `Proyek ini tidak menerima pembayaran ${wf[type].label}`);
    const buyerEmail = str(b.buyer_email).trim().toLowerCase();
    const buyerName = str(b.buyer_name).trim().slice(0, 120);
    const buyerPhone = str(b.buyer_phone).replace(/[^\d+]/g, "").slice(0, 20);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail) || buyerEmail.length > 200) throw new HttpError(400, "Email pembeli wajib diisi dengan benar");
    if (buyerName.length < 2) throw new HttpError(400, "Nama pembeli wajib diisi");
    if (buyerEmail === String(a.email || "").toLowerCase()) throw new HttpError(400, "Email pembeli tidak boleh email Anda sendiri");
    // UU PDP 27/2022: the agent confirms the buyer agreed to share their contact for this request.
    if (b.buyer_consent !== true) throw new HttpError(400, "Pastikan pembeli sudah setuju data kontaknya Anda berikan ke Huniaja untuk permintaan ini");
    const bu = await col("users").findOne({ email: buyerEmail }, NO_ID);
    if (bu && normRole(bu.role) !== "buyer") throw new HttpError(400, "Email itu terdaftar sebagai akun agen/developer");
    let leadId = "";
    if (b.lead_id) {
      const lead = await col("leads").findOne({ id: str(b.lead_id) }, NO_ID);
      if (!lead || lead.agent_id !== a.id) throw new HttpError(404, "Prospek tidak ditemukan");
      if (lead.project_id !== p.id) throw new HttpError(400, "Prospek ini untuk proyek lain");
      if (lead.transaction_id) throw new HttpError(409, "Prospek ini sudah punya booking");
      leadId = lead.id;
    }
    if (await col("booking_requests").findOne({ agent_id: a.id, unit_id: unit.id, buyer_email: buyerEmail, status: "pending" }, NO_ID)) {
      throw new HttpError(409, "Permintaan yang sama masih menunggu persetujuan pembeli");
    }
    const agentDoc = await col("agents").findOne({ user_id: a.id }, NO_ID);
    const code = nodeCrypto.randomBytes(24).toString("hex");
    const now = nowIso();
    const r = {
      id: "brq_" + hex(10), status: "pending", unit_id: unit.id, unit_code: unit.code, price: unit.price, price_label: formatPrice(unit.price),
      project_id: p.id, project_name: p.name, developer_id: p.developer_id, agent_id: a.id, agent_code: agentDoc ? agentDoc.agent_code : "",
      buyer_email: buyerEmail, buyer_name: buyerName, buyer_phone: buyerPhone, buyer_id: bu ? bu.user_id : "", type, type_label: wf[type].label,
      lead_id: leadId, note: str(b.note).slice(0, 1000), token_hash: codeHash(code), email_status: "", buyer_consent_at: now,
      created_at: now, updated_at: now, expires_at: new Date(Date.now() + REQUEST_HOURS * 3600 * 1000).toISOString(), decided_at: "", transaction_id: "",
    };
    await col("booking_requests").insertOne({ ...r });
    r.email_status = await sendRequestEmail(r, code, a.user && a.user.name);
    await col("booking_requests").updateOne({ id: r.id }, { $set: { email_status: r.email_status } });
    if (bu) await notify([bu.user_id], { title: `Permintaan booking unit ${unit.code}`, body: `${r.agent_code || "Mitra Huniaja"} meminta persetujuan Anda untuk booking di ${p.name}. Buka tautan di email Anda untuk menyetujui atau menolak.`, link: `/permintaan-booking/${r.id}`, kind: "action" });
    await audit(ctx, "booking_request.created", "booking_requests", r.id, null, publicRequest(r));
    return publicRequest(r);
  });

  route("GET", "/api/booking-requests", async (ctx) => {
    const a = await actor(ctx);
    await expireRequests();
    let q;
    if (isAdmin(a)) q = {};
    else if (a.role === "agent") q = { agent_id: a.id };
    else if (a.role === "developer") q = { developer_id: a.id };
    else q = { buyer_email: String(a.email || "").toLowerCase() };
    const list = await col("booking_requests").find(q, NO_ID).sort({ created_at: -1 }).limit(500).toArray();
    return list.map(publicRequest);
  });

  route("GET", "/api/booking-requests/:id", async (ctx) => {
    const { r, isBuyer } = await loadRequest(ctx, ctx.params.id);
    let quote = null;
    try {
      quote = await bookingQuote(r.unit_id);
    } catch (e) {
      quote = null;
    }
    return { ...publicRequest(r), is_buyer: isBuyer, quote };
  });

  route("POST", "/api/booking-requests/:id/approve", async (ctx) => {
    const { a, r, isBuyer } = await loadRequest(ctx, ctx.params.id);
    if (!isBuyer) throw new HttpError(403, "Hanya pembeli tujuan yang bisa menyetujui");
    limiter.hit("brq-approve:" + a.id, 20, 3600 * 1000);
    const b = await readJson(ctx.req);
    if (r.status !== "pending") throw new HttpError(409, `Permintaan ini sudah tidak bisa disetujui (${REQUEST_STATUS[r.status] || r.status})`);
    if (!b.kode || !sameHash(codeHash(b.kode), r.token_hash)) throw new HttpError(403, "Kode persetujuan tidak cocok. Buka tautan langsung dari email Anda.");
    if (b.accept_terms !== true) throw new HttpError(400, "Baca dan setujui syarat booking dulu");
    // Kode ini hanya dikirim ke email pembeli, yang sama dengan email akunnya: itu sekaligus bukti email,
    // jadi akun yang belum terverifikasi ditandai terverifikasi di sini (syarat booking terpenuhi).
    if (a.user && a.user.email_verified !== true) {
      await col("users").updateOne({ user_id: a.id }, { $set: { email_verified: true, email_verified_at: nowIso() } });
    }
    const claim = await col("booking_requests").updateOne({ id: r.id, status: "pending" }, { $set: { status: "approving", updated_at: nowIso() } });
    if (!claim.matchedCount) throw new HttpError(409, "Permintaan ini baru saja diproses");
    await expireStale();
    let tx;
    try {
      tx = await createBooking(ctx, a, { unit_id: r.unit_id, type: r.type, note: r.note, accept_terms: true, buyer_phone: r.buyer_phone }, r);
    } catch (e) {
      const unit = await col("property_units").findOne({ id: r.unit_id }, NO_ID);
      const gone = !unit || unit.is_deleted || unit.status !== "available";
      await col("booking_requests").updateOne({ id: r.id, status: "approving" }, { $set: gone ? { status: "unavailable", decided_at: nowIso(), updated_at: nowIso() } : { status: "pending", updated_at: nowIso() } });
      if (gone) await notify([r.agent_id], { title: `Permintaan booking unit ${r.unit_code} gagal`, body: `Pembeli menyetujui, tetapi unit sudah tidak tersedia.`, link: `/permintaan-booking/${r.id}` });
      throw e;
    }
    const set = { status: "approved", decided_at: nowIso(), updated_at: nowIso(), transaction_id: tx.id, buyer_id: a.id };
    await col("booking_requests").updateOne({ id: r.id }, { $set: set });
    await audit(ctx, "booking_request.approved", "booking_requests", r.id, { status: "pending" }, set);
    return { ok: true, ...set, transaction: tx };
  });

  route("POST", "/api/booking-requests/:id/decline", async (ctx) => {
    const { a, r, isBuyer } = await loadRequest(ctx, ctx.params.id);
    if (!isBuyer) throw new HttpError(403, "Hanya pembeli tujuan yang bisa menolak");
    limiter.hit("brq-decline:" + a.id, 20, 3600 * 1000);
    const b = await readJson(ctx.req);
    // Sama seperti menyetujui: wajib kode dari email. Akun pembeli belum memverifikasi email, jadi email akun saja
    // tidak cukup untuk membuktikan dia pembeli tujuan (audit hak akses 24-12-2026, temuan 2).
    if (!b.kode || !sameHash(codeHash(b.kode), r.token_hash)) throw new HttpError(403, "Kode tidak cocok. Buka tautan langsung dari email permintaan booking.");
    const set = { status: "declined", decided_at: nowIso(), updated_at: nowIso(), decline_note: str(b.note).slice(0, 500) };
    const u = await col("booking_requests").updateOne({ id: r.id, status: "pending" }, { $set: set });
    if (!u.matchedCount) throw new HttpError(409, `Permintaan ini sudah tidak menunggu jawaban (${REQUEST_STATUS[r.status] || r.status})`);
    await audit(ctx, "booking_request.declined", "booking_requests", r.id, { status: "pending" }, { status: "declined", by: a.id });
    await notify([r.agent_id], { title: `Permintaan booking unit ${r.unit_code} ditolak pembeli`, body: set.decline_note || `${r.buyer_name} tidak menyetujui permintaan booking di ${r.project_name}.`, link: `/permintaan-booking/${r.id}` });
    return { ok: true, status: "declined" };
  });

  route("POST", "/api/booking-requests/:id/cancel", async (ctx) => {
    const { a, r } = await loadRequest(ctx, ctx.params.id);
    if (!(a.role === "agent" && r.agent_id === a.id) && !isAdmin(a)) throw new HttpError(403, "Hanya agen pengirim yang bisa membatalkan");
    const u = await col("booking_requests").updateOne({ id: r.id, status: "pending" }, { $set: { status: "cancelled", decided_at: nowIso(), updated_at: nowIso() } });
    if (!u.matchedCount) throw new HttpError(409, "Permintaan ini sudah tidak menunggu jawaban");
    await audit(ctx, "booking_request.cancelled", "booking_requests", r.id, { status: "pending" }, { status: "cancelled" });
    return { ok: true, status: "cancelled" };
  });

  // A new code and a new email (the old link stops working). For a lost or failed email.
  route("POST", "/api/booking-requests/:id/resend", async (ctx) => {
    const { a, r } = await loadRequest(ctx, ctx.params.id);
    if (!(a.role === "agent" && r.agent_id === a.id)) throw new HttpError(403, "Hanya agen pengirim yang bisa mengirim ulang");
    if (r.status !== "pending") throw new HttpError(409, "Permintaan ini sudah tidak menunggu jawaban");
    limiter.hit("brq-resend:" + r.id, 3, 3600 * 1000);
    const code = nodeCrypto.randomBytes(24).toString("hex");
    await col("booking_requests").updateOne({ id: r.id, status: "pending" }, { $set: { token_hash: codeHash(code), updated_at: nowIso() } });
    const status = await sendRequestEmail(r, code, a.user && a.user.name);
    await col("booking_requests").updateOne({ id: r.id }, { $set: { email_status: status } });
    await audit(ctx, "booking_request.resent", "booking_requests", r.id, null, { email_status: status });
    return { ok: true, email_status: status };
  });

  // Undo whatever part of a failed booking was written (guarded so another booking's lock is never touched).
  async function cleanupFailedBooking(unitId, txId, bookingId) {
    await col("transactions").deleteOne({ id: txId });
    await col("booking_items").deleteMany({ booking_id: bookingId });
    await col("bookings").deleteOne({ id: bookingId });
    await col("property_units").updateOne({ id: unitId, transaction_id: txId }, { $set: { status: "available", transaction_id: "" } });
  }

  route("GET", "/api/bookings", async (ctx) => {
    const a = await actor(ctx);
    await expireStale();
    let query;
    if (isAdmin(a)) query = {};
    else if (a.role === "buyer") query = { buyer_id: a.id };
    else if (a.role === "agent") query = { agent_id: a.id };
    else query = { developer_id: a.id };
    if (ctx.query.get("status")) query.status = ctx.query.get("status");
    const list = await col("bookings").find(query, NO_ID).sort({ created_at: -1 }).limit(1000).toArray();
    return list.map((bk) => ({ ...bk, status_label: BOOKING_STATUS[bk.status] || bk.status, buyer_email: a.role === "agent" && bk.created_by !== a.id ? "" : bk.buyer_email }));
  });

  route("GET", "/api/bookings/:id", async (ctx) => {
    const bk = await col("bookings").findOne({ id: ctx.params.id }, NO_ID);
    if (!bk) throw new HttpError(404, "Booking tidak ditemukan");
    const { a } = await loadTx(ctx, bk.transaction_id);
    const items = await col("booking_items").find({ booking_id: bk.id }, NO_ID).toArray();
    return { ...bk, status_label: BOOKING_STATUS[bk.status] || bk.status, items, buyer_email: a.role === "agent" && bk.created_by !== a.id ? "" : bk.buyer_email };
  });

  route("GET", "/api/tx", async (ctx) => {
    const a = await actor(ctx);
    await expireStale();
    let query;
    if (isAdmin(a)) query = {};
    else if (a.role === "buyer") query = { buyer_id: a.id };
    else if (a.role === "agent") query = { agent_id: a.id };
    else query = { developer_id: a.id };
    if (ctx.query.get("stage")) query.stage = ctx.query.get("stage");
    if (ctx.query.get("status")) query.status = ctx.query.get("status");
    const q = ctx.query.get("q");
    if (q) query.$or = [{ code: iregex(q) }, { buyer_name: iregex(q) }, { project_name: iregex(q) }, { unit_code: iregex(q) }];
    const list = await col("transactions").find(query, NO_ID).sort({ updated_at: -1 }).limit(1000).toArray();
    return list.map((t) => ({
      ...t, stage_label: stageLabel(t.stage, t.type), status_label: TX_STATUS[t.status] || t.status, progress: Math.round(((t.flow.indexOf(t.stage) + 1) / t.flow.length) * 100),
      // Agents see who the buyer is, but not contact details beyond what they registered.
      buyer_email: a.role === "agent" && t.created_by !== a.id ? "" : t.buyer_email,
    }));
  });

  route("GET", "/api/tx/:id", async (ctx) => {
    await expireStale();
    const { a, tx, role } = await loadTx(ctx, ctx.params.id);
    const names = await userNames([tx.buyer_id, tx.agent_id, tx.developer_id]);
    const person = (id, fallback = {}) => {
      const u = names.get(id);
      return u ? { id, name: u.name, email: u.email, phone: u.phone || "" } : id ? { id, name: fallback.name || "" } : null;
    };
    const unit = await col("property_units").findOne({ id: tx.unit_id }, NO_ID);
    const project = await col("projects").findOne({ id: tx.project_id }, NO_ID);
    const dev = await col("developers").findOne({ user_id: tx.developer_id }, NO_ID);
    const agentDoc = tx.agent_id ? await col("agents").findOne({ user_id: tx.agent_id }, NO_ID) : null;
    const events = await col("transaction_events").find({ transaction_id: tx.id }, NO_ID).sort({ at: 1 }).toArray();
    const payments = await col("payments").find({ transaction_id: tx.id }, NO_ID).sort({ created_at: 1 }).toArray();
    await expireDocs(tx);
    let documents = await col("documents").find({ transaction_id: tx.id, is_deleted: { $ne: true } }, NO_ID).sort({ created_at: 1 }).toArray();
    documents = documents.filter((d) => canSeeDoc(role, d));
    const appointments = await col("appointments").find({ transaction_id: tx.id }, NO_ID).sort({ at: 1 }).toArray();
    const commission = role === "buyer" ? null : await col("commissions").findOne({ transaction_id: tx.id }, NO_ID);
    const booking = tx.booking_id ? await col("bookings").findOne({ id: tx.booking_id }, NO_ID) : null;
    const participants = await col("transaction_participants").find({ transaction_id: tx.id }, NO_ID).sort({ joined_at: 1 }).toArray();
    let tasks = await col("transaction_tasks").find({ transaction_id: tx.id }, NO_ID).sort({ created_at: 1 }).toArray();
    // Buyers and agents see the tasks that are theirs plus the shared checklist, not internal developer work notes.
    if (role === "buyer" || role === "agent") tasks = tasks.filter((t) => t.responsible_role === role || t.visibility !== "internal");
    const notes = (await col("transaction_notes").find({ transaction_id: tx.id }, NO_ID).sort({ at: 1 }).toArray()).filter((n) => noteVisible(n, role, a));
    const disputes = (await col("transaction_disputes").find({ transaction_id: tx.id }, NO_ID).sort({ created_at: 1 }).toArray())
      // Attribution disputes concern the agents and the developer; other disputes are shown to every party.
      .filter((d) => role === "admin" || role === "developer" || d.opened_by === a.id || (d.kind === "attribution" ? role === "agent" : true));
    const closed = CLOSED_STATUS.includes(tx.status) && tx.status !== "completed";

    const flow = tx.flow.map((k) => {
      const ev = [...events].reverse().find((e) => e.kind === "stage" && e.to === k);
      const idx = tx.flow.indexOf(k);
      const cur = tx.flow.indexOf(tx.stage);
      return {
        key: k, label: stageLabel(k, tx.type), owner: STAGE[k].owner,
        state: closed && idx >= cur ? "cancelled" : idx < cur || tx.stage === "completed" ? "done" : idx === cur ? "current" : "todo",
        at: ev ? ev.at : null, by: ev ? ev.actor_name : "", note: ev ? ev.note : "",
      };
    });

    await audit(ctx, "transaction.viewed", "transactions", tx.id);
    return {
      ...tx,
      buyer_email: role === "agent" && tx.created_by !== a.id ? "" : tx.buyer_email,
      my_role: role, stage_label: stageLabel(tx.stage, tx.type), flow,
      buyer: person(tx.buyer_id, { name: tx.buyer_name }) || { name: tx.buyer_name, pending_account: true },
      agent: tx.agent_id ? { ...person(tx.agent_id), agent_code: agentDoc ? agentDoc.agent_code : "", agency: agentDoc ? agentDoc.agency : "" } : null,
      developer: { ...person(tx.developer_id), company_name: tx.developer_name,
        bank: role === "buyer" || role === "admin" || role === "developer" ? { bank_name: (dev && dev.bank_name) || "", account: (dev && dev.bank_account) || "", holder: (dev && dev.bank_holder) || "" } : null },
      unit: unit ? publicUnit(unit) : null,
      project: project ? { id: project.id, name: project.name, location: project.location, city: project.city, image: (project.images || [])[0] || "", legal: project.legal || "", booking_fee: num(project.booking_fee) } : null,
      events: events.map((e) => ({ ...e, from_label: e.from ? stageLabel(e.from, tx.type) : "", to_label: e.kind === "stage" ? stageLabel(e.to, tx.type) : SUB_LABEL[e.to] || e.to })),
      payments: payments.map((p) => ({ ...p, kind_label: PAYMENT_KINDS[p.kind] || p.kind,
        proof_doc_id: role === "agent" ? "" : p.proof_doc_id })),
      documents: documents.map((d) => ({ ...d, status: docStatus(d), status_label: DOC_STATUS[docStatus(d)], category_label: (DOC_CATEGORIES[d.category] || {}).label || d.category })),
      appointments: appointments.map(publicAppt),
      commission,
      sub_labels: SUB_LABEL,
      status_label: TX_STATUS[tx.status] || tx.status,
      booking: booking ? { ...booking, status_label: BOOKING_STATUS[booking.status] || booking.status, buyer_email: role === "agent" && booking.created_by !== a.id ? "" : booking.buyer_email,
        attribution: undefined } : null,
      // The buyer sees which agent is credited, not the evidence trail behind it.
      attribution: tx.attribution ? (role === "buyer" ? { agent_code: tx.attribution.agent_code, source_label: tx.attribution.source_label, recorded_at: tx.attribution.recorded_at }
        : { ...tx.attribution, history: tx.attribution_history || [] }) : null,
      attribution_history: role === "buyer" ? [] : tx.attribution_history || [],
      participants: participants.map((p) => ({ ...p, role_label: ROLE_NAME[p.role] || p.role, email: role === "agent" && p.role === "buyer" && tx.created_by !== a.id ? "" : p.email })),
      tasks: tasks.map((t) => ({ ...t, status_label: TASK_STATUS[t.status] || t.status, responsible_label: ROLE_NAME[t.responsible_role] || t.responsible_role,
        overdue: t.status === "open" && t.due_at && t.due_at < nowIso() })),
      notes,
      disputes: disputes.map((d) => ({ ...d, kind_label: DISPUTE_KINDS[d.kind] || d.kind, status_label: DISPUTE_STATUS[d.status] || d.status })),
      // One place for each room section, so every party reads the same summary.
      sections: {
        financing: { status: tx.financing_status, label: SUB_LABEL[tx.financing_status] || tx.financing_status, bank: tx.financing_bank || "", applies: tx.type === "kpr" },
        legal: { status: tx.legal_status, label: SUB_LABEL[tx.legal_status] || tx.legal_status, contract: tx.contract_status, contract_label: SUB_LABEL[tx.contract_status] || tx.contract_status },
        akad: (() => { const x = appointments.filter((y) => y.kind === "akad").slice(-1)[0]; return x ? publicAppt(x) : null; })(),
        handover: { status: tx.handover_status, label: SUB_LABEL[tx.handover_status] || tx.handover_status },
        payment: { status: tx.payment_status, paid: tx.paid_amount || 0, billed: tx.billed_amount || 0, outstanding: tx.outstanding || 0, agreed_price: tx.agreed_price || tx.value },
      },
      can: { ...permissions(role, tx), refund_request: role !== "agent", refund_decide: role === "admin" || role === "developer" },
      // Online payment orders, refunds and invoice history (not for agents).
      finance: await fin.txFinance(tx, role),
    };
  });

  // Who may read a note: everyone in the room, staff only (developer + admin), or the author alone.
  function noteVisible(n, role, a) {
    if (n.visibility === "private") return n.author_id === a.id;
    if (n.visibility === "internal") return role === "admin" || role === "developer";
    return true;
  }

  function permissions(role, tx) {
    const staff = role === "admin" || role === "developer";
    const open = tx.status === "active";
    const live = !CLOSED_STATUS.includes(tx.status);
    return {
      advance: open && staff && tx.stage !== "completed",
      set_status: open && staff,
      cancel: live && staff && tx.status !== "disputed",
      reject: open && staff && tx.stage === "booking_request",
      hold: open && staff,
      resume: tx.status === "on_hold" && staff,
      dispute: live && !!role,
      resolve_dispute: role === "admin",
      add_task: live && staff,
      add_note: live && !!role,
      note_visibility: role === "admin" || role === "developer" ? ["all", "internal", "private"] : ["all", "private"],
      bill: open && staff,
      pay: open && (role === "buyer" || role === "admin"),
      verify_payment: staff,
      upload_doc: open && !!role,
      verify_doc: staff,
      schedule: open && staff,
      commission: role === "admin" || role === "developer",
      channels: Object.entries(CHANNELS)
        .filter(([, c]) => role === "admin" || c.roles.includes(role))
        .filter(([k]) => !(k.includes("agent") && !tx.agent_id))
        .map(([key, c]) => ({ key, label: c.label })),
      doc_categories: Object.entries(DOC_CATEGORIES)
        .filter(([key]) => mayUpload(role, key))
        .map(([key, c]) => ({ key, label: c.label, personal: !!c.personal, group: c.group, images: !!c.images })),
      privacy_consent_needed: role === "buyer",
      sub_status: SUB_STATUS,
    };
  }

  async function setStage(ctx, tx, to, note) {
    const set = { stage: to, updated_at: nowIso(), ...(STAGE_EFFECTS[to] || {}) };
    if (to === "kpr_approval" && tx.type !== "kpr") set.financing_status = "cash";
    if (to === "completed") {
      set.status = "completed";
      set.completed_at = nowIso();
    }
    const confirming = tx.stage === "booking_request" && tx.flow.indexOf(to) > tx.flow.indexOf("booking_request");
    if (confirming) {
      set.agreed_price = tx.value;
      set.agreed_at = nowIso();
    }
    // Guarded on the stage and status we read, so two clicks cannot both move the transaction.
    const upd = await col("transactions").updateOne({ id: tx.id, stage: tx.stage, status: tx.status }, { $set: set });
    if (!upd.matchedCount) throw new HttpError(409, "Transaksi baru saja diubah orang lain. Muat ulang halaman.");
    if (confirming && tx.booking_id) {
      await col("bookings").updateOne({ id: tx.booking_id, status: "requested" }, { $set: { status: "confirmed", confirmed_at: nowIso(), confirmed_by: (ctx.actor || {}).id || "", agreed_price: tx.value, updated_at: nowIso() } });
    }
    await addEvent(ctx, tx, { from: tx.stage, to, note });
    await closeStageTasks(ctx, tx, tx.stage);
    if (to !== "completed") await openStageTasks(ctx, { ...tx, ...set }, to);
    else await closeAllTasks(ctx, tx, "Transaksi selesai");

    // Unit status follows the transaction.
    if (to === "booking_confirmed") {
      await moveUnit(ctx, tx.unit_id, "booked", `Booking ${tx.code} dikonfirmasi`, {}, {}, tx.id);
      // Potential commission under the agreement snapshotted at booking.
      await fin.createCommission(ctx, { ...tx, ...set });
    }
    if (to === "completed") await moveUnit(ctx, tx.unit_id, "sold", `Transaksi ${tx.code} selesai`, {}, {}, tx.id);
    // A stage can be the agreed commission trigger (akad, completion...).
    await fin.evaluateCommission(ctx, { ...tx, ...set });
    await refreshProjectSummary(tx.project_id);
    await audit(ctx, "transaction.stage_changed", "transactions", tx.id, { stage: tx.stage }, set);
    const after = { ...tx, ...set };
    await notify(txParties(tx).filter((x) => x !== (ctx.actor || {}).id), {
      title: `${tx.code}: ${stageLabel(to, tx.type)}`, body: note || `Status transaksi diperbarui ke "${stageLabel(to, tx.type)}".`, tx: after,
    });
    return after;
  }

  route("POST", "/api/tx/:id/advance", async (ctx) => {
    await expireStale(true);
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    const can = permissions(role, tx);
    if (tx.status === "on_hold") throw new HttpError(409, "Transaksi sedang ditahan. Lanjutkan dulu sebelum memajukan tahap.");
    if (tx.status === "disputed") throw new HttpError(409, "Transaksi sedang dalam sengketa. Tahap tidak bisa diubah sampai sengketa selesai.");
    if (!can.advance) throw new HttpError(403, "Anda tidak bisa memajukan tahap transaksi ini");
    if (tx.stage === "booking_request" && tx.booking_expires_at && tx.booking_expires_at < nowIso()) {
      throw new HttpError(409, "Batas waktu booking sudah lewat. Booking kedaluwarsa dan unit dilepas.");
    }
    const b = await readJson(ctx.req);
    const note = str(b.note).trim();
    const cur = tx.flow.indexOf(tx.stage);
    let to = b.to ? str(b.to) : tx.flow[cur + 1];
    if (!tx.flow.includes(to)) throw new HttpError(400, "Tahap tujuan tidak ada di alur transaksi ini");
    const target = tx.flow.indexOf(to);
    if (target === cur) throw new HttpError(400, "Transaksi sudah di tahap itu");
    // Developers move one step forward; admins may jump or correct backwards with a note.
    if (role !== "admin" && target !== cur + 1) throw new HttpError(403, "Tahap hanya bisa maju satu per satu");
    if (role === "admin" && target !== cur + 1 && !note) throw new HttpError(400, "Tulis alasan koreksi tahap");
    // Money gates: cannot pass these stages without verified payments (admin may override with a note).
    const pays = await col("payments").find({ transaction_id: tx.id }, NO_ID).toArray();
    const force = role === "admin" && b.force === true && note;
    if (!force && target > tx.flow.indexOf("payment_verification") && cur <= tx.flow.indexOf("payment_verification")) {
      if (!pays.some((p) => p.kind === "booking_fee" && p.status === "verified")) {
        throw new HttpError(409, "Booking fee belum terverifikasi. Buat tagihan booking fee dan verifikasi pembayarannya dulu.");
      }
    }
    if (!force && to === "handover" && tx.payment_status !== "paid_off") {
      throw new HttpError(409, "Pembayaran belum lunas. Verifikasi pelunasan sebelum serah terima.");
    }
    if (!force && to === "akad_completed" && !(await col("appointments").findOne({ transaction_id: tx.id, kind: "akad" }, NO_ID))) {
      throw new HttpError(409, "Jadwal akad belum dibuat.");
    }
    return setStage(ctx, tx, to, note);
  });

  route("POST", "/api/tx/:id/cancel", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).cancel) throw new HttpError(403, "Anda tidak bisa membatalkan transaksi ini");
    const b = await readJson(ctx.req);
    const reason = str(b.reason).trim();
    if (reason.length < 3) throw new HttpError(400, "Tulis alasan pembatalan");
    const set = { status: "cancelled", cancel_reason: reason, cancelled_at: nowIso(), updated_at: nowIso() };
    const upd = await col("transactions").updateOne({ id: tx.id, status: tx.status }, { $set: set });
    if (!upd.matchedCount) throw new HttpError(409, "Transaksi baru saja diubah orang lain. Muat ulang halaman.");
    if (tx.booking_id) await col("bookings").updateOne({ id: tx.booking_id }, { $set: { status: "cancelled", active_lock: false, closed_at: nowIso(), close_reason: reason, updated_at: nowIso() } });
    // Only free the unit while this transaction still holds it.
    const unitNow = await col("property_units").findOne({ id: tx.unit_id }, NO_ID);
    if (unitNow && (!unitNow.transaction_id || unitNow.transaction_id === tx.id) && unitNow.status !== "sold") {
      await moveUnit(ctx, tx.unit_id, "available", `Transaksi ${tx.code} dibatalkan: ${reason}`, { transaction_id: "" }, {}, tx.id);
    }
    if (tx.lead_id) await col("leads").updateOne({ id: tx.lead_id, transaction_id: tx.id }, { $set: { status: "lost", updated_at: nowIso() } });
    await col("commissions").updateOne({ transaction_id: tx.id, status: { $ne: "paid" } }, { $set: { status: "cancelled", updated_at: nowIso() } });
    await closeAllTasks(ctx, tx, reason);
    await refreshProjectSummary(tx.project_id);
    await addEvent(ctx, tx, { kind: "cancel", from: tx.stage, to: "cancelled", note: reason, evidence: strList(b.evidence).slice(0, 5).map((x) => ({ note: x })) });
    await audit(ctx, "transaction.cancelled", "transactions", tx.id, { status: tx.status }, set);
    await notify(txParties(tx), { title: `${tx.code} dibatalkan`, body: reason, tx, kind: "warning" });
    return { ok: true };
  });

  // Developer turns the booking down (unit not available after all, terms not met...).
  route("POST", "/api/tx/:id/reject", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).reject) throw new HttpError(403, "Hanya developer atau admin yang bisa menolak booking yang belum dikonfirmasi");
    const b = await readJson(ctx.req);
    const reason = str(b.reason).trim().slice(0, 500);
    if (reason.length < 3) throw new HttpError(400, "Tulis alasan penolakan");
    const ok = await releaseBooking(ctx, tx, { status: "rejected", reason });
    if (!ok) throw new HttpError(409, "Booking ini sudah tidak menunggu konfirmasi");
    return { ok: true, status: "rejected" };
  });

  // Pause: nothing moves and the booking clock stops until the transaction is resumed.
  route("POST", "/api/tx/:id/hold", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).hold) throw new HttpError(403, "Anda tidak bisa menahan transaksi ini");
    const b = await readJson(ctx.req);
    const reason = str(b.reason).trim().slice(0, 500);
    if (reason.length < 3) throw new HttpError(400, "Tulis alasan transaksi ditahan");
    const upd = await col("transactions").updateOne({ id: tx.id, status: "active" }, { $set: { status: "on_hold", hold_reason: reason, held_at: nowIso(), updated_at: nowIso() } });
    if (!upd.matchedCount) throw new HttpError(409, "Transaksi baru saja diubah. Muat ulang halaman.");
    if (tx.booking_id) await col("bookings").updateOne({ id: tx.booking_id, status: "requested" }, { $set: { on_hold: true, held_at: nowIso() } });
    await addEvent(ctx, tx, { kind: "tx_status", field: "status", from: "active", to: "on_hold", note: reason });
    await audit(ctx, "transaction.on_hold", "transactions", tx.id, { status: tx.status }, { status: "on_hold", reason });
    await notify(txParties(tx).filter((x) => x !== ctx.actor.id), { title: `${tx.code} ditahan`, body: reason, tx, kind: "warning" });
    return { ok: true, status: "on_hold" };
  });

  route("POST", "/api/tx/:id/resume", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).resume) throw new HttpError(403, "Anda tidak bisa melanjutkan transaksi ini");
    const b = await readJson(ctx.req);
    const note = str(b.note).trim().slice(0, 500);
    const set = { status: "active", hold_reason: "", resumed_at: nowIso(), updated_at: nowIso() };
    // A paused booking gets back the time it still had when it was paused.
    if (tx.stage === "booking_request" && tx.booking_expires_at && tx.held_at) {
      const left = Math.max(3600 * 1000, new Date(tx.booking_expires_at) - new Date(tx.held_at));
      set.booking_expires_at = new Date(Date.now() + left).toISOString();
    }
    const upd = await col("transactions").updateOne({ id: tx.id, status: "on_hold" }, { $set: set });
    if (!upd.matchedCount) throw new HttpError(409, "Transaksi baru saja diubah. Muat ulang halaman.");
    if (tx.booking_id) {
      await col("bookings").updateOne({ id: tx.booking_id, status: "requested" }, { $set: { on_hold: false, ...(set.booking_expires_at ? { expires_at: set.booking_expires_at } : {}) } });
    }
    await addEvent(ctx, tx, { kind: "tx_status", field: "status", from: "on_hold", to: "active", note: note || "Transaksi dilanjutkan" });
    await audit(ctx, "transaction.resumed", "transactions", tx.id, { status: "on_hold" }, set);
    await notify(txParties(tx).filter((x) => x !== ctx.actor.id), { title: `${tx.code} dilanjutkan`, body: note, tx });
    return { ok: true, status: "active" };
  });

  // --- disputes (transaction_disputes) -------------------------------------------
  // Any party can raise one. While a dispute is open the transaction is "disputed" and
  // cannot move. Agent attribution can only change through here: either an admin decides,
  // or the developer and the currently credited agent both approve the proposal.
  async function restoreAfterDispute(ctx, tx) {
    const open = await col("transaction_disputes").countDocuments({ transaction_id: tx.id, status: "open" });
    if (open) return;
    const fresh = await col("transactions").findOne({ id: tx.id }, NO_ID);
    if (!fresh || fresh.status !== "disputed") return;
    const back = fresh.status_before_dispute || "active";
    await col("transactions").updateOne({ id: tx.id, status: "disputed" }, { $set: { status: back, updated_at: nowIso() } });
    await addEvent(ctx, fresh, { kind: "tx_status", field: "status", from: "disputed", to: back, note: "Semua sengketa selesai, transaksi kembali berjalan" });
  }

  async function applyAttribution(ctx, tx, dispute) {
    const fresh = await col("transactions").findOne({ id: tx.id }, NO_ID);
    const newAgentId = dispute.proposed_agent_id || "";
    const old = fresh.attribution || null;
    const agentDoc = newAgentId ? await col("agents").findOne({ user_id: newAgentId }, NO_ID) : null;
    const next = newAgentId ? {
      agent_id: newAgentId, agent_code: agentDoc ? agentDoc.agent_code : "", buyer_id: fresh.buyer_id, buyer_email: fresh.buyer_email,
      property_id: fresh.project_id, project_id: fresh.project_id, unit_id: fresh.unit_id,
      referred_at: (old && old.referred_at) || fresh.created_at, source: "dispute_resolution", source_label: ATTRIBUTION_SOURCES.dispute_resolution,
      source_ref: dispute.id, evidence: dispute.evidence || [], recorded_at: nowIso(), recorded_by: ((ctx && ctx.actor) || {}).id || "",
      locked: true, version: ((old && old.version) || 0) + 1,
    } : null;
    const history = [...(fresh.attribution_history || []), { ...(old || { agent_id: "", agent_code: "" }), replaced_at: nowIso(), replaced_by_dispute: dispute.id }];
    await col("transactions").updateOne({ id: tx.id }, { $set: { agent_id: newAgentId, attribution: next, attribution_history: history, updated_at: nowIso() } });
    if (tx.booking_id) await col("bookings").updateOne({ id: tx.booking_id }, { $set: { agent_id: newAgentId, attribution: next } });
    await col("transaction_participants").updateMany({ transaction_id: tx.id, role: "agent", active: true }, { $set: { active: false, left_at: nowIso(), left_reason: `Sengketa ${dispute.code}` } });
    if (newAgentId) {
      const nm = (await userNames([newAgentId])).get(newAgentId);
      await addParticipant(tx.id, "agent", newAgentId, nm ? nm.name : "", { agent_code: next.agent_code });
    }
    // Commission follows the credited agent unless it was already paid.
    const com = await col("commissions").findOne({ transaction_id: tx.id, status: { $ne: "cancelled" } }, NO_ID);
    if (com && com.status !== "paid" && !(com.paid_amount > 0)) {
      await col("commissions").updateOne({ id: com.id }, { $set: {
        agent_id: newAgentId, status: newAgentId ? com.status : "cancelled", updated_at: nowIso(),
        history: [...(com.history || []), { at: nowIso(), by: ((ctx && ctx.actor) || {}).name || "Sistem", action: `Agen diubah lewat sengketa ${dispute.code}`, amount: com.amount }],
      } });
    }
    if (fresh.lead_id) {
      await col("leads").updateOne({ id: fresh.lead_id }, { $set: { agent_id: newAgentId, agent_code: next ? next.agent_code : "", updated_at: nowIso() } });
      await leadAssign(ctx, { id: fresh.lead_id, project_id: fresh.project_id }, newAgentId, next ? next.agent_code : "", `Sengketa ${dispute.code}`);
    }
    await addEvent(ctx, fresh, { kind: "attribution", from: (old && old.agent_code) || "", to: (next && next.agent_code) || "", note: `Atribusi agen diubah lewat sengketa ${dispute.code}: ${dispute.resolution || dispute.reason}`, evidence: dispute.evidence || [] });
    await audit(ctx, "transaction.attribution_changed", "transactions", tx.id, old, next, { dispute_id: dispute.id });
    await notify([...new Set([(old && old.agent_id) || "", newAgentId, fresh.developer_id])].filter(Boolean), { title: `${fresh.code}: atribusi agen diubah`, body: `Keputusan sengketa ${dispute.code}`, tx: fresh });
  }

  route("POST", "/api/tx/:id/disputes", async (ctx) => {
    const { a, tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).dispute) throw new HttpError(403, "Transaksi ini sudah ditutup");
    const b = await readJson(ctx.req);
    const kind = DISPUTE_KINDS[b.kind] ? b.kind : "other";
    const reason = str(b.reason).trim().slice(0, 2000);
    if (reason.length < 10) throw new HttpError(400, "Jelaskan alasan sengketa minimal 10 karakter");
    const evidence = (Array.isArray(b.evidence) ? b.evidence : []).slice(0, 10).map((e) => (typeof e === "string" ? { note: str(e).slice(0, 500) } : { note: str(e.note).slice(0, 500), url: str(e.url).slice(0, 500), doc_id: str(e.doc_id).slice(0, 60) }));
    const d = {
      id: "dsp_" + hex(6), code: "DSP-" + hex(3).toUpperCase(), transaction_id: tx.id, transaction_code: tx.code, kind, reason, evidence,
      status: "open", opened_by: a.id, opened_by_name: ctx.actor.name || ctx.actor.email || "", opened_by_role: role,
      approvals: [], created_at: nowIso(), updated_at: nowIso(),
    };
    if (kind === "attribution") {
      if (role === "buyer") throw new HttpError(403, "Sengketa atribusi agen diajukan oleh agen, developer, atau admin");
      const code = str(b.proposed_agent_code).trim().toUpperCase();
      if (code) {
        const ag = await agentByCode(code);
        if (!ag) throw new HttpError(404, "Kode agen yang diusulkan tidak ditemukan");
        if (ag.user_id === tx.agent_id) throw new HttpError(400, "Agen itu sudah tercatat di transaksi ini");
        d.proposed_agent_id = ag.user_id;
        d.proposed_agent_code = ag.agent_code;
      } else if (!tx.agent_id) {
        throw new HttpError(400, "Isi kode agen yang seharusnya tercatat");
      } else {
        d.proposed_agent_id = "";
        d.proposed_agent_code = "";
      }
      d.current_agent_id = tx.agent_id || "";
      d.current_agent_code = (tx.attribution && tx.attribution.agent_code) || "";
    }
    await col("transaction_disputes").insertOne({ ...d });
    if (tx.status !== "disputed") {
      await col("transactions").updateOne({ id: tx.id, status: tx.status }, { $set: { status: "disputed", status_before_dispute: tx.status, updated_at: nowIso() } });
      await addEvent(ctx, tx, { kind: "tx_status", field: "status", from: tx.status, to: "disputed", note: `Sengketa ${d.code}: ${DISPUTE_KINDS[kind]}` });
    }
    await addEvent(ctx, tx, { kind: "dispute", to: "open", note: `${d.code} (${DISPUTE_KINDS[kind]}): ${reason}`, evidence });
    await audit(ctx, "dispute.opened", "transaction_disputes", d.id, null, d);
    const notifyIds = kind === "attribution" ? [tx.developer_id, tx.agent_id, d.proposed_agent_id, "admin"] : [...txParties(tx), "admin"];
    await notify([...new Set(notifyIds)].filter((x) => x && x !== a.id), { title: `Sengketa baru ${tx.code}`, body: `${DISPUTE_KINDS[kind]}: ${reason.slice(0, 140)}`, tx, kind: "warning" });
    return d;
  });

  route("PATCH", "/api/tx/:id/disputes/:did", async (ctx) => {
    const { a, tx, role } = await loadTx(ctx, ctx.params.id);
    const d = await col("transaction_disputes").findOne({ id: ctx.params.did, transaction_id: tx.id }, NO_ID);
    if (!d) throw new HttpError(404, "Sengketa tidak ditemukan");
    if (d.status !== "open") throw new HttpError(409, "Sengketa ini sudah ditutup");
    const b = await readJson(ctx.req);
    const action = str(b.action);
    const note = str(b.note || b.resolution).trim().slice(0, 1000);
    const now = nowIso();
    let set = null;
    let apply = false;
    if (action === "approve") {
      // Two-sided agreement for attribution: developer + the agent who is credited now.
      if (d.kind !== "attribution") throw new HttpError(400, "Persetujuan dua pihak hanya untuk sengketa atribusi");
      const side = role === "developer" ? "developer" : role === "agent" && a.id === d.current_agent_id ? "current_agent" : "";
      if (!side) throw new HttpError(403, "Hanya developer dan agen yang tercatat sekarang yang memberi persetujuan");
      const approvals = [...(d.approvals || []).filter((x) => x.side !== side), { side, by: a.id, name: ctx.actor.name || "", at: now, note }];
      const need = d.current_agent_id ? ["developer", "current_agent"] : ["developer"];
      const agreed = need.every((s) => approvals.some((x) => x.side === s));
      set = { approvals, updated_at: now };
      if (agreed) {
        Object.assign(set, { status: "resolved", resolution: note || "Disetujui developer dan agen yang tercatat", resolved_by: "parties", resolved_at: now, applied: true });
        apply = true;
      }
    } else if (action === "resolve" || action === "reject") {
      if (role !== "admin") throw new HttpError(403, "Hanya admin Huniaja yang memutus sengketa");
      if (note.length < 5) throw new HttpError(400, "Tulis keputusan dan alasannya");
      apply = action === "resolve" && d.kind === "attribution" && b.apply_attribution !== false;
      set = { status: action === "resolve" ? "resolved" : "rejected", resolution: note, resolved_by: a.id, resolved_by_name: ctx.actor.name || "", resolved_at: now, applied: apply, updated_at: now };
    } else if (action === "withdraw") {
      if (d.opened_by !== a.id && role !== "admin") throw new HttpError(403, "Hanya pengaju yang bisa menarik sengketa");
      set = { status: "withdrawn", resolution: note || "Ditarik pengaju", resolved_at: now, updated_at: now };
    } else {
      throw new HttpError(400, "Aksi tidak dikenal");
    }
    const upd = await col("transaction_disputes").updateOne({ id: d.id, status: "open" }, { $set: set });
    if (!upd.matchedCount) throw new HttpError(409, "Sengketa ini baru saja diubah");
    const after = { ...d, ...set };
    if (apply) await applyAttribution(ctx, tx, after);
    if (after.status !== "open") {
      await addEvent(ctx, tx, { kind: "dispute", from: "open", to: after.status, note: `${d.code}: ${DISPUTE_STATUS[after.status]}. ${after.resolution || ""}`.trim() });
      await restoreAfterDispute(ctx, tx);
    }
    await audit(ctx, `dispute.${action}`, "transaction_disputes", d.id, { status: d.status }, set);
    return after;
  });

  // --- tasks (transaction_tasks) --------------------------------------------------
  route("POST", "/api/tx/:id/tasks", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).add_task) throw new HttpError(403, "Hanya developer atau admin yang membuat tugas");
    const b = await readJson(ctx.req);
    const title = str(b.title).trim().slice(0, 200);
    if (title.length < 3) throw new HttpError(400, "Nama tugas wajib diisi");
    const rr = ["buyer", "agent", "developer", "admin"].includes(b.responsible_role) ? b.responsible_role : "developer";
    if (rr === "agent" && !tx.agent_id) throw new HttpError(400, "Transaksi ini tidak memakai agen");
    const due = b.due_at ? new Date(b.due_at) : null;
    if (due && isNaN(due)) throw new HttpError(400, "Tanggal tenggat tidak valid");
    const t = {
      id: "tsk_" + hex(6), transaction_id: tx.id, title, description: str(b.description).slice(0, 1000), stage: tx.stage, auto: false, auto_key: "",
      responsible_role: rr, responsible_id: rr === "admin" ? "admin" : roleUser(tx, rr), due_at: due ? due.toISOString() : "",
      visibility: b.visibility === "internal" ? "internal" : "all", status: "open", evidence: [], completed_at: null, completed_by: "",
      created_by: ctx.actor.name || ctx.actor.email || "", created_at: nowIso(), updated_at: nowIso(),
    };
    await col("transaction_tasks").insertOne({ ...t });
    await addEvent(ctx, tx, { kind: "task", to: "open", note: `Tugas baru untuk ${ROLE_NAME[rr]}: ${title}` });
    if (t.responsible_id && t.responsible_id !== "admin") await notify([t.responsible_id], { title: `Tugas baru ${tx.code}`, body: title, tx, kind: "action" });
    return t;
  });

  route("PATCH", "/api/tx/:id/tasks/:tid", async (ctx) => {
    const { a, tx, role } = await loadTx(ctx, ctx.params.id);
    const t = await col("transaction_tasks").findOne({ id: ctx.params.tid, transaction_id: tx.id }, NO_ID);
    if (!t) throw new HttpError(404, "Tugas tidak ditemukan");
    const staff = role === "admin" || role === "developer";
    if (!staff && t.responsible_role !== role) throw new HttpError(403, "Ini bukan tugas Anda");
    const b = await readJson(ctx.req);
    const action = str(b.action);
    const note = str(b.note).trim().slice(0, 1000);
    const ev = { note, doc_id: str(b.doc_id).slice(0, 60), at: nowIso(), by: ctx.actor.name || "" };
    let set;
    if (action === "done") {
      if (t.status !== "open") throw new HttpError(409, "Tugas ini sudah ditutup");
      set = { status: "done", completed_at: nowIso(), completed_by: ctx.actor.name || a.id, evidence: [...(t.evidence || []), ev] };
    } else if (action === "reopen" || action === "cancel") {
      if (!staff) throw new HttpError(403, "Hanya developer atau admin");
      set = action === "reopen" ? { status: "open", completed_at: null, completed_by: "" } : { status: "cancelled", completed_at: nowIso(), cancel_note: note };
    } else if (action === "evidence") {
      set = { evidence: [...(t.evidence || []), ev] };
    } else {
      throw new HttpError(400, "Aksi tidak dikenal");
    }
    set.updated_at = nowIso();
    await col("transaction_tasks").updateOne({ id: t.id }, { $set: set });
    if (action !== "evidence") await addEvent(ctx, tx, { kind: "task", from: t.status, to: set.status, note: `${t.title}${note ? `: ${note}` : ""}`, doc_ids: ev.doc_id ? [ev.doc_id] : [] });
    return { ...t, ...set };
  });

  // --- notes (transaction_notes): append-only, never edited or deleted --------------
  route("POST", "/api/tx/:id/notes", async (ctx) => {
    const { a, tx, role } = await loadTx(ctx, ctx.params.id);
    const can = permissions(role, tx);
    if (!can.add_note) throw new HttpError(403, "Transaksi ini sudah ditutup");
    const b = await readJson(ctx.req);
    const body = str(b.body).trim().slice(0, 3000);
    if (!body) throw new HttpError(400, "Catatan kosong");
    const visibility = can.note_visibility.includes(b.visibility) ? b.visibility : "all";
    const n = { id: uuid(), transaction_id: tx.id, body, visibility, author_id: a.id, author_name: ctx.actor.name || ctx.actor.email || "", author_role: role, at: nowIso() };
    await col("transaction_notes").insertOne({ ...n });
    await audit(ctx, "transaction.note_added", "transaction_notes", n.id, null, { visibility });
    return n;
  });

  // --- configurable workflows -----------------------------------------------------
  route("GET", "/api/admin/tx-workflows", async (ctx) => {
    await requireAdmin(ctx);
    const wf = await workflows();
    return {
      stages: STAGES.map(([key, label, owner]) => ({ key, label, owner, required: REQUIRED_STAGES.includes(key) })),
      statuses: Object.entries(TX_STATUS).map(([key, label]) => ({ key, label, closed: CLOSED_STATUS.includes(key) })),
      workflows: Object.entries(wf).map(([key, w]) => ({ key, ...w, flow: STAGE_KEYS.filter((k) => !w.skip.includes(k)) })),
    };
  });

  route("PUT", "/api/admin/tx-workflows/:type", async (ctx) => {
    await requireSuperAdmin(ctx);
    const type = ctx.params.type;
    if (!TX_TYPES[type]) throw new HttpError(404, "Jenis alur tidak dikenal");
    const b = await readJson(ctx.req);
    const before = (await workflows())[type];
    const set = { updated_at: nowIso(), updated_by: ctx.actor.email || "" };
    if (b.skip !== undefined) {
      const skip = [...new Set(strList(b.skip))];
      const bad = skip.find((k) => !STAGE_KEYS.includes(k));
      if (bad) throw new HttpError(400, `Tahap tidak dikenal: ${bad}`);
      const req = skip.find((k) => REQUIRED_STAGES.includes(k));
      if (req) throw new HttpError(400, `Tahap "${STAGE[req].label}" wajib ada di setiap alur`);
      set.skip = skip;
    }
    if (b.enabled !== undefined) set.enabled = !!b.enabled;
    if (b.label !== undefined && str(b.label).trim()) set.label = str(b.label).trim().slice(0, 60);
    await col("transaction_statuses").updateOne({ kind: "workflow", key: type }, { $set: set });
    workflowCache = null;
    await audit(ctx, "workflow.updated", "transaction_statuses", "wf_" + type, before, set);
    return (await workflows())[type];
  });

  // Super admin health check for the booking engine on the real database, without test accounts:
  // runs a throwaway multi-document write inside runAtomic, checks that an aborted transaction
  // leaves nothing behind, lists the booking indexes and runs the expiry sweep once.
  route("GET", "/api/admin/system-check", async (ctx) => {
    await requireSuperAdmin(ctx);
    const id = "chk_" + hex(6);
    const out = { at: nowIso() };
    try {
      const usedSession = await runAtomic(async (session) => {
        await col("system_checks").insertOne({ id, step: 1, at: nowIso() }, S(session));
        await col("system_checks").updateOne({ id }, { $set: { step: 2 } }, S(session));
        return !!session;
      });
      out.write = { ok: (await col("system_checks").findOne({ id }, NO_ID) || {}).step === 2, mode: atomicMode, session: usedSession };
    } catch (e) {
      out.write = { ok: false, mode: atomicMode, error: e.message };
    }
    // Rollback: a failure inside the transaction must undo the insert.
    const rid = id + "_rb";
    try {
      await runAtomic(async (session) => {
        await col("system_checks").insertOne({ id: rid, at: nowIso() }, S(session));
        throw new HttpError(409, "rollback-check");
      });
    } catch (e) {
      out.rollback = { left_behind: !!(await col("system_checks").findOne({ id: rid }, NO_ID)), mode: atomicMode };
    }
    await col("system_checks").deleteMany({ id: { $in: [id, rid] } });
    const c = col("bookings");
    out.indexes = typeof c.indexes === "function" ? (await c.indexes().catch(() => [])).map((x) => x.name) : "tidak tersedia";
    out.expired_now = await expireStale(true);
    out.counts = {
      bookings: await col("bookings").countDocuments({}),
      requested: await col("bookings").countDocuments({ status: "requested" }),
      workflows: await col("transaction_statuses").countDocuments({ kind: "workflow" }),
      lead_sources: await col("lead_sources").countDocuments({}),
    };
    out.ok = !!(out.write && out.write.ok) && !!out.rollback && (out.write.mode !== "transaksi database" || !out.rollback.left_behind);
    await audit(ctx, "system.check", "system", "booking_engine", null, out);
    return out;
  });

  route("PATCH", "/api/tx/:id/status", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).set_status) throw new HttpError(403, "Anda tidak bisa mengubah status ini");
    const b = await readJson(ctx.req);
    const field = str(b.field);
    if (!SUB_STATUS[field] || !SUB_STATUS[field].includes(b.value)) throw new HttpError(400, "Status tidak valid");
    const set = { [field]: b.value, updated_at: nowIso() };
    if (field === "financing_status" && b.bank !== undefined) set.financing_bank = str(b.bank).slice(0, 80);
    await col("transactions").updateOne({ id: tx.id }, { $set: set });
    await addEvent(ctx, tx, { kind: "status", field, from: tx[field], to: b.value, note: str(b.note) });
    await audit(ctx, "transaction.sub_status_changed", "transactions", tx.id, { [field]: tx[field] }, set);
    const what = { financing_status: "KPR", legal_status: "Legalitas", contract_status: "Kontrak", handover_status: "Serah terima" }[field];
    await notify(txParties(tx).filter((x) => x !== ctx.actor.id), { title: `${tx.code}: ${what} ${SUB_LABEL[b.value]}`, body: str(b.note), tx });
    return { ok: true };
  });

  // =========================================================================
  // Payments & invoices
  // =========================================================================
  route("POST", "/api/tx/:id/payments", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).bill) throw new HttpError(403, "Hanya developer atau admin yang membuat tagihan");
    const b = await readJson(ctx.req);
    if (!PAYMENT_KINDS[b.kind]) throw new HttpError(400, "Jenis pembayaran tidak valid");
    const amount = Math.round(num(b.amount));
    if (amount <= 0) throw new HttpError(400, "Nominal harus lebih dari 0");
    const d = new Date();
    const pay = {
      id: "pay_" + hex(6), transaction_id: tx.id, transaction_code: tx.code,
      reference: `PAY-${tx.code.replace(/^HJ-/, "")}-${hex(2).toUpperCase()}`,
      invoice_number: `INV/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${hex(3).toUpperCase()}`,
      kind: b.kind, description: str(b.description).trim().slice(0, 300) || PAYMENT_KINDS[b.kind], amount,
      due_date: str(b.due_date).slice(0, 10), method: "manual_transfer", status: "pending", proof_doc_id: "",
      created_by: ctx.actor.id, created_at: nowIso(), updated_at: nowIso(), history: [{ at: nowIso(), by: ctx.actor.name, action: "Tagihan dibuat" }],
    };
    await col("payments").insertOne({ ...pay });
    await col("invoices").insertOne({ number: pay.invoice_number, payment_id: pay.id, transaction_id: tx.id, amount, issued_at: nowIso(), status: "issued",
      events: [{ at: nowIso(), status: "issued", by: ctx.actor.name || ctx.actor.email || "", note: "Invoice diterbitkan" }] });
    await recalcPayments(tx);
    await addEvent(ctx, tx, { kind: "payment", to: "billed", note: `Tagihan ${pay.description} ${formatPrice(amount)} (${pay.reference})` });
    await audit(ctx, "payment.billed", "payments", pay.id, null, pay);
    await notify([tx.buyer_id], { title: `Tagihan baru ${formatPrice(amount)}`, body: `${pay.description} untuk ${tx.code}. Ref ${pay.reference}`, tx, kind: "action" });
    return pay;
  });

  // Buyer uploads transfer proof → "submitted", NOT paid until verified.
  route("POST", "/api/tx/:id/payments/:pid/proof", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).pay) throw new HttpError(403, "Hanya pembeli yang mengunggah bukti bayar");
    const pay = await col("payments").findOne({ id: ctx.params.pid, transaction_id: tx.id }, NO_ID);
    if (!pay) throw new HttpError(404, "Tagihan tidak ditemukan");
    if (pay.status === "verified") throw new HttpError(409, "Pembayaran ini sudah terverifikasi");
    if (pay.status === "cancelled") throw new HttpError(409, "Tagihan ini dibatalkan");
    // One way at a time: an open online payment must finish or expire first (no double payment).
    const openOrder = await col("payment_orders").findOne({ payment_id: pay.id, active_lock: true }, NO_ID);
    if (openOrder && new Date(openOrder.expires_at) > new Date()) {
      throw new HttpError(409, "Ada pembayaran online yang masih berjalan untuk tagihan ini. Selesaikan atau tunggu sampai kedaluwarsa.");
    }
    const file = await readPrivateFile(ctx);
    const doc = await storeDocument(ctx, tx, "bukti_bayar", file, `Bukti bayar ${pay.reference}`);
    const set = { status: "submitted", proof_doc_id: doc.id, paid_at_claimed: str(ctx.query.get("paid_at")).slice(0, 10), updated_at: nowIso(),
      history: [...(pay.history || []), { at: nowIso(), by: ctx.actor.name, action: "Bukti transfer diunggah, menunggu verifikasi" }] };
    await col("payments").updateOne({ id: pay.id }, { $set: set });
    await recalcPayments(tx);
    await addEvent(ctx, tx, { kind: "payment", to: "submitted", note: `Bukti transfer ${pay.reference} diunggah`, doc_ids: [doc.id] });
    await audit(ctx, "payment.proof_uploaded", "payments", pay.id, { status: pay.status }, { status: "submitted", proof_doc_id: doc.id });
    await notify([tx.developer_id, "admin"], { title: `Bukti bayar masuk ${tx.code}`, body: `${pay.description} ${formatPrice(pay.amount)} perlu diverifikasi.`, tx, kind: "action" });
    return { ok: true };
  });

  route("PATCH", "/api/tx/:id/payments/:pid", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).verify_payment) throw new HttpError(403, "Hanya developer atau admin yang memverifikasi");
    const pay = await col("payments").findOne({ id: ctx.params.pid, transaction_id: tx.id }, NO_ID);
    if (!pay) throw new HttpError(404, "Tagihan tidak ditemukan");
    const b = await readJson(ctx.req);
    const action = str(b.action);
    const reason = str(b.reason).trim().slice(0, 500);
    let set;
    if (action === "verify") {
      if (pay.status !== "submitted" && !(role === "admin" && reason)) throw new HttpError(409, "Belum ada bukti bayar untuk diverifikasi");
      set = { status: "verified", verified_by: ctx.actor.name, verified_at: nowIso(), receipt_number: `KW/${new Date().getFullYear()}/${hex(3).toUpperCase()}` };
    } else if (action === "reject") {
      if (!reason) throw new HttpError(400, "Tulis alasan penolakan");
      set = { status: "rejected", reject_reason: reason };
    } else if (action === "cancel") {
      if (pay.status === "verified") throw new HttpError(409, "Pembayaran terverifikasi tidak bisa dibatalkan");
      set = { status: "cancelled", reject_reason: reason };
    } else throw new HttpError(400, "Aksi tidak valid");
    set.updated_at = nowIso();
    set.history = [...(pay.history || []), { at: nowIso(), by: ctx.actor.name, action: { verify: "Diverifikasi", reject: "Ditolak", cancel: "Dibatalkan" }[action], reason }];
    await col("payments").updateOne({ id: pay.id }, { $set: set });
    // The proof file follows the payment decision, so it does not stay "waiting" after the payment is settled.
    if (pay.proof_doc_id && (action === "verify" || action === "reject")) {
      const proof = await col("documents").findOne({ id: pay.proof_doc_id, transaction_id: tx.id }, NO_ID);
      if (proof) await setDocStatus(ctx, tx, proof, action === "verify" ? "approved" : "rejected", action === "reject" ? reason : `Pembayaran ${pay.reference} diverifikasi`, { quiet: true });
    }
    if (action === "verify") await fin.invoiceEvent(pay.id, "paid", ctx.actor.name, "Transfer manual diverifikasi");
    if (action === "cancel") {
      await fin.invoiceEvent(pay.id, "cancelled", ctx.actor.name, reason || "Tagihan dibatalkan");
      // A cancelled bill cannot be paid online any more.
      await col("payment_orders").updateMany({ payment_id: pay.id, active_lock: true }, { $set: { status: "cancelled", active_lock: false, updated_at: nowIso() } });
    }
    if (action === "verify") {
      await col("payment_orders").updateMany({ payment_id: pay.id, active_lock: true }, { $set: { status: "cancelled", active_lock: false, updated_at: nowIso() } });
    }
    const sums = await recalcPayments(tx);
    if (action === "verify") await fin.evaluateCommission(ctx, { ...tx, ...sums });
    await addEvent(ctx, tx, { kind: "payment", to: set.status, note: `${pay.description} ${formatPrice(pay.amount)}: ${set.history.slice(-1)[0].action}${reason ? ` (${reason})` : ""}` });
    await audit(ctx, `payment.${action}`, "payments", pay.id, { status: pay.status }, { status: set.status, reason });
    await notify([tx.buyer_id, tx.agent_id], {
      title: `Pembayaran ${pay.reference} ${set.history.slice(-1)[0].action.toLowerCase()}`,
      body: action === "reject" ? reason : `Sisa tagihan ${formatPrice(sums.outstanding)}`, tx, kind: action === "verify" ? "success" : "warning",
    });
    return { ok: true, ...sums };
  });

  // Printable invoice (or receipt once verified), as an HTML page.
  route("GET", "/api/tx/:id/payments/:pid/invoice", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (role === "agent") throw new HttpError(403, "Invoice hanya untuk pembeli, developer, dan admin");
    const pay = await col("payments").findOne({ id: ctx.params.pid, transaction_id: tx.id }, NO_ID);
    if (!pay) throw new HttpError(404, "Tagihan tidak ditemukan");
    const dev = await col("developers").findOne({ user_id: tx.developer_id }, NO_ID) || {};
    const inv = await col("invoices").findOne({ payment_id: pay.id }, NO_ID);
    const receipt = pay.status === "verified";
    const row = (k, v) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`;
    const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${receipt ? "Kwitansi" : "Invoice"} ${esc(pay.invoice_number)}</title>
<style>body{font-family:Arial,sans-serif;color:#0D1650;max-width:720px;margin:32px auto;padding:0 20px}h1{margin:0;font-size:26px}
.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #1C3AC6;padding-bottom:16px}
table{width:100%;border-collapse:collapse;margin-top:18px}td{padding:9px 0;border-bottom:1px solid #e2e8f0;vertical-align:top}td:first-child{color:#64748b;width:42%}
.total{font-size:22px;font-weight:bold;color:#1C3AC6}.stamp{display:inline-block;margin-top:10px;padding:6px 14px;border-radius:99px;font-weight:bold;
background:${receipt ? "#dcfce7;color:#166534" : "#fef3c7;color:#92400e"}}.note{margin-top:26px;font-size:12px;color:#64748b;line-height:1.6}
@media print{button{display:none}}</style></head><body>
<div class="top"><div><h1>${receipt ? "KWITANSI" : "INVOICE"}</h1><div>${esc(receipt ? pay.receipt_number : pay.invoice_number)}</div>
<span class="stamp">${receipt ? "LUNAS / TERVERIFIKASI" : pay.status === "submitted" ? "MENUNGGU VERIFIKASI" : "BELUM DIBAYAR"}</span></div>
<div style="text-align:right"><b>Huniaja.com</b><br><small>Dicatat melalui platform Huniaja</small></div></div>
<table>${row("Transaksi", tx.code)}${row("Referensi pembayaran", pay.reference)}${row("Penjual (developer)", tx.developer_name)}
${row("Pembeli", tx.buyer_name)}${row("Properti", `${tx.project_name}, unit ${tx.unit_code}`)}${row("Keterangan", pay.description)}
${row("Jatuh tempo", pay.due_date || "-")}${receipt ? row("Diverifikasi", `${pay.verified_by}, ${new Date(pay.verified_at).toLocaleString("id-ID")}`) : ""}
${!receipt && dev.bank_account ? row("Transfer ke", `${dev.bank_name} ${dev.bank_account} a.n. ${dev.bank_holder}`) : ""}
${pay.gateway_order_id ? row("Dibayar lewat", `Midtrans (${pay.payment_type || "online"}), order ${pay.gateway_order_id}`) : ""}
${pay.refunded_amount ? row("Dikembalikan (refund)", formatPrice(pay.refunded_amount)) : ""}
${inv && inv.status === "cancelled" ? row("Status invoice", "DIBATALKAN") : ""}
<tr><td>Jumlah</td><td class="total">${esc(formatPrice(pay.amount))}</td></tr></table>
<p class="note">${pay.gateway_order_id ? "Pembayaran diproses oleh Midtrans dan dikonfirmasi otomatis lewat notifikasi resmi Midtrans." : "Pembayaran dilakukan langsung ke rekening developer."} Huniaja tidak menyimpan atau menahan dana. Status "lunas" hanya berlaku setelah pembayaran diverifikasi, bukan saat bukti transfer diunggah.</p>
<button onclick="window.print()" style="margin-top:16px;padding:10px 22px;border-radius:99px;border:0;background:#1C3AC6;color:#fff;font-weight:bold">Cetak / simpan PDF</button>
</body></html>`;
    await audit(ctx, "invoice.viewed", "payments", pay.id);
    return { raw: Buffer.from(html, "utf8"), headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } };
  });

  // =========================================================================
  // Documents (private, versioned)
  // =========================================================================
  // Buyers upload their own papers and what the bank gives them; agents never see or upload personal papers;
  // developer-side papers (legal checks, AJB, unit photos) come from the developer or admin.
  function mayUpload(role, category) {
    const c = DOC_CATEGORIES[category];
    if (!c) return false;
    if (role === "admin" || role === "developer") return true;
    if (c.staff) return false;
    if (role === "buyer") return c.personal || ["bukti_bayar", "booking_form", "surat_pemesanan", "sp3k", "bast", "lainnya"].includes(category);
    if (role === "agent") return !c.personal;
    return false;
  }
  const canSeeDoc = (role, doc) => !(role === "agent" && (DOC_CATEGORIES[doc.category] || {}).personal);

  // Who opened which file and when (document_access_logs), next to the general audit log.
  async function logDocAccess(ctx, doc, action, version, extra = {}) {
    const a = ctx.actor || {};
    await col("document_access_logs").insertOne({
      id: uuid(), document_id: doc.id, transaction_id: doc.transaction_id, version: version || doc.current_version || 1, action,
      actor_id: a.id || "", actor_name: a.name || a.email || "", actor_role: a.role || a.kind || "", ip: ipOf(ctx.req), at: nowIso(), ...extra,
    });
  }

  async function storeDocument(ctx, tx, category, file, note, opts = {}) {
    const cat = DOC_CATEGORIES[category] || {};
    if (cat.images && !file.contentType.startsWith("image/")) throw new HttpError(400, "Jenis dokumen ini hanya menerima foto (JPG, PNG, WebP)");
    const path = `private/tx/${tx.id}/${hex(12)}`;
    const hash = sha256(file.data);
    await col("private_blobs").insertOne({ path, ...sealBlob(file.data), content_type: file.contentType, size: file.data.length, sha256: hash, transaction_id: tx.id, created_at: nowIso() });
    // One document per category (except multi-file ones); a new upload adds a version and goes back to review.
    let doc = opts.document_id ? await col("documents").findOne({ id: opts.document_id, transaction_id: tx.id, is_deleted: { $ne: true } }, NO_ID)
      : cat.multi || opts.separate ? null : await col("documents").findOne({ transaction_id: tx.id, category, is_deleted: { $ne: true } }, NO_ID);
    const version = doc ? (doc.current_version || 1) + 1 : 1;
    const expires = opts.expires_at ? new Date(opts.expires_at) : null;
    const expires_at = expires && !isNaN(expires) ? expires.toISOString() : "";
    const title = str(opts.title).trim().slice(0, 150) || cat.label || category;
    if (!doc) {
      doc = {
        id: "doc_" + hex(6), transaction_id: tx.id, category, group: cat.group || "lain", title,
        current_version: 1, status: "uploaded", reject_reason: "", filename: file.filename, content_type: file.contentType, size: file.data.length,
        sha256: hash, expires_at, uploaded_by: ctx.actor.name, uploaded_by_id: ctx.actor.id, uploaded_by_role: ctx.actor.role || "admin",
        note: str(note).slice(0, 500), created_at: nowIso(), updated_at: nowIso(),
      };
      await col("documents").insertOne({ ...doc });
    } else {
      const set = {
        current_version: version, status: "uploaded", reject_reason: "", filename: file.filename, content_type: file.contentType,
        size: file.data.length, sha256: hash, uploaded_by: ctx.actor.name, uploaded_by_id: ctx.actor.id, uploaded_by_role: ctx.actor.role || "admin",
        note: str(note).slice(0, 500), updated_at: nowIso(), ...(expires_at ? { expires_at } : {}),
      };
      await col("documents").updateOne({ id: doc.id }, { $set: set });
      doc = { ...doc, ...set };
    }
    await col("document_versions").insertOne({
      id: uuid(), document_id: doc.id, transaction_id: tx.id, version, path, filename: file.filename, content_type: file.contentType,
      size: file.data.length, sha256: hash, encrypted: !!encKey, uploaded_by: ctx.actor.name, uploaded_by_id: ctx.actor.id,
      uploaded_by_role: ctx.actor.role || "admin", note: str(note).slice(0, 500), at: nowIso(),
    });
    await logDocAccess(ctx, doc, "upload", version);
    await audit(ctx, "document.uploaded", "documents", doc.id, null, { category, version, filename: file.filename, size: file.data.length, sha256: hash });
    return { ...doc, current_version: version };
  }

  // Every status change keeps who did it and why (document_approvals).
  const DOC_NEEDS_REASON = ["rejected", "revision_required", "expired"];
  async function setDocStatus(ctx, tx, doc, to, reason, { quiet = false } = {}) {
    // Expiry is computed on read, so compare against the stored status when marking it expired.
    const from = to === "expired" ? (doc.status === "verified" ? "approved" : doc.status) : docStatus(doc);
    if (!DOC_STATUS[to] || to === "not_uploaded") throw new HttpError(400, "Status dokumen tidak valid");
    if (from === to) throw new HttpError(409, `Dokumen sudah berstatus ${DOC_STATUS[to].toLowerCase()}`);
    if ((DOC_NEEDS_REASON.includes(to) || from === "approved") && !reason) throw new HttpError(400, "Tulis alasannya");
    const set = {
      status: to, reject_reason: ["rejected", "revision_required"].includes(to) ? reason : "", checked_by: ctx.actor.name,
      checked_by_role: ctx.actor.role || ctx.actor.kind || "", checked_at: nowIso(), updated_at: nowIso(),
    };
    await col("documents").updateOne({ id: doc.id }, { $set: set });
    await col("document_approvals").insertOne({
      id: uuid(), document_id: doc.id, transaction_id: tx.id, version: doc.current_version || 1, from, to, reason: str(reason).slice(0, 500),
      actor_id: ctx.actor.id || "", actor_name: ctx.actor.name || ctx.actor.email || "", actor_role: ctx.actor.role || ctx.actor.kind || "", at: nowIso(),
    });
    await audit(ctx, `document.${to}`, "documents", doc.id, { status: from }, set);
    if (!quiet) {
      await addEvent(ctx, tx, { kind: "document", from, to, note: `${doc.title}: ${DOC_STATUS[to].toLowerCase()}${reason ? ` (${reason})` : ""}`, doc_ids: [doc.id] });
      await notify([doc.uploaded_by_id].filter((x) => x && x !== ctx.actor.id && !x.startsWith("admin:")), {
        title: `Dokumen ${doc.title}: ${DOC_STATUS[to].toLowerCase()}`, body: reason, tx, kind: to === "approved" ? "success" : ["rejected", "revision_required", "expired"].includes(to) ? "warning" : "info",
      });
    }
    return { ...doc, ...set };
  }

  // Approved papers whose validity date has passed are marked expired (by the system, with the reason).
  async function expireDocs(tx) {
    const now = nowIso();
    const due = await col("documents").find({ transaction_id: tx.id, status: { $in: ["approved", "verified"] }, expires_at: { $gt: "", $lt: now }, is_deleted: { $ne: true } }, NO_ID).toArray();
    for (const d of due) await setDocStatus(systemCtx(), tx, d, "expired", "Masa berlaku dokumen habis", { quiet: true });
  }

  async function hasPrivacyConsent(userId, txId) {
    return !!(await col("privacy_consents").findOne({ user_id: userId, transaction_id: txId, withdrawn_at: { $in: [null, ""] } }, NO_ID));
  }

  route("POST", "/api/tx/:id/documents", async (ctx) => {
    const { a, tx, role } = await loadTx(ctx, ctx.params.id);
    const category = str(ctx.query.get("category"));
    if (!permissions(role, tx).upload_doc || !mayUpload(role, category)) throw new HttpError(403, "Anda tidak bisa mengunggah dokumen jenis ini");
    // Buyers agree to the privacy notice before handing over identity and income papers.
    if (role === "buyer" && (DOC_CATEGORIES[category] || {}).personal && !(await hasPrivacyConsent(a.id, tx.id))) {
      throw new HttpError(428, "Setujui pemberitahuan privasi dulu sebelum mengunggah dokumen pribadi");
    }
    limiter.hit("docup:" + a.id, 120, 3600 * 1000);
    const file = await readPrivateFile(ctx);
    const doc = await storeDocument(ctx, tx, category, file, ctx.query.get("note"), { expires_at: ctx.query.get("expires_at"), title: ctx.query.get("title") });
    await addEvent(ctx, tx, { kind: "document", to: "uploaded", note: `${doc.title} versi ${doc.current_version} diunggah`, doc_ids: [doc.id] });
    const recips = txParties(tx).filter((x) => x !== ctx.actor.id && !(x === tx.agent_id && (DOC_CATEGORIES[category] || {}).personal));
    await notify(recips, { title: `Dokumen diunggah: ${doc.title}`, body: tx.code, tx });
    return doc;
  });

  route("GET", "/api/tx/:id/documents/:did/versions", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    const doc = await col("documents").findOne({ id: ctx.params.did, transaction_id: tx.id }, NO_ID);
    if (!doc || !canSeeDoc(role, doc)) throw new HttpError(404, "Dokumen tidak ditemukan");
    const versions = await col("document_versions").find({ document_id: doc.id }, NO_ID).sort({ version: -1 }).toArray();
    const approvals = await col("document_approvals").find({ document_id: doc.id }, NO_ID).sort({ at: -1 }).limit(100).toArray();
    const access = role === "agent" ? [] : await col("document_access_logs").find({ document_id: doc.id }, NO_ID).sort({ at: -1 }).limit(100).toArray();
    return {
      versions: versions.map((v) => ({ ...v, path: undefined })),
      approvals: approvals.map((x) => ({ ...x, from_label: DOC_STATUS[x.from] || x.from, to_label: DOC_STATUS[x.to] || x.to })),
      access: access.map((l) => ({ at: l.at, action: l.action, by: l.actor_name, role: l.actor_role, version: l.version })),
    };
  });

  route("GET", "/api/tx/:id/documents/:did/download", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    const doc = await col("documents").findOne({ id: ctx.params.did, transaction_id: tx.id }, NO_ID);
    if (!doc || !canSeeDoc(role, doc) || doc.retention_deleted) throw new HttpError(404, "Dokumen tidak ditemukan");
    const v = int(ctx.query.get("v"), doc.current_version);
    const ver = await col("document_versions").findOne({ document_id: doc.id, version: v }, NO_ID);
    if (!ver) throw new HttpError(404, "Versi tidak ditemukan");
    await logDocAccess(ctx, doc, "download", v);
    await audit(ctx, "document.downloaded", "documents", doc.id, null, { version: v });
    return sendBlob(ver.path, ver.filename);
  });

  // Review: under review, approve, reject, ask for a revision, mark expired, or set how long it stays valid.
  route("PATCH", "/api/tx/:id/documents/:did", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).verify_doc) throw new HttpError(403, "Hanya developer atau admin yang memeriksa dokumen");
    const doc = await col("documents").findOne({ id: ctx.params.did, transaction_id: tx.id }, NO_ID);
    if (!doc) throw new HttpError(404, "Dokumen tidak ditemukan");
    const b = await readJson(ctx.req);
    const reason = str(b.reason).trim().slice(0, 500);
    const action = { verify: "approve" }[b.action] || str(b.action);
    if (action === "set_expiry") {
      const d = b.expires_at ? new Date(str(b.expires_at)) : null;
      if (d && isNaN(d)) throw new HttpError(400, "Tanggal berlaku tidak valid");
      const set = { expires_at: d ? d.toISOString() : "", updated_at: nowIso() };
      await col("documents").updateOne({ id: doc.id }, { $set: set });
      await audit(ctx, "document.expiry_set", "documents", doc.id, { expires_at: doc.expires_at || "" }, set);
      return { ok: true, ...set };
    }
    const to = { review: "under_review", approve: "approved", reject: "rejected", revision: "revision_required", expire: "expired" }[action];
    if (!to) throw new HttpError(400, "Aksi tidak valid");
    const out = await setDocStatus(ctx, tx, doc, to, reason);
    return { ok: true, status: out.status };
  });

  // =========================================================================
  // Appointments (survey, akad, serah terima)
  // =========================================================================
  const APPT_KINDS = { survey: "Survei lokasi", akad: "Akad", handover: "Serah terima", notary: "Pertemuan notaris", other: "Lainnya" };
  // Akad statuses (Phase 5). Older records used "done" for completed.
  const APPT_STATUS = { scheduled: "Terjadwal", rescheduled: "Dijadwal ulang", confirmed: "Dikonfirmasi", completed: "Selesai", cancelled: "Dibatalkan" };
  const apptStatus = (s) => (s === "done" ? "completed" : s);
  const jkt = (iso) => new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });
  const cleanDocList = (list) => strList(list).filter((k) => DOC_CATEGORIES[k]).slice(0, 20);
  // Everyone in the deal confirms they will attend; bank and notary attendance is recorded by the developer.
  function attendeesFor(tx) {
    return [["buyer", tx.buyer_id, tx.buyer_name], ["developer", tx.developer_id, tx.developer_name], ["agent", tx.agent_id, ""]]
      .filter(([, id]) => id)
      .map(([role, user_id, name]) => ({ role, user_id, name: name || "", status: "pending", at: "", note: "" }));
  }
  const publicAppt = (ap) => ({ ...ap, status: apptStatus(ap.status), status_label: APPT_STATUS[apptStatus(ap.status)] || ap.status,
    required_docs_labels: (ap.required_docs || []).map((k) => (DOC_CATEGORIES[k] || {}).label || k) });
  const CONTRACT_ORDER = SUB_STATUS.contract_status;
  // Sub-statuses only move forward from schedule events, so an akad booking never undoes a signed AJB.
  async function advanceSub(txId, field, value) {
    const tx = await col("transactions").findOne({ id: txId }, NO_ID);
    const order = SUB_STATUS[field];
    if (!tx || order.indexOf(value) <= order.indexOf(tx[field])) return false;
    await col("transactions").updateOne({ id: txId }, { $set: { [field]: value, updated_at: nowIso() } });
    return true;
  }

  route("POST", "/api/tx/:id/appointments", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).schedule) throw new HttpError(403, "Hanya developer atau admin yang membuat jadwal");
    const b = await readJson(ctx.req);
    if (!APPT_KINDS[b.kind]) throw new HttpError(400, "Jenis jadwal tidak valid");
    const at = new Date(str(b.at));
    if (isNaN(at)) throw new HttpError(400, "Tanggal dan jam tidak valid");
    const ap = {
      id: "apt_" + hex(6), transaction_id: tx.id, kind: b.kind, kind_label: APPT_KINDS[b.kind], at: at.toISOString(),
      place: str(b.place).trim().slice(0, 300), notary: str(b.notary).trim().slice(0, 150), bank: str(b.bank).trim().slice(0, 100),
      note: str(b.note).trim().slice(0, 500), required_docs: cleanDocList(b.required_docs), attendees: attendeesFor(tx),
      evidence_doc_ids: [], evidence_note: "", status: "scheduled", history: [{ at: nowIso(), by: ctx.actor.name, status: "scheduled", note: jkt(at) }],
      created_by: ctx.actor.name, created_at: nowIso(), updated_at: nowIso(),
    };
    await col("appointments").insertOne({ ...ap });
    if (b.kind === "akad") {
      await col("transactions").updateOne({ id: tx.id }, { $set: { akad_at: ap.at } });
      await advanceSub(tx.id, "contract_status", "akad_scheduled");
    }
    if (b.kind === "handover") {
      await col("transactions").updateOne({ id: tx.id }, { $set: { handover_at: ap.at } });
      await advanceSub(tx.id, "handover_status", "scheduled");
    }
    await addEvent(ctx, tx, { kind: "appointment", to: "scheduled", note: `${ap.kind_label}: ${jkt(ap.at)} ${ap.place}` });
    await audit(ctx, "appointment.created", "appointments", ap.id, null, ap);
    await notify(txParties(tx).filter((x) => x !== ctx.actor.id), { title: `Jadwal ${ap.kind_label.toLowerCase()} ditentukan`, body: `${jkt(ap.at)}, ${ap.place}. Mohon konfirmasi kehadiran.`, tx, kind: "action" });
    return publicAppt(ap);
  });

  route("PATCH", "/api/tx/:id/appointments/:aid", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).schedule) throw new HttpError(403, "Hanya developer atau admin yang mengubah jadwal");
    const ap = await col("appointments").findOne({ id: ctx.params.aid, transaction_id: tx.id }, NO_ID);
    if (!ap) throw new HttpError(404, "Jadwal tidak ditemukan");
    const cur = apptStatus(ap.status);
    if (["completed", "cancelled"].includes(cur)) throw new HttpError(409, "Jadwal ini sudah selesai atau dibatalkan");
    const b = await readJson(ctx.req);
    const reason = str(b.reason || b.note).trim().slice(0, 500);
    const set = { updated_at: nowIso() };
    let to = b.status !== undefined ? apptStatus(str(b.status)) : "";
    if (to && !APPT_STATUS[to]) throw new HttpError(400, "Status jadwal tidak valid");
    const newAt = b.at !== undefined && b.at !== "" ? new Date(str(b.at)) : null;
    if (newAt && isNaN(newAt)) throw new HttpError(400, "Tanggal tidak valid");
    if (newAt && newAt.toISOString() !== ap.at) {
      set.at = newAt.toISOString();
      if (!to || to === "scheduled") to = "rescheduled";
      // A new time needs everyone to confirm again.
      set.attendees = (ap.attendees || []).map((x) => ({ ...x, status: "pending", at: "", note: "" }));
    }
    if (to === "rescheduled" && !set.at) throw new HttpError(400, "Pilih tanggal dan jam baru");
    if (to === "cancelled" && !reason) throw new HttpError(400, "Tulis alasan pembatalan");
    if (to === "completed") {
      const evidence = await txDocIds(tx, b.evidence_doc_ids);
      if (ap.kind === "akad" && !evidence.length && !reason) throw new HttpError(400, "Lampirkan bukti akad (dokumen) atau tulis catatan pelaksanaannya");
      set.evidence_doc_ids = [...(ap.evidence_doc_ids || []), ...evidence];
      set.evidence_note = reason || ap.evidence_note || "";
      set.completed_at = nowIso();
    }
    if (b.place !== undefined) set.place = str(b.place).trim().slice(0, 300);
    if (b.notary !== undefined) set.notary = str(b.notary).trim().slice(0, 150);
    if (b.bank !== undefined) set.bank = str(b.bank).trim().slice(0, 100);
    if (b.required_docs !== undefined) set.required_docs = cleanDocList(b.required_docs);
    if (b.note !== undefined && !to) set.note = str(b.note).trim().slice(0, 500);
    if (to) set.status = to;
    set.history = [...(ap.history || []), { at: nowIso(), by: ctx.actor.name, status: to || cur, note: reason || (set.at ? jkt(set.at) : "diubah") }];
    await col("appointments").updateOne({ id: ap.id }, { $set: set });
    if (ap.kind === "akad" && to === "completed") await advanceSub(tx.id, "contract_status", "akad_done");
    if (ap.kind === "akad" && set.at) await col("transactions").updateOne({ id: tx.id }, { $set: { akad_at: set.at } });
    if (ap.kind === "handover" && set.at) await col("transactions").updateOne({ id: tx.id }, { $set: { handover_at: set.at } });
    const word = { rescheduled: `dijadwal ulang ke ${set.at ? jkt(set.at) : ""}`, confirmed: "dikonfirmasi", completed: "selesai", cancelled: `dibatalkan (${reason})`, scheduled: "dijadwalkan" }[to] || "diubah";
    await addEvent(ctx, tx, { kind: "appointment", from: cur, to: to || cur, note: `${ap.kind_label} ${word}`, doc_ids: set.evidence_doc_ids || [] });
    await audit(ctx, "appointment.updated", "appointments", ap.id, ap, set);
    await notify(txParties(tx).filter((x) => x !== ctx.actor.id), { title: `Jadwal ${ap.kind_label.toLowerCase()} ${word}`, tx, kind: set.at ? "action" : "info" });
    return publicAppt({ ...ap, ...set });
  });

  // Each party confirms (or declines) their own attendance; staff also record the bank and notary.
  route("POST", "/api/tx/:id/appointments/:aid/attendance", async (ctx) => {
    const { a, tx, role } = await loadTx(ctx, ctx.params.id);
    const ap = await col("appointments").findOne({ id: ctx.params.aid, transaction_id: tx.id }, NO_ID);
    if (!ap) throw new HttpError(404, "Jadwal tidak ditemukan");
    if (["completed", "cancelled"].includes(apptStatus(ap.status))) throw new HttpError(409, "Jadwal ini sudah selesai atau dibatalkan");
    const b = await readJson(ctx.req);
    if (!["confirmed", "declined"].includes(b.status)) throw new HttpError(400, "Pilih hadir atau tidak bisa hadir");
    const note = str(b.note).trim().slice(0, 300);
    if (b.status === "declined" && !note) throw new HttpError(400, "Tulis alasannya, misalnya usul jadwal lain");
    let attendees = [...(ap.attendees || [])];
    const extra = ["bank", "notary"].includes(b.party) ? b.party : "";
    if (extra) {
      if (!(role === "admin" || role === "developer")) throw new HttpError(403, "Kehadiran bank/notaris dicatat developer atau admin");
      const name = extra === "bank" ? ap.bank || "Bank" : ap.notary || "Notaris/PPAT";
      attendees = attendees.filter((x) => x.role !== extra);
      attendees.push({ role: extra, user_id: "", name, status: b.status, at: nowIso(), note, recorded_by: ctx.actor.name });
    } else {
      const i = attendees.findIndex((x) => x.user_id === a.id);
      if (i < 0) throw new HttpError(403, "Anda tidak terdaftar sebagai peserta jadwal ini");
      attendees[i] = { ...attendees[i], status: b.status, at: nowIso(), note };
    }
    const set = { attendees, updated_at: nowIso() };
    const cur = apptStatus(ap.status);
    // Everyone confirmed: the appointment itself is confirmed.
    const parties = attendees.filter((x) => x.user_id);
    if (["scheduled", "rescheduled"].includes(cur) && parties.length && parties.every((x) => x.status === "confirmed")) {
      set.status = "confirmed";
      set.history = [...(ap.history || []), { at: nowIso(), by: "Sistem Huniaja", status: "confirmed", note: "Semua pihak mengonfirmasi hadir" }];
    }
    await col("appointments").updateOne({ id: ap.id }, { $set: set });
    const who = extra ? attendees[attendees.length - 1].name : ROLE_NAME[role] || role;
    await addEvent(ctx, tx, { kind: "appointment", to: set.status || cur, note: `${ap.kind_label}: ${who} ${b.status === "confirmed" ? "mengonfirmasi hadir" : `tidak bisa hadir (${note})`}` });
    await audit(ctx, "appointment.attendance", "appointments", ap.id, null, { party: extra || role, status: b.status });
    await notify(txParties(tx).filter((x) => x !== ctx.actor.id), { title: `${ap.kind_label}: ${who} ${b.status === "confirmed" ? "akan hadir" : "tidak bisa hadir"}`, body: note, tx, kind: b.status === "confirmed" ? "info" : "warning" });
    return publicAppt({ ...ap, ...set });
  });
  // Evidence must be documents of this same transaction.
  async function txDocIds(tx, list) {
    const ids = strList(list).filter((x) => /^doc_[0-9a-f]+$/.test(x)).slice(0, 10);
    if (!ids.length) return [];
    const found = await col("documents").find({ id: { $in: ids }, transaction_id: tx.id, is_deleted: { $ne: true } }, { projection: { _id: 0, id: 1 } }).toArray();
    if (found.length !== ids.length) throw new HttpError(400, "Ada lampiran yang bukan dokumen transaksi ini");
    return ids;
  }

  // =========================================================================
  // Commissions
  // =========================================================================
  route("GET", "/api/commissions", async (ctx) => {
    const a = await actor(ctx);
    let query;
    if (isAdmin(a)) query = {};
    else if (a.role === "agent") query = { agent_id: a.id };
    else if (a.role === "developer") query = { developer_id: a.id };
    else throw new HttpError(403, "Akun Anda tidak punya akses ke fitur ini");
    const list = await col("commissions").find(query, NO_ID).sort({ created_at: -1 }).limit(1000).toArray();
    const names = await userNames(list.map((c) => c.agent_id));
    return list.map((c) => ({ ...c, agent_name: (names.get(c.agent_id) || {}).name || "", status_label: fin.COMMISSION_STATUS[c.status] || c.status,
      trigger_label: COMMISSION_TRIGGERS[c.trigger] || (c.trigger ? c.trigger : "Booking dikonfirmasi"), paid_amount: c.paid_amount || (c.status === "paid" ? c.amount : 0) }));
  });

  route("PATCH", "/api/commissions/:id", async (ctx) => {
    const a = await actor(ctx);
    const com = await col("commissions").findOne({ id: ctx.params.id }, NO_ID);
    if (!com) throw new HttpError(404, "Komisi tidak ditemukan");
    if (!isAdmin(a) && !(a.role === "developer" && com.developer_id === a.id)) throw new HttpError(403, "Hanya developer pemberi komisi atau admin");
    const b = await readJson(ctx.req);
    const reason = str(b.reason).trim().slice(0, 500);
    const set = { updated_at: nowIso() };
    let action;
    if (b.action === "set_amount") {
      if (["paid", "partially_paid", "cancelled"].includes(com.status)) throw new HttpError(409, "Komisi sudah (sebagian) dibayar atau dibatalkan");
      if (!reason) throw new HttpError(400, "Perubahan nominal komisi wajib disertai alasan");
      set.amount = Math.max(0, Math.round(num(b.amount)));
      action = `Nominal diubah dari ${formatPrice(com.amount)} ke ${formatPrice(set.amount)}`;
    } else if (b.action === "approve") {
      // Commissions made under an agreement are approved once the agreed trigger happened.
      // Older ones (made before agreements existed) keep the previous rule.
      const legacy = com.status === "potential" && !com.trigger;
      if (com.status === "potential" && !legacy) throw new HttpError(409, "Syarat komisi belum terpenuhi. Komisi bisa disetujui setelah syaratnya tercapai.");
      if (com.status !== "eligible" && !legacy) throw new HttpError(409, "Hanya komisi yang berhak dibayar yang bisa disetujui");
      if (await fin.partnerCommission(com.transaction_id)) throw new HttpError(409, fin.PARTNER_TAKEN_MSG);
      set.status = "approved";
      set.approved_at = nowIso();
      set.approved_by = a.name || a.email;
      action = "Komisi disetujui";
    } else if (b.action === "pay") {
      // Records one payout for the remaining amount (shortcut for the full payment).
      const res = await fin.addPayout({ ...ctx, actor: { ...(ctx.actor || {}), name: a.name, email: a.email, id: a.id } }, com, {
        amount: com.amount - (com.paid_amount || 0), paid_at: str(b.paid_at), method: str(b.method || "transfer"), reference: str(b.reference), note: reason,
      });
      return { ok: true, ...res };
    } else if (b.action === "cancel") {
      if (com.status === "paid" || com.status === "partially_paid") throw new HttpError(409, "Komisi sudah (sebagian) dibayar");
      if (!reason) throw new HttpError(400, "Tulis alasan pembatalan");
      set.status = "cancelled";
      action = "Komisi dibatalkan";
    } else throw new HttpError(400, "Aksi tidak valid");
    set.history = [...(com.history || []), { at: nowIso(), by: a.name || a.email, action, reason, amount: set.amount !== undefined ? set.amount : com.amount }];
    await col("commissions").updateOne({ id: com.id }, { $set: set });
    await audit(ctx, `commission.${b.action}`, "commissions", com.id, { status: com.status, amount: com.amount }, set);
    await notify([com.agent_id, com.developer_id].filter((x) => x !== a.id), { title: `Komisi ${com.transaction_code}: ${action}`, body: reason, link: "/dashboard?menu=komisi" });
    return { ok: true };
  });

  route("POST", "/api/commissions/:id/proof", async (ctx) => {
    const a = await actor(ctx);
    const com = await col("commissions").findOne({ id: ctx.params.id }, NO_ID);
    if (!com) throw new HttpError(404, "Komisi tidak ditemukan");
    if (!isAdmin(a) && !(a.role === "developer" && com.developer_id === a.id)) throw new HttpError(403, "Hanya developer pemberi komisi atau admin");
    const file = await readPrivateFile(ctx);
    const path = `private/commission/${com.id}/${hex(12)}`;
    await col("private_blobs").insertOne({ path, data: file.data, content_type: file.contentType, size: file.data.length, created_at: nowIso() });
    await col("commissions").updateOne({ id: com.id }, { $set: { proof: { path, filename: file.filename, at: nowIso() }, updated_at: nowIso() } });
    await audit(ctx, "commission.proof_uploaded", "commissions", com.id, null, { filename: file.filename });
    return { ok: true };
  });

  route("GET", "/api/commissions/:id/proof", async (ctx) => {
    const a = await actor(ctx);
    const com = await col("commissions").findOne({ id: ctx.params.id }, NO_ID);
    if (!com || !com.proof) throw new HttpError(404, "Bukti tidak ditemukan");
    if (!isAdmin(a) && com.agent_id !== a.id && com.developer_id !== a.id) throw new HttpError(403, "Tidak boleh membuka bukti ini");
    await audit(ctx, "commission.proof_viewed", "commissions", com.id);
    return sendBlob(com.proof.path, com.proof.filename);
  });

  // =========================================================================
  // Notifications
  // =========================================================================
  const notifOwner = (a) => (isAdmin(a) ? "admin" : a.id);

  route("GET", "/api/notifications", async (ctx) => {
    const a = await actor(ctx);
    const list = await col("notifications").find({ user_id: notifOwner(a) }, NO_ID).sort({ at: -1 }).limit(100).toArray();
    return { unread: list.filter((n) => !n.read).length, items: list };
  });

  route("POST", "/api/notifications/read", async (ctx) => {
    const a = await actor(ctx);
    const b = await readJson(ctx.req);
    const owner = notifOwner(a);
    if (Array.isArray(b.ids)) {
      for (const id of b.ids.slice(0, 200)) await col("notifications").updateOne({ id: str(id), user_id: owner }, { $set: { read: true } });
    } else {
      await col("notifications").updateMany({ user_id: owner, read: false }, { $set: { read: true } });
    }
    return { ok: true };
  });

  // =========================================================================
  // Chat per transaction
  // =========================================================================
  function channelAllowed(role, channel, tx) {
    return permissions(role, tx).channels.some((c) => c.key === channel);
  }

  route("GET", "/api/tx/:id/messages", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    const channel = str(ctx.query.get("channel"), "all");
    if (!channelAllowed(role, channel, tx)) throw new HttpError(403, "Anda tidak ada di percakapan ini");
    return col("messages").find({ transaction_id: tx.id, channel }, NO_ID).sort({ at: 1 }).limit(500).toArray();
  });

  route("POST", "/api/tx/:id/messages", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    limiter.hit("msg:" + ctx.actor.id, 120, 3600 * 1000);
    const b = await readJson(ctx.req);
    const channel = str(b.channel, "all");
    if (!channelAllowed(role, channel, tx)) throw new HttpError(403, "Anda tidak ada di percakapan ini");
    const body = str(b.body).trim().slice(0, 4000);
    const docId = str(b.document_id);
    if (!body && !docId) throw new HttpError(400, "Pesan kosong");
    if (docId) {
      const d = await col("documents").findOne({ id: docId, transaction_id: tx.id }, NO_ID);
      if (!d) throw new HttpError(404, "Lampiran tidak ditemukan");
    }
    const msg = { id: uuid(), transaction_id: tx.id, channel, body, document_id: docId, sender_id: ctx.actor.id, sender_name: ctx.actor.name, sender_role: role, at: new Date() };
    await col("messages").insertOne({ ...msg });
    const allowedRoles = role === "admin" && channel !== "support" ? CHANNELS[channel].roles : CHANNELS[channel].roles;
    const recips = [];
    if (allowedRoles.includes("buyer")) recips.push(tx.buyer_id);
    if (allowedRoles.includes("agent")) recips.push(tx.agent_id);
    if (allowedRoles.includes("developer")) recips.push(tx.developer_id);
    if (channel === "support" && role !== "admin") recips.push("admin");
    await notify(recips.filter((x) => x && x !== ctx.actor.id), {
      title: `Pesan baru ${tx.code} (${CHANNELS[channel].label})`, body: `${ctx.actor.name}: ${body.slice(0, 120)}`,
      tx, link: `/dashboard?menu=transaksi&tx=${tx.id}&tab=chat`, kind: "message", sender: ctx.actor.name,
    });
    return msg;
  });

  // =========================================================================
  // Complaints (pusat bantuan)
  // =========================================================================
  route("POST", "/api/complaints", async (ctx) => {
    const a = await requireUser(ctx);
    limiter.hit("complaint:" + a.id, 10, 3600 * 1000);
    const b = await readJson(ctx.req);
    const subject = str(b.subject).trim().slice(0, 150);
    const body = str(b.body).trim().slice(0, 4000);
    if (subject.length < 3 || body.length < 5) throw new HttpError(400, "Isi judul dan uraian pengaduan");
    let txCode = "";
    if (b.transaction_id) {
      const tx = await col("transactions").findOne({ id: str(b.transaction_id) }, NO_ID);
      if (!tx || !partyRole(a, tx)) throw new HttpError(404, "Transaksi tidak ditemukan");
      txCode = tx.code;
    }
    const c = {
      id: "cmp_" + hex(6), user_id: a.id, user_name: a.name, user_role: a.role, transaction_id: str(b.transaction_id), transaction_code: txCode,
      category: str(b.category, "lainnya").slice(0, 40), subject, body, status: "open", replies: [], created_at: nowIso(), updated_at: nowIso(),
    };
    await col("complaints").insertOne({ ...c });
    await audit(ctx, "complaint.created", "complaints", c.id, null, c);
    await notify(["admin"], { title: `Pengaduan baru: ${subject}`, body: `${a.name} (${a.role})`, link: "/admin/dashboard?menu=complaints", kind: "action" });
    return c;
  });

  route("GET", "/api/complaints", async (ctx) => {
    const a = await actor(ctx);
    const query = isAdmin(a) ? {} : { user_id: a.id };
    if (ctx.query.get("status")) query.status = ctx.query.get("status");
    return col("complaints").find(query, NO_ID).sort({ updated_at: -1 }).limit(500).toArray();
  });

  route("POST", "/api/complaints/:id/replies", async (ctx) => {
    const a = await actor(ctx);
    const c = await col("complaints").findOne({ id: ctx.params.id }, NO_ID);
    if (!c || (!isAdmin(a) && c.user_id !== a.id)) throw new HttpError(404, "Pengaduan tidak ditemukan");
    const b = await readJson(ctx.req);
    const body = str(b.body).trim().slice(0, 4000);
    if (!body) throw new HttpError(400, "Balasan kosong");
    const reply = { at: nowIso(), by: isAdmin(a) ? "Tim Huniaja" : a.name, from_admin: isAdmin(a), body };
    const set = { replies: [...(c.replies || []), reply], updated_at: nowIso() };
    if (isAdmin(a) && c.status === "open") set.status = "in_progress";
    await col("complaints").updateOne({ id: c.id }, { $set: set });
    await audit(ctx, "complaint.replied", "complaints", c.id, null, reply);
    await notify([isAdmin(a) ? c.user_id : "admin"], { title: `Balasan pengaduan: ${c.subject}`, body: body.slice(0, 140), link: isAdmin(a) ? "/dashboard?menu=bantuan" : "/admin/dashboard?menu=complaints" });
    return { ok: true };
  });

  route("PATCH", "/api/complaints/:id", async (ctx) => {
    await requireAdmin(ctx);
    const c = await col("complaints").findOne({ id: ctx.params.id }, NO_ID);
    if (!c) throw new HttpError(404, "Pengaduan tidak ditemukan");
    const b = await readJson(ctx.req);
    if (!["open", "in_progress", "resolved", "closed"].includes(b.status)) throw new HttpError(400, "Status tidak valid");
    await col("complaints").updateOne({ id: c.id }, { $set: { status: b.status, updated_at: nowIso() } });
    await audit(ctx, "complaint.status_changed", "complaints", c.id, { status: c.status }, { status: b.status });
    await notify([c.user_id], { title: `Pengaduan "${c.subject}" ${({ resolved: "selesai", closed: "ditutup", in_progress: "sedang ditangani", open: "dibuka kembali" })[b.status]}`, link: "/dashboard?menu=bantuan" });
    return { ok: true };
  });

  // =========================================================================
  // Analytics & reports
  // =========================================================================
  function inRange(iso, from, to) {
    const t = new Date(iso).getTime();
    if (from && t < new Date(from).getTime()) return false;
    if (to && t > new Date(to).getTime() + 86400000 - 1) return false;
    return true;
  }

  function summarize(txs, leads) {
    const active = txs.filter((t) => t.status === "active");
    const done = txs.filter((t) => t.status === "completed");
    const cancelled = txs.filter((t) => t.status === "cancelled");
    const days = done.map((t) => (new Date(t.completed_at || t.updated_at) - new Date(t.created_at)) / 86400000).filter((d) => d >= 0);
    const now = Date.now();
    const stuck = active.filter((t) => now - new Date(t.updated_at).getTime() > 14 * 86400000);
    const group = (key, labelKey) => {
      const m = new Map();
      txs.forEach((t) => {
        const k = t[key] || "-";
        const g = m.get(k) || { key: k, label: t[labelKey] || k, count: 0, value: 0, completed: 0 };
        g.count++;
        g.value += t.value || 0;
        if (t.status === "completed") g.completed++;
        m.set(k, g);
      });
      return [...m.values()].sort((x, y) => y.value - x.value);
    };
    const byStage = {};
    active.forEach((t) => (byStage[t.stage] = (byStage[t.stage] || 0) + 1));
    return {
      total_transactions: txs.length, active: active.length, completed: done.length, cancelled: cancelled.length,
      total_value: txs.filter((t) => t.status !== "cancelled").reduce((s, t) => s + (t.value || 0), 0),
      completed_value: done.reduce((s, t) => s + (t.value || 0), 0),
      leads: leads.length, conversion_rate: leads.length ? Math.round((txs.filter((t) => t.lead_id).length / leads.length) * 1000) / 10 : 0,
      avg_days_to_complete: days.length ? Math.round(days.reduce((s, d) => s + d, 0) / days.length) : 0,
      pending_payment_verification: active.filter((t) => t.payment_status === "waiting").length,
      stuck: stuck.map((t) => ({ id: t.id, code: t.code, stage: stageLabel(t.stage, t.type), days: Math.round((now - new Date(t.updated_at)) / 86400000), project_name: t.project_name })),
      by_stage: STAGE_KEYS.filter((k) => byStage[k]).map((k) => ({ key: k, label: STAGE[k].label, count: byStage[k] })),
      by_type: group("type", "type_label"),
      by_project: group("project_id", "project_name"),
    };
  }

  route("GET", "/api/admin/analytics", async (ctx) => {
    await requireAdmin(ctx);
    const qp = (k) => ctx.query.get(k) || "";
    const [from, to, city, developer, agent, status] = ["from", "to", "city", "developer", "agent", "status"].map(qp);
    const projects = await col("projects").find({ is_deleted: { $ne: true } }, NO_ID).toArray();
    const cityOf = new Map(projects.map((p) => [p.id, p.city || "-"]));
    let txs = await col("transactions").find({}, NO_ID).limit(20000).toArray();
    txs = txs.filter((t) => inRange(t.created_at, from, to) && (!city || cityOf.get(t.project_id) === city) &&
      (!developer || t.developer_id === developer) && (!agent || t.agent_id === agent) && (!status || t.status === status || t.stage === status));
    txs.forEach((t) => (t.city = cityOf.get(t.project_id) || "-"));
    let leads = await col("leads").find({}, NO_ID).limit(50000).toArray();
    leads = leads.filter((l) => inRange(l.created_at, from, to) && (!developer || l.developer_id === developer) && (!agent || l.agent_id === agent));
    const users = await col("users").find({}, { projection: { _id: 0, role: 1, status: 1, user_id: 1, name: 1 } }).toArray();
    const names = new Map(users.map((u) => [u.user_id, u.name]));
    const units = await col("property_units").find({ is_deleted: { $ne: true } }, { projection: { _id: 0, status: 1 } }).toArray();
    const s = summarize(txs, leads);
    const byKey = (key) => {
      const m = new Map();
      txs.forEach((t) => {
        const k = t[key];
        if (!k) return;
        const g = m.get(k) || { key: k, label: key === "city" ? k : names.get(k) || k, count: 0, value: 0, completed: 0 };
        g.count++;
        g.value += t.value || 0;
        if (t.status === "completed") g.completed++;
        m.set(k, g);
      });
      return [...m.values()].sort((x, y) => y.value - x.value);
    };
    return {
      ...s,
      users: {
        developers: users.filter((u) => u.role === "developer").length, agents: users.filter((u) => u.role === "agent").length,
        buyers: users.filter((u) => normRole(u.role) === "buyer").length, pending_verification: users.filter((u) => u.status === "pending").length,
      },
      projects: projects.length, units_available: units.filter((u) => u.status === "available").length, units_total: units.length,
      bookings: txs.length,
      by_developer: byKey("developer_id"), by_agent: byKey("agent_id"), by_city: byKey("city"),
      // Phase 6: pending/problem counts, funnel and monthly trend.
      pending: {
        on_hold: txs.filter((t) => t.status === "on_hold").length,
        waiting_confirmation: txs.filter((t) => t.status === "active" && t.stage === "booking_request").length,
        payment_verification: s.pending_payment_verification,
      },
      problems: {
        disputed: txs.filter((t) => t.status === "disputed").length,
        stuck: s.stuck.length,
        health_high: ops ? (await ops.healthList()).filter((x) => x.health.level === "high" && txs.some((t) => t.id === x.tx.id)).length : 0,
      },
      funnel: (() => {
        const reached = (key) => txs.filter((t) => t.status === "completed" || ((t.flow || STAGE_KEYS).indexOf(t.stage) >= (t.flow || STAGE_KEYS).indexOf(key) && (t.flow || STAGE_KEYS).includes(key))).length;
        return [
          { key: "leads", label: "Prospek", count: leads.length },
          { key: "booking", label: "Booking diajukan", count: txs.length },
          { key: "booking_confirmed", label: "Booking dikonfirmasi", count: reached("booking_confirmed") },
          { key: "akad_completed", label: "Akad selesai", count: reached("akad_completed") },
          { key: "completed", label: "Transaksi selesai", count: txs.filter((t) => t.status === "completed").length },
        ];
      })(),
      trend: (() => {
        const months = [];
        const d = new Date();
        for (let i = 11; i >= 0; i--) {
          const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
          months.push({ key: m.toISOString().slice(0, 7), bookings: 0, completed: 0, value: 0 });
        }
        const idx = new Map(months.map((m, i) => [m.key, i]));
        txs.forEach((t) => {
          const i = idx.get(String(t.created_at).slice(0, 7));
          if (i !== undefined) {
            months[i].bookings++;
            if (t.status !== "cancelled") months[i].value += t.value || 0;
          }
          const j = t.status === "completed" ? idx.get(String(t.completed_at || t.updated_at).slice(0, 7)) : undefined;
          if (j !== undefined) months[j].completed++;
        });
        return months;
      })(),
      filters: {
        cities: [...new Set(projects.map((p) => p.city).filter(Boolean))].sort(),
        developers: users.filter((u) => u.role === "developer").map((u) => ({ id: u.user_id, name: u.name })),
        agents: users.filter((u) => u.role === "agent").map((u) => ({ id: u.user_id, name: u.name })),
      },
    };
  });

  // Own numbers for developer/agent/buyer dashboards.
  route("GET", "/api/me/stats", async (ctx) => {
    const a = await requireUser(ctx);
    const key = { buyer: "buyer_id", agent: "agent_id", developer: "developer_id" }[a.role];
    const txs = await col("transactions").find({ [key]: a.id }, NO_ID).toArray();
    const leads = a.role === "buyer" ? [] : await col("leads").find({ [key]: a.id }, NO_ID).toArray();
    const out = summarize(txs, leads);
    if (a.role !== "buyer") {
      const coms = await col("commissions").find({ [key]: a.id }, NO_ID).toArray();
      const sum = (st) => coms.filter((c) => c.status === st).reduce((s, c) => s + c.amount, 0);
      out.commission = { potential: sum("potential"), approved: sum("approved"), paid: sum("paid") };
    }
    if (a.role === "developer") {
      const projects = await col("projects").find({ developer_id: a.id, is_deleted: { $ne: true } }, NO_ID).toArray();
      out.projects = projects.map((p) => ({ id: p.id, name: p.name, verification: p.verification, status: p.status, unit_total: p.unit_total, unit_available: p.unit_available, views: p.views || 0,
        leads: leads.filter((l) => l.project_id === p.id).length, sold: txs.filter((t) => t.project_id === p.id && t.status === "completed").length }));
      out.agents = [...new Set(txs.map((t) => t.agent_id).concat(leads.map((l) => l.agent_id)).filter(Boolean))].length;
    }
    const n = await col("notifications").countDocuments({ user_id: a.id, read: false });
    out.unread_notifications = n;
    return out;
  });

  // Agents working with a developer (from leads and transactions).
  route("GET", "/api/dev/agents", async (ctx) => {
    const a = await requireUser(ctx, ["developer"]);
    const txs = await col("transactions").find({ developer_id: a.id }, NO_ID).toArray();
    const leads = await col("leads").find({ developer_id: a.id }, NO_ID).toArray();
    const ids = [...new Set(txs.map((t) => t.agent_id).concat(leads.map((l) => l.agent_id)).filter(Boolean))];
    const names = await userNames(ids);
    const agents = ids.length ? await col("agents").find({ user_id: { $in: ids } }, NO_ID).toArray() : [];
    return ids.map((id) => {
      const ag = agents.find((x) => x.user_id === id) || {};
      const u = names.get(id) || {};
      const mine = txs.filter((t) => t.agent_id === id);
      return { user_id: id, name: u.name || "", phone: u.phone || ag.phone || "", agent_code: ag.agent_code || "", agency: ag.agency || "",
        leads: leads.filter((l) => l.agent_id === id).length, transactions: mine.length, completed: mine.filter((t) => t.status === "completed").length,
        value: mine.filter((t) => t.status !== "cancelled").reduce((s, t) => s + t.value, 0) };
    });
  });

  // Buyers known to a developer (prospect + buyer database).
  route("GET", "/api/dev/buyers", async (ctx) => {
    const a = await requireUser(ctx, ["developer", "agent"]);
    const key = a.role === "developer" ? "developer_id" : "agent_id";
    const txs = await col("transactions").find({ [key]: a.id }, NO_ID).toArray();
    return txs.map((t) => ({ name: t.buyer_name, phone: t.buyer_phone, email: a.role === "agent" && t.created_by !== a.id ? "" : t.buyer_email,
      transaction_code: t.code, transaction_id: t.id, project_name: t.project_name, unit_code: t.unit_code, stage: stageLabel(t.stage, t.type), status: t.status }));
  });

  // =========================================================================
  // Phase 2: categories, search, marketplace home, SEO, listing documents,
  // agent marketing lists, referral clicks, unit history, project performance.
  // =========================================================================

  // --- categories ---------------------------------------------------------------
  route("GET", "/api/categories", async () => {
    const cats = await loadCategories(false);
    const catalog = await publicCatalog({ withProperties: true });
    return cats.map((c) => ({ id: c.id, slug: c.slug, name: c.name, description: c.description || "", count: catalog.filter((l) => l.category === c.slug).length }));
  });

  route("GET", "/api/admin/categories", async (ctx) => {
    await requireAdmin(ctx);
    const cats = await loadCategories(true);
    const projects = await col("projects").find({ is_deleted: { $ne: true } }, { projection: { _id: 0, category: 1, property_type: 1 } }).toArray();
    return cats.map((c) => ({ ...c, projects: projects.filter((p) => categoryOf(p) === c.slug).length }));
  });

  function categoryIn(b, partial) {
    const out = {};
    if (b.name !== undefined) out.name = str(b.name).trim().slice(0, 60);
    if (b.description !== undefined) out.description = str(b.description).trim().slice(0, 300);
    if (b.order !== undefined) out.order = Math.max(0, int(b.order, 0));
    if (b.active !== undefined) out.active = b.active !== false;
    if (!partial && !out.name) throw new HttpError(422, "Nama kategori wajib diisi");
    if (out.name !== undefined && out.name.length < 2) throw new HttpError(422, "Nama kategori terlalu pendek");
    return out;
  }

  route("POST", "/api/admin/categories", async (ctx) => {
    await requireAdmin(ctx);
    await loadCategories(true);
    const b = await readJson(ctx.req);
    const c = categoryIn(b);
    const slug = slugify(b.slug || c.name);
    if (!slug) throw new HttpError(422, "Slug kategori tidak valid");
    if (await col("property_categories").findOne({ slug }, NO_ID)) throw new HttpError(409, "Kategori dengan nama/slug itu sudah ada");
    const all = await col("property_categories").find({}, NO_ID).toArray();
    const rec = { id: "cat_" + hex(5), slug, description: "", active: true, order: all.length + 1, ...c, created_at: nowIso(), updated_at: nowIso() };
    await col("property_categories").insertOne({ ...rec });
    await audit(ctx, "category.created", "property_categories", rec.id, null, rec);
    return rec;
  });

  route("PUT", "/api/admin/categories/:id", async (ctx) => {
    await requireAdmin(ctx);
    const before = await col("property_categories").findOne({ id: ctx.params.id }, NO_ID);
    if (!before) throw new HttpError(404, "Kategori tidak ditemukan");
    const set = { ...categoryIn(await readJson(ctx.req), true), updated_at: nowIso() };
    // The slug never changes: it is part of public URLs and stored on projects.
    await col("property_categories").updateOne({ id: before.id }, { $set: set });
    const after = await col("property_categories").findOne({ id: before.id }, NO_ID);
    await audit(ctx, "category.updated", "property_categories", before.id, before, after);
    return after;
  });

  route("DELETE", "/api/admin/categories/:id", async (ctx) => {
    await requireAdmin(ctx);
    const c = await col("property_categories").findOne({ id: ctx.params.id }, NO_ID);
    if (!c) throw new HttpError(404, "Kategori tidak ditemukan");
    const projects = await col("projects").find({ is_deleted: { $ne: true } }, { projection: { _id: 0, category: 1, property_type: 1 } }).toArray();
    const used = projects.filter((p) => categoryOf(p) === c.slug).length;
    if (used) throw new HttpError(409, `Kategori ini dipakai ${used} proyek. Nonaktifkan saja agar tidak dipilih lagi.`);
    await col("property_categories").deleteOne({ id: c.id });
    await audit(ctx, "category.deleted", "property_categories", c.id, c, null);
    return { ok: true };
  });

  // --- search -----------------------------------------------------------------
  const SORTS = {
    newest: (a, b) => String(b.created_at).localeCompare(String(a.created_at)),
    price_asc: (a, b) => (a.match_price || Infinity) - (b.match_price || Infinity),
    price_desc: (a, b) => (b.match_price || 0) - (a.match_price || 0),
    popular: (a, b) => (b.views || 0) - (a.views || 0),
    // Best text match first, then the most viewed, then the newest.
    relevant: (a, b) => (b.relevance || 0) - (a.relevance || 0) || (b.views || 0) - (a.views || 0) || String(b.created_at).localeCompare(String(a.created_at)),
  };

  // The public catalog has two sources in the same database:
  //  - marketplace projects (developer-managed, with units), and
  //  - Huniaja's own listings (`properties`, managed in the admin dashboard).
  // Both are turned into one listing shape. A listing has "variants" (units, or the property itself)
  // that the size, room and price filters are checked against.
  const rangeOf = (v) => {
    const nums = String(v == null ? "" : v).match(/\d+(?:[.,]\d+)?/g);
    if (!nums) return [0, 0];
    const vals = nums.map((x) => Number(x.replace(",", "."))).filter((x) => x > 0);
    return vals.length ? [Math.min(...vals), Math.max(...vals)] : [0, 0];
  };
  const span = (list, k) => {
    const vals = list.map((x) => x[k]).filter((x) => x > 0);
    return vals.length ? [Math.min(...vals), Math.max(...vals)] : [0, 0];
  };

  function listingFromProject(p, units) {
    const live = units.filter((u) => u.status !== "unavailable");
    return {
      ...publicProject(p), kind: "project", condition: "Baru", title: p.name, url: `/proyek/${p.slug || slugify(p.name)}-${p.id}`,
      image: (p.images || [])[0] || "", by: p.developer_name, verified: true,
      lt: span(live, "lt"), lb: span(live, "lb"), kt: span(live, "kt"), km: span(live, "km"),
      variants: units.map((u) => ({ price: u.price, lt: u.lt || 0, lb: u.lb || 0, kt: u.kt || 0, km: u.km || 0, status: u.status })),
    };
  }
  function listingFromProperty(d) {
    const s = d.specs || {};
    const kt = rangeOf(s.kt), km = rangeOf(s.km), lt = rangeOf(s.lt), lb = rangeOf(s.lb);
    return {
      kind: "listing", id: d.id, title: d.title, name: d.title, url: `/properti/${d.id}`, location: d.location || "", city: d.city || "",
      province: d.province || "", district: d.district || "", offer_type: offerOf(d), rent_period: d.rent_period || "bulan",
      category: TYPE_TO_CAT[str(d.type).toLowerCase()] || "lainnya", condition: d.condition || "", image: d.image || "",
      price_from: d.price_value || 0, price_from_label: d.price || "", by: d.developer || "Huniaja", verified: d.verified === true,
      developer_id: "", featured: d.tier === "featured" || d.tier === "premium", views: d.views || 0, created_at: d.created_at || "", updated_at: d.updated_at || "",
      unit_available: null, lt, lb, kt, km,
      variants: [{ price: d.price_value || 0, lt: lt[1], lb: lb[1], kt: kt[1], km: km[1], status: "available" }],
    };
  }

  async function publicCatalog({ withProperties = false } = {}) {
    const projects = await col("projects").find(publicProjectQuery, NO_ID).limit(5000).toArray();
    const ids = projects.map((p) => p.id);
    const units = ids.length ? await col("property_units").find({ project_id: { $in: ids }, is_deleted: { $ne: true } }, NO_ID).toArray() : [];
    const byProject = new Map();
    units.forEach((u) => byProject.set(u.project_id, [...(byProject.get(u.project_id) || []), u]));
    const list = projects.map((p) => listingFromProject(p, byProject.get(p.id) || []));
    if (withProperties) {
      const props = await col("properties").find({ is_deleted: { $ne: true }, status: "published" }, NO_ID).limit(5000).toArray();
      props.forEach((d) => list.push(listingFromProperty(d)));
    }
    return list;
  }

  // One search for buyers, agents and landing pages. Filters on size, rooms and price match variants,
  // so a project shows when at least one of its units fits.
  function runSearch(catalog, qp) {
    const n = (k) => (qp(k) === "" || qp(k) == null ? null : num(qp(k)));
    const q = str(qp("q")).trim().toLowerCase();
    const city = str(qp("city")).trim().toLowerCase();
    const category = str(qp("category")).trim();
    const developer = str(qp("developer")).trim();
    const kind = str(qp("kind")).trim();
    const condition = str(qp("condition")).trim().toLowerCase();
    const avail = qp("available") === "1";
    const offer = str(qp("offer")).trim();
    const province = str(qp("province")).trim().toLowerCase();
    const district = str(qp("district")).trim().toLowerCase();
    const same = (v, want) => !want || str(v).toLowerCase() === want || slugify(v) === want;
    const f = { pmin: n("price_min"), pmax: n("price_max"), ltmin: n("lt_min"), ltmax: n("lt_max"), lbmin: n("lb_min"), lbmax: n("lb_max"), kt: n("kt_min"), km: n("km_min") };
    const unitFilter = Object.values(f).some((v) => v !== null) || avail;
    // A unit without a size or room count does not match a filter on that field.
    const known = (v, min, max) => (min === null && max === null) || (v > 0 && (min === null || v >= min) && (max === null || v <= max));
    const fits = (u) =>
      (f.pmin === null || u.price >= f.pmin) && (f.pmax === null || u.price <= f.pmax) &&
      known(u.lt || 0, f.ltmin, f.ltmax) && known(u.lb || 0, f.lbmin, f.lbmax) && known(u.kt || 0, f.kt, null) && known(u.km || 0, f.km, null) &&
      (!avail || u.status === "available");
    const out = [];
    for (const l of catalog) {
      if (kind && l.kind !== kind) continue;
      if (condition && str(l.condition).toLowerCase() !== condition) continue;
      if (offer && offerOf(l) !== offer) continue;
      if (!same(l.province, province) || !same(l.district, district)) continue;
      // Every word must appear somewhere; the relevance score ranks where it appears.
      const words = q ? q.split(/\s+/).filter(Boolean) : [];
      const hay = `${l.title} ${l.location} ${l.city} ${l.province || ""} ${l.district || ""} ${l.by} ${l.address || ""}`.toLowerCase();
      if (words.length && !words.every((w) => hay.includes(w))) continue;
      if (city && str(l.city).toLowerCase() !== city && slugify(l.city) !== city) continue;
      if (category && l.category !== category) continue;
      if (developer && l.developer_id !== developer) continue;
      const matched = unitFilter ? l.variants.filter(fits) : l.variants;
      if (unitFilter && !matched.length) continue;
      const prices = matched.map((u) => u.price).filter((x) => x > 0);
      const { variants, ...rest } = l;
      let score = 0;
      for (const w of words) {
        if (str(l.title).toLowerCase().includes(w)) score += 5;
        if (`${l.district || ""} ${l.city} ${l.province || ""} ${l.location}`.toLowerCase().includes(w)) score += 3;
        if (str(l.by).toLowerCase().includes(w)) score += 2;
      }
      if (l.verified) score += 1;
      if (l.featured) score += 1;
      out.push({ ...rest, offer_type: offerOf(l), matched_units: matched.length, match_price: prices.length ? Math.min(...prices) : l.price_from || 0, relevance: score });
    }
    return out;
  }

  // /api/search covers projects and Huniaja listings; /api/search/projects only marketplace projects.
  for (const [path, withProperties] of [["/api/search", true], ["/api/search/projects", false]]) route("GET", path, async (ctx) => {
    const qp = (k) => ctx.query.get(k);
    const catalog = await publicCatalog({ withProperties });
    const items = runSearch(catalog, qp);
    items.sort(SORTS[qp("sort")] || (str(qp("q")).trim() ? SORTS.relevant : SORTS.newest));
    const per = Math.min(48, Math.max(1, int(qp("per_page"), 12)));
    const pages = Math.max(1, Math.ceil(items.length / per));
    const page = Math.min(pages, Math.max(1, int(qp("page"), 1)));
    // Facets come from the whole catalog so the filter lists stay stable.
    const cities = new Map();
    catalog.forEach((l) => l.city && cities.set(l.city, (cities.get(l.city) || 0) + 1));
    const cats = await loadCategories(false);
    const tally = (key, scope) => {
      const m = new Map();
      scope.forEach((l) => l[key] && m.set(l[key], (m.get(l[key]) || 0) + 1));
      return [...m.entries()].map(([name, count]) => ({ name, slug: slugify(name), count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    };
    // Districts follow the chosen province/city so the list stays short.
    const pv = str(qp("province")).trim().toLowerCase(), ct = str(qp("city")).trim().toLowerCase();
    const inArea = catalog.filter((l) => (!pv || str(l.province).toLowerCase() === pv || slugify(l.province) === pv) && (!ct || str(l.city).toLowerCase() === ct || slugify(l.city) === ct));
    return {
      items: items.slice((page - 1) * per, page * per), total: items.length, page, pages, per_page: per,
      facets: {
        provinces: tally("province", catalog), districts: tally("district", inArea),
        offers: Object.entries(OFFER_TYPES).map(([key, label]) => ({ key, label, count: catalog.filter((l) => offerOf(l) === key).length })),
        cities: [...cities.entries()].map(([name, count]) => ({ name, slug: slugify(name), count })).sort((a, b) => b.count - a.count),
        categories: cats.map((c) => ({ slug: c.slug, name: c.name, count: catalog.filter((l) => l.category === c.slug).length })),
      },
    };
  });

  // --- marketplace home ------------------------------------------------------------
  // Every number and card here comes from the database; empty sections stay empty.
  route("GET", "/api/market/home", async () => {
    const catalog = await publicCatalog({ withProperties: true });
    const all = catalog.map(({ variants, ...l }) => l);
    const projects = all.filter((l) => l.kind === "project");
    const byNew = all.slice().sort(SORTS.newest);
    const featured = all.filter((l) => l.featured).sort(SORTS.newest);
    // Recommended: still available, ranked by interest (views), excluding what is already featured.
    const recommended = all.filter((l) => !l.featured && (l.kind === "listing" || l.unit_available > 0)).sort(SORTS.popular).slice(0, 6);
    const cities = new Map();
    all.forEach((l) => {
      if (!l.city) return;
      const c = cities.get(l.city) || { name: l.city, slug: slugify(l.city), count: 0, image: "" };
      c.count++;
      c.image = c.image || l.image || "";
      cities.set(l.city, c);
    });
    // Only developer accounts verified by Huniaja with at least one live project.
    const devIds = [...new Set(projects.map((p) => p.developer_id))];
    const devs = devIds.length ? await col("developers").find({ user_id: { $in: devIds } }, NO_ID).toArray() : [];
    const cats = await loadCategories(false);
    return {
      featured: featured.slice(0, 6), recommended, latest: byNew.slice(0, 8),
      featured_projects: projects.slice().sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || SORTS.popular(a, b)).slice(0, 6),
      categories: cats.map((c) => ({ slug: c.slug, name: c.name, count: all.filter((l) => l.category === c.slug).length })),
      locations: [...cities.values()].sort((a, b) => b.count - a.count).slice(0, 8),
      developers: devIds.map((id) => {
        const d = devs.find((x) => x.user_id === id) || {};
        const mine = projects.filter((p) => p.developer_id === id);
        return { id, name: d.company_name || mine[0].developer_name, logo: d.logo_url || "", projects: mine.length, units_available: mine.reduce((s, p) => s + (p.unit_available || 0), 0) };
      }).sort((a, b) => b.projects - a.projects).slice(0, 12),
      totals: { listings: all.length, projects: projects.length, units_available: projects.reduce((s, p) => s + (p.unit_available || 0), 0), developers: devIds.length, cities: cities.size },
    };
  });

  // --- sitemap (referenced from www.huniaja.com/robots.txt) ---------------------------
  const SITE = "https://www.huniaja.com";
  route("GET", "/api/sitemap.xml", async () => {
    const catalog = await publicCatalog({ withProperties: true });
    const cats = await loadCategories(false);
    const day = (d) => (d ? String(d).slice(0, 10) : "");
    const urls = [
      ["/", ""], ["/cari-properti", ""], ["/proyek", ""], ["/untuk-developer", ""], ["/untuk-agen", ""], ["/kpr", ""], ["/titip-jual", ""],
      ["/berita", ""], ["/tentang-kami", ""], ["/kontak", ""], ["/faq", ""],
      ...catalog.map((l) => [l.url, day(l.updated_at)]),
      ...[...new Set(catalog.map((l) => l.city).filter(Boolean))].map((c) => [`/cari-properti/lokasi/${slugify(c)}`, ""]),
      ...cats.filter((c) => catalog.some((l) => l.category === c.slug)).map((c) => [`/cari-properti/kategori/${c.slug}`, ""]),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(([u, d]) => `  <url><loc>${esc(SITE + u)}</loc>${d ? `<lastmod>${esc(d)}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`;
    return { raw: Buffer.from(xml, "utf8"), headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } };
  });

  // --- listing documents (private: owner developer and admins only) ---------------------
  const PROJECT_DOC_TYPES = {
    sertifikat: "Sertifikat tanah (SHM/HGB)", pbg: "PBG / IMB", izin_lokasi: "Izin lokasi / KKPR", siteplan: "Siteplan disahkan",
    akta_perusahaan: "Akta / NIB perusahaan", lainnya: "Dokumen lainnya",
  };

  async function projectForDocs(ctx, id) {
    const a = await actor(ctx);
    if (!isAdmin(a) && a.role !== "developer") throw new HttpError(403, "Dokumen proyek hanya untuk developer pemilik dan admin");
    const p = await ownProject(a, id);
    return { a, p };
  }

  route("GET", "/api/dev/projects/:id/documents", async (ctx) => {
    const { p } = await projectForDocs(ctx, ctx.params.id);
    const docs = await col("property_documents").find({ project_id: p.id }, NO_ID).sort({ created_at: -1 }).toArray();
    return { types: Object.entries(PROJECT_DOC_TYPES).map(([key, label]) => ({ key, label })), items: docs.map((d) => ({ ...d, path: undefined })) };
  });

  route("POST", "/api/dev/projects/:id/documents", async (ctx) => {
    const { a, p } = await projectForDocs(ctx, ctx.params.id);
    if (!isAdmin(a) && a.status !== "active") throw new HttpError(403, "Akun Anda belum diverifikasi");
    const type = str(ctx.query.get("type"));
    if (!PROJECT_DOC_TYPES[type]) throw new HttpError(400, "Jenis dokumen tidak valid");
    const file = await readPrivateFile(ctx);
    const path = `private/project/${p.id}/${hex(12)}`;
    await col("private_blobs").insertOne({ path, data: file.data, content_type: file.contentType, size: file.data.length, project_id: p.id, owner: p.developer_id, created_at: nowIso() });
    const doc = {
      id: "pdoc_" + hex(6), project_id: p.id, developer_id: p.developer_id, type, title: PROJECT_DOC_TYPES[type], filename: file.filename,
      content_type: file.contentType, size: file.data.length, path, status: "uploaded", reason: "", note: str(ctx.query.get("note")).slice(0, 300),
      uploaded_by: a.name || a.email, created_at: nowIso(), updated_at: nowIso(),
    };
    await col("property_documents").insertOne({ ...doc });
    await audit(ctx, "project_document.uploaded", "property_documents", doc.id, null, { project_id: p.id, type, filename: file.filename, size: file.data.length });
    if (!isAdmin(a)) await notify(["admin"], { title: `Dokumen proyek diunggah: ${doc.title}`, body: p.name, link: "/admin/dashboard?menu=projects", kind: "action" });
    return { ...doc, path: undefined };
  });

  route("GET", "/api/dev/projects/:id/documents/:did/download", async (ctx) => {
    const { p } = await projectForDocs(ctx, ctx.params.id);
    const d = await col("property_documents").findOne({ id: ctx.params.did, project_id: p.id }, NO_ID);
    if (!d) throw new HttpError(404, "Dokumen tidak ditemukan");
    await audit(ctx, "project_document.downloaded", "property_documents", d.id, null, { project_id: p.id });
    return sendBlob(d.path, d.filename);
  });

  route("PATCH", "/api/admin/projects/:id/documents/:did", async (ctx) => {
    await requireAdmin(ctx);
    const d = await col("property_documents").findOne({ id: ctx.params.did, project_id: ctx.params.id }, NO_ID);
    if (!d) throw new HttpError(404, "Dokumen tidak ditemukan");
    const b = await readJson(ctx.req);
    if (!["verify", "reject"].includes(b.action)) throw new HttpError(400, "Aksi tidak valid");
    const reason = str(b.reason).trim().slice(0, 300);
    if (b.action === "reject" && !reason) throw new HttpError(400, "Tulis alasan penolakan");
    const set = { status: b.action === "verify" ? "verified" : "rejected", reason, checked_by: ctx.adminEmail, checked_at: nowIso(), updated_at: nowIso() };
    await col("property_documents").updateOne({ id: d.id }, { $set: set });
    await audit(ctx, `project_document.${b.action}`, "property_documents", d.id, { status: d.status }, set);
    await notify([d.developer_id], { title: `Dokumen ${d.title} ${set.status === "verified" ? "diverifikasi" : "ditolak"}`, body: reason, link: "/dashboard?menu=proyek", kind: set.status === "verified" ? "success" : "warning" });
    return { ok: true };
  });

  // --- unit history & project performance -------------------------------------------
  route("GET", "/api/dev/units/:id/history", async (ctx) => {
    const a = await actor(ctx);
    if (!isAdmin(a)) await requireUser(ctx, ["developer"]);
    const unit = await col("property_units").findOne({ id: ctx.params.id }, NO_ID);
    if (!unit) throw new HttpError(404, "Unit tidak ditemukan");
    await ownProject(a, unit.project_id);
    const [prices, availability] = await Promise.all([
      col("property_prices").find({ unit_id: unit.id }, NO_ID).sort({ at: -1 }).toArray(),
      col("property_availability").find({ unit_id: unit.id }, NO_ID).sort({ at: -1 }).toArray(),
    ]);
    return { unit: { id: unit.id, code: unit.code, status: unit.status, price: unit.price }, prices, availability };
  });

  route("GET", "/api/dev/projects/:id/stats", async (ctx) => {
    const a = await actor(ctx);
    if (!isAdmin(a)) await requireUser(ctx, ["developer"]);
    const p = await ownProject(a, ctx.params.id);
    const [units, leads, txs, favs, partners, clicks] = await Promise.all([
      col("property_units").find({ project_id: p.id, is_deleted: { $ne: true } }, NO_ID).toArray(),
      col("leads").find({ project_id: p.id }, NO_ID).toArray(),
      col("transactions").find({ project_id: p.id }, NO_ID).toArray(),
      col("user_favorites").countDocuments({ property_id: p.id }),
      col("agent_developer_partnerships").countDocuments({ project_id: p.id, status: "active" }),
      col("agent_referrals").find({ project_id: p.id }, NO_ID).toArray(),
    ]);
    const byStatus = {};
    UNIT_STATUS.forEach((s) => (byStatus[s] = units.filter((u) => u.status === s).length));
    const live = txs.filter((t) => t.status !== "cancelled");
    return {
      views: p.views || 0, wishlist: favs, leads: leads.length, leads_from_agents: leads.filter((l) => l.agent_id).length,
      bookings: txs.length, active: txs.filter((t) => t.status === "active").length, completed: txs.filter((t) => t.status === "completed").length,
      cancelled: txs.filter((t) => t.status === "cancelled").length, sales_value: live.reduce((s, t) => s + (t.value || 0), 0),
      conversion_rate: leads.length ? Math.round((txs.filter((t) => t.lead_id).length / leads.length) * 1000) / 10 : 0,
      agents_marketing: partners, referral_clicks: clicks.reduce((s, c) => s + (c.clicks || 0), 0), units: byStatus, unit_total: units.length,
    };
  });

  // --- agent marketing list & referral clicks ------------------------------------------
  // Adding a project to the list records an agent–developer partnership for that project.
  route("GET", "/api/agent/marketing", async (ctx) => {
    const a = await requireUser(ctx, ["agent"]);
    const rows = await col("agent_developer_partnerships").find({ agent_id: a.id, status: "active" }, NO_ID).sort({ created_at: -1 }).toArray();
    const ids = rows.map((r) => r.project_id);
    const projects = ids.length ? await col("projects").find({ id: { $in: ids } }, NO_ID).toArray() : [];
    const clicks = await col("agent_referrals").find({ agent_id: a.id }, NO_ID).toArray();
    const leads = await col("leads").find({ agent_id: a.id }, NO_ID).toArray();
    return rows.map((r) => {
      const p = projects.find((x) => x.id === r.project_id);
      // A project that is no longer public stays listed, flagged, so the agent knows to stop sharing it.
      const live = !!p && p.status === "published" && p.verification === "verified" && !p.is_deleted && p.open_to_agents !== false;
      return {
        project_id: r.project_id, added_at: r.created_at, live,
        project: p ? { id: p.id, name: p.name, slug: p.slug || slugify(p.name), location: p.location, city: p.city, images: (p.images || []).slice(0, 1),
          price_from: p.price_from, unit_available: p.unit_available, unit_total: p.unit_total, developer_name: p.developer_name,
          commission_type: p.commission_type, commission_value: p.commission_value, booking_fee: p.booking_fee,
          marketing_materials: live ? p.marketing_materials || [] : [], brochure_url: live ? p.brochure_url || "" : "" } : null,
        clicks: clicks.filter((c) => c.project_id === r.project_id).reduce((s, c) => s + (c.clicks || 0), 0),
        leads: leads.filter((l) => l.project_id === r.project_id).length,
      };
    });
  });

  route("POST", "/api/agent/marketing/:projectId", async (ctx) => {
    const a = await requireUser(ctx, ["agent"], { verified: true });
    const p = await col("projects").findOne({ id: ctx.params.projectId, ...publicProjectQuery, open_to_agents: { $ne: false } }, NO_ID);
    if (!p) throw new HttpError(404, "Proyek tidak tersedia untuk dipasarkan");
    const cur = await col("agent_developer_partnerships").findOne({ agent_id: a.id, project_id: p.id }, NO_ID);
    if (cur && cur.status === "active") return { ok: true, added: true };
    if (cur) await col("agent_developer_partnerships").updateOne({ id: cur.id }, { $set: { status: "active", updated_at: nowIso() } });
    else {
      await col("agent_developer_partnerships").insertOne({
        id: "adp_" + hex(6), agent_id: a.id, developer_id: p.developer_id, project_id: p.id, status: "active",
        commission_type: p.commission_type, commission_value: p.commission_value, created_at: nowIso(), updated_at: nowIso(),
      });
      await notify([p.developer_id], { title: `Agen baru memasarkan ${p.name}`, body: a.name || "", link: "/dashboard?menu=agen" });
    }
    await audit(ctx, "agent_marketing.added", "agent_developer_partnerships", p.id, null, { agent_id: a.id, project_id: p.id });
    return { ok: true, added: true };
  });

  route("DELETE", "/api/agent/marketing/:projectId", async (ctx) => {
    const a = await requireUser(ctx, ["agent"]);
    await col("agent_developer_partnerships").updateOne({ agent_id: a.id, project_id: ctx.params.projectId }, { $set: { status: "removed", updated_at: nowIso() } });
    await audit(ctx, "agent_marketing.removed", "agent_developer_partnerships", ctx.params.projectId, null, { agent_id: a.id });
    return { ok: true, added: false };
  });

  // Counts visits through an agent's link (one per visitor per project per day, kept by the browser).
  route("POST", "/api/referrals/hit", async (ctx) => {
    limiter.hit("refhit:" + ipOf(ctx.req), 60, 3600 * 1000);
    const b = await readJson(ctx.req);
    const ag = await agentByCode(b.code);
    const p = await col("projects").findOne({ id: projectIdOf(b.project_id), ...publicProjectQuery }, { projection: { _id: 0, id: 1 } });
    if (!ag || !p) return { ok: false };
    const day = nowIso().slice(0, 10);
    const key = { agent_id: ag.user_id, project_id: p.id, day };
    const bump = () => col("agent_referrals").updateOne(key, { $inc: { clicks: 1 }, $set: { updated_at: nowIso() } });
    if (await col("agent_referrals").findOne(key, NO_ID)) await bump();
    else {
      try {
        await col("agent_referrals").insertOne({ id: uuid(), ...key, agent_code: ag.agent_code, clicks: 1, created_at: nowIso(), updated_at: nowIso() });
      } catch (e) {
        await bump(); // another visit created today's row first (unique index)
      }
    }
    return { ok: true };
  });

  // =========================================================================
  // Permanent removal (super admin): test, spam or mistaken data.
  // The caller must repeat the code/name to confirm. The audit log keeps a copy of the main record.
  // =========================================================================
  async function purgeTransaction(tx) {
    const docs = await col("documents").find({ transaction_id: tx.id }, NO_ID).toArray();
    const docIds = docs.map((d) => d.id);
    const coms = await col("commissions").find({ transaction_id: tx.id }, NO_ID).toArray();
    const comPaths = coms.map((c) => c.proof && c.proof.path).filter(Boolean);
    await col("private_blobs").deleteMany({ $or: [{ transaction_id: tx.id }, ...(comPaths.length ? [{ path: { $in: comPaths } }] : [])] });
    if (docIds.length) await col("document_versions").deleteMany({ document_id: { $in: docIds } });
    for (const c of ["documents", "payments", "invoices", "commissions", "transaction_events", "appointments", "messages", "notifications",
      "transaction_participants", "transaction_tasks", "transaction_notes", "transaction_disputes",
      "payment_orders", "payment_transactions", "payment_webhook_events", "payment_allocations", "payment_refunds", "commission_payouts",
      "document_access_logs", "document_approvals", "document_links", "financing_applications", "financing_status_events", "contracts",
      "contract_signatures", "legal_processes", "handover_records", "privacy_consents", "automation_runs"]) {
      await col(c).deleteMany({ transaction_id: tx.id });
    }
    const bks = await col("bookings").find({ transaction_id: tx.id }, NO_ID).toArray();
    if (bks.length) await col("booking_items").deleteMany({ booking_id: { $in: bks.map((x) => x.id) } });
    await col("bookings").deleteMany({ transaction_id: tx.id });
    if (tx.lead_id) await col("leads").updateOne({ id: tx.lead_id, transaction_id: tx.id }, { $set: { transaction_id: "", status: "negotiation" } });
    await col("transactions").deleteOne({ id: tx.id });
    if (tx.unit_id) {
      await moveUnit(null, tx.unit_id, "available", `Transaksi ${tx.code} dihapus admin`, { transaction_id: "" }, { transaction_id: tx.id });
      if (tx.project_id) await refreshProjectSummary(tx.project_id);
    }
  }

  route("DELETE", "/api/admin/tx/:id", async (ctx) => {
    await requireSuperAdmin(ctx);
    const tx = await col("transactions").findOne({ id: ctx.params.id }, NO_ID);
    if (!tx) throw new HttpError(404, "Transaksi tidak ditemukan");
    const b = await readJson(ctx.req);
    if (str(b.confirm).trim() !== tx.code) throw new HttpError(400, `Ketik kode transaksi ${tx.code} untuk konfirmasi`);
    await purgeTransaction(tx);
    await audit(ctx, "transaction.deleted", "transactions", tx.id, { code: tx.code, project_name: tx.project_name, unit_code: tx.unit_code, buyer_name: tx.buyer_name, value: tx.value, status: tx.status }, null);
    return { ok: true };
  });

  route("DELETE", "/api/admin/projects/:id", async (ctx) => {
    await requireSuperAdmin(ctx);
    const p = await col("projects").findOne({ id: ctx.params.id }, NO_ID);
    if (!p) throw new HttpError(404, "Proyek tidak ditemukan");
    const b = await readJson(ctx.req);
    if (str(b.confirm).trim() !== p.name) throw new HttpError(400, "Ketik nama proyek persis untuk konfirmasi");
    const txCount = await col("transactions").countDocuments({ project_id: p.id });
    if (txCount) throw new HttpError(409, `Proyek ini masih punya ${txCount} transaksi. Hapus transaksinya dulu.`);
    await col("property_units").deleteMany({ project_id: p.id });
    await col("leads").deleteMany({ project_id: p.id });
    for (const c of ["lead_activities", "lead_assignments"]) await col(c).deleteMany({ project_id: p.id });
    await col("user_favorites").deleteMany({ property_id: p.id });
    for (const c of ["property_documents", "property_prices", "property_availability", "agent_developer_partnerships", "agent_referrals", "commission_agreements"]) await col(c).deleteMany({ project_id: p.id });
    await col("private_blobs").deleteMany({ project_id: p.id });
    await col("projects").deleteOne({ id: p.id });
    await audit(ctx, "project.deleted", "projects", p.id, { name: p.name, developer_name: p.developer_name, unit_total: p.unit_total }, null);
    return { ok: true };
  });

  // Called by the admin user delete in app.js: refuse while the account still owns deals, then clear its own records.
  hooks.beforeUserDelete = async (userId) => {
    const txCount = await col("transactions").countDocuments({ $or: [{ buyer_id: userId }, { agent_id: userId }, { developer_id: userId }] });
    if (txCount) throw new HttpError(409, `Akun ini masih terkait ${txCount} transaksi. Hapus transaksinya dulu.`);
    const pCount = await col("projects").countDocuments({ developer_id: userId });
    if (pCount) throw new HttpError(409, `Akun ini masih punya ${pCount} proyek. Hapus proyeknya dulu.`);
  };
  // Removes everything that belongs to test accounts: their transactions (with bookings,
  // payments, documents...), the projects of test developers (with units, leads, history).
  hooks.purgeTestUsers = async (ids) => {
    const removed = { transactions: 0, projects: 0, leads: 0 };
    const txs = await col("transactions").find({ $or: [{ buyer_id: { $in: ids } }, { agent_id: { $in: ids } }, { developer_id: { $in: ids } }, { created_by: { $in: ids } }] }, NO_ID).toArray();
    for (const tx of txs) {
      await purgeTransaction(tx);
      removed.transactions++;
    }
    const projects = await col("projects").find({ developer_id: { $in: ids } }, NO_ID).toArray();
    for (const p of projects) {
      // Transactions on a test project by real accounts would be unexpected; keep the project then.
      if (await col("transactions").countDocuments({ project_id: p.id })) continue;
      for (const c of ["property_units", "leads", "lead_activities", "lead_assignments", "user_favorites", "property_documents", "property_prices", "property_availability", "agent_developer_partnerships", "agent_referrals", "private_blobs", "commission_agreements"]) {
        await col(c).deleteMany(c === "user_favorites" ? { property_id: p.id } : { project_id: p.id });
      }
      await col("bookings").deleteMany({ project_id: p.id });
      await col("projects").deleteOne({ id: p.id });
      removed.projects++;
    }
    const leads = await col("leads").find({ $or: [{ agent_id: { $in: ids } }, { created_by: { $in: ids } }] }, NO_ID).toArray();
    for (const l of leads) {
      await col("lead_activities").deleteMany({ lead_id: l.id });
      await col("lead_assignments").deleteMany({ lead_id: l.id });
      await col("leads").deleteOne({ id: l.id });
      removed.leads++;
    }
    await col("file_blobs").deleteMany({ owner: { $in: ids } });
    await col("booking_requests").deleteMany({ $or: [{ agent_id: { $in: ids } }, { buyer_id: { $in: ids } }, { developer_id: { $in: ids } }] });
    // Phase 6 records of the test accounts.
    await col("notification_preferences").deleteMany({ user_id: { $in: ids } });
    await col("notification_deliveries").deleteMany({ user_id: { $in: ids } });
    await col("notifications").deleteMany({ user_id: { $in: ids } });
    await col("contract_templates").deleteMany({ owner: { $in: ids } });
    await col("privacy_consents").deleteMany({ user_id: { $in: ids } });
    return removed;
  };
  hooks.afterUserDelete = async (userId) => {
    for (const c of ["developers", "agents", "user_favorites", "notifications", "complaints", "privacy_consents"]) await col(c).deleteMany({ user_id: userId });
    for (const c of ["agent_developer_partnerships", "agent_referrals"]) await col(c).deleteMany({ agent_id: userId });
    await col("private_blobs").deleteMany({ owner: userId });
  };

  // =========================================================================
  // Audit log (read only, super admin)
  // =========================================================================
  route("GET", "/api/admin/audit-logs", async (ctx) => {
    await requireSuperAdmin(ctx);
    const query = {};
    for (const k of ["entity", "entity_id", "actor_id", "action"]) if (ctx.query.get(k)) query[k] = ctx.query.get(k);
    const q = ctx.query.get("q");
    if (q) query.$or = [{ actor_email: iregex(q) }, { action: iregex(q) }, { entity_id: iregex(q) }];
    // Phase 6: date range (YYYY-MM-DD, Jakarta days).
    const from = str(ctx.query.get("from")), to = str(ctx.query.get("to"));
    if (/^\d{4}-\d{2}-\d{2}$/.test(from) || /^\d{4}-\d{2}-\d{2}$/.test(to)) {
      query.at = {};
      if (/^\d{4}-\d{2}-\d{2}$/.test(from)) query.at.$gte = new Date(from + "T00:00:00+07:00");
      if (/^\d{4}-\d{2}-\d{2}$/.test(to)) query.at.$lte = new Date(to + "T23:59:59.999+07:00");
    }
    const limit = Math.min(500, Math.max(1, int(ctx.query.get("limit"), 200)));
    return col("audit_logs").find(query, NO_ID).sort({ at: -1 }).limit(limit).toArray();
  });

  // Reference data for the frontend.
  route("GET", "/api/meta", async () => ({
    stages: STAGES.map(([key, label, owner]) => ({ key, label, owner })),
    tx_types: Object.entries(await workflows()).filter(([, w]) => w.enabled).map(([key, w]) => ({ key, label: w.label, flow: STAGE_KEYS.filter((k) => !w.skip.includes(k)) })),
    tx_status: TX_STATUS, booking_status: BOOKING_STATUS, dispute_kinds: DISPUTE_KINDS, dispute_status: DISPUTE_STATUS, task_status: TASK_STATUS,
    attribution_sources: ATTRIBUTION_SOURCES, lead_sources: LEAD_SOURCES.map(([key, label]) => ({ key, label })),
    payment_kinds: Object.entries(PAYMENT_KINDS).map(([key, label]) => ({ key, label })),
    doc_categories: Object.entries(DOC_CATEGORIES).map(([key, c]) => ({ key, label: c.label, personal: !!c.personal, group: c.group })),
    doc_status: DOC_STATUS, doc_groups: DOC_GROUPS, appointment_status: APPT_STATUS,
    unit_status: UNIT_STATUS, lead_status: LEAD_STATUS, sub_status: SUB_STATUS, sub_labels: SUB_LABEL, appointment_kinds: APPT_KINDS,
    commission_triggers: Object.entries(COMMISSION_TRIGGERS).map(([key, label]) => ({ key, label })),
    commission_status: fin.COMMISSION_STATUS, payment_order_status: fin.ORDER_STATUS, refund_status: fin.REFUND_STATUS,
  }));

  // Phase 4: payment gateway, refunds, commission agreements and payouts.
  fin = require("./finance").register({
    ...h, actor, isAdmin, loadTx, addEvent, notify, txParties, recalcPayments, systemCtx, runAtomic, S, isDupKey,
    readPrivateFile, sendBlob, userNames, flowIndex: (tx, k) => (tx.flow || []).indexOf(k),
  });

  // Phase 5: document center, KPR, legal process, contracts, signatures, handover.
  require("./legal").register({
    ...h, actor, isAdmin, loadTx, addEvent, notify, txParties, readPrivateFile, sendBlob, readBlob, storeDocument, setDocStatus, logDocAccess,
    sha256, canSeeDoc, docStatus, expireDocs, DOC_CATEGORIES, DOC_STATUS, DOC_GROUPS, advanceSub, txDocIds, publicAppt, hasPrivacyConsent,
    esc, systemCtx, TX_TYPES, ROLE_NAME,
  });

  // Phase 6: notification preferences + email, transaction health, automation, system health,
  // communication center, audit chain verification.
  ops = require("./ops").register({
    ...h, actor, isAdmin, loadTx, notify, txParties, requireUser, systemCtx, CLOSED_STATUS, TX_STATUS, stageLabel, DOC_CATEGORIES, hooks,
  });
  hooks.ops = ops;

  // Phase 2 completion: search history, recently viewed, saved comparison, listing reports, duplicates.
  require("./discovery").register({ ...h, notify, publicCatalog, slugify, hooks });

  // Pilar 2: Huniaja Agent Academy & Affiliate Career Program (api/academy.js).
  hooks.academy = require("./academy").register({ ...h, actor, isAdmin, requireUser, notify, systemCtx, userNames, readPrivateFile, sealBlob, sendBlob, readBlob, fin, hooks });

  // Pilar 3: developer partnership agreements (PKS) — api/partners.js.
  hooks.partners = require("./partners").register({ ...h, actor, isAdmin, requireUser, notify, readPrivateFile, sealBlob, sendBlob, hooks });

  return hooks;
}

module.exports = { register, STAGES, TX_TYPES, flowFor, DOC_CATEGORIES };
