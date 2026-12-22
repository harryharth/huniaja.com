/* Tests for Pilar 3: developer partnership agreements / PKS (api/partners.js).
 * Run: node test_partners.js   (no npm install needed; same in-memory database as test.js) */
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
const config = { adminEmail: "admin@huniaja.com", adminPassword: "rahasia123", corsOrigins: ["https://huniajacom.vercel.app"], noTimers: true };
config.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
process.env.DOC_ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64");

const PDF = Buffer.from("%PDF-1.4\n%uji\n", "latin1");
const fileForm = (buf = PDF, type = "application/pdf", name = "pks-ttd.pdf") => {
  const f = new FormData();
  f.append("file", new Blob([buf], { type }), name);
  return f;
};

(async () => {
  await seed(db, { hashPassword, checkPassword, config, fetchImpl: async () => ({ ok: true, json: async () => [] }) });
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
  const cookieOf = (res) => ({ Cookie: res.headers.get("set-cookie").split(";")[0] });
  const reg = (b) => call("POST", "/api/auth/register", { password: "rahasia123", consent: true, phone: "081234567890", ...b });

  let r = await call("POST", "/api/admin/login", { email: "admin@huniaja.com", password: "rahasia123" });
  const SA = { Authorization: "Bearer " + r.body.token };

  // --- accounts and a project ------------------------------------------------------
  r = await reg({ name: "Dewi Dev", email: "dev@ex.com", role: "developer", company_name: "PT Griya Uji", nib: "1234567890123", address: "Jl. Uji 1, Depok" });
  const DEV = cookieOf(r);
  const devId = r.body.user.user_id;
  r = await reg({ name: "Dodi Dev", email: "dev2@ex.com", role: "developer", company_name: "PT Lain" });
  const DEV2 = cookieOf(r);
  const dev2Id = r.body.user.user_id;
  r = await reg({ name: "Pembeli", email: "beli@ex.com" });
  const BUY = cookieOf(r);
  for (const id of [devId, dev2Id]) await call("PATCH", `/api/admin/users/${id}/verify`, { status: "active" }, SA);

  const img = new FormData();
  img.append("file", new Blob([Buffer.from([0x89, 0x50])], { type: "image/png" }), "foto.png");
  const photo = (await call("POST", "/api/me/upload-image", img, DEV)).body.url;
  const newProject = async (name, who = DEV) => {
    const p = (await call("POST", "/api/dev/projects", { name, location: "Limo, Depok", city: "Depok", category: "rumah", legal: "SHM", images: [photo] }, who)).body;
    await call("POST", `/api/dev/projects/${p.id}/units`, { units: [{ code: "A1", price: 900000000 }] }, who);
    await call("PUT", `/api/dev/projects/${p.id}`, { status: "published" }, who);
    return p.id;
  };
  const prjA = await newProject("Griya Uji A");
  const prjB = await newProject("Griya Uji B");

  // --- before a template is published nothing changes ---------------------------
  r = await call("GET", "/api/dev/partner-agreements", null, DEV);
  ok(r.status === 200 && r.body.required === false && r.body.active === null, "no requirement before a template is published");
  r = await call("GET", "/api/dev/projects", null, DEV);
  ok(!r.body[0].publish_check.some((c) => c.key === "partner"), "publish checklist has no PKS row yet");
  ok((await call("PATCH", `/api/admin/projects/${prjA}/verify`, { verification: "verified" }, SA)).status === 200, "project verifies as before (old flow intact)");

  // --- access control -----------------------------------------------------------
  ok((await call("GET", "/api/admin/partner-templates", null, DEV)).status === 401, "developer cannot open template admin");
  ok((await call("GET", "/api/dev/partner-agreements", null, BUY)).status === 403, "buyer has no PKS page");
  ok((await call("GET", "/api/dev/partner-agreements")).status === 401, "PKS page needs login");
  ok((await call("POST", "/api/admin/partner-agreements", { developer_id: devId, sale_pct: 3 }, SA)).status === 409, "agreement needs a published template");

  // --- template -------------------------------------------------------------------
  r = await call("GET", "/api/admin/partner-templates", null, SA);
  ok(r.status === 200 && r.body.items.length === 0 && r.body.default.body.includes("{{komisi_jual}}") && r.body.placeholders.some((p) => p.key === "sengketa" && p.required), "default draft text and placeholder list");
  ok(!/perantara properti berizin|berizin/i.test(r.body.default.body), "default text does not claim a brokerage licence");
  r = await call("POST", "/api/admin/partner-templates", {}, SA);
  ok(r.status === 200 && r.body.status === "draft" && r.body.party.name === "PT Woodoo Kreatif Digital", "draft from the default text");
  const tpl = r.body.id;
  r = await call("POST", `/api/admin/partner-templates/${tpl}/publish`, null, SA);
  ok(r.status === 422 && /identitas Huniaja/.test(r.body.detail), "publish needs Huniaja signer and address");
  r = await call("PUT", `/api/admin/partner-templates/${tpl}`, { body: "Perjanjian singkat tanpa pasal wajib. ".repeat(10) }, SA);
  ok(r.status === 200, "draft editable");
  r = await call("PUT", `/api/admin/partner-templates/${tpl}`, { party: { address: "Kab. Bogor, Jawa Barat", representative: "Penanda Tangan Uji" } }, SA);
  r = await call("POST", `/api/admin/partner-templates/${tpl}/publish`, null, SA);
  ok(r.status === 422 && /objek properti/.test(r.body.detail) && /penyelesaian sengketa/.test(r.body.detail), "publish refuses a template missing the legal minimum");
  const def = (await call("GET", "/api/admin/partner-templates", null, SA)).body.default;
  await call("PUT", `/api/admin/partner-templates/${tpl}`, { body: def.body }, SA);
  r = await call("POST", `/api/admin/partner-templates/${tpl}/publish`, null, SA);
  ok(r.status === 200 && r.body.status === "published" && r.body.version === 1 && /^[0-9a-f]{64}$/.test(r.body.body_hash), "template published as version 1");
  ok((await call("PUT", `/api/admin/partner-templates/${tpl}`, { title: "Ubah" }, SA)).status === 409, "published template is frozen");
  ok((await call("DELETE", `/api/admin/partner-templates/${tpl}`, null, SA)).status === 409, "published template is not deleted");

  // --- the requirement is now live -----------------------------------------------
  r = await call("GET", "/api/dev/partner-agreements", null, DEV);
  ok(r.body.required === true && r.body.active === null && r.body.items.length === 0, "developer sees PKS is required");
  r = await call("PATCH", `/api/admin/projects/${prjB}/verify`, { verification: "verified" }, SA);
  ok(r.status === 422 && /perjanjian kerja sama/.test(r.body.detail), "project without PKS cannot be verified");
  r = await call("GET", "/api/admin/projects", null, SA);
  ok(r.body.find((p) => p.id === prjB).publish_check.find((c) => c.key === "partner").ok === false, "admin checklist shows the missing PKS");
  ok((await call("GET", "/api/projects/" + prjA)).status === 200, "already verified project stays online");

  r = await call("POST", "/api/dev/partner-agreements/request", { note: "Mohon PKS untuk dua proyek" }, DEV);
  ok(r.status === 200 && r.body.requested_at, "developer requests a PKS");
  r = await call("GET", "/api/admin/partner-agreements", null, SA);
  ok(r.body.developers.find((d) => d.user_id === devId).requested_at && r.body.template.version === 1, "admin sees the request");

  // --- commission limits (Permendag 33/2025) --------------------------------------
  const mk = (b) => call("POST", "/api/admin/partner-agreements", { developer_id: devId, ...b }, SA);
  ok((await mk({ sale_pct: 1.5 })).status === 400, "sale commission below 2% refused");
  ok((await mk({ sale_pct: 6 })).status === 400, "sale commission above 5% refused");
  ok((await mk({ sale_pct: 3, rent_pct: 4 })).status === 400, "rent commission below 5% refused");
  ok((await mk({ sale_pct: 3, rent_pct: 9 })).status === 400, "rent commission above 8% refused");
  ok((await mk({ sale_pct: 3, ppn_pct: 10 })).status === 400, "odd PPN rate refused");
  ok((await mk({ sale_pct: 3, scope: "projects", project_ids: [] })).status === 400, "project scope needs projects");
  const otherPrj = await newProject("Proyek Orang Lain", DEV2);
  ok((await mk({ sale_pct: 3, scope: "projects", project_ids: [otherPrj] })).status === 400, "cannot include another developer's project");
  ok((await call("POST", "/api/admin/partner-agreements", { developer_id: "nope", sale_pct: 3 }, SA)).status === 404, "unknown developer");

  r = await mk({ sale_pct: 2.5, rent_pct: 0, trigger: "akad", pay_days: 14, ppn_pct: 11, pph_pct: 2, term_months: 12, scope: "projects", project_ids: [prjB] });
  ok(r.status === 200 && r.body.status === "draft" && /^PKS-HJ-\d{6}-[0-9A-F]{6}$/.test(r.body.code), "draft agreement created");
  const ag1 = r.body.id;
  const ex = r.body.example;
  ok(ex.base === 25000000 && ex.ppn === 2750000 && ex.pph === 500000 && ex.developer_transfers === 27250000, "commission breakdown with PPN and PPh 23");

  // Developer cannot see an un-sent draft.
  ok((await call("GET", "/api/dev/partner-agreements", null, DEV)).body.items.length === 0, "draft hidden from developer");
  ok((await call("GET", `/api/partner-agreements/${ag1}/print`, null, DEV)).status === 404, "draft print hidden from developer");
  r = await call("GET", `/api/partner-agreements/${ag1}/print`, null, SA);
  ok(r.status === 200 && /DRAF/.test(r.body.toString()) && /Griya Uji B/.test(r.body.toString()), "admin previews the draft");

  // --- offer → request changes → revise → offer → accept ---------------------------
  r = await call("POST", `/api/admin/partner-agreements/${ag1}/offer`, null, SA);
  ok(r.status === 200 && r.body.status === "offered" && /^[0-9a-f]{64}$/.test(r.body.text_hash), "offered with a locked text hash");
  const text = r.body.rendered;
  ok(text.includes("PT Griya Uji") && text.includes("1234567890123") && text.includes("2,5%") && text.includes("Griya Uji B") && !text.includes("Griya Uji A"), "text holds parties, commission and the object");
  ok(text.includes("PPh Pasal 23") && text.includes("PPN 11%") && text.includes("Rp 27.250.000") && text.includes("Pengadilan Negeri") && !/\{\{\w+\}\}/.test(text.replace(/\{\{developer_(wakil|jabatan)\}\}/g, "")), "text holds tax breakdown, example and dispute clause");
  ok((await call("GET", "/api/notifications", null, DEV)).body.items.some((x) => /menunggu persetujuan/.test(x.title)), "developer notified of the offer");

  ok((await call("POST", `/api/dev/partner-agreements/${ag1}/request-changes`, { note: "x" }, DEV)).status === 400, "change request needs a note");
  ok((await call("POST", `/api/dev/partner-agreements/${ag1}/accept`, { signer_name: "Dewi", signer_title: "Direktur", agree: true, authorized: true, text_hash: "abc" }, DEV2)).status === 404, "other developer cannot accept");
  r = await call("POST", `/api/dev/partner-agreements/${ag1}/request-changes`, { note: "Mohon tempo bayar 30 hari" }, DEV);
  ok(r.status === 200 && r.body.status === "changes_requested", "developer asks for changes");
  ok((await call("POST", `/api/dev/partner-agreements/${ag1}/accept`, { signer_name: "Dewi", signer_title: "Direktur", agree: true, authorized: true, text_hash: r.body.text_hash }, DEV)).status === 409, "cannot accept while changes are requested");
  r = await call("PUT", `/api/admin/partner-agreements/${ag1}`, { pay_days: 30 }, SA);
  ok(r.status === 200 && r.body.status === "draft" && r.body.terms.pay_days === 30 && r.body.terms.sale_pct === 2.5, "admin revises; other terms kept");
  ok((await call("GET", "/api/dev/partner-agreements", null, DEV)).body.items[0].state_label === "Sedang direvisi Huniaja", "developer sees it is being revised");
  r = await call("POST", `/api/admin/partner-agreements/${ag1}/offer`, null, SA);
  const hash = r.body.text_hash;
  ok(r.body.rendered.includes("30 hari kalender"), "new offer holds the revised term");

  const acc = (b, who = DEV) => call("POST", `/api/dev/partner-agreements/${ag1}/accept`, { signer_name: "Dewi Lestari", signer_title: "Direktur Utama", agree: true, authorized: true, text_hash: hash, ...b }, who);
  ok((await acc({ signer_name: "" })).status === 400, "signer name required");
  ok((await acc({ authorized: false })).status === 400, "authority statement required");
  ok((await acc({ text_hash: "0".repeat(64) })).status === 409, "accepting a different text is refused");
  r = await acc({});
  ok(r.status === 200 && r.body.state === "accepted" && r.body.active && r.body.acceptance.email === "dev@ex.com" && r.body.effective_until > r.body.effective_from, "developer accepts; acceptance recorded");
  ok(r.body.rendered.includes("Dewi Lestari selaku Direktur Utama") && r.body.offered_hash === hash, "final text names the signer and keeps the offered hash");
  ok((await acc({})).status === 409, "cannot accept twice");

  // --- gate per project scope -------------------------------------------------------
  ok((await call("PATCH", `/api/admin/projects/${prjB}/verify`, { verification: "verified" }, SA)).status === 200, "covered project can now be verified");
  const prjC = await newProject("Griya Uji C");
  r = await call("PATCH", `/api/admin/projects/${prjC}/verify`, { verification: "verified" }, SA);
  ok(r.status === 422, "project outside the PKS scope still blocked");

  // --- print + signed scan --------------------------------------------------------
  r = await call("GET", `/api/partner-agreements/${ag1}/print`, null, DEV);
  const html = r.body.toString();
  const finalHash = cols.partner_agreements.docs.find((x) => x.id === ag1).text_hash;
  ok(r.status === 200 && /Persetujuan elektronik/.test(html) && html.includes(finalHash) && !!r.headers.get("content-security-policy"), "printable copy with acceptance block and hash");
  ok((await call("GET", `/api/partner-agreements/${ag1}/print`, null, DEV2)).status === 404, "other developer cannot read it");
  ok((await call("POST", `/api/partner-agreements/${ag1}/scan`, fileForm(Buffer.from("bukan pdf"), "application/pdf"), DEV)).status === 400, "fake PDF refused");
  r = await call("POST", `/api/partner-agreements/${ag1}/scan`, fileForm(), DEV);
  ok(r.status === 200 && r.body.has_scan && !("scan_path" in r.body && r.body.scan_path), "signed scan uploaded");
  r = await call("GET", `/api/partner-agreements/${ag1}/scan`, null, SA);
  ok(r.status === 200 && r.body.slice(0, 4).toString() === "%PDF", "admin downloads the scan (decrypted)");
  const blob = cols.private_blobs.docs.find((b) => b.path && b.path.startsWith("private/pks/"));
  ok(blob && blob.enc === "aes-256-gcm", "scan stored encrypted");

  // --- second agreement for all projects supersedes the first ----------------------
  r = await mk({ sale_pct: 3, rent_pct: 6, scope: "all" });
  const ag2 = r.body.id;
  r = await call("POST", `/api/admin/partner-agreements/${ag2}/offer`, null, SA);
  ok(r.body.rendered.includes("Seluruh proyek PIHAK KEDUA") && r.body.rendered.includes("6%"), "all-projects scope and rent rate in text");
  r = await call("POST", `/api/dev/partner-agreements/${ag2}/accept`, { signer_name: "Dewi Lestari", signer_title: "Direktur Utama", agree: true, authorized: true, text_hash: r.body.text_hash }, DEV);
  ok(r.status === 200, "second agreement accepted");
  r = await call("GET", "/api/dev/partner-agreements", null, DEV);
  ok(r.body.active.id === ag2 && r.body.items.find((x) => x.id === ag1).state === "superseded", "old PKS superseded by the new one");
  ok((await call("PATCH", `/api/admin/projects/${prjC}/verify`, { verification: "verified" }, SA)).status === 200, "all-projects PKS covers a new project");

  // --- expiry and termination ------------------------------------------------------
  const stored = cols.partner_agreements.docs.find((x) => x.id === ag2);
  stored.effective_until = new Date(Date.now() - 1000).toISOString();
  r = await call("GET", "/api/dev/partner-agreements", null, DEV);
  ok(r.body.active === null && r.body.items.find((x) => x.id === ag2).state === "expired", "past end date reads as expired");
  await call("PATCH", `/api/admin/projects/${prjC}/verify`, { verification: "pending" }, SA);
  ok((await call("PATCH", `/api/admin/projects/${prjC}/verify`, { verification: "verified" }, SA)).status === 422, "expired PKS blocks verification again");
  stored.effective_until = new Date(Date.now() + 86400000).toISOString();
  ok((await call("POST", `/api/admin/partner-agreements/${ag2}/terminate`, {}, SA)).status === 400, "termination needs a reason");
  r = await call("POST", `/api/admin/partner-agreements/${ag2}/terminate`, { reason: "Uji pengakhiran" }, SA);
  ok(r.status === 200 && r.body.state === "terminated", "admin terminates");
  ok((await call("POST", `/api/admin/partner-agreements/${ag2}/cancel`, { reason: "x" }, SA)).status === 409, "terminated PKS cannot be cancelled");

  // --- audit trail ------------------------------------------------------------------
  const acts = cols.audit_logs ? cols.audit_logs.docs.map((x) => x.action) : [];
  ok(["partner_template.published", "partner_agreement.offered", "partner_agreement.accepted", "partner_agreement.superseded", "partner_agreement.terminated"].every((a) => acts.includes(a)), "every step is in the audit log");

  // --- deleting the developer removes its agreements and scans ----------------------
  // (Deletion is blocked while projects exist; remove them first like the admin would.)
  for (const p of cols.projects.docs.filter((x) => x.developer_id === devId)) p.developer_id = "gone";
  await call("DELETE", `/api/admin/users/${devId}`, null, SA);
  ok(!cols.partner_agreements.docs.some((x) => x.developer_id === devId) && !cols.private_blobs.docs.some((b) => b.path && b.path.startsWith("private/pks/")), "developer data purged on delete");

  server.close();
  console.log(`OK — ${n} partnership checks passed`);
  process.exit(0);
})().catch((e) => {
  console.error("FAILED:", e.message);
  console.error(e.stack);
  process.exit(1);
});
