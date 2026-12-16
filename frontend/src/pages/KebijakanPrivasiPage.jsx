import React from "react";
import { FileText, Database, Target, Share2, Cookie, ShieldCheck, UserCheck, RefreshCw } from "lucide-react";
import LegalPage, { toSections } from "../components/site/LegalPage";
import { useContent } from "../content/SiteContent";

// Isi diatur dari dashboard (Konten halaman > Kebijakan Privasi); ikon mengikuti urutan bagian
const ICONS = [FileText, Database, Target, Share2, Cookie, ShieldCheck, UserCheck, RefreshCw];

export default function KebijakanPrivasiPage() {
  const c = useContent("privacy");
  return (
    <LegalPage
      title={c.title}
      desc={c.desc}
      sections={toSections(c.sections, ICONS)}
      ctaMessage="Halo Huniaja, saya ingin bertanya tentang Kebijakan Privasi."
    />
  );
}
