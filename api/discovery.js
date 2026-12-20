/*
 * Phase 2 completion: what buyers keep on their account while browsing, and listing moderation.
 *
 *   search_history    per user: the last 20 searches (filters only, as a query string)
 *   property_views    per user and listing: when it was last opened and how often
 *   user_compare      per user: up to 3 listings picked for side-by-side comparison
 *   listing_reports   anyone can report a listing (wrong price, sold, fake...); admins review
 *
 * Duplicate listings are not stored: /api/admin/duplicates computes them on request from the
 * projects and properties collections (same name + city, or the same map point + category).
 * Users can clear their own history at any time (privacy policy).
 */
"use strict";

const SEARCH_KEYS = ["q", "offer", "category", "province", "city", "district", "price_min", "price_max", "lt_min", "lt_max",
  "lb_min", "lb_max", "kt_min", "km_min", "available", "kind", "condition", "sort"];
const REPORT_REASONS = {
  sold: "Sudah terjual / tidak tersedia",
  wrong_price: "Harga tidak sesuai",
  wrong_info: "Informasi atau foto tidak sesuai",
  fake: "Listing palsu atau penipuan",
  duplicate: "Listing ganda",
  other: "Lainnya",
};
const REPORT_STATUS = { open: "Baru", reviewing: "Diperiksa", resolved: "Ditindaklanjuti", dismissed: "Ditolak" };
const MAX_HISTORY = 20;
const MAX_VIEWED = 30;
const MAX_COMPARE = 3;

