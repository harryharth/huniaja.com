import React from "react";
import { FileText, Briefcase, Home, Tag, UserCheck, Wallet, Copyright, AlertTriangle, Scale, RefreshCw } from "lucide-react";
import LegalPage, { toSections } from "../components/site/LegalPage";
import { useContent } from "../content/SiteContent";

// Isi diatur dari dashboard (Konten halaman > Syarat & Ketentuan); ikon mengikuti urutan bagian
const ICONS = [FileText, Briefcase, Home, Tag, UserCheck, Wallet, Copyright, AlertTriangle, Scale, RefreshCw];

export default function SKPage() {
  const c = useContent("terms");
  return (
    <LegalPage
      title={c.title}
      desc={c.desc}
      sections={toSections(c.sections, ICONS)}
      ctaMessage="Halo Huniaja, saya ingin bertanya tentang Syarat & Ketentuan."
    />
  );
}
