/*
 * Huniaja API — Node.js port of backend/ (FastAPI), same routes and responses,
 * so the frontend works unchanged. Built for Hostinger "Web Apps" (Node.js).
 *
 * Env:
 *   MONGO_URL       (required) MongoDB Atlas connection string
 *   DB_NAME         database name (default "huniaja")
 *   ADMIN_EMAIL     admin login email (default "admin@huniaja.com")
 *   ADMIN_PASSWORD  admin login password; admin login is disabled when unset
 *   CORS_ORIGINS    comma-separated site origins allowed to call the API
 *   PORT            set by the host (default 3000)
 *
 * Dependencies: mongodb, bcryptjs. Everything else is Node's standard library.
 */
"use strict";

const http = require("http");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const SEED_ARTICLES_URL =
  process.env.SEED_ARTICLES_URL ||
  "https://raw.githubusercontent.com/harryharth/huniaja.com/redesign-agen/backend/seed_articles.json";
const SESSION_COOKIE = "session_token";
const USER_SESSION_DAYS = 7;
const ADMIN_SESSION_HOURS = 24 * 7;
const MAX_JSON = 2 * 1024 * 1024;
const MAX_UPLOAD = 8 * 1024 * 1024;
const WA = "+62 851-1983-3362";

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
class HttpError extends Error {
  constructor(status, detail) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

const nowIso = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();
const sha256hex = (s) => crypto.createHash("sha256").update(s).digest("hex");

// JSON with sorted keys, so a stored document hashes the same after a database round trip.
function stableJson(v) {
  if (v instanceof Date) return JSON.stringify(v.toISOString());
  if (Array.isArray(v)) return "[" + v.map(stableJson).join(",") + "]";
  if (v && typeof v === "object") {
    return "{" + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + stableJson(v[k])).join(",") + "}";
  }
  return JSON.stringify(v === undefined ? null : v);
}
const AUDIT_GENESIS = "huniaja-audit-genesis";
// Sent with every API response. The API serves JSON and private files only, never pages to frame.
const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Cross-Origin-Resource-Policy": "cross-origin",
};
function auditHash(entry) {
  const { _id, hash, ...rest } = entry;
  return sha256hex(stableJson(rest));
}

// Rolling request statistics per route and the last server errors, for the system health page.
function makeMetrics() {
  const started = Date.now();
  const routes = new Map();
  const errors = [];
  let total = 0;
  return {
    record(key, ms, status) {
      total++;
      const r = routes.get(key) || { key, count: 0, total_ms: 0, max_ms: 0, errors: 0, recent: [] };
      r.count++;
      r.total_ms += ms;
      r.max_ms = Math.max(r.max_ms, ms);
      if (status >= 500) r.errors++;
      r.recent.push(ms);
      if (r.recent.length > 200) r.recent.shift();
      routes.set(key, r);
    },
    error(key, message) {
      errors.unshift({ at: new Date().toISOString(), route: key, message: String(message || "").slice(0, 200) });
      if (errors.length > 50) errors.pop();
    },
    snapshot() {
      const list = [...routes.values()].map((r) => {
        const s = r.recent.slice().sort((a, b) => a - b);
        return { route: r.key, count: r.count, avg_ms: Math.round(r.total_ms / r.count), p95_ms: s.length ? s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] : 0, max_ms: r.max_ms, errors: r.errors };
      });
      return { since: new Date(started).toISOString(), uptime_s: Math.round((Date.now() - started) / 1000), requests: total, routes: list.sort((a, b) => b.p95_ms - a.p95_ms), errors: errors.slice() };
    },
  };
}
const hex = (n) => crypto.randomBytes(n).toString("hex");
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const iregex = (q) => ({ $regex: escapeRegex(q), $options: "i" });
const NO_ID = { projection: { _id: 0 } };

function clean(doc) {
  if (!doc) return doc;
  delete doc._id;
  delete doc.is_deleted;
  return doc;
}

function formatPrice(v) {
  return "Rp " + Math.round(Number(v) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function parseCookies(header) {
  const out = {};
  String(header || "")
    .split(";")
    .forEach((part) => {
      const i = part.indexOf("=");
      if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    });
  return out;
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > limit) {
        reject(new HttpError(413, "Ukuran data terlalu besar"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJson(req) {
  const buf = await readBody(req, MAX_JSON);
  if (!buf.length) return {};
  try {
    const v = JSON.parse(buf.toString("utf8"));
    return v && typeof v === "object" ? v : {};
  } catch (e) {
    throw new HttpError(422, "Body harus JSON yang valid");
  }
}

// Minimal multipart/form-data parser: returns the first file part named `field`.
function parseMultipartFile(buf, contentType, field) {
  const m = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType || "");
  if (!m) throw new HttpError(400, "Format upload tidak valid");
  const boundary = Buffer.from("--" + (m[1] || m[2]).trim());
  let pos = buf.indexOf(boundary);
  while (pos !== -1) {
    const start = pos + boundary.length;
    if (buf.slice(start, start + 2).toString() === "--") break;
    const headEnd = buf.indexOf("\r\n\r\n", start);
    if (headEnd === -1) break;
    const headers = buf.slice(start, headEnd).toString("utf8");
    const next = buf.indexOf(boundary, headEnd + 4);
    if (next === -1) break;
    const data = buf.slice(headEnd + 4, next - 2); // strip trailing \r\n
    const name = /name="([^"]*)"/i.exec(headers);
    if (name && name[1] === field) {
      const filename = /filename="([^"]*)"/i.exec(headers);
      const ctype = /content-type:\s*([^\r\n]+)/i.exec(headers);
      return {
        filename: filename ? filename[1] : "",
        contentType: ctype ? ctype[1].trim().toLowerCase() : "",
        data,
      };
    }
    pos = next;
  }
  throw new HttpError(422, "File tidak ditemukan pada field 'file'");
}

// Client IP behind Hostinger's proxy (first X-Forwarded-For entry).
// Alamat IP pengirim untuk batas laju. Entri pertama X-Forwarded-For bisa diisi bebas oleh pengirim;
// yang bisa dipercaya hanya entri yang ditambahkan proxy kita sendiri, dihitung dari kanan.
// TRUST_PROXY_HOPS = jumlah proxy di depan server. Kosong = perilaku lama (entri pertama), sampai jumlah
// proxy Hostinger dipastikan dari Kesehatan sistem (baris "Alamat IP pengunjung").
function ipOf(req) {
  const chain = String(req.headers["x-forwarded-for"] || "").split(",").map((x) => x.trim()).filter(Boolean);
  const hops = parseInt(process.env.TRUST_PROXY_HOPS || "", 10);
  if (chain.length && hops > 0) return chain[Math.max(0, chain.length - hops)];
  return chain[0] || (req.socket && req.socket.remoteAddress) || "";
}

// Isian formulir publik: hanya teks, angka dan ya/tidak; maksimal 40 kolom dan 2.000 karakter per kolom.
// Nilai lain (objek, daftar, null) dibuang.
function cleanPayload(p) {
  const out = {};
  for (const [k, v] of Object.entries(p || {}).slice(0, 40)) {
    const key = String(k).slice(0, 60);
    if (key.startsWith("_")) continue;
    if (typeof v === "string") out[key] = v.slice(0, 2000);
    else if (typeof v === "number" && Number.isFinite(v)) out[key] = v;
    else if (typeof v === "boolean") out[key] = v;
  }
  return out;
}

// In-memory counters for rate limits (per server process).
function makeLimiter() {
  const hits = new Map();
  const sweep = (now) => {
    if (hits.size > 20000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  };
  const get = (key) => {
    const h = hits.get(key);
    return h && h.reset >= Date.now() ? h : null;
  };
  return {
    count: (key) => (get(key) ? get(key).n : 0),
    add(key, windowMs) {
      const now = Date.now();
      let h = get(key);
      if (!h) {
        h = { n: 0, reset: now + windowMs };
        hits.set(key, h);
      }
      h.n++;
      sweep(now);
      return h.n;
    },
    clear: (key) => hits.delete(key),
    // Counts this call and throws 429 once `max` calls happened in the window.
    hit(key, max, windowMs) {
      if (this.add(key, windowMs) > max) throw new HttpError(429, "Terlalu banyak permintaan. Coba lagi beberapa menit lagi.");
    },
  };
}

const USER_ROLES = ["buyer", "agent", "developer"];
const normRole = (r) => (USER_ROLES.includes(r) ? r : "buyer"); // legacy "user" accounts are buyers
const ROLE_LABEL = { buyer: "Pembeli", agent: "Agen", developer: "Developer" };

// Never keep secrets in audit snapshots.
function scrub(doc) {
  if (!doc || typeof doc !== "object") return doc === undefined ? null : doc;
  const out = JSON.parse(JSON.stringify(doc, (k, v) => (Buffer.isBuffer(v) || (v && v.type === "Buffer") ? "[file]" : v)));
  for (const k of ["password_hash", "password", "token", "session_token", "_id", "data"]) delete out[k];
  return out;
}

function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || body[f] === "");
  if (missing.length) throw new HttpError(422, "Field wajib: " + missing.join(", "));
}

const str = (v, d = "") => (v === undefined || v === null ? d : String(v));
const int = (v, d = 0) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : d;
};
const bool = (v, d = false) => (v === undefined || v === null ? d : v === true || v === "true" || v === 1);
const strList = (v) => (Array.isArray(v) ? v.map((x) => String(x)) : []);
const objList = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);

