/* Local smoke test with an in-memory fake of the MongoDB collection API.
 * Run: node test.js   (no npm install needed) */
"use strict";
const http = require("http");
const assert = require("assert");
const { createApp, seed } = require("./app");

// ---- tiny in-memory Mongo ----------------------------------------------------
const get = (doc, key) => key.split(".").reduce((v, k) => (v == null ? undefined : v[k]), doc);
function matchValue(v, cond) {
  if (cond && typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof Date)) {
    const ops = Object.keys(cond).filter((k) => k.startsWith("$") && k !== "$options");
    if (ops.length > 1) return ops.every((k) => matchValue(v, { [k]: cond[k], ...(k === "$regex" ? { $options: cond.$options } : {}) }));
    if ("$ne" in cond) return Array.isArray(v) ? !v.includes(cond.$ne) : v !== cond.$ne && !(cond.$ne === null && v === undefined);
    // Like MongoDB, null in $in also matches a missing field.
    if ("$in" in cond) return cond.$in.includes(v) || (v === undefined && cond.$in.includes(null));
    if ("$nin" in cond) return !(cond.$nin.includes(v) || (v === undefined && cond.$nin.includes(null)));
    if ("$exists" in cond) return (v !== undefined) === !!cond.$exists;
    if ("$lt" in cond) return v != null && v < cond.$lt;
    if ("$lte" in cond) return v != null && v <= cond.$lte;
    if ("$gt" in cond) return v != null && v > cond.$gt;
    if ("$gte" in cond) return v != null && v >= cond.$gte;
    if ("$regex" in cond) {
      const re = new RegExp(cond.$regex, cond.$options || "");
      return Array.isArray(v) ? v.some((x) => re.test(String(x))) : v != null && re.test(String(v));
    }
  }
  return Array.isArray(v) ? v.includes(cond) : v === cond;
}
const matches = (doc, q) =>
  Object.entries(q || {}).every(([k, c]) => (k === "$or" ? c.some((s) => matches(doc, s)) : matchValue(get(doc, k), c)));
function project(doc, proj) {
  const d = JSON.parse(JSON.stringify(doc, (k, v) => (Buffer.isBuffer(v) ? undefined : v)));
  if (doc.data && Buffer.isBuffer(doc.data)) d.data = doc.data;
  if (!proj) return d;
  const inc = Object.entries(proj).filter(([k, v]) => v && k !== "_id").map(([k]) => k);
  if (inc.length) return Object.fromEntries(inc.filter((k) => k in d).map((k) => [k, d[k]]));
  for (const [k, v] of Object.entries(proj)) if (!v) delete d[k];
  return d;
}
function collection() {
  const docs = [];
  const find = (q, opts = {}) => {
    let res = docs.filter((d) => matches(d, q));
    let lim = Infinity;
    const cur = {
      sort(spec) {
        res = res.slice().sort((a, b) => {
          for (const [k, dir] of Object.entries(spec)) {
            const x = a[k], y = b[k];
            if (x < y) return -dir;
            if (x > y) return dir;
          }
          return 0;
        });
        return cur;
      },
      limit(n) { lim = n; return cur; },
      async toArray() { return res.slice(0, lim).map((d) => project(d, opts.projection)); },
    };
    return cur;
  };
  return {
    docs,
    find,
    async findOne(q, opts = {}) { const d = docs.find((x) => matches(x, q)); return d ? project(d, opts.projection) : null; },
    async insertOne(d) { docs.push({ _id: Math.random(), ...d }); return {}; },
    async insertMany(a) { a.forEach((d) => docs.push({ _id: Math.random(), ...d })); return {}; },
    async updateOne(q, u) {
      const d = docs.find((x) => matches(x, q));
      if (!d) return { matchedCount: 0 };
      Object.assign(d, u.$set || {});
      for (const [k, n] of Object.entries(u.$inc || {})) d[k] = (d[k] || 0) + n;
      return { matchedCount: 1 };
    },
    async replaceOne(q, doc, o) {
      const i = docs.findIndex((x) => matches(x, q));
      if (i >= 0) docs[i] = { _id: docs[i]._id, ...doc };
      else if (o && o.upsert) docs.push({ _id: Math.random(), ...doc });
      return {};
    },
    async deleteOne(q) { const i = docs.findIndex((x) => matches(x, q)); if (i >= 0) docs.splice(i, 1); return { deletedCount: i >= 0 ? 1 : 0 }; },
    async updateMany(q, u) {
      const list = docs.filter((x) => matches(x, q));
      list.forEach((d) => Object.assign(d, u.$set || {}));
      return { matchedCount: list.length };
    },
    async deleteMany(q) { for (let i = docs.length - 1; i >= 0; i--) if (matches(docs[i], q)) docs.splice(i, 1); return {}; },
    async countDocuments(q) { return docs.filter((d) => matches(d, q)).length; },
  };
}
const cols = {};
const db = { collection: (n) => (cols[n] = cols[n] || collection()) };

// ---- run ---------------------------------------------------------------------
const hashPassword = async (pw) => "h:" + pw;
const checkPassword = async (pw, h) => h === "h:" + pw;
// flags.directAgentCommission: the older direct developer→agent commission scheme stays open for the
// tests written before Permendag 33/2025; the block after Phase 4 closes it (as in production).
// flags.agentDirectBooking: the same for agents booking on a buyer's behalf (now a buyer-approved request).
const config = { adminEmail: "admin@huniaja.com", adminPassword: "rahasia123", corsOrigins: ["https://huniajacom.vercel.app"], flags: { directAgentCommission: true, agentDirectBooking: true, loginSecurity: false } };
// flags.loginSecurity false: tes di sini ditulis sebelum kode login admin dan verifikasi email (25-12-2026);
// semua alur itu dites di test_authsec.js dengan pengaturan produksi.
const fakeFetch = async () => ({ ok: true, json: async () => [{ slug: "a-1", title: "Artikel 1", excerpt: "x", tags: ["KPR"] }] });

// ---- fake Midtrans sandbox (Snap + Core API) ----------------------------------
const crypto = require("crypto");
const MT_KEY = "SB-Mid-server-TESTKEY";
const mt = { orders: {}, calls: [], down: false, refunds: [] };
const mtSign = (o, code, gross) => crypto.createHash("sha512").update(`${o}${code}${gross}${MT_KEY}`).digest("hex");
async function midtransFetch(url, opts = {}) {
  const u = new URL(url);
  mt.calls.push({ method: opts.method, path: u.pathname, auth: (opts.headers || {}).Authorization, notify: (opts.headers || {})["X-Override-Notification"] });
  const res = (status, json) => ({ ok: status < 300, status, json: async () => json });
  if (mt.down) throw new Error("network down");
  if (u.pathname === "/snap/v1/transactions") {
    const b = JSON.parse(opts.body);
    if (b.transaction_details.gross_amount <= 0) return res(400, { error_messages: ["gross_amount invalid"] });
    mt.orders[b.transaction_details.order_id] = { gross: b.transaction_details.gross_amount, body: b, state: null };
    return res(201, { token: "tok-" + b.transaction_details.order_id, redirect_url: "https://app.sandbox.midtrans.com/snap/v4/redirection/tok-" + b.transaction_details.order_id });
  }
  const m = u.pathname.match(/^\/v2\/([^/]+)\/(status|refund|expire)$/);
  if (m) {
    const id = decodeURIComponent(m[1]);
    const o = mt.orders[id];
    if (m[2] === "refund") {
      mt.refunds.push({ id, body: JSON.parse(opts.body) });
      return res(200, { status_code: "200", transaction_status: "refund", refund_key: JSON.parse(opts.body).refund_key });
    }
    if (!o || !o.state) return res(404, { status_code: "404", status_message: "Transaction doesn't exist." });
    return res(200, { status_code: o.state === "settlement" ? "200" : "201", ...mtStatus(id) });
  }
  return res(404, {});
}
function mtStatus(id) {
  const o = mt.orders[id];
  return {
    order_id: id, transaction_id: "mt-" + id, transaction_status: o.state, fraud_status: "accept", payment_type: o.type || "bank_transfer",
    gross_amount: (o.paidGross != null ? o.paidGross : o.gross).toFixed(2), va_numbers: [{ bank: "bca", va_number: "123" }],
    transaction_time: "2026-12-18 10:00:00", settlement_time: o.state === "settlement" ? "2026-12-18 10:05:00" : undefined,
  };
}
// The notification Midtrans would POST to us for the order's current state.
function mtNotification(id) {
  const s = mtStatus(id);
  const code = s.transaction_status === "settlement" ? "200" : s.transaction_status === "pending" ? "201" : "202";
  return { ...s, status_code: code, signature_key: mtSign(id, code, s.gross_amount) };
}
config.midtrans = { serverKey: MT_KEY, env: "sandbox" };
// Fake Resend email API (Phase 6) in front of the fake Midtrans.
const mail = { sent: [], down: false };
config.email = { apiKey: "re_test_KEY", from: "Huniaja <noreply@huniaja.com>" };
config.fetch = async (url, opts = {}) => {
  if (String(url).startsWith("https://api.resend.com/")) {
    if (mail.down) return { ok: false, status: 500, json: async () => ({ message: "provider down" }) };
    const b = JSON.parse(opts.body);
    mail.sent.push({ auth: opts.headers.Authorization, idem: opts.headers["Idempotency-Key"], ...b });
    return { ok: true, status: 200, json: async () => ({ id: "em_" + mail.sent.length }) };
  }
  return midtransFetch(url, opts);
};
config.noTimers = true;
config.publicApiUrl = "https://api.huniaja.com";
config.publicSiteUrl = "https://www.huniaja.com";
// Phase 5: private files encrypted at rest in tests too.
process.env.DOC_ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64");

