"use client";

import React, { useState, useEffect } from "react";
import Sidebar from "@/components/layouts/superadmin/Sidebar";
import TopBar from "@/components/layouts/superadmin/TopBar";

export default function SuperadminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isMounted, setIsMounted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // Cegah hydration mismatch
  if (!isMounted) {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#f3f6fb",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 14,
          color: "#8898aa",
        }}
      >
        Memuat...
      </div>
    );
  }

  const pageBg = isDark ? "#060d18" : "#f3f6fb";

  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        background: pageBg,
        transition: "background 0.25s",
      }}
    >
      {/* ── Sidebar (kiri) ── */}
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((v) => !v)}
        isDark={isDark}
      />

      {/* ── Area kanan: TopBar + konten ── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {/* ── Top Bar ── */}
        <TopBar isDark={isDark} onToggleDark={() => setIsDark((v) => !v)} />

        {/* ── Main content ── */}
        <main style={{ flex: 1, padding: "28px 32px", overflowY: "auto" }}>
          {children}
        </main>
      </div>
    </div>
  );
}