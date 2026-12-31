import React, { useEffect, useState } from "react";
import { Building2, Boxes, ShieldCheck, HardHat, AlertTriangle, ChevronRight, Mail, UserPlus, Lock, Activity, Search, Wallet, Plus, Ban, Phone } from "lucide-react";
import { Badge, Button, ConfirmButton, Empty, Field, Loading, PageHeader, Panel, Select, TextArea, TextInput, useNotify } from "../../pages/admin/dashboard/ui";
import { useFetch, Stat } from "../market/Sections";
import { rupiah, shortRupiah, fmtDateTime, errText, fileUrl, uploadTo, UNIT_STATUS, PROJECT_VERIFY, USER_STATUS } from "../../lib/market";

/* Huniaja Developer Management Ecosystem — Fase 1 & 2.
   Satu perusahaan developer = satu akun developer (Company Owner) + anggota tim dengan peran.
   Hak akses diperiksa di server (api/devcompany.js); menu di sini hanya menyembunyikan yang tidak boleh.
   Semua angka berasal dari data asli. Modul fase berikutnya ditandai "Fase 3", tanpa angka karangan.
   Fase 2: menu lama developer dibuka per peran, Manajemen Mitra, dan Buku keuangan (pencatatan saja). */

export const can = (me, perm) => !!(me && me.member && (me.permissions || []).includes(perm));

// Menu ruang kerja perusahaan sesuai izin peran.
export function devcoNav(me, Icons) {
  if (!me || !me.member) return [];
  const { LayoutDashboard, Building2: B, Users: U, Boxes: X } = Icons;
  return [
    can(me, "dashboard.view") && { id: "perusahaan", label: "Dashboard perusahaan", Icon: LayoutDashboard },
    { id: "profil-perusahaan", label: "Profil perusahaan", Icon: B },
    { id: "tim", label: "Tim & peran", Icon: U },
    can(me, "units.view") && { id: "inventori", label: "Inventori unit", Icon: X },
  ].filter(Boolean);
}