(async () => {
  await seed(db, { hashPassword, checkPassword, config, fetchImpl: fakeFetch });
  // Fake Mongo client: records multi-document transactions. The first one fails like a
  // standalone server without replica set (code 20) to exercise the fallback path.
  const txn = { runs: 0, unsupported: 0 };
  const client = {
    startSession: () => ({
      async withTransaction(fn) {
        if (!txn.unsupported++) throw Object.assign(new Error("Transaction numbers are only allowed on a replica set member or mongos"), { code: 20 });
        txn.runs++;
        await fn();
      },
      async endSession() {},
    }),
  };
  const server = http.createServer(createApp({ db, client, hashPassword, checkPassword, config })).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const ORIGIN = "https://huniajacom.vercel.app";
  const call = async (method, p, body, headers = {}) => {
    const isForm = body instanceof FormData;
    const r = await fetch(base + p, {
      method,
      headers: { Origin: ORIGIN, ...(body && !isForm ? { "Content-Type": "application/json" } : {}), ...headers },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    const ct = r.headers.get("content-type") || "";
    return { status: r.status, headers: r.headers, body: ct.includes("json") ? await r.json() : Buffer.from(await r.arrayBuffer()) };
  };
  let n = 0;
  const ok = (cond, msg) => { assert.ok(cond, msg); n++; };

  let r = await call("GET", "/api/");
  ok(r.body.message === "Huniaja API OK", "root");
  ok(r.headers.get("access-control-allow-origin") === ORIGIN, "cors echo");
  ok(r.headers.get("access-control-allow-credentials") === "true", "cors credentials");

  r = await fetch(base + "/api/properties", { headers: { Origin: "https://evil.example" } });
  ok(!r.headers.get("access-control-allow-origin"), "cors blocks other origins");

  r = await call("OPTIONS", "/api/admin/login", null, { "Access-Control-Request-Headers": "content-type,authorization" });
  ok(r.status === 204 && /authorization/.test(r.headers.get("access-control-allow-headers")), "preflight");

  r = await call("GET", "/api/properties");
  ok(r.body.length === 14 && !("_id" in r.body[0]) && !("is_deleted" in r.body[0]), "14 greenpark listings, cleaned");
  ok(r.body[0].highlights && r.body[0].specs && r.body[0].price_value > 0, "listing fields");
  const pid = r.body[0].id;
  r = await call("GET", "/api/properties?city=Depok");
  ok(r.body.every((p) => p.city === "Depok"), "city filter");
  r = await call("GET", `/api/properties/${pid}`);
  ok(r.body.id === pid, "property detail");
  ok(cols.properties.docs.find((d) => d.id === pid).views === 1, "view counter");
  ok((await call("GET", "/api/properties/nope")).status === 404, "404 detail");

  r = await call("GET", "/api/articles?q=kpr");
  ok(r.body.length === 1 && r.body[0].slug === "a-1", "articles seeded + search");
  ok((await call("GET", "/api/articles/a-1")).body.title === "Artikel 1", "article detail");
  ok((await call("GET", "/api/banners")).body.length === 0, "no demo banners");

  r = await call("POST", "/api/chat", { session_id: "s1", message: "Berapa DP KPR?" });
  ok(/KPR/.test(r.body.reply) && r.body.session_id === "s1", "chat faq");

  ok((await call("POST", "/api/admin/login", { password: "salah" })).status === 401, "admin bad password");
  r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia123" });
  ok(r.status === 200 && r.body.token, "admin login");
  const A = { Authorization: "Bearer " + r.body.token };
  ok((await call("GET", "/api/admin/me")).status === 401, "admin requires token");
  ok((await call("GET", "/api/admin/me", null, A)).body.admin === true, "admin me");

  r = await call("GET", "/api/admin/stats", null, A);
  ok(r.body.properties.total === 14 && r.body.properties.views === 1, "stats");

  r = await call("POST", "/api/admin/properties", { title: "Rumah Uji", location: "Depok", price_value: 750000000 }, A);
  ok(r.body.price === "Rp 750.000.000" && r.body.views === 0 && !("lt" in r.body.specs), "create property, no invented specs");
  await call("DELETE", `/api/admin/properties/${r.body.id}`, null, A);
  r = await call("POST", "/api/admin/properties", { title: "Spek", location: "Depok", specs: { kt: "2–3", lt: "60 m²", lb: "" }, source_url: "https://x" }, A);
  ok(r.body.specs.kt === "2–3" && r.body.specs.lt === "60 m²" && !("lb" in r.body.specs) && r.body.source_url === "https://x", "specs kept as typed");
  await call("DELETE", `/api/admin/properties/${r.body.id}`, null, A);
  r = await call("POST", "/api/admin/properties", { title: "Rumah Uji", location: "Depok", price_value: 750000000 }, A);
  const newId = r.body.id;
  ok((await call("POST", "/api/admin/properties", { title: "x" }, A)).status === 422, "validation");
  r = await call("PUT", `/api/admin/properties/${newId}`, { title: "Rumah Uji 2", location: "Depok", price_value: 800000000 }, A);
  ok(r.body.title === "Rumah Uji 2" && r.body.price === "Rp 800.000.000", "update property");
  r = await call("PATCH", `/api/admin/properties/${newId}/publish`, null, A);
  ok(r.body.status === "draft", "toggle publish");
  ok((await call("GET", "/api/properties")).body.length === 14, "draft hidden from public");
  ok((await call("GET", "/api/admin/properties?q=uji", null, A)).body.length === 1, "admin search");
  await call("DELETE", `/api/admin/properties/${newId}`, null, A);
  ok((await call("GET", "/api/admin/properties", null, A)).body.length === 14, "soft delete");

  r = await call("POST", "/api/admin/banners", { title: "Promo" }, A);
  ok(r.body.eyebrow === "PROMO SPESIAL", "create banner");
  ok((await call("GET", "/api/banners")).body.length === 1, "public banners");

  const fd = new FormData();
  fd.append("file", new Blob([Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])], { type: "image/png" }), "foto.png");
  r = await call("POST", "/api/admin/upload", fd, A);
  ok(r.status === 200 && r.body.url.startsWith("/api/files/huniaja/uploads/admin/") && r.body.url.endsWith(".png"), "upload");
  const f = await call("GET", r.body.url);
  ok(f.status === 200 && f.headers.get("content-type") === "image/png" && f.body.length === 7 && f.body[1] === 0x50, "serve upload");
  const bad = new FormData();
  bad.append("file", new Blob(["<script>"], { type: "text/html" }), "x.html");
  ok((await call("POST", "/api/admin/upload", bad, A)).status === 400, "reject html upload");

  r = await call("POST", "/api/submissions/konsultasi", { name: "Budi", email: "budi@example.com" });
  ok(r.body.ok && r.body.id, "submission");
  ok((await call("POST", "/api/submissions/spam", {})).status === 400, "bad submission type");
  r = await call("GET", "/api/admin/submissions?status=new", null, A);
  ok(r.body.length === 1, "admin submissions");
  ok((await call("PATCH", `/api/admin/submissions/${r.body[0].id}`, { status: "done" }, A)).body.ok, "update submission");

  // Honeypot "_hp": dijawab ok tetapi tidak disimpan. Isian dirapikan: objek/daftar dibuang, teks maks 2.000 karakter.
  const subsBefore = (await call("GET", "/api/admin/submissions", null, A)).body.length;
  ok((await call("POST", "/api/submissions/kontak", { name: "Bot", _hp: "isi" })).body.ok, "honeypot answers ok");
  ok((await call("GET", "/api/admin/submissions", null, A)).body.length === subsBefore, "honeypot not stored");
  r = await call("POST", "/api/submissions/kontak", { name: "Rina", nested: { a: 1 }, list: [1], note: "x".repeat(3000) });
  const cleaned = (await call("GET", "/api/admin/submissions", null, A)).body.find((x) => x.id === r.body.id);
  ok(
    cleaned && cleaned.payload.name === "Rina" && !("nested" in cleaned.payload) && !("list" in cleaned.payload) && cleaned.payload.note.length === 2000,
    "submission payload cleaned"
  );
  ok((await call("POST", "/api/status", { client_name: "x" })).status === 410, "legacy status write closed");

  r = await call("POST", "/api/admin/users", { email: "budi@example.com", password: "123456", name: "Budi" }, A);
  ok(r.body.ok, "create user");
  ok((await call("POST", "/api/admin/users", { email: "budi@example.com", password: "123456" }, A)).status === 409, "dup user");
  ok(!("password_hash" in (await call("GET", "/api/admin/users", null, A)).body[0]), "users hide hash");

  r = await call("POST", "/api/auth/login", { email: "budi@example.com", password: "123456" });
  const cookie = r.headers.get("set-cookie");
  ok(r.body.user.email === "budi@example.com" && /HttpOnly; Secure; SameSite=None/.test(cookie), "user login cookie");
  const C = { Cookie: cookie.split(";")[0] };
  ok((await call("GET", "/api/auth/me", null, C)).body.name === "Budi", "auth me");
  ok((await call("GET", "/api/auth/me")).status === 401, "auth me requires session");
  ok((await call("POST", `/api/user/favorites/${pid}`, {}, C)).body.favorited === true, "favorite on");
  ok((await call("GET", "/api/user/favorites", null, C)).body[0].id === pid, "favorites list");
  ok((await call("POST", `/api/user/favorites/${pid}`, {}, C)).body.favorited === false, "favorite off");
  ok((await call("GET", "/api/user/submissions", null, C)).body.length === 1, "user submissions by email");
  ok((await call("POST", "/api/auth/session", { session_id: "x" })).status === 501, "google login disabled");
  r = await call("POST", "/api/auth/logout", {}, C);
  ok(/Max-Age=0/.test(r.headers.get("set-cookie")), "logout clears cookie");
  ok((await call("GET", "/api/auth/me", null, C)).status === 401, "session gone");

  // admin password re-sync on restart
  await seed(db, { hashPassword, checkPassword, config: { ...config, adminPassword: "baru456" }, fetchImpl: fakeFetch });
  ok((await call("POST", "/api/admin/login", { password: "baru456" })).status === 200, "admin password resync");
  ok(cols.properties.docs.length === 17, "seed does not duplicate");

  // ---- page content ----
  r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "baru456" });
  const B = { Authorization: "Bearer " + r.body.token };
  ok(JSON.stringify((await call("GET", "/api/content")).body) === "{}", "content empty by default");
  r = await call("PUT", "/api/admin/content/settings", { data: { wa_number: "628123" } }, B);
  ok(r.status === 200 && r.body.updated_by === "admin@huniaja.com", "save content");
  ok((await call("GET", "/api/content")).body.settings.wa_number === "628123", "public content");
  ok((await call("PUT", "/api/admin/content/settings", { data: { x: 1 } })).status === 401, "content needs admin");
  ok((await call("PUT", "/api/admin/content/hack", { data: {} }, B)).status === 404, "unknown content key");
  ok((await call("PUT", "/api/admin/content/home", { data: [1] }, B)).status === 422, "content must be object");
  ok((await call("GET", "/api/admin/content", null, B)).body.settings.data.wa_number === "628123", "admin content");
  await call("DELETE", "/api/admin/content/settings", null, B);
  ok(!("settings" in (await call("GET", "/api/content")).body), "reset content");

  // ---- submissions: titip + stats by type ----
  ok((await call("POST", "/api/submissions/titip", { nama: "Sari" })).body.ok, "titip submission");
  ok((await call("GET", "/api/admin/stats", null, B)).body.submissions.by_type.titip === 1, "stats by type");

  // ---- admin accounts ----
  ok((await call("GET", "/api/admin/me", null, B)).body.email === "admin@huniaja.com", "me email");
  ok((await call("POST", "/api/admin/admins", { email: "sales@huniaja.com", password: "pendek" }, B)).status === 400, "admin pw length");
  r = await call("POST", "/api/admin/admins", { email: "Sales@Huniaja.com", password: "salespass1", name: "Sales" }, B);
  ok(r.body.email === "sales@huniaja.com", "create admin");
  ok((await call("POST", "/api/admin/admins", { email: "sales@huniaja.com", password: "salespass1" }, B)).status === 409, "dup admin");
  r = await call("GET", "/api/admin/admins", null, B);
  ok(r.body.length === 2 && r.body.find((a) => a.me).email === "admin@huniaja.com" && !("password_hash" in r.body[0]), "list admins");
  r = await call("POST", "/api/admin/login", { email: "sales@huniaja.com", password: "salespass1" });
  const S = { Authorization: "Bearer " + r.body.token };
  ok(r.status === 200, "second admin login");
  ok((await call("DELETE", "/api/admin/admins/admin%40huniaja.com", null, B)).status === 400, "cannot delete self");
  ok((await call("DELETE", "/api/admin/admins/sales%40huniaja.com", null, B)).body.ok, "delete admin");
  ok((await call("GET", "/api/admin/me", null, S)).status === 401, "deleted admin loses access");
  ok((await call("DELETE", "/api/admin/admins/nobody%40x.com", null, B)).status === 400, "last admin kept");

  // ---- change own password ----
  ok((await call("PUT", "/api/admin/me/password", { current_password: "salah", new_password: "passwordbaru" }, B)).status === 400, "wrong current pw");
  ok((await call("PUT", "/api/admin/me/password", { current_password: "baru456", new_password: "pendek" }, B)).status === 400, "new pw length");
  ok((await call("PUT", "/api/admin/me/password", { current_password: "baru456", new_password: "passwordbaru" }, B)).body.ok, "change pw");
  ok((await call("POST", "/api/admin/login", { password: "passwordbaru" })).status === 200, "login with new pw");
  await seed(db, { hashPassword, checkPassword, config: { ...config, adminPassword: "baru456" }, fetchImpl: fakeFetch });
  ok((await call("POST", "/api/admin/login", { password: "passwordbaru" })).status === 200, "env does not override dashboard pw");
  await seed(db, { hashPassword, checkPassword, config: { ...config, adminPassword: "darurat99", adminPasswordReset: true }, fetchImpl: fakeFetch });
  ok((await call("POST", "/api/admin/login", { password: "darurat99" })).status === 200, "ADMIN_PASSWORD_RESET recovers");

  // ---- CORS for Vercel previews ----
  const { configFromEnv } = require("./app");
  const pc = configFromEnv({ CORS_ORIGINS: "https://huniajacom.vercel.app" });
  ok(pc.corsPattern.test("https://huniajacom-git-dashboard-baru-harry-harth.vercel.app"), "preview pattern ok");
  ok(!pc.corsPattern.test("https://huniajacom-harry-harth.vercel.app.evil.com"), "preview pattern anchored");
  const s2 = http.createServer(createApp({ db, hashPassword, checkPassword, config: pc })).listen(0);
  const pr = await fetch(`http://127.0.0.1:${s2.address().port}/api/`, { headers: { Origin: "https://huniajacom-abc123-harry-harth.vercel.app" } });
  ok(pr.headers.get("access-control-allow-origin") === "https://huniajacom-abc123-harry-harth.vercel.app", "preview cors");
  s2.close();

  // =====================================================================
  // Marketplace (Tahap 1-6)
  // =====================================================================
  r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "darurat99" });
  const SA = { Authorization: "Bearer " + r.body.token };
  const cookieOf = (res) => ({ Cookie: res.headers.get("set-cookie").split(";")[0] });
  const reg = (b) => call("POST", "/api/auth/register", { password: "rahasia123", consent: true, phone: "081234567890", ...b });

  // --- registration & roles ---
  ok((await reg({ name: "Tanpa Setuju", email: "x@ex.com", consent: false })).status === 400, "register needs consent");
  ok((await reg({ name: "Dev", email: "dev@ex.com", role: "developer" })).status === 400, "developer needs company");
  r = await reg({ name: "Pembeli Satu", email: "Buyer1@Ex.com" });
  ok(r.status === 200 && r.body.user.role === "buyer" && r.body.user.status === "active" && !("password_hash" in r.body.user), "buyer registers active");
  const BUY = cookieOf(r);
  ok((await reg({ name: "Dupe", email: "buyer1@ex.com" })).status === 409, "duplicate email");
  r = await reg({ name: "Dev Satu", email: "dev1@ex.com", role: "developer", company_name: "PT Uji Properti" });
  ok(r.body.user.status === "pending", "developer pending");
  const DEV = cookieOf(r);
  r = await reg({ name: "Agen Satu", email: "agen1@ex.com", role: "agent", agency: "Mandiri" });
  const AGT = cookieOf(r);
  const me = (await call("GET", "/api/auth/me", null, AGT)).body;
  ok(me.role === "agent" && /^AG[0-9A-F]{6}$/.test(me.agent_code), "agent code issued");
  r = await reg({ name: "Agen Dua", email: "agen2@ex.com", role: "agent" });
  const AG2 = cookieOf(r);
  ok((await call("POST", "/api/dev/projects", { name: "P", location: "L" }, DEV)).status === 403, "pending developer blocked");
  ok((await call("GET", "/api/dev/projects", null, BUY)).status === 403, "buyer cannot use developer api");
  ok((await call("GET", "/api/notifications", null, SA)).body.unread >= 3, "admin notified of signups");

  // --- verification by admin ---
  r = await call("GET", "/api/admin/users?status=pending", null, SA);
  ok(r.body.length === 3 && r.body.find((u) => u.role === "developer").developer.company_name === "PT Uji Properti", "pending list with profile");
  const devId = r.body.find((u) => u.email === "dev1@ex.com").user_id;
  const agId = r.body.find((u) => u.email === "agen1@ex.com").user_id;
  const ag2Id = r.body.find((u) => u.email === "agen2@ex.com").user_id;
  ok((await call("PATCH", `/api/admin/users/${devId}/verify`, { status: "rejected" }, SA)).status === 400, "reject needs reason");
  for (const id of [devId, agId, ag2Id]) await call("PATCH", `/api/admin/users/${id}/verify`, { status: "active" }, SA);
  ok((await call("GET", "/api/notifications", null, DEV)).body.items[0].title === "Status verifikasi akun", "user notified of verification");

  const img = new FormData();
  img.append("file", new Blob([Buffer.from([0x89, 0x50])], { type: "image/png" }), "foto.png");
  r = await call("POST", "/api/me/upload-image", img, DEV);
  ok(r.body.url.startsWith("/api/files/huniaja/uploads/dev/") && (await call("GET", r.body.url)).status === 200, "developer uploads public photo");
  const photoUrl = r.body.url;

  // --- projects & units ---
  r = await call("POST", "/api/dev/projects", { name: "Griya Uji", location: "Limo, Depok", city: "Depok", commission_type: "percent", commission_value: 2, payment_methods: ["kpr", "cash"] }, DEV);
  ok(r.status === 200 && r.body.verification === "pending" && r.body.status === "draft", "project created pending");
  const prj = r.body.id;
  r = await call("POST", `/api/dev/projects/${prj}/units`, { units: [{ code: "A-1", price: 800000000, kt: 2 }, { code: "A-2", price: 850000000 }] }, DEV);
  ok(r.body.length === 2, "units created");
  const [u1, u2] = r.body.map((u) => u.id);
  ok((await call("POST", `/api/dev/projects/${prj}/units`, { code: "a-1", price: 1 }, DEV)).status === 409, "duplicate unit code");
  await call("PUT", `/api/dev/projects/${prj}`, { status: "published" }, DEV);
  ok((await call("GET", "/api/projects")).body.length === 0, "unverified project hidden");
  // Publication requirements: photo, category, legal.
  r = await call("PATCH", `/api/admin/projects/${prj}/verify`, { verification: "verified" }, SA);
  ok(r.status === 422 && /foto/.test(r.body.detail) && /kategori/.test(r.body.detail), "verify blocked until listing complete");
  ok((await call("PUT", `/api/dev/projects/${prj}`, { category: "kastil" }, DEV)).status === 400, "unknown category rejected");
  await call("PUT", `/api/dev/projects/${prj}`, { category: "rumah", legal: "SHM", images: [photoUrl] }, DEV);
  r = await call("GET", "/api/admin/projects", null, SA);
  ok(r.body.find((p) => p.id === prj).publish_check.every((c) => c.ok), "publish checklist complete");
  ok((await call("PATCH", `/api/admin/projects/${prj}/verify`, { verification: "verified" }, SA)).body.ok, "admin verifies project");
  r = await call("GET", `/api/projects/${prj}`);
  ok(r.body.units.length === 2 && r.body.price_from === 800000000 && !("commission_value" in r.body), "public project detail hides commission");
  ok((await call("GET", "/api/agent/catalog", null, AGT)).body[0].commission_value === 2, "agent sees commission");

  // --- leads via referral ---
  ok((await call("POST", `/api/projects/${prj}/leads`, { name: "Calon", phone: "0812345678901" })).status === 400, "lead needs consent");
  r = await call("POST", `/api/projects/${prj}/leads`, { name: "Calon A", phone: "0812345678901", consent: true, ref: me.agent_code });
  ok(r.body.ok, "public lead with referral");
  r = await call("GET", "/api/leads", null, AGT);
  ok(r.body.length === 1 && r.body[0].source === "referral", "agent sees referred lead");
  const leadId = r.body[0].id;
  ok((await call("GET", "/api/leads", null, AG2)).body.length === 0, "other agent cannot see lead");
  ok((await call("PATCH", `/api/leads/${leadId}`, { status: "contacted", note: "Sudah ditelepon" }, AGT)).body.ok, "agent updates lead");

  // --- booking & double booking ---
  r = await call("POST", "/api/tx", { unit_id: u1, type: "kpr", lead_id: leadId, buyer_name: "Pembeli Baru", buyer_email: "baru@ex.com", buyer_phone: "081299998888" }, AGT);
  ok(r.status === 200 && /^HJ-\d{6}-[0-9A-F]{6}$/.test(r.body.code) && r.body.stage === "booking_request" && r.body.buyer_id === "", "agent books for unregistered buyer");
  const tx1 = r.body.id;
  ok((await call("POST", "/api/tx", { unit_id: u1 }, BUY)).status === 409, "double booking blocked");
  {
    const ld = (await call("GET", "/api/leads", null, AGT)).body.find((l) => l.id === leadId);
    ok(ld.status === "booked" && ld.transaction_id === tx1, "lead marked booked and linked");
    const again = await call("POST", "/api/tx", { unit_id: u2, lead_id: leadId, buyer_name: "Lagi", buyer_email: "lagi@ex.com" }, AGT);
    ok(again.status === 409 && /sudah punya booking/.test(again.body.detail), "lead cannot be booked twice");
    ok((await call("POST", "/api/tx", { unit_id: u2, lead_id: leadId, buyer_name: "Lagi", buyer_email: "lagi@ex.com" }, AG2)).status === 404, "other agent cannot use lead");
  }
  const both = await Promise.all([call("POST", "/api/tx", { unit_id: u2, type: "cash" }, BUY), call("POST", "/api/tx", { unit_id: u2, buyer_name: "Xena", buyer_email: "x2@ex.com" }, AG2)]);
  ok(both.filter((x) => x.status === 200).length === 1 && both.filter((x) => x.status === 409).length === 1, "concurrent booking: one wins " + JSON.stringify(both.map((x) => [x.status, x.body.detail])));
  ok((await call("GET", `/api/projects/${prj}`)).body.units.every((u) => u.status === "reserved"), "units reserved");
  r = await reg({ name: "Pembeli Baru", email: "baru@ex.com" });
  const BUY2 = cookieOf(r);
  r = await call("GET", `/api/tx/${tx1}`, null, BUY2);
  ok(r.status === 200 && r.body.my_role === "buyer" && r.body.agent.agent_code === me.agent_code, "buyer linked after register");
  ok((await call("GET", `/api/tx/${tx1}`, null, BUY)).status === 403, "other buyer blocked from transaction");
  ok((await call("GET", `/api/tx/${tx1}`, null, AG2)).status === 403, "other agent blocked from transaction");

  // --- stages & gates ---
  ok((await call("POST", `/api/tx/${tx1}/advance`, {}, AGT)).status === 403, "agent cannot advance");
  ok((await call("POST", `/api/tx/${tx1}/advance`, { to: "completed" }, DEV)).status === 403, "developer cannot skip");
  for (let i = 0; i < 4; i++) await call("POST", `/api/tx/${tx1}/advance`, { note: "lanjut" }, DEV);
  r = await call("GET", `/api/tx/${tx1}`, null, DEV);
  ok(r.body.stage === "payment_verification" && r.body.commission.status === "potential" && r.body.commission.amount === 16000000, "commission on booking confirmed");
  ok((await call("GET", `/api/projects/${prj}`)).body.units.find((u) => u.id === u1).status === "booked", "unit booked");
  ok((await call("POST", `/api/tx/${tx1}/advance`, {}, DEV)).status === 409, "gate: booking fee not verified");

  // --- payments ---
  ok((await call("POST", `/api/tx/${tx1}/payments`, { kind: "booking_fee", amount: 5000000 }, BUY2)).status === 403, "buyer cannot bill");
  r = await call("POST", `/api/tx/${tx1}/payments`, { kind: "booking_fee", amount: 5000000, due_date: "2026-12-31" }, DEV);
  ok(/^PAY-/.test(r.body.reference) && /^INV\//.test(r.body.invoice_number) && r.body.status === "pending", "bill created");
  const pay1 = r.body.id;
  const pf = new FormData();
  pf.append("file", new Blob([Buffer.from("%PDF-1.4 bukti")], { type: "application/pdf" }), "bukti.pdf");
  ok((await call("POST", `/api/tx/${tx1}/payments/${pay1}/proof`, pf, BUY2)).body.ok, "buyer uploads proof");
  r = await call("GET", `/api/tx/${tx1}`, null, BUY2);
  ok(r.body.payment_status === "waiting" && r.body.payments[0].status === "submitted", "proof is not paid yet");
  ok((await call("PATCH", `/api/tx/${tx1}/payments/${pay1}`, { action: "verify" }, AGT)).status === 403, "agent cannot verify payment");
  ok((await call("PATCH", `/api/tx/${tx1}/payments/${pay1}`, { action: "verify" }, DEV)).body.ok, "developer verifies payment");
  {
    const d = (await call("GET", `/api/tx/${tx1}`, null, DEV)).body;
    const p = d.payments.find((x) => x.id === pay1);
    ok(p.proof_doc_id && d.documents.find((x) => x.id === p.proof_doc_id).status === "approved", "proof document follows payment verification");
    ok(d.project && "booking_fee" in d.project, "tx detail carries project booking fee");
  }
  r = await call("GET", `/api/tx/${tx1}/payments/${pay1}/invoice`, null, BUY2);
  ok(r.status === 200 && /KWITANSI/.test(r.body.toString()) && /tidak menyimpan atau menahan dana/.test(r.body.toString()), "receipt html");
  ok((await call("GET", `/api/tx/${tx1}/payments/${pay1}/invoice`, null, AGT)).status === 403, "agent no invoice");
  ok((await call("POST", `/api/tx/${tx1}/advance`, {}, DEV)).body.stage === "financing_process", "passes gate after verification");

  // --- documents ---
  const kf = new FormData();
  kf.append("file", new Blob([Buffer.from([0xff, 0xd8, 0xff, 1])], { type: "image/jpeg" }), "ktp.jpg");
  ok((await call("POST", `/api/tx/${tx1}/documents?category=ktp`, kf, BUY2)).status === 428, "personal upload needs privacy consent");
  ok((await call("POST", `/api/tx/${tx1}/privacy-consent`, { agree: true }, BUY2)).body.ok, "buyer gives privacy consent");
  const kfb = new FormData();
  kfb.append("file", new Blob([Buffer.from([0xff, 0xd8, 0xff, 1])], { type: "image/jpeg" }), "ktp.jpg");
  r = await call("POST", `/api/tx/${tx1}/documents?category=ktp`, kfb, BUY2);
  ok(r.body.current_version === 1, "buyer uploads KTP");
  const ktp = r.body.id;
  const kf2 = new FormData();
  kf2.append("file", new Blob([Buffer.from([0xff, 0xd8, 0xff, 2])], { type: "image/jpeg" }), "ktp2.jpg");
  ok((await call("POST", `/api/tx/${tx1}/documents?category=ktp`, kf2, BUY2)).body.current_version === 2, "new version");
  const kf3 = new FormData();
  kf3.append("file", new Blob([Buffer.from([1])], { type: "image/jpeg" }), "k.jpg");
  ok((await call("POST", `/api/tx/${tx1}/documents?category=ktp`, kf3, AGT)).status === 403, "agent cannot upload KTP");
  r = await call("GET", `/api/tx/${tx1}`, null, AGT);
  ok(!r.body.documents.some((d) => d.category === "ktp"), "KTP hidden from agent");
  ok((await call("GET", `/api/tx/${tx1}/documents/${ktp}/download`, null, AGT)).status === 404, "agent cannot download KTP");
  r = await call("GET", `/api/tx/${tx1}/documents/${ktp}/download?v=1`, null, DEV);
  ok(r.status === 200 && r.body[3] === 1 && r.headers.get("cache-control") === "private, no-store", "developer downloads version 1");
  ok((await call("GET", `/api/files/private/tx/${tx1}/x`)).status === 404, "private files not public");
  ok((await call("PATCH", `/api/tx/${tx1}/documents/${ktp}`, { action: "reject" }, DEV)).status === 400, "reject needs reason");
  ok((await call("PATCH", `/api/tx/${tx1}/documents/${ktp}`, { action: "reject", reason: "Buram" }, DEV)).body.ok, "reject with reason");
  r = await call("GET", `/api/tx/${tx1}/documents/${ktp}/versions`, null, BUY2);
  ok(r.body.versions.length === 2 && r.body.access.some((l) => l.action === "download") && r.body.approvals.some((x) => x.to === "rejected" && x.reason === "Buram"), "versions + access log + approval log");
  const bad2 = new FormData();
  bad2.append("file", new Blob(["<html>"], { type: "text/html" }), "x.html");
  ok((await call("POST", `/api/tx/${tx1}/documents?category=lainnya`, bad2, DEV)).status === 400, "reject html document");

  // --- sub-statuses, appointment, chat ---
  ok((await call("PATCH", `/api/tx/${tx1}/status`, { field: "financing_status", value: "approved", bank: "BTN", note: "SP3K terbit" }, DEV)).body.ok, "kpr status");
  ok((await call("PATCH", `/api/tx/${tx1}/status`, { field: "financing_status", value: "approved" }, BUY2)).status === 403, "buyer cannot set status");
  ok((await call("POST", `/api/tx/${tx1}/appointments`, { kind: "akad", at: "2027-01-10T10:00:00+07:00", place: "Kantor Notaris" }, DEV)).body.status === "scheduled", "akad scheduled");
  ok((await call("POST", `/api/tx/${tx1}/messages`, { channel: "buyer_developer", body: "Halo" }, AGT)).status === 403, "agent not in buyer-developer chat");
  ok((await call("POST", `/api/tx/${tx1}/messages`, { channel: "buyer_agent", body: "Halo agen" }, BUY2)).body.id, "buyer chats agent");
  ok((await call("GET", `/api/tx/${tx1}/messages?channel=buyer_agent`, null, DEV)).status === 403, "developer cannot read buyer-agent chat");
  ok((await call("GET", `/api/tx/${tx1}/messages?channel=buyer_agent`, null, AGT)).body[0].body === "Halo agen", "agent reads chat");
  ok((await call("GET", `/api/tx/${tx1}/messages?channel=buyer_agent`, null, SA)).body.length === 1, "admin can read chats");

  // --- same status for all parties ---
  const views = await Promise.all([BUY2, AGT, DEV, SA].map((c) => call("GET", `/api/tx/${tx1}`, null, c)));
  ok(views.every((v) => v.body.stage === views[0].body.stage && v.body.payment_status === views[0].body.payment_status && v.body.financing_status === "approved"), "all parties see same status");
  ok(views[0].body.commission === null && views[1].body.commission, "buyer does not see commission");

  // --- commission ---
  const comId = views[2].body.commission.id;
  ok((await call("PATCH", `/api/commissions/${comId}`, { action: "approve" }, AGT)).status === 403, "agent cannot approve own commission");
  ok((await call("PATCH", `/api/commissions/${comId}`, { action: "set_amount", amount: 15000000 }, DEV)).status === 400, "amount change needs reason");
  ok((await call("PATCH", `/api/commissions/${comId}`, { action: "set_amount", amount: 15000000, reason: "Kesepakatan baru" }, DEV)).body.ok, "amount changed");
  ok((await call("PATCH", `/api/commissions/${comId}`, { action: "pay" }, DEV)).status === 409, "pay before approve blocked");
  // Phase 4: the agreed trigger (default: transaction completed) has not happened yet.
  ok(views[2].body.commission.trigger === "completed" && views[2].body.commission.agreement_id, "commission made under the project agreement");
  ok((await call("PATCH", `/api/commissions/${comId}`, { action: "approve" }, DEV)).status === 409, "approve blocked before the agreed trigger");

  // --- finish the transaction (final payment gate) ---
  let guard = 0;
  while (guard++ < 20) {
    const t = (await call("GET", `/api/tx/${tx1}`, null, DEV)).body;
    if (t.stage === "final_payment") break;
    const adv = await call("POST", `/api/tx/${tx1}/advance`, {}, DEV);
    if (adv.status !== 200) throw new Error("advance failed at " + t.stage + ": " + JSON.stringify(adv.body));
  }
  ok((await call("POST", `/api/tx/${tx1}/advance`, {}, DEV)).status === 409, "gate: not paid off before handover");
  r = await call("POST", `/api/tx/${tx1}/payments`, { kind: "final", amount: 795000000 }, DEV);
  const pf2 = new FormData();
  pf2.append("file", new Blob([Buffer.from("%PDF lunas")], { type: "application/pdf" }), "lunas.pdf");
  await call("POST", `/api/tx/${tx1}/payments/${r.body.id}/proof`, pf2, BUY2);
  await call("PATCH", `/api/tx/${tx1}/payments/${r.body.id}`, { action: "verify" }, DEV);
  ok((await call("GET", `/api/tx/${tx1}`, null, BUY2)).body.payment_status === "paid_off", "paid off");
  await call("POST", `/api/tx/${tx1}/advance`, {}, DEV);
  r = await call("POST", `/api/tx/${tx1}/advance`, { note: "Kunci diserahkan" }, DEV);
  ok(r.body.status === "completed" && r.body.handover_status === "done", "transaction completed");
  ok((await call("GET", `/api/projects/${prj}`)).body.units.find((u) => u.id === u1).status === "sold", "unit sold");
  r = await call("GET", `/api/tx/${tx1}`, null, BUY2);
  ok(r.body.flow.every((s) => s.state === "done") && r.body.events.length > 20, "full timeline");
  // Trigger reached → eligible → approve → pay (recorded as a payout).
  ok((await call("GET", `/api/commissions/${comId}/detail`, null, AGT)).body.status === "eligible", "commission eligible after completion");
  await call("PATCH", `/api/commissions/${comId}`, { action: "approve" }, DEV);
  ok((await call("PATCH", `/api/commissions/${comId}`, { action: "pay", reference: "TRF-1" }, DEV)).body.ok, "commission paid");
  r = await call("GET", "/api/commissions", null, AGT);
  ok(r.body[0].status === "paid" && r.body[0].amount === 15000000 && r.body[0].paid_amount === 15000000 && r.body[0].history.length === 5, "commission history " + (r.body[0] && r.body[0].history.length));

  // --- cancel releases unit ---
  const tx2 = both.find((x) => x.status === 200).body.id;
  ok((await call("POST", `/api/tx/${tx2}/cancel`, { reason: "Batal" }, BUY)).status === 403, "buyer cannot cancel");
  ok((await call("POST", `/api/tx/${tx2}/cancel`, { reason: "Pembeli mundur" }, DEV)).body.ok, "developer cancels");
  ok((await call("GET", `/api/projects/${prj}`)).body.units.find((u) => u.id === u2).status === "available", "unit released");

  // =====================================================================
  // Phase 2: categories, search, home, SEO, history, marketing, listing docs, moderation
  // =====================================================================
  {
    // categories
    r = await call("GET", "/api/categories");
    ok(r.body.length === 9 && r.body.map((c) => c.slug).join() === "rumah,tanah,apartemen,ruko,rukan,villa,gudang,komersial,lainnya", "nine default categories");
    ok(r.body.find((c) => c.slug === "rumah").count === 1 + cols.properties.docs.filter((d) => d.status === "published" && !d.is_deleted && /^rumah$/i.test(d.type)).length, "category count from live listings");
    ok((await call("POST", "/api/admin/categories", { name: "Kos-kosan" }, DEV)).status === 401, "non-admin cannot manage categories");
    r = await call("POST", "/api/admin/categories", { name: "Kos-kosan" }, SA);
    ok(r.body.slug === "kos-kosan" && r.body.active, "admin adds category");
    const kos = r.body.id;
    ok((await call("POST", "/api/admin/categories", { name: "Kos kosan" }, SA)).status === 409, "duplicate category slug");
    await call("PUT", `/api/admin/categories/${kos}`, { active: false, name: "Kos" }, SA);
    ok(!(await call("GET", "/api/categories")).body.some((c) => c.slug === "kos-kosan"), "inactive category hidden");
    ok((await call("DELETE", "/api/admin/categories/cat_rumah", null, SA)).status === 409, "used category cannot be deleted");
    ok((await call("DELETE", `/api/admin/categories/${kos}`, null, SA)).body.ok, "unused category deleted");

    // public listing, SEO url, hidden internals
    const pub = (await call("GET", `/api/projects/${prj}`)).body;
    ok(pub.slug === "griya-uji" && pub.category === "rumah" && pub.category_name === "Rumah", "slug and category on detail");
    ok((await call("GET", `/api/projects/griya-uji-${prj}`)).body.id === prj, "SEO url resolves");
    ok(!("marketing_materials" in pub) && !("verified_by" in pub) && !("commission_value" in pub), "public detail hides internal fields");

    // search: filters, sort, pagination, facets
    r = await call("POST", "/api/dev/projects", { name: "Villa Puncak Uji", location: "Puncak, Bogor", city: "Bogor", category: "villa", legal: "SHM", images: [photoUrl] }, DEV);
    const prj2 = r.body.id;
    r = await call("POST", `/api/dev/projects/${prj2}/units`, { units: [{ code: "V1", price: 2000000000, lt: 300, lb: 200, kt: 4 }, { code: "V2", price: 1500000000, lt: 200, lb: 120, kt: 3 }] }, DEV);
    const v1 = r.body[0].id;
    await call("PUT", `/api/dev/projects/${prj2}`, { status: "published" }, DEV);
    ok((await call("PATCH", `/api/admin/projects/${prj2}/verify`, { verification: "verified" }, SA)).body.ok, "second project verified");
    r = await call("GET", "/api/search/projects");
    ok(r.body.total === 2 && r.body.facets.cities.length === 2 && r.body.facets.categories.find((c) => c.slug === "villa").count === 1, "search all + facets");
    ok((await call("GET", "/api/search/projects?city=bogor")).body.items[0].id === prj2, "filter by city slug");
    ok((await call("GET", "/api/search/projects?category=rumah")).body.items.map((p) => p.id).join() === prj, "filter by category");
    ok((await call("GET", "/api/search/projects?price_max=1600000000")).body.total === 2, "price filter matches cheaper units");
    ok((await call("GET", "/api/search/projects?price_min=1600000000")).body.items.map((p) => p.id).join() === prj2, "price min");
    ok((await call("GET", "/api/search/projects?lt_min=250&kt_min=4")).body.items[0].matched_units === 1, "land size and rooms filter");
    ok((await call("GET", "/api/search/projects?lb_max=50")).body.total === 0, "building size filter");
    ok((await call("GET", "/api/search/projects?q=puncak")).body.total === 1, "keyword search");
    ok((await call("GET", "/api/search/projects?sort=price_desc")).body.items[0].id === prj2, "sort by price");
    r = await call("GET", "/api/search/projects?per_page=1&page=2");
    ok(r.body.items.length === 1 && r.body.pages === 2 && r.body.page === 2, "pagination");
    ok(!r.body.items.some((p) => "commission_value" in p), "search hides commission");

    // home & sitemap
    await call("PATCH", `/api/admin/projects/${prj2}/feature`, { featured: true }, SA);
    r = await call("GET", "/api/market/home");
    ok(r.body.featured.some((l) => l.id === prj2) && r.body.featured_projects[0].id === prj2 && r.body.latest.length > 0 && r.body.developers.length === 1 && r.body.developers[0].projects === 2, "marketplace home from live data");
    ok(r.body.totals.listings === 2 + cols.properties.docs.filter((d) => d.status === "published" && !d.is_deleted).length, "home counts projects and Huniaja listings");
    ok(r.body.totals.projects === 2 && r.body.categories.length === 9, "home totals and categories");
    r = await call("GET", "/api/search?kind=listing&per_page=48");
    ok(r.body.total > 0 && r.body.items.every((l) => l.kind === "listing" && l.url.startsWith("/properti/")), "unified search includes Huniaja listings");
    ok((await call("GET", "/api/search?q=puncak")).body.items[0].url === `/proyek/villa-puncak-uji-${prj2}`, "unified search finds projects with SEO url");
    r = await call("GET", "/api/sitemap.xml");
    const xml = r.body.toString();
    ok(/application\/xml/.test(r.headers.get("content-type")) && xml.includes(`/proyek/griya-uji-${prj}`) && xml.includes("/cari-properti/lokasi/bogor") && xml.includes("/cari-properti/kategori/villa") && xml.includes("/properti/"), "sitemap lists listings and landing pages");

    // unit history: price change + status from transactions
    ok((await call("PUT", `/api/dev/units/${v1}`, { price: 1, status: "unavailable" }, AGT)).status === 403, "agent cannot change price or status");
    ok((await call("PUT", `/api/dev/units/${v1}`, { price: 1900000000, reason: "Promo akhir tahun" }, DEV)).body.price === 1900000000, "developer changes price");
    await call("PUT", `/api/dev/units/${v1}`, { status: "unavailable" }, DEV);
    r = await call("GET", `/api/dev/units/${v1}/history`, null, DEV);
    ok(r.body.prices.length === 2 && r.body.prices[0].new_price === 1900000000 && r.body.prices[0].note === "Promo akhir tahun", "price history");
    ok(r.body.availability[0].to === "unavailable" && r.body.availability[0].from === "available", "availability history");
    ok((await call("GET", `/api/dev/units/${v1}/history`, null, AGT)).status === 403, "agent cannot read unit history");
    r = await call("GET", `/api/dev/units/${u1}/history`, null, DEV);
    ok(["reserved", "booked", "sold"].every((s) => r.body.availability.some((h) => h.to === s && h.transaction_id === tx1)), "transaction moves recorded in unit history");
    ok((await call("GET", `/api/dev/units/${u2}/history`, null, DEV)).body.availability.some((h) => h.to === "available" && /dibatalkan/.test(h.note)), "cancel recorded in unit history");

    // agent marketing list, referral clicks, commission policy
    r = await call("GET", "/api/agent/catalog", null, AGT);
    ok(r.body.length === 2 && r.body.every((p) => p.in_marketing === false && "commission_value" in p), "agent catalog with commission policy");
    ok((await call("POST", `/api/agent/marketing/${prj}`, {}, BUY)).status === 403, "buyer cannot add to marketing list");
    ok((await call("POST", `/api/agent/marketing/${prj}`, {}, AGT)).body.added, "agent adds project to marketing list");
    await call("PUT", `/api/dev/projects/${prj}`, { marketing_materials: [{ title: "Brosur", url: "https://contoh.id/brosur.pdf" }, { title: "Jahat", url: "javascript:alert(1)" }] }, DEV);
    for (let i = 0; i < 3; i++) await call("POST", "/api/referrals/hit", { code: me.agent_code, project_id: `griya-uji-${prj}` });
    ok((await call("POST", "/api/referrals/hit", { code: "AG000000", project_id: prj })).body.ok === false, "unknown referral code ignored");
    r = await call("GET", "/api/agent/marketing", null, AGT);
    ok(r.body.length === 1 && r.body[0].clicks === 3 && r.body[0].live && r.body[0].project.marketing_materials.length === 1, "marketing list with clicks and safe materials");
    ok((await call("GET", "/api/agent/marketing", null, AG2)).body.length === 0, "marketing list is per agent");
    r = await call("GET", `/api/dev/projects/${prj}/stats`, null, DEV);
    ok(r.body.agents_marketing === 1 && r.body.referral_clicks === 3 && r.body.completed === 1 && r.body.units.sold === 1, "project performance");
    ok((await call("GET", `/api/dev/projects/${prj}/stats`, null, AGT)).status === 403, "agent cannot read project stats");
    ok((await call("DELETE", `/api/agent/marketing/${prj}`, null, AGT)).body.added === false, "agent removes from list");

    // listing documents: private to owner developer and admins
    const sf = new FormData();
    sf.append("file", new Blob([Buffer.from("%PDF sertifikat")], { type: "application/pdf" }), "shm.pdf");
    ok((await call("POST", `/api/dev/projects/${prj}/documents?type=sertifikat`, sf, AGT)).status === 403, "agent cannot upload listing document");
    const sf2 = new FormData();
    sf2.append("file", new Blob([Buffer.from("%PDF sertifikat")], { type: "application/pdf" }), "shm.pdf");
    r = await call("POST", `/api/dev/projects/${prj}/documents?type=sertifikat`, sf2, DEV);
    ok(r.body.status === "uploaded" && !("path" in r.body), "developer uploads listing document");
    const pdoc = r.body.id;
    ok((await call("GET", `/api/dev/projects/${prj}/documents/${pdoc}/download`, null, AGT)).status === 403, "agent cannot open listing document");
    ok((await call("GET", `/api/dev/projects/${prj}/documents/${pdoc}/download`)).status === 401, "public cannot open listing document");
    r = await call("GET", `/api/dev/projects/${prj}/documents/${pdoc}/download`, null, SA);
    ok(r.status === 200 && r.headers.get("cache-control") === "private, no-store", "admin opens listing document");
    ok((await call("GET", "/api/admin/projects", null, SA)).body.find((p) => p.id === prj).documents_pending === 1, "admin sees pending listing documents");
    ok((await call("PATCH", `/api/admin/projects/${prj}/documents/${pdoc}`, { action: "reject" }, SA)).status === 400, "document reject needs reason");
    ok((await call("PATCH", `/api/admin/projects/${prj}/documents/${pdoc}`, { action: "verify" }, SA)).body.ok, "admin verifies listing document");

    // moderation: suspend hides everywhere; developer cannot lift it
    ok((await call("PATCH", `/api/admin/projects/${prj2}/verify`, { verification: "suspended" }, SA)).status === 400, "suspend needs reason");
    ok((await call("PATCH", `/api/admin/projects/${prj2}/verify`, { verification: "suspended", reason: "Laporan iklan menyesatkan" }, SA)).body.ok, "admin suspends listing");
    ok((await call("GET", `/api/projects/${prj2}`)).status === 404 && (await call("GET", "/api/search/projects")).body.total === 1, "suspended listing hidden from public and search");
    ok((await call("POST", `/api/agent/marketing/${prj2}`, {}, AGT)).status === 404, "suspended listing cannot be marketed");
    await call("PUT", `/api/dev/projects/${prj2}`, { description: "Diperbaiki" }, DEV);
    ok((await call("GET", "/api/admin/projects", null, SA)).body.find((p) => p.id === prj2).verification === "suspended", "developer edit does not lift suspension");
    ok((await call("PATCH", `/api/admin/projects/${prj2}/verify`, { verification: "rejected", reason: "Lengkapi izin" }, SA)).body.ok, "admin rejects listing with reason");
    await call("PUT", `/api/dev/projects/${prj2}`, { description: "Izin dilengkapi" }, DEV);
    ok((await call("GET", "/api/admin/projects", null, SA)).body.find((p) => p.id === prj2).verification === "pending", "fixed listing returns to review");
    ok((await call("DELETE", `/api/admin/projects/${prj2}`, { confirm: "Villa Puncak Uji" }, SA)).body.ok, "clean up second project");
    ok(!(cols.property_prices.docs.some((d) => d.project_id === prj2)), "project delete clears its unit history");

    // --- Phase 2 completion: rent, province/district, bathrooms, relevance ---
    ok((await call("POST", "/api/dev/projects", { name: "X", location: "Y", offer_type: "lelang" }, DEV)).status === 400, "unknown offer type refused");
    r = await call("POST", "/api/dev/projects", {
      name: "Ruko Sewa Cibinong Uji", location: "Jl. Raya Cibinong", city: "Bogor", province: "Jawa Barat", district: "Cibinong",
      category: "ruko", legal: "SHGB", images: [photoUrl], offer_type: "rent", rent_period: "tahun",
    }, DEV);
    const prj3 = r.body.id;
    ok(r.body.offer_type === "rent" && r.body.rent_period === "tahun" && r.body.province === "Jawa Barat" && r.body.district === "Cibinong", "rental project with province and district");
    await call("POST", `/api/dev/projects/${prj3}/units`, { units: [{ code: "R1", price: 60000000, lt: 80, lb: 150, kt: 2, km: 3 }, { code: "R2", price: 45000000, lt: 70, lb: 120, kt: 1, km: 1 }] }, DEV);
    await call("PUT", `/api/dev/projects/${prj3}`, { status: "published" }, DEV);
    await call("PATCH", `/api/admin/projects/${prj3}/verify`, { verification: "verified" }, SA);
    ok((await call("GET", "/api/search/projects?offer=rent")).body.items.map((p) => p.id).join() === prj3, "filter: for rent");
    ok(!(await call("GET", "/api/search/projects?offer=sale")).body.items.some((p) => p.id === prj3), "filter: for sale excludes rentals");
    ok((await call("GET", `/api/projects/${prj}`)).body.offer_type === "sale", "older projects count as for sale");
    ok((await call("GET", "/api/search/projects?province=jawa-barat")).body.items.map((p) => p.id).join() === prj3, "filter: province slug");
    ok((await call("GET", "/api/search/projects?district=Cibinong")).body.total === 1 && (await call("GET", "/api/search/projects?district=bojong")).body.total === 0, "filter: district");
    r = await call("GET", "/api/search/projects?km_min=2");
    ok(r.body.total === 1 && r.body.items[0].matched_units === 1 && r.body.items[0].match_price === 60000000, "filter: bathrooms match units");
    r = await call("GET", "/api/search/projects?offer=rent&province=jawa-barat&city=bogor&district=cibinong&km_min=1&price_max=50000000&lb_min=100");
    ok(r.body.total === 1 && r.body.items[0].matched_units === 1, "combined filters work together");
    r = await call("GET", "/api/search/projects?province=jawa-barat");
    ok(r.body.facets.provinces.some((x) => x.name === "Jawa Barat") && r.body.facets.districts.map((x) => x.name).join() === "Cibinong" && r.body.facets.offers.find((x) => x.key === "rent").count === 1, "facets: provinces, districts, offer types");
    r = await call("GET", "/api/search/projects?q=cibinong ruko");
    ok(r.body.items[0].id === prj3 && r.body.items[0].relevance > 0, "multi-word search ranked by relevance");
    ok((await call("GET", "/api/search/projects?q=ruko tidakada")).body.total === 0, "every word must match");
    await call("PUT", `/api/dev/projects/${prj3}`, { offer_type: "sale" }, DEV);
    ok((await call("GET", "/api/admin/projects", null, SA)).body.find((p) => p.id === prj3).verification === "pending", "changing sale/rent sends listing back to review");
    await call("PATCH", `/api/admin/projects/${prj3}/verify`, { verification: "verified" }, SA);
    await call("PUT", `/api/dev/projects/${prj3}`, { offer_type: "rent" }, DEV);
    await call("PATCH", `/api/admin/projects/${prj3}/verify`, { verification: "verified" }, SA);

    // search history (per account, filters only, newest first, clearable)
    ok((await call("GET", "/api/me/search-history")).status === 401, "search history needs login");
    ok((await call("POST", "/api/me/search-history", { params: "offer=rent&city=bogor&evil=<x>", label: "Ruko disewa di Bogor" }, BUY)).body.saved, "search saved");
    await call("POST", "/api/me/search-history", { params: "?city=bogor&offer=rent", label: "Ruko disewa di Bogor" }, BUY);
    ok((await call("POST", "/api/me/search-history", { params: "sort=newest" }, BUY)).body.saved === false, "sort alone is not saved");
    await call("POST", "/api/me/search-history", { params: "q=villa" }, BUY);
    r = await call("GET", "/api/me/search-history", null, BUY);
    ok(r.body.length === 2 && r.body[0].params === "q=villa" && r.body[1].params === "offer=rent&city=bogor" && r.body[1].count === 2, "history deduped, cleaned, newest first");
    ok((await call("GET", "/api/me/search-history", null, BUY2)).body.length === 0, "history is private per user");
    ok((await call("DELETE", `/api/me/search-history/${r.body[0].id}`, null, BUY2)).status === 404, "cannot delete another user's history");
    ok((await call("DELETE", `/api/me/search-history/${r.body[0].id}`, null, BUY)).body.ok, "delete one history row");
    for (let i = 0; i < 25; i++) await call("POST", "/api/me/search-history", { params: `price_max=${(i + 1) * 100000000}` }, BUY);
    ok((await call("GET", "/api/me/search-history", null, BUY)).body.length === 20, "history keeps the last 20");
    ok((await call("DELETE", "/api/me/search-history", null, BUY)).body.ok && (await call("GET", "/api/me/search-history", null, BUY)).body.length === 0, "clear all history");

    // recently viewed
    ok((await call("POST", "/api/me/viewed", { item_id: prj3 })).status === 401, "viewed needs login");
    ok((await call("POST", "/api/me/viewed", { item_id: "prj_tidakada" }, BUY)).status === 404, "unknown listing not recorded");
    await call("POST", "/api/me/viewed", { item_id: prj }, BUY);
    await call("POST", "/api/me/viewed", { item_id: prj3 }, BUY);
    await call("POST", "/api/me/viewed", { item_id: prj3 }, BUY);
    r = await call("GET", "/api/me/viewed", null, BUY);
    ok(r.body.length === 2 && r.body[0].id === prj3 && r.body[0].view_count === 2 && r.body[0].url.startsWith("/proyek/"), "recently viewed newest first with count");
    ok(!r.body.some((x) => "commission_value" in x || "variants" in x), "viewed cards hide internals");
    ok((await call("GET", "/api/me/viewed", null, BUY2)).body.length === 0, "viewed is private per user");

    // comparison saved on the account
    ok((await call("PUT", "/api/me/compare", { ids: [prj, prj3, "a", "b"] }, BUY)).status === 400, "compare max 3");
    r = await call("PUT", "/api/me/compare", { ids: [prj, prj3, "prj_tidakada"] }, BUY);
    ok(r.body.ids.join() === `${prj},${prj3}` && r.body.items.length === 2, "compare saves only live listings");
    ok((await call("GET", "/api/me/compare", null, BUY)).body.items.map((i) => i.id).join() === `${prj},${prj3}`, "compare list kept on account");
    ok((await call("GET", "/api/me/compare", null, BUY2)).body.ids.length === 0, "compare is per user");

    // listing reports
    ok((await call("POST", "/api/listing-reports", { item_id: prj3, reason: "bohong" })).status === 400, "report needs a known reason");
    ok((await call("POST", "/api/listing-reports", { item_id: prj3, reason: "other", note: "x" })).status === 400, "'other' needs an explanation");
    ok((await call("POST", "/api/listing-reports", { item_id: "prj_tidakada", reason: "sold" })).status === 404, "report on unknown listing refused");
    r = await call("POST", "/api/listing-reports", { item_id: prj3, reason: "wrong_price", note: "Harga di lokasi beda" }, BUY);
    ok(r.body.ok, "buyer reports a listing");
    const rep = r.body.id;
    ok((await call("POST", "/api/listing-reports", { item_id: prj3, reason: "sold" }, BUY)).status === 409, "one open report per person per listing");
    ok((await call("POST", "/api/listing-reports", { item_id: prj3, reason: "sold", email: "tamu@contoh.id" })).body.ok, "visitor can report without account");
    ok((await call("GET", "/api/admin/listing-reports", null, DEV)).status === 401, "developer cannot read reports");
    r = await call("GET", "/api/admin/listing-reports?status=open", null, SA);
    ok(r.body.items.length === 2 && r.body.counts.open === 2 && r.body.items.every((x) => !("reporter_key" in x)) && r.body.items.some((x) => x.item_title === "Ruko Sewa Cibinong Uji"), "admin sees reports without internal keys");
    ok((await call("PATCH", `/api/admin/listing-reports/${rep}`, { status: "resolved" }, SA)).status === 400, "closing a report needs a note");
    ok((await call("PATCH", `/api/admin/listing-reports/${rep}`, { status: "resolved", resolution: "Harga sudah dikoreksi developer" }, SA)).body.ok, "admin resolves report");
    ok((await call("PATCH", `/api/admin/listing-reports/${rep}`, { status: "dismissed", resolution: "ditolak saja" }, SA)).status === 409, "closed report stays closed");
    ok((await call("GET", "/api/notifications", null, BUY)).body.items.some((n) => /Laporan Anda/.test(n.title)), "reporter told the outcome");

    // duplicate check
    r = await call("POST", "/api/dev/projects", { name: "Ruko Sewa  Cibinong-Uji", location: "Cibinong", city: "bogor", category: "ruko" }, DEV);
    const prj4 = r.body.id;
    r = await call("GET", "/api/admin/duplicates", null, SA);
    const grp = r.body.find((g) => g.items.some((x) => x.id === prj3));
    ok(grp && grp.items.some((x) => x.id === prj4) && grp.items[0].reasons.includes("Nama dan kota sama"), "duplicate listing found by name and city");
    ok((await call("GET", "/api/admin/duplicates", null, DEV)).status === 401, "developer cannot run duplicate check");
    await call("DELETE", `/api/admin/projects/${prj4}`, { confirm: "Ruko Sewa  Cibinong-Uji" }, SA);
    await call("DELETE", `/api/admin/projects/${prj3}`, { confirm: "Ruko Sewa Cibinong Uji" }, SA);
    await call("PUT", "/api/me/compare", { ids: [] }, BUY);
  }

  // --- complaints ---
  r = await call("POST", "/api/complaints", { subject: "Dokumen lama", body: "Verifikasi lambat", transaction_id: tx1 }, BUY2);
  ok(r.body.status === "open" && r.body.transaction_code, "complaint created");
  ok((await call("POST", `/api/complaints/${r.body.id}/replies`, { body: "Kami cek" }, SA)).body.ok, "admin replies");
  ok((await call("GET", "/api/complaints", null, BUY2)).body[0].status === "in_progress", "complaint in progress");
  ok((await call("GET", "/api/complaints", null, BUY)).body.length === 0, "complaints private");

  // --- notifications ---
  r = await call("GET", "/api/notifications", null, BUY2);
  ok(r.body.unread > 3 && r.body.items.every((n) => n.at && n.sender), "buyer notifications");
  await call("POST", "/api/notifications/read", {}, BUY2);
  ok((await call("GET", "/api/notifications", null, BUY2)).body.unread === 0, "mark all read");

  // --- analytics ---
  r = await call("GET", "/api/admin/analytics", null, SA);
  ok(r.body.completed === 1 && r.body.cancelled === 1 && r.body.users.developers === 1 && r.body.by_developer[0].label === "Dev Satu", "admin analytics");
  ok((await call("GET", "/api/admin/analytics?city=Jakarta", null, SA)).body.total_transactions === 0, "analytics filter");
  r = await call("GET", "/api/me/stats", null, DEV);
  ok(r.body.projects[0].sold === 1 && r.body.commission.paid === 15000000, "developer stats");
  ok((await call("GET", "/api/dev/agents", null, DEV)).body.length >= 1, "developer agents list");

  // --- audit log ---
  r = await call("GET", `/api/admin/audit-logs?entity=transactions&entity_id=${tx1}`, null, SA);
  ok(r.body.some((l) => l.action === "transaction.stage_changed" && l.before && l.after && l.ip !== undefined), "audit trail for transaction");
  ok(!JSON.stringify((await call("GET", "/api/admin/audit-logs?action=user.registered", null, SA)).body).includes("password_hash"), "audit hides password hash");
  await call("POST", "/api/admin/admins", { email: "staf@huniaja.com", password: "stafpass123", role: "admin" }, SA);
  r = await call("POST", "/api/admin/login", { email: "staf@huniaja.com", password: "stafpass123" });
  const ST = { Authorization: "Bearer " + r.body.token };
  ok((await call("GET", "/api/admin/audit-logs", null, ST)).status === 403, "normal admin cannot read audit log");
  ok((await call("POST", "/api/admin/admins", { email: "x@huniaja.com", password: "12345678" }, ST)).status === 403, "normal admin cannot add admins");
  ok((await call("GET", "/api/admin/analytics", null, ST)).status === 200, "normal admin sees analytics");
  ok((await call("DELETE", "/api/admin/audit-logs")).status === 405, "audit log cannot be deleted");

  // --- security ---
  ok((await call("GET", "/api/status")).status === 401, "status list needs admin");
  for (let i = 0; i < 10; i++) await call("POST", "/api/auth/login", { email: "korban@ex.com", password: "salah" + i });
  ok((await call("POST", "/api/auth/login", { email: "korban@ex.com", password: "x" })).status === 429, "login brute force limited");
  ok((await call("GET", "/api/meta")).body.stages.length === 20, "meta stages");
  ok((await call("POST", `/api/admin/users`, { email: "s@ex.com", password: "123456" }, ST)).body.ok, "admin creates user");
  const sid = (await call("GET", "/api/admin/users?q=s%40ex.com", null, ST)).body[0].user_id;
  ok((await call("DELETE", `/api/admin/users/${sid}`, null, ST)).status === 403, "only super admin deletes users");

  // =====================================================================
  // Phase 3: booking engine, attribution, alternative statuses, tasks, notes, workflows
  // =====================================================================
  {
    const ag2Code = (await call("GET", "/api/auth/me", null, AG2)).body.agent_code;
    await call("PUT", `/api/dev/projects/${prj}`, { booking_hold_hours: 24, booking_terms: "Booking fee tidak dapat dikembalikan setelah dikonfirmasi." }, DEV);
    ok((await call("PUT", `/api/dev/projects/${prj}`, { booking_hold_hours: 0 }, DEV)).status === 400, "hold hours validated");
    await call("PATCH", `/api/admin/projects/${prj}/verify`, { verification: "verified" }, SA);
    r = await call("POST", `/api/dev/projects/${prj}/units`, { units: [{ code: "B-1", price: 900000000, kt: 3, lt: 90 }, { code: "B-2", price: 910000000 }, { code: "B-3", price: 920000000 }, { code: "B-4", price: 930000000 }] }, DEV);
    const [u3, u4, u5, u6] = r.body.map((u) => u.id);

    // Booking quote: price, fee, terms, methods, hold time.
    r = await call("GET", `/api/units/${u3}/booking-quote`);
    ok(r.status === 200 && r.body.price === 900000000 && r.body.hold_hours === 24 && /tidak dapat dikembalikan/.test(r.body.terms) &&
      r.body.methods.map((m) => m.key).join() === "kpr,cash" && r.body.methods[1].flow.every((s) => s.key !== "financing_process") && r.body.available, "booking quote");

    // Concurrency: ten simultaneous bookings of one unit, exactly one wins.
    const who = [BUY, BUY2, BUY, BUY2, BUY, BUY2, BUY, BUY2, BUY, BUY2];
    const race = await Promise.all(who.map((c, i) => call("POST", "/api/tx", { unit_id: u3, type: i % 2 ? "cash" : "kpr", accept_terms: true }, c)));
    const wins = race.filter((x) => x.status === 200);
    ok(wins.length === 1 && race.filter((x) => x.status === 409).length === 9, "10 concurrent bookings: exactly one wins " + JSON.stringify(race.map((x) => x.status)));
    const won = wins[0].body;
    ok(/^BK-\d{6}-[0-9A-F]{6}$/.test(won.booking.code) && won.booking.status === "requested" && won.booking_expires_at > new Date().toISOString(), "booking record with expiry");
    ok(cols.bookings.docs.filter((b) => b.unit_id === u3 && b.active_lock).length === 1 && cols.booking_items.docs.filter((x) => x.unit_id === u3).length === 1, "one live booking + item per unit");
    ok(cols.property_units.docs.find((u) => u.id === u3).transaction_id === won.id, "unit locked by the winning transaction");
    ok(cols.transactions.docs.filter((t) => t.unit_id === u3).length === 1, "losers leave no transaction behind");
    ok(won.price_snapshot.price === 900000000 && won.unit_snapshot.code === "B-1" && won.unit_snapshot.kt === 3, "price and unit snapshot");
    await call("PUT", `/api/dev/units/${u3}`, { price: 999000000, reason: "Kenaikan harga" }, DEV);
    r = await call("GET", `/api/tx/${won.id}`, null, DEV);
    ok(r.body.price_snapshot.price === 900000000 && r.body.value === 900000000, "price change after booking does not touch the transaction");
    ok(r.body.tasks.some((t) => t.auto_key === "confirm_unit" && t.due_at === won.booking_expires_at), "auto task due at booking expiry");
    ok((await call("PUT", `/api/dev/units/${u3}`, { status: "unavailable" }, DEV)).status === 409, "developer cannot switch off a reserved unit");

    // Reject releases the unit.
    ok((await call("POST", `/api/tx/${won.id}/reject`, { reason: "Unit dipakai kantor pemasaran" }, AGT)).status === 403, "agent cannot reject");
    ok((await call("POST", `/api/tx/${won.id}/reject`, { reason: "x" }, DEV)).status === 400, "reject needs reason");
    ok((await call("POST", `/api/tx/${won.id}/reject`, { reason: "Unit dipakai kantor pemasaran" }, DEV)).body.status === "rejected", "developer rejects booking");
    r = await call("GET", `/api/tx/${won.id}`, null, SA);
    ok(r.body.status === "rejected" && r.body.booking.status === "rejected" && r.body.booking.active_lock === false && r.body.tasks.every((t) => t.status !== "open"), "booking rejected, tasks closed");
    ok(cols.property_units.docs.find((u) => u.id === u3).status === "available", "unit released after rejection");
    ok((await call("POST", `/api/tx/${won.id}/reject`, { reason: "lagi lagi" }, DEV)).status === 403, "cannot reject twice");
    ok((await call("POST", `/api/tx/${won.id}/advance`, {}, DEV)).status === 403, "rejected transaction is closed");

    // Expiry: an unconfirmed booking past its deadline frees the unit automatically.
    r = await call("POST", "/api/tx", { unit_id: u5, type: "cash" }, BUY);
    const txExp = r.body.id;
    const past = new Date(Date.now() - 60000).toISOString();
    cols.bookings.docs.find((b) => b.transaction_id === txExp).expires_at = past;
    cols.transactions.docs.find((t) => t.id === txExp).booking_expires_at = past;
    ok((await call("POST", `/api/tx/${txExp}/advance`, {}, DEV)).status === 403, "expired booking cannot be confirmed");
    r = await call("GET", `/api/tx/${txExp}`, null, BUY);
    ok(r.body.status === "expired" && r.body.booking.status === "expired" && r.body.status_label === "Kedaluwarsa", "booking expired");
    ok(r.body.events.some((e) => e.to === "expired" && e.source === "system" && e.actor_name === "Sistem Huniaja"), "expiry logged by the system");
    ok(cols.property_units.docs.find((u) => u.id === u5).status === "available", "unit released on expiry");
    ok((await call("POST", "/api/tx", { unit_id: u5, type: "cash" }, BUY2)).status === 200, "expired unit can be booked again");

    // Agent booking with immutable attribution.
    r = await call("POST", "/api/tx", { unit_id: u4, type: "kpr", buyer_name: "Pembeli Baru", buyer_email: "baru@ex.com" }, AGT);
    const t4 = r.body;
    ok(t4.attribution.agent_code === me.agent_code && t4.attribution.source === "agent_booking" && t4.attribution.locked && t4.attribution.evidence.length === 1 &&
      t4.attribution.buyer_id && t4.attribution.unit_id === u4 && t4.attribution.referred_at, "attribution recorded");
    r = await call("GET", `/api/tx/${t4.id}`, null, BUY2);
    ok(r.body.attribution.agent_code === me.agent_code && !("evidence" in r.body.attribution), "buyer sees credited agent without evidence");
    ok(r.body.participants.length === 3 && r.body.participants.every((p) => p.user_id), "participants recorded");
    ok(r.body.sections && r.body.sections.payment.agreed_price === 910000000 && r.body.can.dispute && !r.body.can.reject, "room sections and buyer permissions");
    ok((await call("GET", `/api/bookings/${t4.booking_id}`, null, AG2)).status === 403, "other agent cannot read booking");
    ok((await call("GET", "/api/bookings", null, BUY2)).body.some((b) => b.id === t4.booking_id), "buyer lists own booking");
    ok(!(await call("GET", "/api/bookings", null, BUY)).body.some((b) => b.id === t4.booking_id), "other buyer does not see booking");
    ok((await call("PATCH", `/api/leads/${leadId}`, { agent_code: ag2Code }, DEV)).status === 409, "lead agent locked after booking");

    // Tasks: owners and responsible parties.
    r = await call("GET", `/api/tx/${t4.id}`, null, AGT);
    const agTask = r.body.tasks.find((t) => t.responsible_role === "agent");
    const devTask = r.body.tasks.find((t) => t.responsible_role === "developer");
    ok(agTask && devTask, "stage tasks for agent and developer");
    ok((await call("PATCH", `/api/tx/${t4.id}/tasks/${devTask.id}`, { action: "done" }, AGT)).status === 403, "agent cannot close developer task");
    ok((await call("PATCH", `/api/tx/${t4.id}/tasks/${agTask.id}`, { action: "done", note: "Sudah telepon pembeli" }, AGT)).body.status === "done", "agent closes own task with evidence");
    ok((await call("POST", `/api/tx/${t4.id}/tasks`, { title: "Siapkan PPJB" }, AGT)).status === 403, "agent cannot create tasks");
    r = await call("POST", `/api/tx/${t4.id}/tasks`, { title: "Kirim brosur spesifikasi", responsible_role: "buyer", due_at: "2027-01-05" }, DEV);
    ok(r.body.responsible_id && r.body.status === "open", "developer assigns task to buyer");

    // Notes: shared, staff-only, private. Append-only.
    await call("POST", `/api/tx/${t4.id}/notes`, { body: "Harga nego final", visibility: "internal" }, DEV);
    await call("POST", `/api/tx/${t4.id}/notes`, { body: "Mohon info jadwal survei", visibility: "all" }, BUY2);
    await call("POST", `/api/tx/${t4.id}/notes`, { body: "Catatan pribadi agen", visibility: "private" }, AGT);
    ok((await call("POST", `/api/tx/${t4.id}/notes`, { body: "coba", visibility: "internal" }, AGT)).body.visibility === "all", "agent cannot post staff-only note");
    const noteOf = async (c) => (await call("GET", `/api/tx/${t4.id}`, null, c)).body.notes.map((x) => x.body);
    ok((await noteOf(DEV)).includes("Harga nego final") && !(await noteOf(DEV)).includes("Catatan pribadi agen"), "developer sees internal, not agent private");
    ok(!(await noteOf(AGT)).includes("Harga nego final") && (await noteOf(AGT)).includes("Catatan pribadi agen"), "agent sees own private, not internal");
    ok(!(await noteOf(BUY2)).includes("Harga nego final") && (await noteOf(BUY2)).includes("Mohon info jadwal survei"), "buyer sees shared notes only");
    ok((await call("DELETE", `/api/tx/${t4.id}/notes/x`, null, DEV)).status === 404, "notes cannot be deleted");

    // Hold / resume.
    ok((await call("POST", `/api/tx/${t4.id}/hold`, { reason: "Menunggu keputusan keluarga" }, DEV)).body.status === "on_hold", "transaction on hold");
    ok((await call("POST", `/api/tx/${t4.id}/advance`, {}, DEV)).status === 409, "on hold blocks advance");
    ok((await call("POST", `/api/tx/${t4.id}/resume`, {}, BUY2)).status === 403, "buyer cannot resume");
    ok((await call("POST", `/api/tx/${t4.id}/resume`, { note: "Lanjut" }, DEV)).body.status === "active", "resumed");

    // Attribution dispute, two-sided approval.
    ok((await call("POST", `/api/tx/${t4.id}/disputes`, { kind: "attribution", reason: "Pembeli datang dari agen lain", proposed_agent_code: ag2Code }, BUY2)).status === 403, "buyer cannot open attribution dispute");
    ok((await call("POST", `/api/tx/${t4.id}/disputes`, { kind: "attribution", reason: "pendek" }, DEV)).status === 400, "dispute needs a real reason");
    r = await call("POST", `/api/tx/${t4.id}/disputes`, { kind: "attribution", reason: "Pembeli pertama kali datang lewat Agen Dua di pameran", proposed_agent_code: ag2Code, evidence: ["Foto buku tamu pameran 12 Des"] }, DEV);
    const dsp = r.body;
    ok(dsp.status === "open" && dsp.proposed_agent_code === ag2Code && dsp.current_agent_code === me.agent_code, "attribution dispute opened");
    ok((await call("GET", `/api/tx/${t4.id}`, null, DEV)).body.status === "disputed", "transaction disputed");
    ok((await call("POST", `/api/tx/${t4.id}/advance`, {}, DEV)).status === 409, "dispute blocks advance");
    ok((await call("PATCH", `/api/tx/${t4.id}/disputes/${dsp.id}`, { action: "approve" }, BUY2)).status === 403, "buyer cannot approve attribution");
    r = await call("PATCH", `/api/tx/${t4.id}/disputes/${dsp.id}`, { action: "approve" }, DEV);
    ok(r.body.status === "open" && r.body.approvals.length === 1, "one side approved: still open");
    ok((await call("GET", `/api/tx/${t4.id}`, null, AGT)).body.agent_id === (await call("GET", "/api/auth/me", null, AGT)).body.user_id, "attribution unchanged by one side");
    r = await call("PATCH", `/api/tx/${t4.id}/disputes/${dsp.id}`, { action: "approve", note: "Setuju, memang dari Agen Dua" }, AGT);
    ok(r.body.status === "resolved" && r.body.applied, "both sides approved: resolved");
    r = await call("GET", `/api/tx/${t4.id}`, null, AG2);
    ok(r.status === 200 && r.body.status === "active" && r.body.attribution.agent_code === ag2Code && r.body.attribution.version === 2 &&
      r.body.attribution_history.length === 1 && r.body.attribution_history[0].agent_code === me.agent_code, "attribution moved with history");
    ok(r.body.participants.filter((p) => p.role === "agent" && p.active).length === 1, "one active agent participant");
    ok(r.body.events.some((e) => e.kind === "attribution" && e.from === me.agent_code && e.to === ag2Code), "attribution change on timeline");
    ok((await call("GET", `/api/tx/${t4.id}`, null, AGT)).status === 403, "previous agent loses access");
    ok((await call("GET", `/api/admin/audit-logs?action=transaction.attribution_changed`, null, SA)).body.length === 1, "attribution change audited");

    // Other dispute decided by admin.
    r = await call("POST", `/api/tx/${t4.id}/disputes`, { kind: "price", reason: "Harga di brosur berbeda dengan tagihan" }, BUY2);
    ok((await call("PATCH", `/api/tx/${t4.id}/disputes/${r.body.id}`, { action: "resolve", note: "Dicek" }, DEV)).status === 403, "developer cannot decide dispute");
    ok((await call("PATCH", `/api/tx/${t4.id}/disputes/${r.body.id}`, { action: "reject", note: "Harga sesuai snapshot booking" }, SA)).body.status === "rejected", "admin rejects dispute");
    ok((await call("GET", `/api/tx/${t4.id}`, null, DEV)).body.status === "active", "status restored after dispute");

    // Confirmation: booking confirmed, agreed price, next tasks.
    r = await call("POST", `/api/tx/${t4.id}/advance`, { note: "Unit tersedia" }, DEV);
    ok(r.status === 200 && r.body.stage === "booking_confirmed" && r.body.agreed_price === 910000000 && r.body.agreed_at, "booking confirmed with agreed price");
    r = await call("GET", `/api/tx/${t4.id}`, null, DEV);
    ok(r.body.booking.status === "confirmed" && r.body.tasks.find((t) => t.auto_key === "confirm_unit").status === "done" &&
      r.body.tasks.some((t) => t.auto_key === "buyer_documents" && t.status === "open"), "tasks follow the stage");
    ok(r.body.commission && r.body.commission.agent_id === (await call("GET", "/api/auth/me", null, AG2)).body.user_id, "commission goes to credited agent");
    ok(r.body.events.every((e) => e.action && e.source && "previous_status" in e && "new_status" in e && "description" in e), "event fields complete");
    ok(r.body.events.some((e) => e.source === "admin_dashboard"), "admin actions marked as admin source");

    // Workflows: configurable per method, required stages protected.
    r = await call("GET", "/api/admin/tx-workflows", null, ST);
    ok(r.body.workflows.length === 5 && r.body.statuses.some((s) => s.key === "disputed"), "workflow list");
    ok((await call("PUT", "/api/admin/tx-workflows/cash", { skip: ["booking_confirmed"] }, SA)).status === 400, "required stage protected");
    ok((await call("PUT", "/api/admin/tx-workflows/cash", { skip: ["financing_process", "ppjb"] }, ST)).status === 403, "only super admin edits workflows");
    r = await call("PUT", "/api/admin/tx-workflows/cash", { skip: ["financing_process", "ppjb"] }, SA);
    ok(r.body.skip.includes("ppjb"), "workflow updated");
    r = await call("POST", "/api/tx", { unit_id: u6, type: "cash" }, BUY);
    ok(!r.body.flow.includes("ppjb") && !r.body.flow.includes("financing_process"), "new transaction uses configured flow");
    ok((await call("GET", `/api/tx/${t4.id}`, null, DEV)).body.flow.some((s) => s.key === "ppjb"), "running transaction keeps its flow");
    await call("PUT", "/api/admin/tx-workflows/cash", { skip: ["financing_process"] }, SA);
    ok((await call("POST", "/api/tx", { unit_id: u3, type: "inhouse" }, BUY)).status === 400, "method not offered by project");

    // Lead history tables.
    r = await call("GET", `/api/leads/${leadId}`, null, AGT);
    ok(r.body.activities.some((x) => x.kind === "created") && r.body.activities.some((x) => x.kind === "booked") && r.body.assignments.length >= 1, "lead activities and assignments");
    ok((await call("GET", `/api/leads/${leadId}`, null, AG2)).status === 403, "other agent cannot read lead history");
    ok((await call("GET", "/api/lead-sources")).body.length === 8, "lead sources catalog");
    ok((await call("GET", "/api/meta")).body.tx_status.disputed === "Dalam sengketa", "meta has statuses");
    ok((await call("GET", "/api/admin/system-check", null, ST)).status === 403, "system check is super admin only");
    r = await call("GET", "/api/admin/system-check", null, SA);
    ok(r.status === 200 && r.body.write.ok && r.body.write.mode === "transaksi database" && r.body.write.session && r.body.rollback && r.body.counts.workflows === 5 &&
      !cols.system_checks.docs.length, "system check runs and cleans up " + JSON.stringify(r.body.write));
    ok(txn.unsupported > 1 && txn.runs > 5, "bookings run inside database transactions (with fallback) " + JSON.stringify(txn));
  }

  // =====================================================================
  // Phase 4: payment gateway, webhooks, reconciliation, refunds, commission agreements & payouts
  // =====================================================================
  {
    const hook = (body) => call("POST", "/api/payments/webhooks/midtrans", body);
    ok((await call("GET", "/api/payment-gateway")).body.enabled === true && (await call("GET", "/api/payment-gateway")).body.sandbox, "gateway enabled in sandbox");
    // Project terms: 2% commission, payable after the first verified payment.
    r = await call("PUT", `/api/dev/projects/${prj}`, { commission_type: "percent", commission_value: 2, commission_trigger: "first_payment" }, DEV);
    ok(r.status === 200, "commission trigger saved " + r.status);
    const pu = (await call("POST", `/api/dev/projects/${prj}/units`, { units: [{ code: "PAY-1", price: 500000000 }, { code: "PAY-2", price: 400000000 }] }, DEV)).body;
    // Agent books for the buyer → agreement snapshotted at booking.
    r = await call("POST", "/api/tx", { unit_id: pu[0].id, type: "cash", accept_terms: true, buyer_name: "Pembeli Baru", buyer_email: "baru@ex.com" }, AGT);
    const ptx = r.body;
    ok(ptx.id && cols.transactions.docs.find((t) => t.id === ptx.id).commission_agreement_id, "agreement snapshotted at booking");
    const agId0 = cols.transactions.docs.find((t) => t.id === ptx.id).commission_agreement_id;
    // Developer changes terms afterwards: the booked deal keeps the old ones.
    await call("PUT", `/api/dev/projects/${prj}`, { commission_value: 3 }, DEV);
    await call("POST", `/api/tx/${ptx.id}/advance`, {}, DEV);
    const com = cols.commissions.docs.find((c) => c.transaction_id === ptx.id);
    ok(com && com.agreement_id === agId0 && com.rate === 2 && com.amount === 10000000 && com.status === "potential" && com.trigger === "first_payment",
      "commission 2% of Rp500jt = Rp10jt under the booked agreement " + JSON.stringify(com && { r: com.rate, a: com.amount, s: com.status }));
    ok(cols.commission_agreements.docs.filter((x) => x.project_id === prj && x.agent_id === "").length >= 2 &&
      cols.commission_agreements.docs.find((x) => x.id === agId0).status === "superseded", "agreements are versioned");

    // Bill and online checkout.
    const bill = (await call("POST", `/api/tx/${ptx.id}/payments`, { kind: "booking_fee", amount: 5000000, description: "Booking fee PAY-1" }, DEV)).body;
    ok((await call("POST", `/api/tx/${ptx.id}/payments/${bill.id}/checkout`, {}, AGT)).status === 403, "agent cannot pay");
    r = await call("POST", `/api/tx/${ptx.id}/payments/${bill.id}/checkout`, {}, { ...BUY2, "Idempotency-Key": "k-1" });
    const ord = r.body;
    ok(r.status === 200 && ord.status === "pending" && /^https:\/\/app\.sandbox\.midtrans\.com/.test(ord.redirect_url) && ord.amount === 5000000, "payment order created " + r.status + JSON.stringify(r.body).slice(0, 200));
    const snapCall = mt.calls.find((c) => c.path === "/snap/v1/transactions");
    ok(snapCall.auth === "Basic " + Buffer.from(MT_KEY + ":").toString("base64") && snapCall.notify === "https://api.huniaja.com/api/payments/webhooks/midtrans", "server key in auth header, webhook URL set per order");
    ok(!JSON.stringify(ord).includes(MT_KEY), "secret never returned");
    r = await call("POST", `/api/tx/${ptx.id}/payments/${bill.id}/checkout`, {}, { ...BUY2, "Idempotency-Key": "k-1" });
    ok(r.body.id === ord.id && r.body.reused, "same idempotency key returns the same order");
    r = await call("POST", `/api/tx/${ptx.id}/payments/${bill.id}/checkout`, {}, BUY2);
    ok(r.body.id === ord.id && cols.payment_orders.docs.filter((o) => o.payment_id === bill.id).length === 1, "open order reused, no second order");
    // Manual proof is blocked while an online payment is open.
    const pfx = new FormData();
    pfx.append("file", new Blob([Buffer.from("%PDF x")], { type: "application/pdf" }), "x.pdf");
    ok((await call("POST", `/api/tx/${ptx.id}/payments/${bill.id}/proof`, pfx, BUY2)).status === 409, "no manual proof during online payment");

    // Frontend "I have paid" without payment does nothing.
    r = await call("POST", `/api/payment-orders/${ord.id}/check`, {}, BUY2);
    ok(r.body.status === "pending" && cols.payments.docs.find((p) => p.id === bill.id).status === "pending", "status check without payment keeps it unpaid");

    // Webhook with a wrong signature is refused and changes nothing.
    mt.orders[ord.order_id].state = "settlement";
    const good = mtNotification(ord.order_id);
    r = await hook({ ...good, signature_key: (good.signature_key[0] === "0" ? "1" : "0") + good.signature_key.slice(1) }); // always differs
    ok(r.status === 401 && cols.payments.docs.find((p) => p.id === bill.id).status === "pending", "bad signature rejected");
    ok(cols.payment_webhook_events.docs.some((e) => e.signature_valid === false), "rejected webhook logged");
    // Forged "paid" status with a valid signature but the API says pending: the status API wins.
    mt.orders[ord.order_id].state = "pending";
    const forgedBody = { ...mtNotification(ord.order_id), transaction_status: "settlement", status_code: "200" };
    forgedBody.signature_key = mtSign(ord.order_id, "200", forgedBody.gross_amount);
    await hook(forgedBody);
    ok(cols.payments.docs.find((p) => p.id === bill.id).status === "pending", "status API overrides the notification body");
    // Real settlement.
    mt.orders[ord.order_id].state = "settlement";
    r = await hook(mtNotification(ord.order_id));
    ok(r.status === 200 && r.body.ok, "valid webhook accepted");
    const paidBill = cols.payments.docs.find((p) => p.id === bill.id);
    ok(paidBill.status === "verified" && paidBill.method === "gateway_midtrans" && paidBill.receipt_number && paidBill.gateway_order_id === ord.order_id, "bill paid by webhook");
    ok(cols.payment_orders.docs.find((o) => o.id === ord.id).status === "paid" && cols.payment_orders.docs.find((o) => o.id === ord.id).settled_at, "order paid and settled");
    ok(cols.payment_allocations.docs.filter((x) => x.payment_id === bill.id).length === 1 && cols.payment_transactions.docs.some((x) => x.provider_txn_id === "mt-" + ord.order_id), "allocation and gateway transaction recorded");
    ok(cols.invoices.docs.find((i) => i.payment_id === bill.id).status === "paid", "invoice marked paid");
    // Same webhook again (Midtrans retries): no double effect.
    r = await hook(mtNotification(ord.order_id));
    ok(r.body.duplicate === true && cols.payment_allocations.docs.filter((x) => x.payment_id === bill.id).length === 1, "duplicate webhook ignored");
    const txAfter = cols.transactions.docs.find((t) => t.id === ptx.id);
    ok(txAfter.paid_amount === 5000000 && txAfter.payment_status === "partial", "transaction payment status synced");
    ok(cols.transaction_events.docs.some((e) => e.transaction_id === ptx.id && e.source === "payment_gateway"), "timeline updated by gateway");
    ok(cols.notifications.docs.some((n) => n.user_id === ptx.developer_id && /diterima/.test(n.title)), "developer notified");
    // Trigger "first payment" reached → commission eligible.
    ok(cols.commissions.docs.find((c) => c.id === com.id).status === "eligible", "commission eligible after first payment");
    // A late "pending" notification cannot undo a paid order.
    mt.orders[ord.order_id].state = "pending";
    await hook(mtNotification(ord.order_id));
    ok(cols.payment_orders.docs.find((o) => o.id === ord.id).status === "paid", "paid order stays paid");
    mt.orders[ord.order_id].state = "settlement";
    ok((await call("POST", `/api/tx/${ptx.id}/payments/${bill.id}/checkout`, {}, BUY2)).status === 409, "paid bill cannot be checked out again");

    // Amount mismatch is flagged, not paid.
    const bill2 = (await call("POST", `/api/tx/${ptx.id}/payments`, { kind: "dp", amount: 45000000 }, DEV)).body;
    const ord2 = (await call("POST", `/api/tx/${ptx.id}/payments/${bill2.id}/checkout`, {}, BUY2)).body;
    Object.assign(mt.orders[ord2.order_id], { state: "settlement", paidGross: 1000 });
    await hook(mtNotification(ord2.order_id));
    ok(cols.payment_orders.docs.find((o) => o.id === ord2.id).status === "amount_mismatch" && cols.payments.docs.find((p) => p.id === bill2.id).status === "pending", "amount mismatch not counted as paid");
    // Expired order via reconciliation; a new order can then be made.
    const bill3 = (await call("POST", `/api/tx/${ptx.id}/payments`, { kind: "other", amount: 1500000, description: "Biaya administrasi" }, DEV)).body;
    const ord3 = (await call("POST", `/api/tx/${ptx.id}/payments/${bill3.id}/checkout`, {}, BUY2)).body;
    mt.orders[ord3.order_id].state = "expire";
    r = await call("POST", "/api/admin/payments/reconcile", {}, SA);
    ok(r.status === 200 && r.body.checked >= 1 && cols.payment_orders.docs.find((o) => o.id === ord3.id).status === "expired", "reconciliation expires order " + JSON.stringify(r.body).slice(0, 160));
    ok(cols.payment_reconciliations.docs.length >= 1, "reconciliation report stored");
    r = await call("POST", `/api/tx/${ptx.id}/payments/${bill3.id}/checkout`, {}, BUY2);
    ok(r.status === 200 && r.body.id !== ord3.id, "new order after expiry");
    // Paid through reconciliation when the webhook never came.
    mt.orders[r.body.order_id].state = "settlement";
    await call("POST", "/api/admin/payments/reconcile", {}, SA);
    ok(cols.payments.docs.find((p) => p.id === bill3.id).status === "verified", "reconciliation catches a missed webhook");
    // Gateway down: checkout fails cleanly, order closed.
    const bill4 = (await call("POST", `/api/tx/${ptx.id}/payments`, { kind: "other", amount: 200000 }, DEV)).body;
    mt.down = true;
    r = await call("POST", `/api/tx/${ptx.id}/payments/${bill4.id}/checkout`, {}, BUY2);
    mt.down = false;
    ok(r.status === 502 && cols.payment_orders.docs.some((o) => o.payment_id === bill4.id && o.status === "failed" && !o.active_lock), "gateway failure handled");
    // Cancelled bill closes its online order and its invoice.
    const ord4 = (await call("POST", `/api/tx/${ptx.id}/payments/${bill4.id}/checkout`, {}, BUY2)).body;
    await call("PATCH", `/api/tx/${ptx.id}/payments/${bill4.id}`, { action: "cancel", reason: "Tidak jadi" }, DEV);
    ok(cols.payment_orders.docs.find((o) => o.id === ord4.id).status === "cancelled" && cols.invoices.docs.find((i) => i.payment_id === bill4.id).status === "cancelled", "cancel closes order and invoice");
    // Paid after cancellation (buyer was still on the payment page) → flagged duplicate, needs refund.
    mt.orders[ord4.order_id].state = "settlement";
    await hook(mtNotification(ord4.order_id));
    ok(cols.payment_orders.docs.find((o) => o.id === ord4.id).duplicate_payment === true && cols.payments.docs.find((p) => p.id === bill4.id).status === "cancelled" &&
      cols.notifications.docs.some((n) => n.user_id === "admin" && /perlu dikembalikan/.test(n.title)), "late payment on a cancelled bill is flagged for refund, not counted");

    // Agent sees payment progress only.
    r = await call("GET", `/api/tx/${ptx.id}`, null, AGT);
    ok(r.body.finance && !r.body.finance.orders && !r.body.finance.refunds, "agent gets no payment orders or refunds");
    r = await call("GET", "/api/finance/summary", null, AGT);
    ok(r.body.role === "agent" && r.body.transactions.some((t) => t.id === ptx.id && t.paid_percent >= 1) && !r.body.bills, "agent finance view without bills");
    r = await call("GET", "/api/finance/summary", null, BUY2);
    ok(r.body.role === "buyer" && r.body.totals.verified >= 6500000 && r.body.bills.some((b) => b.id === bill.id), "buyer finance summary");
    r = await call("GET", "/api/finance/summary", null, DEV);
    ok(r.body.role === "developer" && r.body.by_project.length && r.body.settlements.some((s) => s.order_id === ord.order_id), "developer finance summary with settlements");
    r = await call("GET", "/api/finance/summary", null, SA);
    ok(r.body.role === "admin" && r.body.gateway_status.enabled && r.body.gateway_status.rejected_webhooks >= 1 && r.body.gateway_status.mismatches >= 1, "admin gateway status");

    // Refund: request → approval → process (bank transfer = manual) → confirm.
    ok((await call("POST", `/api/tx/${ptx.id}/payments/${bill.id}/refunds`, { amount: 1000000, reason: "Pembeli batal" }, AGT)).status === 403, "agent cannot request refund");
    ok((await call("POST", `/api/tx/${ptx.id}/payments/${bill.id}/refunds`, { amount: 9000000, reason: "Terlalu besar" }, BUY2)).status === 400, "refund above paid amount refused");
    const rf = (await call("POST", `/api/tx/${ptx.id}/payments/${bill.id}/refunds`, { amount: 2000000, reason: "Sebagian booking fee dikembalikan sesuai kebijakan" }, BUY2)).body;
    ok(rf.status === "requested" && rf.method === "transfer", "refund requested (manual for VA)");
    ok((await call("PATCH", `/api/tx/${ptx.id}/refunds/${rf.id}`, { action: "process" }, DEV)).status === 409, "refund needs approval first");
    ok((await call("PATCH", `/api/tx/${ptx.id}/refunds/${rf.id}`, { action: "approve" }, BUY2)).status === 403, "buyer cannot approve refund");
    ok((await call("PATCH", `/api/tx/${ptx.id}/refunds/${rf.id}`, { action: "approve" }, SA)).status === 400, "admin approval needs a basis");
    await call("PATCH", `/api/tx/${ptx.id}/refunds/${rf.id}`, { action: "approve", note: "Sesuai syarat booking" }, DEV);
    await call("PATCH", `/api/tx/${ptx.id}/refunds/${rf.id}`, { action: "process" }, DEV);
    ok((await call("PATCH", `/api/tx/${ptx.id}/refunds/${rf.id}`, { action: "confirm" }, DEV)).status === 400, "confirm needs transfer reference");
    r = await call("PATCH", `/api/tx/${ptx.id}/refunds/${rf.id}`, { action: "confirm", transfer_reference: "TRF-RF-01" }, DEV);
    ok(r.body.status === "completed" && cols.payments.docs.find((p) => p.id === bill.id).refunded_amount === 2000000, "refund completed");
    ok(cols.transactions.docs.find((t) => t.id === ptx.id).paid_amount === 4500000, "refund lowers paid amount " + cols.transactions.docs.find((t) => t.id === ptx.id).paid_amount);
    // Gateway refund for a QRIS payment goes through the Midtrans API.
    cols.payment_orders.docs.find((o) => o.id === ord.id).payment_type = "qris";
    const rf2 = (await call("POST", `/api/tx/${ptx.id}/payments/${bill.id}/refunds`, { amount: 500000, reason: "Kelebihan bayar biaya" }, DEV)).body;
    ok(rf2.method === "gateway", "QRIS refund goes through the gateway");
    await call("PATCH", `/api/tx/${ptx.id}/refunds/${rf2.id}`, { action: "approve" }, DEV);
    r = await call("PATCH", `/api/tx/${ptx.id}/refunds/${rf2.id}`, { action: "process" }, DEV);
    ok(r.body.status === "completed" && mt.refunds.some((x) => x.id === ord.order_id && x.body.refund_key === rf2.id && x.body.amount === 500000), "gateway refund called with idempotent refund key");

    // Commission approval and partial payouts.
    ok((await call("PATCH", `/api/commissions/${com.id}`, { action: "approve" }, AGT)).status === 403, "agent cannot approve");
    await call("PATCH", `/api/commissions/${com.id}`, { action: "approve" }, DEV);
    ok((await call("POST", `/api/commissions/${com.id}/payouts`, { amount: 20000000 }, DEV)).status === 400, "payout above commission refused");
    r = await call("POST", `/api/commissions/${com.id}/payouts`, { amount: 4000000, reference: "TRF-K1" }, DEV);
    ok(r.body.status === "partially_paid" && r.body.paid_amount === 4000000, "partial payout");
    const po = r.body.payout;
    ok((await call("PATCH", `/api/commission-payouts/${po.id}`, { action: "confirm" }, DEV)).status === 403, "only agent confirms receipt");
    ok((await call("PATCH", `/api/commission-payouts/${po.id}`, { action: "confirm" }, AGT)).body.status === "confirmed", "agent confirms receipt");
    r = await call("POST", `/api/commissions/${com.id}/payouts`, { amount: 6000000, reference: "TRF-K2" }, DEV);
    ok(r.body.status === "paid", "commission fully paid");
    r = await call("GET", `/api/commissions/${com.id}/detail`, null, AGT);
    ok(r.body.payouts.length === 2 && r.body.agreement && r.body.agreement.rate === 2, "commission detail with payouts and agreement");
    ok((await call("GET", `/api/commissions/${com.id}/detail`, null, AG2)).status === 403, "other agent cannot read commission");

    // Agent-specific agreement: proposed → accepted by the agent → used for the next booking.
    const agCode = (await call("GET", "/api/auth/me", null, AGT)).body.agent_code;
    const sp = (await call("POST", `/api/dev/projects/${prj}/commission-agreements`, { agent_code: agCode, basis: "fixed", rate: 7500000, trigger: "booking_confirmed" }, DEV)).body;
    ok(sp.status === "proposed", "special agreement proposed");
    ok((await call("PATCH", `/api/commission-agreements/${sp.id}`, { action: "accept" }, AG2)).status === 403, "other agent cannot accept");
    await call("PATCH", `/api/commission-agreements/${sp.id}`, { action: "accept" }, AGT);
    r = await call("POST", "/api/tx", { unit_id: pu[1].id, type: "cash", accept_terms: true, buyer_name: "Pembeli Baru", buyer_email: "baru@ex.com" }, AGT);
    await call("POST", `/api/tx/${r.body.id}/advance`, {}, DEV);
    const com2 = cols.commissions.docs.find((c) => c.transaction_id === r.body.id);
    ok(com2.amount === 7500000 && com2.status === "eligible" && com2.agreement_id === sp.id, "special agreement applied and triggered on confirmation");
    r = await call("GET", "/api/commission-agreements", null, AGT);
    ok(r.body.some((x) => x.id === sp.id) && r.body.every((x) => x.agent_id === "" || x.agent_id === com2.agent_id), "agent sees own agreements");
    // Production keys are refused until approved.
    const { midtransAdapter } = require("./finance");
    ok(midtransAdapter({ serverKey: MT_KEY, env: "sandbox" }, midtransFetch).verifyNotification(mtNotification(ord.order_id)), "adapter verifies signature");

    // Permendag 33/2025: new direct developer→agent commissions are closed; existing ones keep working.
    const pu6 = (await call("POST", `/api/dev/projects/${prj}/units`, { units: [{ code: "PM-1", price: 400000000 }, { code: "PM-2", price: 400000000 }] }, DEV)).body;
    const oldTx = (await call("POST", "/api/tx", { unit_id: pu6[0].id, type: "cash", accept_terms: true, buyer_name: "Pembeli Lama", buyer_email: "lama@ex.com" }, AGT)).body;
    ok(!!cols.transactions.docs.find((t) => t.id === oldTx.id).commission_agreement_id, "booking before the switch snapshots its agreement");
    const pending = (await call("POST", `/api/dev/projects/${prj}/commission-agreements`, { agent_code: agCode, basis: "percent", rate: 3, trigger: "completed" }, DEV)).body;
    const agCount = cols.commission_agreements.docs.length;
    config.flags.directAgentCommission = false;
    r = await call("POST", `/api/dev/projects/${prj}/commission-agreements`, { agent_code: agCode, basis: "fixed", rate: 5000000 }, DEV);
    ok(r.status === 403 && /Permendag 33\/2025/.test(r.body.detail || r.body.error || JSON.stringify(r.body)), "new direct agreement refused with Permendag message");
    ok((await call("POST", `/api/dev/projects/${prj}/commission-agreements`, { agent_code: agCode, basis: "fixed", rate: 5000000 }, SA)).status === 403, "admin cannot create one either");
    ok((await call("PATCH", `/api/commission-agreements/${pending.id}`, { action: "accept" }, AGT)).status === 409, "an open offer can no longer be accepted");
    ok((await call("PATCH", `/api/commission-agreements/${pending.id}`, { action: "decline" }, AGT)).body.status === "declined", "an open offer can still be declined");
    r = await call("PUT", `/api/dev/projects/${prj}`, { commission_value: 4 }, DEV);
    ok(r.status === 200 && cols.projects.docs.find((p) => p.id === prj).commission_value === 4 && cols.commission_agreements.docs.length === agCount, "changing project terms makes no new agreement version " + r.status);
    r = await call("POST", "/api/tx", { unit_id: pu6[1].id, type: "cash", accept_terms: true, buyer_name: "Pembeli Baru PM", buyer_email: "pm@ex.com" }, AGT);
    ok(r.status === 200 && !cols.transactions.docs.find((t) => t.id === r.body.id).commission_agreement_id, "new booking gets no direct agreement");
    await call("POST", `/api/tx/${r.body.id}/advance`, {}, DEV);
    ok(!cols.commissions.docs.some((c) => c.transaction_id === r.body.id), "new booking creates no direct commission");
    await call("POST", `/api/tx/${oldTx.id}/advance`, {}, DEV);
    const oldCom = cols.commissions.docs.find((c) => c.transaction_id === oldTx.id);
    ok(oldCom && oldCom.agreement_id === cols.transactions.docs.find((t) => t.id === oldTx.id).commission_agreement_id, "booking made before the switch still gets its commission");
    ok((await call("PATCH", `/api/commissions/${com.id}`, { action: "approve" }, DEV)).status !== 500 && (await call("GET", `/api/commissions/${com.id}/detail`, null, AGT)).status === 200, "existing commissions stay readable");
    r = await call("GET", "/api/commission-agreements", null, DEV);
    ok(r.status === 200 && r.body.some((x) => x.id === sp.id && x.status === "active"), "existing agreements still listed and active");
    ok((await call("PATCH", `/api/commission-agreements/${sp.id}`, { action: "end", note: "Permendag" }, DEV)).body.status === "ended", "existing agreement can still be ended");

    // One commission path: once the partner commission (academy.js) has passed its checks, the old direct one can no longer be approved or paid.
    r = await call("GET", "/api/admin/commissions/legacy-report", null, SA);
    ok(r.status === 200 && r.body.direct_open === false && r.body.commissions.total === cols.commissions.docs.length && r.body.overlap.length === 0, "legacy report lists the old scheme read-only");
    ok((await call("GET", "/api/admin/commissions/legacy-report", null, AGT)).status >= 400, "legacy report is admin only");
    const comsBefore = JSON.stringify(cols.commissions.docs);
    await db.collection("agent_commissions").insertOne({ id: "acm_tes_dup", transaction_id: oldTx.id, transaction_code: oldTx.code, agent_id: oldCom.agent_id, status: "pending_validation", calc: { agent: 1, net: 1 }, agreement_snapshot: {}, history: [], created_at: new Date().toISOString() });
    r = await call("PATCH", `/api/commissions/${oldCom.id}`, { action: "approve" }, DEV);
    ok(r.status === 409 && /dua kali/.test(JSON.stringify(r.body)), "direct commission cannot be approved once the partner commission is in validation");
    r = await call("GET", "/api/admin/commissions/legacy-report", null, SA);
    ok(r.body.overlap.length === 1 && r.body.overlap[0].partner_status === "pending_validation", "legacy report shows the overlap");
    cols.agent_commissions.docs.find((d) => d.id === "acm_tes_dup").status = "held";
    ok((await call("PATCH", `/api/commissions/${oldCom.id}`, { action: "approve" }, DEV)).status === 200, "a held partner commission does not block the direct one");
    cols.agent_commissions.docs.find((d) => d.id === "acm_tes_dup").status = "approved";
    r = await call("POST", `/api/commissions/${oldCom.id}/payouts`, { amount: 1000, reference: "TES" }, DEV);
    ok(r.status === 409 && !cols.commission_payouts.docs.some((p) => p.commission_id === oldCom.id), "direct payout refused once the partner commission is approved");
    ok((await call("PATCH", `/api/commissions/${oldCom.id}`, { action: "pay", reference: "TES" }, DEV)).status === 409, "pay shortcut refused too");
    await db.collection("agent_commissions").deleteOne({ id: "acm_tes_dup" });
    r = await call("POST", `/api/commissions/${oldCom.id}/payouts`, { amount: 1000, reference: "TES" }, DEV);
    ok(r.status === 200 && r.body.status === "partially_paid", "without a partner commission the existing direct one is still paid");
    ok(JSON.stringify(cols.commissions.docs) !== comsBefore && cols.commissions.docs.length === JSON.parse(comsBefore).length, "no commission history was removed");

    // Permendag 33/2025 (B4): the agent sends a booking request; the buyer approves it from their own account.
    config.flags.agentDirectBooking = false;
    const agentUid = cols.users.docs.find((u) => u.email === "agen1@ex.com").user_id;
    const buyerUid = cols.users.docs.find((u) => u.email === "buyer1@ex.com").user_id;
    const pu7 = (await call("POST", `/api/dev/projects/${prj}/units`, { units: [{ code: "RQ-1", price: 450000000 }, { code: "RQ-2", price: 450000000 }, { code: "RQ-3", price: 450000000 }] }, DEV)).body;
    const unitOf = (id) => cols.property_units.docs.find((u) => u.id === id);
    r = await call("POST", "/api/tx", { unit_id: pu7[0].id, type: "cash", accept_terms: true, buyer_name: "Pembeli RQ", buyer_email: "rq@ex.com" }, AGT);
    ok(r.status === 409 && /Permendag/.test(JSON.stringify(r.body)) && unitOf(pu7[0].id).status === "available", "agent can no longer book on a buyer's behalf");
    ok((await call("POST", "/api/booking-requests", { buyer_consent: true, unit_id: pu7[0].id, type: "cash", buyer_name: "X", buyer_email: "x@ex.com" }, BUY)).status === 403, "only agents send requests");
    ok((await call("POST", "/api/booking-requests", { unit_id: pu7[0].id, type: "cash", buyer_name: "Pembeli Satu", buyer_email: "buyer1@ex.com" }, AGT)).status === 400, "agent must confirm the buyer's consent to share contact data (UU PDP)");
    const mailBefore = mail.sent.length;
    r = await call("POST", "/api/booking-requests", { buyer_consent: true, unit_id: pu7[0].id, type: "cash", buyer_name: "Pembeli Satu", buyer_email: "Buyer1@ex.com", note: "Minat unit sudut" }, AGT);
    const rq = r.body;
    ok(r.status === 200 && rq.status === "pending" && rq.buyer_email === "buyer1@ex.com" && !("token_hash" in rq) && rq.email_status === "sent", "agent request created and emailed " + JSON.stringify(r.body).slice(0, 160));
    ok(unitOf(pu7[0].id).status === "available", "unit is not locked while the request waits");
    const em = mail.sent[mailBefore];
    ok(em && em.to[0] === "buyer1@ex.com" && /permintaan-booking\/brq_[0-9a-f]+\?kode=[0-9a-f]{48}/.test(em.text), "approval link goes only to the buyer's email");
    ok(/diberikan ke Huniaja oleh mitra/.test(em.text) && !!cols.booking_requests.docs.find((x) => x.id === rq.id).buyer_consent_at, "email says who shared the data; consent time stored");
    const kode = em.text.match(/kode=([0-9a-f]+)/)[1];
    ok(!JSON.stringify((await call("GET", `/api/booking-requests/${rq.id}`, null, AGT)).body).includes(kode) && !JSON.stringify(cols.booking_requests.docs).includes(kode), "the code is never shown or stored in clear");
    ok(cols.notifications.docs.some((x) => x.user_id === buyerUid && x.link === `/permintaan-booking/${rq.id}`), "registered buyer also notified in the app");
    ok((await call("POST", "/api/booking-requests", { buyer_consent: true, unit_id: pu7[0].id, type: "cash", buyer_name: "Pembeli Satu", buyer_email: "buyer1@ex.com" }, AGT)).status === 409, "same pending request refused");
    ok((await call("GET", `/api/booking-requests/${rq.id}`, null, AG2)).status === 404, "other agent cannot read the request");
    ok((await call("GET", `/api/booking-requests/${rq.id}`, null, BUY2)).status === 403, "other buyer cannot read the request");
    ok((await call("POST", `/api/booking-requests/${rq.id}/approve`, { kode, accept_terms: true }, AGT)).status === 403, "agent cannot approve");
    ok((await call("POST", `/api/booking-requests/${rq.id}/approve`, { kode, accept_terms: true }, BUY2)).status === 403, "another buyer cannot approve");
    ok((await call("POST", `/api/booking-requests/${rq.id}/approve`, { kode: "0".repeat(48), accept_terms: true }, BUY)).status === 403, "wrong code refused");
    ok((await call("POST", `/api/booking-requests/${rq.id}/approve`, { kode }, BUY)).status === 400, "buyer must accept the booking terms");
    r = await call("GET", `/api/booking-requests/${rq.id}`, null, BUY);
    ok(r.status === 200 && r.body.is_buyer && r.body.quote && r.body.quote.price === 450000000 && r.body.quote.standard_terms.length, "buyer sees the request with price and terms");
    r = await call("GET", "/api/booking-requests", null, BUY);
    ok(r.body.some((x) => x.id === rq.id), "buyer lists requests for their email");
    r = await call("POST", `/api/booking-requests/${rq.id}/approve`, { kode, accept_terms: true }, BUY);
    const rtx = r.body.transaction_id && cols.transactions.docs.find((t) => t.id === r.body.transaction_id);
    ok(r.status === 200 && rtx && rtx.buyer_id === buyerUid && rtx.created_by === buyerUid && rtx.agent_id === agentUid && rtx.booking_request_id === rq.id &&
      rtx.attribution.source === "agent_request" && rtx.attribution.evidence.some((e) => e.type === "agent_request"), "approval: the buyer books, the agent is attributed");
    ok(unitOf(pu7[0].id).status === "reserved" && cols.bookings.docs.find((x) => x.id === rtx.booking_id).terms_accepted === true, "unit locked only after the buyer approved");
    ok(cols.booking_requests.docs.find((x) => x.id === rq.id).status === "approved", "request marked approved");
    ok((await call("POST", `/api/booking-requests/${rq.id}/approve`, { kode, accept_terms: true }, BUY)).status === 409, "a request is approved once only");
    ok(!cols.commission_agreements.docs.some((c) => c.id === rtx.commission_agreement_id), "no direct developer→agent agreement on the new booking");
    // A buyer without an account; the agent can cancel and resend.
    const rq2 = (await call("POST", "/api/booking-requests", { buyer_consent: true, unit_id: pu7[1].id, type: "cash", buyer_name: "Calon Baru", buyer_email: "calon@ex.com" }, AGT)).body;
    ok(rq2.status === "pending" && rq2.buyer_id === "", "request for a buyer who has no account yet");
    r = await call("POST", `/api/booking-requests/${rq2.id}/resend`, {}, AGT);
    ok(r.body.ok && r.body.email_status === "sent", "agent resends the email with a new code");
    ok((await call("POST", `/api/booking-requests/${rq2.id}/cancel`, {}, AG2)).status === 404, "other agent cannot cancel");
    ok((await call("POST", `/api/booking-requests/${rq2.id}/cancel`, {}, AGT)).body.status === "cancelled", "agent cancels own request");
    // Unit taken by someone else before the buyer approved.
    const mb = mail.sent.length;
    const rq3 = (await call("POST", "/api/booking-requests", { buyer_consent: true, unit_id: pu7[1].id, type: "cash", buyer_name: "Pembeli Satu", buyer_email: "buyer1@ex.com" }, AGT)).body;
    const kode3 = mail.sent[mb].text.match(/kode=([0-9a-f]+)/)[1];
    await call("POST", "/api/tx", { unit_id: pu7[1].id, type: "cash", accept_terms: true }, BUY2);
    ok(unitOf(pu7[1].id).status === "reserved", "another buyer booked the unit first");
    r = await call("POST", `/api/booking-requests/${rq3.id}/approve`, { kode: kode3, accept_terms: true }, BUY);
    ok(r.status === 409 && cols.booking_requests.docs.find((x) => x.id === rq3.id).status === "unavailable", "approval after the unit is taken fails cleanly");
    ok((await call("POST", "/api/booking-requests", { buyer_consent: true, unit_id: pu7[1].id, type: "cash", buyer_name: "Pembeli Satu", buyer_email: "buyer1@ex.com" }, AGT)).status === 409, "no request for a unit that is not available");
    // Decline and expiry.
    const rq4 = (await call("POST", "/api/booking-requests", { buyer_consent: true, unit_id: pu7[2].id, type: "cash", buyer_name: "Pembeli Satu", buyer_email: "buyer1@ex.com" }, AGT)).body;
    // Menolak juga wajib kode dari email (sama seperti menyetujui).
  const kode4 = mail.sent.filter((x) => x.text.includes(rq4.id)).pop().text.match(/kode=([0-9a-f]+)/)[1];
  ok((await call("POST", `/api/booking-requests/${rq4.id}/decline`, { note: "x" }, BUY)).status === 403, "decline needs the email code");
  ok((await call("POST", `/api/booking-requests/${rq4.id}/decline`, { note: "x", kode: "0".repeat(48) }, BUY)).status === 403, "decline with a wrong code refused");
  r = await call("POST", `/api/booking-requests/${rq4.id}/decline`, { note: "Saya tidak kenal agen ini", kode: kode4 }, BUY);
    ok(r.body.status === "declined" && cols.notifications.docs.some((x) => x.user_id === agentUid && /ditolak pembeli/.test(x.title)) && unitOf(pu7[2].id).status === "available", "buyer declines; agent told; unit untouched");
    const rq5 = (await call("POST", "/api/booking-requests", { buyer_consent: true, unit_id: pu7[2].id, type: "cash", buyer_name: "Pembeli Satu", buyer_email: "buyer1@ex.com" }, AGT)).body;
    cols.booking_requests.docs.find((x) => x.id === rq5.id).expires_at = new Date(Date.now() - 1000).toISOString();
    r = await call("GET", "/api/booking-requests", null, AGT);
    ok(r.body.find((x) => x.id === rq5.id).status === "expired", "unanswered request expires");
    config.flags.agentDirectBooking = true;
    config.flags.directAgentCommission = true;
    mail.sent.length = 0; // the Phase 6 email checks below count from an empty outbox
  }

  // =====================================================================
  // Phase 5: document center, KPR, legal process, contracts, signatures, akad, handover
  // =====================================================================
  {
    const file = (bytes, type, name) => { const f = new FormData(); f.append("file", new Blob([Buffer.from(bytes)], { type }), name); return f; };
    const PDF = (s) => file("%PDF-1.4 " + s, "application/pdf", s + ".pdf");
    const TX = (id) => cols.transactions.docs.find((t) => t.id === id);
    const u5 = (await call("POST", `/api/dev/projects/${prj}/units`, { units: [{ code: "LGL-1", price: 600000000 }] }, DEV)).body[0];
    r = await call("POST", "/api/tx", { unit_id: u5.id, type: "kpr", accept_terms: true, buyer_name: "Pembeli Baru", buyer_email: "baru@ex.com" }, AGT);
    const L = r.body.id;
    await call("POST", `/api/tx/${L}/advance`, {}, DEV);

    // --- document center, validation, review flow ---
    r = await call("GET", `/api/tx/${L}/document-center`, null, BUY2);
    let items = r.body.groups.flatMap((g) => g.items);
    ok(items.find((i) => i.category === "ktp").status === "not_uploaded" && items.find((i) => i.category === "sp3k").expected && r.body.consent.needed && !r.body.consent.given, "document center lists expected papers as not uploaded");
    r = await call("GET", `/api/tx/${L}/document-center`, null, AGT);
    ok(!r.body.groups.flatMap((g) => g.items).some((i) => i.personal), "agent document center hides personal papers");
    ok((await call("POST", `/api/tx/${L}/documents?category=surat_pemesanan`, file("MZ fake", "application/pdf", "x.pdf"), BUY2)).status === 400, "fake pdf refused (content check)");
    ok((await call("POST", `/api/tx/${L}/documents?category=ajb`, PDF("ajb"), BUY2)).status === 403, "buyer cannot upload developer-side papers");
    ok((await call("POST", `/api/tx/${L}/documents?category=foto_serah_terima`, PDF("foto"), DEV)).status === 400, "unit photos must be images");
    r = await call("POST", `/api/tx/${L}/documents?category=surat_pemesanan&expires_at=2027-12-31`, PDF("sp"), BUY2);
    const sp = r.body;
    ok(sp.status === "uploaded" && sp.expires_at.startsWith("2027-12-31") && /^[0-9a-f]{64}$/.test(sp.sha256) && sp.uploaded_by_role === "buyer", "upload keeps hash, expiry and uploader");
    ok((await call("PATCH", `/api/tx/${L}/documents/${sp.id}`, { action: "review" }, BUY2)).status === 403, "buyer cannot review documents");
    ok((await call("PATCH", `/api/tx/${L}/documents/${sp.id}`, { action: "review" }, DEV)).body.status === "under_review", "under review");
    ok((await call("PATCH", `/api/tx/${L}/documents/${sp.id}`, { action: "revision" }, DEV)).status === 400, "revision needs a reason");
    ok((await call("PATCH", `/api/tx/${L}/documents/${sp.id}`, { action: "revision", reason: "Tanda tangan kurang" }, DEV)).body.status === "revision_required", "revision required");
    r = await call("POST", `/api/tx/${L}/documents?category=surat_pemesanan`, PDF("sp2"), BUY2);
    ok(r.body.current_version === 2 && r.body.status === "uploaded", "revision upload becomes version 2");
    const raw2 = cols.private_blobs.docs.find((b) => b.path === cols.document_versions.docs.find((v) => v.document_id === sp.id && v.version === 2).path);
    ok(raw2.enc === "aes-256-gcm" && !raw2.data.toString("latin1").includes("%PDF"), "stored file is encrypted at rest");
    ok((await call("PATCH", `/api/tx/${L}/documents/${sp.id}`, { action: "approve" }, DEV)).body.status === "approved", "approved");
    ok((await call("PATCH", `/api/tx/${L}/documents/${sp.id}`, { action: "reject" }, DEV)).status === 400, "changing an approved document needs a reason");
    await call("PATCH", `/api/tx/${L}/documents/${sp.id}`, { action: "set_expiry", expires_at: "2020-01-01" }, DEV);
    r = await call("GET", `/api/tx/${L}`, null, BUY2);
    ok(r.body.documents.find((d) => d.id === sp.id).status === "expired", "past validity date makes it expired");
    const trail = cols.document_approvals.docs.filter((x) => x.document_id === sp.id);
    ok(JSON.stringify(trail.map((x) => x.to)) === JSON.stringify(["under_review", "revision_required", "approved", "expired"]) && trail.every((x) => x.actor_name && x.at), "every status change logged with who and when " + JSON.stringify(trail.map((x) => x.to)));

    // --- signed links ---
    r = await call("POST", `/api/tx/${L}/documents/${sp.id}/link`, {}, BUY2);
    const link = r.body.url;
    ok(/^\/api\/doc-links\/[\w-]{40,}$/.test(link) && r.body.minutes === 5, "signed link issued");
    r = await call("GET", link);
    ok(r.status === 200 && r.body.toString().startsWith("%PDF-1.4 sp2") && r.headers.get("cache-control") === "private, no-store", "signed link opens the decrypted file without login");
    ok(cols.document_access_logs.docs.some((l) => l.document_id === sp.id && l.action === "link_opened" && l.actor_role === "buyer"), "link opening logged to the requester");
    ok(!JSON.stringify(cols.document_links.docs).includes(link.split("/").pop()), "link token stored only as a hash");
    cols.document_links.docs.find((l) => l.document_id === sp.id).expires_at = "2000-01-01T00:00:00.000Z";
    ok((await call("GET", link)).status === 410, "expired link refused");
    ok((await call("GET", "/api/doc-links/abc")).status === 410, "unknown link refused");
    ok((await call("POST", `/api/tx/${L}/privacy-consent`, { agree: false }, BUY2)).status === 400, "consent must be explicit");
    await call("POST", `/api/tx/${L}/privacy-consent`, { agree: true }, BUY2);
    const ktpL = (await call("POST", `/api/tx/${L}/documents?category=ktp`, file([0xff, 0xd8, 0xff, 9], "image/jpeg", "ktp.jpg"), BUY2)).body;
    ok((await call("POST", `/api/tx/${L}/documents/${ktpL.id}/link`, {}, AGT)).status === 404, "agent cannot get a link to the KTP");
    ok((await call("GET", `/api/tx/${L}/documents/${ktpL.id}/link`, null, AG2)).status >= 400, "outsider gets nothing");

    // --- KPR tracking ---
    r = await call("GET", `/api/tx/${L}/financing`, null, BUY2);
    ok(r.body.applies && r.body.required_docs.find((d) => d.category === "ktp").status === "uploaded" && r.body.required_docs.find((d) => d.category === "slip_gaji").status === "not_uploaded", "financing shows required papers");
    ok((await call("POST", `/api/tx/${L}/financing`, { bank_name: "BTN" }, AGT)).status === 403, "agent cannot create a KPR application");
    const fa = (await call("POST", `/api/tx/${L}/financing`, { bank_name: "BTN", financing_type: "kpr_subsidi", loan_amount: 480000000, tenor_months: 240 }, BUY2)).body;
    ok(fa.status === "draft" && fa.type_label === "KPR subsidi (FLPP)", "KPR draft");
    ok((await call("PATCH", `/api/tx/${L}/financing/${fa.id}`, { status: "approved" }, BUY2)).status === 409, "draft cannot jump to approved");
    ok((await call("PATCH", `/api/tx/${L}/financing/${fa.id}`, { status: "submitted", application_ref: "BTN-REF-1" }, BUY2)).body.application_date, "submitted with application date");
    ok(TX(L).financing_status === "in_process", "deal financing status follows: in process");
    await call("PATCH", `/api/tx/${L}/financing/${fa.id}`, { status: "survey", survey_status: "scheduled", survey_at: "2027-01-05", bank_verification: "in_progress" }, DEV);
    ok((await call("PATCH", `/api/tx/${L}/financing/${fa.id}`, { status: "approved" }, DEV)).status === 400, "approval without SP3K refused");
    ok((await call("PATCH", `/api/tx/${L}/financing/${fa.id}`, { status: "approved", approval_doc_id: sp.id }, DEV)).status === 400, "approval with a non-SP3K document refused");
    const sp3k = (await call("POST", `/api/tx/${L}/documents?category=sp3k`, PDF("sp3k"), BUY2)).body;
    r = await call("PATCH", `/api/tx/${L}/financing/${fa.id}`, { status: "approved", approval_doc_id: sp3k.id, interest_info: "5% tetap 20 tahun" }, DEV);
    ok(r.body.status === "approved" && TX(L).financing_status === "approved" && TX(L).financing_bank === "BTN", "approved with SP3K, deal follows");
    r = await call("GET", `/api/tx/${L}/financing`, null, AGT);
    ok(r.body.applications[0].status === "approved" && !("loan_amount" in r.body.applications[0]) && !("interest_info" in r.body.applications[0]) && !r.body.required_docs.length, "agent sees progress, not loan figures");
    ok(cols.financing_status_events.docs.filter((e) => e.application_id === fa.id).length === 4, "financing timeline kept");
    const fb = (await call("POST", `/api/tx/${L}/financing`, { bank_name: "Mandiri" }, BUY2)).body;
    await call("PATCH", `/api/tx/${L}/financing/${fb.id}`, { status: "submitted" }, BUY2);
    ok((await call("PATCH", `/api/tx/${L}/financing/${fb.id}`, { status: "rejected" }, BUY2)).status === 400, "rejection needs a reason");
    ok((await call("PATCH", `/api/tx/${L}/financing/${fb.id}`, { status: "rejected", reason: "Rasio cicilan" }, BUY2)).body.rejection_reason === "Rasio cicilan", "second bank rejected");
    ok(TX(L).financing_status === "approved", "one approval keeps the deal approved");

    // --- legal process ---
    r = await call("GET", `/api/tx/${L}/legal`, null, BUY2);
    ok(r.body.steps.length === 8 && !r.body.can_edit && r.body.steps.every((s) => s.status === "pending"), "legal steps created");
    ok((await call("PATCH", `/api/tx/${L}/legal/property_docs`, { status: "in_progress" }, BUY2)).status === 403, "buyer cannot change legal steps");
    ok((await call("PATCH", `/api/tx/${L}/legal/property_docs`, { status: "done" }, DEV)).status === 400, "done needs evidence");
    await call("PATCH", `/api/tx/${L}/legal/property_docs`, { status: "in_progress", responsible_name: "Legal PT Dev", due_date: "2020-01-10" }, DEV);
    ok(TX(L).legal_status === "in_review", "legal in review");
    ok((await call("GET", `/api/tx/${L}/legal`, null, DEV)).body.steps.find((s) => s.key === "property_docs").overdue, "overdue step flagged");
    for (const k of ["property_docs", "party_identity"]) await call("PATCH", `/api/tx/${L}/legal/${k}`, { status: "done", evidence_note: "Lengkap" }, DEV);
    ok((await call("PATCH", `/api/tx/${L}/legal/certificate_check`, { status: "done", doc_ids: ["doc_ffffff"] }, DEV)).status === 400, "evidence must belong to the deal");
    r = await call("PATCH", `/api/tx/${L}/legal/certificate_check`, { status: "done", doc_ids: [sp.id], evidence_note: "Cek BPN bersih" }, DEV);
    ok(TX(L).legal_status === "verified", "legal verified after the checks");
    const cs = cols.legal_processes.docs.find((s) => s.transaction_id === L && s.key === "certificate_check");
    ok(cs.completed_at && cs.completed_by && cs.doc_ids.includes(sp.id) && cs.history.length === 1, "completion time, actor, evidence kept");
    await call("PATCH", `/api/tx/${L}/legal/ppjb_prep`, { status: "in_progress" }, DEV);
    ok(TX(L).contract_status === "ppjb_process", "contract status follows PPJB preparation");
    ok((await call("PATCH", `/api/tx/${L}/legal/ajb_prep`, { status: "not_applicable" }, DEV)).status === 400, "not applicable needs a reason");

    // --- contracts and signatures ---
    ok((await call("POST", "/api/contract-templates", { kind: "ppjb", name: "PPJB", body: "x" }, BUY2)).status === 403, "buyer cannot manage templates");
    const tpl = (await call("POST", "/api/contract-templates", { kind: "ppjb", name: "PPJB standar", body: "PPJB antara {{nama_developer}} dan {{nama_pembeli}} unit {{unit}} harga {{harga}}. <script>alert(1)</script> {{tidak_ada}}" }, DEV)).body;
    ok(tpl.version === 1 && tpl.owner !== "huniaja", "developer template");
    r = await call("PATCH", `/api/contract-templates/${tpl.id}`, { body: tpl.body + " Pasal 2." }, DEV);
    ok(r.body.version === 2 && r.body.history.length === 2, "template versioned");
    ok((await call("PATCH", `/api/contract-templates/${tpl.id}`, { body: "y" }, AGT)).status >= 403, "agent cannot edit templates");
    let ct = (await call("POST", `/api/tx/${L}/contracts`, { kind: "ppjb", template_id: tpl.id }, DEV)).body;
    ok(ct.status === "draft" && ct.versions[0].source === "template" && ct.versions[0].template_version === 2, "contract draft from template");
    r = await call("GET", `/api/tx/${L}/documents/${ct.document_id}/download`, null, BUY2);
    const html = r.body.toString();
    ok(/DRAF, BUKAN DOKUMEN HUKUM FINAL/.test(html) && !/<script>/.test(html) && /Pembeli Baru/.test(html) && /\[\.\.\.\.\]/.test(html) && /default-src 'none'/.test(r.headers.get("content-security-policy") || ""), "draft is escaped, marked as draft and sandboxed");
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/submit`, {}, BUY2)).status === 403, "buyer cannot submit a contract");
    await call("POST", `/api/tx/${L}/contracts/${ct.id}/submit`, {}, DEV);
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/review`, { decision: "approve" }, AGT)).status === 403, "agent cannot review a contract");
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/review`, { decision: "revision" }, BUY2)).status === 400, "revision request needs a note");
    await call("POST", `/api/tx/${L}/contracts/${ct.id}/review`, { decision: "approve" }, BUY2);
    r = await call("POST", `/api/tx/${L}/contracts/${ct.id}/review`, { decision: "approve" }, DEV);
    ok(!r.body.approval.complete && r.body.approval.missing.includes("validasi notaris/PPAT"), "PPJB waits for a notary validation");
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/validate`, { validator_name: "Notaris A", validator_role: "Notaris" }, DEV)).status === 400, "a generated draft cannot be validated");
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/versions?note=Final%20notaris`, PDF("ppjb-final"), DEV)).body.version === 2, "final file uploaded as version 2");
    ct = (await call("GET", `/api/tx/${L}/contracts`, null, DEV)).body.contracts.find((x) => x.id === ct.id);
    ok(ct.status === "draft" && !ct.approval.complete && ct.current_version === 2, "new version resets approvals");
    await call("POST", `/api/tx/${L}/contracts/${ct.id}/submit`, {}, DEV);
    await call("POST", `/api/tx/${L}/contracts/${ct.id}/review`, { decision: "approve" }, BUY2);
    await call("POST", `/api/tx/${L}/contracts/${ct.id}/review`, { decision: "approve" }, DEV);
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/signature-requests`, { method: "electronic_approval" }, DEV)).status === 409, "no signing before approval");
    r = await call("POST", `/api/tx/${L}/contracts/${ct.id}/validate`, { validator_name: "Notaris A, S.H., M.Kn.", validator_role: "Notaris/PPAT" }, DEV);
    ok(r.body.approval.complete && cols.contracts.docs.find((x) => x.id === ct.id).status === "approved", "validated and approved");
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/signature-requests`, { method: "certified" }, DEV)).status === 503, "certified signature unavailable without a provider");
    r = await call("POST", `/api/tx/${L}/contracts/${ct.id}/signature-requests`, { method: "electronic_approval" }, DEV);
    const sigs = r.body.signatures;
    ok(sigs.length === 2 && sigs[0].status === "pending" && sigs[1].status === "waiting" && /^[0-9a-f]{64}$/.test(sigs[0].sha256), "signing order and document fingerprint");
    const sb = sigs.find((s) => s.signer_role === "buyer"), sd = sigs.find((s) => s.signer_role === "developer");
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/signatures/${sd.id}/sign`, { typed_name: "Dev", agree: true }, DEV)).status === 409, "developer waits for the buyer");
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/signatures/${sb.id}/sign`, { typed_name: "X", agree: true }, DEV)).status === 403, "nobody signs for someone else");
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/signatures/${sb.id}/sign`, { typed_name: "Pembeli Baru" }, BUY2)).status === 400, "signing needs explicit agreement");
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/signatures/${sb.id}/sign`, { typed_name: "Pembeli Baru", agree: true }, BUY2)).body.ok, "buyer signs");
    const ev = cols.contract_signatures.docs.find((s) => s.id === sb.id).evidence;
    ok(ev.document_sha256 === sb.sha256 && ev.ip && ev.typed_name === "Pembeli Baru" && ev.at, "signature evidence recorded");
    const cdoc = cols.contracts.docs.find((x) => x.id === ct.id);
    const lastVer = cols.document_versions.docs.filter((v) => v.document_id === cdoc.document_id).sort((a, b) => b.version - a.version)[0];
    const blob = cols.private_blobs.docs.find((b) => b.path === lastVer.path);
    const orig = blob.data;
    blob.data = Buffer.from(orig);
    blob.data[3] ^= 1;
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/signatures/${sd.id}/sign`, { typed_name: "Dev", agree: true }, DEV)).status === 409, "an altered file cannot be signed");
    r = await call("GET", `/api/tx/${L}/contracts/${ct.id}/verify`, null, BUY2);
    ok(r.body.intact === false && r.body.file_unchanged === false, "integrity check detects the change");
    blob.data = orig;
    ok((await call("POST", `/api/tx/${L}/contracts/${ct.id}/signatures/${sd.id}/sign`, { typed_name: "Dev", agree: true }, DEV)).body.ok, "developer signs");
    ok(cols.contracts.docs.find((x) => x.id === ct.id).status === "signed" && TX(L).contract_status === "ppjb_signed", "contract signed, PPJB marked signed");
    r = await call("GET", `/api/tx/${L}/contracts/${ct.id}/verify`, null, BUY2);
    ok(r.body.intact === true && r.body.signatures.length === 2, "integrity verified after signing");
    r = await call("GET", `/api/tx/${L}/contracts`, null, AGT);
    ok(r.body.contracts[0].signatures.every((s) => s.evidence === undefined) && r.body.sign_methods.find((m) => m.key === "certified").available === false, "agent sees no signature evidence; certified marked unavailable");
    // wet-ink signing recorded with a scan
    const ct2 = (await call("POST", `/api/tx/${L}/contracts`, { kind: "booking", title: "Surat pemesanan" }, DEV)).body;
    await call("POST", `/api/tx/${L}/contracts/${ct2.id}/versions`, PDF("booking"), DEV);
    await call("POST", `/api/tx/${L}/contracts/${ct2.id}/submit`, {}, DEV);
    await call("POST", `/api/tx/${L}/contracts/${ct2.id}/review`, { decision: "approve" }, BUY2);
    await call("POST", `/api/tx/${L}/contracts/${ct2.id}/review`, { decision: "approve" }, DEV);
    ok(cols.contracts.docs.find((x) => x.id === ct2.id).status === "approved", "booking letter approved without notary validation");
    r = await call("POST", `/api/tx/${L}/contracts/${ct2.id}/signature-requests`, { method: "wet_ink", signers: [{ role: "buyer", order: 1 }, { role: "notary", name: "Notaris A", order: 1 }] }, DEV);
    const wet = r.body.signatures;
    ok(wet.every((s) => s.status === "pending"), "same order signs in parallel");
    ok((await call("POST", `/api/tx/${L}/contracts/${ct2.id}/signatures/${wet[0].id}/record`, {}, DEV)).status === 400, "wet-ink record needs the scan");
    const scan = (await call("POST", `/api/tx/${L}/documents?category=bukti_legal`, PDF("scan"), DEV)).body;
    for (const s of wet) await call("POST", `/api/tx/${L}/contracts/${ct2.id}/signatures/${s.id}/record`, { evidence_doc_ids: [scan.id] }, DEV);
    ok(cols.contracts.docs.find((x) => x.id === ct2.id).status === "signed", "wet-ink signatures recorded");

    // --- akad ---
    r = await call("POST", `/api/tx/${L}/appointments`, { kind: "akad", at: "2027-02-01T10:00:00+07:00", place: "Kantor Notaris A", notary: "Notaris A", bank: "BTN", required_docs: ["ktp", "sp3k", "ppjb", "tidak_ada"] }, DEV);
    const ak = r.body;
    ok(ak.status === "scheduled" && ak.attendees.length === 3 && ak.required_docs.length === 3 && ak.bank === "BTN", "akad with attendees and required papers");
    ok((await call("POST", `/api/tx/${L}/appointments/${ak.id}/attendance`, { status: "declined" }, BUY2)).status === 400, "declining needs a reason");
    await call("POST", `/api/tx/${L}/appointments/${ak.id}/attendance`, { status: "confirmed" }, BUY2);
    ok((await call("POST", `/api/tx/${L}/appointments/${ak.id}/attendance`, { status: "confirmed", party: "bank" }, BUY2)).status === 403, "buyer cannot confirm for the bank");
    await call("POST", `/api/tx/${L}/appointments/${ak.id}/attendance`, { status: "confirmed", party: "bank" }, DEV);
    await call("POST", `/api/tx/${L}/appointments/${ak.id}/attendance`, { status: "confirmed" }, DEV);
    ok((await call("POST", `/api/tx/${L}/appointments/${ak.id}/attendance`, { status: "confirmed" }, AGT)).body.status === "confirmed", "all parties confirmed, akad confirmed");
    r = await call("PATCH", `/api/tx/${L}/appointments/${ak.id}`, { at: "2027-02-03T10:00:00+07:00" }, DEV);
    ok(r.body.status === "rescheduled" && r.body.attendees.filter((x) => x.user_id).every((x) => x.status === "pending"), "reschedule asks everyone again");
    ok((await call("PATCH", `/api/tx/${L}/appointments/${ak.id}`, { status: "cancelled" }, DEV)).status === 400, "cancelling needs a reason");
    ok((await call("PATCH", `/api/tx/${L}/appointments/${ak.id}`, { status: "completed" }, DEV)).status === 400, "akad completion needs evidence");
    const bukti = (await call("POST", `/api/tx/${L}/documents?category=bukti_legal`, PDF("akad"), DEV)).body;
    r = await call("PATCH", `/api/tx/${L}/appointments/${ak.id}`, { status: "completed", evidence_doc_ids: [bukti.id], reason: "Akad selesai" }, DEV);
    ok(r.body.status === "completed" && r.body.evidence_doc_ids.includes(bukti.id) && TX(L).contract_status === "akad_done", "akad completed with evidence");
    ok((await call("PATCH", `/api/tx/${L}/appointments/${ak.id}`, { status: "cancelled", reason: "x" }, DEV)).status === 409, "a completed akad is closed");

    // --- handover ---
    r = await call("GET", `/api/tx/${L}/handover`, null, BUY2);
    ok(r.body.status === "preparing" && r.body.checklist.length === 10 && !r.body.can_edit && r.body.can_confirm, "handover record");
    ok((await call("POST", `/api/tx/${L}/handover/confirm`, { decision: "accept" }, BUY2)).status === 409, "cannot accept before final payment");
    ok((await call("PATCH", `/api/tx/${L}/handover`, { notes: "x" }, BUY2)).status === 403, "buyer cannot edit the handover");
    await call("POST", `/api/tx/${L}/payments`, { kind: "final", amount: 1000000 }, DEV);
    ok((await call("POST", `/api/tx/${L}/handover/final-payment`, {}, DEV)).status === 409, "outstanding bill blocks final payment");
    ok((await call("POST", `/api/tx/${L}/handover/final-payment`, { override_reason: "x" }, DEV)).status === 409, "only an admin may override");
    r = await call("POST", `/api/tx/${L}/handover/final-payment`, { override_reason: "Pelunasan lewat pencairan KPR BTN" }, SA);
    ok(r.body.final_payment.confirmed && r.body.final_payment.override_reason, "admin confirms with a reason");
    ok((await call("PATCH", `/api/tx/${L}/handover`, { keys: { handed_over: true, count: 3 } }, DEV)).status === 400, "key handover needs the receiver");
    await call("PATCH", `/api/tx/${L}/handover`, { keys: { handed_over: true, count: 3, received_by: "Pembeli Baru" } }, DEV);
    ok((await call("POST", `/api/tx/${L}/documents?category=foto_serah_terima`, file([0xff, 0xd8, 0xff, 7], "image/jpeg", "ruang.jpg"), DEV)).body.id, "condition photo stored");
    r = await call("POST", `/api/tx/${L}/handover/confirm`, { decision: "accept" }, BUY2);
    ok(r.status === 409 && /belum beres/.test(r.body.detail), "open checklist blocks acceptance");
    ok((await call("POST", `/api/tx/${L}/handover/confirm`, { decision: "issues", note: "Keramik retak" }, BUY2)).body.status === "issues", "buyer reports issues");
    const allDone = cols.handover_records.docs.find((x) => x.transaction_id === L).checklist.map((c) => ({ key: c.key, done: true }));
    ok((await call("PATCH", `/api/tx/${L}/handover`, { checklist: allDone }, DEV)).body.ready, "everything ready");
    r = await call("POST", `/api/tx/${L}/handover/confirm`, { decision: "accept", note: "Diterima baik" }, BUY2);
    ok(r.body.status === "handed_over" && /^BAST-HJ\//.test(r.body.report_number) && TX(L).handover_status === "done" && r.body.photos.length === 1, "buyer accepts, handover documented");
    r = await call("GET", `/api/tx/${L}/handover/report`, null, BUY2);
    ok(r.status === 200 && /Laporan serah terima unit/.test(r.body.toString()) && /3 kunci diterima Pembeli Baru/.test(r.body.toString()), "handover report");
    ok((await call("PATCH", `/api/tx/${L}/handover`, { notes: "x" }, DEV)).status === 409, "handover closed after acceptance");

    // --- privacy consent and retention ---
    await call("DELETE", `/api/tx/${L}/privacy-consent`, null, BUY2);
    ok((await call("POST", `/api/tx/${L}/documents?category=npwp`, PDF("npwp"), BUY2)).status === 428, "withdrawn consent blocks new personal uploads");
    cols.transactions.docs.push({ id: "tx_old5", code: "HJ-OLD5", status: "cancelled", closed_at: "2020-01-01T00:00:00.000Z", developer_id: "x", flow: [] });
    cols.documents.docs.push({ id: "doc_0a0a0a", transaction_id: "tx_old5", category: "ktp", current_version: 1, status: "approved" });
    cols.document_versions.docs.push({ id: "v-old", document_id: "doc_0a0a0a", version: 1, path: "private/tx/tx_old5/aa" });
    cols.private_blobs.docs.push({ path: "private/tx/tx_old5/aa", data: Buffer.from("x") });
    ok((await call("GET", "/api/admin/documents/retention", null, ST)).status === 403, "retention is super admin only");
    r = await call("GET", "/api/admin/documents/retention", null, SA);
    ok(r.body.candidates.some((c) => c.code === "HJ-OLD5") && !r.body.candidates.some((c) => c.transaction_id === L), "retention lists only old closed deals");
    ok((await call("POST", "/api/admin/documents/retention/apply", { confirm: "ya" }, SA)).status === 400, "retention needs confirmation");
    r = await call("POST", "/api/admin/documents/retention/apply", { confirm: "HAPUS" }, SA);
    ok(r.body.files === 1 && !cols.private_blobs.docs.some((b) => b.path === "private/tx/tx_old5/aa") && cols.documents.docs.find((d) => d.id === "doc_0a0a0a").retention_deleted, "personal files removed by retention");
    cols.transactions.docs.splice(cols.transactions.docs.findIndex((t) => t.id === "tx_old5"), 1);

    // --- purge removes every Phase 5 record ---
    r = await call("DELETE", `/api/admin/tx/${L}`, { confirm: TX(L).code }, SA);
    ok(r.body.ok && ["financing_applications", "legal_processes", "contracts", "contract_signatures", "handover_records", "document_approvals", "document_access_logs", "document_links", "privacy_consents"]
      .every((c) => !cols[c] || !cols[c].docs.some((x) => x.transaction_id === L)), "deleting a deal removes its Phase 5 records");
  }
  // =====================================================================
  // Phase 6: audit chain, notifications + email, health monitor, automation,
  // system health, communication center, analytics, permissions, performance
  // =====================================================================
  {
    const waitDeliveries = async () => {
      for (let i = 0; i < 100 && (cols.notification_deliveries || { docs: [] }).docs.some((d) => d.status === "queued"); i++) await new Promise((res) => setTimeout(res, 10));
    };
    const td = (await call("POST", "/api/admin/test-accounts", { role: "developer" }, SA)).body;
    const tb = (await call("POST", "/api/admin/test-accounts", { role: "buyer" }, SA)).body;
    const tb2 = (await call("POST", "/api/admin/test-accounts", { role: "buyer" }, SA)).body;
    const ta = (await call("POST", "/api/admin/test-accounts", { role: "agent" }, SA)).body;
    const TD = { Authorization: "Bearer " + td.token }, TB = { Authorization: "Bearer " + tb.token }, TB2 = { Authorization: "Bearer " + tb2.token }, TA = { Authorization: "Bearer " + ta.token };
    r = await call("POST", "/api/dev/projects", { name: "TES SISTEM - abaikan F6", location: "Bogor", city: "Bogor", category: "rumah", legal: "SHM", images: [photoUrl], payment_methods: ["kpr", "cash"] }, TD);
    const pj = r.body.id;
    const un = (await call("POST", `/api/dev/projects/${pj}/units`, { units: [{ code: "F6-1", price: 700000000 }] }, TD)).body[0].id;
    await call("PUT", `/api/dev/projects/${pj}`, { status: "published" }, TD);
    await call("PATCH", `/api/admin/projects/${pj}/verify`, { verification: "verified" }, SA);
    const T6 = (await call("POST", "/api/tx", { unit_id: un, type: "kpr" }, TB)).body.id;
    ok(!!T6, "phase 6 test transaction");

    // --- audit trail: hash chain ---
    ok((await call("GET", "/api/admin/audit-logs/verify", null, ST)).status === 403, "only super admin verifies the audit chain");
    r = await call("GET", "/api/admin/audit-logs/verify", null, SA);
    ok(r.body.ok && r.body.checked > 50 && r.body.legacy === 0 && r.body.last_seq === r.body.checked, "audit chain intact " + JSON.stringify(r.body).slice(0, 120));
    const logs = cols.audit_logs.docs;
    ok(logs.every((l) => /^[0-9a-f]{64}$/.test(l.hash) && l.prev_hash), "every audit entry is hashed and linked");
    const seqs = logs.map((l) => l.seq).sort((a, b) => a - b);
    ok(seqs.every((s, i) => s === i + 1), "audit sequence has no gaps or duplicates");
    const victim = logs.find((l) => l.seq === 10);
    const savedAfter = victim.after;
    victim.after = { ...(victim.after || {}), tampered: true };
    r = await call("GET", "/api/admin/audit-logs/verify", null, SA);
    ok(!r.body.ok && r.body.problem.seq === 10 && r.body.problem.kind === "modified", "edited audit entry detected");
    victim.after = savedAfter;
    const idx = logs.indexOf(logs.find((l) => l.seq === 20));
    const [removed] = logs.splice(idx, 1);
    r = await call("GET", "/api/admin/audit-logs/verify", null, SA);
    ok(!r.body.ok && r.body.problem.seq === 20 && r.body.problem.kind === "missing", "deleted audit entry detected");
    logs.splice(idx, 0, removed);
    ok((await call("GET", "/api/admin/audit-logs/verify", null, SA)).body.ok, "chain intact again after restore");
    ok((await call("DELETE", "/api/admin/audit-logs", null, SA)).status >= 404 && (await call("PATCH", "/api/admin/audit-logs/x", {}, SA)).status >= 404, "no API edits or deletes audit logs");
    const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    ok((await call("GET", `/api/admin/audit-logs?from=${today}&to=${today}&action=audit.verified`, null, SA)).body.length >= 1 && (await call("GET", "/api/admin/audit-logs?to=2020-01-01", null, SA)).body.length === 0, "audit log date filter");
    const verifiedLog = logs.find((l) => l.action === "audit.verified");
    ok(verifiedLog && verifiedLog.actor_email === "admin@huniaja.com" && verifiedLog.ip !== undefined, "verification itself is audited");

    // --- security headers ---
    r = await call("GET", "/api/auth/me", null, TB);
    ok(r.headers.get("x-content-type-options") === "nosniff" && r.headers.get("x-frame-options") === "DENY" && r.headers.get("cache-control") === "no-store" &&
      /max-age=/.test(r.headers.get("strict-transport-security") || "") && r.headers.get("referrer-policy") === "no-referrer", "security headers on API responses");

    // --- notification preferences + email ---
    ok((await call("GET", "/api/notification-preferences", null, SA)).status === 403, "admins have no user notification preferences");
    r = await call("GET", "/api/notification-preferences", null, TB);
    ok(r.body.categories.length === 7 && r.body.channels.email.available && !r.body.channels.whatsapp.available && Object.values(r.body.email).every((v) => v === false), "preferences default to in-app only");
    r = await call("PUT", "/api/notification-preferences", { email: { payment: true, account: "ya", hack: true }, whatsapp: { payment: true } }, TB);
    ok(r.body.email.payment === true && r.body.email.account === false && !("hack" in r.body.email), "preferences validated and saved");
    await call("POST", `/api/tx/${T6}/payments`, { kind: "booking_fee", amount: 5000000, due_date: "2020-01-01" }, TD);
    await waitDeliveries();
    const tbDel = cols.notification_deliveries.docs.filter((d) => d.user_id === tb.user.user_id);
    ok(tbDel.length === 1 && tbDel[0].status === "skipped" && tbDel[0].category === "payment" && mail.sent.length === 0, "test account email recorded as skipped, nothing sent");
    r = await reg({ name: "Pembeli Email", email: "email6@ex.com" });
    const EM = cookieOf(r);
    const emId = r.body.user.user_id;
    await call("PUT", "/api/notification-preferences", { email: { account: true } }, EM);
    const cmp = (await call("POST", "/api/complaints", { subject: "Tes notifikasi", body: "Mohon dibantu" }, EM)).body;
    await call("POST", `/api/complaints/${cmp.id}/replies`, { body: "Sudah kami cek <b>ya</b>" }, SA);
    await waitDeliveries();
    const em = mail.sent.find((m) => m.to[0] === "email6@ex.com");
    ok(em && em.auth === "Bearer re_test_KEY" && em.from === "Huniaja <noreply@huniaja.com>" && /Balasan pengaduan/.test(em.subject) && /&lt;b&gt;ya/.test(em.html) && em.idem, "email sent through provider, content escaped");
    ok(cols.notification_deliveries.docs.find((d) => d.user_id === emId && d.status === "sent" && d.provider_id), "delivery recorded as sent");
    mail.down = true;
    r = await call("POST", `/api/complaints/${cmp.id}/replies`, { body: "Balasan kedua" }, SA);
    await waitDeliveries();
    ok(r.status === 200 && cols.notification_deliveries.docs.some((d) => d.user_id === emId && d.status === "failed" && /provider down/.test(d.error)), "provider failure recorded, action still succeeds");
    mail.down = false;
    await call("PUT", "/api/notification-preferences", { email: { account: false } }, EM);
    const before6 = mail.sent.length;
    await call("POST", `/api/complaints/${cmp.id}/replies`, { body: "Balasan ketiga" }, SA);
    await waitDeliveries();
    ok(mail.sent.length === before6, "switched off: no email");
    ok((await call("POST", "/api/admin/notification-test", { to: "a@b.co" }, ST)).status === 403, "only super admin sends a test email");
    ok((await call("POST", "/api/admin/notification-test", { to: "bukan-email" }, SA)).status === 400, "test email needs a valid address");
    r = await call("POST", "/api/admin/notification-test", { to: "Uji@Contoh.com" }, SA);
    ok(r.body.ok && r.body.status === "sent" && mail.sent.some((m) => m.to[0] === "uji@contoh.com" && /Email Huniaja sudah aktif/.test(m.subject) && /Atur notifikasi/.test(m.html) && /Huniaja tidak pernah meminta/.test(m.text)), "test email sent through provider");
    mail.down = true;
    r = await call("POST", "/api/admin/notification-test", { to: "uji@contoh.com" }, SA);
    ok(!r.body.ok && r.body.status === "failed" && /provider down/.test(r.body.error), "test email failure reported");
    mail.down = false;
    r = await call("GET", "/api/admin/notification-deliveries", null, ST);
    ok(r.body.email_ready && r.body.counts.sent >= 1 && r.body.counts.failed >= 1 && r.body.counts.skipped >= 1, "admin sees delivery log");

    // --- transaction health (read only) ---
    const txBefore = JSON.stringify(cols.transactions.docs.find((t) => t.id === T6));
    r = await call("GET", `/api/tx/${T6}/health`, null, TB);
    ok(r.body.level === "high" && r.body.issues.some((i) => i.kind === "payment_overdue" && i.tab === "bayar"), "overdue bill flagged");
    ok((await call("GET", `/api/tx/${T6}/health`, null, TB2)).status === 403, "other buyer cannot see the health of this deal");
    cols.transactions.docs.find((t) => t.id === T6).updated_at = new Date(Date.now() - 20 * 86400000).toISOString();
    r = await call("GET", "/api/admin/transaction-health", null, ST);
    const it6 = r.body.items.find((x) => x.id === T6);
    ok(it6 && it6.issues.some((i) => i.kind === "stuck") && r.body.summary.high >= 1 && r.body.by_kind.some((k) => k.kind === "payment_overdue" && k.label), "admin health list with stuck + overdue");
    ok((await call("GET", "/api/admin/transaction-health", null, TB)).status === 401, "health list is admin only");
    ok(JSON.stringify({ ...cols.transactions.docs.find((t) => t.id === T6), updated_at: JSON.parse(txBefore).updated_at }) === txBefore, "health monitor never changes the transaction");

    // --- automation (idempotent) ---
    ok((await call("POST", "/api/admin/automation/run", { rule: "payment_overdue" }, ST)).status === 403, "only super admin runs automation");
    ok((await call("POST", "/api/admin/automation/run", { rule: "nope" }, SA)).status === 404, "unknown rule rejected");
    const notifCount = () => cols.notifications.docs.filter((n) => n.user_id === tb.user.user_id && /lewat jatuh tempo/.test(n.title)).length;
    r = await call("POST", "/api/admin/automation/run", { rule: "payment_overdue" }, SA);
    ok(r.body.results[0].sent >= 1 && notifCount() === 1, "overdue reminder sent once");
    r = await call("POST", "/api/admin/automation/run", { rule: "payment_overdue" }, SA);
    ok(r.body.results[0].sent === 0 && r.body.results[0].already >= 1 && notifCount() === 1, "second run sends nothing (idempotent)");
    const soon = new Date(Date.now() + 12 * 3600000).toISOString();
    const ap6 = (await call("POST", `/api/tx/${T6}/appointments`, { kind: "survey", at: soon, place: "Lokasi" }, TD)).body;
    r = await call("POST", "/api/admin/automation/run", { rule: "appointment_reminder" }, SA);
    ok(r.body.results[0].sent === 1 && cols.notifications.docs.some((n) => n.user_id === tb.user.user_id && /Pengingat: Survei/i.test(n.title)), "appointment reminder 24h before");
    r = await call("POST", "/api/admin/automation/run", { rule: "attendance_pending" }, SA);
    ok(r.body.results[0].sent >= 1 && cols.automation_runs.docs.some((x) => x.key.startsWith(`attendance_pending:${ap6.id}`)), "pending attendance reminder");
    ok((await call("PATCH", "/api/admin/automation/stuck_transaction", { enabled: false }, ST)).status === 403, "only super admin switches rules");
    ok((await call("PATCH", "/api/admin/automation/stuck_transaction", { enabled: false }, SA)).body.enabled === false, "rule switched off");
    r = await call("POST", "/api/admin/automation/run", {}, SA);
    ok(!r.body.results.some((x) => x.rule === "stuck_transaction") && r.body.results.length === 6, "disabled rule skipped on full run");
    r = await call("GET", "/api/admin/automation", null, ST);
    ok(r.body.rules.length === 7 && r.body.rules.find((x) => x.key === "stuck_transaction").enabled === false && r.body.rules.find((x) => x.key === "payment_overdue").last_run, "automation overview");
    await call("PATCH", "/api/admin/automation/stuck_transaction", { enabled: true }, SA);
    ok(cols.transactions.docs.find((t) => t.id === T6).status === "active" && cols.transactions.docs.find((t) => t.id === T6).stage === JSON.parse(txBefore).stage, "automation never changes the transaction status");

    // --- system health ---
    ok((await call("GET", "/api/admin/system-health", null, ST)).status === 403, "system health is super admin only");
    r = await call("GET", "/api/admin/system-health", null, SA);
    const raw = JSON.stringify(r.body);
    ok(r.body.database.ok && r.body.counts.transactions > 0 && r.body.requests.total > 100 && r.body.requests.slowest.length && r.body.audit.ok === true, "system health numbers");
    ok(r.body.integrations.find((i) => i.key === "email").configured && r.body.integrations.find((i) => i.key === "whatsapp").configured === false && !raw.includes("re_test_KEY") && !raw.includes(MT_KEY), "integration flags without secret values");

    // --- communication center ---
    await call("POST", `/api/tx/${T6}/messages`, { channel: "support", body: "Halo admin, tolong cek tagihan" }, TB);
    await call("POST", `/api/tx/${T6}/disputes`, { kind: "price", reason: "Nominal booking fee tidak sesuai brosur" }, TB);
    r = await call("GET", "/api/admin/communications", null, ST);
    ok(r.body.disputes.some((d) => d.transaction_id === T6) && r.body.conversations.find((c) => c.transaction_id === T6 && c.channel === "support").waiting_admin && r.body.summary.support_waiting >= 1, "communication center lists disputes and waiting chats");
    ok((await call("GET", "/api/admin/communications", null, TB)).status === 401, "communication center is admin only");
    r = await call("GET", `/api/tx/${T6}/health`, null, TD);
    ok(r.body.issues[0].kind === "dispute", "dispute is the top health issue");

    // --- analytics ---
    r = await call("GET", "/api/admin/analytics", null, ST);
    ok(r.body.funnel.length === 5 && r.body.funnel[1].count >= r.body.funnel[4].count && r.body.trend.length === 12 && r.body.problems.disputed >= 1 && r.body.problems.health_high >= 1 && "on_hold" in r.body.pending, "analytics funnel, trend, problems");
    r = await call("GET", `/api/admin/analytics?developer=${td.user.user_id}`, null, ST);
    ok(r.body.total_transactions === 1 && r.body.trend.reduce((s, m) => s + m.bookings, 0) === 1, "analytics filter by developer");

    // --- permission matrix: user tokens never reach admin endpoints ---
    const adminOnly = ["/api/admin/analytics", "/api/admin/transaction-health", "/api/admin/automation", "/api/admin/communications", "/api/admin/notification-deliveries",
      "/api/admin/system-health", "/api/admin/audit-logs", "/api/admin/audit-logs/verify", "/api/admin/documents/retention", "/api/admin/test-accounts"];
    let denied = 0;
    for (const p of adminOnly) for (const who of [TB, TD, TA, {}]) if ([401, 403].includes((await call("GET", p, null, who)).status)) denied++;
    ok(denied === adminOnly.length * 4, `users and visitors denied on ${adminOnly.length} admin endpoints`);
    const superOnly = ["/api/admin/system-health", "/api/admin/audit-logs", "/api/admin/audit-logs/verify", "/api/admin/documents/retention", "/api/admin/test-accounts"];
    let sd = 0;
    for (const p of superOnly) if ((await call("GET", p, null, ST)).status === 403) sd++;
    ok(sd === superOnly.length, "normal admin denied on super admin endpoints");
    const partyOnly = [`/api/tx/${T6}`, `/api/tx/${T6}/health`, `/api/tx/${T6}/document-center`, `/api/tx/${T6}/financing`, `/api/tx/${T6}/legal`, `/api/tx/${T6}/contracts`, `/api/tx/${T6}/handover`, `/api/tx/${T6}/messages?channel=all`];
    let pd = 0;
    const leaks = [];
    for (const p of partyOnly) for (const who of [TB2, TA]) { const st = (await call("GET", p, null, who)).status; if ([403, 404].includes(st)) pd++; else leaks.push(p + " " + st); }
    if (leaks.length) console.log("  LEAKS:", leaks);
    ok(pd === partyOnly.length * 2, "outsiders denied on every transaction section");

    // --- performance on 3000 transactions ---
    const bulk = [];
    for (let i = 0; i < 3000; i++) bulk.push({ id: "perf_" + i, code: "HJ-PERF-" + i, status: i % 5 ? "active" : "completed", stage: "booking_confirmed", type: "kpr", flow: [], value: 500000000, project_id: pj, developer_id: "perf_dev", created_at: new Date(Date.now() - (i % 300) * 86400000).toISOString(), updated_at: new Date(Date.now() - (i % 40) * 86400000).toISOString() });
    cols.transactions.docs.push(...bulk);
    let t0 = Date.now();
    ok((await call("GET", "/api/admin/analytics", null, SA)).status === 200, "analytics with 3000 extra transactions");
    const tA = Date.now() - t0;
    t0 = Date.now();
    r = await call("GET", "/api/admin/transaction-health", null, SA);
    const tH = Date.now() - t0;
    ok(r.status === 200 && r.body.summary.open >= 2400 && tA < 5000 && tH < 5000, `performance: analytics ${tA} ms, health ${tH} ms (in-memory db)`);
    cols.transactions.docs.splice(cols.transactions.docs.findIndex((t) => t.id === "perf_0"), 3000);
    console.log(`  perf: analytics ${tA} ms, transaction-health ${tH} ms with 3000 transactions`);

    r = await call("DELETE", "/api/admin/test-accounts", null, SA);
    ok(r.body.users === 4 && !cols.transactions.docs.some((t) => t.id === T6) && !cols.automation_runs.docs.some((x) => x.transaction_id === T6) &&
      !cols.notification_preferences.docs.some((x) => x.user_id === tb.user.user_id) && !cols.notification_deliveries.docs.some((x) => x.user_id === tb.user.user_id), "phase 6 test data purged");
  }
  // --- test accounts without passwords (super admin) ---
  {
    ok((await call("POST", "/api/admin/test-accounts", { role: "developer" }, ST)).status === 403, "only super admin creates test accounts");
    const td = (await call("POST", "/api/admin/test-accounts", { role: "developer" }, SA)).body;
    const tb = (await call("POST", "/api/admin/test-accounts", { role: "buyer" }, SA)).body;
    ok(/^tes-developer-[0-9a-f]{6}@huniaja\.test$/.test(td.user.email) && td.user.status === "active" && td.token, "test developer created active");
    const TD = { Authorization: "Bearer " + td.token };
    const TB = { Authorization: "Bearer " + tb.token };
    ok((await call("GET", "/api/auth/me", null, TD)).body.role === "developer", "test token acts as the account");
    ok((await call("POST", "/api/auth/login", { email: td.user.email, password: "" })).status === 401, "test account has no usable password");
    r = await call("POST", "/api/dev/projects", { name: "TES SISTEM - abaikan", location: "Depok", city: "Depok", category: "rumah", legal: "SHM", images: [photoUrl], payment_methods: ["kpr", "cash"] }, TD);
    const tp = r.body.id;
    const tu = (await call("POST", `/api/dev/projects/${tp}/units`, { units: [{ code: "T-1", price: 500000000 }] }, TD)).body[0].id;
    await call("PUT", `/api/dev/projects/${tp}`, { status: "published" }, TD);
    await call("PATCH", `/api/admin/projects/${tp}/verify`, { verification: "verified" }, SA);
    ok((await call("POST", "/api/tx", { unit_id: tu, type: "cash", accept_terms: true }, TB)).status === 200, "test buyer books test unit");
    r = await call("POST", `/api/admin/test-accounts/${tb.user.user_id}/login`, {}, SA);
    ok(r.status === 200 && /session_token=/.test(r.headers.get("set-cookie") || ""), "admin signs browser in as test account");
    ok((await call("POST", `/api/admin/test-accounts/${agId}/login`, {}, SA)).status === 404, "cannot sign in as a real account");
    r = await call("DELETE", "/api/admin/test-accounts", null, SA);
    ok(r.body.users === 2 && r.body.removed.transactions === 1 && r.body.removed.projects === 1, "test data purged " + JSON.stringify(r.body));
    ok((await call("GET", "/api/auth/me", null, TD)).status === 401 && !cols.projects.docs.some((p) => p.id === tp) && !cols.property_units.docs.some((u) => u.id === tu) &&
      !cols.bookings.docs.some((b) => b.unit_id === tu), "nothing left of test accounts");
  }

  // --- permanent removal of test data (super admin only) ---
  {
    const win = both.find((x) => x.status === 200).body;
    ok((await call("DELETE", `/api/admin/tx/${win.id}`, { confirm: win.code }, ST)).status === 403, "normal admin cannot delete transaction");
    ok((await call("DELETE", `/api/admin/tx/${win.id}`, { confirm: "salah" }, SA)).status === 400, "transaction delete needs code");
    ok((await call("DELETE", `/api/admin/projects/${prj}`, { confirm: (await call("GET", `/api/projects/${prj}`)).body.name }, SA)).status === 409, "project with transactions cannot be deleted");
    const buyer2Id = (await call("GET", "/api/auth/me", null, BUY2)).body.user_id;
    ok((await call("DELETE", `/api/admin/users/${buyer2Id}`, null, SA)).status === 409, "user with transactions cannot be deleted");
    ok((await call("DELETE", `/api/admin/tx/${win.id}`, { confirm: win.code }, SA)).body.ok, "super admin deletes transaction");
    ok((await call("GET", `/api/tx/${win.id}`, null, SA)).status === 404, "transaction gone");
    ok((await call("GET", `/api/projects/${prj}`)).body.units.find((u) => u.id === u2).status === "available", "unit released after delete");
    r = await call("GET", "/api/admin/audit-logs?action=transaction.deleted", null, SA);
    ok(r.body.some((x) => x.before.code === win.code), "deletion audited");
    ok((await call("DELETE", `/api/admin/users/${sid}`, null, SA)).body.ok, "super admin deletes user without deals");
    const devId = (await call("GET", "/api/auth/me", null, DEV)).body.user_id;
    ok((await call("DELETE", `/api/admin/users/${devId}`, null, SA)).status === 409, "developer with projects cannot be deleted");
  }

  server.close();
  console.log(`OK â€” ${n} checks passed`);
})().catch((e) => {
  console.error("FAILED:", e);
  process.exit(1);
});
