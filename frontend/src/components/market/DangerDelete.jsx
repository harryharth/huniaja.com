import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, Panel, TextInput, useNotify } from "../../pages/admin/dashboard/ui";
import { errText } from "../../lib/market";

/* Hapus permanen (super admin). Tombol aktif hanya setelah teks konfirmasi diketik persis. */
export default function DangerDelete({ title, desc, confirmText, buttonLabel = "Hapus permanen", onDelete, onDone }) {
  const notify = useNotify();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await onDelete(typed.trim());
      notify("Data dihapus permanen. Catatannya tersimpan di log aktivitas.");
      setTyped("");
      if (onDone) onDone();
    } catch (e) {
      notify(errText(e), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title={title} desc={desc} className="mt-4">
      <p className="text-[13px] text-slate-600">
        Ketik <span className="font-bold text-[#0D1650] break-all">{confirmText}</span> untuk mengonfirmasi. Tindakan ini tidak bisa dibatalkan.
      </p>
      <div className="mt-3 flex flex-col md:flex-row gap-2">
        <TextInput value={typed} onChange={setTyped} placeholder={confirmText} className="flex-1" />
        <Button variant="danger" icon={Trash2} loading={busy} disabled={typed.trim() !== confirmText} onClick={run}>{buttonLabel}</Button>
      </div>
    </Panel>
  );
}
