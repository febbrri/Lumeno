"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { useParams, useRouter } from "next/navigation";
import Sidebar from "@/components/layouts/tenant/Sidebar";
import TopBar from "@/components/layouts/tenant/TopBar";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { useThemeStore } from "@/store/useThemeStore";

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

export default function TenantShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const params = useParams<{ tenantSlug: string }>();
  const isMounted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const user = useAuthStore((state) => state.user);
  const isDark = useThemeStore((state) => state.isDark);
  const setDark = useThemeStore((state) => state.setDark);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    return () => document.documentElement.classList.remove("dark");
  }, [isDark]);

  useEffect(() => {
    if (!isMounted || !user || user.role === "super_admin") return;
    if (!user.tenantSlug || user.tenantSlug !== params.tenantSlug) {
      router.replace(user.tenantSlug ? `/${user.tenantSlug}/dashboard` : "/login");
    }
  }, [isMounted, user, params.tenantSlug, router]);

  if (!isMounted) {
    return <div className="min-h-screen bg-lm-bg" />;
  }

  return (
    <div className="flex min-h-screen gap-4 bg-lm-bg px-3 text-lm-ink transition-colors duration-300 sm:px-4">
      <Sidebar
        tenantSlug={params.tenantSlug}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          isDark={isDark}
          onSetDark={setDark}
          onOpenMenu={() => setMenuOpen(true)}
        />
        <main className="min-w-0 flex-1 pb-6 pt-2">{children}</main>
      </div>
    </div>
  );
}
