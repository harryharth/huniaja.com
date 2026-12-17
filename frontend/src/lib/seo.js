import { useEffect } from "react";

/* Per-page SEO for the single-page app: title, description, canonical, Open Graph and JSON-LD.
   Values are restored when the page unmounts, so pages without this hook keep the defaults
   from public/index.html. */

export const SITE_URL = "https://www.huniaja.com";

function setMeta(attr, key, value) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  const created = !el;
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  const before = el.getAttribute("content");
  el.setAttribute("content", value);
  return () => (created ? el.remove() : el.setAttribute("content", before || ""));
}

export function useSeo({ title, description, path, image, jsonLd } = {}) {
  const ld = jsonLd ? JSON.stringify(jsonLd) : "";
  useEffect(() => {
    if (!title) return undefined;
    const undo = [];
    const prevTitle = document.title;
    document.title = title;
    undo.push(() => (document.title = prevTitle));
    if (description) {
      undo.push(setMeta("name", "description", description));
      undo.push(setMeta("property", "og:description", description));
    }
    undo.push(setMeta("property", "og:title", title));
    if (image) undo.push(setMeta("property", "og:image", image));
    if (path) {
      const url = SITE_URL + path;
      undo.push(setMeta("property", "og:url", url));
      let link = document.head.querySelector('link[rel="canonical"]');
      const created = !link;
      if (!link) {
        link = document.createElement("link");
        link.rel = "canonical";
        document.head.appendChild(link);
      }
      const before = link.href;
      link.href = url;
      undo.push(() => (created ? link.remove() : (link.href = before)));
    }
    if (ld) {
      const s = document.createElement("script");
      s.type = "application/ld+json";
      s.text = ld;
      document.head.appendChild(s);
      undo.push(() => s.remove());
    }
    return () => undo.reverse().forEach((f) => f());
  }, [title, description, path, image, ld]);
}

export const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

// "griya-asri-prj_ab12" -> "prj_ab12"; plain ids pass through.
export const projectIdOf = (raw) => {
  const m = String(raw || "").match(/prj_[0-9a-f]+$/);
  return m ? m[0] : String(raw || "");
};

export const projectPath = (p) => `/proyek/${p.slug || slugify(p.name)}-${p.id}`;
