/* Phase 4: payment gateway, payment orders, webhooks, reconciliation, refunds,
 * commission agreements, commission triggers and payouts.
 *
 * Money rules:
 * - A bill ("payments" record) is only paid when the gateway says so through a verified
 *   webhook or a status check, or when the developer verifies a manual transfer.
 *   The browser coming back from the payment page proves nothing.
 * - Huniaja keeps no wallet or escrow. The gateway account settles the money; going live
 *   needs a settlement structure agreed with the provider (PAYMENT_PRODUCTION_APPROVED).
 * - Every step is a separate record: payment order, gateway transaction, webhook event,
 *   allocation to the bill, refund, commission, commission payout.
 */
"use strict";
const crypto = require("crypto");

const ORDER_STATUS = {
  created: "Dibuat", pending: "Menunggu pembayaran", paid: "Dibayar", expired: "Kedaluwarsa", failed: "Gagal",
  cancelled: "Dibatalkan", refunded: "Dikembalikan", partially_refunded: "Dikembalikan sebagian", amount_mismatch: "Nominal tidak cocok",
};
const OPEN_ORDER = ["created", "pending"];
const REFUND_STATUS = {
  requested: "Diajukan", approved: "Disetujui", processing: "Diproses", completed: "Selesai", rejected: "Ditolak", failed: "Gagal",
};
const COMMISSION_TRIGGERS = {
  booking_confirmed: "Booking dikonfirmasi",
  first_payment: "Pembayaran pertama terverifikasi",
  dp_paid: "Uang muka (DP) lunas",
  akad_completed: "Akad selesai",
  completed: "Transaksi selesai",
};
const COMMISSION_STATUS = {
  potential: "Potensial", eligible: "Berhak dibayar", approved: "Disetujui", partially_paid: "Dibayar sebagian", paid: "Dibayar", cancelled: "Dibatalkan",
};

// ---------------------------------------------------------------------------
// Gateway adapters. Each one says what it can do; nothing assumes every method exists.
// ---------------------------------------------------------------------------
function midtransAdapter(conf, fetchImpl) {
  const prod = conf.env === "production";
  const snapBase = prod ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com";
  const apiBase = prod ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com";
  const auth = "Basic " + Buffer.from(conf.serverKey + ":").toString("base64");
  async function call(method, url, body, extraHeaders = {}) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const r = await fetchImpl(url, {
        method, signal: ctrl.signal,
        headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: auth, ...extraHeaders },
        body: body ? JSON.stringify(body) : undefined,
      });
      let json = {};
      try {
        json = await r.json();
      } catch (e) {
        json = {};
      }
      return { httpStatus: r.status, ok: r.ok, json };
    } finally {
      clearTimeout(timer);
    }
  }
  // Midtrans transaction_status → our order status.
  function normalize(j) {
    const s = String(j.transaction_status || "");
    let status = "pending";
    if (s === "settlement") status = "paid";
    else if (s === "capture") status = j.fraud_status === "challenge" ? "pending" : j.fraud_status === "deny" ? "failed" : "paid";
    else if (s === "pending" || s === "authorize") status = "pending";
    else if (s === "expire") status = "expired";
    else if (s === "cancel" || s === "deny" || s === "failure") status = s === "cancel" ? "cancelled" : "failed";
    else if (s === "refund") status = "refunded";
    else if (s === "partial_refund") status = "partially_refunded";
    const va = (j.va_numbers && j.va_numbers[0]) || null;
    return {
      status, provider_status: s, fraud_status: j.fraud_status || "", gross_amount: Number(j.gross_amount || 0),
      provider_txn_id: j.transaction_id || "", payment_type: j.payment_type || "", bank: va ? va.bank : j.bank || j.issuer || j.acquirer || "",
      transaction_time: j.transaction_time || "", settlement_time: j.settlement_time || "", expiry_time: j.expiry_time || "",
      status_code: String(j.status_code || ""), order_id: j.order_id || "",
    };
  }
  return {
    name: "midtrans",
    label: "Midtrans",
    env: conf.env,
    capabilities: ["payment_link", "virtual_account", "qris", "bank_transfer", "ewallet", "card", "refund", "webhook", "status_check"],
    // Methods that Midtrans can refund through its API; the rest is refunded by transfer.
    refundableTypes: ["credit_card", "gopay", "shopeepay", "qris", "akulaku", "kredivo"],
    async createCharge(o) {
      const body = {
        transaction_details: { order_id: o.order_id, gross_amount: o.amount },
        item_details: [{ id: o.payment_id.slice(0, 50), price: o.amount, quantity: 1, name: o.description.slice(0, 50) }],
        customer_details: { first_name: (o.customer.name || "Pembeli").slice(0, 60), email: o.customer.email || undefined, phone: o.customer.phone || undefined },
        expiry: { unit: "hour", duration: o.expiry_hours },
        callbacks: { finish: o.finish_url },
      };
      const r = await call("POST", `${snapBase}/snap/v1/transactions`, body, { "X-Override-Notification": o.notify_url });
      if (!r.ok || !r.json.token) {
        const msg = (r.json.error_messages || []).join("; ") || `HTTP ${r.httpStatus}`;
        throw Object.assign(new Error("Midtrans menolak pembuatan pembayaran: " + msg), { gateway: true });
      }
      return { token: r.json.token, redirect_url: r.json.redirect_url };
    },
    async getStatus(orderId) {
      const r = await call("GET", `${apiBase}/v2/${encodeURIComponent(orderId)}/status`);
      if (String(r.json.status_code) === "404") return { status: "not_found" };
      if (!r.ok && !r.json.transaction_status) throw Object.assign(new Error(`Cek status Midtrans gagal (HTTP ${r.httpStatus})`), { gateway: true });
      return normalize(r.json);
    },
    async expire(orderId) {
      const r = await call("POST", `${apiBase}/v2/${encodeURIComponent(orderId)}/expire`);
      return r.json;
    },
    async refund(orderId, { refund_key, amount, reason }) {
      const r = await call("POST", `${apiBase}/v2/${encodeURIComponent(orderId)}/refund`, { refund_key, amount, reason: reason.slice(0, 255) });
      const code = String(r.json.status_code || r.httpStatus);
      if (code !== "200" && code !== "201") throw Object.assign(new Error("Midtrans menolak refund: " + (r.json.status_message || code)), { gateway: true });
      return { provider_refund_id: r.json.refund_chargeback_id || r.json.refund_key || refund_key, raw_status: r.json.transaction_status || "" };
    },
    // Signature: SHA512(order_id + status_code + gross_amount + server_key).
    verifyNotification(b) {
      if (!b || !b.signature_key || !b.order_id) return false;
      const expect = crypto.createHash("sha512").update(`${b.order_id}${b.status_code}${b.gross_amount}${conf.serverKey}`).digest("hex");
      const a = Buffer.from(String(b.signature_key));
      const e = Buffer.from(expect);
      return a.length === e.length && crypto.timingSafeEqual(a, e);
    },
    normalize,
  };
}

