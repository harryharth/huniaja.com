"use strict";
// Tes lokal inquiry investor tanpa database dan tanpa npm install: node test_inquiry.js
const assert = require("assert");
const { register } = require("./inquiry");

class HttpError extends Error {
  constructor(status, detail) {
    super(detail);
    this.status = status;
  }
}

function setup({ ops } = {}) {
  const routes = {};
  const docs = [];
  const counts = new Map();
  const sent = [];
  const h = {
    route: (m, p, fn) => (routes[m + " " + p] = fn),
    col: () => ({
      insertOne: async (d) => docs.push(d),
      updateOne: async (q, u) => Object.assign(docs.find((d) => d.id === q.id), u.$set),
    }),
    HttpError,
    readJson: async (req) => req.body,
    limiter: {
      hit: (key, max) => {
        const n = (counts.get(key) || 0) + 1;
        counts.set(key, n);
        if (n > max) throw new HttpError(429, "Terlalu banyak");
      },
    },
    ipOf: (req) => req.ip || "1.1.1.1",
    util: { uuid: (() => { let i = 0; return () => "id" + ++i; })(), nowIso: () => "2026-12-24T00:00:00Z", str: (v, d = "") => (v === undefined || v === null ? d : String(v)) },
    ops:
      ops === undefined
        ? { sendDirect: async (m) => (sent.push(m), "sent") }
        : ops,
  };
  register(h);
  const call = async (m, p, body, ip) => {
    try {
      return { status: 200, body: await routes[m + " " + p]({ req: { body, ip } }) };
    } catch (e) {
      return { status: e.status || 500, body: e.message };
    }
  };
  return { call, docs, sent };
}

const good = {
  name: "Rina Wijaya",
  company: "PT Contoh Modal",
  email: "Rina@Contoh.co.id",
  investor_type: "Venture capital",
  country: "Indonesia",
  whatsapp: "+62 812-3456-7890",
  range: "Rp1–5 miliar",
  plan: "Ingin diskusi pendanaan tahap awal untuk ekspansi kota baru.",
  consent: true,
};

(async () => {
  let t = setup();
  let r = await t.call("GET", "/api/investor-inquiry");
  assert.strictEqual(r.body.enabled, true, "status aktif");
  assert.ok(r.body.investor_types.includes("Venture capital"));

  r = await t.call("POST", "/api/investor-inquiry", good);
  assert.deepStrictEqual(r, { status: 200, body: { ok: true } }, "simpan inquiry");
  assert.strictEqual(t.docs.length, 1);
  const d = t.docs[0];
  assert.strictEqual(d.type, "investor");
  assert.strictEqual(d.status, "new");
  assert.strictEqual(d.payload.email, "rina@contoh.co.id", "email huruf kecil");
  assert.strictEqual(d.notify_email, "sent");
  assert.strictEqual(t.sent.length, 1);
  assert.strictEqual(t.sent[0].to, "halo@huniaja.com");
  assert.ok(t.sent[0].body.includes("PT Contoh Modal"));

  // honeypot: ok tanpa simpan dan tanpa email
  r = await t.call("POST", "/api/investor-inquiry", { ...good, _hp: "http://spam" }, "2.2.2.2");
  assert.strictEqual(r.status, 200);
  assert.strictEqual(t.docs.length, 1, "honeypot tidak disimpan");
  assert.strictEqual(t.sent.length, 1);

  // validasi
  const bad = async (patch, msg) => {
    const x = await setup().call("POST", "/api/investor-inquiry", { ...good, ...patch });
    assert.strictEqual(x.status, 400, msg + " -> " + JSON.stringify(x));
  };
  await bad({ name: "R" }, "nama");
  await bad({ company: "" }, "perusahaan");
  await bad({ email: "bukan-email" }, "email");
  await bad({ investor_type: "Lainnya" }, "tipe di luar daftar");
  await bad({ country: "" }, "negara");
  await bad({ whatsapp: "12ab" }, "wa huruf");
  await bad({ whatsapp: "123" }, "wa pendek");
  await bad({ range: "Rp100 triliun" }, "kisaran di luar daftar");
  await bad({ plan: "pendek" }, "rencana pendek");
  await bad({ consent: false }, "persetujuan");
  await bad({ name: { $gt: "" } }, "objek bukan teks");
  r = await setup().call("POST", "/api/investor-inquiry", { ...good, range: "" });
  assert.strictEqual(r.status, 200, "kisaran opsional");

  // batas laju: 5 per IP per jam, 3 per email per hari
  t = setup();
  for (let i = 0; i < 3; i++) assert.strictEqual((await t.call("POST", "/api/investor-inquiry", good, "9.9.9." + i)).status, 200);
  assert.strictEqual((await t.call("POST", "/api/investor-inquiry", good, "9.9.9.9")).status, 429, "batas per email");
  t = setup();
  for (let i = 0; i < 5; i++) await t.call("POST", "/api/investor-inquiry", { ...good, email: `a${i}@contoh.id` }, "8.8.8.8");
  assert.strictEqual((await t.call("POST", "/api/investor-inquiry", { ...good, email: "z@contoh.id" }, "8.8.8.8")).status, 429, "batas per IP");

  // email belum aktif / gagal: tetap tersimpan
  t = setup({ ops: null });
  assert.strictEqual((await t.call("POST", "/api/investor-inquiry", good)).status, 200);
  assert.strictEqual(t.docs[0].notify_email, "disabled");
  t = setup({ ops: { sendDirect: async () => { throw new Error("down"); } } });
  assert.strictEqual((await t.call("POST", "/api/investor-inquiry", good)).status, 200);
  assert.strictEqual(t.docs[0].notify_email, "failed");

  console.log("test_inquiry: semua lulus");
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