function register(h) {
  const { route, col, HttpError, readJson, currentUser, requireAdmin, audit, limiter, ipOf, notify, publicCatalog, slugify, hooks } = h;
  const { uuid, nowIso, str, int, NO_ID } = h.util;

  async function me(ctx) {
    const u = await currentUser(ctx);
    return u;
  }
  async function optionalUser(ctx) {
    try {
      return await currentUser(ctx);
    } catch (e) {
      return null;
    }
  }
  // Cards for the given ids, in the given order; ids no longer public are left out.
  async function cardsFor(ids) {
    if (!ids.length) return [];
    const catalog = await publicCatalog({ withProperties: true });
    const byId = new Map(catalog.map(({ variants, ...l }) => [l.id, l]));
    return ids.map((id) => byId.get(id)).filter(Boolean);
  }
  async function isPublicItem(id) {
    return (await cardsFor([str(id)])).length > 0;
  }

  // Keep only known search fields, in a fixed order, so the same search is stored once.
  function cleanParams(raw) {
    const sp = new URLSearchParams(str(raw).replace(/^\?/, ""));
    const out = new URLSearchParams();
    for (const k of SEARCH_KEYS) {
      const v = str(sp.get(k)).trim().slice(0, 120);
      if (v) out.set(k, v);
    }
    return out.toString();
  }

  // --- search history -----------------------------------------------------------
  route("GET", "/api/me/search-history", async (ctx) => {
    const u = await me(ctx);
    return col("search_history").find({ user_id: u.user_id }, NO_ID).sort({ at: -1 }).limit(MAX_HISTORY).toArray();
  });

  route("POST", "/api/me/search-history", async (ctx) => {
    const u = await me(ctx);
    limiter.hit("searchhist:" + u.user_id, 300, 3600 * 1000);
    const b = await readJson(ctx.req);
    const params = cleanParams(b.params);
    // "sort" alone is not a search worth remembering.
    if (!params || params.replace(/(^|&)sort=[^&]*/, "") === "") return { ok: true, saved: false };
    const label = str(b.label).trim().slice(0, 160) || "Pencarian properti";
    const now = nowIso();
    const found = await col("search_history").findOne({ user_id: u.user_id, params }, NO_ID);
    if (found) await col("search_history").updateOne({ id: found.id }, { $set: { at: now, label }, $inc: { count: 1 } });
    else {
      try {
        await col("search_history").insertOne({ id: uuid(), user_id: u.user_id, params, label, count: 1, at: now });
      } catch (e) {
        /* the same search saved twice at once: one row is enough */
      }
    }
    // Keep only the most recent ones.
    const old = (await col("search_history").find({ user_id: u.user_id }, NO_ID).sort({ at: -1 }).limit(MAX_HISTORY + 50).toArray()).slice(MAX_HISTORY);
    if (old.length) await col("search_history").deleteMany({ id: { $in: old.map((x) => x.id) } });
    return { ok: true, saved: true };
  });

  route("DELETE", "/api/me/search-history", async (ctx) => {
    const u = await me(ctx);
    const r = await col("search_history").deleteMany({ user_id: u.user_id });
    return { ok: true, removed: r.deletedCount || 0 };
  });

  route("DELETE", "/api/me/search-history/:id", async (ctx) => {
    const u = await me(ctx);
    const r = await col("search_history").deleteOne({ id: ctx.params.id, user_id: u.user_id });
    if (!r.deletedCount) throw new HttpError(404, "Riwayat tidak ditemukan");
    return { ok: true };
  });

  // --- recently viewed ------------------------------------------------------------
  route("POST", "/api/me/viewed", async (ctx) => {
    const u = await me(ctx);
    limiter.hit("viewed:" + u.user_id, 600, 3600 * 1000);
    const b = await readJson(ctx.req);
    const id = str(b.item_id).trim().slice(0, 80);
    if (!id || !(await isPublicItem(id))) throw new HttpError(404, "Properti tidak ditemukan");
    const now = nowIso();
    const found = await col("property_views").findOne({ user_id: u.user_id, item_id: id }, NO_ID);
    if (found) await col("property_views").updateOne({ user_id: u.user_id, item_id: id }, { $set: { last_at: now }, $inc: { count: 1 } });
    else {
      try {
        await col("property_views").insertOne({ id: uuid(), user_id: u.user_id, item_id: id, count: 1, first_at: now, last_at: now });
      } catch (e) {
        /* opened twice at once */
      }
    }
    return { ok: true };
  });

  route("GET", "/api/me/viewed", async (ctx) => {
    const u = await me(ctx);
    const rows = await col("property_views").find({ user_id: u.user_id }, NO_ID).sort({ last_at: -1 }).limit(MAX_VIEWED).toArray();
    const cards = await cardsFor(rows.map((r) => r.item_id));
    const byId = new Map(cards.map((c) => [c.id, c]));
    return rows.filter((r) => byId.has(r.item_id)).map((r) => ({ ...byId.get(r.item_id), viewed_at: r.last_at, view_count: r.count }));
  });

  route("DELETE", "/api/me/viewed", async (ctx) => {
    const u = await me(ctx);
    const r = await col("property_views").deleteMany({ user_id: u.user_id });
    return { ok: true, removed: r.deletedCount || 0 };
  });

  // --- comparison list ------------------------------------------------------------
  route("GET", "/api/me/compare", async (ctx) => {
    const u = await me(ctx);
    const rec = await col("user_compare").findOne({ user_id: u.user_id }, NO_ID);
    const ids = (rec && rec.ids) || [];
    const items = await cardsFor(ids);
    return { ids: items.map((i) => i.id), items, updated_at: (rec && rec.updated_at) || "" };
  });

  route("PUT", "/api/me/compare", async (ctx) => {
    const u = await me(ctx);
    const b = await readJson(ctx.req);
    const raw = Array.isArray(b.ids) ? [...new Set(b.ids.map((x) => str(x).trim()).filter(Boolean))] : [];
    if (raw.length > MAX_COMPARE) throw new HttpError(400, `Maksimal ${MAX_COMPARE} properti untuk dibandingkan`);
    const items = await cardsFor(raw);
    const ids = items.map((i) => i.id);
    await col("user_compare").replaceOne({ user_id: u.user_id }, { user_id: u.user_id, ids, updated_at: nowIso() }, { upsert: true });
    return { ids, items };
  });

  // --- listing reports ------------------------------------------------------------
  route("POST", "/api/listing-reports", async (ctx) => {
    limiter.hit("report:" + ipOf(ctx.req), 10, 3600 * 1000);
    const b = await readJson(ctx.req);
    const itemId = str(b.item_id).trim().slice(0, 80);
    const reason = str(b.reason);
    if (!REPORT_REASONS[reason]) throw new HttpError(400, "Pilih alasan laporan");
    const note = str(b.note).trim().slice(0, 1000);
    if (reason === "other" && note.length < 10) throw new HttpError(400, "Jelaskan masalahnya (minimal 10 huruf)");
    const [item] = await cardsFor([itemId]);
    if (!item) throw new HttpError(404, "Properti tidak ditemukan");
    const u = await optionalUser(ctx);
    const email = str(b.email).trim().toLowerCase().slice(0, 120);
    if (!u && email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email)) throw new HttpError(400, "Email tidak valid");
    // One open report per person per listing.
    const reporter = u ? `user:${u.user_id}` : `ip:${ipOf(ctx.req)}`;
    const open = await col("listing_reports").findOne({ item_id: item.id, reporter_key: reporter, status: { $in: ["open", "reviewing"] } }, NO_ID);
    if (open) throw new HttpError(409, "Anda sudah melaporkan listing ini. Tim Huniaja sedang memeriksanya.");
    const rec = {
      id: "rep_" + uuid().replace(/-/g, "").slice(0, 12), item_id: item.id, item_kind: item.kind, item_title: item.title, item_url: item.url,
      developer_id: item.developer_id || "", reason, reason_label: REPORT_REASONS[reason], note,
      reporter_key: reporter, reporter_id: u ? u.user_id : "", reporter_name: u ? u.name : "", reporter_email: u ? u.email : email,
      status: "open", resolution: "", handled_by: "", created_at: nowIso(), updated_at: nowIso(),
    };
    await col("listing_reports").insertOne({ ...rec });
    ctx.actor = ctx.actor || (u ? { kind: "user", id: u.user_id, email: u.email, name: u.name } : { kind: "public", email, name: "Pengunjung" });
    await audit(ctx, "listing_report.created", "listing_reports", rec.id, null, { item_id: rec.item_id, reason });
    await notify(["admin"], { title: "Laporan listing baru", body: `${rec.item_title}: ${rec.reason_label}`, link: "/admin/dashboard?menu=reports", kind: "warning" });
    return { ok: true, id: rec.id };
  });

  route("GET", "/api/admin/listing-reports", async (ctx) => {
    await requireAdmin(ctx);
    const query = {};
    const st = str(ctx.query.get("status"));
    if (REPORT_STATUS[st]) query.status = st;
    const list = await col("listing_reports").find(query, NO_ID).sort({ created_at: -1 }).limit(500).toArray();
    const counts = {};
    for (const k of Object.keys(REPORT_STATUS)) counts[k] = await col("listing_reports").countDocuments({ status: k });
    return { items: list.map(({ reporter_key, ...r }) => r), counts, reasons: REPORT_REASONS, statuses: REPORT_STATUS };
  });

  route("PATCH", "/api/admin/listing-reports/:id", async (ctx) => {
    await requireAdmin(ctx);
    const b = await readJson(ctx.req);
    const to = str(b.status);
    if (!["reviewing", "resolved", "dismissed"].includes(to)) throw new HttpError(400, "Status laporan tidak valid");
    const resolution = str(b.resolution).trim().slice(0, 1000);
    if (to !== "reviewing" && resolution.length < 5) throw new HttpError(400, "Tulis tindak lanjut atau alasan penolakan");
    const rep = await col("listing_reports").findOne({ id: ctx.params.id }, NO_ID);
    if (!rep) throw new HttpError(404, "Laporan tidak ditemukan");
    if (["resolved", "dismissed"].includes(rep.status)) throw new HttpError(409, "Laporan ini sudah ditutup");
    const set = { status: to, resolution, handled_by: ctx.adminEmail, updated_at: nowIso() };
    await col("listing_reports").updateOne({ id: rep.id, status: rep.status }, { $set: set });
    await audit(ctx, "listing_report.updated", "listing_reports", rep.id, { status: rep.status }, set);
    if (rep.reporter_id && to !== "reviewing") {
      await notify([rep.reporter_id], {
        title: `Laporan Anda tentang ${rep.item_title}: ${REPORT_STATUS[to].toLowerCase()}`, body: resolution, link: rep.item_url, kind: "info", category: "account",
      });
    }
    return { ok: true };
  });

  // --- duplicate listings -----------------------------------------------------------
  const normName = (s) => slugify(s).replace(/-/g, "");
  route("GET", "/api/admin/duplicates", async (ctx) => {
    await requireAdmin(ctx);
    const projects = await col("projects").find({ is_deleted: { $ne: true } }, NO_ID).limit(5000).toArray();
    const props = await col("properties").find({ is_deleted: { $ne: true } }, NO_ID).limit(5000).toArray();
    const items = [
      ...projects.map((p) => ({
        id: p.id, kind: "project", name: p.name, city: p.city || "", by: p.developer_name || "", category: p.category || "",
        lat: Number(p.lat) || 0, lng: Number(p.lng) || 0, status: p.status, verification: p.verification, created_at: p.created_at,
        url: `/proyek/${p.slug || slugify(p.name)}-${p.id}`,
      })),
      ...props.map((d) => ({
        id: d.id, kind: "listing", name: d.title, city: d.city || "", by: d.developer || "Huniaja", category: str(d.type).toLowerCase(),
        lat: 0, lng: 0, status: d.status, verification: d.verified ? "verified" : "", created_at: d.created_at, url: `/properti/${d.id}`,
      })),
    ];
    // Union-find over two kinds of key.
    const parent = new Map(items.map((i) => [i.id, i.id]));
    const find = (x) => (parent.get(x) === x ? x : (parent.set(x, find(parent.get(x))), parent.get(x)));
    const reasons = new Map();
    const join = (a, b, why) => {
      const ra = find(a), rb = find(b);
      if (ra !== rb) parent.set(ra, rb);
      reasons.set(a, new Set([...(reasons.get(a) || []), why]));
      reasons.set(b, new Set([...(reasons.get(b) || []), why]));
    };
    const seen = new Map();
    for (const i of items) {
      const keys = [];
      if (normName(i.name).length >= 4) keys.push([`n:${normName(i.name)}|${slugify(i.city)}`, "Nama dan kota sama"]);
      if (i.lat && i.lng) keys.push([`g:${i.lat.toFixed(4)},${i.lng.toFixed(4)}|${i.category}`, "Titik peta dan kategori sama"]);
      for (const [k, why] of keys) {
        if (seen.has(k)) join(seen.get(k), i.id, why);
        else seen.set(k, i.id);
      }
    }
    const groups = new Map();
    for (const i of items) {
      if (!reasons.has(i.id)) continue;
      const r = find(i.id);
      groups.set(r, [...(groups.get(r) || []), { ...i, reasons: [...reasons.get(i.id)] }]);
    }
    return [...groups.values()].filter((g) => g.length > 1).map((g) => ({ key: g.map((x) => x.id).sort().join("+"), items: g }));
  });

  // --- test-account cleanup and account deletion --------------------------------------
  const prevPurge = hooks.purgeTestUsers;
  hooks.purgeTestUsers = async (ids) => {
    const removed = await prevPurge(ids);
    for (const c of ["search_history", "property_views", "user_compare"]) await col(c).deleteMany({ user_id: { $in: ids } });
    await col("listing_reports").deleteMany({ $or: [{ reporter_id: { $in: ids } }, { developer_id: { $in: ids } }] });
    return removed;
  };
  const prevDelete = hooks.afterUserDelete;
  hooks.afterUserDelete = async (userId) => {
    await prevDelete(userId);
    for (const c of ["search_history", "property_views", "user_compare"]) await col(c).deleteMany({ user_id: userId });
  };

  return { REPORT_REASONS, REPORT_STATUS, cleanParams };
}

module.exports = { register, REPORT_REASONS, REPORT_STATUS, SEARCH_KEYS };