// --- Models (mirror the pydantic models in admin_routes.py) -----------------
function propertyIn(b) {
  requireFields(b, ["title", "location"]);
  const s = b.specs && typeof b.specs === "object" ? b.specs : {};
  const out = {
    title: str(b.title),
    location: str(b.location),
    city: str(b.city, "Kab. Bogor"),
    type: str(b.type, "Rumah"),
    condition: str(b.condition, "Baru"),
    price_value: int(b.price_value, 500000000),
    installment: str(b.installment, "Angsuran mulai 3 Jutaan/bln"),
    image: str(b.image),
    gallery: strList(b.gallery),
    // Specs are kept as typed ("2–3", "60 m²"); empty ones are left out instead of invented.
    specs: Object.fromEntries(
      ["lt", "lb", "kt", "km", "lantai", "carport"]
        .filter((k) => s[k] !== undefined && s[k] !== null && String(s[k]).trim() !== "")
        .map((k) => [k, typeof s[k] === "number" ? s[k] : String(s[k]).trim()])
    ),
    description: str(b.description),
    facilities: strList(b.facilities),
    brosur_url: str(b.brosur_url),
    verified: bool(b.verified, false),
    tier: str(b.tier, "HH Pro"),
    status: str(b.status, "published"),
    sort_order: int(b.sort_order, 0),
  };
  if (b.listed_at !== undefined) out.listed_at = str(b.listed_at);
  // Extra listing details used by the redesigned detail page (kept when sent).
  if (Array.isArray(b.highlights)) out.highlights = strList(b.highlights);
  if (Array.isArray(b.access)) out.access = strList(b.access);
  if (b.developer !== undefined) out.developer = str(b.developer);
  if (b.source_url !== undefined) out.source_url = str(b.source_url);
  // Phase 2 completion: for sale or for rent, and the province/district used by search filters.
  if (b.offer_type !== undefined) out.offer_type = b.offer_type === "rent" ? "rent" : "sale";
  if (b.rent_period !== undefined) out.rent_period = b.rent_period === "tahun" ? "tahun" : "bulan";
  if (b.province !== undefined) out.province = str(b.province).slice(0, 80);
  if (b.district !== undefined) out.district = str(b.district).slice(0, 80);
  return out;
}

// Editable page content: one document per key, holding any JSON object.
const CONTENT_KEYS = ["settings", "home", "about", "careers", "faq", "kpr", "titip", "contact", "terms", "privacy"];
const SUBMISSION_TYPES = ["konsultasi", "karir", "kontak", "brosur", "titip"];

function bannerIn(b) {
  requireFields(b, ["title"]);
  return {
    title: str(b.title),
    subtitle: str(b.subtitle),
    accent: str(b.accent),
    image: str(b.image),
    tagline: str(b.tagline),
    eyebrow: str(b.eyebrow, "PROMO SPESIAL"),
    tag: str(b.tag, "HUNIAJA VOUCHER"),
    amount: str(b.amount),
    validity: str(b.validity),
    icon_name: str(b.icon_name, "Sparkles"),
    cta_label: str(b.cta_label),
    cta_href: str(b.cta_href),
    bg: str(b.bg, "bg-[#001DF3]"),
    status: str(b.status, "published"),
    sort_order: int(b.sort_order, 0),
  };
}

function articleIn(b) {
  requireFields(b, ["slug", "title", "excerpt"]);
  const out = {
    slug: str(b.slug),
    title: str(b.title),
    excerpt: str(b.excerpt),
    category: str(b.category, "Panduan"),
    date: str(b.date),
    read: str(b.read, "5 min"),
    image: str(b.image),
    tags: strList(b.tags),
    content: objList(b.content),
    status: str(b.status, "published"),
    sort_order: int(b.sort_order, 0),
  };
  if (b.author && typeof b.author === "object" && !Array.isArray(b.author)) {
    out.author = { name: str(b.author.name), role: str(b.author.role), initial: str(b.author.initial) };
  }
  return out;
}

// --- Chat: offline FAQ answers (same as FAQ_FALLBACK in server.py) ---------
const FAQ = [
  [["kontak", "hubungi", "wa", "whatsapp", "nomor"],
    `Kamu bisa chat tim Huniaja langsung di WhatsApp ${WA} (08.00-21.00 setiap hari).`],
  [["kpr", "cicilan", "simulasi", "pembiayaan", "dp"],
    "Kami dukung KPR Konvensional, Syariah, Subsidi FLPP, dan Rent-to-Own. Simulasi cicilan tersedia di halaman /kpr. " +
    "DP mulai 1% untuk FLPP, 10-20% bank umum, 15-20% Syariah. Proses SP3K 3-5 hari kerja."],
  [["dokumen", "syarat", "berkas"],
    "Dokumen KPR: KTP, KK, Slip Gaji 3 bulan, Rekening Koran 3 bulan, NPWP, Surat Pengangkatan (karyawan) atau SIUP/TDP (wirausaha)."],
  [["pasang iklan", "jual", "listing"],
    "Buka menu Pasang Iklan, isi form (foto, harga, spesifikasi, dokumen). Listing standar gratis untuk 5 unit pertama. " +
    "Tim kami verifikasi dalam 1x24 jam sebelum tayang."],
  [["beli", "cari", "properti"],
    "Buka menu Cari Properti, pakai filter (tipe, kota, harga, fasilitas). Survey rumah gratis — cukup chat WhatsApp tim dari halaman detail."],
  [["sertifikat", "shm", "hgb", "legal", "ajb", "pbg", "imb"],
    "SHM paling aman & kuat. HGB sah untuk apartemen/komersial. AJB dibuat di PPAT + balik nama BPN. " +
    "IMB kini diganti PBG. Biaya balik nama sekitar 1-2% harga transaksi."],
  [["akun", "daftar", "login", "password", "lupa"],
    "Daftar via tombol 'Masuk/Daftar' di header (manual atau via Google). Kalau lupa password, klik 'Lupa password?' di halaman Masuk — link reset dikirim ke email, valid 24 jam."],
  [["layanan", "potong rumput", "cleaning", "ac", "jaga rumah"],
    "Kami menyediakan Potong Rumput, Home Cleaning, Service AC, dan Jaga Rumah — semua bergaransi & dilayani mitra terverifikasi. Area saat ini: Jabodetabek & Bogor Raya."],
  [["serah terima", "handover", "garansi", "retensi"],
    "Saat serah terima cek fisik, sertifikat asli, meteran, dan buku garansi. Rumah baru dari developer: garansi struktur 5 tahun, non-struktur 3 bulan-1 tahun. Masa retensi biasanya 3-6 bulan."],
  [["harga", "biaya", "pajak", "bphtb"],
    "BPHTB pembeli 5% dari NJOP (dikurangi NJOP-TKP daerah). PPh Final penjual 2,5% dari nilai transaksi. Total pajak transaksi umumnya 5-8% harga rumah."],
];

