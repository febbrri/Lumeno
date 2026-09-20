"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { Bell, Sun, Moon, LogOut } from "lucide-react";
import { fetchApi } from "@/lib/api";


const PAGE_TITLES: Record<string, string> = {
  "/superadmin/dashboard": "Dashboard",
  "/superadmin/dashboard/tenant": "Tenant",
  "/superadmin/dashboard/admin-tenant": "Admin Tenant",
  "/superadmin/dashboard/settings": "Settings",
};


interface TopBarProps {
  isDark?: boolean;
  onToggleDark?: () => void;
}

export default function TopBar({ isDark, onToggleDark }: TopBarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const setUser = useAuthStore((state) => state.setUser);

  const pageTitle = PAGE_TITLES[pathname] ?? (pathname.startsWith('/superadmin/dashboard/tenant/') ? 'Detail Tenant' : 'Dashboard');

  const handleLogout = () => {
    logout();
    Cookies.remove("token");
    Cookies.remove("user");
    router.push("/login");
  };

  useEffect(() => {
    fetchApi("/profile")
      .then((response) => {
        if (response.data?.user) setUser(response.data.user);
      })
      .catch(() => {
        // fetchApi handles expired sessions; keep stored auth as fallback for transient errors.
      });
  }, [setUser]);

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-border bg-surface px-3 sm:px-7 gap-2 sm:gap-6">
      {/* ── Left: Page title ── */}
      <h1 className="text-sm sm:text-lg font-bold tracking-tight text-primary">
        {pageTitle}
      </h1>

      {/* ── Right: actions ── */}
      <div className="flex items-center gap-1 sm:gap-3">
        {/* Notification bell */}
        <button
          title="Notifications"
          className="relative hidden sm:flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-xl bg-surface-hover text-muted transition-colors hover:bg-border hover:text-foreground"
        >
          <Bell className="w-[18px] h-[18px]" />
          {/* Red dot */}
          <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-surface" />
        </button>

        {}
        <button
          onClick={onToggleDark}
          title={isDark ? "Switch to Light" : "Switch to Dark"}
          className="flex h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-border bg-primary/10 px-2.5 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
        >
          <Sun className="w-4 h-4" />
          <Moon className="w-3.5 h-3.5" />
        </button>

        {/* Divider */}
        <div className="hidden sm:block h-8 w-px bg-border" />

        {/* User info */}
        <div className="hidden sm:flex items-center gap-2.5">
          {/* Avatar */}
          <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-linear-to-br from-blue-600 to-blue-500 text-sm font-bold tracking-wide text-white shadow-xs">
            {user?.name ? user.name.charAt(0).toUpperCase() : "A"}
          </div>

          {/* Name + role */}
          <div className="leading-tight">
            <p className="text-sm font-semibold text-foreground">
              {user?.name ?? "Admin"}
            </p>
            <p className="text-xs text-muted">{user?.role ?? "Super Admin"}</p>
          </div>
        </div>

        {}
        <button
          onClick={handleLogout}
          title="Logout"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
        >
          <LogOut className="w-[18px] h-[18px]" />
        </button>
      </div>
    </header>
  );
}

