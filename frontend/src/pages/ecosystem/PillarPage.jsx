import React from "react";
import { Navigate, useParams } from "react-router-dom";
import { pillarBySlug, pillarHref } from "../../lib/pillars";

/* /ekosistem/:pilar (revisi owner 25-12-2026): halaman pilar terpisah disembunyikan.
   Pilar yang sudah punya fitur dialihkan langsung ke fiturnya (href di lib/pillars.js);
   pilar "Segera hadir" dan alamat tak dikenal dialihkan ke /ekosistem, tempat catatan izin tiap pilar tampil. */
export default function PillarPage() {
  const { pilar } = useParams();
  const p = pillarBySlug(pilar);
  return <Navigate to={(p && pillarHref(p)) || "/ekosistem"} replace />;
}