function faqReply(msg) {
  const lo = String(msg || "").toLowerCase();
  for (const [keys, answer] of FAQ) if (keys.some((k) => lo.includes(k))) return answer;
  return (
    "Halo! Saat ini saya baru bisa jawab FAQ seputar layanan Huniaja " +
    "(beli/jual properti, KPR, legalitas, serah terima, akun & pembayaran, layanan rumah). " +
    `Untuk pertanyaan spesifik, silakan chat tim kami di WhatsApp ${WA}.`
  );
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------
function createApp({ db, client, hashPassword, checkPassword, config }) {
  const cfg = Object.assign(
    { adminEmail: "admin@huniaja.com", adminPassword: "", corsOrigins: [] },
    config || {}
  );
  const col = (name) => db.collection(name);
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const re = new RegExp(
      "^" +
        pattern.replace(/\/:(\w+)(\*)?/g, (_, k, star) => {
          keys.push(k);
          return star ? "/(.+)" : "/([^/]+)";
        }) +
        "/?$"
    );
    routes.push({ method, path: pattern, re, keys, handler });
  };

  // --- auth helpers ---------------------------------------------------------
  async function requireAdmin(ctx) {
    const auth = ctx.req.headers.authorization || "";
    if (!auth.startsWith("Bearer ")) throw new HttpError(401, "Missing bearer token");
    const token = auth.slice(7);
    const sess = await col("admin_sessions").findOne({ token }, NO_ID);
    if (!sess) throw new HttpError(401, "Invalid or expired token");
    const exp = sess.expires_at ? new Date(sess.expires_at) : null;
    if (exp && exp < new Date()) {
      await col("admin_sessions").deleteOne({ token });
      throw new HttpError(401, "Session expired");
    }
    // A removed admin loses access at once.
    const adm = sess.email ? await col("admin_users").findOne({ email: sess.email }, NO_ID) : null;
    if (sess.email && !adm) {
      await col("admin_sessions").deleteMany({ email: sess.email });
      throw new HttpError(401, "Akun admin sudah dihapus");
    }
    ctx.adminEmail = sess.email || "";
    // Admins from before roles existed keep full rights.
    ctx.adminRole = (adm && adm.role) || "super_admin";
    ctx.actor = { kind: "admin", id: "admin:" + ctx.adminEmail, email: ctx.adminEmail, role: ctx.adminRole, name: (adm && adm.name) || "Admin Huniaja" };
    return token;
  }

  async function requireSuperAdmin(ctx) {
    const token = await requireAdmin(ctx);
    if (ctx.adminRole !== "super_admin") throw new HttpError(403, "Hanya super admin yang boleh melakukan ini");
    return token;
  }

  const limiter = cfg.limiter || makeLimiter();

  // Keamanan login (authsec.js): diisi sesudah modul terdaftar di bawah; rute memakainya saat permintaan datang.
  // cfg.flags.loginSecurity === false hanya dipakai tes lama yang ditulis sebelum fitur ini.
  const authApi = {};
  const emailReady = () => !!(cfg.email && cfg.email.apiKey && cfg.email.from);

  // Permanent activity log. There is no API to edit or delete it, and every entry is
  // chained to the one before it (seq + prev_hash + hash, SHA-256), so a changed, removed
  // or inserted entry is detected by verifyAuditChain(). Writes are serialized so the
  // chain has no forks; a unique index on seq protects against a second server process.
  let auditQueue = Promise.resolve();
  let auditTip = null;
  async function loadAuditTip() {
    if (auditTip) return auditTip;
    const last = await col("audit_logs").find({ seq: { $gt: 0 } }, NO_ID).sort({ seq: -1 }).limit(1).toArray();
    auditTip = last[0] ? { seq: last[0].seq, hash: last[0].hash } : { seq: 0, hash: AUDIT_GENESIS };
    return auditTip;
  }
  async function writeAudit(entry, retry = true) {
    const tip = await loadAuditTip();
    const doc = { ...entry, seq: tip.seq + 1, prev_hash: tip.hash };
    doc.hash = auditHash(doc);
    try {
      await col("audit_logs").insertOne({ ...doc });
      auditTip = { seq: doc.seq, hash: doc.hash };
    } catch (e) {
      auditTip = null; // another process wrote first: reload the tip and try once more
      if (retry) return writeAudit(entry, false);
      throw e;
    }
  }
  function audit(ctx, action, entity, entityId, before, after, extra) {
    const a = ctx.actor || {};
    const entry = {
      id: uuid(),
      at: new Date(),
      actor_kind: a.kind || "public",
      actor_id: a.id || "",
      actor_email: a.email || "",
      actor_role: a.role || "",
      action,
      entity,
      entity_id: entityId == null ? "" : String(entityId),
      before: scrub(before),
      after: scrub(after),
      ip: ctx.req ? ipOf(ctx.req) : "",
      user_agent: ctx.req ? str(ctx.req.headers["user-agent"]).slice(0, 300) : "",
      source: ctx.source || "api",
      ...scrub(extra || {}),
    };
    const p = auditQueue.then(() => writeAudit(entry)).catch((e) => console.error("[audit] failed:", e.message));
    auditQueue = p;
    return p;
  }

  // Walks the whole chain in seq order. Entries written before the chain existed have no
  // seq and are counted as "legacy" (they cannot be verified).
  async function verifyAuditChain() {
    const started = Date.now();
    let prev = { seq: 0, hash: AUDIT_GENESIS };
    let checked = 0;
    let problem = null;
    for (;;) {
      const batch = await col("audit_logs").find({ seq: { $gt: prev.seq } }, NO_ID).sort({ seq: 1 }).limit(1000).toArray();
      if (!batch.length) break;
      for (const e of batch) {
        if (e.seq !== prev.seq + 1) problem = { seq: prev.seq + 1, kind: "missing", detail: `Catatan nomor ${prev.seq + 1} sampai ${e.seq - 1} hilang` };
        else if (e.prev_hash !== prev.hash) problem = { seq: e.seq, kind: "broken_link", detail: `Catatan nomor ${e.seq} tidak menyambung ke catatan sebelumnya` };
        else if (auditHash(e) !== e.hash) problem = { seq: e.seq, kind: "modified", detail: `Isi catatan nomor ${e.seq} berubah setelah ditulis` };
        if (problem) break;
        checked++;
        prev = { seq: e.seq, hash: e.hash };
      }
      if (problem) break;
    }
    const total = await col("audit_logs").countDocuments({});
    const chained = await col("audit_logs").countDocuments({ seq: { $gt: 0 } });
    return { ok: !problem, checked, chained, legacy: total - chained, last_seq: prev.seq, problem, at: nowIso(), ms: Date.now() - started };
  }

  // In-memory request statistics and recent server errors (reset on restart; no personal data).
  const metrics = makeMetrics();

  function userToken(ctx) {
    const c = ctx.cookies[SESSION_COOKIE];
    if (c) return c;
    const auth = ctx.req.headers.authorization || "";
    if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
    return null;
  }

  async function currentUser(ctx) {
    const token = userToken(ctx);
    if (!token) throw new HttpError(401, "Not authenticated");
    const sess = await col("user_sessions").findOne({ session_token: token }, NO_ID);
    if (!sess) throw new HttpError(401, "Session invalid");
    const exp = sess.expires_at ? new Date(sess.expires_at) : null;
    if (exp && exp < new Date()) throw new HttpError(401, "Session expired");
    const user = await col("users").findOne({ user_id: sess.user_id }, NO_ID);
    if (!user) throw new HttpError(401, "User not found");
    user.role = normRole(user.role);
    user.status = user.status || "active";
    ctx.actor = { kind: "user", id: user.user_id, email: user.email, role: user.role, name: user.name || user.email, status: user.status };
    return user;
  }

  function publicUser(u) {
    return {
      user_id: u.user_id, email: u.email, name: u.name || "", picture: u.picture || "", phone: u.phone || "",
      role: normRole(u.role), role_label: ROLE_LABEL[normRole(u.role)], status: u.status || "active",
      status_reason: u.status_reason || "", created_at: u.created_at || "",
      // Akun lama tidak punya kolom ini: tampil "belum terverifikasi", tetapi tidak dikunci.
      email_verified: u.email_verified === true || !!u.test_account,
    };
  }

  async function startUserSession(user) {
    const token = crypto.randomBytes(32).toString("base64url");
    await col("user_sessions").insertOne({
      user_id: user.user_id, session_token: token,
      expires_at: new Date(Date.now() + USER_SESSION_DAYS * 86400 * 1000), created_at: new Date(),
    });
    return token;
  }

  const sessionCookie = (value, maxAge) =>
    `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${maxAge}`;

  const listSorted = (name, query, limit = 500) =>
    col(name).find(query, NO_ID).sort({ sort_order: 1, created_at: -1 }).limit(limit).toArray();

  // --- root / status / chat -------------------------------------------------
  route("GET", "/api", async () => ({ message: "Huniaja API OK" }));

  // Sisa template lama, tidak dipakai website: pintu tulis publik ditutup.
  route("POST", "/api/status", async () => {
    throw new HttpError(410, "Endpoint ini tidak dipakai lagi");
  });
  route("GET", "/api/status", async (ctx) => {
    await requireAdmin(ctx);
    return col("status_checks").find({}, NO_ID).limit(1000).toArray();
  });

  route("POST", "/api/chat", async (ctx) => {
    limiter.hit("chat:" + ipOf(ctx.req), 60, 3600 * 1000);
    const b = await readJson(ctx.req);
    requireFields(b, ["message"]);
    const sessionId = str(b.session_id) || uuid();
    const message = str(b.message).slice(0, 4000);
    await col("chat_messages").insertOne({ session_id: sessionId, role: "user", content: message, created_at: new Date() });
    const reply = faqReply(message);
    await col("chat_messages").insertOne({
      session_id: sessionId, role: "assistant", content: reply, fallback: true, created_at: new Date(),
    });
    return { session_id: sessionId, reply };
  });

  // --- admin: auth ----------------------------------------------------------
  route("POST", "/api/admin/login", async (ctx) => {
    const b = await readJson(ctx.req);
    const email = str(b.email || cfg.adminEmail).trim().toLowerCase();
    const ip = ipOf(ctx.req);
    const kEmail = "admfail:" + email;
    const kIp = "admfailip:" + ip;
    if (limiter.count(kEmail) >= 10 || limiter.count(kIp) >= 30) {
      throw new HttpError(429, "Terlalu banyak percobaan masuk. Coba lagi 15 menit lagi.");
    }
    const user = await col("admin_users").findOne({ email }, NO_ID);
    const ok = user && (await checkPassword(str(b.password), user.password_hash));
    if (!ok) {
      limiter.add(kEmail, 15 * 60 * 1000);
      limiter.add(kIp, 15 * 60 * 1000);
      ctx.actor = { kind: "public", email };
      await audit(ctx, "admin.login_failed", "admin_user", email);
      throw new HttpError(401, "Email atau password salah");
    }
    limiter.clear(kEmail);
    // Langkah kedua: kode 6 digit ke email admin bila perangkat ini belum diingat (authsec.js).
    const step = await authApi.adminLoginStep(ctx, user, b);
    if (step) return step;
    return { token: await issueAdminSession(ctx, user) };
  });

  async function issueAdminSession(ctx, user) {
    const email = user.email;
    const token = hex(32);
    await col("admin_sessions").insertOne({
      token, email, created_at: nowIso(),
      expires_at: new Date(Date.now() + ADMIN_SESSION_HOURS * 3600 * 1000),
    });
    ctx.actor = { kind: "admin", id: "admin:" + email, email, role: user.role || "super_admin" };
    // second_step: code | device | email_off | off (lihat authsec.js)
    await audit(ctx, "admin.login", "admin_user", email, null, { second_step: ctx.loginCode || "" });
    return token;
  }

  route("POST", "/api/admin/logout", async (ctx) => {
    const token = await requireAdmin(ctx);
    await col("admin_sessions").deleteOne({ token });
    await audit(ctx, "admin.logout", "admin_user", ctx.adminEmail);
    return { ok: true };
  });

  route("GET", "/api/admin/me", async (ctx) => {
    await requireAdmin(ctx);
    const me = await col("admin_users").findOne({ email: ctx.adminEmail }, NO_ID);
    return { admin: true, email: ctx.adminEmail, name: (me && me.name) || "", role: ctx.adminRole };
  });

  route("PUT", "/api/admin/me/password", async (ctx) => {
    await requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const me = await col("admin_users").findOne({ email: ctx.adminEmail }, NO_ID);
    if (!me) throw new HttpError(404, "Akun admin tidak ditemukan");
    if (!(await checkPassword(str(b.current_password), me.password_hash))) {
      throw new HttpError(400, "Password lama salah");
    }
    const pw = str(b.new_password);
    if (pw.length < 8) throw new HttpError(400, "Password baru minimal 8 karakter");
    await col("admin_users").updateOne(
      { email: ctx.adminEmail },
      { $set: { password_hash: await hashPassword(pw), password_source: "dashboard", updated_at: nowIso() } }
    );
    // Sign out every other session of this admin.
    const token = ctx.req.headers.authorization.slice(7);
    await col("admin_sessions").deleteMany({ email: ctx.adminEmail, token: { $ne: token } });
    // Perangkat yang diingat untuk kode login ikut dilupakan.
    await authApi.forgetDevices(ctx.adminEmail);
    await audit(ctx, "admin.password_changed", "admin_user", ctx.adminEmail);
    return { ok: true };
  });

  // --- admin: admin accounts -------------------------------------------------
  route("GET", "/api/admin/admins", async (ctx) => {
    await requireAdmin(ctx);
    const list = await col("admin_users")
      .find({}, { projection: { _id: 0, password_hash: 0 } })
      .sort({ created_at: 1 })
      .toArray();
    return list.map((a) => ({
      email: a.email, name: a.name || "", created_at: a.created_at || "", me: a.email === ctx.adminEmail,
      role: a.role || "super_admin",
    }));
  });

  route("POST", "/api/admin/admins", async (ctx) => {
    await requireSuperAdmin(ctx);
    const b = await readJson(ctx.req);
    const email = str(b.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Email tidak valid");
    const pw = str(b.password);
    if (pw.length < 8) throw new HttpError(400, "Password minimal 8 karakter");
    const role = str(b.role, "admin");
    if (!["admin", "super_admin"].includes(role)) throw new HttpError(400, "Peran admin tidak valid");
    if (await col("admin_users").findOne({ email }, NO_ID)) throw new HttpError(409, "Email sudah terdaftar sebagai admin");
    const rec = {
      email, name: str(b.name).trim(), role, password_hash: await hashPassword(pw),
      password_source: "dashboard", created_at: nowIso(),
    };
    await col("admin_users").insertOne({ ...rec });
    await audit(ctx, "admin.created", "admin_user", email, null, rec);
    return { ok: true, email };
  });

  route("DELETE", "/api/admin/admins/:email", async (ctx) => {
    await requireSuperAdmin(ctx);
    const email = str(ctx.params.email).trim().toLowerCase();
    if (email === ctx.adminEmail) throw new HttpError(400, "Tidak bisa menghapus akun sendiri");
    if ((await col("admin_users").countDocuments({})) <= 1) throw new HttpError(400, "Minimal harus ada satu admin");
    const before = await col("admin_users").findOne({ email }, NO_ID);
    const r = await col("admin_users").deleteOne({ email });
    if (!r.deletedCount) throw new HttpError(404, "Admin tidak ditemukan");
    await col("admin_sessions").deleteMany({ email });
    await audit(ctx, "admin.deleted", "admin_user", email, before, null);
    return { ok: true };
  });

  // --- page content ---------------------------------------------------------
  route("GET", "/api/content", async () => {
    const docs = await col("site_content").find({ key: { $in: CONTENT_KEYS } }, NO_ID).toArray();
    const out = {};
    docs.forEach((d) => (out[d.key] = d.data));
    return out;
  });

  route("GET", "/api/admin/content", async (ctx) => {
    await requireAdmin(ctx);
    const docs = await col("site_content").find({ key: { $in: CONTENT_KEYS } }, NO_ID).toArray();
    const out = {};
    docs.forEach((d) => (out[d.key] = { data: d.data, updated_at: d.updated_at || "", updated_by: d.updated_by || "" }));
    return out;
  });

  route("PUT", "/api/admin/content/:key", async (ctx) => {
    await requireAdmin(ctx);
    const key = ctx.params.key;
    if (!CONTENT_KEYS.includes(key)) throw new HttpError(404, "Bagian konten tidak dikenal");
    const b = await readJson(ctx.req);
    if (!b.data || typeof b.data !== "object" || Array.isArray(b.data)) throw new HttpError(422, "Isi konten tidak valid");
    const rec = { key, data: b.data, updated_at: nowIso(), updated_by: ctx.adminEmail };
    const before = await col("site_content").findOne({ key }, NO_ID);
    await col("site_content").replaceOne({ key }, rec, { upsert: true });
    await audit(ctx, "content.updated", "site_content", key, before && before.data, rec.data);
    return rec;
  });

  route("DELETE", "/api/admin/content/:key", async (ctx) => {
    await requireAdmin(ctx);
    if (!CONTENT_KEYS.includes(ctx.params.key)) throw new HttpError(404, "Bagian konten tidak dikenal");
    const before = await col("site_content").findOne({ key: ctx.params.key }, NO_ID);
    await col("site_content").deleteOne({ key: ctx.params.key });
    await audit(ctx, "content.reset", "site_content", ctx.params.key, before && before.data, null);
    return { ok: true };
  });

  // --- admin: upload (stored in MongoDB) ------------------------------------
  route("POST", "/api/admin/upload", async (ctx) => {
    await requireAdmin(ctx);
    const buf = await readBody(ctx.req, MAX_UPLOAD + 64 * 1024);
    const file = parseMultipartFile(buf, ctx.req.headers["content-type"], "file");
    const ct = file.contentType;
    if (!(ct.startsWith("image/") || ct === "application/pdf") || ct.includes("svg")) {
      throw new HttpError(400, "Hanya file gambar (JPG/PNG/WebP) atau PDF");
    }
    if (file.data.length > MAX_UPLOAD) throw new HttpError(413, "Ukuran file maksimal 8 MB");
    const ext = file.filename.includes(".")
      ? file.filename.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "bin"
      : "bin";
    const p = `huniaja/uploads/admin/${hex(16)}.${ext}`;
    await col("file_blobs").replaceOne(
      { path: p },
      { path: p, data: file.data, content_type: ct, size: file.data.length, created_at: nowIso() },
      { upsert: true }
    );
    await col("files").insertOne({
      id: uuid(), storage_path: p, original_filename: file.filename, content_type: ct,
      size: file.data.length, is_deleted: false, created_at: nowIso(),
    });
    await audit(ctx, "file.uploaded", "file", p, null, { filename: file.filename, content_type: ct, size: file.data.length });
    return { url: `/api/files/${p}`, path: p };
  });

  // --- admin: stats ---------------------------------------------------------
  route("GET", "/api/admin/stats", async (ctx) => {
    await requireAdmin(ctx);
    const live = { is_deleted: { $ne: true } };
    const props = await col("properties").find(live, { projection: { views: 1, likes: 1 } }).toArray();
    return {
      properties: {
        total: props.length,
        published: await col("properties").countDocuments({ ...live, status: "published" }),
        views: props.reduce((s, p) => s + (Number(p.views) || 0), 0),
        likes: props.reduce((s, p) => s + (Number(p.likes) || 0), 0),
      },
      articles: {
        total: await col("articles").countDocuments(live),
        published: await col("articles").countDocuments({ ...live, status: "published" }),
      },
      banners: { total: await col("banners").countDocuments(live) },
      submissions: {
        total: await col("submissions").countDocuments({}),
        new: await col("submissions").countDocuments({ status: "new" }),
        by_type: Object.fromEntries(
          await Promise.all(
            SUBMISSION_TYPES.map(async (t) => [t, await col("submissions").countDocuments({ type: t, status: "new" })])
          )
        ),
      },
      users: { total: await col("users").countDocuments({}) },
    };
  });

  // --- admin: CRUD for properties, banners, articles ------------------------
  function crud(name, model, searchFields, extra) {
    const base = `/api/admin/${name}`;
    route("GET", base, async (ctx) => {
      await requireAdmin(ctx);
      const query = { is_deleted: { $ne: true } };
      const q = ctx.query.get("q");
      const status = ctx.query.get("status");
      if (status && name === "properties") query.status = status;
      if (q && searchFields.length) query.$or = searchFields.map((f) => ({ [f]: iregex(q) }));
      return (await listSorted(name, query, name === "banners" ? 200 : 500)).map(clean);
    });
    route("POST", base, async (ctx) => {
      await requireAdmin(ctx);
      const rec = model(await readJson(ctx.req));
      rec.id = uuid();
      if (extra) extra(rec, true);
      rec.is_deleted = false;
      rec.created_at = nowIso();
      rec.updated_at = rec.created_at;
      await col(name).insertOne({ ...rec });
      await audit(ctx, `${name}.created`, name, rec.id, null, rec);
      return clean(rec);
    });
    route("PUT", `${base}/:id`, async (ctx) => {
      await requireAdmin(ctx);
      const upd = model(await readJson(ctx.req));
      if (extra) extra(upd, false);
      upd.updated_at = nowIso();
      const before = await col(name).findOne({ id: ctx.params.id }, NO_ID);
      const r = await col(name).updateOne({ id: ctx.params.id }, { $set: upd });
      if (!r.matchedCount) throw new HttpError(404, "Not found");
      const after = await col(name).findOne({ id: ctx.params.id }, NO_ID);
      await audit(ctx, `${name}.updated`, name, ctx.params.id, before, after);
      return clean(after);
    });
    route("DELETE", `${base}/:id`, async (ctx) => {
      await requireAdmin(ctx);
      const set = { is_deleted: true };
      if (name === "properties") set.updated_at = nowIso();
      await col(name).updateOne({ id: ctx.params.id }, { $set: set });
      await audit(ctx, `${name}.deleted`, name, ctx.params.id);
      return { ok: true };
    });
  }

  crud("properties", propertyIn, ["title", "location", "city"], (rec, isNew) => {
    rec.price = formatPrice(rec.price_value);
    if (isNew) {
      rec.views = 0;
      rec.likes = 0;
    }
  });
  crud("banners", bannerIn, []);
  crud("articles", articleIn, ["title", "slug"], (rec, isNew) => {
    if (isNew) {
      rec.views = 0;
      rec.likes = 0;
    }
  });

  route("PATCH", "/api/admin/properties/:id/publish", async (ctx) => {
    await requireAdmin(ctx);
    const doc = await col("properties").findOne({ id: ctx.params.id }, NO_ID);
    if (!doc) throw new HttpError(404, "Not found");
    const status = doc.status === "published" ? "draft" : "published";
    await col("properties").updateOne({ id: ctx.params.id }, { $set: { status, updated_at: nowIso() } });
    await audit(ctx, "properties.publish_toggled", "properties", ctx.params.id, { status: doc.status }, { status });
    return { status };
  });

  // --- admin: submissions ---------------------------------------------------
  route("GET", "/api/admin/submissions", async (ctx) => {
    await requireAdmin(ctx);
    const query = {};
    if (ctx.query.get("type")) query.type = ctx.query.get("type");
    if (ctx.query.get("status")) query.status = ctx.query.get("status");
    return col("submissions").find(query, NO_ID).sort({ created_at: -1 }).limit(500).toArray();
  });

  route("PATCH", "/api/admin/submissions/:id", async (ctx) => {
    await requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const upd = {};
    if (b.status !== undefined) upd.status = str(b.status);
    if (b.notes !== undefined) upd.notes = str(b.notes);
    upd.updated_at = nowIso();
    const before = await col("submissions").findOne({ id: ctx.params.id }, NO_ID);
    const r = await col("submissions").updateOne({ id: ctx.params.id }, { $set: upd });
    if (!r.matchedCount) throw new HttpError(404, "Not found");
    await audit(ctx, "submission.updated", "submissions", ctx.params.id,
      before && { status: before.status, notes: before.notes }, upd);
    return { ok: true };
  });

  route("DELETE", "/api/admin/submissions/:id", async (ctx) => {
    await requireAdmin(ctx);
    const before = await col("submissions").findOne({ id: ctx.params.id }, NO_ID);
    await col("submissions").deleteOne({ id: ctx.params.id });
    await audit(ctx, "submission.deleted", "submissions", ctx.params.id, before, null);
    return { ok: true };
  });

  // --- admin: users ---------------------------------------------------------
  route("GET", "/api/admin/users", async (ctx) => {
    await requireAdmin(ctx);
    const q = ctx.query.get("q");
    const role = ctx.query.get("role");
    const status = ctx.query.get("status");
    const query = {};
    if (q) query.$or = [{ email: iregex(q) }, { name: iregex(q) }];
    let list = await col("users")
      .find(query, { projection: { _id: 0, password_hash: 0 } })
      .sort({ created_at: -1 })
      .limit(1000)
      .toArray();
    list = list.map((u) => ({ ...u, role: normRole(u.role), status: u.status || "active" }));
    if (role) list = list.filter((u) => u.role === role);
    if (status) list = list.filter((u) => u.status === status);
    // Profile details for developer/agent verification.
    const ids = list.map((u) => u.user_id);
    const devs = await col("developers").find({ user_id: { $in: ids } }, NO_ID).toArray();
    const agents = await col("agents").find({ user_id: { $in: ids } }, NO_ID).toArray();
    const dMap = new Map(devs.map((d) => [d.user_id, d]));
    const aMap = new Map(agents.map((a) => [a.user_id, a]));
    return list.slice(0, 500).map((u) => ({ ...u, developer: dMap.get(u.user_id) || null, agent: aMap.get(u.user_id) || null }));
  });

  route("POST", "/api/admin/users", async (ctx) => {
    await requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const email = str(b.email).trim().toLowerCase();
    if (!email.includes("@") || !email.includes(".")) throw new HttpError(400, "Email tidak valid");
    if (str(b.password).length < 6) throw new HttpError(400, "Password minimal 6 karakter");
    let role = str(b.role, "buyer");
    if (role === "user") role = "buyer";
    if (!USER_ROLES.includes(role)) throw new HttpError(400, "Role tidak valid");
    if (await col("users").findOne({ email }, NO_ID)) throw new HttpError(409, "Email sudah terdaftar");
    const userId = `user_${hex(6)}`;
    const rec = {
      user_id: userId, email, name: str(b.name) || email.split("@")[0], picture: "", role, status: "active",
      phone: str(b.phone), password_hash: await hashPassword(str(b.password)), auth_type: "password", created_at: nowIso(),
    };
    await col("users").insertOne({ ...rec });
    await ensureRoleProfile(rec, b);
    await audit(ctx, "user.created_by_admin", "users", userId, null, rec);
    return { ok: true, user_id: userId, email };
  });

  route("DELETE", "/api/admin/users/:id", async (ctx) => {
    await requireSuperAdmin(ctx);
    const before = await col("users").findOne({ user_id: ctx.params.id }, { projection: { _id: 0, password_hash: 0 } });
    if (!before) throw new HttpError(404, "User tidak ditemukan");
    if (cfg.beforeUserDelete) await cfg.beforeUserDelete(ctx.params.id);
    const r = await col("users").deleteOne({ user_id: ctx.params.id });
    if (!r.deletedCount) throw new HttpError(404, "User tidak ditemukan");
    await col("user_sessions").deleteMany({ user_id: ctx.params.id });
    if (cfg.afterUserDelete) await cfg.afterUserDelete(ctx.params.id);
    await audit(ctx, "user.deleted", "users", ctx.params.id, before, null);
    return { ok: true };
  });

  // Approve, reject or suspend a developer/agent (or any account).
  route("PATCH", "/api/admin/users/:id/verify", async (ctx) => {
    await requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const status = str(b.status);
    if (!["active", "rejected", "suspended", "pending"].includes(status)) throw new HttpError(400, "Status tidak valid");
    const reason = str(b.reason).trim().slice(0, 500);
    if (["rejected", "suspended"].includes(status) && !reason) throw new HttpError(400, "Tulis alasannya");
    const before = await col("users").findOne({ user_id: ctx.params.id }, { projection: { _id: 0, password_hash: 0 } });
    if (!before) throw new HttpError(404, "User tidak ditemukan");
    // Mitra/developer baru disetujui hanya bila emailnya sudah diverifikasi (tidak berlaku selama email belum aktif).
    if (status === "active" && (before.status || "active") !== "active" && ["agent", "developer"].includes(normRole(before.role))) {
      authApi.ownerGate(before, "akun ini");
    }
    const set = { status, status_reason: reason, verified_at: status === "active" ? nowIso() : "", verified_by: ctx.adminEmail };
    await col("users").updateOne({ user_id: ctx.params.id }, { $set: set });
    if (status === "suspended") await col("user_sessions").deleteMany({ user_id: ctx.params.id });
    await audit(ctx, "user.verification_changed", "users", ctx.params.id,
      { status: before.status || "active", status_reason: before.status_reason || "" }, set);
    if (cfg.onUserVerified) await cfg.onUserVerified(before, status, reason);
    return { ok: true, status };
  });

  // Developer and agent accounts get a profile document next to the user.
  async function ensureRoleProfile(user, b) {
    const role = normRole(user.role);
    if (role === "developer" && !(await col("developers").findOne({ user_id: user.user_id }, NO_ID))) {
      await col("developers").insertOne({
        id: "dev_" + hex(6), user_id: user.user_id, company_name: str(b.company_name || b.company).trim().slice(0, 150),
        nib: str(b.nib).trim().slice(0, 40), address: str(b.address).trim().slice(0, 300),
        phone: str(b.phone).trim().slice(0, 30), website: str(b.website).trim().slice(0, 200), created_at: nowIso(),
      });
    }
    if (role === "agent" && !(await col("agents").findOne({ user_id: user.user_id }, NO_ID))) {
      let code;
      for (let i = 0; i < 5; i++) {
        code = "AG" + hex(3).toUpperCase();
        if (!(await col("agents").findOne({ agent_code: code }, NO_ID))) break;
      }
      await col("agents").insertOne({
        id: "agt_" + hex(6), user_id: user.user_id, agent_code: code,
        agency: str(b.agency).trim().slice(0, 150), phone: str(b.phone).trim().slice(0, 30),
        area: str(b.area).trim().slice(0, 150), created_at: nowIso(),
      });
    }
  }

  // --- public ---------------------------------------------------------------
  route("GET", "/api/properties", async (ctx) => {
    const query = { is_deleted: { $ne: true }, status: "published" };
    const city = ctx.query.get("city");
    if (city && city !== "Semua") query.city = city;
    if (ctx.query.get("type")) query.type = ctx.query.get("type");
    if (ctx.query.get("condition")) query.condition = ctx.query.get("condition");
    return (await listSorted("properties", query)).map(clean);
  });

  route("GET", "/api/properties/:id", async (ctx) => {
    const filter = { id: ctx.params.id, is_deleted: { $ne: true }, status: "published" };
    const doc = await col("properties").findOne(filter, NO_ID);
    if (!doc) throw new HttpError(404, "Not found");
    await col("properties").updateOne({ id: ctx.params.id }, { $inc: { views: 1 } });
    return clean(doc);
  });

  route("GET", "/api/banners", async () =>
    (await listSorted("banners", { is_deleted: { $ne: true }, status: "published" }, 50)).map(clean)
  );

  route("GET", "/api/articles", async (ctx) => {
    const query = { is_deleted: { $ne: true }, status: "published" };
    const q = ctx.query.get("q");
    const category = ctx.query.get("category");
    if (q) query.$or = [{ title: iregex(q) }, { excerpt: iregex(q) }, { tags: iregex(q) }];
    if (category && category !== "Semua") query.category = category;
    return (await listSorted("articles", query)).map(clean);
  });

  route("GET", "/api/articles/:slug", async (ctx) => {
    const filter = { slug: ctx.params.slug, is_deleted: { $ne: true }, status: "published" };
    const doc = await col("articles").findOne(filter, NO_ID);
    if (!doc) throw new HttpError(404, "Not found");
    await col("articles").updateOne({ slug: ctx.params.slug }, { $inc: { views: 1 } });
    return clean(doc);
  });

  route("POST", "/api/submissions/:type", async (ctx) => {
    const type = ctx.params.type;
    if (!SUBMISSION_TYPES.includes(type)) {
      throw new HttpError(400, "Invalid submission type");
    }
    limiter.hit("sub:" + ipOf(ctx.req), 30, 3600 * 1000);
    const raw = await readJson(ctx.req);
    // Kolom jebakan (honeypot) "_hp": tidak terlihat manusia. Terisi = bot; jawab seolah berhasil tanpa menyimpan.
    if (str(raw._hp || "").trim()) return { ok: true, id: uuid() };
    const payload = cleanPayload(raw);
    let userId = null;
    const token = ctx.cookies[SESSION_COOKIE];
    if (token) {
      const sess = await col("user_sessions").findOne({ session_token: token }, NO_ID);
      if (sess) userId = sess.user_id;
    }
    const rec = {
      id: uuid(), type, payload, user_id: userId, status: "new", notes: "",
      created_at: nowIso(), updated_at: nowIso(),
    };
    await col("submissions").insertOne({ ...rec });
    return { ok: true, id: rec.id };
  });

  route("GET", "/api/files/:path*", async (ctx) => {
    const doc = await col("file_blobs").findOne({ path: ctx.params.path });
    if (!doc) throw new HttpError(404, "Not found");
    const data = Buffer.isBuffer(doc.data) ? doc.data : Buffer.from(doc.data.buffer || doc.data);
    return {
      raw: data,
      headers: {
        "Content-Type": doc.content_type || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    };
  });

  // --- user accounts --------------------------------------------------------
  route("POST", "/api/auth/login", async (ctx) => {
    const b = await readJson(ctx.req);
    const email = str(b.email).trim().toLowerCase();
    if (!email.includes("@")) throw new HttpError(422, "Email tidak valid");
    const kEmail = "userfail:" + email;
    const kIp = "userfailip:" + ipOf(ctx.req);
    if (limiter.count(kEmail) >= 10 || limiter.count(kIp) >= 30) {
      throw new HttpError(429, "Terlalu banyak percobaan masuk. Coba lagi 15 menit lagi.");
    }
    const user = await col("users").findOne({ email }, NO_ID);
    const ok = user && user.password_hash && (await checkPassword(str(b.password), user.password_hash));
    if (!ok) {
      limiter.add(kEmail, 15 * 60 * 1000);
      limiter.add(kIp, 15 * 60 * 1000);
      ctx.actor = { kind: "public", email };
      await audit(ctx, "user.login_failed", "users", email);
      throw new HttpError(401, "Email atau password salah");
    }
    if (user.status === "suspended") throw new HttpError(403, "Akun ini dinonaktifkan. Hubungi tim Huniaja.");
    limiter.clear(kEmail);
    const token = await startUserSession(user);
    await col("users").updateOne({ user_id: user.user_id }, { $set: { last_login_at: nowIso() } });
    ctx.actor = { kind: "user", id: user.user_id, email: user.email, role: normRole(user.role) };
    await audit(ctx, "user.login", "users", user.user_id);
    return {
      setCookie: sessionCookie(token, USER_SESSION_DAYS * 86400),
      body: { ok: true, user: publicUser(user) },
    };
  });

  // Self sign-up. Buyers are active at once; developers and agents wait for verification.
  route("POST", "/api/auth/register", async (ctx) => {
    limiter.hit("register:" + ipOf(ctx.req), 10, 3600 * 1000);
    const b = await readJson(ctx.req);
    const email = str(b.email).trim().toLowerCase();
    const name = str(b.name).trim().slice(0, 120);
    const phone = str(b.phone).replace(/[^\d+]/g, "").slice(0, 20);
    const role = str(b.role, "buyer");
    if (!USER_ROLES.includes(role)) throw new HttpError(400, "Pilih jenis akun: pembeli, agen, atau developer");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Email tidak valid");
    if (name.length < 2) throw new HttpError(400, "Nama wajib diisi");
    if (phone.replace(/\D/g, "").length < 9) throw new HttpError(400, "Nomor HP tidak valid");
    const pw = str(b.password);
    if (pw.length < 8) throw new HttpError(400, "Password minimal 8 karakter");
    if (b.consent !== true) throw new HttpError(400, "Setujui Kebijakan Privasi dan Syarat & Ketentuan untuk mendaftar");
    if (role === "developer" && str(b.company_name).trim().length < 2) throw new HttpError(400, "Nama perusahaan wajib diisi");
    if (await col("users").findOne({ email }, NO_ID)) throw new HttpError(409, "Email sudah terdaftar. Silakan masuk.");
    const user = {
      user_id: `user_${hex(6)}`, email, name, phone, picture: "", role,
      status: role === "buyer" ? "active" : "pending", status_reason: "",
      password_hash: await hashPassword(pw), auth_type: "password", email_verified: false,
      consent: { privacy: true, terms: true, at: nowIso(), ip: ipOf(ctx.req) },
      created_at: nowIso(),
    };
    try {
      await col("users").insertOne({ ...user });
    } catch (e) {
      if (e && e.code === 11000) throw new HttpError(409, "Email sudah terdaftar. Silakan masuk.");
      throw e;
    }
    await ensureRoleProfile(user, { ...b, phone });
    ctx.actor = { kind: "user", id: user.user_id, email, role };
    await audit(ctx, "user.registered", "users", user.user_id, null, user);
    if (cfg.onRegistered) await cfg.onRegistered(user);
    // Link verifikasi email (24 jam). Gagal kirim tidak menggagalkan pendaftaran; bisa dikirim ulang dari Profil.
    const verify_email = await authApi.onRegistered(user);
    const token = await startUserSession(user);
    return { setCookie: sessionCookie(token, USER_SESSION_DAYS * 86400), body: { ok: true, user: publicUser(user), verify_email } };
  });

  // Google sign-in went through Emergent's auth service, which is not available here.
  route("POST", "/api/auth/session", async () => {
    throw new HttpError(501, "Login dengan Google belum tersedia. Silakan masuk dengan email dan password.");
  });

  route("GET", "/api/auth/me", async (ctx) => {
    const u = await currentUser(ctx);
    const out = publicUser(u);
    if (u.role === "agent") {
      const a = await col("agents").findOne({ user_id: u.user_id }, NO_ID);
      out.agent_code = (a && a.agent_code) || "";
    }
    if (u.role === "developer") {
      const d = await col("developers").findOne({ user_id: u.user_id }, NO_ID);
      out.company_name = (d && d.company_name) || "";
    }
    return out;
  });

  // Sign out of every device.
  route("POST", "/api/auth/logout-all", async (ctx) => {
    const u = await currentUser(ctx);
    await col("user_sessions").deleteMany({ user_id: u.user_id });
    await audit(ctx, "user.logout_all", "users", u.user_id);
    return { setCookie: sessionCookie("", 0), body: { ok: true } };
  });

  route("POST", "/api/auth/logout", async (ctx) => {
    const token = userToken(ctx);
    if (token) await col("user_sessions").deleteOne({ session_token: token });
    return { setCookie: sessionCookie("", 0), body: { ok: true } };
  });

  route("GET", "/api/user/favorites", async (ctx) => {
    const u = await currentUser(ctx);
    const favs = await col("user_favorites").find({ user_id: u.user_id }, NO_ID).sort({ created_at: -1 }).limit(500).toArray();
    const ids = favs.map((f) => f.property_id);
    const props = ids.length ? await col("properties").find({ id: { $in: ids } }, NO_ID).toArray() : [];
    // Marketplace projects can be saved too; they open on /proyek/:id.
    const projs = ids.length ? await col("projects").find({ id: { $in: ids } }, NO_ID).toArray() : [];
    projs.forEach((p) =>
      props.push({
        id: p.id, kind: "project", title: p.name, location: p.location, image: (p.images || [])[0] || "",
        price: p.price_from ? formatPrice(p.price_from) : "",
      })
    );
    const byId = new Map(props.map((p) => [p.id, p]));
    return ids.map((id) => byId.get(id) || { id, title: "(Properti sudah tidak tersedia)" });
  });

  route("POST", "/api/user/favorites/:id", async (ctx) => {
    const u = await currentUser(ctx);
    const filter = { user_id: u.user_id, property_id: ctx.params.id };
    if (await col("user_favorites").findOne(filter, NO_ID)) {
      await col("user_favorites").deleteOne(filter);
      return { ok: true, favorited: false };
    }
    await col("user_favorites").insertOne({ ...filter, created_at: nowIso() });
    return { ok: true, favorited: true };
  });

  route("GET", "/api/user/submissions", async (ctx) => {
    const u = await currentUser(ctx);
    return col("submissions")
      .find({ $or: [{ user_id: u.user_id }, { "payload.email": u.email }] }, NO_ID)
      .sort({ created_at: -1 })
      .limit(200)
      .toArray();
  });

  // --- marketplace: projects, units, leads, transactions, payments, documents,
  // commissions, notifications, chat, complaints, analytics, audit log -------
  const hooks = require("./marketplace").register({
    route, col, cfg, HttpError, readJson, readBody, parseMultipartFile, requireAdmin, requireSuperAdmin,
    currentUser, audit, verifyAuditChain, metrics, limiter, ipOf, publicUser, normRole, ROLE_LABEL, MAX_UPLOAD,
    // Mongo client for multi-document transactions (bookings); absent in the local test.
    dbClient: client || db.client || null,
    // Collection names, for the backup download.
    listCollections: typeof db.listCollections === "function"
      ? async () => (await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name)
      : null,
    util: { uuid, hex, nowIso, str, int, bool, strList, NO_ID, clean, iregex, formatPrice },
    auth: authApi,
  });
  cfg.onRegistered = hooks.onRegistered;
  cfg.onUserVerified = hooks.onUserVerified;
  cfg.beforeUserDelete = hooks.beforeUserDelete;
  cfg.afterUserDelete = hooks.afterUserDelete;

  // --- inquiry investor (halaman /investor-partnership): simpan ke Pengajuan + email ke tim -------
  require("./inquiry").register({ route, col, HttpError, readJson, limiter, ipOf, ops: hooks.ops, util: { uuid, nowIso, str } });

  // --- keamanan login: verifikasi email, lupa password, kode login admin -------------------------
  Object.assign(authApi, require("./authsec").register({
    route, col, HttpError, readJson, limiter, ipOf, currentUser, requireAdmin, audit, hashPassword, issueAdminSession,
    ops: hooks.ops, siteUrl: cfg.publicSiteUrl || "https://www.huniaja.com",
    emailReady: () => emailReady() && !(cfg.flags && cfg.flags.loginSecurity === false),
    util: { uuid, nowIso, str },
  }));
  // Kesehatan sistem (ops.js) menampilkan status ini.
  cfg.loginSecurityStatus = () => authApi.securityStatus();

  // --- test accounts (super admin) ---------------------------------------------
  // For checking the live site without anyone typing a password: accounts are marked
  // test_account, use a @huniaja.test address and a random password nobody knows, and get
  // a short session. One call removes every test account with all of its data.
  const TEST_SESSION_MS = 3 * 3600 * 1000;
  async function testSession(user) {
    const token = crypto.randomBytes(32).toString("base64url");
    await col("user_sessions").insertOne({ user_id: user.user_id, session_token: token, test: true, expires_at: new Date(Date.now() + TEST_SESSION_MS), created_at: new Date() });
    return token;
  }

  route("POST", "/api/admin/test-accounts", async (ctx) => {
    await requireSuperAdmin(ctx);
    const b = await readJson(ctx.req);
    const role = ["buyer", "developer", "agent"].includes(b.role) ? b.role : "buyer";
    const tag = hex(3);
    const user = {
      user_id: `user_${hex(6)}`, email: `tes-${role}-${tag}@huniaja.test`, name: `TES SISTEM - abaikan (${ROLE_LABEL[role] || role})`,
      phone: "080000000000", picture: "", role, status: "active", status_reason: "",
      password_hash: await hashPassword(crypto.randomBytes(24).toString("base64url")), auth_type: "test",
      test_account: true, created_by_admin: ctx.adminEmail, consent: { privacy: true, terms: true, at: nowIso(), ip: "test" },
      created_at: nowIso(),
    };
    await col("users").insertOne({ ...user });
    await ensureRoleProfile(user, { company_name: "TES SISTEM - abaikan", agency: "TES SISTEM - abaikan", phone: user.phone });
    const token = await testSession(user);
    await audit(ctx, "test_account.created", "users", user.user_id, null, { email: user.email, role });
    // The token lets the admin page act as this account (Authorization: Bearer) for a few hours.
    return { user: publicUser(user), token };
  });

  // Sign this browser in as a test account (sets the normal session cookie).
  route("POST", "/api/admin/test-accounts/:id/login", async (ctx) => {
    await requireSuperAdmin(ctx);
    const user = await col("users").findOne({ user_id: ctx.params.id, test_account: true }, NO_ID);
    if (!user) throw new HttpError(404, "Akun tes tidak ditemukan");
    const token = await testSession(user);
    await audit(ctx, "test_account.login", "users", user.user_id);
    return { setCookie: sessionCookie(token, TEST_SESSION_MS / 1000), body: { ok: true, user: publicUser(user) } };
  });

  route("GET", "/api/admin/test-accounts", async (ctx) => {
    await requireSuperAdmin(ctx);
    return (await col("users").find({ test_account: true }, { projection: { _id: 0, password_hash: 0 } }).toArray()).map(publicUser);
  });

  route("DELETE", "/api/admin/test-accounts", async (ctx) => {
    await requireSuperAdmin(ctx);
    const users = await col("users").find({ test_account: true }, NO_ID).toArray();
    const ids = users.map((u) => u.user_id);
    const removed = ids.length && hooks.purgeTestUsers ? await hooks.purgeTestUsers(ids) : {};
    for (const id of ids) {
      await col("users").deleteOne({ user_id: id, test_account: true });
      await col("user_sessions").deleteMany({ user_id: id });
      if (cfg.afterUserDelete) await cfg.afterUserDelete(id);
    }
    await audit(ctx, "test_account.purged", "users", "", { emails: users.map((u) => u.email) }, null, { removed });
    return { ok: true, users: ids.length, removed };
  });

  // --- request handler ------------------------------------------------------
  function corsHeaders(req) {
    const origin = req.headers.origin;
    if (!origin) return {};
    const o = origin.replace(/\/$/, "");
    const allowed =
      !cfg.corsOrigins.length ||
      cfg.corsOrigins.includes(o) ||
      (cfg.corsPattern && cfg.corsPattern.test(o));
    if (!allowed) return {};
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Credentials": "true",
      Vary: "Origin",
    };
  }

  return async function handle(req, res) {
    const cors = corsHeaders(req);
    const t0 = Date.now();
    let routeKey = "";
    const send = (status, body, headers = {}) => {
      const isRaw = Buffer.isBuffer(body);
      const payload = isRaw ? body : JSON.stringify(body);
      res.writeHead(status, {
        ...cors,
        ...SECURITY_HEADERS,
        ...(isRaw ? {} : { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }),
        ...headers,
      });
      res.end(payload);
      if (routeKey) metrics.record(routeKey, Date.now() - t0, status);
    };

    if (req.method === "OPTIONS") {
      res.writeHead(cors["Access-Control-Allow-Origin"] ? 204 : 400, {
        ...cors,
        "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": req.headers["access-control-request-headers"] || "Content-Type, Authorization",
        "Access-Control-Max-Age": "600",
      });
      return res.end();
    }

    const url = new URL(req.url, "http://localhost");
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch (e) {
      return send(400, { detail: "Bad path" });
    }
    if (pathname === "/" || pathname === "/health") return send(200, { ok: true, service: "huniaja-api" });

    const ctx = { req, res, query: url.searchParams, cookies: parseCookies(req.headers.cookie), params: {} };
    let methodMismatch = false;
    for (const r of routes) {
      const m = r.re.exec(pathname);
      if (!m) continue;
      if (r.method !== req.method) {
        methodMismatch = true;
        continue;
      }
      r.keys.forEach((k, i) => (ctx.params[k] = m[i + 1]));
      routeKey = `${r.method} ${r.path}`;
      try {
        const out = await r.handler(ctx);
        if (out && out.raw) return send(200, out.raw, out.headers);
        if (out && typeof out.stream === "function") {
          // Large downloads (database backup) are written piece by piece. A failure mid-way
          // cuts the connection, so the client sees an incomplete download, not a bad file.
          res.writeHead(200, { ...cors, ...SECURITY_HEADERS, ...out.headers });
          try {
            await out.stream(res);
            metrics.record(routeKey, Date.now() - t0, 200);
          } catch (err) {
            console.error(`[${req.method} ${pathname}] stream`, err);
            metrics.error(routeKey, err && err.message);
            res.destroy(err);
          }
          return;
        }
        if (out && out.setCookie) return send(200, out.body, { "Set-Cookie": out.setCookie });
        return send(200, out);
      } catch (err) {
        if (err instanceof HttpError) return send(err.status, { detail: err.detail });
        console.error(`[${req.method} ${pathname}]`, err);
        metrics.error(routeKey, err && err.message);
        return send(500, { detail: "Internal Server Error" });
      }
    }
    return send(methodMismatch ? 405 : 404, { detail: methodMismatch ? "Method Not Allowed" : "Not Found" });
  };
}

// ---------------------------------------------------------------------------
// Startup seeding (only fills empty collections)
// ---------------------------------------------------------------------------
// Indexes: fast lookups, unique ids/emails, and automatic cleanup of expired sessions.
// Each one is created on its own so a problem with one (e.g. old duplicate data)
// is logged and does not stop the others or the server.
const INDEXES = [
  ["users", { email: 1 }, { unique: true }],
  ["users", { user_id: 1 }, { unique: true }],
  ["user_sessions", { session_token: 1 }, { unique: true }],
  ["user_sessions", { expires_at: 1 }, { expireAfterSeconds: 0 }],
  ["admin_sessions", { token: 1 }, { unique: true }],
  ["admin_sessions", { expires_at: 1 }, { expireAfterSeconds: 0 }],
  ["admin_users", { email: 1 }, { unique: true }],
  ["properties", { id: 1 }, { unique: true }],
  ["articles", { id: 1 }],
  ["articles", { slug: 1 }],
  ["submissions", { id: 1 }],
  ["submissions", { created_at: -1 }],
  ["user_favorites", { user_id: 1, property_id: 1 }],
  ["file_blobs", { path: 1 }, { unique: true }],
  ["private_blobs", { path: 1 }, { unique: true }],
  ["developers", { user_id: 1 }, { unique: true }],
  ["agents", { user_id: 1 }, { unique: true }],
  ["agents", { agent_code: 1 }, { unique: true }],
  ["projects", { id: 1 }, { unique: true }],
  ["projects", { developer_id: 1 }],
  ["property_units", { id: 1 }, { unique: true }],
  ["property_units", { project_id: 1, code: 1 }],
  ["leads", { id: 1 }, { unique: true }],
  ["leads", { project_id: 1 }],
  ["leads", { agent_id: 1 }],
  ["transactions", { id: 1 }, { unique: true }],
  ["transactions", { code: 1 }, { unique: true }],
  ["transactions", { buyer_id: 1 }],
  ["transactions", { agent_id: 1 }],
  ["transactions", { developer_id: 1 }],
  ["transaction_events", { transaction_id: 1, at: 1 }],
  ["payments", { id: 1 }, { unique: true }],
  ["payments", { transaction_id: 1 }],
  ["payments", { reference: 1 }, { unique: true }],
  ["invoices", { number: 1 }, { unique: true }],
  ["documents", { id: 1 }, { unique: true }],
  ["documents", { transaction_id: 1 }],
  ["document_versions", { document_id: 1, version: 1 }],
  ["appointments", { transaction_id: 1 }],
  ["commissions", { id: 1 }, { unique: true }],
  ["commissions", { transaction_id: 1 }],
  ["commissions", { agent_id: 1 }],
  ["notifications", { user_id: 1, at: -1 }],
  ["messages", { transaction_id: 1, channel: 1, at: 1 }],
  ["complaints", { id: 1 }, { unique: true }],
  ["complaints", { user_id: 1 }],
  ["audit_logs", { at: -1 }],
  ["audit_logs", { seq: 1 }, { unique: true, partialFilterExpression: { seq: { $gt: 0 } } }],
  ["automation_runs", { key: 1 }, { unique: true }],
  ["automation_logs", { at: -1 }],
  ["notification_preferences", { user_id: 1 }, { unique: true }],
  ["notification_deliveries", { created_at: -1 }],
  ["notification_deliveries", { user_id: 1 }],
  ["audit_logs", { entity: 1, entity_id: 1 }],
  ["audit_logs", { actor_id: 1 }],
  // Phase 2
  ["projects", { status: 1, verification: 1 }],
  ["projects", { city: 1 }],
  ["projects", { category: 1 }],
  ["property_units", { project_id: 1, status: 1 }],
  ["property_categories", { slug: 1 }, { unique: true }],
  ["property_categories", { id: 1 }, { unique: true }],
  ["property_prices", { unit_id: 1, at: -1 }],
  ["property_prices", { project_id: 1 }],
  ["property_availability", { unit_id: 1, at: -1 }],
  ["property_availability", { project_id: 1 }],
  ["property_documents", { id: 1 }, { unique: true }],
  ["property_documents", { project_id: 1 }],
  ["agent_developer_partnerships", { agent_id: 1, project_id: 1 }, { unique: true }],
  ["agent_developer_partnerships", { project_id: 1, status: 1 }],
  ["agent_referrals", { agent_id: 1, project_id: 1, day: 1 }, { unique: true }],
  ["agent_referrals", { project_id: 1 }],
  // Phase 3: booking engine and central transaction records
  ["bookings", { id: 1 }, { unique: true }],
  ["bookings", { code: 1 }, { unique: true }],
  ["bookings", { transaction_id: 1 }],
  ["bookings", { status: 1, expires_at: 1 }],
  ["bookings", { buyer_id: 1 }],
  ["bookings", { agent_id: 1 }],
  ["bookings", { developer_id: 1 }],
  // Second line of defence against double booking: one live booking per unit.
  ["bookings", { unit_id: 1 }, { unique: true, partialFilterExpression: { active_lock: true }, name: "one_live_booking_per_unit" }],
  // Phase 4: payments. One open online payment per bill; webhooks and gateway transactions never twice.
  ["payment_orders", { order_id: 1 }, { unique: true }],
  ["payment_orders", { id: 1 }, { unique: true }],
  ["payment_orders", { payment_id: 1 }, { unique: true, partialFilterExpression: { active_lock: true }, name: "one_open_order_per_bill" }],
  ["payment_orders", { transaction_id: 1 }],
  ["payment_orders", { status: 1, expires_at: 1 }],
  ["payment_webhook_events", { dedupe_key: 1 }, { unique: true, partialFilterExpression: { signature_valid: true }, name: "webhook_once" }],
  ["payment_webhook_events", { order_id: 1 }],
  ["payment_webhook_events", { received_at: -1 }],
  ["payment_transactions", { provider: 1, provider_txn_id: 1 }, { unique: true }],
  ["payment_transactions", { order_id: 1 }],
  ["payment_allocations", { payment_id: 1 }],
  ["payment_allocations", { payment_order_id: 1 }, { unique: true }],
  ["payment_refunds", { transaction_id: 1 }],
  ["payment_refunds", { payment_id: 1, status: 1 }],
  ["payment_reconciliations", { at: -1 }],
  ["invoices", { payment_id: 1 }],
  ["commission_agreements", { project_id: 1, agent_id: 1, status: 1 }],
  ["commission_agreements", { developer_id: 1 }],
  ["commission_payouts", { commission_id: 1 }],
  ["commission_payouts", { agent_id: 1 }],
  ["booking_items", { booking_id: 1 }],
  ["booking_items", { unit_id: 1 }],
  ["transactions", { status: 1, stage: 1 }],
  ["transactions", { booking_id: 1 }],
  ["transaction_participants", { transaction_id: 1, role: 1 }],
  ["transaction_participants", { user_id: 1 }],
  ["transaction_tasks", { id: 1 }, { unique: true }],
  ["transaction_tasks", { transaction_id: 1, status: 1 }],
  ["transaction_tasks", { responsible_id: 1, status: 1 }],
  ["transaction_notes", { transaction_id: 1, at: 1 }],
  ["transaction_disputes", { id: 1 }, { unique: true }],
  ["transaction_disputes", { transaction_id: 1, status: 1 }],
  ["transaction_statuses", { kind: 1, key: 1 }, { unique: true }],
  ["lead_sources", { key: 1 }, { unique: true }],
  ["lead_assignments", { lead_id: 1, at: 1 }],
  ["lead_assignments", { agent_id: 1, active: 1 }],
  ["lead_activities", { lead_id: 1, at: 1 }],
  // Phase 2 completion
  ["search_history", { user_id: 1, params: 1 }, { unique: true }],
  ["search_history", { user_id: 1, at: -1 }],
  ["property_views", { user_id: 1, item_id: 1 }, { unique: true }],
  ["property_views", { user_id: 1, last_at: -1 }],
  ["user_compare", { user_id: 1 }, { unique: true }],
  ["listing_reports", { id: 1 }, { unique: true }],
  ["listing_reports", { status: 1, created_at: -1 }],
  ["listing_reports", { item_id: 1, reporter_key: 1, status: 1 }],
  ["projects", { province: 1, city: 1, district: 1 }],
  ["projects", { offer_type: 1 }],
];

async function ensureIndexes(db) {
  for (const [name, keys, opts] of INDEXES) {
    const c = db.collection(name);
    if (typeof c.createIndex !== "function") continue;
    try {
      await c.createIndex(keys, opts || {});
    } catch (e) {
      console.error(`[index] ${name} ${JSON.stringify(keys)} skipped:`, e.message);
    }
  }
}

async function seed(db, { hashPassword, checkPassword, config, fetchImpl }) {
  const log = (...a) => console.log("[seed]", ...a);
  await ensureIndexes(db);

  if ((await db.collection("properties").countDocuments({})) === 0) {
    const file = path.join(__dirname, "greenpark_seed.json");
    if (fs.existsSync(file)) {
      const now = nowIso();
      const items = JSON.parse(fs.readFileSync(file, "utf8")).map((it) => {
        const { listed_at, ...rest } = it;
        return { ...rest, views: 0, likes: 0, is_deleted: false, created_at: listed_at || now, updated_at: now };
      });
      if (items.length) await db.collection("properties").insertMany(items);
      log(`properties: ${items.length} Greenpark listings`);
    }
  }

  if ((await db.collection("articles").countDocuments({})) === 0 && fetchImpl) {
    try {
      const r = await fetchImpl(SEED_ARTICLES_URL);
      if (!r.ok) throw new Error("HTTP " + r.status);
      const data = await r.json();
      const now = nowIso();
      const items = (Array.isArray(data) ? data : []).map((s, i) => ({
        id: uuid(),
        slug: s.slug || `article-${i}`,
        title: s.title || "",
        excerpt: s.excerpt || "",
        category: s.category || "Panduan",
        date: s.date || "",
        read: s.read || "5 min",
        image: s.image || "",
        tags: s.tags || [],
        author: s.author || { name: "Tim Huniaja", role: "Editor", initial: "H" },
        content: s.content || [],
        status: "published",
        sort_order: i,
        views: 0,
        likes: 0,
        is_deleted: false,
        created_at: now,
        updated_at: now,
      }));
      if (items.length) await db.collection("articles").insertMany(items);
      log(`articles: ${items.length}`);
    } catch (e) {
      console.error("[seed] articles skipped:", e.message);
    }
  }

  const email = config.adminEmail;
  if (!config.adminPassword) {
    console.warn("[seed] ADMIN_PASSWORD is not set: admin login stays disabled.");
    return;
  }
  const admins = db.collection("admin_users");
  const existing = await admins.findOne({ email }, NO_ID);
  if (!existing) {
    await admins.insertOne({ email, password_hash: await hashPassword(config.adminPassword), created_at: nowIso() });
    log("admin user created");
  } else if (existing.password_source === "dashboard" && !config.adminPasswordReset) {
    // The password was changed from the dashboard: ADMIN_PASSWORD no longer overrides it,
    // unless ADMIN_PASSWORD_RESET is set (for a forgotten password).
  } else if (!(await checkPassword(config.adminPassword, existing.password_hash))) {
    await admins.updateOne(
      { email },
      { $set: { password_hash: await hashPassword(config.adminPassword), password_source: "env" } }
    );
    log("admin password updated from ADMIN_PASSWORD");
  }
}

// Vercel preview links of this project, e.g. https://huniajacom-git-x-harry-harth.vercel.app
const DEFAULT_PREVIEW_PATTERN = "^https://huniaja[a-z0-9-]*-harry-harth\\.vercel\\.app$";

function configFromEnv(env) {
  let corsPattern = null;
  const pat = env.CORS_PREVIEW_PATTERN === undefined ? DEFAULT_PREVIEW_PATTERN : env.CORS_PREVIEW_PATTERN;
  if (pat) {
    try {
      corsPattern = new RegExp(pat);
    } catch (e) {
      corsPattern = null;
    }
  }
  return {
    adminEmail: (env.ADMIN_EMAIL || "admin@huniaja.com").trim().toLowerCase(),
    adminPassword: env.ADMIN_PASSWORD || "",
    adminPasswordReset: ["1", "true", "yes"].includes(String(env.ADMIN_PASSWORD_RESET || "").toLowerCase()),
    corsOrigins: String(env.CORS_ORIGINS || "")
      .split(",")
      .map((s) => s.trim().replace(/\/$/, ""))
      .filter(Boolean),
    corsPattern,
    // Payment gateway. Secrets stay on the server; the browser only gets a payment link.
    midtrans: {
      serverKey: String(env.MIDTRANS_SERVER_KEY || "").trim(),
      env: String(env.MIDTRANS_ENV || "sandbox").trim().toLowerCase() === "production" ? "production" : "sandbox",
      // Live money needs a settlement structure the business has agreed with Midtrans (funds to the
      // developer, not held by Huniaja). Until someone sets this, production keys are refused.
      productionApproved: ["1", "true", "yes"].includes(String(env.PAYMENT_PRODUCTION_APPROVED || "").toLowerCase()),
    },
    // Email notifications through Resend (https://resend.com). Off until both are set.
    email: {
      apiKey: String(env.EMAIL_API_KEY || "").trim(),
      from: String(env.EMAIL_FROM || "").trim(),
    },
    // Reminders and checks run on a timer; AUTOMATION=off stops the timer (manual runs still work).
    automation: String(env.AUTOMATION || "on").trim().toLowerCase() !== "off",
    publicApiUrl: String(env.PUBLIC_API_URL || "https://api.huniaja.com").replace(/\/$/, ""),
    publicSiteUrl: String(env.PUBLIC_SITE_URL || "https://www.huniaja.com").replace(/\/$/, ""),
  };
}

module.exports = { createApp, seed, configFromEnv, faqReply, parseMultipartFile, ensureIndexes, makeLimiter, HttpError };
