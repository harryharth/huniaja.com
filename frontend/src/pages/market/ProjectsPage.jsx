import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, MapPin, Building2, ShieldCheck, Scale, X } from "lucide-react";
import { PageShell, PageHero, Container, btn } from "../../components/site/ui";
import { userApi, rupiah, fileUrl, rememberRef } from "../../lib/market";
import { projectPath } from "../../lib/seo";
import HjSelect from "../../components/HjSelect";

/* Katalog proyek dari developer terverifikasi + halaman bandingkan. */

const COMPARE_KEY = "huniaja_compare";
export function getCompare() {
  try {
    return JSON.parse(localStorage.getItem(COMPARE_KEY) || "[]").slice(0, 3);
  } catch (e) {
    return [];
  }
}
function setCompare(next, save = true) {
  localStorage.setItem(COMPARE_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event("huniaja-compare"));
  // Signed-in users keep the list on their account (other devices see it too).
  // Visitors without an account keep it on this device only; the 401 is ignored.
  if (save) userApi.put("/me/compare", { ids: next }).catch(() => {});
}
export function toggleCompare(id) {
  const cur = getCompare();
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-3);
  setCompare(next);
  return next;
}
// Once per page load: merge this device's list with the one saved on the account.
let compareSynced = false;
function syncCompare() {
  if (compareSynced) return;
  compareSynced = true;
  userApi
    .get("/me/compare")
    .then((r) => {
      const local = getCompare();
      const merged = [...new Set([...(r.data.ids || []), ...local])].slice(-3);
      const same = merged.join() === local.join();
      if (!same) setCompare(merged, false);
      if (merged.join() !== (r.data.ids || []).join()) userApi.put("/me/compare", { ids: merged }).catch(() => {});
    })
    .catch(() => {});
}
export function useCompare() {
  const [list, setList] = useState(getCompare);
  useEffect(() => {
    const on = () => setList(getCompare());
    window.addEventListener("huniaja-compare", on);
    syncCompare();
    return () => window.removeEventListener("huniaja-compare", on);
  }, []);
  return list;
}

export function CompareBar() {
  const list = useCompare();
  if (!list.length) return null;
  return (
    <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] lg:bottom-6 left-1/2 -translate-x-1/2 z-40 bg-[#101828] text-white rounded-full pl-5 pr-2 py-2 flex items-center gap-3 shadow-2xl">
      <Scale className="w-4 h-4" />
      <span className="text-sm font-semibold">{list.length} proyek dipilih</span>
      <Link to="/bandingkan" className="h-9 px-4 rounded-full bg-white text-[#101828] text-sm font-bold inline-flex items-center">
        Bandingkan
      </Link>
    </div>
  );
}

