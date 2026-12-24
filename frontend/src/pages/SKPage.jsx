import React from "react";
import { FileText, Briefcase, Home, Tag, UserCheck, Wallet, Copyright, AlertTriangle, Scale, RefreshCw } from "lucide-react";
import LegalPage, { toSections } from "../components/site/LegalPage";
import { useContent } from "../content/SiteContent";

// Isi diatur dari dashboard (Konten halaman > Syarat & Ketentuan); ikon mengikuti urutan bagian
const ICONS = [FileText, Briefcase, Home, Tag, UserCheck, Wallet, Copyright, AlertTriangle, Scale, RefreshCw];

export default function SKPage() {
  const c = useContent("terms");
  return (
    <>
      <LegalPage
        title={c.title}
        desc={c.desc}
        sections={toSections(c.sections, ICONS)}
        ctaMessage="Halo Huniaja, saya ingin bertanya tentang Syarat & Ketentuan."
      />
      {/* Atribusi wajib lisensi CC BY 4.0 untuk ikon antarmuka (dipindah dari footer) */}
      <div className="bg-white">
        <p className="max-w-7xl mx-auto px-4 md:px-6 py-6 text-center text-xs text-slate-500">
          Ikon antarmuka:{" "}
          <a href="https://www.streamlinehq.com" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-[#001DF3]">
            Streamline (streamlinehq.com)
          </a>
          , lisensi{" "}
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noopener"
            className="underline underline-offset-2 hover:text-[#001DF3]"
          >
            CC BY 4.0
          </a>
          .
        </p>
      </div>
    </>
  );
}
