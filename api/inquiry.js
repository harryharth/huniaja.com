"use strict";

// Inquiry investor dan mitra strategis (halaman /investor-partnership).
//
// GET  /api/investor-inquiry   Frontend memeriksa apakah formulir aktif. Kalau rute ini belum ada
//                              (server belum diperbarui) atau gagal, frontend tetap menampilkan tombol email.
// POST /api/investor-inquiry   Validasi isian, batas laju per IP dan per email, kolom jebakan "_hp".
//                              Disimpan ke koleksi "submissions" dengan type "investor", jadi tampil di
//                              dashboard admin menu Pengajuan. Notifikasi email ke INQUIRY_EMAIL_TO
//                              (bawaan halo@huniaja.com) lewat Resend bila EMAIL_API_KEY dan EMAIL_FROM
//                              sudah diisi. Gagal kirim email tidak menggagalkan penyimpanan.

const INVESTOR_TYPES = [
  "Investor individu",
  "Angel investor",
  "Venture capital",
  "Family office",
  "Korporasi / investor strategis",
  "Lembaga keuangan / perbankan",
  "Developer properti",
  "Mitra kerja sama lain",
];

const RANGES = ["Belum ditentukan", "Di bawah Rp1 miliar", "Rp1–5 miliar", "Rp5–25 miliar", "Di atas Rp25 miliar"];

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i;

function register(h) {
  const { route, col, HttpError, readJson, limiter, ipOf, util } = h;
  const { uuid, nowIso, str } = util;
  const clip = (v, n) => str(typeof v === "string" ? v : "").trim().slice(0, n);
  const notifyTo = () => String(process.env.INQUIRY_EMAIL_TO || "halo@huniaja.com").trim();

  route("GET", "/api/investor-inquiry", async () => ({ enabled: true, investor_types: INVESTOR_TYPES, ranges: RANGES }));

  route("POST", "/api/investor-inquiry", async (ctx) => {
    limiter.hit("inv:" + ipOf(ctx.req), 5, 3600 * 1000);
    const b = await readJson(ctx.req);
    // Kolom jebakan: tidak terlihat manusia. Terisi = bot; jawab seolah berhasil tanpa menyimpan.
    if (clip(b._hp, 200)) return { ok: true };

    const f = {
      name: clip(b.name, 120),
      company: clip(b.company, 160),
      email: clip(b.email, 200).toLowerCase(),
      investor_type: clip(b.investor_type, 80),
      country: clip(b.country, 80),
      whatsapp: clip(b.whatsapp, 30),
      range: clip(b.range, 80),
      plan: clip(b.plan, 3000),
    };
    const bad = (msg) => {
      throw new HttpError(400, msg);
    };
    if (f.name.length < 2) bad("Isi nama lengkap");
    if (f.company.length < 2) bad("Isi nama perusahaan atau institusi");
    if (!EMAIL_RE.test(f.email)) bad("Alamat email tidak valid");
    if (!INVESTOR_TYPES.includes(f.investor_type)) bad("Pilih tipe investor atau mitra");
    if (f.country.length < 2) bad("Isi negara");
    const digits = f.whatsapp.replace(/\D/g, "");
    if (!/^\+?[\d\s().-]+$/.test(f.whatsapp) || digits.length < 8 || digits.length > 15) bad("Nomor WhatsApp tidak valid");
    if (f.range && !RANGES.includes(f.range)) bad("Pilih kisaran minat investasi dari daftar");
    if (f.plan.length < 20) bad("Ceritakan rencana kolaborasi minimal 20 karakter");
    if (b.consent !== true) bad("Setujui penggunaan data untuk menindaklanjuti inquiry");
    limiter.hit("invmail:" + f.email, 3, 24 * 3600 * 1000);

    const at = nowIso();
    const rec = {
      id: uuid(),
      type: "investor",
      payload: { ...f, subject: "Inquiry investor" },
      user_id: null,
      status: "new",
      notes: "",
      created_at: at,
      updated_at: at,
    };
    await col("submissions").insertOne({ ...rec });

    // h.ops diisi setelah modul marketplace terdaftar (di sana layanan email dibuat).
    let email = "disabled";
    try {
      const ops = typeof h.ops === "function" ? h.ops() : h.ops;
      if (ops && ops.sendDirect) {
        email = await ops.sendDirect({
          to: notifyTo(),
          title: `Inquiry investor: ${f.name} (${f.company})`,
          body: [
            "Ada inquiry baru dari halaman Investor & Partnership.",
            `Nama: ${f.name}`,
            `Perusahaan / institusi: ${f.company}`,
            `Tipe: ${f.investor_type}`,
            `Negara: ${f.country}`,
            `Email: ${f.email}`,
            `WhatsApp: ${f.whatsapp}`,
            `Kisaran minat: ${f.range || "-"}`,
            `Rencana kolaborasi: ${f.plan}`,
          ].join("\n"),
          link: "/admin/dashboard",
          cta: "Buka dashboard admin",
          category: "account",
        });
      }
    } catch (e) {
      email = "failed";
    }
    await col("submissions").updateOne({ id: rec.id }, { $set: { notify_email: email } });
    return { ok: true };
  });
}

module.exports = { register, INVESTOR_TYPES, RANGES };
