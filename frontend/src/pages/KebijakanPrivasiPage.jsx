import React from "react";
import { Database, UserCog, Share2, Cookie, ShieldCheck, UserCheck } from "lucide-react";
import LegalPage, { toSections } from "../components/site/LegalPage";
import { useContent } from "../content/SiteContent";

// Isi diatur dari dashboard (Konten halaman > Kebijakan Privasi); ikon mengikuti urutan bagian
const ICONS = [Database, UserCog, Share2, Cookie, ShieldCheck, UserCheck];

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
