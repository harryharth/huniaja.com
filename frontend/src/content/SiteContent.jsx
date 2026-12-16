import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { DEFAULTS } from "./defaults";
import { applySiteSettings } from "../components/ChatWidget";

/* Isi halaman yang diatur dari dashboard admin.
   - Teks yang dikosongkan di dashboard kembali memakai teks bawaan (defaults.js).
   - Daftar (FAQ, lowongan, dst.) dipakai apa adanya, termasuk bila dikosongkan.
   - Isi terakhir disimpan di browser supaya kunjungan berikutnya langsung benar. */

const CACHE_KEY = "huniaja_site_content_v1";
const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const Ctx = createContext({});

export function mergeContent(base, over) {
  if (!over || typeof over !== "object" || Array.isArray(over)) return base;
  const out = { ...base };
  Object.keys(over).forEach((k) => {
    const v = over[k];
    if (Array.isArray(v)) out[k] = v;
    else if (typeof v === "string") {
      if (v.trim()) out[k] = v;
    } else if (typeof v === "number" || typeof v === "boolean") out[k] = v;
  });
  return out;
}

function readCache() {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    const data = raw ? JSON.parse(raw) : {};
    return data && typeof data === "object" ? data : {};
  } catch (e) {
    return {};
  }
}

function settingsOf(all) {
  return mergeContent(DEFAULTS.settings, all.settings);
}

export function SiteContentProvider({ children }) {
  const [state, setState] = useState(() => {
    const all = readCache();
    applySiteSettings(settingsOf(all));
    return { all, rev: 0 };
  });

  useEffect(() => {
    let cancelled = false;
    axios
      .get(`${API}/content`)
      .then((r) => {
        if (cancelled || !r.data || typeof r.data !== "object") return;
        const next = r.data;
        const nextRaw = JSON.stringify(next);
        try {
          window.localStorage.setItem(CACHE_KEY, nextRaw);
        } catch (e) {
          /* penyimpanan browser penuh/diblokir: abaikan */
        }
        setState((prev) => {
          if (JSON.stringify(prev.all) === nextRaw) return prev;
          applySiteSettings(settingsOf(next));
          // rev berubah -> halaman dirender ulang supaya nomor WA dan teks baru langsung tampil
          return { all: next, rev: prev.rev + 1 };
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Ctx.Provider value={state.all}>
      <React.Fragment key={state.rev}>{children}</React.Fragment>
    </Ctx.Provider>
  );
}

export function useContent(key) {
  const all = useContext(Ctx);
  return useMemo(() => mergeContent(DEFAULTS[key] || {}, all[key]), [all, key]);
}

export const useSettings = () => useContent("settings");
