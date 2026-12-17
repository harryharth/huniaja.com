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

const TX_TYPES = {
  kpr: { label: "KPR", skip: [] },
  cash: { label: "Cash / tunai", skip: ["financing_process"] },
  land: { label: "Tanah / kavling", skip: ["financing_process"] },
  secondary: { label: "Properti sekunder", skip: ["ppjb"] },
};
const flowFor = (type) => STAGE_KEYS.filter((k) => !(TX_TYPES[type] || TX_TYPES.kpr).skip.includes(k));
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

const UNIT_STATUS = ["available", "reserved", "booked", "sold", "unavailable"];
const PAYMENT_KINDS = { booking_fee: "Booking fee", dp: "Uang muka (DP)", dp_installment: "Cicilan DP", final: "Pelunasan", other: "Biaya lainnya" };

// Document categories. `personal` ones are hidden from agents (privacy).
const DOC_CATEGORIES = {
  ktp: { label: "KTP", personal: true },
  npwp: { label: "NPWP", personal: true },
  kk: { label: "Kartu Keluarga", personal: true },
  slip_gaji: { label: "Slip gaji / rekening koran", personal: true },
  bukti_bayar: { label: "Bukti pembayaran" },
  surat_pemesanan: { label: "Surat pemesanan" },
  booking_form: { label: "Formulir booking" },
  dokumen_kpr: { label: "Dokumen KPR", personal: true },
  sp3k: { label: "Surat persetujuan kredit (SP3K)" },
  ppjb: { label: "PPJB" },
  sertifikat: { label: "Sertifikat" },
  legal_check: { label: "Hasil pemeriksaan legalitas" },
  ajb: { label: "AJB" },
  bast: { label: "Berita acara serah terima" },
  lainnya: { label: "Dokumen lainnya" },
};
const ALLOWED_DOC_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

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
    limiter, ipOf, normRole, MAX_UPLOAD } = h;
  const { uuid, hex, nowIso, str, int, strList, NO_ID, iregex, formatPrice } = h.util;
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
  async function notify(recipients, { title, body = "", tx = null, link = "", sender = "Sistem Huniaja", kind = "info" }) {
    const uniq = [...new Set(recipients.filter(Boolean))];
    for (const user_id of uniq) {
      await col("notifications").insertOne({
        id: uuid(), user_id, title, body, kind, sender,
        transaction_id: tx ? tx.id : "", transaction_code: tx ? tx.code : "",
        link: link || (tx ? `/dashboard?menu=transaksi&tx=${tx.id}` : ""), read: false, at: new Date(),
      });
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
        await col("transactions").updateOne({ id: tx.id }, { $set: { buyer_id: user.user_id } });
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
  async function readPrivateFile(ctx) {
    const buf = await readBody(ctx.req, MAX_UPLOAD + 64 * 1024);
    const file = parseMultipartFile(buf, ctx.req.headers["content-type"], "file");
    if (!ALLOWED_DOC_TYPES.includes(file.contentType)) throw new HttpError(400, "Hanya PDF, JPG, PNG, atau WebP");
    if (file.data.length > MAX_UPLOAD) throw new HttpError(413, "Ukuran file maksimal 8 MB");
    if (!file.data.length) throw new HttpError(400, "File kosong");
    file.filename = str(file.filename).replace(/[^\w.\- ()]/g, "_").slice(0, 120) || "dokumen";
    return file;
  }

  async function sendBlob(path, filename) {
    const blob = await col("private_blobs").findOne({ path });
    if (!blob) throw new HttpError(404, "File tidak ditemukan");
    const data = Buffer.isBuffer(blob.data) ? blob.data : Buffer.from(blob.data.buffer || blob.data);
    return {
      raw: data,
      headers: {
        "Content-Type": blob.content_type || "application/octet-stream",
        "Content-Disposition": `inline; filename="${str(filename).replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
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
    s("property_type", 60); s("category", 40); s("brochure_url", 500);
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
    if (b.booking_fee !== undefined) out.booking_fee = Math.max(0, num(b.booking_fee));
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
      facilities: [], images: [], marketing_materials: [], ...p, slug: slugify(p.name), status: "draft", verification: "pending", verification_reason: "",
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
    const material = ["name", "location", "legal", "description", "images", "specification", "category"].some((k) => k in set && JSON.stringify(set[k]) !== JSON.stringify(before[k]));
    if (!isAdmin(a) && material && before.verification === "verified") set.verification = "pending";
    if (!isAdmin(a) && before.verification === "rejected") set.verification = "pending";
    set.updated_at = nowIso();
    await col("projects").updateOne({ id: before.id }, { $set: set });
    const after = await col("projects").findOne({ id: before.id }, NO_ID);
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
    await col("property_units").updateOne({ id: unit.id }, { $set: set });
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
    const out = { ...p, category: categoryOf(p), slug: p.slug || slugify(p.name), price_from_label: p.price_from ? formatPrice(p.price_from) : "" };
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
    ctx.actor = ctx.actor || { kind: "public", email: data.email };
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
    const lead = {
      id: "lead_" + hex(6), project_id: p.id, project_name: p.name, developer_id: p.developer_id, unit_id: str(b.unit_id),
      agent_id: agentId, agent_code: ag ? ag.agent_code : "", buyer_id: "", ...data,
      source: a.role === "agent" ? "agent" : "developer", status: "new", history: [], created_by: a.id,
      created_at: nowIso(), updated_at: nowIso(),
    };
    await col("leads").insertOne({ ...lead });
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
    await audit(ctx, "lead.updated", "leads", lead.id, { status: lead.status, agent_id: lead.agent_id }, { ...set, note });
    if (set.agent_id && set.agent_id !== lead.agent_id) {
      await notify([set.agent_id], { title: `Anda ditunjuk menangani ${lead.name}`, body: lead.project_name, link: "/dashboard?menu=prospek" });
    }
    return { ok: true };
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

  async function addEvent(ctx, tx, { kind = "stage", from = "", to = "", note = "", field = "", doc_ids = [] }) {
    const a = ctx.actor || {};
    const ev = {
      id: uuid(), transaction_id: tx.id, kind, from, to, field, note: str(note).slice(0, 2000), doc_ids,
      actor_id: a.id || "", actor_name: a.name || a.email || "Sistem", actor_role: a.role || a.kind || "", at: new Date(),
    };
    await col("transaction_events").insertOne({ ...ev });
    return ev;
  }

  async function recalcPayments(tx) {
    const pays = await col("payments").find({ transaction_id: tx.id }, NO_ID).toArray();
    const active = pays.filter((p) => p.status !== "cancelled");
    const verified = active.filter((p) => p.status === "verified").reduce((s, p) => s + p.amount, 0);
    const billed = active.reduce((s, p) => s + p.amount, 0);
    let status = "unpaid";
    if (active.some((p) => p.status === "submitted")) status = "waiting";
    else if (verified > 0 && verified >= tx.value) status = "paid_off";
    else if (verified > 0) status = "partial";
    const set = { payment_status: status, paid_amount: verified, billed_amount: billed, outstanding: Math.max(0, tx.value - verified) };
    await col("transactions").updateOne({ id: tx.id }, { $set: set });
    return set;
  }

  // Create a booking. Buyers book for themselves; agents/developers book for a buyer.
  route("POST", "/api/tx", async (ctx) => {
    const a = await actor(ctx);
    if (isAdmin(a)) throw new HttpError(403, "Booking dibuat oleh pembeli, agen, atau developer");
    if (a.role !== "buyer" && a.status !== "active") throw new HttpError(403, "Akun Anda belum diverifikasi");
    limiter.hit("tx:" + a.id, 20, 3600 * 1000);
    const b = await readJson(ctx.req);
    const unit = await col("property_units").findOne({ id: str(b.unit_id), is_deleted: { $ne: true } }, NO_ID);
    if (!unit) throw new HttpError(404, "Unit tidak ditemukan");
    const p = await col("projects").findOne({ id: unit.project_id }, NO_ID);
    if (!p || p.verification !== "verified" || p.status !== "published") throw new HttpError(409, "Proyek ini belum dibuka untuk booking");
    if (a.role === "developer" && p.developer_id !== a.id) throw new HttpError(403, "Ini bukan proyek Anda");
    if (a.role === "agent" && p.open_to_agents === false) throw new HttpError(403, "Proyek ini tidak dibuka untuk agen");
    const type = Object.keys(TX_TYPES).includes(b.type) ? b.type : "kpr";
    if (p.payment_methods && p.payment_methods.length && !p.payment_methods.includes(type)) {
      throw new HttpError(400, `Proyek ini tidak menerima pembayaran ${TX_TYPES[type].label}`);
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

    // Agent: the caller, the lead's agent, or a referral code.
    let agentId = a.role === "agent" ? a.id : "";
    let lead = null;
    if (b.lead_id && a.role !== "buyer") {
      lead = await col("leads").findOne({ id: str(b.lead_id) }, NO_ID);
      if (!lead || lead[a.role === "agent" ? "agent_id" : "developer_id"] !== a.id) throw new HttpError(404, "Prospek tidak ditemukan");
      if (lead.project_id !== p.id) throw new HttpError(400, "Prospek ini untuk proyek lain");
      if (lead.transaction_id) throw new HttpError(409, "Prospek ini sudah punya booking");
      if (!agentId && lead.agent_id) agentId = lead.agent_id;
    }
    if (!agentId && b.ref) {
      const ag = await agentByCode(b.ref);
      if (ag) agentId = ag.user_id;
    }

    // Lock the unit atomically: only one booking can win.
    const lock = await col("property_units").updateOne(
      { id: unit.id, status: "available", is_deleted: { $ne: true } },
      { $set: { status: "reserved", updated_at: nowIso() } }
    );
    if (!lock.matchedCount) throw new HttpError(409, "Unit ini baru saja dipesan orang lain. Pilih unit lain.");

    const value = unit.price;
    const tx = {
      id: "tx_" + hex(8), code: newTxCode(), type, type_label: TX_TYPES[type].label,
      project_id: p.id, project_name: p.name, property_id: p.id, unit_id: unit.id, unit_code: unit.code,
      developer_id: p.developer_id, developer_name: p.developer_name, agent_id: agentId, lead_id: lead ? lead.id : "",
      buyer_id: buyerId, buyer_name: buyerName, buyer_email: buyerEmail, buyer_phone: buyerPhone,
      value, value_label: formatPrice(value), booking_date: nowIso(), flow: flowFor(type), stage: "booking_request", status: "active",
      payment_status: "unpaid", paid_amount: 0, billed_amount: 0, outstanding: value,
      financing_status: type === "kpr" ? "not_started" : "cash", legal_status: "not_started",
      contract_status: "none", handover_status: "not_ready", created_by: a.id, created_at: nowIso(), updated_at: nowIso(),
    };
    try {
      await col("transactions").insertOne({ ...tx });
    } catch (e) {
      // Release the unit if the record could not be written.
      await col("property_units").updateOne({ id: unit.id }, { $set: { status: "available" } });
      throw e;
    }
    await col("property_units").updateOne({ id: unit.id }, { $set: { transaction_id: tx.id } });
    await logUnit(ctx, { ...unit, status: "available" }, { status: "reserved" }, `Booking ${tx.code}`, tx.id);
    await refreshProjectSummary(p.id);
    if (lead) await col("leads").updateOne({ id: lead.id }, { $set: { status: "booked", transaction_id: tx.id, updated_at: nowIso() } });

    // Earlier stages happened before the booking; record them as passed.
    for (const st of ["inquiry", "prospect", "agent_assignment", "unit_selection"]) {
      if (st === "agent_assignment" && !agentId) continue;
      await addEvent(ctx, tx, { from: "", to: st, note: "Tercatat otomatis saat booking dibuat" });
    }
    await addEvent(ctx, tx, { from: "unit_selection", to: "booking_request", note: str(b.note).slice(0, 1000) || `Booking unit ${unit.code}` });
    await audit(ctx, "transaction.created", "transactions", tx.id, null, tx);
    await notify(txParties(tx).filter((x) => x !== a.id), {
      title: `Booking baru ${tx.code}`, body: `${buyerName} memesan unit ${unit.code} di ${p.name}.`, tx, kind: "action",
    });
    return tx;
  });

  route("GET", "/api/tx", async (ctx) => {
    const a = await actor(ctx);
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
      ...t, stage_label: stageLabel(t.stage, t.type), progress: Math.round(((t.flow.indexOf(t.stage) + 1) / t.flow.length) * 100),
      // Agents see who the buyer is, but not contact details beyond what they registered.
      buyer_email: a.role === "agent" && t.created_by !== a.id ? "" : t.buyer_email,
    }));
  });

  route("GET", "/api/tx/:id", async (ctx) => {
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
    let documents = await col("documents").find({ transaction_id: tx.id, is_deleted: { $ne: true } }, NO_ID).sort({ created_at: 1 }).toArray();
    if (role === "agent") documents = documents.filter((d) => !(DOC_CATEGORIES[d.category] || {}).personal);
    const appointments = await col("appointments").find({ transaction_id: tx.id }, NO_ID).sort({ at: 1 }).toArray();
    const commission = role === "buyer" ? null : await col("commissions").findOne({ transaction_id: tx.id }, NO_ID);

    const flow = tx.flow.map((k) => {
      const ev = [...events].reverse().find((e) => e.kind === "stage" && e.to === k);
      const idx = tx.flow.indexOf(k);
      const cur = tx.flow.indexOf(tx.stage);
      return {
        key: k, label: stageLabel(k, tx.type), owner: STAGE[k].owner,
        state: tx.status === "cancelled" && idx >= cur ? "cancelled" : idx < cur || tx.stage === "completed" ? "done" : idx === cur ? "current" : "todo",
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
      documents: documents.map((d) => ({ ...d, category_label: (DOC_CATEGORIES[d.category] || {}).label || d.category })),
      appointments,
      commission,
      sub_labels: SUB_LABEL,
      can: permissions(role, tx),
    };
  });

  function permissions(role, tx) {
    const staff = role === "admin" || role === "developer";
    const open = tx.status === "active";
    return {
      advance: open && staff && tx.stage !== "completed",
      set_status: open && staff,
      cancel: open && staff,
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
        .filter(([, c]) => !(role === "agent" && c.personal))
        .map(([key, c]) => ({ key, label: c.label })),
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
    await col("transactions").updateOne({ id: tx.id }, { $set: set });
    await addEvent(ctx, tx, { from: tx.stage, to, note });

    // Unit status follows the transaction.
    if (to === "booking_confirmed") {
      await moveUnit(ctx, tx.unit_id, "booked", `Booking ${tx.code} dikonfirmasi`, {}, {}, tx.id);
      if (tx.agent_id && !(await col("commissions").findOne({ transaction_id: tx.id }, NO_ID))) {
        const p = await col("projects").findOne({ id: tx.project_id }, NO_ID);
        const basis = (p && p.commission_type) || "percent";
        const rate = (p && p.commission_value) || 0;
        const amount = basis === "percent" ? Math.round((tx.value * rate) / 100) : rate;
        const com = {
          id: "com_" + hex(6), transaction_id: tx.id, transaction_code: tx.code, project_name: tx.project_name, unit_code: tx.unit_code,
          agent_id: tx.agent_id, developer_id: tx.developer_id, basis, rate, amount, status: "potential",
          agreement: basis === "percent" ? `${rate}% dari nilai transaksi` : `${formatPrice(rate)} per unit`,
          history: [{ at: nowIso(), by: "Sistem", action: "Komisi potensial dibuat saat booking dikonfirmasi", amount }],
          created_at: nowIso(), updated_at: nowIso(),
        };
        await col("commissions").insertOne({ ...com });
        await notify([tx.agent_id], { title: `Komisi potensial ${formatPrice(amount)}`, body: `${tx.code} ${tx.project_name}`, tx });
      }
    }
    if (to === "completed") await moveUnit(ctx, tx.unit_id, "sold", `Transaksi ${tx.code} selesai`, {}, {}, tx.id);
    await refreshProjectSummary(tx.project_id);
    await audit(ctx, "transaction.stage_changed", "transactions", tx.id, { stage: tx.stage }, set);
    const after = { ...tx, ...set };
    await notify(txParties(tx).filter((x) => x !== (ctx.actor || {}).id), {
      title: `${tx.code}: ${stageLabel(to, tx.type)}`, body: note || `Status transaksi diperbarui ke "${stageLabel(to, tx.type)}".`, tx: after,
    });
    return after;
  }

  route("POST", "/api/tx/:id/advance", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    const can = permissions(role, tx);
    if (!can.advance) throw new HttpError(403, "Anda tidak bisa memajukan tahap transaksi ini");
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
    await col("transactions").updateOne({ id: tx.id }, { $set: set });
    await moveUnit(ctx, tx.unit_id, "available", `Transaksi ${tx.code} dibatalkan: ${reason}`, { transaction_id: "" }, {}, tx.id);
    await col("commissions").updateOne({ transaction_id: tx.id, status: { $ne: "paid" } }, { $set: { status: "cancelled", updated_at: nowIso() } });
    await refreshProjectSummary(tx.project_id);
    await addEvent(ctx, tx, { kind: "cancel", from: tx.stage, to: "cancelled", note: reason });
    await audit(ctx, "transaction.cancelled", "transactions", tx.id, { status: tx.status }, set);
    await notify(txParties(tx), { title: `${tx.code} dibatalkan`, body: reason, tx, kind: "warning" });
    return { ok: true };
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
    await col("invoices").insertOne({ number: pay.invoice_number, payment_id: pay.id, transaction_id: tx.id, amount, issued_at: nowIso() });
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
      await col("documents").updateOne({ id: pay.proof_doc_id, transaction_id: tx.id }, { $set: {
        status: action === "verify" ? "verified" : "rejected", reject_reason: action === "reject" ? reason : "",
        checked_by: ctx.actor.name, checked_at: nowIso(), updated_at: nowIso(),
      } });
    }
    const sums = await recalcPayments(tx);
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
<tr><td>Jumlah</td><td class="total">${esc(formatPrice(pay.amount))}</td></tr></table>
<p class="note">Pembayaran dilakukan langsung ke rekening developer. Huniaja tidak menyimpan atau menahan dana. Status "lunas" hanya berlaku setelah pembayaran diverifikasi, bukan saat bukti transfer diunggah.</p>
<button onclick="window.print()" style="margin-top:16px;padding:10px 22px;border-radius:99px;border:0;background:#1C3AC6;color:#fff;font-weight:bold">Cetak / simpan PDF</button>
</body></html>`;
    await audit(ctx, "invoice.viewed", "payments", pay.id);
    return { raw: Buffer.from(html, "utf8"), headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" } };
  });

  // =========================================================================
  // Documents (private, versioned)
  // =========================================================================
  function mayUpload(role, category) {
    const c = DOC_CATEGORIES[category];
    if (!c) return false;
    if (role === "admin" || role === "developer") return true;
    if (role === "buyer") return c.personal || ["bukti_bayar", "booking_form", "surat_pemesanan", "lainnya"].includes(category);
    if (role === "agent") return !c.personal;
    return false;
  }

  async function storeDocument(ctx, tx, category, file, note) {
    const path = `private/tx/${tx.id}/${hex(12)}`;
    await col("private_blobs").insertOne({ path, data: file.data, content_type: file.contentType, size: file.data.length, transaction_id: tx.id, created_at: nowIso() });
    // One document per category (except "lainnya"/"bukti_bayar"); a new upload adds a version.
    const multi = ["lainnya", "bukti_bayar"].includes(category);
    let doc = multi ? null : await col("documents").findOne({ transaction_id: tx.id, category, is_deleted: { $ne: true } }, NO_ID);
    const version = doc ? (doc.current_version || 1) + 1 : 1;
    if (!doc) {
      doc = {
        id: "doc_" + hex(6), transaction_id: tx.id, category, title: (DOC_CATEGORIES[category] || {}).label || category,
        current_version: 1, status: "uploaded", reject_reason: "", filename: file.filename, content_type: file.contentType, size: file.data.length,
        uploaded_by: ctx.actor.name, uploaded_by_id: ctx.actor.id, uploaded_by_role: ctx.actor.role || "admin", note: str(note).slice(0, 500),
        created_at: nowIso(), updated_at: nowIso(),
      };
      await col("documents").insertOne({ ...doc });
    } else {
      await col("documents").updateOne({ id: doc.id }, { $set: {
        current_version: version, status: "uploaded", reject_reason: "", filename: file.filename, content_type: file.contentType,
        size: file.data.length, uploaded_by: ctx.actor.name, uploaded_by_id: ctx.actor.id, uploaded_by_role: ctx.actor.role || "admin",
        note: str(note).slice(0, 500), updated_at: nowIso() } });
    }
    await col("document_versions").insertOne({
      id: uuid(), document_id: doc.id, transaction_id: tx.id, version, path, filename: file.filename, content_type: file.contentType,
      size: file.data.length, uploaded_by: ctx.actor.name, uploaded_by_id: ctx.actor.id, at: nowIso(),
    });
    await audit(ctx, "document.uploaded", "documents", doc.id, null, { category, version, filename: file.filename, size: file.data.length });
    return { ...doc, current_version: version };
  }

  route("POST", "/api/tx/:id/documents", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    const category = str(ctx.query.get("category"));
    if (!permissions(role, tx).upload_doc || !mayUpload(role, category)) throw new HttpError(403, "Anda tidak bisa mengunggah dokumen jenis ini");
    const file = await readPrivateFile(ctx);
    const doc = await storeDocument(ctx, tx, category, file, ctx.query.get("note"));
    await addEvent(ctx, tx, { kind: "document", to: "uploaded", note: `${doc.title} versi ${doc.current_version} diunggah`, doc_ids: [doc.id] });
    const recips = txParties(tx).filter((x) => x !== ctx.actor.id && !(x === tx.agent_id && (DOC_CATEGORIES[category] || {}).personal));
    await notify(recips, { title: `Dokumen diunggah: ${doc.title}`, body: tx.code, tx });
    return doc;
  });

  route("GET", "/api/tx/:id/documents/:did/versions", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    const doc = await col("documents").findOne({ id: ctx.params.did, transaction_id: tx.id }, NO_ID);
    if (!doc || (role === "agent" && (DOC_CATEGORIES[doc.category] || {}).personal)) throw new HttpError(404, "Dokumen tidak ditemukan");
    const versions = await col("document_versions").find({ document_id: doc.id }, NO_ID).sort({ version: -1 }).toArray();
    const access = await col("audit_logs").find({ entity: "documents", entity_id: doc.id }, NO_ID).sort({ at: -1 }).limit(100).toArray();
    return {
      versions: versions.map((v) => ({ ...v, path: undefined })),
      access: role === "agent" ? [] : access.map((l) => ({ at: l.at, action: l.action, by: l.actor_email || l.actor_id, role: l.actor_role })),
    };
  });

  route("GET", "/api/tx/:id/documents/:did/download", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    const doc = await col("documents").findOne({ id: ctx.params.did, transaction_id: tx.id }, NO_ID);
    if (!doc || (role === "agent" && (DOC_CATEGORIES[doc.category] || {}).personal)) throw new HttpError(404, "Dokumen tidak ditemukan");
    const v = int(ctx.query.get("v"), doc.current_version);
    const ver = await col("document_versions").findOne({ document_id: doc.id, version: v }, NO_ID);
    if (!ver) throw new HttpError(404, "Versi tidak ditemukan");
    await audit(ctx, "document.downloaded", "documents", doc.id, null, { version: v });
    return sendBlob(ver.path, ver.filename);
  });

  route("PATCH", "/api/tx/:id/documents/:did", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).verify_doc) throw new HttpError(403, "Hanya developer atau admin yang memverifikasi dokumen");
    const doc = await col("documents").findOne({ id: ctx.params.did, transaction_id: tx.id }, NO_ID);
    if (!doc) throw new HttpError(404, "Dokumen tidak ditemukan");
    const b = await readJson(ctx.req);
    const reason = str(b.reason).trim().slice(0, 500);
    if (!["verify", "reject"].includes(b.action)) throw new HttpError(400, "Aksi tidak valid");
    if (b.action === "reject" && !reason) throw new HttpError(400, "Tulis alasan penolakan");
    const set = { status: b.action === "verify" ? "verified" : "rejected", reject_reason: b.action === "reject" ? reason : "", checked_by: ctx.actor.name, checked_at: nowIso(), updated_at: nowIso() };
    await col("documents").updateOne({ id: doc.id }, { $set: set });
    await addEvent(ctx, tx, { kind: "document", to: set.status, note: `${doc.title}: ${set.status === "verified" ? "diverifikasi" : `ditolak (${reason})`}`, doc_ids: [doc.id] });
    await audit(ctx, `document.${b.action}`, "documents", doc.id, { status: doc.status }, set);
    await notify([doc.uploaded_by_id].filter((x) => x && !x.startsWith("admin:")), {
      title: `Dokumen ${doc.title} ${set.status === "verified" ? "diverifikasi" : "ditolak"}`, body: reason, tx, kind: set.status === "verified" ? "success" : "warning",
    });
    return { ok: true };
  });

  // =========================================================================
  // Appointments (survey, akad, serah terima)
  // =========================================================================
  const APPT_KINDS = { survey: "Survei lokasi", akad: "Akad", handover: "Serah terima", notary: "Pertemuan notaris", other: "Lainnya" };

  route("POST", "/api/tx/:id/appointments", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).schedule) throw new HttpError(403, "Hanya developer atau admin yang membuat jadwal");
    const b = await readJson(ctx.req);
    if (!APPT_KINDS[b.kind]) throw new HttpError(400, "Jenis jadwal tidak valid");
    const at = new Date(str(b.at));
    if (isNaN(at)) throw new HttpError(400, "Tanggal dan jam tidak valid");
    const ap = {
      id: "apt_" + hex(6), transaction_id: tx.id, kind: b.kind, kind_label: APPT_KINDS[b.kind], at: at.toISOString(),
      place: str(b.place).trim().slice(0, 300), notary: str(b.notary).trim().slice(0, 150), note: str(b.note).trim().slice(0, 500),
      status: "scheduled", created_by: ctx.actor.name, created_at: nowIso(),
    };
    await col("appointments").insertOne({ ...ap });
    if (b.kind === "akad") await col("transactions").updateOne({ id: tx.id }, { $set: { akad_at: ap.at, contract_status: "akad_scheduled" } });
    if (b.kind === "handover") await col("transactions").updateOne({ id: tx.id }, { $set: { handover_at: ap.at, handover_status: "scheduled" } });
    await addEvent(ctx, tx, { kind: "appointment", to: "scheduled", note: `${ap.kind_label}: ${at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} ${ap.place}` });
    await audit(ctx, "appointment.created", "appointments", ap.id, null, ap);
    await notify(txParties(tx).filter((x) => x !== ctx.actor.id), { title: `Jadwal ${ap.kind_label.toLowerCase()} ditentukan`, body: `${at.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}, ${ap.place}`, tx, kind: "action" });
    return ap;
  });

  route("PATCH", "/api/tx/:id/appointments/:aid", async (ctx) => {
    const { tx, role } = await loadTx(ctx, ctx.params.id);
    if (!permissions(role, tx).schedule) throw new HttpError(403, "Hanya developer atau admin yang mengubah jadwal");
    const ap = await col("appointments").findOne({ id: ctx.params.aid, transaction_id: tx.id }, NO_ID);
    if (!ap) throw new HttpError(404, "Jadwal tidak ditemukan");
    const b = await readJson(ctx.req);
    const set = { updated_at: nowIso() };
    if (b.status !== undefined) {
      if (!["scheduled", "done", "cancelled"].includes(b.status)) throw new HttpError(400, "Status jadwal tidak valid");
      set.status = b.status;
    }
    if (b.at !== undefined) {
      const at = new Date(str(b.at));
      if (isNaN(at)) throw new HttpError(400, "Tanggal tidak valid");
      set.at = at.toISOString();
    }
    if (b.place !== undefined) set.place = str(b.place).slice(0, 300);
    await col("appointments").updateOne({ id: ap.id }, { $set: set });
    await addEvent(ctx, tx, { kind: "appointment", to: set.status || "rescheduled", note: `${ap.kind_label} ${set.status === "done" ? "selesai" : set.status === "cancelled" ? "dibatalkan" : "diubah"}` });
    await audit(ctx, "appointment.updated", "appointments", ap.id, ap, set);
    await notify(txParties(tx).filter((x) => x !== ctx.actor.id), { title: `Jadwal ${ap.kind_label.toLowerCase()} diperbarui`, tx });
    return { ok: true };
  });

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
    return list.map((c) => ({ ...c, agent_name: (names.get(c.agent_id) || {}).name || "" }));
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
      if (com.status === "paid") throw new HttpError(409, "Komisi sudah dibayar");
      if (!reason) throw new HttpError(400, "Perubahan nominal komisi wajib disertai alasan");
      set.amount = Math.max(0, Math.round(num(b.amount)));
      action = `Nominal diubah dari ${formatPrice(com.amount)} ke ${formatPrice(set.amount)}`;
    } else if (b.action === "approve") {
      if (com.status !== "potential") throw new HttpError(409, "Hanya komisi potensial yang bisa disetujui");
      set.status = "approved";
      action = "Komisi disetujui";
    } else if (b.action === "pay") {
      if (com.status !== "approved") throw new HttpError(409, "Setujui komisi sebelum menandai dibayar");
      set.status = "paid";
      set.paid_at = nowIso();
      action = "Komisi ditandai dibayar";
    } else if (b.action === "cancel") {
      if (com.status === "paid") throw new HttpError(409, "Komisi sudah dibayar");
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
      variants: units.map((u) => ({ price: u.price, lt: u.lt || 0, lb: u.lb || 0, kt: u.kt || 0, status: u.status })),
    };
  }
  function listingFromProperty(d) {
    const s = d.specs || {};
    const kt = rangeOf(s.kt), km = rangeOf(s.km), lt = rangeOf(s.lt), lb = rangeOf(s.lb);
    return {
      kind: "listing", id: d.id, title: d.title, name: d.title, url: `/properti/${d.id}`, location: d.location || "", city: d.city || "",
      category: TYPE_TO_CAT[str(d.type).toLowerCase()] || "lainnya", condition: d.condition || "", image: d.image || "",
      price_from: d.price_value || 0, price_from_label: d.price || "", by: d.developer || "Huniaja", verified: d.verified === true,
      developer_id: "", featured: d.tier === "featured" || d.tier === "premium", views: d.views || 0, created_at: d.created_at || "", updated_at: d.updated_at || "",
      unit_available: null, lt, lb, kt, km,
      variants: [{ price: d.price_value || 0, lt: lt[1], lb: lb[1], kt: kt[1], status: "available" }],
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
    const f = { pmin: n("price_min"), pmax: n("price_max"), ltmin: n("lt_min"), ltmax: n("lt_max"), lbmin: n("lb_min"), lbmax: n("lb_max"), kt: n("kt_min") };
    const unitFilter = Object.values(f).some((v) => v !== null) || avail;
    // A unit without a size or room count does not match a filter on that field.
    const known = (v, min, max) => (min === null && max === null) || (v > 0 && (min === null || v >= min) && (max === null || v <= max));
    const fits = (u) =>
      (f.pmin === null || u.price >= f.pmin) && (f.pmax === null || u.price <= f.pmax) &&
      known(u.lt || 0, f.ltmin, f.ltmax) && known(u.lb || 0, f.lbmin, f.lbmax) && known(u.kt || 0, f.kt, null) &&
      (!avail || u.status === "available");
    const out = [];
    for (const l of catalog) {
      if (kind && l.kind !== kind) continue;
      if (condition && str(l.condition).toLowerCase() !== condition) continue;
      if (q && !`${l.title} ${l.location} ${l.city} ${l.by} ${l.address || ""}`.toLowerCase().includes(q)) continue;
      if (city && str(l.city).toLowerCase() !== city && slugify(l.city) !== city) continue;
      if (category && l.category !== category) continue;
      if (developer && l.developer_id !== developer) continue;
      const matched = unitFilter ? l.variants.filter(fits) : l.variants;
      if (unitFilter && !matched.length) continue;
      const prices = matched.map((u) => u.price).filter((x) => x > 0);
      const { variants, ...rest } = l;
      out.push({ ...rest, matched_units: matched.length, match_price: prices.length ? Math.min(...prices) : l.price_from || 0 });
    }
    return out;
  }

  // /api/search covers projects and Huniaja listings; /api/search/projects only marketplace projects.
  for (const [path, withProperties] of [["/api/search", true], ["/api/search/projects", false]]) route("GET", path, async (ctx) => {
    const qp = (k) => ctx.query.get(k);
    const catalog = await publicCatalog({ withProperties });
    const items = runSearch(catalog, qp);
    items.sort(SORTS[qp("sort")] || SORTS.newest);
    const per = Math.min(48, Math.max(1, int(qp("per_page"), 12)));
    const pages = Math.max(1, Math.ceil(items.length / per));
    const page = Math.min(pages, Math.max(1, int(qp("page"), 1)));
    // Facets come from the whole catalog so the filter lists stay stable.
    const cities = new Map();
    catalog.forEach((l) => l.city && cities.set(l.city, (cities.get(l.city) || 0) + 1));
    const cats = await loadCategories(false);
    return {
      items: items.slice((page - 1) * per, page * per), total: items.length, page, pages, per_page: per,
      facets: {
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
    for (const c of ["documents", "payments", "invoices", "commissions", "transaction_events", "appointments", "messages", "notifications"]) {
      await col(c).deleteMany({ transaction_id: tx.id });
    }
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
    await col("user_favorites").deleteMany({ property_id: p.id });
    for (const c of ["property_documents", "property_prices", "property_availability", "agent_developer_partnerships", "agent_referrals"]) await col(c).deleteMany({ project_id: p.id });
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
  hooks.afterUserDelete = async (userId) => {
    for (const c of ["developers", "agents", "user_favorites", "notifications", "complaints"]) await col(c).deleteMany({ user_id: userId });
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
    const limit = Math.min(500, Math.max(1, int(ctx.query.get("limit"), 200)));
    return col("audit_logs").find(query, NO_ID).sort({ at: -1 }).limit(limit).toArray();
  });

  // Reference data for the frontend.
  route("GET", "/api/meta", async () => ({
    stages: STAGES.map(([key, label, owner]) => ({ key, label, owner })),
    tx_types: Object.entries(TX_TYPES).map(([key, t]) => ({ key, label: t.label, flow: flowFor(key) })),
    payment_kinds: Object.entries(PAYMENT_KINDS).map(([key, label]) => ({ key, label })),
    doc_categories: Object.entries(DOC_CATEGORIES).map(([key, c]) => ({ key, label: c.label, personal: !!c.personal })),
    unit_status: UNIT_STATUS, lead_status: LEAD_STATUS, sub_status: SUB_STATUS, sub_labels: SUB_LABEL, appointment_kinds: APPT_KINDS,
  }));

  return hooks;
}

module.exports = { register, STAGES, TX_TYPES, flowFor, DOC_CATEGORIES };
