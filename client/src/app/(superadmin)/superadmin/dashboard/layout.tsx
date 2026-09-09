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

  
  if (!isMounted) {
    return (
      <div
        style={{
          minHeight: "100vh",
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

  return (
    <div
      className={`${isDark ? "dark" : ""} bg-background text-foreground transition-colors duration-300`}
      style={{
        display: "flex",
        minHeight: "100vh",
      }}
    >
      {}
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((v) => !v)}
      />

      {}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {}
        <TopBar isDark={isDark} onToggleDark={() => setIsDark((v) => !v)} />

        {}
        <main style={{ flex: 1, padding: "28px 32px", overflowY: "auto" }}>
          {children}
        </main>
      </div>
    </div>
  );
}
