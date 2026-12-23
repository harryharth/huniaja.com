import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { userApi } from "../lib/market";
import Icon from "./Icon";

const NOTIF_PATH = "/dashboard?menu=notifikasi";

// Jumlah notifikasi belum dibaca dari /api/notifications; hanya diambil bila sudah masuk.
function useUnreadCount(enabled) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) {
      setN(0);
      return undefined;
    }
    let alive = true;
    const tick = () => {
      if (document.hidden) return;
      userApi
        .get("/notifications")
        .then((r) => alive && setN(Number(r.data && r.data.unread) || 0))
        .catch(() => {});
    };
    tick();
    const t = setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [enabled]);
  return n;
}

/* Tombol lonceng di header HP: bentuk bulat sama dengan tombol menu, badge merah berisi jumlah belum dibaca. */
export default function HeaderBell({ className = "" }) {
  const { user } = useAuth();
  const count = useUnreadCount(Boolean(user));
  const to = user ? NOTIF_PATH : `/login?next=${encodeURIComponent(NOTIF_PATH)}`;
  const label = user ? `Notifikasi, ${count} belum dibaca` : "Notifikasi, masuk untuk melihat";
  return (
    <MotionConfig reducedMotion="user">
      <Link
        to={to}
        aria-label={label}
        className={`relative w-9 h-9 rounded-full border border-slate-200 bg-white flex items-center justify-center text-[#101828] hover:border-[#001DF3]/40 hover:bg-[#001DF3]/[0.04] transition after:content-[''] after:absolute after:-inset-1 after:rounded-full ${className}`}
      >
        <Icon name="notifications" size={20} />
        <AnimatePresence>
          {user && count > 0 && (
            <motion.span
              key="badge"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 520, damping: 22 }}
              className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E11D48] text-white text-[10.5px] font-bold leading-none flex items-center justify-center ring-2 ring-white"
              aria-hidden="true"
            >
              {count > 99 ? "99+" : count}
            </motion.span>
          )}
        </AnimatePresence>
      </Link>
    </MotionConfig>
  );
}
