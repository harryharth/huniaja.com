/* Tests for Pilar 6: database backup download (GET /api/admin/backup) and tools/restore-backup.js.
 * Run: node test_backup.js   (no npm install needed; same in-memory database as test.js) */
"use strict";
const http = require("http");
const assert = require("assert");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { createApp, seed } = require("./app");
const restoreTool = require("./tools/restore-backup");

// ---- tiny in-memory Mongo (same behaviour as test.js, plus listCollections) -----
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
const db = {
  collection: (n) => (cols[n] = cols[n] || collection()),
  listCollections: () => ({ toArray: async () => Object.keys(cols).map((name) => ({ name })) }),
};

const hashPassword = async (pw) => "h:" + pw;
const checkPassword = async (pw, h) => h === "h:" + pw;
const MAIL_KEY = "re_test_BACKUPKEY";
const config = {
  adminEmail: "admin@huniaja.com", adminPassword: "rahasia123", corsOrigins: ["https://huniajacom.vercel.app"], noTimers: true,
  email: { apiKey: MAIL_KEY, from: "notifikasi@huniaja.com" },
  fetch: async () => ({ ok: true, status: 200, json: async () => ({ id: "em_1" }) }),
  // Tes ini ditulis sebelum kode login admin dan verifikasi email; alurnya dites di test_authsec.js.
  flags: { loginSecurity: false },
};
const fakeFetch = async () => ({ ok: true, json: async () => [] });

