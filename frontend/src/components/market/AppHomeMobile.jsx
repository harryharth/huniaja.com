import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { userApi, fileUrl, shortRupiah } from "../../lib/market";

/* Isi aplikasi v5, khusus HP (di bawah lg): baris 4 kategori dan "Proyek terbaru" (kartu potret, digeser).
   Data selalu dari /api/properties, tidak ada data karangan. Desktop tidak memakai komponen ini. */

// Satu permintaan untuk semua komponen HP di halaman yang sama.
let cache = null;
export function useProperties() {
  const [state, setState] = useState(() => (cache && cache.data ? { items: cache.data, failed: false } : { items: null, failed: false }));
  useEffect(() => {
    let alive = true;
    if (!cache || cache.failed) {
      cache = { promise: userApi.get("/properties", { timeout: 15000 }).then((r) => (Array.isArray(r.data) ? r.data : [])) };
      cache.promise
        .then((d) => {
          cache.data = d;
        })
        .catch(() => {
          cache.failed = true;
        });
    }
    cache.promise
      .then((d) => alive && setState({ items: d.filter((p) => p && (!p.status || p.status === "published")), failed: false }))
      .catch(() => alive && setState({ items: [], failed: true }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

// "Grogol, Limo, Depok" -> "Limo, Depok"
export const shortPlace = (p) => {
  const parts = String(p.location || "").split(",").map((s) => s.trim()).filter(Boolean);
  return parts.length >= 2 ? parts.slice(-2).join(", ") : p.location || p.city || "";
};

export const priceText = (p) => p.price || (Number(p.price_value) > 0 ? shortRupiah(p.price_value) : "Hubungi Huniaja");

// "Kab. Bogor" dan "kab-bogor" dianggap sama.
export const citySlug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/* Kartu foto potret: foto (object-fit: cover), nama, lokasi, harga, cicilan dari field installment. */
export function ProjectCard({ p, className = "" }) {
  return (
    <Link
      to={`/properti/${encodeURIComponent(p.id)}`}
      className={`block h-full rounded-[18px] bg-white border border-[#EEF1FF] shadow-[0_12px_22px_-16px_rgba(10,16,51,0.45)] overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#001DF3] ${className}`}
    >
      <span className="block relative aspect-[3/4] bg-[#E8ECFF]">
        {p.image && <img src={fileUrl(p.image)} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />}
      </span>
      <span className="block px-2.5 pt-2.5 pb-3">
        <span className="block text-[13px] font-extrabold text-[#0A1033] truncate">{p.title}</span>
        <span className="block mt-px text-[10.5px] font-medium text-[#667085] truncate">{shortPlace(p)}</span>
        <span className="block mt-1.5 text-[12.5px] font-extrabold text-[#001DF3] tabular-nums truncate">{priceText(p)}</span>
        {p.installment && <span className="block mt-px text-[10px] leading-snug font-bold text-[#008C0E] line-clamp-2">{p.installment}</span>}
      </span>
    </Link>
  );
}

const CATS = [
  { label: "Rumah baru", icon: "home", bg: "#E8EDFF", fg: "#001DF3", to: "/cari-properti?condition=baru" },
  { label: "Lokasi", icon: "location_on", bg: "#E5F8E8", fg: "#00A611", sheet: true },
  { label: "Simulasi KPR", icon: "calculate", bg: "#FFF3D6", fg: "#D99A00", to: "/kpr" },
  { label: "Developer", icon: "apartment", bg: "#EDE8FF", fg: "#5B3CF5", to: "/developer" },
];

function CitySheet({ items, onClose }) {
  const navigate = useNavigate();
  const cities = {};
  (items || []).forEach((p) => {
    if (p.city) cities[p.city] = (cities[p.city] || 0) + 1;
  });
  const list = Object.entries(cities).sort((a, b) => b[1] - a[1]);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="lg:hidden fixed inset-0 z-[60] bg-[#101828]/40" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pilih lokasi"
        className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-[24px] bg-white p-5 pb-[calc(20px+env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <p className="text-[17px] font-extrabold text-[#0A1033]">Pilih lokasi</p>
          <button type="button" onClick={onClose} aria-label="Tutup" className="w-9 h-9 rounded-full border border-slate-200 inline-flex items-center justify-center">
            <span className="ms text-[20px]" aria-hidden="true">close</span>
          </button>
        </div>
        {!items ? (
          <p className="py-6 text-center text-[14px] text-slate-500">Memuat...</p>
        ) : list.length === 0 ? (
          <p className="py-6 text-center text-[14px] text-slate-500">Belum ada lokasi.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {list.map(([name, n]) => (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(`/cari-properti/lokasi/${citySlug(name)}`);
                  }}
                  className="w-full flex items-center gap-3 py-3.5 text-left"
                >
                  <span className="w-10 h-10 rounded-[14px] bg-[#E5F8E8] inline-flex items-center justify-center">
                    <span className="ms ms-fill text-[22px] text-[#00A611]" aria-hidden="true">location_on</span>
                  </span>
                  <span className="flex-1 text-[15px] font-bold text-[#0A1033]">{name}</span>
                  <span className="text-[13px] text-slate-500 tabular-nums">{n} proyek</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function AppHomeMobile() {
  const { items, failed } = useProperties();
  const [sheet, setSheet] = useState(false);
  const latest = (items || [])
    .slice()
    .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))
    .slice(0, 10);

  return (
    <section className="lg:hidden bg-[#F5F7FC] pb-8 -mt-4" aria-label="Menu cepat dan proyek terbaru">
      <div className="mx-auto max-w-[640px] px-5">
        <ul className="grid grid-cols-4 gap-2">
          {CATS.map((c) => {
            const inner = (
              <>
                <span className="flex items-center justify-center h-14 rounded-[20px]" style={{ background: c.bg }}>
                  <span className="ms ms-fill text-[28px]" style={{ color: c.fg }} aria-hidden="true">
                    {c.icon}
                  </span>
                </span>
                <span className="block mt-1.5 text-[11px] font-bold text-[#0A1033] text-center leading-tight">{c.label}</span>
              </>
            );
            return (
              <li key={c.label}>
                {c.sheet ? (
                  <button type="button" onClick={() => setSheet(true)} className="block w-full">
                    {inner}
                  </button>
                ) : (
                  <Link to={c.to} className="block">
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>

        {!failed && (
          <>
            <div className="mt-6 flex items-baseline justify-between">
              <h2 className="text-[17px] font-extrabold text-[#0A1033]">Proyek terbaru</h2>
              <Link to="/cari-properti" className="text-[12px] font-semibold text-[#98A2B3] hover:text-[#001DF3]">
                Lihat semua
              </Link>
            </div>
            {/* Jarak kiri kartu pertama sama dengan judul: scroll-padding ikut 20px agar snap tidak menempelkan kartu ke tepi layar.
                Jarak kanan kartu terakhir: gap 12px + elemen ::after 8px = 20px (padding kanan sering diabaikan Safari). */}
            <ul
              className="mt-2.5 -mx-5 pl-5 scroll-pl-5 flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 after:content-[''] after:shrink-0 after:w-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              aria-label="Proyek terbaru"
              aria-busy={!items}
            >
              {!items
                ? [0, 1, 2].map((k) => (
                    <li key={k} className="shrink-0 w-[150px] sm:w-[190px]">
                      <div className="rounded-[18px] bg-white aspect-[3/4] animate-pulse" />
                    </li>
                  ))
                : latest.map((p) => (
                    <li key={p.id} className="snap-start shrink-0 w-[150px] sm:w-[190px]">
                      <ProjectCard p={p} />
                    </li>
                  ))}
            </ul>
          </>
        )}
      </div>
      {sheet && <CitySheet items={items} onClose={() => setSheet(false)} />}
    </section>
  );
}
