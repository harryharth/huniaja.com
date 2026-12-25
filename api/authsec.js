"use strict";
// Keamanan login (25-12-2026): verifikasi email, lupa password, kode login admin.
//
// Semua email lewat ops.sendDirect (Resend; EMAIL_API_KEY + EMAIL_FROM). Bila email belum aktif:
//  - verifikasi email TIDAK dijadikan syarat (tidak ada yang terkunci), admin melihat peringatan;
//  - lupa password tetap menjawab sama, tetapi tidak ada email yang terkirim;
//  - kode login admin dilewati (admin tetap bisa masuk dengan password), admin melihat peringatan.
// Bila email aktif tetapi pengiriman kode admin gagal, login admin ditolak dengan pesan jelas.
// Jalan keluar darurat: pemilik hosting mengisi ADMIN_LOGIN_CODE=off di hPanel (lalu deploy ulang),
// dan perangkat yang sudah diingat (30 hari) tetap bisa masuk tanpa kode.
//
// Token dan kode hanya disimpan sebagai hash SHA-256; nilai aslinya hanya ada di email.
//
// Rute:
//   POST /api/auth/email/send-verification   (masuk) kirim/kirim ulang link verifikasi, 24 jam
//   POST /api/auth/email/verify {token}        (publik) tandai email terverifikasi, sekali pakai
//   POST /api/auth/password/forgot {email}     (publik) jawaban selalu sama; link reset 1 jam
//   POST /api/auth/password/reset {token, password}  ganti password, semua sesi keluar
//   POST /api/admin/login/verify {challenge_id, code, remember}  langkah kedua login admin
//   GET  /api/admin/login-security             (admin) status untuk banner peringatan
const crypto = require("crypto");

const VERIFY_HOURS = 24;
const RESET_MINUTES = 60;
const CODE_MINUTES = 10;
const CODE_MAX_TRIES = 5;
const DEVICE_DAYS = 30;
const FORGOT_MESSAGE = "Jika email terdaftar, tautan untuk mengatur ulang password sudah kami kirim.";

const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const sameHex = (a, b) => {
  const x = Buffer.from(String(a), "hex");
  const y = Buffer.from(String(b), "hex");
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};
const newToken = () => crypto.randomBytes(32).toString("base64url");
const maskEmail = (e) => {
  const [n, d] = String(e).split("@");
  if (!d) return "";
  return `${n.slice(0, 2)}${"*".repeat(Math.max(1, n.length - 2))}@${d}`;
};

