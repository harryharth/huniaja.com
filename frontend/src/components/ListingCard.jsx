import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { Heart, BedDouble, Bath, MapPin, BadgeCheck, MessageCircle } from "lucide-react";
import { WA_URL } from "./ChatWidget";
import { useAuth } from "../context/AuthContext";
import { priceValueOf, formatRupiahShort, monthlyInstallment } from "../lib/format";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function ListingCard({ item }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [liked, setLiked] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!user) return;
    (async () => {
      try {
        const { data } = await axios.get(`${API}/user/favorites`, { withCredentials: true });
        if (cancelled) return;
        const ids = new Set((Array.isArray(data) ? data : []).map((p) => p.id));
        setLiked(ids.has(item.id));
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [user, item.id]);

  const toggleLike = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      navigate("/login");
      return;
    }
    if (busy) return;
    setBusy(true);
    const next = !liked;
    setLiked(next);
    try {
      await axios.post(`${API}/user/favorites/${item.id}`, {}, { withCredentials: true });
    } catch {
      setLiked(!next);
    } finally {
      setBusy(false);
    }
  };

  const price = priceValueOf(item);
  const cicilan = price ? monthlyInstallment(price) : 0;
  const specs = item.specs || {};
  const detailUrl = `/properti/${item.id}`;
  const waText = `Halo Huniaja, saya tertarik dengan ${item.title} di ${item.location} (${formatRupiahShort(
    price
  )}). Apakah masih tersedia?`;

  return (
    <article
      data-testid={`listing-card-${item.id}`}
      className="group bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col transition hover:shadow-[0_12px_32px_-12px_rgba(11,27,51,0.25)] hover:border-slate-300"
    >
      <Link to={detailUrl} className="block relative overflow-hidden">
        <img
          src={item.image}
          alt={item.title}
          loading="lazy"
          className="w-full aspect-[16/11] object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {item.condition && (
            <span className="bg-[#000066]/85 text-white text-[11px] font-semibold px-2 py-0.5 rounded">
              {item.condition === "Baru" ? "Properti Baru" : item.condition}
            </span>
          )}
          {item.verified !== false && (
            <span className="inline-flex items-center gap-1 bg-white text-[#000066] text-[11px] font-semibold px-2 py-0.5 rounded">
              <BadgeCheck className="w-3.5 h-3.5 text-[#00B512]" />
              Terverifikasi
            </span>
          )}
        </div>
        <button
          onClick={toggleLike}
          data-testid={`listing-like-${item.id}`}
          aria-label="Simpan properti"
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 flex items-center justify-center shadow-sm hover:scale-105 transition"
        >
          <Heart className={`w-4 h-4 ${liked ? "fill-rose-500 text-rose-500" : "text-slate-600"}`} />
        </button>
      </Link>

      <div className="p-4 flex-1 flex flex-col">
        <Link to={detailUrl} className="block">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {item.type || "Rumah"} · Dijual
          </p>
          <p className="mt-1 text-xl font-extrabold text-[#000066] leading-none">
            {formatRupiahShort(price)}
          </p>
          {cicilan > 0 && (
            <p className="mt-1 text-xs text-slate-500">
              Est. cicilan{" "}
              <span className="font-semibold text-slate-700">
                {formatRupiahShort(Math.round(cicilan / 1e5) * 1e5)}/bln
              </span>
            </p>
          )}
          <h3 className="mt-3 text-[15px] font-bold text-slate-900 leading-snug line-clamp-1 group-hover:text-[#001DF3] transition">
            {item.title}
          </h3>
          <p className="mt-1 flex items-center gap-1 text-[13px] text-slate-500">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{item.location}</span>
          </p>

          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-x-4 gap-y-1 flex-wrap text-[13px] text-slate-600">
            {specs.kt != null && (
              <span className="flex items-center gap-1.5">
                <BedDouble className="w-4 h-4 text-slate-400" /> {specs.kt} KT
              </span>
            )}
            {specs.km != null && (
              <span className="flex items-center gap-1.5">
                <Bath className="w-4 h-4 text-slate-400" /> {specs.km} KM
              </span>
            )}
            {specs.lt && <span>LT {specs.lt}</span>}
            {specs.lb && <span>LB {specs.lb}</span>}
          </div>
        </Link>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link
            to={detailUrl}
            data-testid={`listing-detail-${item.id}`}
            className="h-10 rounded-lg border border-slate-300 text-sm font-semibold text-slate-800 flex items-center justify-center hover:border-[#000066] hover:bg-slate-50 transition"
          >
            Lihat Detail
          </Link>
          <a
            href={WA_URL(waText)}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`listing-wa-${item.id}`}
            className="h-10 rounded-lg bg-[#00B512] text-white text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-[#009E0F] transition"
          >
            <MessageCircle className="w-4 h-4" /> Tanya Agen
          </a>
        </div>
      </div>
    </article>
  );
}
