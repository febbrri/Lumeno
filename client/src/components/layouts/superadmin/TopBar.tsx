"use client";

import React from "react";
import { usePathname } from "next/navigation";
import Cookies from "js-cookie";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { Bell, Sun, Moon, LogOut } from "lucide-react";

// ── Page title mapping ─────────────────────────────────────────────────────────
const PAGE_TITLES: Record<string, string> = {
  "/superadmin/dashboard": "Dashboard",
  "/superadmin/dashboard/tenant": "Tenant",
  "/superadmin/dashboard/admin-tenant": "Admin Tenant",
  "/superadmin/dashboard/settings": "Settings",
};

// ── Props ─────────────────────────────────────────────────────────────────────
interface TopBarProps {
  isDark: boolean;
  onToggleDark: () => void;
}

export default function TopBar({ isDark, onToggleDark }: TopBarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();

  const pageTitle = PAGE_TITLES[pathname] ?? "Dashboard";

  const handleLogout = () => {
    logout();
    Cookies.remove("token");
    Cookies.remove("user");
    router.push("/login");
  };

  // ── Theme tokens ──────────────────────────────────────────────────────────
  const bg = isDark ? "#0d1117" : "#ffffff";
  const border = isDark ? "#1e2734" : "#e8ecf0";
  const textPrimary = isDark ? "#e2e8f0" : "#131b2e";
  const textMuted = isDark ? "#64748b" : "#8898aa";
  const iconBtnBg = isDark ? "#161d28" : "#f3f6fb";
  const iconBtnBgHover = isDark ? "#1e2734" : "#e8ecf0";
  const toggleBg = isDark ? "#1e2734" : "#e8f0fe";

  return (
    <header
      style={{
        background: bg,
        borderBottom: `1px solid ${border}`,
        height: 64,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 28px",
        position: "sticky",
        top: 0,
        zIndex: 30,
        gap: 16,
      }}
    >
      {/* ── Left: Page title ── */}
      <h1
        style={{
          fontSize: 18,
          fontWeight: 700,
          color: "#1a56db",
          margin: 0,
          letterSpacing: "-0.3px",
        }}
      >
        {pageTitle}
      </h1>

      {/* ── Right: actions ── */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {/* Notification bell */}
        <button
          style={{
            position: "relative",
            background: iconBtnBg,
            border: "none",
            borderRadius: 10,
            width: 38,
            height: 38,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: textMuted,
            transition: "background 0.18s",
          }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = iconBtnBgHover)}
          onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = iconBtnBg)}
          title="Notifications"
        >
          <Bell size={18} />
          {/* Red dot */}
          <span
            style={{
              position: "absolute",
              top: 8,
              right: 8,
              width: 7,
              height: 7,
              background: "#ef4444",
              borderRadius: "50%",
              border: `2px solid ${bg}`,
            }}
          />
        </button>

        {/* Dark / Light toggle */}
        <button
          onClick={onToggleDark}
          title={isDark ? "Switch to Light" : "Switch to Dark"}
          style={{
            background: toggleBg,
            border: `1px solid ${border}`,
            borderRadius: 20,
            height: 34,
            padding: "0 10px",
            display: "flex",
            alignItems: "center",
            gap: 6,
            cursor: "pointer",
            color: isDark ? "#60a5fa" : "#1a56db",
            transition: "background 0.18s",
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          <Sun size={16} />
          <Moon size={14} />
        </button>

        {/* Divider */}
        <div style={{ width: 1, height: 32, background: border }} />

        {/* User info */}
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Avatar */}
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              background: "linear-gradient(135deg, #1a56db, #3b82f6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: 14,
              flexShrink: 0,
              letterSpacing: 0.5,
            }}
          >
            {user?.name ? user.name.charAt(0).toUpperCase() : "A"}
          </div>

          {/* Name + role */}
          <div style={{ lineHeight: 1.3 }}>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: textPrimary }}>
              {user?.name ?? "Admin"}
            </p>
            <p style={{ margin: 0, fontSize: 12, color: textMuted }}>Super Admin</p>
          </div>
        </div>

        {/* Logout button */}
        <button
          onClick={handleLogout}
          title="Logout"
          style={{
            background: "none",
            border: "none",
            borderRadius: 8,
            width: 36,
            height: 36,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: textMuted,
            transition: "background 0.18s, color 0.18s",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.background = isDark ? "#2d1b1b" : "#fff1f1";
            (e.currentTarget as HTMLElement).style.color = "#ef4444";
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.background = "none";
            (e.currentTarget as HTMLElement).style.color = textMuted;
          }}
        >
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}