/* ------------------------------ undangan tim ------------------------------ */
export function InvitationBanner({ api, me, onDone }) {
  const notify = useNotify();
  const [busy, setBusy] = useState("");
  const list = (me && me.invitations) || [];
  if (!list.length) return null;
  const act = async (inv, what) => {
    setBusy(inv.id + what);
    try {
      await api.post(`/devco/invitations/${inv.id}/${what}`);
      notify(what === "accept" ? `Anda bergabung dengan ${inv.company_name}` : "Undangan ditolak");
      onDone && onDone();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="mb-5 space-y-3">
      {list.map((inv) => (
        <div key={inv.id} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-[20px] border border-[#001DF3]/20 bg-[#001DF3]/[0.04] p-4">
          <span className="w-10 h-10 rounded-xl bg-[#001DF3] text-white inline-flex items-center justify-center shrink-0"><Mail className="w-5 h-5" /></span>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-[#101828]">Undangan tim dari {inv.company_name}</p>
            <p className="text-[13px] text-slate-600">Peran: {inv.role_label} · {fmtDateTime(inv.invited_at)}</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="green" loading={busy === inv.id + "accept"} onClick={() => act(inv, "accept")}>Terima</Button>
            <Button size="sm" variant="outline" loading={busy === inv.id + "decline"} onClick={() => act(inv, "decline")}>Tolak</Button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function CompanyChip({ me }) {
  if (!me || !me.member) return null;
  return (
    <span className="inline-flex items-center gap-2 h-9 pl-1 pr-3 rounded-full bg-white border border-slate-200 text-[13px] font-semibold text-slate-700">
      {me.company && me.company.logo_url ? (
        <img src={fileUrl(me.company.logo_url)} alt="" className="w-7 h-7 rounded-full object-cover" />
      ) : (
        <span className="w-7 h-7 rounded-full bg-[#001DF3]/10 text-[#001DF3] inline-flex items-center justify-center"><Building2 className="w-4 h-4" /></span>
      )}
      <span className="truncate max-w-[180px]">{(me.company && me.company.company_name) || "Perusahaan"}</span>
      <Badge tone="blue">{me.role_label}</Badge>
    </span>
  );
}

// Fase 3: construction progress per project, from RAB volumes and unit progress the team records.
function ConstructionTile({ rows, go }) {
  if (!rows) return null;
  return (
    <div className="rounded-[20px] border border-slate-200 bg-white p-4 md:p-5">
      <button type="button" onClick={() => go("konstruksi")} className="w-full flex items-center gap-2 text-left">
        <HardHat className="w-4 h-4 text-[#001DF3]" />
        <span className="flex-1 text-[14px] font-extrabold text-[#101828]">Progres pembangunan</span>
        <ChevronRight className="w-4 h-4 text-slate-400" />
      </button>
      {rows.length === 0 ? (
        <p className="mt-2 text-[13px] text-slate-500">Belum ada RAB atau progres unit yang dicatat.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.slice(0, 4).map((p) => {
            const v = p.units_avg !== null ? p.units_avg : p.rab_progress || 0;
            return (
              <li key={p.id}>
                <div className="flex justify-between gap-2 text-[13px]"><span className="font-semibold text-[#101828] truncate">{p.name}</span><span className="font-bold tabular-nums">{v}%</span></div>
                <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full bg-[#00B512]" style={{ width: `${Math.min(100, v)}%` }} /></div>
                <p className="mt-1 text-[12px] text-slate-500">{p.units_done}/{p.units} unit selesai{p.rab_progress !== null ? ` · RAB ${p.rab_progress}%` : ""}</p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Bar({ parts }) {
  const total = parts.reduce((s, p) => s + p.v, 0);
  if (!total) return <div className="h-3 rounded-full bg-slate-100" />;
  return (
    <div className="h-3 rounded-full bg-slate-100 overflow-hidden flex" role="img" aria-label={parts.map((p) => `${p.l} ${p.v}`).join(", ")}>
      {parts.filter((p) => p.v).map((p) => <span key={p.l} style={{ width: `${(p.v / total) * 100}%`, background: p.c }} />)}
    </div>
  );
}

const UNIT_COLORS = { available: "#00B512", reserved: "#F5B942", booked: "#001DF3", sold: "#101828", unavailable: "#CBD5E1" };
const APPROVAL_LINK = { proyek: "proyek", booking: "transaksi", pks: "pks", lahan: "lahan", arsip: "arsip", pengadaan: "pengadaan", "serah-terima": "serah-terima", sdm: "sdm" };
// Fase 3 approvals are already filtered by permission on the server.
const OPS_LINKS = ["lahan", "arsip", "pengadaan", "serah-terima", "sdm"];

/* ------------------------------ dashboard ------------------------------ */
export function CompanyDashboard({ api, me, go }) {
  const { data, error } = useFetch(api, "/devco/dashboard");
  if (!data) return <Loading />;
  if (error && !data.projects) return <Empty title="Dashboard belum bisa dimuat" desc={error} />;
  const u = data.units;
  const s = data.sales;
  return (
    <>
      <PageHeader
        title="Dashboard perusahaan"
        desc={`Ringkasan dari data proyek, unit, prospek, dan transaksi yang tercatat · diperbarui ${fmtDateTime(data.generated_at)}`}
        actions={<CompanyChip me={me} />}
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Stat label="Proyek" value={data.projects.total} note={`${data.projects.live} tayang · ${data.projects.draft} draf`} onClick={() => go("proyek")} />
        <Stat label="Total unit" value={u.total} note={`${u.available} tersedia`} onClick={can(me, "units.view") ? () => go("inventori") : undefined} />
        <Stat label="Prospek" value={data.leads.total} note={`${data.leads.this_month} bulan ini`} onClick={can(me, "leads.view") ? () => go("prospek") : undefined} />
        <Stat label="Tim aktif" value={data.team_members + 1} note="termasuk Company Owner" onClick={() => go("tim")} />
      </div>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Stok unit" desc="Status semua unit di semua proyek" className="lg:col-span-2">
          <Bar parts={Object.keys(UNIT_COLORS).map((k) => ({ l: UNIT_STATUS[k].label, v: u[k] || 0, c: UNIT_COLORS[k] }))} />
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-3">
            {Object.keys(UNIT_COLORS).map((k) => (
              <div key={k}>
                <p className="flex items-center gap-1.5 text-[12px] font-semibold text-slate-500"><span className="w-2.5 h-2.5 rounded-full" style={{ background: UNIT_COLORS[k] }} />{UNIT_STATUS[k].label}</p>
                <p className="mt-1 text-[22px] font-extrabold text-[#101828] tabular-nums">{u[k] || 0}</p>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="Perlu tindakan" desc="Dari data yang menunggu Anda">
          {data.approvals.length === 0 ? (
            <p className="text-sm text-slate-500 flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-[#00B512]" /> Tidak ada yang menunggu.</p>
          ) : (
            <ul className="space-y-2">
              {data.approvals.slice(0, 6).map((a, i) => {
                const target = APPROVAL_LINK[a.link];
                const usable = target && (me.is_owner || target === "proyek" || OPS_LINKS.includes(target) || (target === "transaksi" && can(me, "transactions.view")) || (target === "pks" && can(me, "pks.view")));
                const Tag = usable ? "button" : "div";
                return (
                  <li key={i}>
                    <Tag type={usable ? "button" : undefined} onClick={usable ? () => go(target) : undefined}
                      className={`w-full text-left flex items-start gap-2.5 rounded-xl p-2.5 ${usable ? "hover:bg-slate-50" : ""}`}>
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
                      <span className="flex-1 min-w-0">
                        <span className="block text-[13.5px] font-semibold text-[#101828]">{a.title}</span>
                        {a.body && <span className="block text-[12px] text-slate-500 truncate">{a.body}</span>}
                      </span>
                      {usable && <ChevronRight className="w-4 h-4 text-slate-400 mt-0.5" />}
                    </Tag>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {s ? (
          <>
            <Stat label="Transaksi berjalan" value={s.active} note={`${s.completed} selesai · ${s.cancelled} batal`} />
            <Stat label="Nilai berjalan" value={shortRupiah(s.value_in_progress)} note="booking yang belum selesai" />
            <Stat label="Nilai selesai" value={shortRupiah(s.value_completed)} note="transaksi selesai" />
          </>
        ) : (
          <div className="col-span-2 lg:col-span-3 rounded-[20px] border border-slate-200 bg-white p-5 flex items-center gap-3 text-sm text-slate-500">
            <Lock className="w-4 h-4" /> Angka penjualan hanya untuk peran dengan akses keuangan.
          </div>
        )}
        {can(me, "ledger.view") ? (
          <Stat label="Buku keuangan" value="Buka" note="laba rugi, arus kas, piutang & utang" onClick={() => go("pembukuan")} />
        ) : (
          <div className="rounded-[20px] border border-slate-200 bg-white p-4 md:p-5 text-[13px] text-slate-500 flex items-center gap-2"><Lock className="w-4 h-4 shrink-0" /> Buku keuangan hanya untuk peran dengan akses keuangan.</div>
        )}
      </div>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title="Penjualan per proyek" desc="Unit booking/terjual dibanding total unit">
          {data.per_project.length === 0 ? (
            <Empty title="Belum ada proyek" desc="Proyek yang Anda buat akan tampil di sini." />
          ) : (
            <ul className="space-y-4">
              {data.per_project.map((p) => {
                const v = PROJECT_VERIFY[p.verification] || PROJECT_VERIFY.pending;
                return (
                  <li key={p.id}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-[14px] font-bold text-[#101828]">{p.name}<span className="font-medium text-slate-400"> · {p.city}</span></p>
                      <Badge tone={v.tone}>{v.label}</Badge>
                    </div>
                    <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full bg-[#001DF3]" style={{ width: `${p.sold_pct}%` }} /></div>
                    <p className="mt-1.5 text-[12px] text-slate-500 tabular-nums">{p.unit_sold}/{p.unit_total} unit ({p.sold_pct}%) · {p.unit_available} tersedia · {p.leads} prospek · {p.views} kunjungan</p>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel title="Kinerja Mitra" desc="5 Mitra teratas di proyek Anda">
          {data.mitra.length === 0 ? (
            <Empty title="Belum ada aktivitas Mitra" desc="Prospek dan booking dari Mitra akan tampil di sini." />
          ) : (
            <div className="overflow-x-auto -mx-1">
              <table className="w-full text-[13px]">
                <thead><tr className="text-left text-slate-500"><th className="py-2 px-1 font-semibold">Mitra</th><th className="py-2 px-1 font-semibold text-right">Prospek</th><th className="py-2 px-1 font-semibold text-right">Booking</th><th className="py-2 px-1 font-semibold text-right">Selesai</th>{s && <th className="py-2 px-1 font-semibold text-right">Nilai</th>}</tr></thead>
                <tbody>
                  {data.mitra.map((m, i) => (
                    <tr key={i} className="border-t border-slate-100"><td className="py-2 px-1 font-semibold text-[#101828]">{m.name}</td><td className="py-2 px-1 text-right tabular-nums">{m.leads}</td><td className="py-2 px-1 text-right tabular-nums">{m.bookings}</td><td className="py-2 px-1 text-right tabular-nums">{m.completed}</td>{s && <td className="py-2 px-1 text-right tabular-nums">{shortRupiah(m.value)}</td>}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Aktivitas terbaru" desc="Perubahan harga, stok, dan tim" className="lg:col-span-2">
          {data.activity.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada aktivitas.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.activity.map((a, i) => (
                <li key={i} className="py-2.5 flex items-start gap-3">
                  <Activity className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[13.5px] text-[#101828]">{a.text}{a.new_price !== undefined && <span className="text-slate-500"> · {rupiah(a.old_price)} → {rupiah(a.new_price)}</span>}</span>
                    <span className="block text-[12px] text-slate-400">{fmtDateTime(a.at)}{a.by ? ` · ${a.by}` : ""}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <div className="space-y-3">
          <ConstructionTile rows={data.construction} go={go} />
          <div className="rounded-[20px] border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-900">
            <p className="font-bold">Komisi & pembayaran</p>
            <p className="mt-1">Pembayaran komisi dan penagihan lewat sistem butuh izin dan mitra pembayaran berizin. Saat ini pembeli tetap membayar langsung ke rekening developer.</p>
          </div>
        </div>
      </div>
    </>
  );
}

/* ------------------------------ profil perusahaan ------------------------------ */
const PROFILE_FIELDS = [
  ["company_name", "Nama perusahaan", "PT Contoh Properti"],
  ["city", "Kota", "Bekasi"],
  ["phone", "Telepon kantor", "021..."],
  ["email_contact", "Email kontak", "marketing@perusahaan.co.id"],
  ["website", "Website", "perusahaan.co.id"],
  ["founded_year", "Tahun berdiri", "2015"],
];

export function CompanyProfile({ api, me }) {
  const notify = useNotify();
  const { data, reload } = useFetch(api, "/devco/company");
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const edit = can(me, "company.edit");
  useEffect(() => {
    if (data && !Array.isArray(data)) setF({ ...data, founded_year: data.founded_year || "" });
  }, [data]);
  if (!f) return <Loading />;
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      const body = {};
      ["company_name", "about", "address", "city", "phone", "website", "email_contact", "founded_year", "logo_url", "nib", "npwp"].forEach((k) => (body[k] = f[k] ?? ""));
      await api.put("/devco/company", body);
      notify("Profil perusahaan disimpan");
      reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const pickLogo = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setLogoBusy(true);
    try {
      const r = await uploadTo(api, "/me/upload-image", file);
      setF((x) => ({ ...x, logo_url: r.url }));
    } catch (err) {
      notify(errText(err, "Logo gagal diunggah."), "error");
    } finally {
      setLogoBusy(false);
    }
  };
  return (
    <>
      <PageHeader title="Profil perusahaan" desc="Data ini tampil di halaman proyek Anda. Nama perusahaan otomatis dipakai di semua proyek." actions={<CompanyChip me={me} />} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Identitas" className="lg:col-span-2">
          <div className="flex items-center gap-4 mb-5">
            <span className="w-20 h-20 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden inline-flex items-center justify-center shrink-0">
              {f.logo_url ? <img src={fileUrl(f.logo_url)} alt="Logo perusahaan" className="w-full h-full object-cover" /> : <Building2 className="w-8 h-8 text-slate-300" />}
            </span>
            {edit && (
              <label className="inline-flex items-center h-9 px-3.5 rounded-full border border-slate-300 bg-white text-[13px] font-bold text-slate-700 cursor-pointer hover:bg-slate-50">
                {logoBusy ? "Mengunggah..." : f.logo_url ? "Ganti logo" : "Unggah logo"}
                <input type="file" accept="image/*" className="hidden" onChange={pickLogo} disabled={logoBusy} />
              </label>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PROFILE_FIELDS.map(([k, l, ph]) => (
              <Field key={k} label={l}>
                <TextInput value={f[k]} onChange={set(k)} placeholder={ph} disabled={!edit} inputMode={k === "founded_year" ? "numeric" : undefined} />
              </Field>
            ))}
            <Field label="Alamat kantor" className="sm:col-span-2"><TextInput value={f.address} onChange={set("address")} disabled={!edit} /></Field>
            <Field label="Tentang perusahaan" className="sm:col-span-2"><TextArea value={f.about} onChange={set("about")} rows={4} disabled={!edit} placeholder="Riwayat singkat, fokus proyek, dan nilai perusahaan." /></Field>
          </div>
        </Panel>
        <div className="space-y-4">
          <Panel title="Legalitas" desc={edit ? "Hanya terlihat oleh Company Owner dan Director." : "Hanya terlihat oleh Company Owner dan Director."}>
            {edit ? (
              <div className="space-y-4">
                <Field label="NIB"><TextInput value={f.nib} onChange={set("nib")} /></Field>
                <Field label="NPWP perusahaan"><TextInput value={f.npwp} onChange={set("npwp")} /></Field>
              </div>
            ) : (
              <p className="text-sm text-slate-500 flex items-center gap-2"><Lock className="w-4 h-4" /> Disembunyikan untuk peran Anda.</p>
            )}
          </Panel>
          <Panel title="Status verifikasi">
            <Badge tone={(USER_STATUS[f.verification] || USER_STATUS.pending).tone}>{(USER_STATUS[f.verification] || USER_STATUS.pending).label}</Badge>
            <p className="mt-2 text-[13px] text-slate-500">Verifikasi akun dilakukan tim Huniaja dari dokumen di menu Profil & verifikasi.</p>
          </Panel>
        </div>
      </div>
      {edit && (
        <div className="mt-5 flex justify-end"><Button onClick={save} loading={busy}>Simpan profil</Button></div>
      )}
    </>
  );
}

/* ------------------------------ tim & peran ------------------------------ */
const STATUS_TONE = { invited: "amber", active: "green", disabled: "slate" };

export function TeamRoles({ api, me }) {
  const notify = useNotify();
  const team = useFetch(api, "/devco/team");
  const roles = useFetch(api, "/devco/roles");
  const [f, setF] = useState({ email: "", name: "", role: "sales_admin" });
  const [busy, setBusy] = useState("");
  const [show, setShow] = useState("");
  if (!team.data || !roles.data || Array.isArray(team.data)) return <Loading />;
  const t = team.data;
  const R = roles.data.roles || [];
  const P = Object.fromEntries((roles.data.permissions || []).map((p) => [p.key, p.label]));
  const assignable = R.filter((r) => r.assignable && (r.key !== "director" || me.is_owner));
  const run = async (key, fn, ok) => {
    setBusy(key);
    try {
      await fn();
      if (ok) notify(ok);
      team.reload();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const invite = () =>
    run("invite", async () => {
      const { data } = await api.post("/devco/team", f);
      setF({ email: "", name: "", role: f.role });
      notify(data.account_exists ? "Undangan terkirim ke dashboard orang tersebut" : "Undangan disimpan. Minta orang tersebut daftar dengan email ini, lalu terima undangan di dashboard.");
    });
  const mayChange = (m) => t.can_manage && (m.role !== "director" || me.is_owner);
  return (
    <>
      <PageHeader title="Tim & peran" desc="Undang anggota tim perusahaan dan atur apa yang boleh mereka lakukan. Setiap perubahan tercatat." actions={<CompanyChip me={me} />} />
      {t.can_manage && (
        <Panel title="Undang anggota" desc="Anggota memakai akun Huniaja sendiri dengan email terverifikasi. Akun Mitra tidak bisa menjadi anggota tim developer." className="mb-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <Field label="Email"><TextInput value={f.email} onChange={(v) => setF((x) => ({ ...x, email: v }))} placeholder="nama@perusahaan.co.id" type="email" /></Field>
            <Field label="Nama (opsional)"><TextInput value={f.name} onChange={(v) => setF((x) => ({ ...x, name: v }))} /></Field>
            <Field label="Peran"><Select value={f.role} onChange={(v) => setF((x) => ({ ...x, role: v }))} options={assignable.map((r) => ({ value: r.key, label: r.label }))} /></Field>
            <Button icon={UserPlus} onClick={invite} loading={busy === "invite"} disabled={!f.email.includes("@")}>Undang</Button>
          </div>
        </Panel>
      )}
      <Panel title={`Anggota tim (${t.members.length + 1}/${t.limit + 1})`}>
        <ul className="divide-y divide-slate-100">
          <li className="py-3 flex flex-col sm:flex-row sm:items-center gap-2">
            <span className="flex-1 min-w-0"><span className="block font-bold text-[#101828]">{t.owner.name || "Company Owner"}</span>{t.owner.email && <span className="block text-[12px] text-slate-500">{t.owner.email}</span>}</span>
            <Badge tone="blue">Company Owner</Badge>
          </li>
          {t.members.map((m) => (
            <li key={m.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="flex-1 min-w-0">
                <span className="block font-bold text-[#101828]">{m.name || m.email || "Anggota"}</span>
                <span className="block text-[12px] text-slate-500">{m.email}{m.email && " · "}{m.status === "invited" ? `diundang ${fmtDateTime(m.created_at)}` : m.joined_at ? `bergabung ${fmtDateTime(m.joined_at)}` : ""}</span>
              </span>
              <span className="flex flex-wrap items-center gap-2">
                <Badge tone={STATUS_TONE[m.status] || "slate"}>{m.status_label}</Badge>
                {mayChange(m) ? (
                  <Select className="w-44" value={m.role} onChange={(v) => run(m.id, () => api.patch(`/devco/team/${m.id}`, { role: v }), "Peran diperbarui")}
                    options={R.filter((r) => r.assignable && (r.key !== "director" || me.is_owner || m.role === "director")).map((r) => ({ value: r.key, label: r.label }))} />
                ) : (
                  <Badge>{m.role_label}</Badge>
                )}
                {mayChange(m) && m.status !== "invited" && (
                  <Button size="sm" variant="outline" loading={busy === m.id + "s"} onClick={() => run(m.id + "s", () => api.patch(`/devco/team/${m.id}`, { status: m.status === "active" ? "disabled" : "active" }), m.status === "active" ? "Akses dinonaktifkan" : "Akses diaktifkan")}>
                    {m.status === "active" ? "Nonaktifkan" : "Aktifkan"}
                  </Button>
                )}
                {mayChange(m) && (
                  <ConfirmButton size="sm" variant="danger" confirmText={m.status === "invited" ? "Batalkan undangan?" : "Keluarkan?"} onConfirm={() => run(m.id + "d", () => api.delete(`/devco/team/${m.id}`), "Anggota dikeluarkan")}>
                    {m.status === "invited" ? "Batalkan" : "Keluarkan"}
                  </ConfirmButton>
                )}
              </span>
            </li>
          ))}
        </ul>
        {t.members.length === 0 && <p className="text-sm text-slate-500 pt-2">Belum ada anggota tim selain Company Owner.</p>}
      </Panel>
      <Panel title="Hak akses per peran" desc="Diperiksa di server. Peran Anda saat ini ditandai." className="mt-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {R.map((r) => (
            <div key={r.key} className={`rounded-2xl border ${r.key === me.role ? "border-[#001DF3] bg-[#001DF3]/[0.03]" : "border-slate-200"}`}>
              <button type="button" onClick={() => setShow(show === r.key ? "" : r.key)} aria-expanded={show === r.key} className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left">
                <span className="font-bold text-[14px] text-[#101828]">{r.label}{r.key === me.role && <span className="ml-2 text-[12px] font-semibold text-[#001DF3]">(Anda)</span>}</span>
                <span className="text-[12px] text-slate-500">{r.permissions.length} izin</span>
              </button>
              {show === r.key && (
                <ul className="px-4 pb-3 grid grid-cols-1 gap-1">
                  {r.permissions.map((p) => <li key={p} className="text-[12.5px] text-slate-600 flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-[#00B512]" />{P[p] || p}</li>)}
                </ul>
              )}
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}

/* ------------------------------ inventori unit ------------------------------ */
export function Inventory({ api, me, go }) {
  const notify = useNotify();
  const projects = useFetch(api, "/dev/projects");
  const [pid, setPid] = useState("");
  const [units, setUnits] = useState(null);
  const [q, setQ] = useState("");
  const [st, setSt] = useState("");
  const [price, setPrice] = useState({});
  const [busy, setBusy] = useState("");
  const list = Array.isArray(projects.data) ? projects.data : null;
  useEffect(() => {
    // Buka proyek pertama yang sudah punya unit.
    if (list && list.length && !pid) setPid((list.find((p) => p.unit_total > 0) || list[0]).id);
  }, [list, pid]);
  const load = React.useCallback(async () => {
    if (!pid) return;
    setUnits(null);
    try {
      const { data } = await api.get(`/dev/projects/${pid}/units`);
      setUnits(data);
    } catch (e) {
      notify(errText(e), "error");
      setUnits([]);
    }
  }, [api, pid, notify]);
  useEffect(() => {
    load();
  }, [load]);
  if (!list) return <Loading />;
  const editUnit = can(me, "units.edit");
  const editPrice = can(me, "units.price");
  const save = async (u, body, ok) => {
    setBusy(u.id);
    try {
      await api.put(`/dev/units/${u.id}`, body);
      notify(ok);
      setPrice((x) => ({ ...x, [u.id]: undefined }));
      load();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const shown = (units || []).filter((u) => (!st || u.status === st) && (!q || `${u.code} ${u.type || ""} ${u.name || ""}`.toLowerCase().includes(q.toLowerCase())));
  const count = (s) => (units || []).filter((u) => u.status === s).length;
  return (
    <>
      <PageHeader
        title="Inventori unit"
        desc="Stok unit per proyek. Perubahan harga dan status langsung tampil di marketplace dan katalog Mitra, dan tersimpan di riwayat."
        actions={can(me, "projects.edit") && can(me, "units.edit") ? <Button variant="outline" onClick={() => go("proyek")}>Kelola proyek & tambah unit</Button> : null}
      />
      {list.length === 0 ? (
        <Panel><Empty title="Belum ada proyek" desc="Buat proyek dulu di menu Proyek & unit." /></Panel>
      ) : (
        <Panel>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="Proyek"><Select value={pid} onChange={setPid} options={list.map((p) => ({ value: p.id, label: `${p.name} (${p.unit_total || 0} unit)` }))} /></Field>
            <Field label="Status"><Select value={st} onChange={setSt} options={[{ value: "", label: "Semua status" }, ...Object.entries(UNIT_STATUS).map(([k, v]) => ({ value: k, label: v.label }))]} /></Field>
            <Field label="Cari unit">
              <div className="relative"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><TextInput value={q} onChange={setQ} placeholder="Kode / tipe" className="pl-9" /></div>
            </Field>
          </div>
          {units && (
            <div className="mt-4 flex flex-wrap gap-2">
              {Object.entries(UNIT_STATUS).map(([k, v]) => <Badge key={k} tone={v.tone}>{v.label}: {count(k)}</Badge>)}
            </div>
          )}
          {!units ? (
            <Loading />
          ) : shown.length === 0 ? (
            <Empty title="Tidak ada unit" desc={units.length ? "Ubah filter untuk melihat unit lain." : "Proyek ini belum punya unit."} />
          ) : (
            <div className="mt-4 overflow-x-auto -mx-1">
              <table className="w-full text-[13.5px] min-w-[620px]">
                <thead><tr className="text-left text-slate-500 border-b border-slate-200"><th className="py-2 px-2 font-semibold">Unit</th><th className="py-2 px-2 font-semibold">Tipe</th><th className="py-2 px-2 font-semibold text-right">Harga</th><th className="py-2 px-2 font-semibold">Status</th><th className="py-2 px-2" /></tr></thead>
                <tbody>
                  {shown.map((u) => {
                    const S = UNIT_STATUS[u.status] || UNIT_STATUS.unavailable;
                    const free = ["available", "unavailable"].includes(u.status);
                    const p = price[u.id];
                    return (
                      <tr key={u.id} className="border-b border-slate-100 align-middle">
                        <td className="py-2.5 px-2 font-bold text-[#101828]">{u.code}</td>
                        <td className="py-2.5 px-2 text-slate-600">{u.type || u.name || "-"}</td>
                        <td className="py-2.5 px-2 text-right tabular-nums">
                          {p !== undefined ? (
                            <span className="inline-flex items-center gap-1.5">
                              <TextInput value={p} onChange={(v) => setPrice((x) => ({ ...x, [u.id]: v.replace(/\D/g, "") }))} className="h-9 w-36 text-right" aria-label={`Harga baru unit ${u.code}`} />
                              <Button size="sm" loading={busy === u.id} disabled={!p} onClick={() => save(u, { price: Number(p) }, "Harga diperbarui")}>Simpan</Button>
                              <Button size="sm" variant="ghost" onClick={() => setPrice((x) => ({ ...x, [u.id]: undefined }))}>Batal</Button>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-2">{rupiah(u.price)}{editUnit && editPrice && <button type="button" onClick={() => setPrice((x) => ({ ...x, [u.id]: String(u.price || "") }))} className="text-[12px] font-bold text-[#001DF3] hover:underline">Ubah</button>}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2"><Badge tone={S.tone}>{S.label}</Badge></td>
                        <td className="py-2.5 px-2 text-right">
                          {editUnit && free && (
                            <Button size="sm" variant="outline" loading={busy === u.id && p === undefined}
                              onClick={() => save(u, { status: u.status === "available" ? "unavailable" : "available" }, "Status unit diperbarui")}>
                              {u.status === "available" ? "Tandai tidak tersedia" : "Tandai tersedia"}
                            </Button>
                          )}
                          {!free && <span className="text-[12px] text-slate-400">Diatur lewat transaksi</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}
    </>
  );
}

/* Daftar proyek baca-saja untuk peran yang tidak mengelola proyek. */
export function ProjectsReadOnly({ api, go, me }) {
  const { data } = useFetch(api, "/dev/projects");
  if (!data) return <Loading />;
  const list = Array.isArray(data) ? data : [];
  return (
    <>
      <PageHeader title="Proyek" desc="Daftar proyek perusahaan. Peran Anda dapat melihat, tidak mengubah." actions={<CompanyChip me={me} />} />
      {list.length === 0 ? (
        <Panel><Empty title="Belum ada proyek" /></Panel>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((p) => {
            const v = PROJECT_VERIFY[p.verification] || PROJECT_VERIFY.pending;
            return (
              <Panel key={p.id} title={p.name} desc={[p.city, p.category].filter(Boolean).join(" · ")} actions={<Badge tone={v.tone}>{v.label}</Badge>}>
                <p className="text-[13px] text-slate-500">{p.status === "published" ? "Tayang di katalog" : p.status === "archived" ? "Diarsipkan" : "Draf"}</p>
                {can(me, "units.view") && <Button className="mt-3" size="sm" variant="outline" icon={Boxes} onClick={() => go("inventori")}>Lihat inventori</Button>}
              </Panel>
            );
          })}
        </div>
      )}
    </>
  );
}

/* ------------------------------ Fase 2 · Manajemen Mitra ------------------------------ */
export function PartnerManagement({ api, me, go }) {
  const { data, error } = useFetch(api, "/devco/partners");
  const [q, setQ] = useState("");
  if (!data) return <Loading />;
  if (Array.isArray(data)) return <Panel><Empty title="Data Mitra belum bisa dimuat" desc={error} /></Panel>;
  const list = data.partners.filter((p) => !q || `${p.name} ${p.code} ${p.agency} ${p.city}`.toLowerCase().includes(q.toLowerCase()));
  const t = data.totals;
  return (
    <>
      <PageHeader title="Manajemen Mitra" desc="Semua Mitra yang memasarkan atau membawa prospek ke proyek Anda, dari data yang tercatat." actions={<CompanyChip me={me} />} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Stat label="Mitra" value={t.partners} note="pernah aktif di proyek Anda" />
        <Stat label="Prospek dari Mitra" value={t.leads} onClick={can(me, "leads.view") ? () => go("prospek") : undefined} />
        <Stat label="Booking" value={t.bookings} note="tidak termasuk yang batal" onClick={can(me, "transactions.view") ? () => go("transaksi") : undefined} />
        <Stat label="Selesai" value={t.completed} />
      </div>
      <Panel className="mt-4" title="Performa Mitra" desc={data.money_visible ? "Nilai dan komisi tampil karena peran Anda punya akses komisi." : "Nilai dan komisi disembunyikan untuk peran Anda."}
        actions={<div className="w-full sm:w-64"><TextInput value={q} onChange={setQ} placeholder="Cari nama, kode, kota" /></div>}>
        {data.partners.length === 0 ? (
          <Empty title="Belum ada Mitra" desc="Aktifkan 'Buka untuk dipasarkan Mitra' di proyek supaya tampil di katalog Mitra." />
        ) : list.length === 0 ? (
          <p className="text-sm text-slate-500">Tidak ada Mitra yang cocok dengan pencarian.</p>
        ) : (
          <div className="overflow-x-auto -mx-5 md:-mx-6 px-5 md:px-6">
            <table className="w-full min-w-[760px] text-[13px]">
              <thead>
                <tr className="text-left text-slate-500">
                  <th className="py-2 pr-2 font-semibold">Mitra</th><th className="py-2 px-2 font-semibold text-right">Proyek</th><th className="py-2 px-2 font-semibold text-right">Prospek</th>
                  <th className="py-2 px-2 font-semibold text-right">Booking</th><th className="py-2 px-2 font-semibold text-right">Selesai</th><th className="py-2 px-2 font-semibold text-right">Konversi</th>
                  {data.money_visible && <><th className="py-2 px-2 font-semibold text-right">Nilai</th><th className="py-2 px-2 font-semibold text-right">Komisi disetujui</th><th className="py-2 pl-2 font-semibold text-right">Komisi dibayar</th></>}
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id} className="border-t border-slate-100 align-top">
                    <td className="py-2.5 pr-2">
                      <p className="font-bold text-[#101828]">{p.name}</p>
                      <p className="text-[12px] text-slate-500">{[p.code, p.agency, p.city].filter(Boolean).join(" · ")}</p>
                      {p.phone && <p className="text-[12px] text-slate-500 inline-flex items-center gap-1"><Phone className="w-3 h-3" />{p.phone}</p>}
                      {p.last_activity && <p className="text-[11.5px] text-slate-400">Aktivitas terakhir {fmtDateTime(p.last_activity)}</p>}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{p.projects_marketed}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{p.leads}<span className="block text-[11.5px] text-slate-400">{p.leads_open} aktif</span></td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{p.bookings}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{p.completed}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">{p.conversion_pct}%</td>
                    {data.money_visible && (
                      <>
                        <td className="py-2.5 px-2 text-right tabular-nums">{shortRupiah(p.value)}</td>
                        <td className="py-2.5 px-2 text-right tabular-nums">{shortRupiah(p.commission.approved)}</td>
                        <td className="py-2.5 pl-2 text-right tabular-nums">{shortRupiah(p.commission.paid)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <div className="mt-4 rounded-[20px] border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-900">
        <p className="font-bold">Komisi Mitra</p>
        <p className="mt-1">{data.note}</p>
        {can(me, "commissions.view") && <button type="button" onClick={() => go("komisi")} className="mt-2 font-bold underline">Buka catatan komisi</button>}
      </div>
    </>
  );
}

/* ------------------------------ Fase 2 · Buku keuangan ------------------------------ */
const todayWib = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
const AGING = [["current", "Belum jatuh tempo"], ["d1_30", "1–30 hari"], ["d31_60", "31–60 hari"], ["d61_90", "61–90 hari"], ["d90", "> 90 hari"]];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const monthLabel = (m) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;
const sRp = (v) => (v < 0 ? "−" : "") + shortRupiah(Math.abs(v || 0));
const dateId = (d) => (d ? `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : "-");

function Money({ v, tone }) {
  return <span className={`tabular-nums whitespace-nowrap ${tone === "in" ? "text-[#00863F]" : tone === "out" ? "text-[#B42318]" : ""}`}>{rupiah(v)}</span>;
}

function EntryForm({ api, cats, projects, onDone }) {
  const notify = useNotify();
  const blank = { type: "expense", category: "material", amount: "", date: todayWib(), description: "", counterparty: "", project_id: "" };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v, ...(k === "type" ? { category: v === "income" ? "penjualan_luar" : "material" } : {}) }));
  const save = async () => {
    setBusy(true);
    try {
      await api.post("/devco/finance/entries", f);
      notify("Catatan tersimpan");
      setF({ ...blank, type: f.type, category: f.category });
      onDone();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const opts = Object.entries(f.type === "income" ? cats.income : cats.expense).map(([value, label]) => ({ value, label }));
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
      <Field label="Jenis"><Select value={f.type} onChange={set("type")} options={[{ value: "expense", label: "Pengeluaran" }, { value: "income", label: "Pemasukan" }]} /></Field>
      <Field label="Kategori"><Select value={f.category} onChange={set("category")} options={opts} /></Field>
      <Field label="Nominal (Rp)"><TextInput value={f.amount} onChange={set("amount")} inputMode="numeric" placeholder="12000000" /></Field>
      <Field label="Tanggal"><TextInput type="date" value={f.date} onChange={set("date")} max={todayWib()} /></Field>
      <Field label="Keterangan" className="sm:col-span-2"><TextInput value={f.description} onChange={set("description")} placeholder="Contoh: Semen 100 sak" /></Field>
      <Field label="Pihak (opsional)"><TextInput value={f.counterparty} onChange={set("counterparty")} placeholder="Toko / kontraktor" /></Field>
      <Field label="Proyek (opsional)"><Select value={f.project_id} onChange={set("project_id")} options={[{ value: "", label: "Umum / kantor" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} /></Field>
      <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
        <Button icon={Plus} onClick={save} loading={busy} disabled={!f.amount || !f.description.trim()}>Simpan catatan</Button>
      </div>
    </div>
  );
}

function BillForm({ api, cats, projects, onDone }) {
  const notify = useNotify();
  const blank = { kind: "payable", category: "konstruksi", counterparty: "", amount: "", due_date: todayWib(), description: "", project_id: "" };
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v, ...(k === "kind" ? { category: v === "receivable" ? "sewa" : "konstruksi" } : {}) }));
  const save = async () => {
    setBusy(true);
    try {
      await api.post("/devco/finance/bills", f);
      notify(f.kind === "receivable" ? "Piutang tercatat" : "Utang tercatat");
      setF({ ...blank, kind: f.kind, category: f.category });
      onDone();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const opts = Object.entries(f.kind === "receivable" ? cats.income : cats.expense).map(([value, label]) => ({ value, label }));
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
      <Field label="Jenis"><Select value={f.kind} onChange={set("kind")} options={[{ value: "payable", label: "Utang (kita harus bayar)" }, { value: "receivable", label: "Piutang (orang lain harus bayar)" }]} /></Field>
      <Field label="Kategori"><Select value={f.category} onChange={set("category")} options={opts} /></Field>
      <Field label={f.kind === "receivable" ? "Pihak yang berutang" : "Pemasok / kontraktor"}><TextInput value={f.counterparty} onChange={set("counterparty")} /></Field>
      <Field label="Nominal (Rp)"><TextInput value={f.amount} onChange={set("amount")} inputMode="numeric" /></Field>
      <Field label="Jatuh tempo"><TextInput type="date" value={f.due_date} onChange={set("due_date")} /></Field>
      <Field label="Keterangan (opsional)"><TextInput value={f.description} onChange={set("description")} placeholder="No. faktur / termin" /></Field>
      <Field label="Proyek (opsional)"><Select value={f.project_id} onChange={set("project_id")} options={[{ value: "", label: "Umum / kantor" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} /></Field>
      <Button icon={Plus} onClick={save} loading={busy} disabled={!f.amount || !f.counterparty.trim()}>Simpan</Button>
    </div>
  );
}

function BillRow({ api, b, manage, onDone }) {
  const notify = useNotify();
  const [pay, setPay] = useState("");
  const [busy, setBusy] = useState("");
  const run = async (key, fn, ok) => {
    setBusy(key);
    try {
      await fn();
      notify(ok);
      setPay("");
      onDone();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy("");
    }
  };
  const overdue = b.aging && b.aging !== "current";
  return (
    <li className="py-3 flex flex-col md:flex-row md:items-center gap-2">
      <span className="flex-1 min-w-0">
        <span className="block font-bold text-[#101828]">{b.counterparty}{b.source === "huniaja" && <span className="ml-2 align-middle"><Badge tone="blue">Huniaja</Badge></span>}</span>
        <span className="block text-[12px] text-slate-500">{[b.description, b.project_name].filter(Boolean).join(" · ")}</span>
        <span className={`block text-[12px] ${overdue ? "text-[#B42318] font-semibold" : "text-slate-500"}`}>Jatuh tempo {dateId(b.due_date)} · {b.status_label}</span>
      </span>
      <span className="text-right">
        <span className="block font-bold text-[#101828]"><Money v={b.left} /></span>
        {b.paid_amount > 0 && <span className="block text-[12px] text-slate-500">dari {rupiah(b.amount)}</span>}
      </span>
      {manage && b.source !== "huniaja" && (
        <span className="flex flex-wrap items-center gap-2">
          <TextInput className="w-36" value={pay} onChange={setPay} inputMode="numeric" placeholder="Nominal bayar" />
          <Button size="sm" variant="outline" loading={busy === "p"} disabled={!pay}
            onClick={() => run("p", () => api.post(`/devco/finance/bills/${b.id}/settle`, { amount: pay }), "Pembayaran dicatat")}>Catat bayar</Button>
          {!b.paid_amount && (
            <ConfirmButton size="sm" variant="danger" confirmText="Batalkan?"
              onConfirm={() => run("v", () => api.post(`/devco/finance/bills/${b.id}/void`, { reason: "Dibatalkan dari dashboard" }), "Dibatalkan")}>Batalkan</ConfirmButton>
          )}
        </span>
      )}
    </li>
  );
}

function BudgetEditor({ api, cats, year, projects, onDone }) {
  const notify = useNotify();
  const [f, setF] = useState({ category: "konstruksi", amount: "", project_id: "" });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await api.put("/devco/finance/budgets", { ...f, year });
      notify(Number(f.amount) ? "Anggaran disimpan" : "Anggaran dihapus");
      setF((x) => ({ ...x, amount: "" }));
      onDone();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  const opts = [...Object.entries(cats.expense), ...Object.entries(cats.income)].map(([value, label]) => ({ value, label }));
  return (
    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
      <Field label="Kategori"><Select value={f.category} onChange={(v) => setF((x) => ({ ...x, category: v }))} options={opts} /></Field>
      <Field label="Proyek (opsional)"><Select value={f.project_id} onChange={(v) => setF((x) => ({ ...x, project_id: v }))} options={[{ value: "", label: "Semua proyek" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} /></Field>
      <Field label={`Anggaran ${year} (Rp)`}><TextInput value={f.amount} onChange={(v) => setF((x) => ({ ...x, amount: v }))} inputMode="numeric" placeholder="0 = hapus" /></Field>
      <Button onClick={save} loading={busy} disabled={f.amount === ""}>Simpan anggaran</Button>
    </div>
  );
}

export function CompanyBooks({ api, me, initialTab = "" }) {
  const notify = useNotify();
  const t = todayWib();
  const [from, setFrom] = useState(t.slice(0, 4) + "-01-01");
  const [to, setTo] = useState(t);
  const [pid, setPid] = useState("");
  const [tab, setTab] = useState(["ringkasan", "kas", "piutang", "anggaran"].includes(initialTab) ? initialTab : "ringkasan");
  const [adding, setAdding] = useState("");
  const { data, error, reload } = useFetch(api, `/devco/finance?from=${from}&to=${to}${pid ? `&project_id=${pid}` : ""}`);
  if (!data) return <Loading />;
  if (Array.isArray(data)) return <Panel><Empty title="Buku keuangan belum bisa dimuat" desc={error} /></Panel>;
  const pl = data.profit_loss;
  const cf = data.cashflow;
  const manage = data.can_manage;
  const maxFlow = Math.max(1, ...cf.months.map((m) => Math.max(m.in, m.out)));
  const voidEntry = async (e) => {
    try {
      await api.post(`/devco/finance/entries/${e.id}/void`, { reason: "Dibatalkan dari Buku kas (salah catat)" });
      notify("Catatan dibatalkan");
      reload();
    } catch (err) {
      notify(errText(err), "error");
    }
  };
  const TABS = [["ringkasan", "Ringkasan"], ["kas", "Buku kas"], ["piutang", "Piutang & utang"], ["anggaran", "Anggaran"]];
  return (
    <>
      <PageHeader title="Buku keuangan" desc="Pendapatan, pengeluaran, arus kas, laba rugi, piutang, utang, dan anggaran perusahaan." actions={<CompanyChip me={me} />} />
      <Panel className="mb-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <Field label="Dari"><TextInput type="date" value={from} onChange={(v) => v && setFrom(v)} /></Field>
          <Field label="Sampai"><TextInput type="date" value={to} onChange={(v) => v && setTo(v)} /></Field>
          <Field label="Proyek"><Select value={pid} onChange={setPid} options={[{ value: "", label: "Semua proyek & kantor" }, ...data.projects.map((p) => ({ value: p.id, label: p.name }))]} /></Field>
        </div>
      </Panel>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Stat label="Pemasukan" value={shortRupiah(pl.total_income)} note={`${dateId(from)} – ${dateId(to)}`} />
        <Stat label="Pengeluaran" value={shortRupiah(pl.total_expense)} />
        <Stat label={pl.net >= 0 ? "Laba (basis kas)" : "Rugi (basis kas)"} value={shortRupiah(Math.abs(pl.net))} note="pemasukan − pengeluaran" />
        <Stat label="Saldo kas tercatat" value={sRp(cf.closing)} note={`awal periode ${sRp(cf.opening)}`} />
      </div>

      <div className="mt-4 flex gap-1 overflow-x-auto" role="tablist">
        {TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`h-10 px-4 rounded-full text-sm font-semibold whitespace-nowrap ${tab === k ? "bg-[#001DF3] text-white" : "bg-white border border-slate-200 text-slate-600 hover:border-[#001DF3]"}`}>{l}</button>
        ))}
      </div>

      {tab === "ringkasan" && (
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel title="Laba rugi" desc="Per kategori, periode terpilih">
            {[["Pemasukan", pl.income, "in", pl.total_income], ["Pengeluaran", pl.expense, "out", pl.total_expense]].map(([title, rows, tone, total]) => (
              <div key={title} className="mb-4 last:mb-0">
                <p className="text-[12px] font-bold uppercase tracking-wide text-slate-500">{title}</p>
                {rows.length === 0 ? <p className="text-sm text-slate-400 py-1">Belum ada catatan.</p> : (
                  <ul className="mt-1 divide-y divide-slate-100">
                    {rows.map((r) => <li key={r.category} className="py-1.5 flex justify-between gap-3 text-[13.5px]"><span className="text-slate-700">{r.label} <span className="text-slate-400">({r.count})</span></span><Money v={r.amount} tone={tone} /></li>)}
                  </ul>
                )}
                <p className="mt-1 pt-1.5 border-t border-slate-200 flex justify-between text-[13.5px] font-bold"><span>Total {title.toLowerCase()}</span><Money v={total} /></p>
              </div>
            ))}
            <p className={`mt-2 rounded-xl px-3 py-2 flex justify-between font-extrabold ${pl.net >= 0 ? "bg-[#00B512]/10 text-[#00863F]" : "bg-red-50 text-[#B42318]"}`}><span>{pl.net >= 0 ? "Laba" : "Rugi"}</span><span className="tabular-nums">{rupiah(Math.abs(pl.net))}</span></p>
          </Panel>
          <Panel title="Arus kas per bulan" desc="Uang masuk dan keluar yang tercatat">
            {cf.months.length === 0 ? <Empty title="Belum ada arus kas" desc="Pembayaran terverifikasi di transaksi Huniaja dan catatan manual akan tampil di sini." /> : (
              <ul className="space-y-3">
                {cf.months.map((m) => (
                  <li key={m.month}>
                    <div className="flex justify-between text-[12.5px]"><span className="font-semibold text-[#101828]">{monthLabel(m.month)}</span><span className="tabular-nums text-slate-500">saldo {sRp(m.balance)}</span></div>
                    <div className="mt-1 space-y-1">
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full bg-[#00B512]" style={{ width: `${(m.in / maxFlow) * 100}%` }} /></div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden"><span className="block h-full bg-[#F04438]" style={{ width: `${(m.out / maxFlow) * 100}%` }} /></div>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-slate-500 tabular-nums">masuk {shortRupiah(m.in)} · keluar {shortRupiah(m.out)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel title="Piutang" desc="Yang belum dibayar ke perusahaan">
            <p className="text-[24px] font-extrabold text-[#101828] tabular-nums">{rupiah(data.receivables.total)}</p>
            <ul className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-2">{AGING.map(([k, l]) => <li key={k} className="text-[12px]"><span className="block text-slate-500">{l}</span><span className="font-bold tabular-nums">{shortRupiah(data.receivables.aging[k])}</span></li>)}</ul>
            <p className="mt-3 text-[12px] text-slate-500">Sisa nilai kontrak yang belum ditagih di Huniaja: <b className="tabular-nums">{rupiah(data.receivables.unbilled_contract_value)}</b> (informasi, bukan tagihan).</p>
          </Panel>
          <Panel title="Utang" desc="Yang harus dibayar perusahaan">
            <p className="text-[24px] font-extrabold text-[#101828] tabular-nums">{rupiah(data.payables.total)}</p>
            <ul className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-2">{AGING.map(([k, l]) => <li key={k} className="text-[12px]"><span className="block text-slate-500">{l}</span><span className="font-bold tabular-nums">{shortRupiah(data.payables.aging[k])}</span></li>)}</ul>
          </Panel>
        </div>
      )}

      {tab === "kas" && (
        <div className="mt-4 space-y-4">
          {manage && (
            <Panel title="Catat pemasukan / pengeluaran" desc="Pembayaran pembeli yang sudah diverifikasi di transaksi Huniaja masuk otomatis. Jangan dicatat ulang.">
              <EntryForm api={api} cats={data.categories} projects={data.projects} onDone={reload} />
            </Panel>
          )}
          <Panel title="Buku kas" desc="Catatan manual dan baris otomatis dari Huniaja">
            {data.entries.length === 0 ? <Empty title="Belum ada catatan" /> : (
              <ul className="divide-y divide-slate-100">
                {data.entries.map((e) => (
                  <li key={e.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                    <span className="w-24 text-[12px] text-slate-500 shrink-0">{dateId(e.date)}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[13.5px] font-semibold text-[#101828] truncate">{e.description}</span>
                      <span className="block text-[12px] text-slate-500">{e.label}{e.project_name ? ` · ${e.project_name}` : ""}{e.counterparty ? ` · ${e.counterparty}` : ""}{e.created_by ? ` · dicatat ${e.created_by}` : ""}</span>
                    </span>
                    {e.source === "huniaja" ? <Badge tone="blue">Otomatis</Badge> : null}
                    <span className="font-bold text-right"><Money v={e.type === "income" ? e.amount : -e.amount} tone={e.type === "income" ? "in" : "out"} /></span>
                    {manage && e.source === "manual" && !e.bill_id && (
                      <ConfirmButton size="sm" variant="outline" icon={Ban} confirmText="Batalkan catatan?" onConfirm={() => voidEntry(e)}>Batalkan</ConfirmButton>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {data.voided.length > 0 && <p className="mt-3 text-[12px] text-slate-500">{data.voided.length} catatan dibatalkan tetap tersimpan di riwayat (tidak dihitung).</p>}
          </Panel>
        </div>
      )}

      {tab === "piutang" && (
        <div className="mt-4 space-y-4">
          {manage && (
            <Panel title={adding === "bill" ? "Catat piutang / utang" : "Piutang & utang manual"} desc="Contoh: termin kontraktor, tagihan material, sewa yang belum dibayar.">
              {adding === "bill" ? <BillForm api={api} cats={data.categories} projects={data.projects} onDone={() => { setAdding(""); reload(); }} /> : <Button icon={Plus} variant="outline" onClick={() => setAdding("bill")}>Catat piutang / utang</Button>}
            </Panel>
          )}
          <Panel title={`Piutang (${data.receivables.items.length})`} desc="Termasuk tagihan pembeli di Huniaja yang belum diverifikasi">
            {data.receivables.items.length === 0 ? <p className="text-sm text-slate-500">Tidak ada piutang terbuka.</p> : (
              <ul className="divide-y divide-slate-100">{data.receivables.items.map((b) => <BillRow key={b.id} api={api} b={b} manage={manage} onDone={reload} />)}</ul>
            )}
          </Panel>
          <Panel title={`Utang (${data.payables.items.length})`}>
            {data.payables.items.length === 0 ? <p className="text-sm text-slate-500">Tidak ada utang terbuka.</p> : (
              <ul className="divide-y divide-slate-100">{data.payables.items.map((b) => <BillRow key={b.id} api={api} b={b} manage={manage} onDone={reload} />)}</ul>
            )}
          </Panel>
        </div>
      )}

      {tab === "anggaran" && (
        <div className="mt-4 space-y-4">
          {manage && (
            <Panel title="Atur anggaran" desc="Satu angka per kategori per tahun. Isi 0 untuk menghapus.">
              <BudgetEditor api={api} cats={data.categories} year={from.slice(0, 4)} projects={data.projects} onDone={reload} />
            </Panel>
          )}
          <Panel title={`Anggaran vs realisasi ${from.slice(0, 4)}`}>
            {data.budgets.length === 0 ? <Empty title="Belum ada anggaran" desc={manage ? "Atur anggaran per kategori di atas." : "Belum diatur oleh tim keuangan."} /> : (
              <ul className="space-y-4">
                {data.budgets.map((b) => (
                  <li key={b.id}>
                    <div className="flex justify-between gap-2 text-[13.5px]"><span className="font-semibold text-[#101828]">{b.label}{b.project_name ? <span className="text-slate-400"> · {b.project_name}</span> : ""}</span><span className="tabular-nums text-slate-600">{shortRupiah(b.actual)} / {shortRupiah(b.amount)}</span></div>
                    <div className="mt-1.5 h-2.5 rounded-full bg-slate-100 overflow-hidden"><span className={`block h-full ${b.used_pct > 100 ? "bg-[#F04438]" : b.used_pct > 85 ? "bg-[#F5B942]" : "bg-[#001DF3]"}`} style={{ width: `${Math.min(100, b.used_pct)}%` }} /></div>
                    <p className="mt-1 text-[12px] text-slate-500">{b.used_pct}% {b.type === "income" ? "tercapai" : "terpakai"}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      <p className="mt-5 flex items-start gap-2 text-[12px] text-slate-500"><Wallet className="w-4 h-4 shrink-0 mt-0.5" />{data.disclaimer}</p>
    </>
  );
}
