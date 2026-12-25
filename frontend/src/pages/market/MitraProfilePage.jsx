import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BadgeCheck, Info, MessageCircle, Search, UserRound } from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import MarketCard, { useFavorites } from "../../components/market/MarketCard";
import { userApi } from "../../lib/market";
import { useSeo } from "../../lib/seo";
import { WA_URL } from "../../components/ChatWidget";

/* Profil publik Mitra Referral Huniaja: /mitra/:code (kode AG + 6 huruf/angka).
   Data dari GET /api/agents/:code yang sudah ada (hanya nama + kode mitra, tanpa kontak pribadi).
   Membuka halaman ini menyimpan kode referral (sama seperti ?ref=), jadi calon pembeli yang lanjut
   tercatat lewat mitra ini. Istilah mengikuti Permendag 33/2025: "mitra", bukan agen/broker properti. */

const CODE_RE = /^AG[0-9A-F]{6}$/;

function saveRef(code) {
  try {
    localStorage.setItem("huniaja_ref", JSON.stringify({ code, at: Date.now() }));
  } catch (e) {
    /* penyimpanan browser tidak tersedia */
  }
}

const initials = (name) =>
  String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "M";

export default function MitraProfilePage() {
  const params = useParams();
  const code = String(params.code || "").toUpperCase();
  const valid = CODE_RE.test(code);
  const favs = useFavorites();
  const [mitra, setMitra] = useState(null);
  const [state, setState] = useState(valid ? "loading" : "notfound");
  const [items, setItems] = useState(null);

  useEffect(() => {
    if (!valid) return undefined;
    let live = true;
    setState("loading");
    userApi
      .get(`/agents/${code}`)
      .then(({ data }) => {
        if (!live) return;
        setMitra(data);
        setState("ok");
        saveRef(data.agent_code || code);
      })
      .catch((e) => live && setState(e && e.response && e.response.status === 404 ? "notfound" : "error"));
    userApi
      .get("/search", { params: { per_page: 12, sort: "popular" } })
      .then(({ data }) => live && setItems(data.items || []))
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [code, valid]);

  const name = mitra ? mitra.name : "";
  useSeo({
    title: name ? `${name}, Mitra Referral Huniaja` : "Profil Mitra Referral Huniaja",
    description: name
      ? `${name} adalah Mitra Referral Huniaja. Lihat listing properti yang dicek tim Huniaja, survei lokasi gratis, dan dibantu urus KPR oleh tim Huniaja.`
      : "Profil Mitra Referral Huniaja.",
    path: `/mitra/${code}`,
  });

  const waText = `Halo tim Huniaja, saya dapat info dari mitra ${name || ""} (kode ${code}). Saya ingin tanya properti.`;

  return (
    <PageShell>
      <div className="bg-[#F5F7FC] [overflow-x:clip] min-h-[60vh]">
        <Container className="pt-6 lg:pt-10">
          {state === "loading" ? (
            <div className="h-[260px] rounded-[24px] lg:rounded-[32px] bg-[#001DF3]/80 animate-pulse" aria-busy="true" aria-label="Memuat profil mitra" />
          ) : state !== "ok" ? (
            <div className="rounded-[24px] lg:rounded-[32px] bg-white p-8 sm:p-10 text-center shadow-[0_12px_32px_rgba(10,18,64,0.06)]">
              <UserRound className="w-9 h-9 text-[#001DF3] mx-auto" aria-hidden="true" />
              <h1 className="mt-3 text-[22px] font-extrabold text-[#0A1240]">{state === "error" ? "Profil belum bisa dimuat" : "Profil mitra tidak ditemukan"}</h1>
              <p className="mt-1 text-sm text-slate-500">
                {state === "error" ? "Coba muat ulang halaman sebentar lagi." : "Kode mitra salah atau mitra sudah tidak aktif. Anda tetap bisa mencari properti atau bertanya langsung ke tim Huniaja."}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Link to="/cari-properti" className="h-11 px-5 rounded-full bg-[#001DF3] text-white text-[14px] font-bold inline-flex items-center gap-2">
                  <Search className="w-[18px] h-[18px]" aria-hidden="true" /> Cari properti
                </Link>
                <a href={WA_URL("Halo tim Huniaja, saya ingin tanya properti.")} target="_blank" rel="noopener noreferrer" className="h-11 px-5 rounded-full bg-[#F5F7FC] text-[#001DF3] text-[14px] font-bold inline-flex items-center gap-2">
                  <MessageCircle className="w-[18px] h-[18px]" aria-hidden="true" /> Chat tim Huniaja
                </a>
              </div>
            </div>
          ) : (
            <section className="relative rounded-[24px] lg:rounded-[32px] bg-[linear-gradient(120deg,#0A3BFF,#001DF3_55%,#0016C4)] text-white px-6 pt-7 pb-8 sm:px-10 sm:pt-9 lg:px-14 lg:py-11 overflow-hidden">
              <div className="absolute right-6 top-6 lg:right-10 lg:top-8 w-[110px] h-[80px] lg:w-[150px] lg:h-[110px] bg-[radial-gradient(rgba(255,255,255,0.45)_2.4px,transparent_2.6px)] [background-size:16px_16px] pointer-events-none" aria-hidden="true" />
              <nav aria-label="Breadcrumb" className="relative text-[13px] text-white/70">
                <Link to="/" className="hover:text-white">Beranda</Link> <span aria-hidden="true">/</span> <span className="text-white">Mitra</span>
              </nav>
              <div className="relative mt-5 flex flex-col sm:flex-row sm:items-center gap-5">
                <span className="w-20 h-20 rounded-[22px] bg-white text-[#001DF3] text-[28px] font-extrabold flex items-center justify-center shrink-0 shadow-[0_12px_30px_rgba(10,18,64,0.25)]" aria-hidden="true">
                  {initials(name)}
                </span>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC928] text-[#0A1240] text-[12.5px] font-extrabold px-3.5 py-[7px]">
                    <BadgeCheck className="w-4 h-4" aria-hidden="true" /> Mitra Referral Huniaja
                  </span>
                  <h1 className="mt-2.5 text-[28px] sm:text-[36px] lg:text-[40px] leading-[1.08] tracking-[-0.04em] font-extrabold break-words">{name}</h1>
                  <p className="mt-1 text-[14px] text-white/75">Kode mitra <span className="font-bold text-white tabular-nums">{mitra.agent_code || code}</span></p>
                </div>
              </div>
              <p className="relative mt-5 text-[15px] text-white/85 max-w-[620px]">
                {name} membagikan listing Huniaja kepada calon pembeli. Survei lokasi, pengecekan dokumen, dan bantuan KPR dilakukan langsung oleh tim Huniaja bersama developer.
              </p>
              <div className="relative mt-6 flex flex-wrap gap-2.5">
                <a href={WA_URL(waText)} target="_blank" rel="noopener noreferrer" className="h-11 px-5 rounded-full bg-white text-[#001DF3] text-[14px] font-extrabold inline-flex items-center gap-2 hover:bg-white/90">
                  <MessageCircle className="w-[18px] h-[18px]" aria-hidden="true" /> Chat tim Huniaja
                </a>
                <Link to="/cari-properti" className="h-11 px-5 rounded-full border border-white/40 text-white text-[14px] font-bold inline-flex items-center gap-2 hover:bg-white/10">
                  <Search className="w-[18px] h-[18px]" aria-hidden="true" /> Cari semua properti
                </Link>
              </div>
            </section>
          )}
        </Container>

        {state === "ok" && (
          <Container className="py-8 md:py-10">
            <div className="rounded-[20px] bg-white p-4 sm:p-5 flex gap-3 shadow-[0_12px_32px_rgba(10,18,64,0.06)]">
              <Info className="w-5 h-5 text-[#001DF3] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-[13px] text-slate-600 leading-relaxed">
                Mitra Referral Huniaja bukan broker atau agen properti berlisensi. Mitra hanya membagikan informasi listing dan meneruskan calon pembeli ke tim Huniaja.
                Harga, negosiasi, tanda jadi, dan transaksi ditangani tim Huniaja bersama developer, bukan oleh mitra. Jangan transfer uang ke rekening pribadi mitra.
              </p>
            </div>

            <h2 className="mt-8 text-[20px] font-extrabold text-[#0A1240] tracking-[-0.02em]">Listing pilihan</h2>
            {!items ? (
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-[320px] rounded-[24px] bg-white/70 animate-pulse" />
                ))}
              </div>
            ) : items.length ? (
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {items.map((l) => (
                  <MarketCard key={l.id} l={l} fav={favs.ids.has(l.id)} onFav={favs.toggle} />
                ))}
              </div>
            ) : (
              <p className="mt-5 rounded-[24px] bg-white p-6 text-center text-sm text-slate-500">Belum ada listing yang tayang.</p>
            )}
            {items && items.length > 0 && (
              <div className="mt-6 text-center">
                <Link to="/cari-properti" className="inline-flex h-11 px-6 rounded-full bg-white text-[#001DF3] text-[14px] font-bold items-center shadow-[0_8px_20px_rgba(10,18,64,0.06)] hover:bg-[#EEF1FF]">
                  Lihat semua listing
                </Link>
              </div>
            )}

            <div className="mt-10 rounded-[24px] lg:rounded-[32px] bg-white p-6 sm:p-8 shadow-[0_12px_32px_rgba(10,18,64,0.06)] flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex-1">
                <p className="text-[18px] font-extrabold text-[#0A1240] tracking-[-0.02em]">Ingin jadi Mitra Referral Huniaja?</p>
                <p className="mt-1 text-sm text-slate-600">Belajar gratis di Huniaja Academy, lalu bagikan listing ke kenalan Anda.</p>
              </div>
              <Link to="/untuk-agen" className="h-11 px-5 rounded-full bg-[#001DF3] text-white text-[14px] font-extrabold inline-flex items-center justify-center hover:bg-[#0016C4] shrink-0">
                Pelajari program mitra
              </Link>
            </div>
          </Container>
        )}
      </div>
    </PageShell>
  );
}
