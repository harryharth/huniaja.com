import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Building2, BadgeCheck, Heart, Scale, Tag, BedDouble, Bath, LandPlot, Home } from "lucide-react";
import { userApi, fileUrl, shortRupiah } from "../../lib/market";
import { monthlyInstallment } from "../../lib/format";
import { useAuth } from "../../context/AuthContext";
import { toggleCompare, useCompare } from "../../pages/market/ProjectsPage";
import { askLogin } from "../../lib/loginPrompt";
import { useFavoritesChanged } from "../LoginPrompt";

/* One card for every listing on the marketplace: developer projects and Huniaja listings.
   Data comes from /api/search and /api/market/home. */

const range = (r, unit = "") => {
  if (!r || !r[1]) return "";
  return r[0] === r[1] ? `${r[1]}${unit}` : `${r[0]}–${r[1]}${unit}`;
};

// Saved listings for the signed-in user (projects and Huniaja listings share one list).
export function useFavorites() {
  const { user } = useAuth();
  const [ids, setIds] = useState(() => new Set());
  const load = useCallback(() => {
    if (!user) return setIds(new Set());
    userApi
      .get("/user/favorites")
      .then((r) => setIds(new Set((r.data || []).map((x) => x.id))))
      .catch(() => {});
    return undefined;
  }, [user]);
  useEffect(load, [load]);
  useFavoritesChanged(load);
  const toggle = useCallback(
    async (l) => {
      // Pengunjung: jendela "Masuk dulu", tetap di halaman ini; setelah masuk favorit disimpan otomatis
      if (!user) return askLogin({ kind: "favorite", fav: l.id });
      const { data } = await userApi.post(`/user/favorites/${l.id}`);
      setIds((cur) => {
        const next = new Set(cur);
        if (data.favorited) next.add(l.id);
        else next.delete(l.id);
        return next;
      });
      return undefined;
    },
    [user]
  );
  return { ids, toggle };
}

// Data /api/properties -> bentuk listing MarketCard (field kosong tetap kosong, tidak ditebak).
const specSpan = (v) => {
  const n = String(v == null ? "" : v).match(/\d+(?:[.,]\d+)?/g);
  if (!n) return null;
  const a = n.map((x) => Number(x.replace(",", ".")));
  return [a[0], a[a.length - 1]];
};
export const propertyToCard = (p) => {
  const s = p.specs || {};
  return {
    id: p.id,
    kind: "listing",
    title: p.title,
    url: `/properti/${encodeURIComponent(p.id)}`,
    location: p.location,
    city: p.city,
    category: p.type,
    condition: p.condition,
    offer_type: "sale",
    price_from: Number(p.price_value) || 0,
    price_from_label: p.price || "",
    image: p.image,
    by: p.developer,
    verified: p.verified,
    kt: specSpan(s.kt),
    km: specSpan(s.km),
    lt: specSpan(s.lt),
    lb: specSpan(s.lb),
  };
};

// Label jenis properti dari slug kategori; nilai yang tidak dikenal ditampilkan apa adanya.
const CAT_LABEL = {
  rumah: "Rumah",
  apartemen: "Apartemen",
  tanah: "Tanah",
  kavling: "Kavling",
  ruko: "Ruko",
  rukan: "Rukan",
  villa: "Villa",
  gudang: "Gudang",
  kantor: "Kantor",
  komersial: "Komersial",
  lainnya: "",
};
const catLabel = (c) => {
  if (!c) return "";
  const k = String(c).trim().toLowerCase();
  return k in CAT_LABEL ? CAT_LABEL[k] : String(c).trim();
};

