import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { Heart, BedDouble, Bath, MapPin, BadgeCheck, MessageCircle } from "lucide-react";
import { WA_URL } from "./ChatWidget";
import { useAuth } from "../context/AuthContext";
import { askLogin } from "../lib/loginPrompt";
import { useFavoritesChanged } from "./LoginPrompt";
import { priceValueOf, formatRupiahShort, monthlyInstallment } from "../lib/format";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function ListingCard({ item }) {
  const { user } = useAuth();
  const [liked, setLiked] = useState(false);
  const [busy, setBusy] = useState(false);

  const [favTick, setFavTick] = useState(0);
  useFavoritesChanged(() => setFavTick((n) => n + 1));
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
  }, [user, item.id, favTick]);

  const toggleLike = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      // Pengunjung: jendela "Masuk dulu", lalu kembali ke halaman ini dan favorit disimpan otomatis
      askLogin({ kind: "favorite", fav: item.id });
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
  const promo = Array.isArray(item.highlights) ? item.highlights[0] : "";
  const waText = `Halo Huniaja, saya tertarik dengan ${item.title} di ${item.location} (${formatRupiahShort(
    price
  )}). Apakah masih tersedia?`;

  return (
    <article
      data-testid={`listing-card-${item.id}`}
      className="group h-full bg-white rounded-[22px] border border-slate-200/80 p-2.5 flex flex-col shadow-[0_8px_24px_-16px_rgba(16,24,40,0.35)] transition hover:border-[#001DF3]/40"
    >
      <Link to={detailUrl} data-testid={`listing-detail-${item.id}`} className="block relative overflow-hidden rounded-2xl bg-slate-100">
        <img
          src={item.image}
          alt={item.title}
          loading="lazy"
          className="w-full aspect-[4/3] object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {item.verified !== false && (
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 bg-white/95 text-[#101828] text-[11px] font-semibold px-2.5 py-1 rounded-full">
            <BadgeCheck className="w-3.5 h-3.5 text-[#00B512]" />
            {item.condition === "Baru" ? "Baru" : "Terverifikasi"}
          </span>
        )}
        <button
          onClick={toggleLike}
          data-testid={`listing-like-${item.id}`}
          aria-label={liked ? "Hapus dari favorit" : "Simpan ke favorit"}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-[10px] bg-white flex items-center justify-center shadow-sm hover:scale-105 transition"
        >
          <Heart className={`w-4 h-4 text-rose-500 ${liked ? "fill-rose-500" : ""}`} />
        </button>
        <span className="absolute bottom-2.5 left-2.5 bg-[#001DF3] text-white text-[13px] font-bold px-3 py-1 rounded-full shadow-[0_4px_12px_-4px_rgba(0,29,243,0.6)]">
          {formatRupiahShort(price)}
        </span>
      </Link>

      <div className="px-1.5 pt-3 pb-1 flex-1 flex flex-col">
        <Link to={detailUrl} className="block flex-1">
          {promo ? (
            <p className="text-[12px] font-semibold text-[#00B512] line-clamp-1">{promo}</p>
          ) : cicilan > 0 ? (
            <p className="text-[12px] font-semibold text-[#00B512]">
              Cicilan ± {formatRupiahShort(Math.round(cicilan / 1e5) * 1e5)}/bln
            </p>
          ) : null}
          <h3 className="mt-1 text-[15px] font-bold text-[#101828] leading-snug line-clamp-1 group-hover:text-[#001DF3] transition">
            {item.title}
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-[12.5px] text-slate-500">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{item.location}</span>
          </p>
        </Link>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-x-3 flex-wrap text-[12.5px] text-slate-600">
            {specs.kt != null && (
              <span className="flex items-center gap-1">
                <BedDouble className="w-4 h-4 text-slate-400" /> {specs.kt} KT
              </span>
            )}
            {specs.km != null && (
              <span className="flex items-center gap-1">
                <Bath className="w-4 h-4 text-slate-400" /> {specs.km} KM
              </span>
            )}
            {specs.kt == null && specs.lt && <span>LT {specs.lt}</span>}
          </div>
          <a
            href={WA_URL(waText)}
            target="_blank"
            rel="noopener noreferrer"
            data-testid={`listing-wa-${item.id}`}
            aria-label={`Tanya tim Huniaja tentang ${item.title}`}
            className="shrink-0 w-9 h-9 rounded-full bg-[#00B512] text-white flex items-center justify-center hover:bg-[#009E0F] transition"
          >
            <MessageCircle className="w-4 h-4" />
          </a>
        </div>
      </div>
    </article>
  );
}
