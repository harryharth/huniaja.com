import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useProperties, citySlug } from "./AppHomeMobile";
import MarketCard, { useFavorites, propertyToCard } from "./MarketCard";
import Icon from "../Icon";

/* Halaman cari/daftar proyek versi HP (isi aplikasi v5, di bawah lg):
   judul "Proyek di <kota>" + jumlah, kolom cari, chip filter, grid 2 kolom MarketCard (sama dengan beranda dan desktop).
   Data dari /api/properties; kota dari alamat (/cari-properti/lokasi/:city atau ?city=), kata kunci dari ?q=. */

const CHIPS = [
  { key: "all", label: "Semua" },
  { key: "cheap", label: "Termurah" },
  { key: "u500", label: "< Rp500 jt" },
  { key: "kt3", label: "3 kamar" },
];

// specs.kt bisa angka (3) atau rentang ("2–3"): pakai angka terbesar.
const maxKt = (p) => {
  const nums = String((p.specs && p.specs.kt) || "").match(/\d+/g);
  return nums ? Math.max(...nums.map(Number)) : 0;
};

export default function AppProjectListMobile({ city = "", q = "" }) {
  const navigate = useNavigate();
  const { items, failed } = useProperties();
  const favs = useFavorites();
  const [chip, setChip] = useState("all");
  const [text, setText] = useState(q);
  useEffect(() => setText(q), [q]);

  const all = items || [];
  const cityCounts = {};
  all.forEach((p) => {
    if (p.city) cityCounts[p.city] = (cityCounts[p.city] || 0) + 1;
  });
  const cities = Object.entries(cityCounts).sort((a, b) => b[1] - a[1]);
  const cityName = city ? (cities.find(([name]) => citySlug(name) === citySlug(city)) || [])[0] || "" : "";

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  let list = all.filter((p) => {
    if (city && citySlug(p.city) !== citySlug(city)) return false;
    if (!words.length) return true;
    const hay = [p.title, p.location, p.city, p.developer, p.type].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  });
  if (chip === "u500") list = list.filter((p) => Number(p.price_value) > 0 && Number(p.price_value) < 500e6);
  if (chip === "kt3") list = list.filter((p) => maxKt(p) >= 3);
  if (chip === "cheap" || chip === "u500") {
    list = list.slice().sort((a, b) => (Number(a.price_value) || Infinity) - (Number(b.price_value) || Infinity));
  }

  const submit = (e) => {
    e.preventDefault();
    const s = text.trim();
    const hit = cities.find(([name]) => name.toLowerCase() === s.toLowerCase());
    if (hit) navigate(`/cari-properti/lokasi/${citySlug(hit[0])}`);
    else navigate(s ? `/cari-properti?q=${encodeURIComponent(s)}` : "/cari-properti");
  };

  const chipCls = (on) =>
    `shrink-0 h-9 px-3.5 rounded-full text-[12.5px] font-bold whitespace-nowrap border transition ${
      on ? "bg-[#001DF3] border-[#001DF3] text-white" : "bg-white border-[#E3E7F5] text-[#0A1033]"
    }`;

  return (
    <section className="mx-auto max-w-[640px] px-5 pt-4 pb-10 bg-white" aria-label="Daftar proyek">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-[20px] font-extrabold tracking-[-0.01em] text-[#0A1033] truncate">Proyek di {cityName || (city ? city.replace(/-/g, " ") : "semua kota")}</h1>
        <span className="shrink-0 text-[12px] font-semibold text-[#667085]" aria-live="polite">
          {items ? `${list.length} proyek` : ""}
        </span>
      </div>

      <form
        role="search"
        onSubmit={submit}
        className="mt-2.5 flex items-center gap-2 h-[50px] rounded-full border border-[#E3E7F5] bg-white pl-4 pr-[5px] focus-within:ring-2 focus-within:ring-[#001DF3]/25"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#001DF3" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" className="shrink-0">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <label className="flex-1 min-w-0">
          <span className="sr-only">Cari kota, kawasan, atau proyek</span>
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={cityName || "Cari kota, kawasan, atau proyek"}
            className="w-full bg-transparent border-0 outline-none text-[13.5px] font-semibold text-[#0A1033] placeholder:text-[#98A2B3]"
          />
        </label>
        <button type="submit" className="shrink-0 h-10 px-[18px] rounded-full bg-[#001DF3] text-white text-[13px] font-extrabold">
          Cari
        </button>
      </form>

      <div className="mt-3 -mx-5 px-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filter">
        {CHIPS.map((c) => (
          <button key={c.key} type="button" aria-pressed={chip === c.key} onClick={() => setChip(c.key)} className={chipCls(chip === c.key)}>
            {c.label}
          </button>
        ))}
        {cities.map(([name, n]) => {
          const on = citySlug(name) === citySlug(city);
          return (
            <Link key={name} to={on ? "/cari-properti" : `/cari-properti/lokasi/${citySlug(name)}`} aria-current={on ? "page" : undefined} className={`${chipCls(on)} inline-flex items-center gap-1`}>
              <Icon name="location_on" size={16} />
              {name} <span className={on ? "text-white/70" : "text-slate-400"}>{n}</span>
            </Link>
          );
        })}
      </div>

      {failed ? (
        <div className="mt-6 rounded-[20px] border border-[#EEF1FF] p-6 text-center">
          <p className="font-extrabold text-[#0A1033]">Daftar proyek belum bisa dimuat</p>
          <p className="mt-1 text-[13.5px] text-slate-600">Periksa koneksi lalu muat ulang halaman.</p>
        </div>
      ) : !items ? (
        <ul className="mt-3 grid grid-cols-2 gap-3" aria-busy="true">
          {[0, 1, 2, 3].map((k) => (
            <li key={k} className="rounded-[20px] ring-1 ring-slate-200 bg-white overflow-hidden">
              <div className="aspect-[4/3] bg-slate-100 animate-pulse" />
              <div className="p-3.5 space-y-2.5">
                <div className="h-5 w-1/2 rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-4/5 rounded bg-slate-100 animate-pulse" />
                <div className="h-3.5 w-3/5 rounded bg-slate-100 animate-pulse" />
                <div className="h-3.5 w-full rounded bg-slate-100 animate-pulse" />
              </div>
            </li>
          ))}
        </ul>
      ) : list.length === 0 ? (
        <div className="mt-6 rounded-[20px] border border-[#EEF1FF] p-6 text-center">
          <p className="font-extrabold text-[#0A1033]">Belum ada proyek yang cocok</p>
          <p className="mt-1 text-[13.5px] text-slate-600">Coba kata kunci atau kota lain.</p>
          <Link to="/cari-properti" className="mt-4 inline-flex h-10 px-5 rounded-full bg-[#001DF3] text-white text-[13.5px] font-bold items-center">
            Lihat semua proyek
          </Link>
        </div>
      ) : (
        <ul className="mt-3 grid grid-cols-2 gap-3">
          {list.map((p) => (
            <li key={p.id}>
              <MarketCard l={propertyToCard(p)} fav={favs.ids.has(p.id)} onFav={favs.toggle} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
