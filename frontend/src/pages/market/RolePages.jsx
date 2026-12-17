import React from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import { useAuth } from "../../context/AuthContext";
import { useSeo } from "../../lib/seo";

/* Halaman penjelasan untuk developer dan agen. Isinya hanya fitur yang sudah berjalan di dashboard. */

function RolePage({ role, title, desc, seoTitle, path, groups, steps, dashMenu }) {
  const { user } = useAuth();
  useSeo({ title: seoTitle, description: desc, path });
  const signedAs = user && user.role === role;
  const primary = signedAs
    ? { to: `/dashboard?menu=${dashMenu}`, label: "Buka dashboard" }
    : { to: `/login?daftar=${role}`, label: role === "developer" ? "Daftar sebagai developer" : "Daftar sebagai agen" };
  return (
    <PageShell>
      <section className="bg-[#F8FAFC] border-b border-slate-200/70">
        <Container className="py-12 md:py-20">
          <div className="max-w-3xl">
            <h1 className="text-[34px] md:text-[50px] font-bold text-[#101828] leading-[1.05] tracking-[-0.035em]">{title}</h1>
            <p className="mt-5 text-[17px] text-slate-600 leading-relaxed">{desc}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to={primary.to} className="h-12 px-6 rounded-full bg-[#001DF3] text-white font-semibold inline-flex items-center hover:bg-[#0017C4]">{primary.label}</Link>
              {!user && (
                <Link to="/login" className="h-12 px-6 rounded-full bg-white border border-slate-300 text-[#101828] font-semibold inline-flex items-center hover:border-[#001DF3] hover:text-[#001DF3]">Sudah punya akun? Masuk</Link>
              )}
            </div>
          </div>
        </Container>
      </section>

      <Container className="py-14 md:py-20">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-12">
          {groups.map((g) => (
            <section key={g.title}>
              <h2 className="text-[20px] font-semibold text-[#101828]">{g.title}</h2>
              <ul className="mt-4 space-y-3">
                {g.items.map((it) => (
                  <li key={it} className="flex gap-3 text-[15px] text-slate-700 leading-relaxed">
                    <Check className="w-5 h-5 text-[#00B512] shrink-0 mt-0.5" aria-hidden="true" />
                    {it}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="mt-16">
          <h2 className="text-[24px] md:text-[30px] font-bold text-[#101828] tracking-[-0.02em]">Cara mulai</h2>
          <ol className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-px bg-slate-200 rounded-2xl overflow-hidden border border-slate-200">
            {steps.map((s, i) => (
              <li key={s.title} className="bg-white p-6">
                <span className="w-8 h-8 rounded-full bg-[#001DF3]/[0.08] text-[#001DF3] text-[14px] font-bold inline-flex items-center justify-center">{i + 1}</span>
                <h3 className="mt-4 font-semibold text-[#101828]">{s.title}</h3>
                <p className="mt-1 text-[14.5px] text-slate-600 leading-relaxed">{s.desc}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-14 rounded-[24px] bg-[#101828] text-white p-7 md:p-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <p className="text-[18px] md:text-[22px] font-semibold max-w-xl">Pendaftaran gratis. Akun diverifikasi tim Huniaja sebelum bisa digunakan penuh.</p>
          <Link to={primary.to} className="h-12 px-6 rounded-full bg-white text-[#101828] font-semibold inline-flex items-center justify-center hover:bg-white/90 shrink-0">{primary.label}</Link>
        </div>
      </Container>
    </PageShell>
  );
}

export function ForDeveloperPage() {
  return (
    <RolePage
      role="developer"
      dashMenu="proyek"
      path="/untuk-developer"
      seoTitle="Untuk Developer | Pasarkan dan Kelola Proyek Properti di Huniaja"
      title="Pasarkan proyek dan kelola penjualan dari satu dashboard"
      desc="Pasang proyek, atur harga dan stok unit, terima prospek dari pembeli dan agen, lalu pantau setiap booking sampai serah terima."
      groups={[
        {
          title: "Proyek dan unit",
          items: [
            "Buat proyek dengan foto, lokasi, kategori, fasilitas, legalitas, brosur, dan materi pemasaran.",
            "Kelola unit dengan harga, luas, kamar, spesifikasi, dan status Tersedia, Dipesan, Booked, Terjual, atau Tidak tersedia.",
            "Setiap perubahan harga dan status unit tersimpan dalam riwayat.",
            "Unggah dokumen legal proyek secara privat untuk diperiksa tim Huniaja.",
          ],
        },
        {
          title: "Penjualan",
          items: [
            "Terima prospek dari halaman proyek dan dari agen.",
            "Konfirmasi booking, verifikasi pembayaran, dan lanjutkan tahap transaksi.",
            "Atur kebijakan komisi agen per proyek.",
            "Lihat performa proyek: kunjungan, prospek, booking, unit terjual, dan nilai penjualan.",
          ],
        },
      ]}
      steps={[
        { title: "Daftar sebagai developer", desc: "Isi data perusahaan. Tim Huniaja memeriksa akun Anda." },
        { title: "Lengkapi proyek", desc: "Tambahkan foto, kategori, legalitas, dan unit beserta harganya." },
        { title: "Ajukan untuk tayang", desc: "Proyek tampil di marketplace setelah lolos pemeriksaan admin." },
      ]}
    />
  );
}

export function ForAgentPage() {
  return (
    <RolePage
      role="agent"
      dashMenu="pemasaran"
      path="/untuk-agen"
      seoTitle="Untuk Agen | Pasarkan Proyek Properti dengan Link Referral di Huniaja"
      title="Pasarkan proyek resmi dan pantau komisi Anda"
      desc="Ambil proyek dari developer terverifikasi, bagikan link referral, kelola prospek, dan lihat komisi yang tercatat jelas."
      groups={[
        {
          title: "Pemasaran",
          items: [
            "Katalog proyek dengan harga resmi dan ketersediaan unit yang selalu terbaru.",
            "Daftar pemasaran pribadi dengan link referral untuk tiap proyek.",
            "Jumlah klik link referral tercatat per proyek.",
            "Materi pemasaran dan brosur dari developer siap dibagikan.",
          ],
        },
        {
          title: "Prospek dan komisi",
          items: [
            "Catat prospek dan ajukan booking unit untuk pembeli Anda.",
            "Pembeli yang datang dari link Anda tercatat sebagai milik Anda.",
            "Kebijakan komisi tiap proyek terlihat sebelum Anda memasarkan.",
            "Status komisi dari potensial, disetujui, sampai dibayar bisa dipantau.",
          ],
        },
      ]}
      steps={[
        { title: "Daftar sebagai agen", desc: "Isi profil dan nomor yang bisa dihubungi. Tim Huniaja memverifikasi akun Anda." },
        { title: "Pilih proyek", desc: "Tambahkan proyek dari katalog ke daftar pemasaran Anda." },
        { title: "Bagikan link referral", desc: "Kunjungan dan prospek dari link Anda tercatat otomatis." },
      ]}
    />
  );
}
