"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Building2,
  Layers,
  Flag,
  FileText,
  Settings,
  ChevronDown,
  Menu,
  ChevronRight,
  Sparkles,
} from "lucide-react";

interface NavChild {
  label: string;
  href: string;
  icon?: React.ReactNode;
}

interface NavItem {
  label: string;
  href?: string;
  icon: React.ReactNode;
  children?: NavChild[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/superadmin/dashboard",
    icon: <Home className="w-5 h-5" />,
  },
  {
    label: "Tenants",
    href: "/superadmin/dashboard/tenant",
    icon: <Building2 className="w-5 h-5" />,
  },
  {
    label: "Plans",
    icon: <Layers className="w-5 h-5" />,
    children: [
      {
        label: "Master Plans",
        href: "/superadmin/dashboard/plans",
        icon: <Layers className="w-4 h-4" />,
      },
      {
        label: "Plan Configuration",
        href: "/superadmin/dashboard/plans/configuration",
        icon: <Settings className="w-4 h-4" />,
      },
    ],
  },
  {
    label: "Feature Flags",
    icon: <Flag className="w-5 h-5" />,
    children: [
      {
        label: "Master Feature Flags",
        href: "/superadmin/dashboard/features",
        icon: <Flag className="w-4 h-4" />,
      },
      {
        label: "Plan Feature Mapping",
        href: "/superadmin/dashboard/feature-mapping",
        icon: <Sparkles className="w-4 h-4" />,
      },
    ],
  },
  {
    label: "Invoices & Billing",
    href: "/superadmin/dashboard/billing",
    icon: <FileText className="w-5 h-5" />,
  },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Plans: pathname?.startsWith("/superadmin/dashboard/plans") ?? false,
    "Feature Flags": pathname?.startsWith("/superadmin/dashboard/features") || pathname?.startsWith("/superadmin/dashboard/feature-mapping") || false,
  });

  useEffect(() => {
    if (pathname?.startsWith("/superadmin/dashboard/plans") || pathname?.startsWith("/superadmin/dashboard/features") || pathname?.startsWith("/superadmin/dashboard/feature-mapping")) {
      void Promise.resolve().then(() => {
        setOpenGroups((current) => ({
          ...current,
          Plans: current.Plans || pathname.startsWith("/superadmin/dashboard/plans"),
          "Feature Flags": current["Feature Flags"] || pathname.startsWith("/superadmin/dashboard/features") || pathname.startsWith("/superadmin/dashboard/feature-mapping"),
        }));
      });
    }
  }, [pathname]);

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const isActive = (href?: string) => {
    if (!href) return false;
    if (href === "/superadmin/dashboard") {
      return pathname === href;
    }
    if (href === "/superadmin/dashboard/plans") {
      return pathname === href;
    }
    if (href === "/superadmin/dashboard/plans/configuration") {
      return pathname === href || /^\/superadmin\/dashboard\/plans\/[^/]+\/configuration\/?$/.test(pathname ?? "");
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <aside
      className={`sticky top-0 z-40 flex h-screen flex-col overflow-hidden border-r transition-[width,min-width,background-color,border-color] duration-300 ease-in-out
        bg-surface border-border text-foreground
        ${collapsed ? "w-[68px] min-w-[68px]" : "w-[68px] min-w-[68px] md:w-64 md:min-w-[256px]"}
      `}
    >
      {/* HEADER LOGO */}
      <button
        onClick={onToggle}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className={`group flex min-h-18 w-full cursor-pointer items-center border-b transition-colors
          border-border hover:bg-surface-hover
          ${collapsed ? "justify-center py-4 px-0" : "justify-between py-4 px-5"}
        `}
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-primary-foreground font-black text-lg shadow-sm shrink-0">
            L
          </div>
          {!collapsed && (
            <span className="hidden text-lg font-bold tracking-tight text-foreground md:inline">
              Lumeno
            </span>
          )}
        </div>
        {!collapsed && (
          <span className="hidden items-center text-muted hover:text-foreground transition-colors md:flex">
            <Menu className="w-5 h-5" />
          </span>
        )}
      </button>

      {/* NAVIGATION ITEMS */}
      <nav className={`flex-1 overflow-y-auto space-y-1.5 scrollbar-thin ${collapsed ? "p-2 py-4" : "p-3.5"}`}>
        {NAV_ITEMS.map((item) => {
          if (item.href && !item.children) {
            const active = isActive(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-label={item.label}
                title={collapsed ? item.label : undefined}
                className={`group flex items-center gap-3 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer ${
                  collapsed ? "justify-center py-2.5 px-0" : "justify-start py-2.5 px-3.5"
                } ${
                  active
                    ? "bg-primary/10 text-primary font-semibold shadow-2xs"
                    : "text-muted hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                <span
                  className={`shrink-0 transition-colors ${
                    active ? "text-primary" : "text-muted group-hover:text-foreground"
                  }`}
                >
                  {item.icon}
                </span>
                {!collapsed && <span className="hidden md:inline">{item.label}</span>}
              </Link>
            );
          }

          // GROUP ACCORDION (Plans, Feature Flags)
          const open = openGroups[item.label] ?? false;
          const isGroupChildActive = item.children?.some((child) => isActive(child.href));

          return (
            <div key={item.label} className="space-y-1">
              <button
                onClick={() => !collapsed && toggleGroup(item.label)}
                title={collapsed ? item.label : undefined}
                className={`flex w-full items-center rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer ${
                  collapsed
                    ? "justify-center py-2.5 px-0"
                    : "justify-between py-2.5 px-3.5 hover:bg-surface-hover"
                } ${
                  isGroupChildActive
                    ? "text-primary font-semibold"
                    : "text-muted hover:text-foreground"
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className={`shrink-0 ${isGroupChildActive ? "text-primary" : "text-muted"}`}>
                    {item.icon}
                  </span>
                  {!collapsed && <span className="hidden md:inline">{item.label}</span>}
                </span>
                {!collapsed && (
                  <ChevronDown
                    className={`hidden md:block w-4 h-4 transition-transform duration-200 ${
                      open ? "rotate-180 text-foreground" : "rotate-0 text-muted"
                    }`}
                  />
                )}
              </button>

              {/* Children dropdown list */}
              {!collapsed && open && (
                <div className="hidden md:block pl-6 pr-1 space-y-1 mt-0.5">
                  {item.children?.map((child) => {
                    const childActive = isActive(child.href);
                    return (
                      <Link
                        key={child.label}
                        href={child.href}
                        className={`group flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                          childActive
                            ? "bg-primary/10 text-primary font-semibold"
                            : "text-muted hover:bg-surface-hover hover:text-foreground"
                        }`}
                      >
                        {child.icon && (
                          <span
                            className={`shrink-0 ${
                              childActive ? "text-primary" : "text-muted group-hover:text-foreground"
                            }`}
                          >
                            {child.icon}
                          </span>
                        )}
                        <span>{child.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}

              {/* Collapsed view popover/stack */}
              {collapsed && (
                <div className="flex flex-col items-center gap-1 mt-1">
                  {item.children?.map((child) => {
                    const childActive = isActive(child.href);
                    return (
                      <Link
                        key={child.label}
                        href={child.href}
                        title={child.label}
                        aria-label={child.label}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                          childActive
                            ? "bg-primary/10 text-primary"
                            : "text-muted hover:bg-surface-hover hover:text-foreground"
                        }`}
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

      {/* FOOTER: Settings & Collapse Toggle */}
      <div className={`border-t border-border ${collapsed ? "p-2 py-3" : "p-3.5"}`}>
        <Link
          href="/superadmin/dashboard"
          aria-label="Settings"
          title={collapsed ? "Settings" : undefined}
          className={`group flex items-center gap-3 rounded-xl text-sm font-medium text-muted hover:bg-surface-hover hover:text-foreground transition-colors ${
            collapsed ? "justify-center py-2.5 px-0" : "justify-start py-2.5 px-3.5"
          }`}
        >
          <Settings className="w-5 h-5 text-muted group-hover:text-foreground transition-colors" />
          {!collapsed && <span className="hidden md:inline">Settings</span>}
        </Link>

        {collapsed && (
          <button
            onClick={onToggle}
            title="Expand sidebar"
            className="mt-2 flex w-full cursor-pointer justify-center rounded-lg py-1.5 text-muted hover:bg-surface-hover hover:text-foreground transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
}
