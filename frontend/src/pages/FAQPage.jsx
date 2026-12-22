import React, { useState } from "react";
import { KeyRound, Tag, Landmark, FileCheck2, HelpCircle } from "lucide-react";
import { PageShell, PageHero, Container, FaqList, CtaBand } from "../components/site/ui";
import { useContent } from "../content/SiteContent";

const ICONS = [KeyRound, Tag, Landmark, FileCheck2];

export default function FAQPage() {
  const c = useContent("faq");
  const GROUPS = (c.groups || [])
    .filter((g) => g && g.label)
    .map((g, i) => ({ ...g, key: String(i), Icon: ICONS[i] || HelpCircle, items: (g.items || []).filter((x) => x && x.q) }));
  const [active, setActive] = useState("0");
  const group = GROUPS.find((g) => g.key === active) || GROUPS[0];

  return (
    <PageShell>
      <PageHero eyebrow="Pusat Bantuan" title={c.hero_title} desc={c.hero_desc} />
      <section className="py-14 md:py-20 bg-white">
        <Container className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8 lg:gap-14">
          <nav className="flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:sticky lg:top-24 self-start">
            {GROUPS.map(({ key, label, Icon }) => (
              <button
                key={key}
                onClick={() => setActive(key)}
                className={`flex items-center gap-3 h-12 px-4 rounded-lg text-[15px] font-semibold whitespace-nowrap transition ${
                  active === key ? "bg-[#001DF3] text-white" : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className={`w-5 h-5 ${active === key ? "text-[#00B512]" : "text-slate-400"}`} /> {label}
              </button>
            ))}
          </nav>
          {group && (
            <div>
              <h2 className="text-2xl font-extrabold text-[#101828]">{group.label}</h2>
              <div className="mt-4">
                <FaqList items={group.items} />
              </div>
            </div>
          )}
        </Container>
      </section>
      <CtaBand
        title="Pertanyaan Anda belum terjawab?"
        desc="Tanyakan langsung ke tim Huniaja. Gratis dan tanpa kewajiban."
        message="Halo Huniaja, saya punya pertanyaan."
        secondary={{ label: "Halaman kontak", to: "/kontak" }}
      />
    </PageShell>
  );
}
