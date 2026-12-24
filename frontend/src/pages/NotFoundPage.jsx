import React from "react";
import { Link } from "react-router-dom";
import { PageShell, Container, btn } from "../components/site/ui";
import Icon from "../components/Icon";

// Halaman 404: tautan mati kini terlihat (sebelumnya diam-diam dialihkan ke beranda).
export default function NotFoundPage() {
  return (
    <PageShell>
      <section className="py-20 md:py-28 bg-[#F6F7F9]">
        <Container className="text-center">
          <div className="mx-auto max-w-xl">
            <span className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[20px] bg-[#001DF3]/[0.08] text-[#001DF3]">
              <Icon name="travel_explore" size={32} />
            </span>
            <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-[#001DF3]">Halaman tidak ditemukan</p>
            <h1 className="mt-2 text-[28px] md:text-[36px] font-extrabold leading-tight text-[#101828]">Halaman ini tidak tersedia</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
              Tautan mungkin sudah berubah atau salah ketik. Silakan lanjut dari salah satu halaman di bawah.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link to="/cari-properti" className={btn.primary}>
                Cari Properti
              </Link>
              <Link to="/" className={btn.outline}>
                Ke Beranda
              </Link>
            </div>
            <p className="mt-6 text-[14px] text-slate-500">
              Butuh bantuan?{" "}
              <Link to="/faq" className="font-semibold text-[#001DF3] hover:underline">
                Pusat Bantuan
              </Link>
            </p>
          </div>
        </Container>
      </section>
    </PageShell>
  );
}
