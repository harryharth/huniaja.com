import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PageShell } from "../components/site/ui";
import { useAuth } from "../context/AuthContext";
import { userApi } from "../lib/market";
import { useSeo } from "../lib/seo";
import { FavoritTab } from "./AkunPage";
import Icon from "../components/Icon";

/* Wishlist: properti dan proyek yang disimpan lewat ikon hati (API /user/favorites).
   Belum masuk: ajakan masuk, lalu kembali ke halaman ini. */
export default function WishlistPage() {
  const { user, loading } = useAuth();
  const [items, setItems] = useState(null);
  useSeo({ title: "Wishlist | Huniaja", path: "/wishlist" });

  useEffect(() => {
    if (!user) return undefined;
    let alive = true;
    setItems(null);
    userApi
      .get("/user/favorites")
      .then((r) => alive && setItems(r.data || []))
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, [user]);

  return (
    <PageShell>
      <section className="mx-auto max-w-6xl px-4 md:px-6 pt-6 md:pt-10 pb-12">
        <h1 className="text-[26px] md:text-[34px] font-bold tracking-tight text-[#101828]">Wishlist</h1>
        <p className="mt-1 text-[14.5px] text-slate-500">Properti dan proyek yang Anda simpan dengan ikon hati.</p>
        <div className="mt-6">
          {loading ? null : !user ? (
            <div className="rounded-3xl border border-slate-200 bg-white px-6 py-12 text-center">
              <span className="mx-auto w-14 h-14 rounded-2xl bg-[#E9EDFF] text-[#001DF3] flex items-center justify-center">
                <Icon name="favorite" size={28} />
              </span>
              <h2 className="mt-4 text-lg font-bold text-[#101828]">Masuk untuk melihat wishlist</h2>
              <p className="mt-1 text-sm text-slate-500 max-w-sm mx-auto">
                Simpan properti yang Anda suka, lalu buka lagi kapan saja dari HP atau komputer.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  to={`/login?next=${encodeURIComponent("/wishlist")}`}
                  className="h-11 px-6 rounded-full bg-[#001DF3] text-white text-sm font-semibold inline-flex items-center justify-center hover:bg-[#0017C4] transition"
                >
                  Masuk
                </Link>
                <Link
                  to="/cari-properti"
                  className="h-11 px-6 rounded-full border border-slate-300 text-[#101828] text-sm font-semibold inline-flex items-center justify-center hover:border-[#001DF3] transition"
                >
                  Jelajahi properti
                </Link>
              </div>
            </div>
          ) : (
            <FavoritTab loading={items === null} favorites={items || []} />
          )}
        </div>
      </section>
    </PageShell>
  );
}