function register(h) {
  const { route, col, cfg, HttpError, readJson, audit, limiter, ipOf, actor, isAdmin, loadTx, addEvent, notify, txParties,
    recalcPayments, systemCtx, runAtomic, S, isDupKey, readPrivateFile, sendBlob, userNames, flowIndex } = h;
  const { uuid, hex, nowIso, str, NO_ID, formatPrice } = h.util;
  const num = (v) => {
    const n = Number(String(v == null ? "" : v).replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : 0;
  };
  const fetchImpl = cfg.fetch || globalThis.fetch;
  const mconf = cfg.midtrans || {};

  // The gateway in use, or why there is none.
  function gateway() {
    if (!mconf.serverKey) return { enabled: false, reason: "Kunci Midtrans belum dipasang di server (MIDTRANS_SERVER_KEY)." };
    if (mconf.env === "production" && !mconf.productionApproved) {
      return { enabled: false, reason: "Mode produksi Midtrans belum disetujui (PAYMENT_PRODUCTION_APPROVED)." };
    }
    // Newer Midtrans accounts use the same "Mid-server-" prefix in sandbox and production, so the
    // key cannot tell them apart. Safety comes from MIDTRANS_ENV: in sandbox every call goes to the
    // sandbox hosts only, where a production key is simply refused.
    return { enabled: true, adapter: midtransAdapter(mconf, fetchImpl) };
  }
  const gatewayInfo = () => {
    const g = gateway();
    return g.enabled
      ? { enabled: true, provider: g.adapter.name, label: g.adapter.label, env: g.adapter.env, capabilities: g.adapter.capabilities, sandbox: g.adapter.env !== "production" }
      : { enabled: false, provider: "midtrans", reason: g.reason };
  };

  // ---------------------------------------------------------------------------
  // Invoices: issue history and cancellation
  // ---------------------------------------------------------------------------
  async function invoiceEvent(paymentId, status, by, note = "") {
    const inv = await col("invoices").findOne({ payment_id: paymentId }, NO_ID);
    if (!inv) return;
    const events = [...(inv.events || [{ at: inv.issued_at, status: "issued", by: "", note: "Invoice diterbitkan" }]), { at: nowIso(), status, by, note }];
    const set = { status, events, updated_at: nowIso() };
    if (status === "cancelled") set.cancelled_at = nowIso();
    if (status === "paid") set.paid_at = nowIso();
    await col("invoices").updateOne({ payment_id: paymentId }, { $set: set });
  }

  // ---------------------------------------------------------------------------
  // Applying a gateway status to an order (webhook, status check, reconciliation)
  // ---------------------------------------------------------------------------
  const receiptNo = () => `KW/${new Date().getFullYear()}/${hex(3).toUpperCase()}`;

  async function recordGatewayTxn(order, st, source) {
    if (!st.provider_txn_id) return;
    const doc = {
      order_id: order.order_id, payment_order_id: order.id, payment_id: order.payment_id, transaction_id: order.transaction_id,
      provider: order.provider, provider_txn_id: st.provider_txn_id, payment_type: st.payment_type, bank: st.bank,
      status: st.status, provider_status: st.provider_status, fraud_status: st.fraud_status, gross_amount: st.gross_amount,
      transaction_time: st.transaction_time, settlement_time: st.settlement_time, last_source: source, updated_at: nowIso(),
    };
    const cur = await col("payment_transactions").findOne({ provider: order.provider, provider_txn_id: st.provider_txn_id }, NO_ID);
    if (cur) await col("payment_transactions").updateOne({ id: cur.id }, { $set: doc });
    else await col("payment_transactions").insertOne({ id: "ptx_" + hex(6), ...doc, created_at: nowIso() });
  }

  // Returns what changed. Idempotent: applying the same status twice changes nothing.
  async function applyGatewayStatus(order, st, source) {
    await recordGatewayTxn(order, st, source);
    const ctx = systemCtx();
    if (st.status === "not_found" || st.status === order.status) {
      if (st.settlement_time && order.status === "paid" && !order.settled_at) {
        await col("payment_orders").updateOne({ id: order.id }, { $set: { settled_at: st.settlement_time, updated_at: nowIso() } });
      }
      return { changed: false };
    }
    const tx = await col("transactions").findOne({ id: order.transaction_id }, NO_ID);
    if (st.status === "paid") {
      if (Math.round(st.gross_amount) !== Math.round(order.amount)) {
        const r = await col("payment_orders").updateOne({ id: order.id, status: { $in: [...OPEN_ORDER, "expired", "failed", "cancelled"] } },
          { $set: { status: "amount_mismatch", gateway_amount: st.gross_amount, active_lock: false, updated_at: nowIso() } });
        if (r.matchedCount) {
          await audit(ctx, "payment_order.amount_mismatch", "payment_orders", order.id, { amount: order.amount }, { gateway_amount: st.gross_amount, source });
          await notify(["admin"], { title: `Nominal pembayaran tidak cocok ${order.order_id}`, body: `Tagihan ${formatPrice(order.amount)}, gateway ${formatPrice(st.gross_amount)}. Periksa manual.`, tx, kind: "warning" });
        }
        return { changed: !!r.matchedCount, mismatch: true };
      }
      let outcome = null;
      await runAtomic(async (session) => {
        // Only one webhook / check can move the order to paid.
        const r = await col("payment_orders").updateOne({ id: order.id, status: { $in: [...OPEN_ORDER, "expired", "failed", "cancelled"] } }, { $set: {
          status: "paid", paid_at: nowIso(), settled_at: st.settlement_time || "", payment_type: st.payment_type, bank: st.bank,
          provider_txn_id: st.provider_txn_id, active_lock: false, updated_at: nowIso(),
        } }, S(session));
        if (!r.matchedCount) return;
        const bill = await col("payments").findOne({ id: order.payment_id }, NO_ID);
        // The bill was already settled another way (manual transfer) or cancelled: the money
        // must not count for the transaction; it is flagged so it can be refunded.
        if (!bill || bill.status === "verified" || bill.status === "cancelled") {
          await col("payment_orders").updateOne({ id: order.id }, { $set: { duplicate_payment: true } }, S(session));
          outcome = "duplicate";
          return;
        }
        const set = {
          status: "verified", method: `gateway_${order.provider}`, gateway_order_id: order.order_id, payment_type: st.payment_type,
          verified_by: "Midtrans (otomatis)", verified_at: nowIso(), receipt_number: receiptNo(), updated_at: nowIso(),
          history: [...(bill.history || []), { at: nowIso(), by: "Midtrans", action: `Dibayar lewat ${st.payment_type || "gateway"} (order ${order.order_id})` }],
        };
        await col("payments").updateOne({ id: bill.id }, { $set: set }, S(session));
        await col("payment_allocations").insertOne({
          id: "pal_" + hex(6), payment_order_id: order.id, order_id: order.order_id, payment_id: bill.id, transaction_id: order.transaction_id,
          amount: order.amount, source, allocated_at: nowIso(),
        }, S(session));
        outcome = "paid";
      });
      if (!outcome) return { changed: false };
      if (outcome === "duplicate") {
        await audit(ctx, "payment_order.duplicate_payment", "payment_orders", order.id, null, { order_id: order.order_id });
        await notify(["admin", tx && tx.developer_id], { title: `Pembayaran perlu dikembalikan ${order.order_id}`, body: "Dana masuk untuk tagihan yang sudah lunas atau sudah dibatalkan. Kembalikan dana ini ke pembeli (refund) lewat dashboard Midtrans atau transfer.", tx, kind: "warning" });
        return { changed: true, duplicate: true };
      }
      await invoiceEvent(order.payment_id, "paid", "Midtrans", `Dibayar lewat ${st.payment_type}`);
      if (tx) {
        const sums = await recalcPayments(tx);
        await addEvent(ctx, tx, { kind: "payment", to: "verified", note: `${order.description} ${formatPrice(order.amount)} dibayar lewat Midtrans (${st.payment_type || "gateway"}), order ${order.order_id}`, source: "payment_gateway" });
        await notify([tx.buyer_id, tx.developer_id], { title: `Pembayaran ${formatPrice(order.amount)} diterima`, body: `${order.description} untuk ${tx.code}. Sisa tagihan ${formatPrice(sums.outstanding)}.`, tx, kind: "success" });
        await notify([tx.agent_id], { title: `Pembayaran pembeli diterima`, body: `${order.description} pada ${tx.code} sudah terverifikasi.`, tx, kind: "success" });
        await evaluateCommission(ctx, { ...tx, ...sums });
      }
      await audit(ctx, "payment_order.paid", "payment_orders", order.id, { status: order.status }, { status: "paid", source, payment_type: st.payment_type });
      return { changed: true, paid: true };
    }
    if (order.status === "paid" && !["refunded", "partially_refunded"].includes(st.status)) {
      // A paid order never goes back to unpaid because of a late or out-of-order notification.
      return { changed: false, ignored: true };
    }
    const set = { status: st.status, updated_at: nowIso() };
    if (!OPEN_ORDER.includes(st.status)) set.active_lock = false;
    if (st.payment_type) set.payment_type = st.payment_type;
    const r = await col("payment_orders").updateOne({ id: order.id, status: order.status }, { $set: set });
    if (!r.matchedCount) return { changed: false };
    await audit(ctx, `payment_order.${st.status}`, "payment_orders", order.id, { status: order.status }, { status: st.status, source });
    if (tx && ["expired", "failed"].includes(st.status)) {
      await notify([tx.buyer_id], { title: `Pembayaran ${order.order_id} ${ORDER_STATUS[st.status].toLowerCase()}`, body: "Tagihan masih terbuka. Anda bisa membuat pembayaran baru.", tx, kind: "warning" });
    }
    return { changed: true };
  }

  // ---------------------------------------------------------------------------
  // Checkout: create (or reuse) a payment order for a bill
  // ---------------------------------------------------------------------------
  route("GET", "/api/payment-gateway", async () => gatewayInfo());

  route("POST", "/api/tx/:id/payments/:pid/checkout", async (ctx) => {
    const { tx, role, a } = await loadTx(ctx, ctx.params.id);
    if (!(role === "buyer" || role === "admin")) throw new HttpError(403, "Hanya pembeli yang membayar tagihan");
    if (tx.status !== "active") throw new HttpError(409, "Transaksi tidak aktif. Pembayaran tidak bisa dibuat.");
    const bill = await col("payments").findOne({ id: ctx.params.pid, transaction_id: tx.id }, NO_ID);
    if (!bill) throw new HttpError(404, "Tagihan tidak ditemukan");
    if (bill.status === "verified") throw new HttpError(409, "Tagihan ini sudah lunas");
    if (bill.status === "cancelled") throw new HttpError(409, "Tagihan ini dibatalkan");
    if (bill.status === "submitted") throw new HttpError(409, "Bukti transfer manual sedang diperiksa. Tunggu hasilnya sebelum membayar online.");
    const g = gateway();
    if (!g.enabled) throw new HttpError(503, "Pembayaran online belum aktif. " + g.reason);
    limiter.hit("checkout:" + (a.id || ipOf(ctx.req)), 30, 3600 * 1000);
    const b = await readJson(ctx.req).catch(() => ({}));
    const idemKey = str(ctx.req.headers["idempotency-key"] || b.idempotency_key).slice(0, 80);

    // Same request again (double click, retry): hand back the same order.
    if (idemKey) {
      const same = await col("payment_orders").findOne({ payment_id: bill.id, idempotency_key: idemKey }, NO_ID);
      if (same && same.redirect_url) return { ...same, reused: true };
    }
    // An open order for this bill that has not expired is reused.
    let open = await col("payment_orders").findOne({ payment_id: bill.id, active_lock: true }, NO_ID);
    if (open) {
      if (new Date(open.expires_at) > new Date() && open.redirect_url) return { ...open, reused: true };
      try {
        await applyGatewayStatus(open, await g.adapter.getStatus(open.order_id), "checkout_check");
      } catch (e) {
        /* status unknown: leave the old order, close it below */
      }
      open = await col("payment_orders").findOne({ id: open.id }, NO_ID);
      if (open.status === "paid") throw new HttpError(409, "Tagihan ini baru saja terbayar");
      if (OPEN_ORDER.includes(open.status)) {
        await col("payment_orders").updateOne({ id: open.id }, { $set: { status: "expired", active_lock: false, updated_at: nowIso() } });
      }
    }
    const buyer = (await userNames([tx.buyer_id])).get(tx.buyer_id) || {};
    const order = {
      id: "por_" + hex(6), order_id: `${bill.reference}-${hex(3).toUpperCase()}`.replace(/[^A-Za-z0-9\-_.~]/g, "").slice(0, 50),
      payment_id: bill.id, payment_reference: bill.reference, transaction_id: tx.id, transaction_code: tx.code,
      project_id: tx.project_id, unit_code: tx.unit_code, developer_id: tx.developer_id, buyer_id: tx.buyer_id,
      kind: bill.kind, description: bill.description, amount: bill.amount, currency: "IDR", provider: g.adapter.name, provider_env: g.adapter.env,
      status: "created", active_lock: true, idempotency_key: idemKey, created_by: a.id || a.email || "", created_at: nowIso(), updated_at: nowIso(),
      expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    };
    try {
      await col("payment_orders").insertOne({ ...order });
    } catch (e) {
      if (isDupKey(e)) throw new HttpError(409, "Pembayaran untuk tagihan ini sedang dibuat. Muat ulang halaman.");
      throw e;
    }
    let charge;
    try {
      charge = await g.adapter.createCharge({
        ...order, expiry_hours: 24,
        customer: { name: tx.buyer_name || buyer.name, email: buyer.email || tx.buyer_email, phone: buyer.phone || tx.buyer_phone },
        finish_url: `${cfg.publicSiteUrl}/dashboard?menu=transaksi&tx=${tx.id}&tab=bayar`,
        notify_url: `${cfg.publicApiUrl}/api/payments/webhooks/midtrans`,
      });
    } catch (e) {
      await col("payment_orders").updateOne({ id: order.id }, { $set: { status: "failed", active_lock: false, error: str(e.message).slice(0, 300), updated_at: nowIso() } });
      await audit(ctx, "payment_order.create_failed", "payment_orders", order.id, null, { error: e.message });
      throw new HttpError(502, e.gateway ? e.message : "Gateway pembayaran tidak bisa dihubungi. Coba lagi sebentar.");
    }
    const set = { status: "pending", token: charge.token, redirect_url: charge.redirect_url, updated_at: nowIso() };
    await col("payment_orders").updateOne({ id: order.id }, { $set: set });
    await audit(ctx, "payment_order.created", "payment_orders", order.id, null, { order_id: order.order_id, amount: order.amount, payment_id: bill.id });
    await addEvent(ctx, tx, { kind: "payment", to: "pending", note: `Pembayaran online dibuat untuk ${bill.description} ${formatPrice(bill.amount)} (order ${order.order_id})` });
    return { ...order, ...set };
  });

  // Status check from the payment page ("I have paid"): asks the gateway, never trusts the browser.
  route("POST", "/api/payment-orders/:id/check", async (ctx) => {
    const order = await col("payment_orders").findOne({ id: ctx.params.id }, NO_ID);
    if (!order) throw new HttpError(404, "Pembayaran tidak ditemukan");
    const { role } = await loadTx(ctx, order.transaction_id);
    if (role === "agent") throw new HttpError(403, "Agen tidak bisa memeriksa pembayaran ini");
    limiter.hit("paycheck:" + ipOf(ctx.req), 60, 3600 * 1000);
    const g = gateway();
    if (!g.enabled) throw new HttpError(503, g.reason);
    const st = await g.adapter.getStatus(order.order_id).catch((e) => {
      throw new HttpError(502, e.message);
    });
    const res = await applyGatewayStatus(order, st, "manual_check");
    const fresh = await col("payment_orders").findOne({ id: order.id }, { projection: { _id: 0, token: 0 } });
    return { ...fresh, status_label: ORDER_STATUS[fresh.status], changed: res.changed };
  });

  // ---------------------------------------------------------------------------
  // Webhook (Midtrans HTTP notification)
  // ---------------------------------------------------------------------------
  route("POST", "/api/payments/webhooks/midtrans", async (ctx) => {
    limiter.hit("webhook:" + ipOf(ctx.req), 600, 3600 * 1000);
    const g = gateway();
    const b = await readJson(ctx.req).catch(() => null);
    if (!b) throw new HttpError(400, "Body tidak valid");
    const eventBase = {
      provider: "midtrans", order_id: str(b.order_id).slice(0, 60), transaction_status: str(b.transaction_status).slice(0, 40),
      status_code: str(b.status_code).slice(0, 10), provider_txn_id: str(b.transaction_id).slice(0, 80), gross_amount: str(b.gross_amount).slice(0, 30),
      ip: ipOf(ctx.req), received_at: nowIso(),
    };
    if (!g.enabled || !g.adapter.verifyNotification(b)) {
      await col("payment_webhook_events").insertOne({ id: "whe_" + hex(6), ...eventBase, signature_valid: false, outcome: "rejected" });
      await audit(ctx, "payment_webhook.rejected", "payment_webhook_events", eventBase.order_id, null, { reason: g.enabled ? "bad_signature" : "gateway_disabled", ip: eventBase.ip });
      throw new HttpError(401, "Tanda tangan notifikasi tidak valid");
    }
    // Same notification delivered again → no second effect.
    const dedupe = crypto.createHash("sha256").update([b.order_id, b.transaction_id, b.transaction_status, b.status_code, b.fraud_status || "", b.settlement_time || ""].join("|")).digest("hex");
    const order = await col("payment_orders").findOne({ order_id: str(b.order_id) }, NO_ID);
    const event = { id: "whe_" + hex(6), ...eventBase, dedupe_key: dedupe, signature_valid: true, payment_order_id: order ? order.id : "", transaction_id: order ? order.transaction_id : "", outcome: "received" };
    if (await col("payment_webhook_events").findOne({ dedupe_key: dedupe }, NO_ID)) return { ok: true, duplicate: true };
    try {
      await col("payment_webhook_events").insertOne({ ...event });
    } catch (e) {
      if (isDupKey(e)) return { ok: true, duplicate: true };
      throw e;
    }
    if (!order) {
      await col("payment_webhook_events").updateOne({ id: event.id }, { $set: { outcome: "unknown_order" } });
      return { ok: true, unknown_order: true };
    }
    // The signed body is authentic; the status API is asked as well (reconciliation) and wins if it answers.
    let st = g.adapter.normalize(b);
    try {
      const live = await g.adapter.getStatus(order.order_id);
      if (live.status !== "not_found") st = live;
    } catch (e) {
      /* keep the signed notification */
    }
    const res = await applyGatewayStatus(order, st, "webhook");
    await col("payment_webhook_events").updateOne({ id: event.id }, { $set: { outcome: res.changed ? `applied:${st.status}` : "no_change", processed_at: nowIso() } });
    return { ok: true };
  });

  // ---------------------------------------------------------------------------
  // Expiry and reconciliation
  // ---------------------------------------------------------------------------
  async function reconcile({ ctx = systemCtx(), limit = 200, includePaid = false } = {}) {
    const g = gateway();
    const report = { id: "rec_" + hex(6), at: nowIso(), provider: "midtrans", checked: 0, changed: 0, paid: 0, expired: 0, mismatches: [], errors: [], gateway_enabled: g.enabled };
    if (!g.enabled) {
      // Without a gateway, open orders past their time simply expire.
      const stale = await col("payment_orders").find({ status: { $in: OPEN_ORDER }, expires_at: { $lt: nowIso() } }, NO_ID).limit(limit).toArray();
      for (const o of stale) {
        const r = await col("payment_orders").updateOne({ id: o.id, status: o.status }, { $set: { status: "expired", active_lock: false, updated_at: nowIso() } });
        if (r.matchedCount) report.expired++;
      }
      return report;
    }
    const since = new Date(Date.now() - 7 * 86400 * 1000).toISOString();
    const q = includePaid ? { $or: [{ status: { $in: OPEN_ORDER } }, { status: "paid", updated_at: { $gt: since } }] } : { status: { $in: OPEN_ORDER } };
    const list = await col("payment_orders").find(q, NO_ID).sort({ created_at: 1 }).limit(limit).toArray();
    for (const o of list) {
      report.checked++;
      try {
        const st = await g.adapter.getStatus(o.order_id);
        if (st.status === "not_found") {
          // Buyer never chose a method; close it once the time is up.
          if (new Date(o.expires_at) < new Date()) {
            const r = await col("payment_orders").updateOne({ id: o.id, status: o.status }, { $set: { status: "expired", active_lock: false, updated_at: nowIso() } });
            if (r.matchedCount) report.expired++;
          }
          continue;
        }
        if (o.status === "paid" && st.status === "paid" && Math.round(st.gross_amount) !== Math.round(o.amount)) {
          report.mismatches.push({ order_id: o.order_id, ours: o.amount, gateway: st.gross_amount });
        }
        const res = await applyGatewayStatus(o, st, "reconciliation");
        if (res.changed) report.changed++;
        if (res.paid) report.paid++;
        if (res.mismatch) report.mismatches.push({ order_id: o.order_id, ours: o.amount, gateway: st.gross_amount });
        if (res.changed && st.status === "expired") report.expired++;
      } catch (e) {
        report.errors.push({ order_id: o.order_id, error: str(e.message).slice(0, 200) });
      }
    }
    await col("payment_reconciliations").insertOne({ ...report, by: (ctx.actor || {}).email || (ctx.actor || {}).name || "Sistem" });
    return report;
  }
  let lastSweep = 0;
  const sweep = setInterval(() => {
    if (Date.now() - lastSweep < 9 * 60 * 1000) return;
    lastSweep = Date.now();
    reconcile().catch((e) => console.error("[reconcile]", e.message));
  }, 10 * 60 * 1000);
  if (sweep.unref) sweep.unref();

  route("POST", "/api/admin/payments/reconcile", async (ctx) => {
    await h.requireAdmin(ctx);
    const r = await reconcile({ ctx, includePaid: true });
    await audit(ctx, "payment.reconciled", "payment_reconciliations", r.id, null, { checked: r.checked, changed: r.changed, mismatches: r.mismatches.length });
    return r;
  });

  // ---------------------------------------------------------------------------
  // Refunds
  // ---------------------------------------------------------------------------
  async function refundedSoFar(paymentId) {
    const list = await col("payment_refunds").find({ payment_id: paymentId, status: { $nin: ["rejected", "failed"] } }, NO_ID).toArray();
    return list.reduce((s, r) => s + r.amount, 0);
  }

  route("POST", "/api/tx/:id/payments/:pid/refunds", async (ctx) => {
    const { tx, role, a } = await loadTx(ctx, ctx.params.id);
    if (role === "agent") throw new HttpError(403, "Agen tidak bisa mengajukan refund");
    const bill = await col("payments").findOne({ id: ctx.params.pid, transaction_id: tx.id }, NO_ID);
    if (!bill) throw new HttpError(404, "Tagihan tidak ditemukan");
    if (bill.status !== "verified") throw new HttpError(409, "Refund hanya untuk pembayaran yang sudah lunas");
    const b = await readJson(ctx.req);
    const reason = str(b.reason).trim().slice(0, 1000);
    if (reason.length < 5) throw new HttpError(400, "Tulis alasan refund");
    const amount = Math.round(num(b.amount));
    const left = bill.amount - (await refundedSoFar(bill.id));
    if (amount <= 0 || amount > left) throw new HttpError(400, `Nominal refund harus antara Rp1 dan ${formatPrice(left)}`);
    const order = bill.gateway_order_id ? await col("payment_orders").findOne({ order_id: bill.gateway_order_id }, NO_ID) : null;
    const g = gateway();
    const viaGateway = !!(order && g.enabled && g.adapter.refundableTypes.includes(order.payment_type));
    const rf = {
      id: "rfd_" + hex(6), reference: `RF-${bill.reference.replace(/^PAY-/, "")}-${hex(2).toUpperCase()}`, payment_id: bill.id, payment_reference: bill.reference,
      transaction_id: tx.id, transaction_code: tx.code, developer_id: tx.developer_id, buyer_id: tx.buyer_id, order_id: order ? order.order_id : "",
      amount, reason, method: viaGateway ? "gateway" : "transfer", status: "requested", requested_by: a.id || a.email, requested_role: role,
      created_at: nowIso(), updated_at: nowIso(), history: [{ at: nowIso(), by: a.name || a.email, role, action: "Refund diajukan", note: reason }],
    };
    await col("payment_refunds").insertOne({ ...rf });
    await addEvent(ctx, tx, { kind: "payment", to: "refund_requested", note: `Refund ${formatPrice(amount)} diajukan untuk ${bill.reference}: ${reason}` });
    await audit(ctx, "refund.requested", "payment_refunds", rf.id, null, rf);
    await notify([tx.developer_id, tx.buyer_id, "admin"].filter((x) => x !== a.id), { title: `Pengajuan refund ${formatPrice(amount)}`, body: `${tx.code}: ${reason}`, tx, kind: "action" });
    return rf;
  });

  // approve (developer or admin) → process (gateway call or manual transfer) → confirm (manual) | reject
  route("PATCH", "/api/tx/:id/refunds/:rid", async (ctx) => {
    const { tx, role, a } = await loadTx(ctx, ctx.params.id);
    const rf = await col("payment_refunds").findOne({ id: ctx.params.rid, transaction_id: tx.id }, NO_ID);
    if (!rf) throw new HttpError(404, "Refund tidak ditemukan");
    const b = await readJson(ctx.req);
    const action = str(b.action);
    const note = str(b.note).trim().slice(0, 1000);
    const staff = role === "developer" || role === "admin";
    let to;
    const extra = {};
    if (action === "approve") {
      if (!staff) throw new HttpError(403, "Refund disetujui oleh developer atau admin");
      if (rf.status !== "requested") throw new HttpError(409, "Refund ini tidak menunggu persetujuan");
      if (role === "admin" && !note) throw new HttpError(400, "Admin wajib menulis dasar persetujuan (kebijakan developer / kontrak)");
      to = "approved";
      extra.approved_by = a.name || a.email;
      extra.approved_at = nowIso();
    } else if (action === "reject") {
      if (!staff) throw new HttpError(403, "Hanya developer atau admin");
      if (!["requested", "approved"].includes(rf.status)) throw new HttpError(409, "Refund ini tidak bisa ditolak lagi");
      if (!note) throw new HttpError(400, "Tulis alasan penolakan");
      to = "rejected";
    } else if (action === "process") {
      if (!staff) throw new HttpError(403, "Hanya developer atau admin");
      if (rf.status !== "approved") throw new HttpError(409, "Setujui refund sebelum diproses");
      if (rf.method === "gateway") {
        const g = gateway();
        if (!g.enabled) throw new HttpError(503, g.reason);
        try {
          const res = await g.adapter.refund(rf.order_id, { refund_key: rf.id, amount: rf.amount, reason: rf.reason });
          to = "completed";
          extra.provider_refund_id = res.provider_refund_id;
          extra.completed_at = nowIso();
        } catch (e) {
          await col("payment_refunds").updateOne({ id: rf.id }, { $set: { last_error: str(e.message).slice(0, 300), updated_at: nowIso() } });
          throw new HttpError(502, e.message);
        }
      } else {
        to = "processing";
      }
    } else if (action === "confirm") {
      if (!staff) throw new HttpError(403, "Hanya developer atau admin");
      if (rf.status !== "processing") throw new HttpError(409, "Refund ini belum diproses");
      const ref = str(b.transfer_reference).trim().slice(0, 120);
      if (!ref) throw new HttpError(400, "Isi nomor referensi transfer pengembalian dana");
      to = "completed";
      extra.transfer_reference = ref;
      extra.completed_at = nowIso();
    } else if (action === "cancel") {
      if (rf.requested_by !== (a.id || a.email) && role !== "admin") throw new HttpError(403, "Hanya pengaju yang bisa membatalkan");
      if (rf.status !== "requested") throw new HttpError(409, "Refund sudah diproses");
      to = "rejected";
    } else throw new HttpError(400, "Aksi tidak valid");
    const history = [...(rf.history || []), { at: nowIso(), by: a.name || a.email, role, action: { approve: "Disetujui", reject: "Ditolak", process: "Diproses", confirm: "Dana dikembalikan", cancel: "Dibatalkan pengaju" }[action], note }];
    const upd = await col("payment_refunds").updateOne({ id: rf.id, status: rf.status }, { $set: { status: to, ...extra, history, updated_at: nowIso() } });
    if (!upd.matchedCount) throw new HttpError(409, "Refund baru saja diubah. Muat ulang halaman.");
    if (to === "completed") {
      await col("payments").updateOne({ id: rf.payment_id }, { $inc: { refunded_amount: rf.amount }, $set: { updated_at: nowIso() } });
      if (rf.order_id) {
        const left = (await col("payments").findOne({ id: rf.payment_id }, NO_ID)) || {};
        await col("payment_orders").updateOne({ order_id: rf.order_id }, { $set: { status: (left.refunded_amount || 0) >= left.amount ? "refunded" : "partially_refunded", updated_at: nowIso() } });
      }
      await recalcPayments(tx);
    }
    await addEvent(ctx, tx, { kind: "payment", to: `refund_${to}`, note: `Refund ${rf.reference} ${formatPrice(rf.amount)}: ${REFUND_STATUS[to]}${note ? ` (${note})` : ""}` });
    await audit(ctx, `refund.${action}`, "payment_refunds", rf.id, { status: rf.status }, { status: to, note, ...extra });
    await notify([tx.buyer_id, tx.developer_id, "admin"].filter((x) => x !== a.id), { title: `Refund ${rf.reference}: ${REFUND_STATUS[to]}`, body: note || `${formatPrice(rf.amount)} untuk ${tx.code}`, tx, kind: to === "completed" ? "success" : "info" });
    return { ok: true, status: to };
  });

  // ---------------------------------------------------------------------------
  // What the transaction room shows about online payments and refunds
  // ---------------------------------------------------------------------------
  async function txFinance(tx, role) {
    const out = { gateway: gatewayInfo() };
    if (role === "agent") return out;
    out.orders = (await col("payment_orders").find({ transaction_id: tx.id }, { projection: { _id: 0, token: 0, idempotency_key: 0 } }).sort({ created_at: -1 }).toArray())
      .map((o) => ({ ...o, status_label: ORDER_STATUS[o.status] || o.status }));
    out.refunds = (await col("payment_refunds").find({ transaction_id: tx.id }, NO_ID).sort({ created_at: -1 }).toArray())
      .map((r) => ({ ...r, status_label: REFUND_STATUS[r.status] || r.status }));
    out.invoices = await col("invoices").find({ transaction_id: tx.id }, NO_ID).toArray();
    return out;
  }

  // ---------------------------------------------------------------------------
  // Commission agreements
  // ---------------------------------------------------------------------------
  // Permendag 33/2025: an individual without a BNSP certificate may not receive a broker's
  // commission straight from the developer. New direct developer→agent agreements are therefore
  // closed (owner decision 22 Dec 2026, "Matikan untuk baru"); agent rewards for new deals run
  // through the Huniaja affiliate scheme (academy.js). Agreements and transactions that already
  // exist keep working: a booking that already snapshotted an agreement still gets its commission,
  // payouts and approvals as before. Only the code can reopen it (cfg.flags.directAgentCommission),
  // which the older tests use.
  const directOpen = () => !!(cfg.flags && cfg.flags.directAgentCommission);
  const DIRECT_CLOSED_MSG = "Komisi langsung developer ke agen perorangan tidak bisa dibuat lagi (Permendag 33/2025: agen tanpa sertifikat BNSP bukan broker). Komisi agen untuk transaksi baru diatur lewat program mitra Huniaja.";
  const termsOf = (p) => ({ basis: p.commission_type === "fixed" ? "fixed" : "percent", rate: num(p.commission_value), trigger: COMMISSION_TRIGGERS[p.commission_trigger] ? p.commission_trigger : "completed" });
  const describe = (ag) => (ag.basis === "percent" ? `${ag.rate}% dari nilai transaksi` : `${formatPrice(ag.rate)} per unit`) + `, berhak dibayar saat ${COMMISSION_TRIGGERS[ag.trigger].toLowerCase()}`;

  // The project's standard terms, stored as a versioned agreement the moment they are used.
  async function standardAgreement(p) {
    const t = termsOf(p);
    const cur = await col("commission_agreements").findOne({ project_id: p.id, agent_id: "", status: "active" }, NO_ID);
    if (cur && cur.basis === t.basis && cur.rate === t.rate && cur.trigger === t.trigger) return cur;
    if (!directOpen()) return null; // no new agreement and no new version
    if (cur) await col("commission_agreements").updateOne({ id: cur.id }, { $set: { status: "superseded", superseded_at: nowIso() } });
    const ag = {
      id: "cag_" + hex(6), project_id: p.id, project_name: p.name, developer_id: p.developer_id, agent_id: "", scope: "standard",
      ...t, version: cur ? (cur.version || 1) + 1 : 1, status: "active", note: "Syarat komisi standar proyek", created_at: nowIso(), created_by: "Sistem",
    };
    ag.description = describe(ag);
    await col("commission_agreements").insertOne({ ...ag });
    return ag;
  }

  async function agreementFor(projectId, agentId) {
    if (agentId) {
      const own = await col("commission_agreements").findOne({ project_id: projectId, agent_id: agentId, status: "active" }, NO_ID);
      if (own) return own;
    }
    const p = await col("projects").findOne({ id: projectId }, NO_ID);
    return p ? standardAgreement(p) : null;
  }

  // Called when a booking is made: the agreement in force then is the one that counts.
  async function snapshotAgreement(tx) {
    if (!tx.agent_id || !directOpen()) return null;
    const ag = await agreementFor(tx.project_id, tx.agent_id);
    if (!ag) return null;
    await col("transactions").updateOne({ id: tx.id }, { $set: { commission_agreement_id: ag.id } });
    return ag;
  }

  async function createCommission(ctx, tx) {
    if (!tx.agent_id || (await col("commissions").findOne({ transaction_id: tx.id, status: { $ne: "cancelled" } }, NO_ID))) return null;
    let ag = tx.commission_agreement_id ? await col("commission_agreements").findOne({ id: tx.commission_agreement_id }, NO_ID) : null;
    if (!ag && !directOpen()) return null; // a booking made without a direct agreement stays without one
    if (!ag) ag = await snapshotAgreement(tx);
    if (!ag) return null;
    const value = tx.agreed_price || tx.value;
    const amount = ag.basis === "percent" ? Math.round((value * ag.rate) / 100) : Math.round(ag.rate);
    const com = {
      id: "com_" + hex(6), transaction_id: tx.id, transaction_code: tx.code, project_id: tx.project_id, project_name: tx.project_name, unit_code: tx.unit_code,
      agent_id: tx.agent_id, developer_id: tx.developer_id, agreement_id: ag.id, agreement_version: ag.version, basis: ag.basis, rate: ag.rate, trigger: ag.trigger,
      base_value: value, amount, paid_amount: 0, status: "potential", agreement: ag.description,
      history: [{ at: nowIso(), by: "Sistem", action: `Komisi potensial dibuat: ${ag.description}`, amount }],
      created_at: nowIso(), updated_at: nowIso(),
    };
    await col("commissions").insertOne({ ...com });
    await notify([tx.agent_id], { title: `Komisi potensial ${formatPrice(amount)}`, body: `${tx.code} ${tx.project_name}. Berhak dibayar saat ${COMMISSION_TRIGGERS[ag.trigger].toLowerCase()}.`, tx });
    await evaluateCommission(ctx, tx);
    return com;
  }

  // Has the agreed trigger happened? Moves "potential" to "eligible" once.
  async function triggerReached(trigger, tx) {
    const at = (k) => flowIndex(tx, tx.stage) >= flowIndex(tx, k) && flowIndex(tx, k) >= 0;
    if (tx.status === "completed") return true;
    if (["cancelled", "rejected", "expired"].includes(tx.status)) return false;
    if (trigger === "booking_confirmed") return at("booking_confirmed");
    if (trigger === "first_payment") return (tx.paid_amount || 0) > 0;
    if (trigger === "dp_paid") {
      const bills = await col("payments").find({ transaction_id: tx.id, kind: { $in: ["dp", "dp_installment"] }, status: { $ne: "cancelled" } }, NO_ID).toArray();
      return bills.length > 0 && bills.every((x) => x.status === "verified");
    }
    if (trigger === "akad_completed") return at("akad_completed");
    return false; // "completed"
  }

  async function evaluateCommission(ctx, txIn) {
    const tx = (await col("transactions").findOne({ id: txIn.id }, NO_ID)) || txIn;
    const com = await col("commissions").findOne({ transaction_id: tx.id, status: "potential" }, NO_ID);
    if (!com) return false;
    const trigger = com.trigger || "booking_confirmed";
    if (!(await triggerReached(trigger, tx))) return false;
    const r = await col("commissions").updateOne({ id: com.id, status: "potential" }, { $set: {
      status: "eligible", eligible_at: nowIso(), updated_at: nowIso(),
      history: [...(com.history || []), { at: nowIso(), by: "Sistem", action: `Syarat terpenuhi: ${COMMISSION_TRIGGERS[trigger]}`, amount: com.amount }],
    } });
    if (!r.matchedCount) return false;
    await audit(ctx || systemCtx(), "commission.eligible", "commissions", com.id, { status: "potential" }, { status: "eligible", trigger });
    await notify([com.agent_id, com.developer_id], { title: `Komisi ${com.transaction_code} berhak dibayar`, body: `${formatPrice(com.amount)}. Syarat: ${COMMISSION_TRIGGERS[trigger].toLowerCase()}. Menunggu persetujuan developer.`, link: "/dashboard?menu=komisi" });
    return true;
  }

  route("GET", "/api/commission-agreements", async (ctx) => {
    const a = await actor(ctx);
    let q;
    if (isAdmin(a)) q = {};
    else if (a.role === "developer") q = { developer_id: a.id };
    else if (a.role === "agent") {
      const partner = await col("agent_developer_partnerships").find({ agent_id: a.id, status: "active" }, NO_ID).toArray();
      q = { $or: [{ agent_id: a.id }, { agent_id: "", status: "active", project_id: { $in: partner.map((x) => x.project_id) } }] };
    } else throw new HttpError(403, "Akun Anda tidak punya akses ke perjanjian komisi");
    if (ctx.query.get("project_id")) q = { ...q, project_id: ctx.query.get("project_id") };
    const list = await col("commission_agreements").find(q, NO_ID).sort({ created_at: -1 }).limit(500).toArray();
    const names = await userNames(list.map((x) => x.agent_id));
    return list.map((x) => ({ ...x, agent_name: x.agent_id ? (names.get(x.agent_id) || {}).name || "" : "", trigger_label: COMMISSION_TRIGGERS[x.trigger] }));
  });

  // Developer offers an agent its own terms on a project; the agent must accept them.
  route("POST", "/api/dev/projects/:id/commission-agreements", async (ctx) => {
    const a = await actor(ctx);
    const p = await col("projects").findOne({ id: ctx.params.id }, NO_ID);
    if (!p) throw new HttpError(404, "Proyek tidak ditemukan");
    if (!isAdmin(a) && !(a.role === "developer" && p.developer_id === a.id)) throw new HttpError(403, "Hanya developer proyek ini");
    if (!directOpen()) throw new HttpError(403, DIRECT_CLOSED_MSG);
    const b = await readJson(ctx.req);
    const agentDoc = await col("agents").findOne({ agent_code: str(b.agent_code).trim().toUpperCase() }, NO_ID);
    if (!agentDoc) throw new HttpError(404, "Kode agen tidak ditemukan");
    const basis = b.basis === "fixed" ? "fixed" : "percent";
    const rate = Math.max(0, num(b.rate));
    if (!rate) throw new HttpError(400, "Isi besaran komisi");
    if (basis === "percent" && rate > 10) throw new HttpError(400, "Komisi persen maksimal 10%");
    const trigger = COMMISSION_TRIGGERS[b.trigger] ? b.trigger : "completed";
    const prev = await col("commission_agreements").findOne({ project_id: p.id, agent_id: agentDoc.user_id, status: { $in: ["active", "proposed"] } }, NO_ID);
    const ag = {
      id: "cag_" + hex(6), project_id: p.id, project_name: p.name, developer_id: p.developer_id, agent_id: agentDoc.user_id, agent_code: agentDoc.agent_code,
      scope: "agent", basis, rate, trigger, version: prev ? (prev.version || 1) + 1 : 1, status: "proposed", note: str(b.note).trim().slice(0, 500),
      replaces: prev ? prev.id : "", created_at: nowIso(), created_by: a.name || a.email,
    };
    ag.description = describe(ag);
    await col("commission_agreements").insertOne({ ...ag });
    await audit(ctx, "commission_agreement.proposed", "commission_agreements", ag.id, null, ag);
    await notify([agentDoc.user_id], { title: `Tawaran komisi khusus ${p.name}`, body: `${ag.description}. Buka menu Komisi untuk menerima atau menolak.`, link: "/dashboard?menu=komisi", kind: "action" });
    return ag;
  });

  route("PATCH", "/api/commission-agreements/:id", async (ctx) => {
    const a = await actor(ctx);
    const ag = await col("commission_agreements").findOne({ id: ctx.params.id }, NO_ID);
    if (!ag) throw new HttpError(404, "Perjanjian tidak ditemukan");
    const b = await readJson(ctx.req);
    const action = str(b.action);
    let set;
    if (action === "accept" || action === "decline") {
      if (a.id !== ag.agent_id) throw new HttpError(403, "Hanya agen yang ditawari");
      if (ag.status !== "proposed") throw new HttpError(409, "Tawaran ini sudah dijawab");
      if (action === "accept" && !directOpen()) throw new HttpError(409, DIRECT_CLOSED_MSG + " Tawaran yang belum diterima tidak bisa diterima lagi; silakan tolak.");
      set = action === "accept" ? { status: "active", accepted_at: nowIso() } : { status: "declined", declined_at: nowIso() };
      if (action === "accept") {
        await col("commission_agreements").updateMany({ project_id: ag.project_id, agent_id: ag.agent_id, status: "active" }, { $set: { status: "superseded", superseded_at: nowIso() } });
      }
    } else if (action === "end") {
      if (!isAdmin(a) && a.id !== ag.developer_id) throw new HttpError(403, "Hanya developer pemberi komisi atau admin");
      if (ag.scope !== "agent" || !["active", "proposed"].includes(ag.status)) throw new HttpError(409, "Perjanjian ini tidak bisa diakhiri di sini");
      set = { status: "ended", ended_at: nowIso(), end_note: str(b.note).slice(0, 500) };
    } else throw new HttpError(400, "Aksi tidak valid");
    const r = await col("commission_agreements").updateOne({ id: ag.id, status: ag.status }, { $set: set });
    if (!r.matchedCount) throw new HttpError(409, "Perjanjian baru saja diubah");
    await audit(ctx, `commission_agreement.${action}`, "commission_agreements", ag.id, { status: ag.status }, set);
    await notify([action === "end" ? ag.agent_id : ag.developer_id], { title: `Perjanjian komisi ${ag.project_name}: ${{ accept: "diterima agen", decline: "ditolak agen", end: "diakhiri developer" }[action]}`, body: ag.description, link: "/dashboard?menu=komisi" });
    return { ok: true, ...set };
  });

  // ---------------------------------------------------------------------------
  // One commission path (owner decision 22 Dec 2026: agent commission only through the Huniaja
  // partner scheme, 20–45% per level, academy.js). A transaction can carry an old direct
  // commission (this file) and a partner commission at the same time. Whichever is committed
  // first wins: academy.js holds its commission when the direct one is approved or paid, and
  // here a direct commission can no longer be approved or paid once the partner commission has
  // passed its checks. "held" is left out on purpose: it is usually held because of the direct one.
  // ---------------------------------------------------------------------------
  const PARTNER_TAKEN = ["pending_validation", "approved", "ready", "paid"];
  const PARTNER_TAKEN_MSG = "Transaksi ini sudah memakai komisi program mitra Huniaja. Komisi langsung (skema lama) tidak bisa disetujui atau dibayar agar agen tidak dibayar dua kali.";
  const partnerCommission = (txId) => col("agent_commissions").findOne({ transaction_id: txId, status: { $in: PARTNER_TAKEN } }, NO_ID);

  // Read-only overview of the old direct scheme, to plan its retirement (nothing is changed).
  route("GET", "/api/admin/commissions/legacy-report", async (ctx) => {
    await h.requireAdmin(ctx);
    const [agreements, coms, payouts, partner] = await Promise.all([
      col("commission_agreements").find({}, { projection: { _id: 0, id: 1, status: 1, scope: 1 } }).toArray(),
      col("commissions").find({}, NO_ID).toArray(),
      col("commission_payouts").find({}, { projection: { _id: 0, id: 1, status: 1, amount: 1 } }).toArray(),
      col("agent_commissions").find({ status: { $nin: ["cancelled"] } }, { projection: { _id: 0, transaction_id: 1, status: 1 } }).toArray(),
    ]);
    const countBy = (list, f) => list.reduce((m, x) => ((m[f(x)] = (m[f(x)] || 0) + 1), m), {});
    const open = coms.filter((c) => !["paid", "cancelled"].includes(c.status));
    const partnerTx = new Map(partner.map((p) => [p.transaction_id, p.status]));
    const snapTx = await col("transactions").find({ commission_agreement_id: { $nin: ["", null] }, status: { $nin: ["cancelled", "rejected", "expired"] } }, { projection: { _id: 0, id: 1, code: 1, status: 1 } }).toArray();
    const withCom = new Set(coms.filter((c) => c.status !== "cancelled").map((c) => c.transaction_id));
    return {
      direct_open: directOpen(),
      agreements: { total: agreements.length, by_status: countBy(agreements, (x) => `${x.scope || "standard"}:${x.status}`) },
      commissions: { total: coms.length, by_status: countBy(coms, (x) => x.status), legacy_without_trigger: coms.filter((c) => !c.trigger).length },
      outstanding: { count: open.length, amount: open.reduce((s, c) => s + Math.max(0, (c.amount || 0) - (c.paid_amount || 0)), 0) },
      payouts: { total: payouts.length, by_status: countBy(payouts, (x) => x.status), disputed: payouts.filter((p) => p.status === "disputed").map((p) => p.id) },
      pipeline: snapTx.filter((t) => !withCom.has(t.id)).map((t) => ({ id: t.id, code: t.code, status: t.status })),
      overlap: coms.filter((c) => c.status !== "cancelled" && partnerTx.has(c.transaction_id))
        .map((c) => ({ transaction_code: c.transaction_code, direct_status: c.status, partner_status: partnerTx.get(c.transaction_id) })),
    };
  });

  // ---------------------------------------------------------------------------
  // Commission payouts (paid by the developer directly to the agent)
  // ---------------------------------------------------------------------------
  async function addPayout(ctx, com, { amount, paid_at, method, reference, note }) {
    const a = ctx.actor || {};
    if (!["approved", "partially_paid"].includes(com.status)) throw new HttpError(409, "Setujui komisi sebelum mencatat pembayaran");
    if (await partnerCommission(com.transaction_id)) throw new HttpError(409, PARTNER_TAKEN_MSG);
    const left = com.amount - (com.paid_amount || 0);
    amount = Math.round(amount);
    if (amount <= 0 || amount > left) throw new HttpError(400, `Nominal pembayaran harus antara Rp1 dan ${formatPrice(left)}`);
    const po = {
      id: "cpo_" + hex(6), commission_id: com.id, transaction_id: com.transaction_id, transaction_code: com.transaction_code, agent_id: com.agent_id, developer_id: com.developer_id,
      amount, paid_at: str(paid_at).slice(0, 10) || nowIso().slice(0, 10), method: str(method || "transfer").slice(0, 40), reference: str(reference).trim().slice(0, 120),
      note: str(note).trim().slice(0, 500), status: "recorded", recorded_by: a.name || a.email || "", created_at: nowIso(),
    };
    const paid = (com.paid_amount || 0) + amount;
    const status = paid >= com.amount ? "paid" : "partially_paid";
    const r = await col("commissions").updateOne({ id: com.id, paid_amount: com.paid_amount || 0, status: com.status }, { $set: {
      paid_amount: paid, status, ...(status === "paid" ? { paid_at: nowIso() } : {}), updated_at: nowIso(),
      history: [...(com.history || []), { at: nowIso(), by: a.name || a.email, action: `Pembayaran komisi ${formatPrice(amount)} dicatat${po.reference ? ` (ref ${po.reference})` : ""}`, amount: com.amount }],
    } });
    if (!r.matchedCount) throw new HttpError(409, "Komisi baru saja diubah. Muat ulang halaman.");
    await col("commission_payouts").insertOne({ ...po });
    await audit(ctx, "commission.payout_recorded", "commission_payouts", po.id, null, po);
    await notify([com.agent_id], { title: `Komisi ${com.transaction_code} dibayar ${formatPrice(amount)}`, body: status === "paid" ? "Komisi lunas. Mohon konfirmasi sudah diterima." : `Sisa ${formatPrice(com.amount - paid)}.`, link: "/dashboard?menu=komisi", kind: "success" });
    return { payout: po, status, paid_amount: paid };
  }

  route("GET", "/api/commissions/:id/detail", async (ctx) => {
    const a = await actor(ctx);
    const com = await col("commissions").findOne({ id: ctx.params.id }, NO_ID);
    if (!com) throw new HttpError(404, "Komisi tidak ditemukan");
    if (!isAdmin(a) && com.agent_id !== a.id && com.developer_id !== a.id) throw new HttpError(403, "Tidak boleh membuka komisi ini");
    const agreement = com.agreement_id ? await col("commission_agreements").findOne({ id: com.agreement_id }, NO_ID) : null;
    const payouts = await col("commission_payouts").find({ commission_id: com.id }, NO_ID).sort({ created_at: 1 }).toArray();
    return { ...com, status_label: COMMISSION_STATUS[com.status], trigger_label: COMMISSION_TRIGGERS[com.trigger || "booking_confirmed"], agreement, payouts };
  });

  route("POST", "/api/commissions/:id/payouts", async (ctx) => {
    const a = await actor(ctx);
    const com = await col("commissions").findOne({ id: ctx.params.id }, NO_ID);
    if (!com) throw new HttpError(404, "Komisi tidak ditemukan");
    if (!isAdmin(a) && !(a.role === "developer" && com.developer_id === a.id)) throw new HttpError(403, "Hanya developer pemberi komisi atau admin");
    const b = await readJson(ctx.req);
    ctx.actor = ctx.actor || a;
    return addPayout(ctx, com, { amount: num(b.amount), paid_at: b.paid_at, method: b.method, reference: b.reference, note: b.note });
  });

  route("POST", "/api/commission-payouts/:id/proof", async (ctx) => {
    const a = await actor(ctx);
    const po = await col("commission_payouts").findOne({ id: ctx.params.id }, NO_ID);
    if (!po) throw new HttpError(404, "Pembayaran komisi tidak ditemukan");
    if (!isAdmin(a) && po.developer_id !== a.id) throw new HttpError(403, "Hanya developer pemberi komisi atau admin");
    const file = await readPrivateFile(ctx);
    const path = `private/commission-payout/${po.id}/${hex(12)}`;
    await col("private_blobs").insertOne({ path, data: file.data, content_type: file.contentType, size: file.data.length, transaction_id: po.transaction_id, created_at: nowIso() });
    await col("commission_payouts").updateOne({ id: po.id }, { $set: { proof: { path, filename: file.filename, at: nowIso() } } });
    await audit(ctx, "commission.payout_proof_uploaded", "commission_payouts", po.id, null, { filename: file.filename });
    return { ok: true };
  });

  route("GET", "/api/commission-payouts/:id/proof", async (ctx) => {
    const a = await actor(ctx);
    const po = await col("commission_payouts").findOne({ id: ctx.params.id }, NO_ID);
    if (!po || !po.proof) throw new HttpError(404, "Bukti tidak ditemukan");
    if (!isAdmin(a) && po.agent_id !== a.id && po.developer_id !== a.id) throw new HttpError(403, "Tidak boleh membuka bukti ini");
    await audit(ctx, "commission.payout_proof_viewed", "commission_payouts", po.id);
    return sendBlob(po.proof.path, po.proof.filename);
  });

  // The agent confirms the money arrived (or says it did not).
  route("PATCH", "/api/commission-payouts/:id", async (ctx) => {
    const a = await actor(ctx);
    const po = await col("commission_payouts").findOne({ id: ctx.params.id }, NO_ID);
    if (!po) throw new HttpError(404, "Pembayaran komisi tidak ditemukan");
    if (a.id !== po.agent_id) throw new HttpError(403, "Hanya agen penerima");
    const b = await readJson(ctx.req);
    const action = str(b.action);
    if (!["confirm", "dispute"].includes(action)) throw new HttpError(400, "Aksi tidak valid");
    if (po.status !== "recorded") throw new HttpError(409, "Sudah dijawab");
    const note = str(b.note).trim().slice(0, 500);
    if (action === "dispute" && !note) throw new HttpError(400, "Jelaskan masalahnya");
    const set = action === "confirm" ? { status: "confirmed", confirmed_at: nowIso() } : { status: "disputed", dispute_note: note, disputed_at: nowIso() };
    await col("commission_payouts").updateOne({ id: po.id }, { $set: set });
    await audit(ctx, `commission.payout_${action}`, "commission_payouts", po.id, { status: po.status }, set);
    await notify([po.developer_id, action === "dispute" ? "admin" : ""], { title: `Agen ${action === "confirm" ? "mengonfirmasi" : "mempermasalahkan"} pembayaran komisi ${po.transaction_code}`, body: note || formatPrice(po.amount), link: "/dashboard?menu=komisi", kind: action === "confirm" ? "success" : "warning" });
    return { ok: true, ...set };
  });

  // ---------------------------------------------------------------------------
  // Finance overview per role
  // ---------------------------------------------------------------------------
  const sum = (list, f = (x) => x.amount) => list.reduce((s, x) => s + (Number(f(x)) || 0), 0);
  const monthKey = (iso) => String(iso || "").slice(0, 7);

  route("GET", "/api/finance/summary", async (ctx) => {
    const a = await actor(ctx);
    const admin = isAdmin(a);
    let txq;
    if (admin) txq = {};
    else if (a.role === "buyer") txq = { buyer_id: a.id };
    else if (a.role === "developer") txq = { developer_id: a.id };
    else if (a.role === "agent") txq = { agent_id: a.id };
    else throw new HttpError(403, "Tidak ada akses");
    const txs = await col("transactions").find(txq, NO_ID).limit(5000).toArray();
    const ids = txs.map((t) => t.id);
    const txById = new Map(txs.map((t) => [t.id, t]));
    if (!admin && a.role === "agent") {
      // Agents see payment progress of their deals, without amounts of individual bills or accounts.
      return {
        role: "agent",
        transactions: txs.map((t) => ({ id: t.id, code: t.code, project_name: t.project_name, unit_code: t.unit_code, payment_status: t.payment_status || "unpaid",
          paid_percent: t.value ? Math.min(100, Math.round(((t.paid_amount || 0) / t.value) * 100)) : 0 })),
      };
    }
    const bills = ids.length ? await col("payments").find({ transaction_id: { $in: ids } }, NO_ID).toArray() : [];
    const live = bills.filter((b) => b.status !== "cancelled");
    const verified = live.filter((b) => b.status === "verified");
    const pending = live.filter((b) => b.status === "pending" || b.status === "submitted" || b.status === "rejected");
    const orders = ids.length ? await col("payment_orders").find({ transaction_id: { $in: ids } }, { projection: { _id: 0, token: 0, idempotency_key: 0 } }).sort({ created_at: -1 }).toArray() : [];
    const refunds = ids.length ? await col("payment_refunds").find({ transaction_id: { $in: ids } }, NO_ID).sort({ created_at: -1 }).toArray() : [];
    const refunded = sum(refunds.filter((r) => r.status === "completed"));
    const base = {
      totals: {
        billed: sum(live), verified: sum(verified), pending: sum(pending), refunded,
        net_received: sum(verified) - refunded,
        outstanding: sum(txs.filter((t) => !["cancelled", "rejected", "expired"].includes(t.status)), (t) => Math.max(0, (t.value || 0) - (t.paid_amount || 0))),
        transaction_value: sum(txs.filter((t) => !["cancelled", "rejected", "expired"].includes(t.status)), (t) => t.value),
      },
      bills: live.sort((x, y) => String(y.created_at).localeCompare(String(x.created_at))).slice(0, 300).map((b) => ({
        id: b.id, reference: b.reference, invoice_number: b.invoice_number, description: b.description, kind: b.kind, amount: b.amount, status: b.status,
        due_date: b.due_date, verified_at: b.verified_at, method: b.method, refunded_amount: b.refunded_amount || 0, transaction_id: b.transaction_id,
        transaction_code: (txById.get(b.transaction_id) || {}).code, project_name: (txById.get(b.transaction_id) || {}).project_name, unit_code: (txById.get(b.transaction_id) || {}).unit_code,
      })),
      refunds: refunds.map((r) => ({ ...r, status_label: REFUND_STATUS[r.status] })),
      gateway: gatewayInfo(),
    };
    if (a.role === "buyer" && !admin) return { role: "buyer", ...base };
    // Developer and admin: per project, per unit, settlements.
    const byProject = {};
    for (const t of txs) {
      const k = t.project_id;
      byProject[k] = byProject[k] || { project_id: k, project_name: t.project_name, transactions: 0, value: 0, verified: 0, outstanding: 0 };
      byProject[k].transactions++;
      if (!["cancelled", "rejected", "expired"].includes(t.status)) {
        byProject[k].value += t.value || 0;
        byProject[k].outstanding += Math.max(0, (t.value || 0) - (t.paid_amount || 0));
      }
      byProject[k].verified += t.paid_amount || 0;
    }
    const byUnit = txs.filter((t) => !["cancelled", "rejected", "expired"].includes(t.status)).map((t) => ({
      transaction_id: t.id, code: t.code, project_name: t.project_name, unit_code: t.unit_code, value: t.value, paid: t.paid_amount || 0,
      outstanding: Math.max(0, (t.value || 0) - (t.paid_amount || 0)), payment_status: t.payment_status || "unpaid",
    }));
    const settlements = orders.filter((o) => o.status === "paid" || o.status === "refunded" || o.status === "partially_refunded").map((o) => ({
      order_id: o.order_id, transaction_code: o.transaction_code, description: o.description, amount: o.amount, payment_type: o.payment_type, paid_at: o.paid_at,
      settled_at: o.settled_at || "", status: o.status, provider: o.provider,
    }));
    const monthly = {};
    for (const b of verified) {
      const m = monthKey(b.verified_at);
      monthly[m] = monthly[m] || { month: m, received: 0, count: 0 };
      monthly[m].received += b.amount;
      monthly[m].count++;
    }
    const out = { role: admin ? "admin" : "developer", ...base, by_project: Object.values(byProject), by_unit: byUnit, settlements, monthly: Object.values(monthly).sort((x, y) => x.month.localeCompare(y.month)) };
    if (admin) {
      const lastWebhook = await col("payment_webhook_events").find({}, NO_ID).sort({ received_at: -1 }).limit(1).toArray();
      const rejectedHooks = await col("payment_webhook_events").countDocuments({ signature_valid: false });
      const lastRec = await col("payment_reconciliations").find({}, NO_ID).sort({ at: -1 }).limit(1).toArray();
      out.gateway_status = {
        ...gatewayInfo(),
        open_orders: orders.filter((o) => OPEN_ORDER.includes(o.status)).length,
        failed_orders: orders.filter((o) => o.status === "failed").length,
        mismatches: orders.filter((o) => o.status === "amount_mismatch").length,
        duplicates: orders.filter((o) => o.duplicate_payment).length,
        last_webhook_at: lastWebhook[0] ? lastWebhook[0].received_at : "",
        rejected_webhooks: rejectedHooks,
        last_reconciliation: lastRec[0] || null,
      };
      out.orders = orders.slice(0, 200).map((o) => ({ ...o, status_label: ORDER_STATUS[o.status] }));
    }
    return out;
  });

  return {
    gatewayInfo, invoiceEvent, txFinance, snapshotAgreement, createCommission, evaluateCommission, addPayout, reconcile, applyGatewayStatus,
    standardAgreement, partnerCommission, PARTNER_TAKEN_MSG, COMMISSION_TRIGGERS, COMMISSION_STATUS, ORDER_STATUS, REFUND_STATUS, midtransAdapter,
  };
}

module.exports = { register, midtransAdapter, COMMISSION_TRIGGERS };
