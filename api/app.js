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
function createApp({ db, hashPassword, checkPassword, config }) {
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
    routes.push({ method, re, keys, handler });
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
    if (sess.email && !(await col("admin_users").findOne({ email: sess.email }, NO_ID))) {
      await col("admin_sessions").deleteMany({ email: sess.email });
      throw new HttpError(401, "Akun admin sudah dihapus");
    }
    ctx.adminEmail = sess.email || "";
    return token;
  }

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
    return user;
  }

  const sessionCookie = (value, maxAge) =>
    `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=${maxAge}`;

  const listSorted = (name, query, limit = 500) =>
    col(name).find(query, NO_ID).sort({ sort_order: 1, created_at: -1 }).limit(limit).toArray();

  // --- root / status / chat -------------------------------------------------
  route("GET", "/api", async () => ({ message: "Huniaja API OK" }));

  route("POST", "/api/status", async (ctx) => {
    const b = await readJson(ctx.req);
    requireFields(b, ["client_name"]);
    const rec = { id: uuid(), client_name: str(b.client_name), timestamp: new Date() };
    await col("status_checks").insertOne({ ...rec });
    return rec;
  });

  route("GET", "/api/status", async () => col("status_checks").find({}, NO_ID).limit(1000).toArray());

  route("POST", "/api/chat", async (ctx) => {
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
    const user = await col("admin_users").findOne({ email }, NO_ID);
    const ok = user && (await checkPassword(str(b.password), user.password_hash));
    if (!ok) throw new HttpError(401, "Email atau password salah");
    const token = hex(32);
    await col("admin_sessions").insertOne({
      token, email, created_at: nowIso(),
      expires_at: new Date(Date.now() + ADMIN_SESSION_HOURS * 3600 * 1000),
    });
    return { token };
  });

  route("POST", "/api/admin/logout", async (ctx) => {
    const token = await requireAdmin(ctx);
    await col("admin_sessions").deleteOne({ token });
    return { ok: true };
  });

  route("GET", "/api/admin/me", async (ctx) => {
    await requireAdmin(ctx);
    const me = await col("admin_users").findOne({ email: ctx.adminEmail }, NO_ID);
    return { admin: true, email: ctx.adminEmail, name: (me && me.name) || "" };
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
    return { ok: true };
  });

  // --- admin: admin accounts -------------------------------------------------
  route("GET", "/api/admin/admins", async (ctx) => {
    await requireAdmin(ctx);
    const list = await col("admin_users")
      .find({}, { projection: { _id: 0, password_hash: 0 } })
      .sort({ created_at: 1 })
      .toArray();
    return list.map((a) => ({ email: a.email, name: a.name || "", created_at: a.created_at || "", me: a.email === ctx.adminEmail }));
  });

  route("POST", "/api/admin/admins", async (ctx) => {
    await requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const email = str(b.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Email tidak valid");
    const pw = str(b.password);
    if (pw.length < 8) throw new HttpError(400, "Password minimal 8 karakter");
    if (await col("admin_users").findOne({ email }, NO_ID)) throw new HttpError(409, "Email sudah terdaftar sebagai admin");
    await col("admin_users").insertOne({
      email, name: str(b.name).trim(), password_hash: await hashPassword(pw),
      password_source: "dashboard", created_at: nowIso(),
    });
    return { ok: true, email };
  });

  route("DELETE", "/api/admin/admins/:email", async (ctx) => {
    await requireAdmin(ctx);
    const email = str(ctx.params.email).trim().toLowerCase();
    if (email === ctx.adminEmail) throw new HttpError(400, "Tidak bisa menghapus akun sendiri");
    if ((await col("admin_users").countDocuments({})) <= 1) throw new HttpError(400, "Minimal harus ada satu admin");
    const r = await col("admin_users").deleteOne({ email });
    if (!r.deletedCount) throw new HttpError(404, "Admin tidak ditemukan");
    await col("admin_sessions").deleteMany({ email });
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
    await col("site_content").replaceOne({ key }, rec, { upsert: true });
    return rec;
  });

  route("DELETE", "/api/admin/content/:key", async (ctx) => {
    await requireAdmin(ctx);
    if (!CONTENT_KEYS.includes(ctx.params.key)) throw new HttpError(404, "Bagian konten tidak dikenal");
    await col("site_content").deleteOne({ key: ctx.params.key });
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
      return clean(rec);
    });
    route("PUT", `${base}/:id`, async (ctx) => {
      await requireAdmin(ctx);
      const upd = model(await readJson(ctx.req));
      if (extra) extra(upd, false);
      upd.updated_at = nowIso();
      const r = await col(name).updateOne({ id: ctx.params.id }, { $set: upd });
      if (!r.matchedCount) throw new HttpError(404, "Not found");
      return clean(await col(name).findOne({ id: ctx.params.id }, NO_ID));
    });
    route("DELETE", `${base}/:id`, async (ctx) => {
      await requireAdmin(ctx);
      const set = { is_deleted: true };
      if (name === "properties") set.updated_at = nowIso();
      await col(name).updateOne({ id: ctx.params.id }, { $set: set });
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
    const r = await col("submissions").updateOne({ id: ctx.params.id }, { $set: upd });
    if (!r.matchedCount) throw new HttpError(404, "Not found");
    return { ok: true };
  });

  route("DELETE", "/api/admin/submissions/:id", async (ctx) => {
    await requireAdmin(ctx);
    await col("submissions").deleteOne({ id: ctx.params.id });
    return { ok: true };
  });

  // --- admin: users ---------------------------------------------------------
  route("GET", "/api/admin/users", async (ctx) => {
    await requireAdmin(ctx);
    const query = {};
    const q = ctx.query.get("q");
    if (ctx.query.get("role")) query.role = ctx.query.get("role");
    if (q) query.$or = [{ email: iregex(q) }, { name: iregex(q) }];
    return col("users")
      .find(query, { projection: { _id: 0, password_hash: 0 } })
      .sort({ created_at: -1 })
      .limit(500)
      .toArray();
  });

  route("POST", "/api/admin/users", async (ctx) => {
    await requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const email = str(b.email).trim().toLowerCase();
    if (!email.includes("@") || !email.includes(".")) throw new HttpError(400, "Email tidak valid");
    if (str(b.password).length < 6) throw new HttpError(400, "Password minimal 6 karakter");
    const role = str(b.role, "user");
    if (!["user", "admin"].includes(role)) throw new HttpError(400, "Role tidak valid");
    if (await col("users").findOne({ email }, NO_ID)) throw new HttpError(409, "Email sudah terdaftar");
    const userId = `user_${hex(6)}`;
    await col("users").insertOne({
      user_id: userId, email, name: str(b.name) || email.split("@")[0], picture: "", role,
      password_hash: await hashPassword(str(b.password)), auth_type: "password", created_at: nowIso(),
    });
    return { ok: true, user_id: userId, email };
  });

  route("DELETE", "/api/admin/users/:id", async (ctx) => {
    await requireAdmin(ctx);
    const r = await col("users").deleteOne({ user_id: ctx.params.id });
    if (!r.deletedCount) throw new HttpError(404, "User tidak ditemukan");
    await col("user_sessions").deleteMany({ user_id: ctx.params.id });
    return { ok: true };
  });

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
    const payload = await readJson(ctx.req);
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
    const user = await col("users").findOne({ email }, NO_ID);
    const ok = user && user.password_hash && (await checkPassword(str(b.password), user.password_hash));
    if (!ok) throw new HttpError(401, "Email atau password salah");
    const token = crypto.randomBytes(32).toString("base64url");
    await col("user_sessions").insertOne({
      user_id: user.user_id, session_token: token,
      expires_at: new Date(Date.now() + USER_SESSION_DAYS * 86400 * 1000), created_at: new Date(),
    });
    await col("users").updateOne({ user_id: user.user_id }, { $set: { last_login_at: nowIso() } });
    return {
      setCookie: sessionCookie(token, USER_SESSION_DAYS * 86400),
      body: {
        ok: true,
        user: {
          user_id: user.user_id, email: user.email, name: user.name || "",
          picture: user.picture || "", role: user.role || "user",
        },
      },
    };
  });

  // Google sign-in went through Emergent's auth service, which is not available here.
  route("POST", "/api/auth/session", async () => {
    throw new HttpError(501, "Login dengan Google belum tersedia. Silakan masuk dengan email dan password.");
  });

  route("GET", "/api/auth/me", async (ctx) => {
    const u = await currentUser(ctx);
    return { user_id: u.user_id, email: u.email, name: u.name, picture: u.picture || "" };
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
    const send = (status, body, headers = {}) => {
      const isRaw = Buffer.isBuffer(body);
      const payload = isRaw ? body : JSON.stringify(body);
      res.writeHead(status, {
        ...cors,
        ...(isRaw ? {} : { "Content-Type": "application/json; charset=utf-8" }),
        ...headers,
      });
      res.end(payload);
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
      try {
        const out = await r.handler(ctx);
        if (out && out.raw) return send(200, out.raw, out.headers);
        if (out && out.setCookie) return send(200, out.body, { "Set-Cookie": out.setCookie });
        return send(200, out);
      } catch (err) {
        if (err instanceof HttpError) return send(err.status, { detail: err.detail });
        console.error(`[${req.method} ${pathname}]`, err);
        return send(500, { detail: "Internal Server Error" });
      }
    }
    return send(methodMismatch ? 405 : 404, { detail: methodMismatch ? "Method Not Allowed" : "Not Found" });
  };
}

// ---------------------------------------------------------------------------
// Startup seeding (only fills empty collections)
// ---------------------------------------------------------------------------
async function seed(db, { hashPassword, checkPassword, config, fetchImpl }) {
  const log = (...a) => console.log("[seed]", ...a);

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
  };
}

module.exports = { createApp, seed, configFromEnv, faqReply, parseMultipartFile };
