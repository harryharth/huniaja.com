/*
 * Pilar 3: Developer Partnership — Perjanjian Kerja Sama (PKS) developer dengan Huniaja.
 *
 * Permendag 33/2025 meminta kerja sama komisi dibuat sebagai perjanjian tertulis yang memuat
 * identitas para pihak, ruang lingkup, objek properti, hak dan kewajiban, nilai komisi serta cara
 * dan jangka waktu pembayarannya, jangka waktu perjanjian, dan penyelesaian sengketa. Komisi jual
 * beli 2-5% dan sewa 5-8% dari nilai transaksi.
 *
 * Alur:
 *   template (admin, ber-versi; hanya satu yang terbit)
 *   perjanjian: draft → offered (teks dikunci + sidik SHA-256) → accepted (developer menyetujui)
 *               offered → changes_requested (developer minta perubahan) → draft lagi saat admin mengubah
 *               draft/offered/changes_requested → cancelled (admin)
 *               accepted → terminated (admin, dengan alasan) | superseded (PKS baru disetujui)
 *               accepted dan lewat masa berlaku → dibaca sebagai "expired"
 * Setelah admin menerbitkan template, proyek developer hanya bisa disetujui tayang kalau
 * developernya punya PKS aktif yang mencakup proyek itu (lihat publishItem, dipakai publishCheck).
 *
 * Catatan isi: Huniaja (PT Woodoo Kreatif Digital) belum punya KBLI 68200, jadi teks bawaan
 * menyebut Huniaja sebagai penyelenggara platform pemasaran properti daring, bukan perusahaan
 * perantara properti berizin. Teks bawaan adalah DRAF dan perlu diperiksa ahli hukum.
 */
"use strict";

const crypto = require("crypto");

const LIMITS = { sale: [2, 5], rent: [5, 8] };
const TRIGGERS = {
  akad: "setelah akad jual beli / PPJB / perjanjian sewa ditandatangani pembeli atau penyewa",
  lunas: "setelah harga properti dibayar lunas kepada PIHAK KEDUA",
  serah_terima: "setelah serah terima unit kepada pembeli atau penyewa",
};
const STATUS = {
  draft: "Draf",
  offered: "Menunggu persetujuan developer",
  changes_requested: "Developer minta perubahan",
  accepted: "Aktif",
  expired: "Masa berlaku habis",
  terminated: "Diakhiri",
  superseded: "Digantikan PKS baru",
  cancelled: "Dibatalkan",
};
// Placeholders a template must contain before it can be published (the legal minimum).
const REQUIRED = [
  ["huniaja_nama", "identitas Huniaja"], ["developer_nama", "identitas developer"], ["ruang_lingkup", "ruang lingkup"],
  ["objek", "objek properti"], ["komisi_jual", "nilai komisi jual beli"], ["tempo_bayar", "jangka waktu pembayaran komisi"],
  ["pajak", "rincian pajak/potongan"], ["berakhir", "jangka waktu perjanjian"], ["sengketa", "penyelesaian sengketa"],
];
const PLACEHOLDERS = [
  ["nomor", "Nomor PKS"], ["tanggal", "Tanggal perjanjian disetujui"],
  ["huniaja_nama", "Nama badan usaha Huniaja"], ["huniaja_alamat", "Alamat Huniaja"], ["huniaja_wakil", "Nama penanda tangan Huniaja"], ["huniaja_jabatan", "Jabatan penanda tangan Huniaja"],
  ["developer_nama", "Nama perusahaan developer"], ["developer_nib", "NIB developer"], ["developer_alamat", "Alamat developer"],
  ["developer_wakil", "Nama penanda tangan developer"], ["developer_jabatan", "Jabatan penanda tangan developer"],
  ["ruang_lingkup", "Ruang lingkup kerja sama"], ["objek", "Daftar proyek yang dicakup"],
  ["komisi_jual", "Persentase komisi jual beli"], ["komisi_sewa", "Persentase komisi sewa"], ["pemicu_komisi", "Kapan komisi jatuh tempo"],
  ["tempo_bayar", "Batas hari pembayaran komisi"], ["pajak", "Rincian pajak dan potongan"], ["contoh", "Contoh perhitungan komisi"],
  ["mulai", "Tanggal mulai berlaku"], ["berakhir", "Tanggal berakhir"], ["masa_berlaku", "Lama perjanjian (bulan)"],
  ["pemberitahuan_akhir", "Hari pemberitahuan pengakhiran"], ["sengketa", "Klausul penyelesaian sengketa"], ["catatan", "Ketentuan khusus"],
];

