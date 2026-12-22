import React from "react";
import { Check, Building2, Users, ClipboardList, LineChart, Megaphone, Wallet, Route } from "lucide-react";
import { PageShell, Container } from "../../components/site/ui";
import { Heading, CtaPrimary, CtaLink } from "../../components/market/Brand";
import { useAuth } from "../../context/AuthContext";
import { useSeo } from "../../lib/seo";

/* Halaman penjelasan untuk developer dan agen, dengan gaya yang sama seperti beranda.
   Isinya hanya fitur yang sudah berjalan di dashboard. */

const GROUP_ICONS = { developer: [Building2, LineChart], agent: [Megaphone, Wallet] };

function RolePage({ role, eyebrow, title, accent, desc, seoTitle, path, groups, steps, dashMenu }) {
  const { user } = useAuth();
  useSeo({ title: seoTitle, description: desc, path });
  const signedAs = user && user.role === role;
  const primary = signedAs
    ? { to: `/dashboard?menu=${dashMenu}`, label: "Buka dashboard" }
    : { to: `/login?daftar=${role}`, label: role === "developer" ? "Daftar sebagai developer" : "Daftar sebagai agen" };
  const RoleIcon = role === "developer" ? Building2 : Users;
  const icons = GROUP_ICONS[role] || [];
  return (
    <PageShell>
      <section className="hj-dots border-b border-slate-200/70">
        <Container className="py-14 md:py-24">
          <Heading level={1} Icon={RoleIcon} eyebrow={eyebrow} title={title} accent={accent} desc={desc} />
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <CtaPrimary to={primary.to}>{primary.label}</CtaPrimary>
            {!user && <CtaLink to="/login">Sudah punya akun? Masuk</CtaLink>}
          </div>
          <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-slate-500">
            {["Pendaftaran gratis", "Diverifikasi tim Huniaja", "Bisa dari HP"].map((t) => (
              <li key={t} className="inline-flex items-center gap-1.5"><Check className="w-3.5 h-3.5 text-[#00B512]" aria-hidden="true" />{t}</li>
            ))}
          </ul>
        </Container>
      </section>

      <section className="py-16 md:py-24">
        <Container>
          <Heading Icon={ClipboardList} eyebrow="Fitur yang sudah berjalan" title="Semua yang Anda butuhkan," accent="di satu dashboard." />
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-5xl mx-auto">
            {groups.map((g, gi) => {
              const I = icons[gi] || ClipboardList;
              return (
                <section key={g.title} className="rounded-[24px] bg-white border border-slate-200 p-6 md:p-7 shadow-[0_24px_60px_-48px_rgba(16,24,40,0.5)]">
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-[#001DF3]/[0.07] text-[#001DF3] inline-flex items-center justify-center">
                      <I className="w-[18px] h-[18px]" aria-hidden="true" />
                    </span>
                    <h3 className="text-[19px] font-bold text-[#101828]">{g.title}</h3>
                  </div>
                  <ul className="mt-5 space-y-3">
                    {g.items.map((it) => (
                      <li key={it} className="flex gap-3 text-[14.5px] text-slate-600 leading-relaxed">
                        <Check className="w-4 h-4 text-[#00B512] shrink-0 mt-1" aria-hidden="true" />
                        {it}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </Container>
      </section>

      <section className="hj-dots py-16 md:py-24 border-y border-slate-200/70">
        <Container>
          <Heading Icon={Route} eyebrow="Cara mulai" title="Tiga langkah," accent="lalu mulai berjualan." />
          <ol className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-4 max-w-5xl mx-auto">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-[0_18px_40px_-30px_rgba(16,24,40,0.45)]">
                <span className="text-[30px] font-bold text-[#001DF3] tabular-nums hj-display">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="mt-3 text-[17px] font-bold text-[#101828]">{s.title}</h3>
                <p className="mt-1.5 text-[14px] text-slate-500 leading-relaxed">{s.desc}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="py-16 md:py-24">
        <Container>
          <div className="hj-dark-panel relative overflow-hidden max-w-5xl mx-auto rounded-[28px] px-6 py-12 md:px-12 md:py-14 text-center shadow-[0_40px_80px_-40px_rgba(0,29,243,0.55)]">
            <div className="hj-grid-floor" aria-hidden="true" />
            <div className="relative">
              <Heading dark Icon={RoleIcon} eyebrow="Daftar gratis" title="Akun diverifikasi tim Huniaja" accent="sebelum dipakai penuh." />
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <CtaPrimary to={primary.to}>{primary.label}</CtaPrimary>
                <CtaLink to="/kontak" dark>Tanya tim Huniaja</CtaLink>
              </div>
            </div>
          </div>
        </Container>
      </section>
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
      eyebrow="Untuk developer"
      title="Pasarkan proyek dan kelola penjualan"
      accent="dari satu dashboard."
      desc="Pasang proyek, atur harga dan stok unit, terima prospek dari pembeli dan mitra, lalu pantau setiap booking sampai serah terima."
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
            "Terima prospek dari halaman proyek dan dari mitra Huniaja.",
            "Konfirmasi booking, verifikasi pembayaran, dan lanjutkan tahap transaksi.",
            "Atur kebijakan komisi mitra per proyek.",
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
      eyebrow="Untuk agen"
      title="Pasarkan proyek resmi"
      accent="dan pantau komisi Anda."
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
