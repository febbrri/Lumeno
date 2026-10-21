"use client";

import React, { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { LogOut, Menu, Moon, Sun } from "lucide-react";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import { fetchApi } from "@/lib/api";
import { formatRoleLabel, getInitials } from "@/lib/tenant-dashboard";

interface TopBarProps {
  isDark: boolean;
  onSetDark: (value: boolean) => void;
  onOpenMenu: () => void;
}

const PAGE_TITLES: Record<string, string> = {
  users: "Users",
  courses: "Courses",
  classes: "Enrollments & Classes",
  enrollments: "Enrollments & Classes",
  settings: "Settings",
};

export default function TopBar({ isDark, onSetDark, onOpenMenu }: TopBarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);

  const section = pathname.split("/")[3] ?? "";
  const pageTitle = PAGE_TITLES[section] ?? "Dashboard";

  useEffect(() => {
    fetchApi("/profile")
      .then((response) => {
        if (response.data?.user) setUser(response.data.user);
      })
      .catch(() => undefined);
  }, [setUser]);

  const handleLogout = () => {
    logout();
    Cookies.remove("token");
    Cookies.remove("user");
    router.push("/login");
  };

  const knob = "bg-lm-nav-toggle-knob shadow-sm";

  return (
    <div className="sticky top-0 z-20 bg-lm-bg py-4">
      <header className="flex h-16 items-center justify-between rounded-xl border border-lm-nav-border bg-lm-nav-surface pl-4 pr-3 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:pl-6 sm:pr-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open menu"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-lm-nav-icon transition-colors hover:bg-lm-nav-active-soft md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h1 className="truncate text-lg font-semibold text-lm-nav-brand">{pageTitle}</h1>
        </div>

        <div className="flex items-center">
          <div
            role="group"
            aria-label="Theme"
            className="flex h-8 items-center rounded-full border border-lm-nav-toggle-border bg-lm-nav-toggle-bg px-1"
          >
            <button
              type="button"
              onClick={() => onSetDark(false)}
              aria-label="Light mode"
              aria-pressed={!isDark}
              className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors ${
                isDark ? "" : knob
              }`}
            >
              <Sun className="h-3.5 w-3.5 text-lm-nav-sun" />
            </button>
            <button
              type="button"
              onClick={() => onSetDark(true)}
              aria-label="Dark mode"
              aria-pressed={isDark}
              className={`flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition-colors ${
                isDark ? knob : ""
              }`}
            >
              <Moon className="h-3.5 w-3.5 text-lm-nav-moon" />
            </button>
          </div>

          <div className="mx-4 hidden h-5 w-px bg-lm-nav-user-divider sm:block" />

          <div className="ml-3 flex items-center gap-3 sm:ml-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lm-nav-avatar text-xs font-bold text-white">
              {getInitials(user?.name)}
            </div>
            <div className="hidden leading-4 sm:block">
              <p className="text-xs font-semibold text-lm-nav-brand">{user?.name ?? "Admin"}</p>
              <p className="text-[11px] text-lm-nav-icon">{formatRoleLabel(user?.role)}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Logout"
            className="ml-2 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-lm-nav-icon transition-colors hover:bg-red-500/10 hover:text-red-500 sm:ml-4"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        </div>
      </header>
    </div>
  );
}
