import React, { useMemo, useState } from "react";
import { Mail, MessageCircle, Phone, RefreshCw, Trash2 } from "lucide-react";
import { adminApi } from "../adminApi";
import { Badge, Button, Empty, IconButton, PageHeader, Select, TextArea, errMsg, useNotify } from "./ui";

export const TYPE_LABEL = {
  kontak: "Kontak",
  konsultasi: "Konsultasi",
  titip: "Pasang iklan",
  karir: "Lamaran kerja",
  brosur: "Minta brosur",
  investor: "Inquiry investor",
};

export const STATUS = [
  { value: "new", label: "Baru", tone: "blue" },
  { value: "process", label: "Diproses", tone: "amber" },
  { value: "done", label: "Selesai", tone: "green" },
];
const statusOf = (v) => STATUS.find((s) => s.value === v) || STATUS[0];

// Nama isian dari form website -> label yang mudah dibaca
const FIELD_LABEL = {
  name: "Nama",
  nama: "Nama",
  phone: "WhatsApp",
  whatsapp: "WhatsApp",
  email: "Email",
  subject: "Topik",
  position: "Posisi",
  link: "CV / portofolio",
  type: "Jenis properti",
  location: "Lokasi",
  price: "Harga harapan",
  property: "Properti",
  property_title: "Properti",
  message: "Pesan",
  notes: "Catatan",
  rencana: "Rencana",
  budget: "Budget",
  waktu: "Waktu",
  pembayaran: "Pembayaran",
  survei: "Survei",
  tanggal_survei: "Tanggal survei",
  jam_survei: "Jam survei",
  peserta: "Yang ikut survei",
  persetujuan: "Persetujuan data",
  dokumen: "Sertifikat",
  pertanyaan: "Isi chat",
  page: "Dari halaman",
  penghasilan: "Penghasilan",
  estimasi_cicilan: "Perkiraan cicilan",
  sumber: "Sumber iklan",
};
const HIDE = new Set(["name", "nama", "phone", "whatsapp", "email", "suhu"]);

// Suhu calon klien dari asisten website
export const SUHU = {
  HOT: { tone: "red", label: "HOT", hint: "Siap transaksi" },
  WARM: { tone: "amber", label: "WARM", hint: "Perlu persiapan" },
  COOL: { tone: "blue", label: "COOL", hint: "Masih lihat-lihat" },
};
const suhuOf = (s) => SUHU[s.payload && s.payload.suhu] || null;

export const nameOf = (s) => (s.payload && (s.payload.name || s.payload.nama)) || "Tanpa nama";
const phoneOf = (s) => (s.payload && (s.payload.phone || s.payload.whatsapp || s.payload.hp)) || "";
const waLink = (phone, text) => {
  let d = String(phone).replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  if (d.startsWith("8")) d = "62" + d;
  return d ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : "";
};