const DEFAULT_TITLE = "Perjanjian Kerja Sama Pemasaran Properti";
const DEFAULT_PARTY = { name: "PT Woodoo Kreatif Digital", address: "", representative: "", title: "Direktur" };
const DEFAULT_BODY = `PERJANJIAN KERJA SAMA PEMASARAN PROPERTI
Nomor: {{nomor}}

Perjanjian ini disetujui secara elektronik pada {{tanggal}} oleh:

1. {{huniaja_nama}}, beralamat di {{huniaja_alamat}}, pengelola platform huniaja.com, dalam hal ini diwakili oleh {{huniaja_wakil}} selaku {{huniaja_jabatan}}, selanjutnya disebut PIHAK PERTAMA atau "Huniaja".

2. {{developer_nama}}, Nomor Induk Berusaha {{developer_nib}}, beralamat di {{developer_alamat}}, dalam hal ini diwakili oleh {{developer_wakil}} selaku {{developer_jabatan}}, selanjutnya disebut PIHAK KEDUA atau "Developer".

Pasal 1 - Ruang Lingkup
{{ruang_lingkup}}

Pasal 2 - Objek Properti
Perjanjian ini berlaku untuk proyek dan unit milik PIHAK KEDUA berikut:
{{objek}}
Data, harga, stok, dan legalitas setiap proyek tetap menjadi tanggung jawab PIHAK KEDUA dan harus diperbarui di dashboard Huniaja.

Pasal 3 - Hak dan Kewajiban PIHAK PERTAMA
a. Menayangkan proyek PIHAK KEDUA yang telah lolos pemeriksaan di platform huniaja.com.
b. Meneruskan calon pembeli atau penyewa yang tercatat di sistem Huniaja kepada PIHAK KEDUA.
c. Menyediakan catatan prospek, booking, dan transaksi yang dapat dilihat PIHAK KEDUA di dashboard.
d. Menerbitkan tagihan komisi yang memuat rincian transaksi, pajak, dan potongan.
e. Menjaga kerahasiaan data PIHAK KEDUA dan data konsumen sesuai Undang-Undang Pelindungan Data Pribadi.
f. Tidak menerima pembayaran harga properti dari konsumen ke rekening pribadi siapa pun.

Pasal 4 - Hak dan Kewajiban PIHAK KEDUA
a. Menjamin kebenaran data proyek, harga, stok, perizinan, dan legalitas tanah yang ditayangkan.
b. Memperbarui harga dan stok unit tanpa penundaan yang tidak wajar.
c. Menangani negosiasi harga, perjanjian jual beli atau sewa, dan penerimaan pembayaran dari konsumen.
d. Membayar komisi kepada PIHAK PERTAMA sesuai Pasal 5.
e. Memberi tahu PIHAK PERTAMA bila transaksi dari konsumen yang dirujuk Huniaja batal, berubah nilai, atau selesai.

Pasal 5 - Komisi, Cara, dan Jangka Waktu Pembayaran
a. Komisi jual beli sebesar {{komisi_jual}} dari nilai transaksi.
b. Komisi sewa sebesar {{komisi_sewa}} dari nilai transaksi sewa.
c. Komisi menjadi hak PIHAK PERTAMA {{pemicu_komisi}}, untuk transaksi dengan konsumen yang tercatat dirujuk melalui Huniaja.
d. PIHAK KEDUA membayar komisi paling lambat {{tempo_bayar}} hari kalender setelah menerima tagihan, dengan transfer ke rekening atas nama badan usaha PIHAK PERTAMA yang tercantum di tagihan.
e. Pajak dan potongan: {{pajak}}
f. Contoh perhitungan: {{contoh}}
g. Persentase komisi yang berlaku untuk suatu transaksi adalah yang berlaku pada saat booking dibuat.

Pasal 6 - Jangka Waktu Perjanjian
Perjanjian berlaku {{masa_berlaku}} bulan, sejak {{mulai}} sampai {{berakhir}}, dan dapat diperpanjang dengan perjanjian baru. Salah satu pihak dapat mengakhiri perjanjian dengan pemberitahuan tertulis paling lambat {{pemberitahuan_akhir}} hari sebelumnya. Komisi atas transaksi yang dibooking sebelum perjanjian berakhir tetap wajib dibayar.

Pasal 7 - Penyelesaian Sengketa
{{sengketa}}

Pasal 8 - Ketentuan Khusus
{{catatan}}

Pasal 9 - Penutup
Perjanjian ini dibuat dalam bahasa Indonesia dan disetujui secara elektronik melalui dashboard huniaja.com. Persetujuan tersebut tercatat dengan nama penanda tangan, waktu, dan sidik dokumen. Para pihak dapat menandatangani salinan cetak perjanjian ini dan mengunggah pindaiannya sebagai pelengkap.`;