(async () => {
  await seed(db, { hashPassword, checkPassword, config, fetchImpl: fakeFetch });
  const server = http.createServer(createApp({ db, hashPassword, checkPassword, config })).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, p, body, headers = {}) => {
    const r = await fetch(base + p, {
      method,
      headers: { Origin: "https://huniajacom.vercel.app", ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
    });
    const ct = r.headers.get("content-type") || "";
    return { status: r.status, headers: r.headers, body: ct.includes("json") ? await r.json() : Buffer.from(await r.arrayBuffer()) };
  };
  let n = 0;
  const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
  const unzipRows = (buf) => zlib.gunzipSync(buf).toString("utf8").trim().split("\n").map((l) => JSON.parse(l));

  try {
    // Accounts: super admin (seeded), a normal admin, a buyer with a session.
    let r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia123" });
    const SA = { Authorization: "Bearer " + r.body.token };
    ok((await call("POST", "/api/admin/admins", { email: "staf@huniaja.com", password: "stafstaf1", role: "admin", name: "Staf" }, SA)).status === 200, "normal admin created");
    r = await call("POST", "/api/admin/login", { email: "staf@huniaja.com", password: "stafstaf1" });
    const ST = { Authorization: "Bearer " + r.body.token };
    r = await call("POST", "/api/auth/register", { name: "Pembeli Tes", email: "pembeli@huniaja.test", password: "rahasia123", consent: true, phone: "081234567890", role: "buyer" });
    const cookie = (r.headers.get("set-cookie") || "").split(";")[0];
    ok(r.status === 200 && cookie.startsWith("session_token="), "buyer registered with a session");
    const TB = { Cookie: cookie };
    // A private file and a share link with an access token, as real data would have.
    const fileBytes = crypto.randomBytes(300);
    await db.collection("private_blobs").insertOne({ path: "docs/ktp-tes.jpg", data: fileBytes, content_type: "image/jpeg", created_at: new Date("2026-12-22T05:00:00Z") });
    await db.collection("doc_links").insertOne({ id: "dl_1", token: "TOKEN-RAHASIA-123", token_hash: "abc", document_id: "d1", created_at: "2026-12-22" });

    // --- access ---
    ok((await call("GET", "/api/admin/backup", null, ST)).status === 403, "backup is super admin only");
    ok((await call("GET", "/api/admin/backup", null, TB)).status === 401, "backup refuses user sessions");
    ok((await call("GET", "/api/admin/backup", null, {})).status === 401, "backup refuses visitors");

    // --- full backup ---
    const auditBefore = cols.audit_logs.docs.filter((a) => a.action === "admin.backup_downloaded").length;
    r = await call("GET", "/api/admin/backup", null, SA);
    ok(r.status === 200 && r.headers.get("content-type") === "application/gzip" && r.headers.get("cache-control").includes("no-store"), "backup downloads as gzip, never cached");
    ok(/attachment; filename="huniaja-cadangan-\d{8}-\d{4}\.ndjson\.gz"/.test(r.headers.get("content-disposition")) && /Content-Disposition/.test(r.headers.get("access-control-expose-headers")), "backup file name readable by the dashboard");
    const full = r.body;
    const text = zlib.gunzipSync(full).toString("utf8");
    const lines = unzipRows(full);
    const head = lines[0], tail = lines[lines.length - 1], rows = lines.slice(1, -1);
    ok(head.huniaja_backup === 1 && head.created_by === "admin@huniaja.com" && tail.end === true, "backup has a header and an end marker");
    const inFile = (c) => rows.filter((x) => x.c === c).length;
    ok(["users", "admin_users", "audit_logs", "private_blobs", "doc_links"].every((c) => tail.counts[c] === cols[c].docs.length && inFile(c) === tail.counts[c]), "backup holds every document of each collection");
    ok(cols.user_sessions.docs.length > 0 && cols.admin_sessions.docs.length > 0, "sessions exist in the database");
    ok(!head.collections.includes("admin_sessions") && !head.collections.includes("user_sessions") && inFile("admin_sessions") === 0 && inFile("user_sessions") === 0, "backup leaves sessions out");
    ok(!/"(password_hash|session_token|token|token_hash)":/.test(text) && rows.some((x) => x.c === "admin_users" && x.d.email === "staf@huniaja.com"), "backup strips passwords and tokens but keeps the accounts");
    ok(!text.includes("rahasia123") && !text.includes("stafstaf1") && !text.includes("TOKEN-RAHASIA-123") && !text.includes(MAIL_KEY), "no password, token or configured key in the file");
    const blobRow = rows.find((x) => x.c === "private_blobs" && x.d.path === "docs/ktp-tes.jpg");
    // The in-memory database turns dates into text on read (real MongoDB returns Date, written as {$date}).
    const at = blobRow && blobRow.d.created_at;
    ok(blobRow && blobRow.d.data.$binary === fileBytes.toString("base64") && (at === "2026-12-22T05:00:00.000Z" || (at && at.$date === "2026-12-22T05:00:00.000Z")), "file bytes and dates are kept exactly");
    const chain = rows.filter((x) => x.c === "audit_logs" && "prev_hash" in x.d);
    ok(chain.length > 0 && chain.every((x) => "hash" in x.d), "audit chain hashes are kept for a restore");
    ok(cols.audit_logs.docs.filter((a) => a.action === "admin.backup_downloaded").length === auditBefore + 1, "backup download is audit-logged");

    // --- restore tool ---
    const back = restoreTool.fromExt({ ...blobRow.d, created_at: { $date: "2026-12-22T05:00:00.000Z" } });
    ok(Buffer.isBuffer(back.data) && back.data.equals(fileBytes) && back.created_at instanceof Date && back.created_at.toISOString() === "2026-12-22T05:00:00.000Z", "restore tool turns base64 and dates back");
    const tmp = path.join(os.tmpdir(), `huniaja-backup-test-${process.pid}.ndjson.gz`);
    try {
      fs.writeFileSync(tmp, full);
      const checked = await restoreTool.check(tmp);
      ok(checked.counts.users === cols.users.docs.length, "restore tool accepts a whole backup");
      fs.writeFileSync(tmp, full.subarray(0, Math.floor(full.length / 2)));
      let err = "";
      try { await restoreTool.check(tmp); } catch (e) { err = e.message; }
      ok(err, "restore tool rejects a cut-off backup");
    } finally {
      fs.rmSync(tmp, { force: true });
    }

    // --- smaller backup without files, and the hourly limit ---
    r = await call("GET", "/api/admin/backup?files=0", null, SA);
    const small = unzipRows(r.body);
    ok(!small[0].collections.includes("private_blobs") && !small.some((x) => x.c === "private_blobs") && small[small.length - 1].end && small[0].left_out.collections.includes("private_blobs"), "backup without files leaves private_blobs out and says so");
    // Third download: cancelled by the admin half-way. Large random files so the stream has to wait.
    for (let i = 0; i < 40; i++) await db.collection("private_blobs").insertOne({ path: `docs/besar-${i}.pdf`, data: crypto.randomBytes(512 * 1024) });
    const aborted = await new Promise((resolve) => {
      const req = http.get(base + "/api/admin/backup", { headers: SA }, (res) => {
        res.once("data", () => { req.destroy(); resolve(res.statusCode); });
      });
      req.on("error", () => {});
    });
    await new Promise((r) => setTimeout(r, 300));
    ok(aborted === 200 && (await call("GET", "/api/admin/system-health", null, SA)).status === 200, "a cancelled download does not hurt the server");
    r = await call("GET", "/api/admin/backup", null, SA);
    ok(r.status === 429 && /3 kali per jam/.test(r.body.detail), "fourth backup in an hour is refused");
    ok((await call("GET", "/api/admin/system-health", null, SA)).status === 200, "server still healthy after streaming");

    console.log(`OK — ${n} backup checks passed`);
  } catch (e) {
    console.error(`FAILED after ${n} checks:`, e.message);
    process.exitCode = 1;
  } finally {
    server.close();
  }
})();
