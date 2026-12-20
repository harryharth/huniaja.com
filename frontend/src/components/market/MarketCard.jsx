import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MapPin, Building2, BadgeCheck, Heart, Scale, ArrowUpRight } from "lucide-react";
import { userApi, fileUrl, shortRupiah } from "../../lib/market";
import { monthlyInstallment } from "../../lib/format";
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

  const rent = l.offer_type === "rent";
  // Perkiraan cicilan KPR, asumsi sama dengan kartu lain di situs (DP 20%, 15 tahun, bunga 7,5%).
  const monthly = !rent && price > 0 ? monthlyInstallment(price) : 0;
  const monthlyLabel = monthly
    ? `Rp${(Math.round(monthly / 1e5) / 10).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt/bln`
    : "";
  const badge = rent ? "Disewakan" : l.kind === "project" ? "Proyek baru" : l.condition ? `Dijual, ${l.condition.toLowerCase()}` : "Dijual";

  // Seluruh kartu bisa diklik lewat tautan judul; tombol simpan dan bandingkan berada di atasnya.
  return (
    <article className="group relative flex flex-col rounded-[24px] bg-white p-2 ring-1 ring-slate-200/80 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:-translate-y-1 hover:shadow-[0_30px_60px_-30px_rgba(6,10,31,0.45)] hover:ring-slate-300 transition-all duration-500">
      <div className="relative aspect-[4/3] rounded-[18px] bg-slate-100 overflow-hidden">
        {img ? (
          <img src={img} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.06] transition-transform duration-[900ms] ease-out" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400" aria-hidden="true">
            <Building2 className="w-8 h-8" />
          </div>
        )}
        <span className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#060A1F]/85 to-transparent" aria-hidden="true" />
        <span className="absolute left-3 top-3 rounded-full bg-[#060A1F]/55 backdrop-blur-md border border-white/15 px-3 py-1 text-[11.5px] font-medium text-white">
          {badge}
        </span>
        <p className="absolute left-4 bottom-3.5 text-white">
          {l.kind === "project" && price ? <span className="block text-[11.5px] text-white/70">Mulai dari</span> : null}
          <span className="block text-[22px] font-bold tabular-nums tracking-[-0.02em] leading-tight">
            {price ? shortRupiah(price) : l.price_from_label || "Harga hubungi"}
            {price && rent ? <span className="text-[13px] font-medium text-white/80"> /{l.rent_period === "tahun" ? "tahun" : "bulan"}</span> : null}
          </span>
        </p>
      </div>

      {onFav && (
        <button
          type="button"
          onClick={() => onFav(l)}
          aria-pressed={!!fav}
          aria-label={fav ? `Hapus ${l.title} dari simpanan` : `Simpan ${l.title}`}
          className="absolute z-10 right-5 top-5 w-9 h-9 rounded-full bg-[#060A1F]/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-white hover:text-red-500 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          <Heart className={`w-4 h-4 ${fav ? "fill-red-500 text-red-500" : ""}`} />
        </button>
      )}

      <div className="flex-1 flex flex-col px-3 pt-4 pb-3">
        <h3 className="text-[16.5px] font-semibold text-[#101828] leading-snug tracking-[-0.01em] line-clamp-1">
          <Link to={l.url} className="after:absolute after:inset-0 after:rounded-[24px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#001DF3]">
            {l.title}
          </Link>
        </h3>
        <p className="mt-1 text-[13px] text-slate-500 inline-flex items-center gap-1 min-w-0">
          <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{l.location || l.city}</span>
        </p>
        {(specs.length > 0 || monthlyLabel) && (
          <div className="mt-3 flex items-center gap-x-3 gap-y-2">
            <dl className="min-w-0 flex flex-wrap gap-1.5">
              {specs.map((s) => (
                <div key={s.k} className="inline-flex items-center gap-1 rounded-lg bg-[#F3F5FA] px-2.5 py-1 text-[12px]">
                  <dt className="font-semibold text-slate-500">{s.k}</dt>
                  <dd className="text-[#101828] font-medium">{s.v}</dd>
                </div>
              ))}
            </dl>
            {monthlyLabel && (
              <p
                className="ml-auto shrink-0 text-right leading-tight"
                title="Perkiraan cicilan KPR: DP 20%, tenor 15 tahun, bunga 7,5% per tahun. Angka pasti mengikuti bank."
              >
                <span className="block text-[11px] text-slate-500">Est. cicilan mulai</span>
                <span className="block text-[13px] font-semibold text-[#001DF3] whitespace-nowrap tabular-nums">{monthlyLabel}</span>
              </p>
            )}
          </div>
        )}
        {l.kind === "project" && typeof l.unit_available === "number" && (
          <p className={`mt-3 text-[12.5px] font-semibold ${l.unit_available ? "text-[#00800D]" : "text-slate-500"}`}>
            {l.unit_available ? `${l.unit_available} unit tersedia` : "Unit habis"}
          </p>
        )}
        <div className="mt-auto pt-4 flex items-center gap-2">
          <span className="min-w-0 flex-1 inline-flex items-center gap-1.5 text-[12.5px] text-slate-600">
            <span className="truncate">{l.by}</span>
            {l.verified && <BadgeCheck className="w-4 h-4 shrink-0 text-[#00B512]" aria-label="Terverifikasi" />}
          </span>
          {l.kind === "project" && (
            <button
              type="button"
              onClick={() => toggleCompare(l.id)}
              aria-pressed={inCompare}
              title={inCompare ? "Batal bandingkan" : "Bandingkan"}
              aria-label={inCompare ? `Batal bandingkan ${l.title}` : `Bandingkan ${l.title}`}
              className={`relative z-10 w-9 h-9 rounded-full border inline-flex items-center justify-center transition ${
                inCompare ? "border-[#001DF3] bg-[#001DF3]/[0.07] text-[#001DF3]" : "border-slate-200 text-slate-600 hover:border-slate-300"
              }`}
            >
              <Scale className="w-4 h-4" />
            </button>
          )}
          <span
            className="w-9 h-9 rounded-full bg-[#101828] text-white inline-flex items-center justify-center group-hover:bg-[#001DF3] transition-colors"
            aria-hidden="true"
          >
            <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
}
