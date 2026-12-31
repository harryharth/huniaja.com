import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import axios from "axios";
import { clearUserData } from "../pwa";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const AuthContext = createContext({
  user: null,
  loading: true,
  refresh: () => {},
  logout: async () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API}/auth/me`, {
        withCredentials: true,
      });
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // CRITICAL: if returning from OAuth callback, skip /me check.
    // AuthCallback will exchange session_id and establish the session first.
    if (typeof window !== "undefined" && window.location.hash?.includes("session_id=")) {
      setLoading(false);
      return;
    }
    refresh();
  }, [refresh]);

  // Sesi habis saat halaman terbuka (lib/market.js memberi tanda pada jawaban 401). Cek /auth/me paling
  // sering sekali per 20 detik; data pengguna hanya diubah bila sesi benar-benar habis, supaya tidak ada muat ulang berulang.
  const user0 = !!user;
  useEffect(() => {
    if (!user0) return undefined;
    let last = 0;
    const onCheck = async () => {
      const now = Date.now();
      if (now - last < 20000) return;
      last = now;
      try {
        await axios.get(`${API}/auth/me`, { withCredentials: true });
      } catch (e) {
        if (e && e.response && e.response.status === 401) {
          clearUserData();
          setUser(null);
        }
      }
    };
    window.addEventListener("huniaja:session-check", onCheck);
    return () => window.removeEventListener("huniaja:session-check", onCheck);
  }, [user0]);

  const logout = useCallback(async () => {
    try {
      await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
    } catch {}
    clearUserData();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
