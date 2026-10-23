"use client";

import React, { useState, useSyncExternalStore } from "react";
import Sidebar from "@/components/layouts/superadmin/Sidebar";
import TopBar from "@/components/layouts/superadmin/TopBar";

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

export default function SuperadminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isMounted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(false);

  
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
        Loading...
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
        <main className="min-w-0 flex-1 overflow-x-hidden p-4 sm:px-8 sm:py-7">
          {children}
        </main>
      </div>
    </div>
  );
}
