import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapPin, Building2, BadgeCheck, Heart, Scale } from "lucide-react";
import { userApi, fileUrl, shortRupiah } from "../../lib/market";
import { useAuth } from "../../context/AuthContext";
import { toggleCompare, useCompare } from "../../pages/market/ProjectsPage";

/* One card for every listing on the marketplace: developer projects and Huniaja listings.
   Data comes from /api/search and /api/market/home. */

const range = (r, unit = "") => {
  if (!r || !r[1]) return "";
  return r[0] === r[1] ? `${r[1]}${unit}` : `${r[0]}–${r[1]}${unit}`;
};

// Saved listings for the signed-in user (projects and Huniaja listings share one list).
export function useFavorites() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [ids, setIds] = useState(() => new Set());
  useEffect(() => {
    if (!user) return setIds(new Set());
    userApi
      .get("/user/favorites")
      .then((r) => setIds(new Set((r.data || []).map((x) => x.id))))
      .catch(() => {});
    return undefined;
  }, [user]);
  const toggle = useCallback(
    async (l) => {
      if (!user) return navigate(`/login?next=${encodeURIComponent(l.url)}`);
      const { data } = await userApi.post(`/user/favorites/${l.id}`);
      setIds((cur) => {
        const next = new Set(cur);
        if (data.favorited) next.add(l.id);
        else next.delete(l.id);
        return next;
      });
      return undefined;
    },
    [user, navigate]
  );
  return { ids, toggle };
}

export default function MarketCard({ l, fav, onFav }) {
  const compare = useCompare();
  const inCompare = compare.includes(l.id);
  const specs = [
    range(l.lt, " m²") && { k: "LT", v: range(l.lt, " m²") },
    range(l.lb, " m²") && { k: "LB", v: range(l.lb, " m²") },
    range(l.kt) && { k: "KT", v: range(l.kt) },
    range(l.km) && { k: "KM", v: range(l.km) },
  ].filter(Boolean);
  const price = l.match_price || l.price_from;
  const img = fileUrl(l.image);

  return (
    <article className="group relative flex flex-col bg-white rounded-2xl border border-slate-200 overflow-hidden hover:border-[#001DF3]/40 hover:shadow-[0_18px_40px_-28px_rgba(0,29,243,0.55)] transition">
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        {img ? (
          <img src={img} alt={l.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400" aria-hidden="true">
            <Building2 className="w-8 h-8" />
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11.5px] font-semibold text-[#101828]">
          {l.kind === "project" ? "Proyek baru" : l.condition ? `Dijual, ${l.condition.toLowerCase()}` : "Dijual"}
        </span>
        {onFav && (
          <button
            type="button"
            onClick={() => onFav(l)}
            aria-pressed={!!fav}
            aria-label={fav ? `Hapus ${l.title} dari simpanan` : `Simpan ${l.title}`}
            className="absolute right-3 top-3 w-9 h-9 rounded-full bg-white/95 flex items-center justify-center text-[#101828] hover:text-red-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#001DF3]"
          >
            <Heart className={`w-4 h-4 ${fav ? "fill-red-500 text-red-500" : ""}`} />
          </button>
        )}
      </div>

      <div className="flex-1 flex flex-col p-4">
        <p className="text-[20px] font-bold text-[#101828] tabular-nums tracking-[-0.01em]">
          {price ? shortRupiah(price) : l.price_from_label || "Harga hubungi"}
          {l.kind === "project" && price ? <span className="ml-1 text-[12px] font-medium text-slate-500">mulai</span> : null}
        </p>
        <h3 className="mt-1 text-[15.5px] font-semibold text-[#101828] leading-snug line-clamp-2">{l.title}</h3>
        <p className="mt-1 text-[13px] text-slate-500 inline-flex items-start gap-1">
          <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
          <span className="line-clamp-1">{l.location || l.city}</span>
        </p>
        {specs.length > 0 && (
          <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-slate-600">
            {specs.map((s) => (
              <div key={s.k} className="inline-flex gap-1">
                <dt className="font-semibold text-slate-500">{s.k}</dt>
                <dd>{s.v}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[12.5px]">
          <span className="text-slate-600 line-clamp-1">{l.by}</span>
          {l.verified && (
            <span className="shrink-0 inline-flex items-center gap-1 font-semibold text-[#00800D]">
              <BadgeCheck className="w-4 h-4 text-[#00B512]" aria-hidden="true" /> Terverifikasi
            </span>
          )}
        </div>
        {l.kind === "project" && typeof l.unit_available === "number" && (
          <p className={`mt-2 text-[12.5px] font-semibold ${l.unit_available ? "text-[#00800D]" : "text-slate-500"}`}>
            {l.unit_available ? `${l.unit_available} unit tersedia` : "Unit habis"}
          </p>
        )}
        <div className="mt-4 flex gap-2">
          <Link
            to={l.url}
            className="flex-1 h-10 rounded-full bg-[#001DF3] text-white text-[13.5px] font-semibold inline-flex items-center justify-center hover:bg-[#0017C4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#001DF3]"
          >
            Lihat Detail Properti
          </Link>
          {l.kind === "project" && (
            <button
              type="button"
              onClick={() => toggleCompare(l.id)}
              aria-pressed={inCompare}
              title={inCompare ? "Batal bandingkan" : "Bandingkan"}
              aria-label={inCompare ? `Batal bandingkan ${l.title}` : `Bandingkan ${l.title}`}
              className={`w-10 h-10 rounded-full border inline-flex items-center justify-center transition ${
                inCompare ? "border-[#001DF3] bg-[#001DF3]/[0.07] text-[#001DF3]" : "border-slate-200 text-slate-600 hover:border-slate-300"
              }`}
            >
              <Scale className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
