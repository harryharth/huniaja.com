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
    if ("$ne" in cond) return Array.isArray(v) ? !v.includes(cond.$ne) : v !== cond.$ne;
    if ("$in" in cond) return cond.$in.includes(v);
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
    async deleteMany(q) { for (let i = docs.length - 1; i >= 0; i--) if (matches(docs[i], q)) docs.splice(i, 1); return {}; },
    async countDocuments(q) { return docs.filter((d) => matches(d, q)).length; },
  };
}
const cols = {};
const db = { collection: (n) => (cols[n] = cols[n] || collection()) };

// ---- run ---------------------------------------------------------------------
const hashPassword = async (pw) => "h:" + pw;
const checkPassword = async (pw, h) => h === "h:" + pw;
const config = { adminEmail: "admin@huniaja.com", adminPassword: "rahasia123", corsOrigins: ["https://huniajacom.vercel.app"] };
const fakeFetch = async () => ({ ok: true, json: async () => [{ slug: "a-1", title: "Artikel 1", excerpt: "x", tags: ["KPR"] }] });

(async () => {
  await seed(db, { hashPassword, checkPassword, config, fetchImpl: fakeFetch });
  const server = http.createServer(createApp({ db, hashPassword, checkPassword, config })).listen(0);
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

  server.close();
  console.log(`OK â€” ${n} checks passed`);
})().catch((e) => {
  console.error("FAILED:", e);
  process.exit(1);
});