export function ProjectCard({ p }) {
  const compare = useCompare();
  const on = compare.includes(p.id);
  return (
    <article className="group bg-white rounded-[24px] border border-slate-200/80 overflow-hidden shadow-[0_10px_30px_-22px_rgba(16,24,40,0.45)] hover:-translate-y-0.5 transition">
      <Link to={projectPath(p)} className="block">
        <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
          {p.images && p.images[0] ? (
            <img src={fileUrl(p.images[0])} alt={p.name} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" loading="lazy" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-400"><Building2 className="w-8 h-8" /></div>
          )}
        </div>
        <div className="p-5">
          <p className="text-[12px] font-semibold text-slate-500 inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00B512]" /> {p.developer_name}
          </p>
          <h3 className="mt-1 text-[18px] font-extrabold text-[#101828] tracking-[-0.01em] leading-snug">{p.name}</h3>
          <p className="mt-1 text-[13px] text-slate-500 inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {p.location}</p>
          <div className="mt-4 flex items-end justify-between gap-2">
            <div>
              <p className="text-[11px] text-slate-500">Mulai dari</p>
              <p className="text-[18px] font-extrabold text-[#001DF3] tabular-nums">{p.price_from ? rupiah(p.price_from) : "Hubungi kami"}</p>
            </div>
            <span className={`text-[12px] font-bold rounded-full px-2.5 py-1 ${p.unit_available ? "bg-[#00B512]/10 text-[#007A0C]" : "bg-slate-100 text-slate-500"}`}>
              {p.unit_available ? `${p.unit_available} unit tersedia` : "Habis"}
            </span>
          </div>
        </div>
      </Link>
      <div className="px-5 pb-5 -mt-1">
        <button
          type="button"
          onClick={() => toggleCompare(p.id)}
          className={`w-full h-10 rounded-full text-[13px] font-bold border transition ${on ? "bg-[#001DF3]/[0.08] border-[#001DF3] text-[#001DF3]" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}
        >
          {on ? "Dipilih untuk dibandingkan" : "+ Bandingkan"}
        </button>
      </div>
    </article>
  );
}

export default function ProjectsPage() {
  const [items, setItems] = useState(null);
  const [q, setQ] = useState("");
  const [city, setCity] = useState("Semua");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    rememberRef();
    userApi
      .get("/projects")
      .then((r) => setItems(r.data || []))
      .catch(() => {
        setItems([]);
        setFailed(true);
      });
  }, []);

  const cities = useMemo(() => ["Semua", ...new Set((items || []).map((p) => p.city).filter(Boolean))], [items]);
  const shown = (items || []).filter(
    (p) => (city === "Semua" || p.city === city) && (!q || `${p.name} ${p.location} ${p.developer_name}`.toLowerCase().includes(q.toLowerCase()))
  );

  return (
    <PageShell>
      <PageHero
        eyebrow="Langsung dari developer terverifikasi"
        title="Proyek baru dengan stok unit yang selalu terbaru"
        desc="Lihat unit yang masih tersedia, hitung cicilan, lalu booking. Proses sampai serah terima bisa dipantau dari dashboard Anda."
      >
        <div className="mt-7 flex flex-col sm:flex-row gap-2 max-w-2xl">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari nama proyek, lokasi, atau developer"
              className="w-full h-12 pl-11 pr-4 rounded-full bg-white border border-slate-200 outline-none focus:border-[#001DF3] text-sm"
            />
          </div>
          <HjSelect icon="location_on" aria-label="Kota" value={city} onChange={(e) => setCity(e.target.value)} className="h-12 pl-4 pr-3 min-w-[180px] rounded-full bg-white border border-slate-200 text-sm font-semibold text-[#101828]">
            {cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </HjSelect>
        </div>
      </PageHero>

      <Container className="py-12 md:py-16">
        {items === null ? (
          <p className="text-center text-slate-500 py-16">Memuat proyek...</p>
        ) : shown.length === 0 ? (
          <div className="text-center py-16 max-w-md mx-auto">
            <p className="font-bold text-[#101828] text-lg">{failed ? "Daftar proyek belum bisa dimuat" : "Belum ada proyek yang cocok"}</p>
            <p className="mt-2 text-sm text-slate-500">
              {failed ? "Coba muat ulang halaman sebentar lagi." : "Proyek baru tampil di sini setelah diverifikasi tim Huniaja. Lihat juga listing kami yang lain."}
            </p>
            <Link to="/cari-properti" className={`${btn.primary} mt-6`}>Lihat semua listing</Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {shown.map((p) => (
              <ProjectCard key={p.id} p={p} />
            ))}
          </div>
        )}
        <div className="mt-14 rounded-[28px] hj-dark-panel text-white p-7 md:p-10 flex flex-col md:flex-row md:items-center gap-5 justify-between">
          <div>
            <h2 className="text-[22px] md:text-[28px] font-extrabold tracking-[-0.02em]">Developer atau Mitra Affiliate?</h2>
            <p className="mt-2 text-white/75 max-w-xl">Developer mengelola proyek, unit, dan prospek dalam satu tempat. Mitra Affiliate merekomendasikan pembeli. Gratis mendaftar, diverifikasi tim Huniaja.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/login?daftar=developer" className="h-12 px-6 rounded-full font-bold inline-flex items-center justify-center bg-white text-[#101828] hover:bg-white/90 transition">Daftar developer</Link>
            <Link to="/login?daftar=agent" className={btn.ghostLight}>Daftar Mitra Affiliate</Link>
          </div>
        </div>
      </Container>
      <CompareBar />
    </PageShell>
  );
}

export function ComparePage() {
  const ids = useCompare();
  const [items, setItems] = useState(null);
  useEffect(() => {
    Promise.all(ids.map((id) => userApi.get(`/projects/${id}`).then((r) => r.data).catch(() => null))).then((l) => setItems(l.filter(Boolean)));
  }, [ids]);

  const rows = [
    ["Jenis", (p) => (p.offer_type === "rent" ? `Disewakan (per ${p.rent_period || "bulan"})` : "Dijual")],
    ["Developer", (p) => p.developer_name],
    ["Lokasi", (p) => p.location],
    ["Harga mulai", (p) => (p.price_from ? rupiah(p.price_from) : "-")],
    ["Harga tertinggi", (p) => (p.price_to ? rupiah(p.price_to) : "-")],
    ["Unit tersedia", (p) => `${p.unit_available || 0} dari ${p.unit_total || 0}`],
    ["Tipe kamar", (p) => [...new Set((p.units || []).map((u) => u.kt).filter(Boolean))].sort().join(", ") + " KT"],
    ["Luas tanah", (p) => {
      const l = (p.units || []).map((u) => u.lt).filter(Boolean);
      return l.length ? `${Math.min(...l)}–${Math.max(...l)} m²` : "-";
    }],
    ["Kamar mandi", (p) => {
      const k = [...new Set((p.units || []).map((u) => u.km).filter(Boolean))].sort();
      return k.length ? k.join(", ") + " KM" : "-";
    }],
    ["Legalitas", (p) => p.legal || "-"],
    ["Pembayaran", (p) => (p.payment_methods || []).map((m) => ({ kpr: "KPR", cash: "Cash", land: "Tanah", secondary: "Sekunder" }[m])).join(", ")],
    ["Fasilitas", (p) => (p.facilities || []).join(", ") || "-"],
    ["Promo", (p) => p.promo || "-"],
  ];

  return (
    <PageShell>
      <Container className="py-10 md:py-14">
        <h1 className="text-[28px] md:text-[40px] font-extrabold text-[#101828] tracking-[-0.03em]">Bandingkan proyek</h1>
        <p className="mt-2 text-slate-600">Pilih hingga 3 proyek dari katalog untuk dibandingkan berdampingan. Jika Anda masuk, daftar ini tersimpan di akun Anda.</p>
        {items === null ? (
          <p className="py-16 text-center text-slate-500">Memuat...</p>
        ) : items.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-bold text-[#101828]">Belum ada proyek yang dipilih</p>
            <Link to="/proyek" className={`${btn.primary} mt-5`}>Buka katalog proyek</Link>
          </div>
        ) : (
          <div className="mt-8 overflow-x-auto -mx-4 px-4">
            <table className="w-full min-w-[640px] border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th className="w-40" />
                  {items.map((p) => (
                    <th key={p.id} className="text-left align-top p-3">
                      <div className="rounded-2xl overflow-hidden aspect-[16/10] bg-slate-100">
                        {p.images && p.images[0] && <img src={fileUrl(p.images[0])} alt="" className="w-full h-full object-cover" />}
                      </div>
                      <Link to={projectPath(p)} className="mt-3 block text-[16px] font-extrabold text-[#101828] hover:text-[#001DF3]">{p.name}</Link>
                      <button type="button" onClick={() => toggleCompare(p.id)} className="mt-1 text-[12px] text-slate-500 hover:text-red-600 inline-flex items-center gap-1">
                        <X className="w-3 h-3" /> Hapus
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, fn]) => (
                  <tr key={label}>
                    <td className="p-3 font-semibold text-slate-500 border-t border-slate-200 align-top">{label}</td>
                    {items.map((p) => (
                      <td key={p.id} className="p-3 text-[#101828] border-t border-slate-200 align-top">{fn(p)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Container>
    </PageShell>
  );
}
