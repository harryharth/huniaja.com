import React, { useCallback, useEffect, useState } from "react";
import { KeyRound, Trash2, UserPlus } from "lucide-react";
import { adminApi } from "../adminApi";
import { Badge, Button, Field, IconButton, Loading, PageHeader, Panel, TextInput, errMsg, useNotify } from "./ui";
import { fmtDate } from "./SubmissionsSection";

function PasswordForm() {
  const notify = useNotify();
  const [f, setF] = useState({ current: "", next: "", again: "" });
  const [saving, setSaving] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const mismatch = f.again && f.next !== f.again;

  const save = async () => {
    if (f.next.length < 8) return notify("Password baru minimal 8 karakter.", "error");
    if (f.next !== f.again) return notify("Ulangi password baru dengan sama persis.", "error");
    setSaving(true);
    try {
      await adminApi.put("/admin/me/password", { current_password: f.current, new_password: f.next });
      setF({ current: "", next: "", again: "" });
      notify("Password diganti. Perangkat lain yang sedang login otomatis keluar.");
    } catch (e) {
      notify(errMsg(e, "Gagal mengganti password."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel title="Ganti password Anda" desc="Setelah diganti dari sini, password di pengaturan server tidak lagi menimpanya.">
      <div className="space-y-4 max-w-md">
        <Field label="Password sekarang">
          <TextInput type="password" autoComplete="current-password" value={f.current} onChange={set("current")} />
        </Field>
        <Field label="Password baru" hint="Minimal 8 karakter">
          <TextInput type="password" autoComplete="new-password" value={f.next} onChange={set("next")} />
        </Field>
        <Field label="Ulangi password baru" hint={mismatch ? "Belum sama dengan password baru" : undefined}>
          <TextInput type="password" autoComplete="new-password" value={f.again} onChange={set("again")} />
        </Field>
        <Button icon={KeyRound} onClick={save} loading={saving} disabled={!f.current || !f.next || !f.again}>
          Ganti password
        </Button>
      </div>
    </Panel>
  );
}

function AdminsPanel() {
  const notify = useNotify();
  const [list, setList] = useState(null);
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [adding, setAdding] = useState(false);
  const [ask, setAsk] = useState("");
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const load = useCallback(async () => {
    try {
      const { data } = await adminApi.get("/admin/admins");
      setList(data);
    } catch (e) {
      setList([]);
      notify(errMsg(e, "Daftar admin gagal dimuat."), "error");
    }
  }, [notify]);
  useEffect(() => {
    load();
  }, [load]);

  const add = async () => {
    setAdding(true);
    try {
      await adminApi.post("/admin/admins", f);
      setF({ name: "", email: "", password: "" });
      notify("Admin ditambahkan. Berikan email dan password-nya ke orang tersebut secara langsung.");
      load();
    } catch (e) {
      notify(errMsg(e, "Gagal menambah admin."), "error");
    } finally {
      setAdding(false);
    }
  };

  const remove = async (email) => {
    try {
      await adminApi.delete(`/admin/admins/${encodeURIComponent(email)}`);
      notify("Admin dihapus dan langsung keluar dari dashboard.");
      load();
    } catch (e) {
      notify(errMsg(e), "error");
    }
    setAsk("");
  };

  return (
    <Panel title="Admin dashboard" desc="Orang yang bisa masuk ke dashboard ini.">
      {!list ? (
        <Loading />
      ) : (
        <ul className="divide-y divide-slate-200 border-y border-slate-200 mb-6">
          {list.map((a) => (
            <li key={a.email} className="py-3 flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#000066] text-white text-sm font-bold flex items-center justify-center shrink-0">
                {(a.name || a.email).charAt(0).toUpperCase()}
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-slate-900 truncate">
                  {a.name || a.email} {a.me && <Badge tone="blue">Anda</Badge>}
                </p>
                <p className="text-[13px] text-slate-500 truncate">
                  {a.name ? a.email : ""}
                  {a.created_at ? `${a.name ? ", " : ""}sejak ${fmtDate(a.created_at)}` : ""}
                </p>
              </div>
              {!a.me &&
                (ask === a.email ? (
                  <span className="inline-flex items-center gap-1">
                    <Button size="sm" variant="danger" onClick={() => remove(a.email)}>Hapus</Button>
                    <Button size="sm" variant="ghost" onClick={() => setAsk("")}>Batal</Button>
                  </span>
                ) : (
                  <IconButton icon={Trash2} label="Hapus admin" onClick={() => setAsk(a.email)} className="hover:text-red-600" />
                ))}
            </li>
          ))}
        </ul>
      )}

      <h3 className="text-sm font-bold text-slate-900">Tambah admin</h3>
      <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
        <Field label="Nama">
          <TextInput value={f.name} onChange={set("name")} autoComplete="off" />
        </Field>
        <Field label="Email">
          {/* type="text" + nama unik supaya Chrome tidak mengisi email login Anda di sini */}
          <TextInput
            type="text"
            inputMode="email"
            name="admin-baru-email"
            value={f.email}
            onChange={set("email")}
            autoComplete="off"
            data-lpignore="true"
            placeholder="nama@email.com"
          />
        </Field>
        <Field label="Password awal" hint="Minimal 8 karakter">
          <TextInput type="password" name="admin-baru-password" value={f.password} onChange={set("password")} autoComplete="new-password" data-lpignore="true" />
        </Field>
      </div>
      <Button className="mt-4" variant="dark" icon={UserPlus} onClick={add} loading={adding} disabled={!f.email || f.password.length < 8}>
        Tambah admin
      </Button>
    </Panel>
  );
}

function VisitorsPanel() {
  const notify = useNotify();
  const [list, setList] = useState(null);
  const [ask, setAsk] = useState("");
  useEffect(() => {
    adminApi
      .get("/admin/users")
      .then((r) => setList(r.data || []))
      .catch(() => setList([]));
  }, []);
  const remove = async (u) => {
    try {
      await adminApi.delete(`/admin/users/${u.user_id}`);
      setList((l) => l.filter((x) => x.user_id !== u.user_id));
      notify("Akun pengunjung dihapus.");
    } catch (e) {
      notify(errMsg(e), "error");
    }
    setAsk("");
  };
  return (
    <Panel title="Akun pengunjung" desc="Pengunjung yang mendaftar di website untuk menyimpan properti favorit.">
      {!list ? (
        <Loading />
      ) : list.length === 0 ? (
        <p className="text-sm text-slate-500">Belum ada pengunjung yang mendaftar.</p>
      ) : (
        <ul className="divide-y divide-slate-200">
          {list.map((u) => (
            <li key={u.user_id} className="py-2.5 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{u.name || u.email}</p>
                <p className="text-[12px] text-slate-500 truncate">
                  {u.email}
                  {u.created_at ? `, daftar ${fmtDate(u.created_at)}` : ""}
                </p>
              </div>
              {ask === u.user_id ? (
                <span className="inline-flex items-center gap-1">
                  <Button size="sm" variant="danger" onClick={() => remove(u)}>Hapus</Button>
                  <Button size="sm" variant="ghost" onClick={() => setAsk("")}>Batal</Button>
                </span>
              ) : (
                <IconButton icon={Trash2} label="Hapus akun" onClick={() => setAsk(u.user_id)} className="hover:text-red-600" />
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default function AccountSection() {
  return (
    <div className="space-y-4">
      <PageHeader title="Akun admin" desc="Kelola siapa saja yang bisa masuk ke dashboard, dan ganti password Anda." />
      <AdminsPanel />
      <PasswordForm />
      <VisitorsPanel />
    </div>
  );
}