function register(deps) {
  const { route, col, HttpError, readJson, limiter, ipOf, currentUser, requireAdmin, audit, hashPassword, emailReady, siteUrl } = deps;
  const { uuid, nowIso, str } = deps.util;
  const env = deps.env || process.env;
  const ops = () => (typeof deps.ops === "function" ? deps.ops() : deps.ops);
  const codeOff = () => String(env.ADMIN_LOGIN_CODE || "").trim().toLowerCase() === "off";

  async function send(msg) {
    const o = ops();
    if (!o || !o.sendDirect) return "disabled";
    try {
      return await o.sendDirect({ category: "account", ...msg });
    } catch (e) {
      return "failed";
    }
  }

  // --- verifikasi email -----------------------------------------------------------------
  const isVerified = (u) => !!(u && (u.email_verified === true || u.test_account));

  // Dipakai rute lain: tolak aksi penting bila email pengguna belum terverifikasi.
  // Tidak mengunci siapa pun selama layanan email belum aktif.
  function emailGate(u, what) {
    if (!emailReady() || isVerified(u)) return;
    throw new HttpError(403, `Verifikasi email Anda dulu sebelum ${what}. Buka Profil lalu tekan "Kirim link verifikasi".`);
  }
  // Untuk admin yang menyetujui akun/proyek orang lain.
  function ownerGate(u, what) {
    if (!emailReady() || isVerified(u)) return;
    throw new HttpError(409, `Email pemilik akun belum diverifikasi, jadi ${what} belum bisa. Minta pengguna membuka link verifikasi di emailnya (Profil → Kirim link verifikasi).`);
  }

  async function issueVerify(user) {
    if (!emailReady()) return "disabled";
    await col("auth_tokens").deleteMany({ kind: "verify_email", user_id: user.user_id, used_at: null });
    const token = newToken();
    await col("auth_tokens").insertOne({
      id: uuid(), kind: "verify_email", user_id: user.user_id, email: user.email, token_hash: sha(token),
      created_at: nowIso(), expires_at: new Date(Date.now() + VERIFY_HOURS * 3600 * 1000), used_at: null,
    });
    return send({
      to: user.email,
      title: "Verifikasi email akun Huniaja Anda",
      body: [
        `Halo ${user.name || ""}, tekan tombol di bawah untuk memastikan email ini milik Anda.`,
        `Tautan berlaku ${VERIFY_HOURS} jam dan hanya bisa dipakai sekali.`,
        "Kalau Anda tidak mendaftar di Huniaja, abaikan email ini.",
      ].join("\n"),
      link: `${siteUrl}/verifikasi-email?token=${token}`,
      cta: "Verifikasi email",
    });
  }

  // Dipanggil sesudah pendaftaran. Tidak pernah menggagalkan pendaftaran.
  async function onRegistered(user) {
    try {
      return await issueVerify(user);
    } catch (e) {
      return "failed";
    }
  }

  route("POST", "/api/auth/email/send-verification", async (ctx) => {
    const u = await currentUser(ctx);
    if (isVerified(u)) return { ok: true, already: true };
    if (!emailReady()) throw new HttpError(409, "Pengiriman email belum diaktifkan Huniaja. Akun Anda tetap bisa dipakai seperti biasa.");
    limiter.hit("everify:" + u.user_id, 3, 3600 * 1000);
    const status = await issueVerify(u);
    if (status !== "sent") throw new HttpError(502, "Email belum terkirim. Coba lagi beberapa menit lagi.");
    await audit(ctx, "user.verify_email_sent", "users", u.user_id);
    return { ok: true, status, email: u.email };
  });

  async function useToken(kind, token) {
    const t = str(token).trim();
    if (t.length < 20 || t.length > 200) throw new HttpError(400, "Tautan tidak berlaku. Minta tautan baru.");
    const rec = await col("auth_tokens").findOne({ kind, token_hash: sha(t) });
    if (!rec || rec.used_at || new Date(rec.expires_at) < new Date()) throw new HttpError(400, "Tautan tidak berlaku atau sudah kedaluwarsa. Minta tautan baru.");
    // Sekali pakai, aman dari dua klik bersamaan.
    const claim = await col("auth_tokens").updateOne({ id: rec.id, used_at: null }, { $set: { used_at: nowIso() } });
    if (!claim.matchedCount) throw new HttpError(400, "Tautan ini sudah dipakai. Minta tautan baru.");
    return rec;
  }

  route("POST", "/api/auth/email/verify", async (ctx) => {
    limiter.hit("everifyip:" + ipOf(ctx.req), 30, 3600 * 1000);
    const b = await readJson(ctx.req);
    const rec = await useToken("verify_email", b.token);
    const user = await col("users").findOne({ user_id: rec.user_id });
    // Email akun berubah sejak tautan dibuat: tautan lama tidak berlaku.
    if (!user || String(user.email).toLowerCase() !== String(rec.email).toLowerCase()) {
      throw new HttpError(400, "Tautan tidak berlaku. Minta tautan baru dari Profil.");
    }
    await col("users").updateOne({ user_id: user.user_id }, { $set: { email_verified: true, email_verified_at: nowIso() } });
    ctx.actor = { kind: "user", id: user.user_id, email: user.email, role: user.role };
    await audit(ctx, "user.email_verified", "users", user.user_id);
    return { ok: true, email: user.email };
  });

  // --- lupa password ---------------------------------------------------------------------
  route("POST", "/api/auth/password/forgot", async (ctx) => {
    limiter.hit("forgotip:" + ipOf(ctx.req), 10, 3600 * 1000);
    const b = await readJson(ctx.req);
    const email = str(b.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new HttpError(400, "Masukkan alamat email yang valid.");
    // Batas per email dihitung diam-diam: jawaban tetap sama agar tidak bisa dipakai menebak email.
    const k = "forgot:" + email;
    const allowed = limiter.count(k) < 3;
    if (allowed) limiter.add(k, 3600 * 1000);
    const user = allowed ? await col("users").findOne({ email }) : null;
    if (user && user.status !== "suspended" && emailReady()) {
      await col("auth_tokens").deleteMany({ kind: "password_reset", user_id: user.user_id, used_at: null });
      const token = newToken();
      await col("auth_tokens").insertOne({
        id: uuid(), kind: "password_reset", user_id: user.user_id, email: user.email, token_hash: sha(token),
        created_at: nowIso(), expires_at: new Date(Date.now() + RESET_MINUTES * 60 * 1000), used_at: null, ip: ipOf(ctx.req),
      });
      // Tidak ditunggu: waktu jawaban sama untuk email terdaftar maupun tidak.
      const p = send({
        to: user.email,
        title: "Atur ulang password Huniaja",
        body: [
          "Ada permintaan untuk mengatur ulang password akun Huniaja dengan email ini.",
          `Tautan berlaku ${RESET_MINUTES} menit dan hanya bisa dipakai sekali. Setelah password diganti, akun keluar dari semua perangkat.`,
          "Kalau Anda tidak memintanya, abaikan email ini; password Anda tidak berubah.",
        ].join("\n"),
        link: `${siteUrl}/reset-password?token=${token}`,
        cta: "Buat password baru",
      });
      if (deps.track) deps.track(p);
      ctx.actor = { kind: "public", email };
      await audit(ctx, "user.password_reset_requested", "users", user.user_id);
    }
    return { ok: true, message: FORGOT_MESSAGE };
  });

  route("POST", "/api/auth/password/reset", async (ctx) => {
    limiter.hit("resetip:" + ipOf(ctx.req), 20, 3600 * 1000);
    const b = await readJson(ctx.req);
    const pw = str(b.password);
    if (pw.length < 8) throw new HttpError(400, "Password minimal 8 karakter.");
    if (pw.length > 200) throw new HttpError(400, "Password terlalu panjang.");
    const rec = await useToken("password_reset", b.token);
    const user = await col("users").findOne({ user_id: rec.user_id });
    if (!user || String(user.email).toLowerCase() !== String(rec.email).toLowerCase()) throw new HttpError(400, "Tautan tidak berlaku. Minta tautan baru.");
    if (user.status === "suspended") throw new HttpError(403, "Akun ini dinonaktifkan. Hubungi tim Huniaja.");
    // Membuka tautan dari email juga membuktikan email ini milik pengguna.
    await col("users").updateOne({ user_id: user.user_id }, {
      $set: { password_hash: await hashPassword(pw), password_changed_at: nowIso(), email_verified: true, email_verified_at: user.email_verified_at || nowIso(), auth_type: user.auth_type || "password" },
    });
    await col("user_sessions").deleteMany({ user_id: user.user_id });
    await col("auth_tokens").deleteMany({ kind: "password_reset", user_id: user.user_id, used_at: null });
    ctx.actor = { kind: "user", id: user.user_id, email: user.email, role: user.role };
    await audit(ctx, "user.password_reset", "users", user.user_id);
    return { ok: true, message: "Password berhasil diganti. Silakan masuk dengan password baru." };
  });

  // --- kode login admin ------------------------------------------------------------------
  async function deviceOk(email, deviceToken) {
    const t = str(deviceToken).trim();
    if (t.length < 20 || t.length > 200) return false;
    const d = await col("admin_devices").findOne({ email, token_hash: sha(t) });
    if (!d || new Date(d.expires_at) < new Date()) return false;
    await col("admin_devices").updateOne({ id: d.id }, { $set: { last_used_at: nowIso() } });
    return true;
  }

  // Dipanggil oleh POST /api/admin/login sesudah password benar.
  // null = boleh langsung dapat sesi; objek = minta kode dulu.
  async function adminLoginStep(ctx, admin, body) {
    const email = admin.email;
    if (codeOff()) {
      ctx.loginCode = "off";
      return null;
    }
    if (await deviceOk(email, body.device_token)) {
      ctx.loginCode = "device";
      return null;
    }
    if (!emailReady()) {
      ctx.loginCode = "email_off";
      return null;
    }
    limiter.hit("admcode:" + email, 8, 15 * 60 * 1000);
    const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
    const id = uuid();
    await col("admin_login_challenges").deleteMany({ email, used_at: null });
    await col("admin_login_challenges").insertOne({
      id, email, code_hash: sha(id + ":" + code), attempts: 0, created_at: nowIso(),
      expires_at: new Date(Date.now() + CODE_MINUTES * 60 * 1000), used_at: null, ip: ipOf(ctx.req),
    });
    const status = await send({
      to: email,
      title: `Kode masuk admin Huniaja: ${code}`,
      body: [
        `Kode masuk Anda: ${code}`,
        `Berlaku ${CODE_MINUTES} menit. Jangan berikan kode ini kepada siapa pun, termasuk yang mengaku tim Huniaja.`,
        "Kalau Anda tidak sedang masuk ke panel admin, segera ganti password admin Anda.",
      ].join("\n"),
      link: `${siteUrl}/admin/login`,
      cta: "Buka halaman masuk admin",
    });
    if (status !== "sent") {
      await col("admin_login_challenges").deleteOne({ id });
      ctx.actor = { kind: "admin", id: "admin:" + email, email, role: admin.role || "super_admin" };
      await audit(ctx, "admin.login_code_failed", "admin_user", email, null, { status });
      throw new HttpError(503, "Kode masuk tidak bisa dikirim karena layanan email sedang bermasalah. Coba lagi beberapa menit lagi. Bila tetap gagal, pemilik hosting dapat mematikan sementara langkah kode di hPanel (ADMIN_LOGIN_CODE=off).");
    }
    return { code_required: true, challenge_id: id, email_hint: maskEmail(email), expires_in: CODE_MINUTES * 60 };
  }

  route("POST", "/api/admin/login/verify", async (ctx) => {
    limiter.hit("admcodeip:" + ipOf(ctx.req), 30, 15 * 60 * 1000);
    const b = await readJson(ctx.req);
    const code = str(b.code).replace(/\D/g, "");
    const ch = await col("admin_login_challenges").findOne({ id: str(b.challenge_id) });
    if (!ch || ch.used_at || new Date(ch.expires_at) < new Date()) throw new HttpError(400, "Kode sudah tidak berlaku. Masuk ulang untuk minta kode baru.");
    if (ch.attempts >= CODE_MAX_TRIES) {
      await col("admin_login_challenges").deleteOne({ id: ch.id });
      throw new HttpError(429, "Terlalu banyak kode salah. Masuk ulang untuk minta kode baru.");
    }
    if (code.length !== 6 || !sameHex(sha(ch.id + ":" + code), ch.code_hash)) {
      await col("admin_login_challenges").updateOne({ id: ch.id }, { $inc: { attempts: 1 } });
      const doc = await col("admin_login_challenges").findOne({ id: ch.id });
      const left = CODE_MAX_TRIES - ((doc && doc.attempts) || ch.attempts + 1);
      ctx.actor = { kind: "public", email: ch.email };
      await audit(ctx, "admin.login_code_wrong", "admin_user", ch.email);
      if (left <= 0) {
        await col("admin_login_challenges").deleteOne({ id: ch.id });
        throw new HttpError(429, "Terlalu banyak kode salah. Masuk ulang untuk minta kode baru.");
      }
      throw new HttpError(400, `Kode salah. Sisa percobaan: ${left}.`);
    }
    const claim = await col("admin_login_challenges").updateOne({ id: ch.id, used_at: null }, { $set: { used_at: nowIso() } });
    if (!claim.matchedCount) throw new HttpError(400, "Kode sudah dipakai. Masuk ulang.");
    const admin = await col("admin_users").findOne({ email: ch.email });
    if (!admin) throw new HttpError(401, "Akun admin tidak ditemukan");
    let device_token = "";
    if (b.remember === true) {
      device_token = newToken();
      await col("admin_devices").insertOne({
        id: uuid(), email: ch.email, token_hash: sha(device_token), created_at: nowIso(), last_used_at: nowIso(),
        expires_at: new Date(Date.now() + DEVICE_DAYS * 86400 * 1000), ip: ipOf(ctx.req),
        user_agent: str(ctx.req.headers["user-agent"]).slice(0, 200),
      });
    }
    ctx.loginCode = "code";
    const token = await deps.issueAdminSession(ctx, admin);
    return device_token ? { token, device_token } : { token };
  });

  function securityStatus() {
    const warnings = [];
    if (!emailReady()) {
      warnings.push("Layanan email belum aktif (EMAIL_API_KEY dan EMAIL_FROM kosong): verifikasi email pengguna belum diwajibkan, lupa password tidak mengirim email, dan admin masuk tanpa kode.");
    } else if (codeOff()) {
      warnings.push("Kode login admin sedang dimatikan (ADMIN_LOGIN_CODE=off). Hapus variabel itu di hPanel bila layanan email sudah normal.");
    }
    return {
      email_ready: emailReady(),
      email_verification: emailReady() ? "wajib untuk booking dan persetujuan" : "belum diwajibkan (email belum aktif)",
      admin_login_code: codeOff() ? "dimatikan" : emailReady() ? "aktif" : "dilewati (email belum aktif)",
      warnings,
    };
  }

  route("GET", "/api/admin/login-security", async (ctx) => {
    await requireAdmin(ctx);
    return securityStatus();
  });

  // Admin ganti password: perangkat yang diingat ikut dilupakan.
  async function forgetDevices(email) {
    await col("admin_devices").deleteMany({ email });
  }

  return { emailGate, ownerGate, isVerified, onRegistered, adminLoginStep, securityStatus, forgetDevices };
}

module.exports = { register, sha, maskEmail };