function register(h) {
  const { route, col, HttpError, readJson, requireAdmin, audit, actor, isAdmin, requireUser, notify, readPrivateFile, sealBlob, sendBlob, hooks } = h;
  const { hex, nowIso, str, NO_ID } = h.util;

  const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const rupiah = (n) => "Rp " + Math.round(n || 0).toLocaleString("id-ID");
  const pct = (n) => `${String(Math.round(n * 100) / 100).replace(".", ",")}%`;
  // Dates are shown in WIB.
  const tgl = (iso) => (iso ? new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }) : "-");
  const addMonths = (iso, m) => {
    const d = new Date(iso);
    d.setUTCMonth(d.getUTCMonth() + m);
    return d.toISOString();
  };
  const clean = (v, max) => str(v).replace(/\r\n/g, "\n").trim().slice(0, max);
  const numIn = (v, lo, hi, label) => {
    const n = Number(v);
    if (!Number.isFinite(n) || n < lo || n > hi) throw new HttpError(400, `${label} harus antara ${lo} dan ${hi}`);
    return Math.round(n * 100) / 100;
  };

  // --- terms --------------------------------------------------------------------
  function termsIn(b, prev = {}) {
    const t = { ...prev };
    const has = (k) => b[k] !== undefined;
    if (has("sale_pct") || t.sale_pct === undefined) t.sale_pct = numIn(b.sale_pct, LIMITS.sale[0], LIMITS.sale[1], "Komisi jual beli (%)");
    if (has("rent_pct") || t.rent_pct === undefined) {
      const r = Number(b.rent_pct || 0);
      // 0 = the agreement does not cover rentals.
      t.rent_pct = r === 0 ? 0 : numIn(r, LIMITS.rent[0], LIMITS.rent[1], "Komisi sewa (%)");
    }
    if (has("trigger") || !t.trigger) {
      const k = str(b.trigger || "akad");
      if (!TRIGGERS[k]) throw new HttpError(400, "Pemicu komisi tidak valid");
      t.trigger = k;
    }
    if (has("pay_days") || !t.pay_days) t.pay_days = Math.round(numIn(b.pay_days === undefined ? 14 : b.pay_days, 1, 60, "Batas hari pembayaran"));
    if (has("ppn_pct") || t.ppn_pct === undefined) {
      const v = Number(b.ppn_pct || 0);
      if (![0, 11, 12].includes(v)) throw new HttpError(400, "PPN hanya 0 (bukan PKP), 11, atau 12 persen");
      t.ppn_pct = v;
    }
    if (has("pph_pct") || t.pph_pct === undefined) t.pph_pct = numIn(b.pph_pct === undefined ? 2 : b.pph_pct, 0, 4, "PPh dipotong (%)");
    if (has("other_deductions") || t.other_deductions === undefined) t.other_deductions = clean(b.other_deductions, 500);
    if (has("term_months") || !t.term_months) t.term_months = Math.round(numIn(b.term_months === undefined ? 12 : b.term_months, 1, 60, "Masa berlaku (bulan)"));
    if (has("notice_days") || !t.notice_days) t.notice_days = Math.round(numIn(b.notice_days === undefined ? 30 : b.notice_days, 7, 180, "Hari pemberitahuan pengakhiran"));
    if (has("dispute") || t.dispute === undefined) t.dispute = clean(b.dispute, 1000);
    if (has("special") || t.special === undefined) t.special = clean(b.special, 2000);
    return t;
  }

  // Commission breakdown for one transaction value.
  function breakdown(t, value, kind = "sale") {
    const rate = kind === "rent" ? t.rent_pct : t.sale_pct;
    const base = Math.round((value * rate) / 100);
    const ppn = Math.round((base * t.ppn_pct) / 100);
    const pph = Math.round((base * t.pph_pct) / 100);
    return { value, rate, base, ppn, pph, developer_transfers: base + ppn - pph, huniaja_net_before_other: base - pph };
  }
  const EXAMPLE_VALUE = 1000000000;
  function taxText(t) {
    const parts = [];
    parts.push(t.ppn_pct ? `komisi dikenai PPN ${t.ppn_pct}% yang ditambahkan pada tagihan` : "PIHAK PERTAMA tidak memungut PPN karena belum berstatus Pengusaha Kena Pajak");
    if (t.pph_pct) parts.push(`PIHAK KEDUA memotong PPh Pasal 23 sebesar ${pct(t.pph_pct)} dari komisi dan menyerahkan bukti potongnya`);
    if (t.other_deductions) parts.push(t.other_deductions);
    parts.push("biaya transfer bank ditanggung pihak yang mengirim");
    return parts.join("; ") + ".";
  }
  function exampleText(t) {
    const b = breakdown(t, EXAMPLE_VALUE);
    return `untuk nilai transaksi jual beli ${rupiah(b.value)}, komisi ${pct(b.rate)} = ${rupiah(b.base)}` +
      (b.ppn ? `, ditambah PPN ${rupiah(b.ppn)}` : "") + (b.pph ? `, dikurangi PPh 23 ${rupiah(b.pph)}` : "") +
      `; jumlah yang ditransfer PIHAK KEDUA ${rupiah(b.developer_transfers)}.`;
  }
  const defaultDispute = "Perselisihan diselesaikan lebih dulu secara musyawarah dalam 30 hari sejak salah satu pihak memberi tahu secara tertulis. Bila tidak tercapai kesepakatan, para pihak memilih penyelesaian melalui Pengadilan Negeri yang wilayah hukumnya meliputi domisili PIHAK PERTAMA.";
  const defaultScope = "PIHAK PERTAMA menayangkan dan memasarkan proyek PIHAK KEDUA melalui platform huniaja.com dan kanal pemasaran resmi Huniaja, serta meneruskan calon pembeli atau penyewa kepada PIHAK KEDUA. PIHAK PERTAMA tidak menerima titipan uang konsumen dan tidak bertindak atas nama PIHAK KEDUA dalam menandatangani perjanjian dengan konsumen.";

  // --- templates ----------------------------------------------------------------
  function templateIn(b, prev = {}) {
    const t = { ...prev };
    if (b.title !== undefined || !t.title) t.title = clean(b.title || DEFAULT_TITLE, 150);
    if (b.body !== undefined || !t.body) {
      t.body = clean(b.body === undefined ? DEFAULT_BODY : b.body, 30000);
      if (t.body.length < 200) throw new HttpError(400, "Isi template terlalu pendek");
    }
    if (b.scope_text !== undefined || t.scope_text === undefined) t.scope_text = clean(b.scope_text === undefined ? defaultScope : b.scope_text, 3000);
    const p = b.party || {};
    const prevP = t.party || DEFAULT_PARTY;
    t.party = {
      name: clean(p.name !== undefined ? p.name : prevP.name, 150),
      address: clean(p.address !== undefined ? p.address : prevP.address, 300),
      representative: clean(p.representative !== undefined ? p.representative : prevP.representative, 120),
      title: clean(p.title !== undefined ? p.title : prevP.title, 80),
    };
    return t;
  }
  const missingPlaceholders = (body) => REQUIRED.filter(([k]) => !body.includes(`{{${k}}}`));

  route("GET", "/api/admin/partner-templates", async (ctx) => {
    await requireAdmin(ctx);
    const items = await col("partner_templates").find({}, NO_ID).sort({ created_at: -1 }).toArray();
    return {
      items: items.map((t) => ({ ...t, missing: missingPlaceholders(t.body).map(([, l]) => l) })),
      placeholders: PLACEHOLDERS.map(([key, label]) => ({ key, label, required: REQUIRED.some(([k]) => k === key) })),
      default: { title: DEFAULT_TITLE, body: DEFAULT_BODY, scope_text: defaultScope, party: DEFAULT_PARTY },
    };
  });

  route("POST", "/api/admin/partner-templates", async (ctx) => {
    await requireAdmin(ctx);
    const t = templateIn(await readJson(ctx.req));
    const rec = { id: "ptpl_" + hex(6), ...t, status: "draft", version: 0, created_by: ctx.adminEmail, created_at: nowIso(), updated_at: nowIso() };
    await col("partner_templates").insertOne({ ...rec });
    await audit(ctx, "partner_template.created", "partner_templates", rec.id, null, { title: rec.title });
    return rec;
  });

  route("PUT", "/api/admin/partner-templates/:id", async (ctx) => {
    await requireAdmin(ctx);
    const before = await col("partner_templates").findOne({ id: ctx.params.id }, NO_ID);
    if (!before) throw new HttpError(404, "Template tidak ditemukan");
    if (before.status !== "draft") throw new HttpError(409, "Template yang sudah terbit tidak bisa diubah. Buat draf baru.");
    const set = { ...templateIn(await readJson(ctx.req), before), updated_at: nowIso() };
    delete set.id;
    await col("partner_templates").updateOne({ id: before.id }, { $set: set });
    await audit(ctx, "partner_template.updated", "partner_templates", before.id, { title: before.title }, { title: set.title });
    return { ...before, ...set };
  });

  route("POST", "/api/admin/partner-templates/:id/publish", async (ctx) => {
    await requireAdmin(ctx);
    const t = await col("partner_templates").findOne({ id: ctx.params.id }, NO_ID);
    if (!t) throw new HttpError(404, "Template tidak ditemukan");
    if (t.status !== "draft") throw new HttpError(409, "Hanya draf yang bisa diterbitkan");
    const miss = missingPlaceholders(t.body);
    if (miss.length) throw new HttpError(422, `Template belum memuat: ${miss.map(([, l]) => l).join(", ")}`);
    const p = t.party || {};
    if (!p.name || !p.address || !p.representative || !p.title) throw new HttpError(422, "Lengkapi identitas Huniaja: nama badan usaha, alamat, nama penanda tangan, dan jabatannya");
    const all = await col("partner_templates").find({}, NO_ID).toArray();
    const version = all.reduce((m, x) => Math.max(m, x.version || 0), 0) + 1;
    const now = nowIso();
    await col("partner_templates").updateMany({ status: "published" }, { $set: { status: "archived", archived_at: now } });
    const set = { status: "published", version, published_at: now, published_by: ctx.adminEmail, body_hash: sha256(t.body) };
    await col("partner_templates").updateOne({ id: t.id }, { $set: set });
    await audit(ctx, "partner_template.published", "partner_templates", t.id, { status: "draft" }, set);
    return { ...t, ...set };
  });

  route("DELETE", "/api/admin/partner-templates/:id", async (ctx) => {
    await requireAdmin(ctx);
    const t = await col("partner_templates").findOne({ id: ctx.params.id }, NO_ID);
    if (!t) throw new HttpError(404, "Template tidak ditemukan");
    if (t.status !== "draft") throw new HttpError(409, "Template yang pernah terbit disimpan sebagai arsip, tidak dihapus");
    await col("partner_templates").deleteOne({ id: t.id });
    await audit(ctx, "partner_template.deleted", "partner_templates", t.id, { title: t.title }, null);
    return { ok: true };
  });

  const publishedTemplate = () => col("partner_templates").findOne({ status: "published" }, NO_ID);

  // --- agreements ---------------------------------------------------------------
  // The status people see: an accepted agreement past its end date reads as expired.
  function stateOf(ag, now = nowIso()) {
    if (ag.status === "accepted" && ag.effective_until && ag.effective_until <= now) return "expired";
    return ag.status;
  }
  const isActive = (ag, now = nowIso()) => stateOf(ag, now) === "accepted";
  const covers = (ag, projectId) => ag.scope === "all" || (ag.project_ids || []).includes(projectId);

  async function developerOf(userId) {
    const u = await col("users").findOne({ user_id: userId }, { projection: { _id: 0, password_hash: 0 } });
    if (!u || u.role !== "developer") throw new HttpError(404, "Developer tidak ditemukan");
    const d = (await col("developers").findOne({ user_id: userId }, NO_ID)) || {};
    return { u, d };
  }

  async function scopeIn(b, developerId) {
    const scope = b.scope === "projects" ? "projects" : "all";
    if (scope === "all") return { scope, project_ids: [] };
    const ids = [...new Set((Array.isArray(b.project_ids) ? b.project_ids : []).map(str).filter(Boolean))].slice(0, 200);
    if (!ids.length) throw new HttpError(400, "Pilih minimal satu proyek");
    const found = await col("projects").find({ id: { $in: ids }, developer_id: developerId, is_deleted: { $ne: true } }, NO_ID).toArray();
    if (found.length !== ids.length) throw new HttpError(400, "Ada proyek yang bukan milik developer ini");
    return { scope, project_ids: ids };
  }

  async function objectText(ag) {
    const q = { developer_id: ag.developer_id, is_deleted: { $ne: true } };
    if (ag.scope !== "all") q.id = { $in: ag.project_ids || [] };
    const list = await col("projects").find(q, NO_ID).sort({ name: 1 }).toArray();
    const lines = list.map((p, i) => `${i + 1}. ${p.name}${p.location ? `, ${p.location}` : ""}${p.city ? `, ${p.city}` : ""}`);
    if (ag.scope === "all") {
      return "Seluruh proyek PIHAK KEDUA yang ditayangkan di huniaja.com selama perjanjian berlaku" +
        (lines.length ? `, saat ini:\n${lines.join("\n")}` : ".");
    }
    return lines.join("\n");
  }

  // Fill the template. Values the developer gives at acceptance (signer) are filled then.
  async function render(ag, tpl, extra = {}) {
    const t = ag.terms;
    const start = extra.start || ag.effective_from;
    const end = start ? addMonths(start, t.term_months) : "";
    const party = tpl.party || {};
    const dev = ag.developer || {};
    const values = {
      nomor: ag.code,
      tanggal: extra.start ? tgl(extra.start) : "(diisi saat disetujui)",
      huniaja_nama: party.name, huniaja_alamat: party.address, huniaja_wakil: party.representative, huniaja_jabatan: party.title,
      developer_nama: dev.company_name, developer_nib: dev.nib || "-", developer_alamat: dev.address || "-",
      developer_wakil: extra.signer_name || ag.signer_name || "(diisi saat disetujui)", developer_jabatan: extra.signer_title || ag.signer_title || "(diisi saat disetujui)",
      ruang_lingkup: tpl.scope_text || defaultScope,
      objek: await objectText(ag),
      komisi_jual: pct(t.sale_pct), komisi_sewa: t.rent_pct ? pct(t.rent_pct) : "tidak berlaku (perjanjian ini tidak mencakup sewa)",
      pemicu_komisi: TRIGGERS[t.trigger], tempo_bayar: String(t.pay_days), pajak: taxText(t), contoh: exampleText(t),
      mulai: start ? tgl(start) : "tanggal perjanjian disetujui", berakhir: end ? tgl(end) : `${t.term_months} bulan setelah tanggal perjanjian disetujui`,
      masa_berlaku: String(t.term_months), pemberitahuan_akhir: String(t.notice_days),
      sengketa: t.dispute || defaultDispute, catatan: t.special || "Tidak ada.",
    };
    return tpl.body.replace(/\{\{(\w+)\}\}/g, (m, k) => (values[k] !== undefined && values[k] !== null ? String(values[k]) : m));
  }

  const view = (ag, now = nowIso()) => {
    const state = stateOf(ag, now);
    return {
      ...ag, scan_path: undefined, state, state_label: STATUS[state] || state, active: state === "accepted",
      trigger_label: ag.terms ? TRIGGERS[ag.terms.trigger] : "", example: ag.terms ? breakdown(ag.terms, EXAMPLE_VALUE) : null,
      has_scan: !!ag.scan_path,
    };
  };

  async function loadAgreement(ctx, id) {
    const a = await actor(ctx);
    const ag = await col("partner_agreements").findOne({ id }, NO_ID);
    if (!ag) throw new HttpError(404, "Perjanjian tidak ditemukan");
    if (!isAdmin(a) && ag.developer_id !== a.id) throw new HttpError(404, "Perjanjian tidak ditemukan");
    // A developer never sees drafts the admin is still preparing.
    if (!isAdmin(a) && ag.status === "draft" && !ag.offered_at) throw new HttpError(404, "Perjanjian tidak ditemukan");
    return { a, ag };
  }

  route("GET", "/api/admin/partner-agreements", async (ctx) => {
    await requireAdmin(ctx);
    const q = {};
    if (ctx.query.get("developer_id")) q.developer_id = ctx.query.get("developer_id");
    const list = await col("partner_agreements").find(q, NO_ID).sort({ created_at: -1 }).limit(500).toArray();
    const devUsers = await col("users").find({ role: "developer" }, { projection: { _id: 0, user_id: 1, name: 1, email: 1, status: 1 } }).toArray();
    const devs = await col("developers").find({}, NO_ID).toArray();
    const now = nowIso();
    const tpl = await publishedTemplate();
    return {
      template: tpl ? { id: tpl.id, version: tpl.version, title: tpl.title } : null,
      items: list.map((x) => view(x, now)),
      developers: devUsers.map((u) => {
        const d = devs.find((x) => x.user_id === u.user_id) || {};
        const mine = list.filter((x) => x.developer_id === u.user_id);
        return {
          user_id: u.user_id, name: u.name, email: u.email, status: u.status || "active", company_name: d.company_name || "", nib: d.nib || "",
          has_active: mine.some((x) => isActive(x, now)), requested_at: d.pks_requested_at || "", request_note: d.pks_request_note || "",
        };
      }),
      limits: LIMITS, triggers: Object.entries(TRIGGERS).map(([key, label]) => ({ key, label })), status: STATUS,
    };
  });

  route("POST", "/api/admin/partner-agreements", async (ctx) => {
    await requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const tpl = await publishedTemplate();
    if (!tpl) throw new HttpError(409, "Terbitkan template PKS dulu");
    const { u, d } = await developerOf(str(b.developer_id));
    const terms = termsIn(b);
    const sc = await scopeIn(b, u.user_id);
    const now = nowIso();
    const ym = now.slice(0, 7).replace("-", "");
    const rec = {
      id: "pks_" + hex(6), code: `PKS-HJ-${ym}-${hex(3).toUpperCase()}`, developer_id: u.user_id,
      developer: { name: u.name, email: u.email, company_name: d.company_name || u.name, nib: d.nib || "", address: d.address || "" },
      template_id: tpl.id, template_version: tpl.version, terms, ...sc, status: "draft", note: clean(b.note, 500),
      history: [{ at: now, by: ctx.adminEmail, action: "dibuat" }], created_by: ctx.adminEmail, created_at: now, updated_at: now,
    };
    await col("partner_agreements").insertOne({ ...rec });
    await audit(ctx, "partner_agreement.created", "partner_agreements", rec.id, null, { developer_id: rec.developer_id, terms, scope: rec.scope });
    return view(rec);
  });

  route("PUT", "/api/admin/partner-agreements/:id", async (ctx) => {
    await requireAdmin(ctx);
    const ag = await col("partner_agreements").findOne({ id: ctx.params.id }, NO_ID);
    if (!ag) throw new HttpError(404, "Perjanjian tidak ditemukan");
    if (!["draft", "changes_requested", "offered"].includes(ag.status)) throw new HttpError(409, "Perjanjian ini tidak bisa diubah lagi");
    const b = await readJson(ctx.req);
    const set = { terms: termsIn(b, ag.terms), updated_at: nowIso() };
    if (b.scope !== undefined) Object.assign(set, await scopeIn(b, ag.developer_id));
    if (b.note !== undefined) set.note = clean(b.note, 500);
    // Any change pulls back an offer: the developer must see the new text before agreeing.
    set.status = "draft";
    set.rendered = "";
    set.text_hash = "";
    set.history = [...(ag.history || []), { at: set.updated_at, by: ctx.adminEmail, action: "diubah" }];
    await col("partner_agreements").updateOne({ id: ag.id }, { $set: set });
    await audit(ctx, "partner_agreement.updated", "partner_agreements", ag.id, { terms: ag.terms, status: ag.status }, { terms: set.terms, status: "draft" });
    return view({ ...ag, ...set });
  });

  route("POST", "/api/admin/partner-agreements/:id/offer", async (ctx) => {
    await requireAdmin(ctx);
    const ag = await col("partner_agreements").findOne({ id: ctx.params.id }, NO_ID);
    if (!ag) throw new HttpError(404, "Perjanjian tidak ditemukan");
    if (!["draft", "changes_requested"].includes(ag.status)) throw new HttpError(409, "Hanya draf yang bisa dikirim ke developer");
    const tpl = await col("partner_templates").findOne({ id: ag.template_id }, NO_ID);
    if (!tpl) throw new HttpError(409, "Template perjanjian ini sudah tidak ada");
    // Refresh the developer identity from the profile at the moment of offering.
    const { u, d } = await developerOf(ag.developer_id);
    const developer = { name: u.name, email: u.email, company_name: d.company_name || u.name, nib: d.nib || "", address: d.address || "" };
    const rendered = await render({ ...ag, developer }, tpl);
    const now = nowIso();
    const set = { developer, rendered, text_hash: sha256(rendered), status: "offered", offered_at: now, offered_by: ctx.adminEmail, change_note: "", updated_at: now,
      history: [...(ag.history || []), { at: now, by: ctx.adminEmail, action: "dikirim ke developer" }] };
    await col("partner_agreements").updateOne({ id: ag.id }, { $set: set });
    await audit(ctx, "partner_agreement.offered", "partner_agreements", ag.id, { status: ag.status }, { status: "offered", text_hash: set.text_hash });
    await notify([ag.developer_id], { title: "Perjanjian kerja sama Huniaja menunggu persetujuan Anda", body: `${ag.code}: komisi jual beli ${pct(ag.terms.sale_pct)}`, link: "/dashboard?menu=pks", kind: "action" });
    return view({ ...ag, ...set });
  });

  async function closeAgreement(ctx, from, to, label) {
    await requireAdmin(ctx);
    const ag = await col("partner_agreements").findOne({ id: ctx.params.id }, NO_ID);
    if (!ag) throw new HttpError(404, "Perjanjian tidak ditemukan");
    const b = await readJson(ctx.req);
    const reason = clean(b.reason, 500);
    if (!reason) throw new HttpError(400, "Tulis alasannya");
    if (!from.includes(stateOf(ag))) throw new HttpError(409, `Perjanjian berstatus "${STATUS[stateOf(ag)]}" tidak bisa ${label}`);
    const now = nowIso();
    const set = { status: to, closed_reason: reason, closed_at: now, closed_by: ctx.adminEmail, updated_at: now,
      history: [...(ag.history || []), { at: now, by: ctx.adminEmail, action: label, note: reason }] };
    if (to === "terminated") set.effective_until = now;
    await col("partner_agreements").updateOne({ id: ag.id, status: ag.status }, { $set: set });
    await audit(ctx, `partner_agreement.${to}`, "partner_agreements", ag.id, { status: ag.status }, { status: to, reason });
    if (ag.offered_at) await notify([ag.developer_id], { title: `Perjanjian ${ag.code} ${label}`, body: reason, link: "/dashboard?menu=pks", kind: "warning" });
    return view({ ...ag, ...set });
  }
  route("POST", "/api/admin/partner-agreements/:id/cancel", (ctx) => closeAgreement(ctx, ["draft", "offered", "changes_requested"], "cancelled", "dibatalkan"));
  route("POST", "/api/admin/partner-agreements/:id/terminate", (ctx) => closeAgreement(ctx, ["accepted"], "terminated", "diakhiri"));

  // --- developer side -----------------------------------------------------------
  route("GET", "/api/dev/partner-agreements", async (ctx) => {
    const a = await requireUser(ctx, ["developer"]);
    const list = await col("partner_agreements").find({ developer_id: a.id }, NO_ID).sort({ created_at: -1 }).toArray();
    const visible = list.filter((x) => x.status !== "draft" || x.offered_at);
    const tpl = await publishedTemplate();
    const d = (await col("developers").findOne({ user_id: a.id }, NO_ID)) || {};
    const now = nowIso();
    const items = visible.map((x) => {
      const v = view(x, now);
      // A draft that was pulled back for changes shows only that it is being revised.
      if (x.status === "draft") return { id: v.id, code: v.code, state: "draft", state_label: "Sedang direvisi Huniaja", created_at: v.created_at, updated_at: v.updated_at };
      return v;
    });
    return {
      required: !!tpl, active: items.find((x) => x.active) || null, items,
      profile: { company_name: d.company_name || "", nib: d.nib || "", address: d.address || "" },
      requested_at: d.pks_requested_at || "",
    };
  });

  route("POST", "/api/dev/partner-agreements/request", async (ctx) => {
    const a = await requireUser(ctx, ["developer"]);
    const b = await readJson(ctx.req);
    const note = clean(b.note, 500);
    const now = nowIso();
    await col("developers").updateOne({ user_id: a.id }, { $set: { pks_requested_at: now, pks_request_note: note } });
    await audit(ctx, "partner_agreement.requested", "developers", a.id, null, { note });
    await notify(["admin"], { title: "Developer meminta perjanjian kerja sama (PKS)", body: `${a.name}${note ? `: ${note}` : ""}`, link: "/admin/dashboard?menu=partners", kind: "action" });
    return { ok: true, requested_at: now };
  });

  route("POST", "/api/dev/partner-agreements/:id/accept", async (ctx) => {
    const a = await requireUser(ctx, ["developer"], { verified: true });
    const ag = await col("partner_agreements").findOne({ id: ctx.params.id, developer_id: a.id }, NO_ID);
    if (!ag) throw new HttpError(404, "Perjanjian tidak ditemukan");
    if (ag.status !== "offered") throw new HttpError(409, "Perjanjian ini tidak sedang menunggu persetujuan");
    const b = await readJson(ctx.req);
    const signer_name = clean(b.signer_name, 120);
    const signer_title = clean(b.signer_title, 80);
    if (!signer_name || !signer_title) throw new HttpError(400, "Isi nama dan jabatan penanda tangan");
    if (b.agree !== true || b.authorized !== true) throw new HttpError(400, "Centang pernyataan setuju dan berwenang mewakili perusahaan");
    // The developer must agree to exactly the text that was offered.
    if (str(b.text_hash) !== ag.text_hash) throw new HttpError(409, "Teks perjanjian sudah berubah. Muat ulang halaman lalu baca lagi.");
    const tpl = await col("partner_templates").findOne({ id: ag.template_id }, NO_ID);
    if (!tpl) throw new HttpError(409, "Template perjanjian ini sudah tidak ada");
    const now = nowIso();
    const final = await render(ag, tpl, { start: now, signer_name, signer_title });
    const set = {
      status: "accepted", signer_name, signer_title, accepted_at: now, effective_from: now, effective_until: addMonths(now, ag.terms.term_months),
      rendered: final, text_hash: sha256(final), offered_hash: ag.text_hash,
      acceptance: { user_id: a.id, name: a.name, email: (a.user || {}).email || "", ip: h.ipOf(ctx.req), user_agent: str(ctx.req.headers["user-agent"]).slice(0, 300), at: now },
      updated_at: now, history: [...(ag.history || []), { at: now, by: a.name, action: "disetujui developer" }],
    };
    const r = await col("partner_agreements").updateOne({ id: ag.id, status: "offered" }, { $set: set });
    if (!r.matchedCount) throw new HttpError(409, "Status perjanjian baru saja berubah. Muat ulang halaman.");
    // The newest accepted agreement replaces older active ones.
    const older = await col("partner_agreements").find({ developer_id: a.id, status: "accepted" }, NO_ID).toArray();
    for (const o of older.filter((x) => x.id !== ag.id)) {
      await col("partner_agreements").updateOne({ id: o.id }, { $set: { status: "superseded", superseded_by: ag.id, effective_until: now, updated_at: now } });
      await audit(ctx, "partner_agreement.superseded", "partner_agreements", o.id, { status: "accepted" }, { status: "superseded", by: ag.id });
    }
    await col("developers").updateOne({ user_id: a.id }, { $set: { pks_requested_at: "", pks_request_note: "" } });
    await audit(ctx, "partner_agreement.accepted", "partner_agreements", ag.id, { status: "offered" }, { status: "accepted", signer_name, signer_title, text_hash: set.text_hash });
    await notify(["admin"], { title: `PKS ${ag.code} disetujui developer`, body: `${ag.developer.company_name}, ditandatangani ${signer_name} (${signer_title})`, link: "/admin/dashboard?menu=partners", kind: "success" });
    return view({ ...ag, ...set });
  });

  route("POST", "/api/dev/partner-agreements/:id/request-changes", async (ctx) => {
    const a = await requireUser(ctx, ["developer"]);
    const ag = await col("partner_agreements").findOne({ id: ctx.params.id, developer_id: a.id }, NO_ID);
    if (!ag) throw new HttpError(404, "Perjanjian tidak ditemukan");
    if (ag.status !== "offered") throw new HttpError(409, "Perjanjian ini tidak sedang menunggu persetujuan");
    const b = await readJson(ctx.req);
    const note = clean(b.note, 1000);
    if (note.length < 5) throw new HttpError(400, "Tulis perubahan yang Anda minta");
    const now = nowIso();
    const set = { status: "changes_requested", change_note: note, updated_at: now, history: [...(ag.history || []), { at: now, by: a.name, action: "minta perubahan", note }] };
    await col("partner_agreements").updateOne({ id: ag.id, status: "offered" }, { $set: set });
    await audit(ctx, "partner_agreement.changes_requested", "partner_agreements", ag.id, { status: "offered" }, { status: "changes_requested", note });
    await notify(["admin"], { title: `Developer minta perubahan PKS ${ag.code}`, body: note, link: "/admin/dashboard?menu=partners", kind: "action" });
    return view({ ...ag, ...set });
  });

  // --- printable copy, signed scan ------------------------------------------------
  route("GET", "/api/partner-agreements/:id/print", async (ctx) => {
    const { a, ag } = await loadAgreement(ctx, ctx.params.id);
    let text = ag.rendered;
    if (!text) {
      if (!isAdmin(a)) throw new HttpError(404, "Perjanjian belum siap dibaca");
      const tpl = await col("partner_templates").findOne({ id: ag.template_id }, NO_ID);
      if (!tpl) throw new HttpError(409, "Template perjanjian ini sudah tidak ada");
      text = await render(ag, tpl);
    }
    const state = stateOf(ag);
    const mark = state === "accepted" ? "" : `<p class="mark">${esc(STATUS[state] || state).toUpperCase()}${ag.status === "draft" ? " - BELUM DIKIRIM" : ""}</p>`;
    const sign = ag.acceptance
      ? `<div class="sign"><p><b>Persetujuan elektronik</b></p><p>Disetujui oleh ${esc(ag.signer_name)} (${esc(ag.signer_title)}) untuk ${esc(ag.developer.company_name)} melalui akun ${esc(ag.acceptance.email)} pada ${esc(new Date(ag.acceptance.at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }))} WIB.</p><p>Sidik dokumen (SHA-256): <code>${esc(ag.text_hash)}</code></p></div>`
      : "";
    const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${esc(ag.code)}</title><style>
body{font-family:Georgia,'Times New Roman',serif;max-width:760px;margin:32px auto;padding:0 24px;color:#101828;line-height:1.6;font-size:15px}
pre{white-space:pre-wrap;font-family:inherit;margin:0}.mark{border:2px solid #b42318;color:#b42318;display:inline-block;padding:4px 10px;font-family:Arial,sans-serif;font-size:13px;font-weight:600}
.sign{margin-top:32px;padding-top:16px;border-top:1px solid #cbd5e1;font-size:13px}code{word-break:break-all}
.ttd{display:flex;justify-content:space-between;margin-top:48px;font-size:14px}.ttd div{width:45%;text-align:center}.ttd .line{margin-top:72px;border-top:1px solid #101828}
@media print{body{margin:0}}</style></head><body>${mark}<pre>${esc(text)}</pre>
<div class="ttd"><div>PIHAK PERTAMA<div class="line"></div></div><div>PIHAK KEDUA<div class="line"></div>${ag.signer_name ? esc(ag.signer_name) : ""}</div></div>${sign}</body></html>`;
    await audit(ctx, "partner_agreement.viewed", "partner_agreements", ag.id, null, null);
    return { raw: Buffer.from(html, "utf8"), headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } };
  });

  route("POST", "/api/partner-agreements/:id/scan", async (ctx) => {
    const { a, ag } = await loadAgreement(ctx, ctx.params.id);
    if (!isAdmin(a)) await requireUser(ctx, ["developer"], { verified: true });
    if (ag.status !== "accepted") throw new HttpError(409, "Pindaian tanda tangan basah hanya untuk perjanjian yang sudah disetujui");
    const file = await readPrivateFile(ctx);
    const path = `private/pks/${ag.id}/${hex(12)}`;
    await col("private_blobs").insertOne({ path, ...sealBlob(file.data), content_type: file.contentType, size: file.data.length, owner: ag.developer_id, created_at: nowIso() });
    if (ag.scan_path) await col("private_blobs").deleteOne({ path: ag.scan_path });
    const set = { scan_path: path, scan_filename: file.filename, scan_sha256: sha256(file.data), scan_uploaded_at: nowIso(), scan_uploaded_by: isAdmin(a) ? ctx.adminEmail : a.name };
    await col("partner_agreements").updateOne({ id: ag.id }, { $set: set });
    await audit(ctx, "partner_agreement.scan_uploaded", "partner_agreements", ag.id, null, { filename: file.filename, sha256: set.scan_sha256 });
    if (!isAdmin(a)) await notify(["admin"], { title: `Pindaian PKS ${ag.code} diunggah`, body: ag.developer.company_name, link: "/admin/dashboard?menu=partners" });
    return view({ ...ag, ...set });
  });

  route("GET", "/api/partner-agreements/:id/scan", async (ctx) => {
    const { ag } = await loadAgreement(ctx, ctx.params.id);
    if (!ag.scan_path) throw new HttpError(404, "Belum ada pindaian");
    await audit(ctx, "partner_agreement.scan_downloaded", "partner_agreements", ag.id, null, null);
    return sendBlob(ag.scan_path, ag.scan_filename || `${ag.code}.pdf`);
  });

  // --- publication gate -----------------------------------------------------------
  // Returns a checklist row for publishCheck, or null while no template is published
  // (the requirement starts the moment admin publishes the PKS template).
  async function publishItem(p) {
    if (!(await publishedTemplate())) return null;
    const list = await col("partner_agreements").find({ developer_id: p.developer_id, status: "accepted" }, NO_ID).toArray();
    const now = nowIso();
    const okAg = list.some((ag) => isActive(ag, now) && covers(ag, p.id));
    return ["partner", "Developer punya perjanjian kerja sama (PKS) aktif yang mencakup proyek ini", okAg];
  }

  const prevDelete = hooks.afterUserDelete;
  hooks.afterUserDelete = async (userId) => {
    if (prevDelete) await prevDelete(userId);
    // Signed scans are private_blobs with owner = developer, removed by the marketplace hook.
    await col("partner_agreements").deleteMany({ developer_id: userId });
  };

  return { publishItem, breakdown, LIMITS };
}

module.exports = { register, LIMITS, TRIGGERS, DEFAULT_BODY, REQUIRED };
