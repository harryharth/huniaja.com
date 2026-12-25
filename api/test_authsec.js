/* Tes keamanan login (api/authsec.js): kode login admin, verifikasi email, lupa password.
 * Jalankan: node test_authsec.js   (tanpa npm install; database tiruan yang sama dengan test_partners.js) */
"use strict";
const http = require("http");
const assert = require("assert");
const crypto = require("crypto");
const { createApp, seed } = require("./app");

// ---- tiny in-memory Mongo (same behaviour as test.js) ---------------------------
const get = (doc, key) => key.split(".").reduce((v, k) => (v == null ? undefined : v[k]), doc);
function matchValue(v, cond) {
  if (cond && typeof cond === "object" && !Array.isArray(cond) && !(cond instanceof Date)) {
    const ops = Object.keys(cond).filter((k) => k.startsWith("$") && k !== "$options");
    if (ops.length > 1) return ops.every((k) => matchValue(v, { [k]: cond[k], ...(k === "$regex" ? { $options: cond.$options } : {}) }));
    if ("$ne" in cond) return Array.isArray(v) ? !v.includes(cond.$ne) : v !== cond.$ne && !(cond.$ne === null && v === undefined);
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
            const x = get(a, k), y = get(b, k);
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
  const setPath = (d, k, v) => {
    const parts = k.split(".");
    let o = d;
    for (const p of parts.slice(0, -1)) o = o[p] = o[p] && typeof o[p] === "object" ? o[p] : {};
    o[parts[parts.length - 1]] = v;
  };
  return {
    docs,
    find,
    async findOne(q, opts = {}) { const d = docs.find((x) => matches(x, q)); return d ? project(d, opts.projection) : null; },
    async insertOne(d) { docs.push({ _id: Math.random(), ...JSON.parse(JSON.stringify(d, (k, v) => (Buffer.isBuffer(v) ? undefined : v))), ...(d.data ? { data: d.data } : {}) }); return {}; },
    async insertMany(a) { a.forEach((d) => docs.push({ _id: Math.random(), ...d })); return {}; },
    async updateOne(q, u) {
      const d = docs.find((x) => matches(x, q));
      if (!d) return { matchedCount: 0 };
      for (const [k, v] of Object.entries(u.$set || {})) setPath(d, k, v);
      for (const [k, n] of Object.entries(u.$inc || {})) setPath(d, k, (get(d, k) || 0) + n);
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
      list.forEach((d) => { for (const [k, v] of Object.entries(u.$set || {})) setPath(d, k, v); });
      return { matchedCount: list.length };
    },
    async deleteMany(q) { let n = 0; for (let i = docs.length - 1; i >= 0; i--) if (matches(docs[i], q)) { docs.splice(i, 1); n++; } return { deletedCount: n }; },
    async countDocuments(q) { return docs.filter((d) => matches(d, q)).length; },
  };
}
const cols = {};
const db = { collection: (n) => (cols[n] = cols[n] || collection()) };

const hashPassword = async (pw) => "h:" + pw;
const checkPassword = async (pw, h) => h === "h:" + pw;
process.env.DOC_ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64");
delete process.env.ADMIN_LOGIN_CODE;

// Resend tiruan: menyimpan email yang "terkirim"; mail.down meniru layanan email mati.
const mail = { sent: [], down: false };
const fakeResend = async (url, opts = {}) => {
  if (String(url).startsWith("https://api.resend.com/")) {
    if (mail.down) return { ok: false, status: 500, json: async () => ({ message: "provider down" }) };
    mail.sent.push(JSON.parse(opts.body));
    return { ok: true, status: 200, json: async () => ({ id: "em_" + mail.sent.length }) };
  }
  return { ok: false, status: 503, json: async () => ({}) };
};
const baseConfig = () => ({
  adminEmail: "admin@huniaja.com", adminPassword: "rahasia123", corsOrigins: ["https://huniajacom.vercel.app"], noTimers: true,
  publicSiteUrl: "https://www.huniaja.com",
});

async function start(config) {
  const cols = {};
  const db = { collection: (n) => (cols[n] = cols[n] || collection()) };
  await seed(db, { hashPassword, checkPassword, config, fetchImpl: async () => ({ ok: true, json: async () => [] }) });
  const server = http.createServer(createApp({ db, hashPassword, checkPassword, config })).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, p, body, headers = {}) => {
    const isForm = body instanceof FormData;
    const r = await fetch(base + p, {
      method,
      headers: { Origin: "https://huniajacom.vercel.app", ...(body && !isForm ? { "Content-Type": "application/json" } : {}), ...headers },
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
    const ct = r.headers.get("content-type") || "";
    return { status: r.status, headers: r.headers, body: ct.includes("json") ? await r.json() : Buffer.from(await r.arrayBuffer()) };
  };
  return { cols, server, call };
}

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const cookieOf = (res) => ({ Cookie: res.headers.get("set-cookie").split(";")[0] });
const last = (to) => mail.sent.filter((m) => m.to[0] === to).pop();
const tokenIn = (m, path) => decodeURIComponent((m.text.match(new RegExp(path + "\\?token=([A-Za-z0-9_\\-%]+)")) || [])[1] || "");
const codeIn = (m) => (m.subject.match(/(\d{6})/) || [])[1];
const wait = () => new Promise((r) => setTimeout(r, 30));

(async () => {
  // ======================= email aktif (seperti produksi) =======================
  const cfgOn = baseConfig();
  cfgOn.email = { apiKey: "re_test_KEY", from: "Huniaja <noreply@huniaja.com>" };
  cfgOn.fetch = fakeResend;
  const A = await start(cfgOn);
  const { call, cols } = A;

  // --- kode login admin -----------------------------------------------------------------
  let r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "salah-sekali" });
  ok(r.status === 401 && mail.sent.length === 0, "wrong password: no code sent");
  r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia123" });
  ok(r.status === 200 && r.body.code_required === true && !r.body.token, "new device: code required, no token yet");
  ok(r.body.email_hint === "ad***@huniaja.com" && r.body.expires_in === 600, "masked email hint and 10 minute expiry");
  let ch = r.body.challenge_id;
  let m = last("admin@huniaja.com");
  const code1 = codeIn(m);
  ok(/^\d{6}$/.test(code1) && m.text.includes(code1), "6-digit code emailed to the admin");
  const stored = cols.admin_login_challenges.docs.find((x) => x.id === ch);
  ok(stored && !JSON.stringify(stored).includes(code1), "code stored only as a hash");
  const wrong = code1 === "000000" ? "111111" : "000000";
  r = await call("POST", "/api/admin/login/verify", { challenge_id: ch, code: wrong });
  ok(r.status === 400 && /Sisa percobaan: 4/.test(r.body.detail), "wrong code counts down attempts");
  r = await call("POST", "/api/admin/login/verify", { challenge_id: ch, code: code1, remember: true });
  ok(r.status === 200 && r.body.token && r.body.device_token, "right code gives a session and a remembered device");
  const SA = { Authorization: "Bearer " + r.body.token };
  const device = r.body.device_token;
  ok((await call("GET", "/api/admin/me", null, SA)).status === 200, "admin session works");
  ok(cols.audit_logs.docs.some((x) => x.action === "admin.login" && JSON.stringify(x).includes('"second_step":"code"')), "audit records the code step");
  ok((await call("POST", "/api/admin/login/verify", { challenge_id: ch, code: code1 })).status === 400, "a code works once");
  ok(!JSON.stringify(cols.admin_devices.docs).includes(device), "device token stored only as a hash");

  r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia123", device_token: device });
  ok(r.status === 200 && r.body.token && !r.body.code_required, "remembered device skips the code");
  r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia123", device_token: "x".repeat(43) });
  ok(r.body.code_required === true, "unknown device token still needs a code");
  ch = r.body.challenge_id;
  const right = codeIn(last("admin@huniaja.com"));
  const wrongs = ["100001", "100002", "100003", "100004", "100005", "100006"].filter((c) => c !== right);
  for (let i = 0; i < 4; i++) await call("POST", "/api/admin/login/verify", { challenge_id: ch, code: wrongs[i] });
  r = await call("POST", "/api/admin/login/verify", { challenge_id: ch, code: wrongs[4] });
  ok(r.status === 429, "fifth wrong code locks the challenge");
  r = await call("POST", "/api/admin/login/verify", { challenge_id: ch, code: codeIn(last("admin@huniaja.com")) });
  ok(r.status === 400, "even the right code fails after the lock");

  r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia123" });
  ch = r.body.challenge_id;
  cols.admin_login_challenges.docs.find((x) => x.id === ch).expires_at = new Date(Date.now() - 1000).toISOString();
  r = await call("POST", "/api/admin/login/verify", { challenge_id: ch, code: codeIn(last("admin@huniaja.com")) });
  ok(r.status === 400 && /tidak berlaku/.test(r.body.detail), "expired code refused");

  // Email bermasalah: login ditolak dengan petunjuk, tidak ada sesi; perangkat yang diingat tetap bisa.
  mail.down = true;
  const sessBefore = cols.admin_sessions.docs.length;
  r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia123" });
  ok(r.status === 503 && /ADMIN_LOGIN_CODE=off/.test(r.body.detail) && cols.admin_sessions.docs.length === sessBefore, "email failure: clear message, no session");
  ok(!cols.admin_login_challenges.docs.some((x) => !x.used_at), "a code that could not be sent is not left open");
  r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia123", device_token: device });
  ok(r.status === 200 && r.body.token, "remembered device still signs in while email is down");
  process.env.ADMIN_LOGIN_CODE = "off";
  r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia123" });
  ok(r.status === 200 && r.body.token, "ADMIN_LOGIN_CODE=off: emergency sign-in by the hosting owner");
  r = await call("GET", "/api/admin/login-security", null, SA);
  ok(r.body.admin_login_code === "dimatikan" && r.body.warnings.length === 1, "admin sees a warning while the code step is off");
  delete process.env.ADMIN_LOGIN_CODE;
  mail.down = false;
  r = await call("GET", "/api/admin/login-security", null, SA);
  ok(r.body.email_ready === true && r.body.admin_login_code === "aktif" && r.body.warnings.length === 0, "no warning when email and code are active");
  r = await call("GET", "/api/admin/system-health", null, SA);
  const integ = (r.body.integrations || []).map((x) => x.key);
  ok(integ.includes("email") && integ.includes("email_verification") && integ.includes("admin_login_code"), "system health lists email, verification and admin code");

  // Ganti password admin: perangkat yang diingat dilupakan.
  ok((await call("PUT", "/api/admin/me/password", { current_password: "rahasia123", new_password: "rahasia456" }, SA)).status === 200, "admin changes password");
  r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia456", device_token: device });
  ok(r.body.code_required === true, "after a password change the device needs a code again");
  r = await call("POST", "/api/admin/login/verify", { challenge_id: r.body.challenge_id, code: codeIn(last("admin@huniaja.com")) });
  const SA2 = { Authorization: "Bearer " + r.body.token };
  ok(r.status === 200 && !r.body.device_token, "no device remembered unless asked");

  // --- verifikasi email ------------------------------------------------------------------
  const reg = (b) => call("POST", "/api/auth/register", { password: "rahasia123", consent: true, phone: "081234567890", ...b });
  r = await reg({ name: "Budi Pembeli", email: "budi@ex.com" });
  ok(r.status === 200 && r.body.verify_email === "sent" && r.body.user.email_verified === false, "sign-up sends a verification link");
  const BUY = cookieOf(r);
  const buyId = r.body.user.user_id;
  m = last("budi@ex.com");
  const vt1 = tokenIn(m, "/verifikasi-email");
  ok(vt1.length > 30 && /24 jam/.test(m.text), "link to /verifikasi-email, valid 24 hours");
  ok(!JSON.stringify(cols.auth_tokens.docs).includes(vt1), "verification token stored only as a hash");
  r = await call("POST", "/api/tx", { unit_id: "x" }, BUY);
  ok(r.status === 403 && /Verifikasi email/.test(r.body.detail), "unverified buyer cannot book");
  ok((await call("GET", "/api/projects")).status === 200 && (await call("GET", "/api/user/favorites", null, BUY)).status === 200, "browsing still works before verification");
  r = await call("POST", "/api/auth/email/send-verification", null, BUY);
  ok(r.status === 200 && r.body.status === "sent", "resend works");
  const vt2 = tokenIn(last("budi@ex.com"), "/verifikasi-email");
  ok((await call("POST", "/api/auth/email/verify", { token: vt1 })).status === 400, "older link stops working after a resend");
  await call("POST", "/api/auth/email/send-verification", null, BUY);
  await call("POST", "/api/auth/email/send-verification", null, BUY);
  ok((await call("POST", "/api/auth/email/send-verification", null, BUY)).status === 429, "resend is rate limited (3 per hour)");
  const vt4 = tokenIn(last("budi@ex.com"), "/verifikasi-email");
  ok(vt4 !== vt2, "each resend makes a new link");
  cols.auth_tokens.docs.find((x) => x.kind === "verify_email" && x.user_id === buyId && !x.used_at).expires_at = new Date(Date.now() - 1000).toISOString();
  ok((await call("POST", "/api/auth/email/verify", { token: vt4 })).status === 400, "expired link refused");
  cols.auth_tokens.docs.find((x) => x.kind === "verify_email" && x.user_id === buyId && !x.used_at).expires_at = new Date(Date.now() + 3600e3).toISOString();
  r = await call("POST", "/api/auth/email/verify", { token: vt4 });
  ok(r.status === 200 && r.body.email === "budi@ex.com", "valid link verifies the email");
  ok((await call("POST", "/api/auth/email/verify", { token: vt4 })).status === 400, "link works once");
  ok((await call("GET", "/api/auth/me", null, BUY)).body.email_verified === true, "profile shows verified");
  r = await call("POST", "/api/tx", { unit_id: "x" }, BUY);
  ok(r.status === 404, "verified buyer passes the gate (unit not found is the next check)");
  r = await call("POST", "/api/auth/email/send-verification", null, BUY);
  ok(r.status === 200 && r.body.already === true, "verified account: nothing to resend");

  // Akun lama (sebelum fitur ini): tidak dikunci, hanya ditandai belum terverifikasi.
  cols.users.docs.push({ _id: 1, user_id: "user_lama01", email: "lama@ex.com", name: "Akun Lama", role: "buyer", status: "active", password_hash: "h:lamalama1", created_at: "2026-11-01T00:00:00Z" });
  r = await call("POST", "/api/auth/login", { email: "lama@ex.com", password: "lamalama1" });
  const OLD = cookieOf(r);
  ok(r.status === 200 && r.body.user.email_verified === false, "old account signs in, marked unverified");
  ok((await call("GET", "/api/user/favorites", null, OLD)).status === 200, "old account is not locked");

  // Mitra dan developer: admin tidak bisa menyetujui sebelum email diverifikasi.
  r = await reg({ name: "Mira Mitra", email: "mira@ex.com", role: "agent" });
  const agtId = r.body.user.user_id;
  r = await call("PATCH", `/api/admin/users/${agtId}/verify`, { status: "active" }, SA2);
  ok(r.status === 409 && /belum diverifikasi/.test(r.body.detail), "unverified partner cannot be approved");
  await call("POST", "/api/auth/email/verify", { token: tokenIn(last("mira@ex.com"), "/verifikasi-email") });
  ok((await call("PATCH", `/api/admin/users/${agtId}/verify`, { status: "active" }, SA2)).status === 200, "verified partner can be approved");
  ok((await call("PATCH", `/api/admin/users/${agtId}/verify`, { status: "rejected", reason: "uji" }, SA2)).status === 200, "rejecting needs no verification");

  r = await reg({ name: "Dewi Dev", email: "dev@ex.com", role: "developer", company_name: "PT Griya Uji", nib: "1234567890123", address: "Jl. Uji 1, Depok" });
  const DEV = cookieOf(r);
  const devId = r.body.user.user_id;
  ok((await call("PATCH", `/api/admin/users/${devId}/verify`, { status: "active" }, SA2)).status === 409, "unverified developer cannot be approved");
  await call("POST", "/api/auth/email/verify", { token: tokenIn(last("dev@ex.com"), "/verifikasi-email") });
  ok((await call("PATCH", `/api/admin/users/${devId}/verify`, { status: "active" }, SA2)).status === 200, "verified developer approved");
  const img = new FormData();
  img.append("file", new Blob([Buffer.from([0x89, 0x50])], { type: "image/png" }), "foto.png");
  const photo = (await call("POST", "/api/me/upload-image", img, DEV)).body.url;
  const p = (await call("POST", "/api/dev/projects", { name: "Griya Uji", location: "Limo, Depok", city: "Depok", category: "rumah", legal: "SHM", images: [photo] }, DEV)).body;
  await call("POST", `/api/dev/projects/${p.id}/units`, { units: [{ code: "A1", price: 900000000 }] }, DEV);
  await call("PUT", `/api/dev/projects/${p.id}`, { status: "published" }, DEV);
  // Simulasikan developer lama yang emailnya belum diverifikasi.
  cols.users.docs.find((x) => x.user_id === devId).email_verified = false;
  r = await call("PATCH", `/api/admin/projects/${p.id}/verify`, { verification: "verified" }, SA2);
  ok(r.status === 409 && /belum diverifikasi/.test(r.body.detail), "project of an unverified developer does not go live");
  cols.users.docs.find((x) => x.user_id === devId).email_verified = true;
  ok((await call("PATCH", `/api/admin/projects/${p.id}/verify`, { verification: "verified" }, SA2)).status === 200, "project goes live once the developer is verified");

  // --- lupa password ---------------------------------------------------------------------
  let sentBefore = mail.sent.length;
  r = await call("POST", "/api/auth/password/forgot", { email: "budi@ex.com" });
  const r2 = await call("POST", "/api/auth/password/forgot", { email: "tidak-ada@ex.com" });
  ok(r.status === 200 && r2.status === 200 && r.body.message === r2.body.message, "same answer for known and unknown email");
  await wait();
  ok(mail.sent.length === sentBefore + 1 && last("budi@ex.com").subject === "Atur ulang password Huniaja", "only the registered email gets a link");
  m = last("budi@ex.com");
  const rt1 = tokenIn(m, "/reset-password");
  ok(rt1.length > 30 && /60 menit/.test(m.text), "reset link valid 60 minutes");
  ok((await call("POST", "/api/auth/password/forgot", { email: "bukan-email" })).status === 400, "invalid email format refused");
  await call("POST", "/api/auth/password/forgot", { email: "budi@ex.com" });
  await call("POST", "/api/auth/password/forgot", { email: "budi@ex.com" });
  await wait();
  sentBefore = mail.sent.length;
  r = await call("POST", "/api/auth/password/forgot", { email: "budi@ex.com" });
  await wait();
  ok(r.status === 200 && mail.sent.length === sentBefore, "4th request in an hour: same answer, no email");
  const rt = tokenIn(last("budi@ex.com"), "/reset-password");
  ok((await call("POST", "/api/auth/password/reset", { token: rt1, password: "barubaru1" })).status === 400, "older reset link stops working after a new request");
  ok((await call("POST", "/api/auth/password/reset", { token: rt, password: "pendek" })).status === 400, "short password refused");
  const other = await call("POST", "/api/auth/login", { email: "budi@ex.com", password: "rahasia123" });
  ok(other.status === 200, "second device signed in");
  r = await call("POST", "/api/auth/password/reset", { token: rt, password: "barubaru1" });
  ok(r.status === 200 && /berhasil/.test(r.body.message), "password reset");
  ok((await call("GET", "/api/auth/me", null, BUY)).status === 401 && (await call("GET", "/api/auth/me", null, cookieOf(other))).status === 401, "all old sessions signed out");
  ok((await call("POST", "/api/auth/password/reset", { token: rt, password: "lagilagi1" })).status === 400, "reset link works once");
  ok((await call("POST", "/api/auth/login", { email: "budi@ex.com", password: "rahasia123" })).status === 401, "old password no longer works");
  ok((await call("POST", "/api/auth/login", { email: "budi@ex.com", password: "barubaru1" })).status === 200, "new password works");
  await call("POST", "/api/auth/password/forgot", { email: "lama@ex.com" });
  await wait();
  const rtOld = tokenIn(last("lama@ex.com"), "/reset-password");
  cols.auth_tokens.docs.find((x) => x.kind === "password_reset" && x.user_id === "user_lama01" && !x.used_at).expires_at = new Date(Date.now() - 1000).toISOString();
  ok((await call("POST", "/api/auth/password/reset", { token: rtOld, password: "barubaru1" })).status === 400, "expired reset link refused");
  ok(cols.audit_logs.docs.some((x) => x.action === "user.password_reset"), "reset is audited");
  A.server.close();

  // ======================= email belum aktif: tidak ada yang terkunci =======================
  const B = await start(baseConfig());
  mail.sent.length = 0;
  r = await B.call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia123" });
  ok(r.status === 200 && r.body.token && !r.body.code_required, "email off: admin signs in without a code");
  const SB = { Authorization: "Bearer " + r.body.token };
  ok(B.cols.audit_logs.docs.some((x) => x.action === "admin.login" && JSON.stringify(x).includes('"second_step":"email_off"')), "audit notes the skipped code");
  r = await B.call("GET", "/api/admin/login-security", null, SB);
  ok(r.body.email_ready === false && r.body.warnings.length === 1 && /belum aktif/.test(r.body.warnings[0]), "admin warned that email is off");
  r = await B.call("POST", "/api/auth/register", { name: "Sari", email: "sari@ex.com", password: "rahasia123", consent: true, phone: "081234567890" });
  ok(r.status === 200 && r.body.verify_email === "disabled" && r.body.user.email_verified === false, "email off: sign-up works, no link sent");
  const SARI = cookieOf(r);
  r = await B.call("POST", "/api/tx", { unit_id: "x" }, SARI);
  ok(r.status === 404, "email off: booking not blocked by verification");
  ok((await B.call("POST", "/api/auth/email/send-verification", null, SARI)).status === 409, "email off: resend explains email is not active");
  r = await B.call("POST", "/api/auth/register", { name: "Agus", email: "agus@ex.com", password: "rahasia123", consent: true, phone: "081234567890", role: "agent" });
  ok((await B.call("PATCH", `/api/admin/users/${r.body.user.user_id}/verify`, { status: "active" }, SB)).status === 200, "email off: partner approval not blocked");
  r = await B.call("POST", "/api/auth/password/forgot", { email: "sari@ex.com" });
  ok(r.status === 200 && mail.sent.length === 0, "email off: forgot gives the same answer, sends nothing");
  B.server.close();

  console.log(`OK — ${n} login security checks passed`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