export const fmtDate = (iso) => {
  try {
    return new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch (e) {
    return iso || "";
  }
};

function SubmissionCard({ s, onChange, onDelete }) {
  const notify = useNotify();
  const [notes, setNotes] = useState(s.notes || "");
  const [saving, setSaving] = useState(false);
  const [ask, setAsk] = useState(false);
  const st = statusOf(s.status);
  const phone = phoneOf(s);
  const email = s.payload && s.payload.email;
  const details = Object.entries(s.payload || {}).filter(([k, v]) => !HIDE.has(k) && v !== "" && v !== null && typeof v !== "object");
  const greet = `Halo ${nameOf(s)}, kami dari Huniaja menindaklanjuti ${(TYPE_LABEL[s.type] || "pesan").toLowerCase()} Anda.`;

  const patch = async (body, msg) => {
    setSaving(true);
    try {
      await adminApi.patch(`/admin/submissions/${s.id}`, body);
      onChange({ ...s, ...body });
      if (msg) notify(msg);
    } catch (e) {
      notify(errMsg(e), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="bg-white rounded-[20px] border border-slate-200/80 shadow-[0_8px_24px_-18px_rgba(16,24,40,0.35)] p-4 md:p-5">
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <div className="flex-1 min-w-[200px]">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-slate-900">{nameOf(s)}</h3>
            {suhuOf(s) && (
              <span title={suhuOf(s).hint}>
                <Badge tone={suhuOf(s).tone}>{suhuOf(s).label}</Badge>
              </span>
            )}
            <Badge tone={st.tone}>{st.label}</Badge>
            <Badge>{TYPE_LABEL[s.type] || s.type}</Badge>
          </div>
          <p className="mt-0.5 text-[12px] text-slate-500">{fmtDate(s.created_at)}</p>
        </div>
        <Select
          value={s.status}
          onChange={(v) => patch({ status: v }, `Ditandai ${statusOf(v).label.toLowerCase()}.`)}
          options={STATUS}
          className="w-36"
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {phone && (
          <span className="inline-flex items-center gap-1.5 text-slate-700">
            <Phone className="w-3.5 h-3.5 text-slate-400" /> {phone}
          </span>
        )}
        {email && (
          <a href={`mailto:${email}`} className="inline-flex items-center gap-1.5 text-slate-700 hover:text-[#001DF3]">
            <Mail className="w-3.5 h-3.5 text-slate-400" /> {email}
          </a>
        )}
      </div>

      {details.length > 0 && (
        <dl className="mt-3 grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-x-4 gap-y-1.5 text-sm">
          {details.map(([k, v]) => (
            <React.Fragment key={k}>
              <dt className="text-slate-500">{FIELD_LABEL[k] || k}</dt>
              <dd className="text-slate-800 whitespace-pre-line break-words">{String(v)}</dd>
            </React.Fragment>
          ))}
        </dl>
      )}

      <div className="mt-4">
        <TextArea value={notes} onChange={setNotes} rows={2} placeholder="Catatan internal (tidak terlihat oleh pengirim)" />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {phone && waLink(phone, greet) && (
          <a
            href={waLink(phone, greet)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => s.status === "new" && patch({ status: "process" })}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-full bg-[#00B512] text-white text-[13px] font-semibold hover:bg-[#009E0F]"
          >
            <MessageCircle className="w-4 h-4" /> Balas via WhatsApp
          </a>
        )}
        {notes !== (s.notes || "") && (
          <Button size="sm" variant="outline" loading={saving} onClick={() => patch({ notes }, "Catatan disimpan.")}>
            Simpan catatan
          </Button>
        )}
        <span className="ml-auto">
          {ask ? (
            <span className="inline-flex items-center gap-1">
              <span className="text-[13px] text-slate-600 mr-1">Hapus pengajuan ini?</span>
              <Button size="sm" variant="danger" onClick={() => onDelete(s)}>Hapus</Button>
              <Button size="sm" variant="ghost" onClick={() => setAsk(false)}>Batal</Button>
            </span>
          ) : (
            <IconButton icon={Trash2} label="Hapus pengajuan" onClick={() => setAsk(true)} className="hover:text-red-600" />
          )}
        </span>
      </div>
    </article>
  );
}

export default function SubmissionsSection({ items, setItems, reload, loading }) {
  const notify = useNotify();
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("open");
  const [suhu, setSuhu] = useState("all");

  const list = useMemo(
    () =>
      items.filter(
        (s) =>
          (type === "all" || s.type === type) &&
          (suhu === "all" || (s.payload && s.payload.suhu) === suhu) &&
          (status === "all" || (status === "open" ? s.status !== "done" : s.status === status))
      ),
    [items, type, status, suhu]
  );
  const hasSuhu = items.some((s) => s.payload && s.payload.suhu);

  const types = Array.from(new Set(items.map((s) => s.type)));
  const remove = async (s) => {
    try {
      await adminApi.delete(`/admin/submissions/${s.id}`);
      setItems((l) => l.filter((x) => x.id !== s.id));
      notify("Pengajuan dihapus.");
    } catch (e) {
      notify(errMsg(e), "error");
    }
  };

  const newCount = items.filter((s) => s.status === "new").length;

  return (
    <div>
      <PageHeader
        title="Pengajuan"
        desc={`Pesan dari form website dan asisten chat (dengan label HOT, WARM, COOL). ${newCount} baru.`}
        actions={
          <Button variant="outline" icon={RefreshCw} onClick={reload} loading={loading}>
            Muat ulang
          </Button>
        }
      />
      <div className="flex flex-col sm:flex-row gap-2 mb-4">
        <Select
          value={type}
          onChange={setType}
          className="sm:w-52"
          options={[{ value: "all", label: "Semua jenis" }, ...types.map((t) => ({ value: t, label: TYPE_LABEL[t] || t }))]}
        />
        <Select
          value={status}
          onChange={setStatus}
          className="sm:w-52"
          options={[
            { value: "open", label: "Belum selesai" },
            { value: "new", label: "Baru" },
            { value: "process", label: "Diproses" },
            { value: "done", label: "Selesai" },
            { value: "all", label: "Semua status" },
          ]}
        />
        {hasSuhu && (
          <Select
            value={suhu}
            onChange={setSuhu}
            className="sm:w-52"
            options={[
              { value: "all", label: "Semua suhu" },
              { value: "HOT", label: "HOT (siap transaksi)" },
              { value: "WARM", label: "WARM (perlu persiapan)" },
              { value: "COOL", label: "COOL (lihat-lihat)" },
            ]}
          />
        )}
      </div>
      <div className="space-y-3">
        {list.length === 0 && (
          <div className="bg-white rounded-[20px] border border-slate-200/80 shadow-[0_8px_24px_-18px_rgba(16,24,40,0.35)]">
            <Empty
              title={items.length ? "Tidak ada pengajuan di filter ini" : "Belum ada pengajuan"}
              desc={items.length ? "Ubah filter untuk melihat yang lain." : "Pesan dari form Kontak, Pasang Iklan dan Karir akan muncul di sini."}
            />
          </div>
        )}
        {list.map((s) => (
          <SubmissionCard key={s.id} s={s} onChange={(n) => setItems((l) => l.map((x) => (x.id === n.id ? n : x)))} onDelete={remove} />
        ))}
      </div>
    </div>
  );
}