export default function MarketCard({ l, fav, onFav }) {
  const compare = useCompare();
  const inCompare = compare.includes(l.id);
  // Baris info hanya dari data listing; field kosong tidak ditampilkan.
  const facts = [
    catLabel(l.category) && { k: "tipe", Icon: Tag, v: catLabel(l.category), label: "Tipe" },
    range(l.kt) && { k: "kt", Icon: BedDouble, v: `${range(l.kt)} KT`, label: "Kamar tidur" },
    range(l.km) && { k: "km", Icon: Bath, v: `${range(l.km)} KM`, label: "Kamar mandi" },
    range(l.lt, " m²") && { k: "lt", Icon: LandPlot, v: `LT ${range(l.lt, " m²")}`, label: "Luas tanah" },
    range(l.lb, " m²") && { k: "lb", Icon: Home, v: `LB ${range(l.lb, " m²")}`, label: "Luas bangunan" },
  ].filter(Boolean);
  const price = l.match_price || l.price_from;
  const img = fileUrl(l.image);

  const rent = l.offer_type === "rent";
  // Perkiraan cicilan KPR, asumsi sama dengan kartu lain di situs (DP 20%, 15 tahun, bunga 7,5%).
  const monthly = !rent && price > 0 ? monthlyInstallment(price) : 0;
  const monthlyLabel = monthly
    ? `Rp${(Math.round(monthly / 1e5) / 10).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt/bln`
    : "";
  // Chip kecil di foto: hanya satu kata supaya rumah tidak tertutup. Status jual terbaca dari harga dan cicilan.
  const cond = l.condition ? String(l.condition).trim() : "";
  const chip = rent ? "Disewa" : l.kind === "project" ? "Proyek baru" : cond ? cond.charAt(0).toUpperCase() + cond.slice(1).toLowerCase() : "";

  // Foto di atas, info di bawah. Seluruh kartu bisa diklik lewat tautan judul; tombol simpan dan bandingkan berada di atasnya.
  return (
    <article className="group relative h-full flex flex-col rounded-[18px] bg-white ring-1 ring-slate-200 overflow-hidden shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_24px_48px_-28px_rgba(16,24,40,0.4)]">
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        {img ? (
          <img src={img} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-400" aria-hidden="true">
            <Building2 className="w-8 h-8" />
          </div>
        )}
        {(chip || l.verified) && (
          <div className="absolute left-2 top-2 right-11 flex items-center gap-1 min-w-0">
            {chip && (
              <span className="h-[21px] inline-flex items-center rounded-full bg-white/85 backdrop-blur-sm px-2 text-[11px] font-semibold leading-none text-[#101828] shadow-sm whitespace-nowrap">
                {chip}
              </span>
            )}
            {l.verified && (
              <span
                title="Terverifikasi"
                className="h-[21px] min-w-[21px] inline-flex items-center justify-center gap-1 rounded-full bg-white/85 backdrop-blur-sm px-[3px] sm:pr-2 text-[11px] font-semibold leading-none text-[#00800D] shadow-sm whitespace-nowrap"
              >
                <BadgeCheck className="w-[15px] h-[15px] text-[#00B512] shrink-0" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">Terverifikasi</span>
              </span>
            )}
          </div>
        )}
      </div>

      {onFav && (
        <button
          type="button"
          onClick={() => onFav(l)}
          aria-pressed={!!fav}
          aria-label={fav ? `Hapus ${l.title} dari favorit` : `Simpan ${l.title} ke favorit`}
          className="absolute z-10 right-0.5 top-0.5 w-11 h-11 rounded-full flex items-center justify-center focus-visible:outline-none group/fav"
        >
          <span className="w-8 h-8 rounded-full bg-white/90 backdrop-blur-sm shadow-sm flex items-center justify-center text-[#101828] group-hover/fav:text-red-500 group-focus-visible/fav:ring-2 group-focus-visible/fav:ring-[#001DF3] transition">
            <Heart className={`w-4 h-4 ${fav ? "fill-red-500 text-red-500" : ""}`} />
          </span>
        </button>
      )}

      <div className="flex-1 flex flex-col px-2.5 pt-2.5 pb-2.5 sm:px-3.5 sm:pt-3 sm:pb-3.5">
        <p className="leading-none whitespace-nowrap overflow-hidden text-ellipsis">
          {l.kind === "project" && price ? <span className="text-[11px] font-medium text-slate-500 mr-1">Mulai</span> : null}
          <span className="text-[16px] sm:text-[19px] font-extrabold text-[#001DF3] tabular-nums tracking-[-0.02em]">
            {price ? shortRupiah(price) : l.price_from_label || "Harga hubungi"}
          </span>
          {price && rent ? <span className="text-[11.5px] font-medium text-slate-500"> /{l.rent_period === "tahun" ? "tahun" : "bulan"}</span> : null}
        </p>
        {monthlyLabel && (
          <p className="mt-1 text-[11px] leading-tight text-slate-500 truncate" title="Perkiraan cicilan KPR: DP 20%, tenor 15 tahun, bunga 7,5% per tahun. Angka pasti mengikuti bank.">
            Est. cicilan <span className="font-semibold text-[#101828] tabular-nums">{monthlyLabel}</span>
          </p>
        )}
        <h3 className="mt-1.5 text-[14px] sm:text-[15px] font-bold text-[#101828] leading-tight line-clamp-1">
          <Link to={l.url} className="after:absolute after:inset-0 after:rounded-[18px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#001DF3]">
            {l.title}
          </Link>
        </h3>
        {(l.location || l.city) && (
          <p className="mt-0.5 text-[12px] leading-tight text-slate-500 flex items-center gap-1 min-w-0">
            <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{l.location || l.city}</span>
          </p>
        )}
        {facts.length > 0 && (
          // Satu baris: spesifikasi yang tidak muat pindah ke baris tersembunyi, jadi tidak ada teks terpotong.
          <ul className="mt-1.5 h-[16px] overflow-hidden flex flex-wrap items-center gap-x-1.5 text-[11.5px] leading-[16px] text-[#344054]">
            {facts.map((f) => (
              <li key={f.k} className="inline-flex items-center gap-[3px] whitespace-nowrap" title={f.label}>
                {f.k !== "tipe" && <f.Icon className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />}
                <span className="sr-only">{f.label}: </span>
                {f.v}
              </li>
            ))}
          </ul>
        )}
        {l.kind === "project" && typeof l.unit_available === "number" && (
          <p className={`mt-1 text-[11.5px] leading-tight font-semibold ${l.unit_available ? "text-[#00800D]" : "text-slate-500"}`}>
            {l.unit_available ? `${l.unit_available} unit tersedia` : "Unit habis"}
          </p>
        )}
        {(l.by || l.kind === "project") && (
          <div className={`mt-auto pt-1.5 flex items-center gap-2 ${l.kind === "project" ? "min-h-[32px]" : ""}`}>
            {l.by ? (
              <span className="min-w-0 flex-1 inline-flex items-center gap-1 text-[11.5px] text-slate-500">
                <Building2 className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="truncate">{l.by}</span>
              </span>
            ) : (
              <span className="flex-1" />
            )}
            {l.kind === "project" && (
              <button
                type="button"
                onClick={() => toggleCompare(l.id)}
                aria-pressed={inCompare}
                title={inCompare ? "Batal bandingkan" : "Bandingkan"}
                aria-label={inCompare ? `Batal bandingkan ${l.title}` : `Bandingkan ${l.title}`}
                className={`relative z-10 w-8 h-8 shrink-0 rounded-full border inline-flex items-center justify-center transition after:absolute after:-inset-1.5 ${
                  inCompare ? "border-[#001DF3] bg-[#001DF3]/[0.07] text-[#001DF3]" : "border-slate-200 text-slate-600 hover:border-slate-300"
                }`}
              >
                <Scale className="w-[15px] h-[15px]" />
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
