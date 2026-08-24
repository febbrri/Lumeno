"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard,
  Users,
  Building2,
  ShieldCheck,
  Settings,
  ChevronDown,
  Menu,
  ChevronRight,
} from "lucide-react";

const logo = "/images/logo.png";

// ── Types ─────────────────────────────────────────────────────────────────────
interface NavChild {
  label: string;
  href: string;
  icon: React.ReactNode;
}

interface NavItem {
  label: string;
  href?: string;
  icon: React.ReactNode;
  children?: NavChild[];
}

// ── Nav Config ────────────────────────────────────────────────────────────────
const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/superadmin/dashboard",
    icon: <LayoutDashboard size={18} />,
  },
  {
    label: "Manajemen",
    icon: <Users size={18} />,
    children: [
      { label: "Tenant", href: "/superadmin/dashboard/tenant", icon: <Building2 size={18} /> },
      { label: "Admin Tenant", href: "/superadmin/dashboard/admin-tenant", icon: <ShieldCheck size={18} /> },
    ],
  },
];

// ── Props ─────────────────────────────────────────────────────────────────────
interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  isDark: boolean;
}

export default function Sidebar({ collapsed, onToggle, isDark }: SidebarProps) {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ Manajemen: true });

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  // ── Theme tokens ─────────────────────────────────────────────────────────────
  const bg = isDark ? "#0d1117" : "#ffffff";
  const border = isDark ? "#1e2734" : "#e8ecf0";
  const textPrimary = isDark ? "#e2e8f0" : "#131b2e";
  const textMuted = isDark ? "#64748b" : "#8898aa";
  const activeItemBg = isDark ? "#1a3358" : "#e8f0fe";
  const activeItemText = isDark ? "#60a5fa" : "#1a56db";
  const hoverBg = isDark ? "#161d28" : "#f3f6fb";
  const groupLabelColor = isDark ? "#475569" : "#94a3b8";

  return (
    <aside
      style={{
        width: collapsed ? 68 : 240,
        minWidth: collapsed ? 68 : 240,
        background: bg,
        borderRight: `1px solid ${border}`,
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        position: "sticky",
        top: 0,
        transition: "width 0.25s cubic-bezier(.4,0,.2,1), min-width 0.25s cubic-bezier(.4,0,.2,1)",
        overflow: "hidden",
        zIndex: 40,
      }}
    >
      {/* ── Logo area (klik untuk toggle sidebar) ── */}
      <button
        onClick={onToggle}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        style={{
          padding: collapsed ? "20px 0" : "20px 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: collapsed ? "center" : "space-between",
          borderBottom: `1px solid ${border}`,
          minHeight: 64,
          width: "100%",
          background: "none",
          borderTop: "none",
          borderLeft: "none",
          borderRight: "none",
          cursor: "pointer",
          transition: "background 0.18s",
        }}
        onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = hoverBg)}
        onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "none")}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Image src={logo} alt="Lumeno" width={28} height={28} />
          {!collapsed && (
            <span style={{ fontWeight: 700, fontSize: 18, color: textPrimary, letterSpacing: "-0.3px" }}>
              Lumeno
            </span>
          )}
        </div>
        {!collapsed && (
          <span style={{ color: textMuted, display: "flex", alignItems: "center" }}>
            <Menu size={20} />
          </span>
        )}
      </button>

      {/* ── Nav items ── */}
      <nav style={{ flex: 1, padding: collapsed ? "12px 8px" : "12px 12px", overflowY: "auto" }}>
        {NAV_ITEMS.map((item) => {
          if (item.href) {
            // Single item
            const active = isActive(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                title={collapsed ? item.label : undefined}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: collapsed ? "10px 0" : "9px 12px",
                  justifyContent: collapsed ? "center" : "flex-start",
                  borderRadius: 10,
                  marginBottom: 4,
                  background: active ? activeItemBg : "transparent",
                  color: active ? activeItemText : textPrimary,
                  fontWeight: active ? 600 : 400,
                  fontSize: 14,
                  textDecoration: "none",
                  transition: "background 0.18s, color 0.18s",
                }}
                onMouseEnter={(e) => {
                  if (!active) (e.currentTarget as HTMLElement).style.background = hoverBg;
                }}
                onMouseLeave={(e) => {
                  if (!active) (e.currentTarget as HTMLElement).style.background = "transparent";
                }}
              >
                <span style={{ flexShrink: 0, color: active ? activeItemText : textMuted }}>{item.icon}</span>
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          }

          // Group with children
          const open = openGroups[item.label] ?? true;
          return (
            <div key={item.label} style={{ marginBottom: 4 }}>
              <button
                onClick={() => !collapsed && toggleGroup(item.label)}
                title={collapsed ? item.label : undefined}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: collapsed ? "10px 0" : "8px 12px",
                  justifyContent: collapsed ? "center" : "space-between",
                  borderRadius: 10,
                  background: "none",
                  border: "none",
                  cursor: collapsed ? "default" : "pointer",
                  color: groupLabelColor,
                  fontSize: 12,
                  fontWeight: 600,
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  transition: "background 0.18s",
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ color: textMuted }}>{item.icon}</span>
                  {!collapsed && item.label}
                </span>
                {!collapsed && (
                  <ChevronDown
                    size={14}
                    style={{ transition: "transform 0.25s", transform: open ? "rotate(180deg)" : "rotate(0deg)" }}
                  />
                )}
              </button>

              {/* Children */}
              {!collapsed && open && (
                <div style={{ paddingLeft: 12, marginTop: 2 }}>
                  {item.children?.map((child) => {
                    const childActive = isActive(child.href);
                    return (
                      <Link
                        key={child.label}
                        href={child.href}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          padding: "8px 12px",
                          borderRadius: 8,
                          marginBottom: 2,
                          background: childActive ? activeItemBg : "transparent",
                          color: childActive ? activeItemText : textPrimary,
                          fontWeight: childActive ? 600 : 400,
                          fontSize: 14,
                          textDecoration: "none",
                          transition: "background 0.18s, color 0.18s",
                        }}
                        onMouseEnter={(e) => {
                          if (!childActive) (e.currentTarget as HTMLElement).style.background = hoverBg;
                        }}
                        onMouseLeave={(e) => {
                          if (!childActive) (e.currentTarget as HTMLElement).style.background = "transparent";
                        }}
                      >
                        <span style={{ color: childActive ? activeItemText : textMuted, flexShrink: 0 }}>{child.icon}</span>
                        <span>{child.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}

              {/* Collapsed: show children icons only */}
              {collapsed && (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                  {item.children?.map((child) => {
                    const childActive = isActive(child.href);
                    return (
                      <Link
                        key={child.label}
                        href={child.href}
                        title={child.label}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          width: 40,
                          height: 36,
                          borderRadius: 8,
                          background: childActive ? activeItemBg : "transparent",
                          color: childActive ? activeItemText : textMuted,
                          textDecoration: "none",
                          transition: "background 0.18s",
                        }}
                        onMouseEnter={(e) => {
                          if (!childActive) (e.currentTarget as HTMLElement).style.background = hoverBg;
                        }}
                        onMouseLeave={(e) => {
                          if (!childActive) (e.currentTarget as HTMLElement).style.background = "transparent";
                        }}
                      >
                        {child.icon}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* ── Settings footer ── */}
      <div style={{ padding: collapsed ? "12px 8px" : "12px 12px", borderTop: `1px solid ${border}` }}>
        <Link
          href="/superadmin/dashboard/settings"
          title={collapsed ? "Settings" : undefined}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: collapsed ? "10px 0" : "9px 12px",
            justifyContent: collapsed ? "center" : "flex-start",
            borderRadius: 10,
            color: textMuted,
            fontWeight: 400,
            fontSize: 14,
            textDecoration: "none",
            transition: "background 0.18s, color 0.18s",
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.background = hoverBg;
            (e.currentTarget as HTMLElement).style.color = textPrimary;
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.background = "transparent";
            (e.currentTarget as HTMLElement).style.color = textMuted;
          }}
        >
          <Settings size={18} />
          {!collapsed && <span>Settings</span>}
        </Link>

        {/* Expand button when collapsed */}
        {collapsed && (
          <button
            onClick={onToggle}
            title="Expand sidebar"
            style={{
              width: "100%",
              display: "flex",
              justifyContent: "center",
              marginTop: 8,
              padding: "8px 0",
              background: "none",
              border: "none",
              cursor: "pointer",
              color: textMuted,
              borderRadius: 8,
            }}
          >
            <ChevronRight size={16} />
          </button>
        )}
      </div>
    </aside>
  );
}
