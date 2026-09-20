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


const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/superadmin/dashboard",
    icon: <LayoutDashboard className="w-[18px] h-[18px]" />,
  },
  {
    label: "Manajemen",
    icon: <Users className="w-[18px] h-[18px]" />,
    children: [
      {
        label: "Tenant",
        href: "/superadmin/dashboard/tenant",
        icon: <Building2 className="w-[18px] h-[18px]" />,
      },
      {
        label: "Admin Tenant",
        href: "/superadmin/dashboard/admin-tenant",
        icon: <ShieldCheck className="w-[18px] h-[18px]" />,
      },
    ],
  },
];


// ── Props ─────────────────────────────────────────────────────────────────────
interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Manajemen: true,
  });

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const isActive = (href: string) => {
    if (href === "/superadmin/dashboard") {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <aside
      className={`sticky top-0 z-40 flex h-screen flex-col overflow-hidden border-r border-border bg-surface transition-[width,min-width,colors] duration-300 ease-in-out ${collapsed ? "w-[68px] min-w-[68px]" : "w-[68px] min-w-[68px] md:w-60 md:min-w-[240px]"
        } `}
    >
      <button
        onClick={onToggle}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        className={`group flex min-h-16 w-full cursor-pointer items-center border-b border-border bg-transparent transition-colors hover:bg-surface-hover ${collapsed ? "justify-center py-5 px-0" : "justify-between py-5 px-5"
          }`}
      >
        <div className="flex items-center gap-2.5">
          <Image src={logo} alt="Lumeno" width={28} height={28} />
          {!collapsed && (
            <span className="hidden text-lg font-bold tracking-tight text-foreground md:inline">
              Lumeno
            </span>
          )}
        </div>
        {!collapsed && (
          <span className="hidden items-center text-muted transition-colors group-hover:text-foreground md:flex">
            <Menu className="w-5 h-5" />
          </span>
        )}
      </button>

      <nav
        className={`flex-1 overflow-y-auto space-y-1 ${collapsed ? "p-2 py-3" : "p-3"
          }`}
      >
        {NAV_ITEMS.map((item) => {
          if (item.href) {
            
            const active = isActive(item.href);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-label={item.label}
                title={collapsed ? item.label : undefined}
                className={`group flex items-center gap-2.5 rounded-xl text-sm transition-colors ${collapsed
                  ? "justify-center py-2.5 px-0"
                  : "justify-start py-2.5 px-3"
                  } ${active
                    ? "bg-primary/10 font-semibold text-primary"
                    : "font-normal text-muted hover:bg-surface-hover hover:text-foreground"
                  }`}
              >
                <span
                  className={`shrink-0 transition-colors ${active
                    ? "text-primary"
                    : "text-muted group-hover:text-foreground"
                    }`}
                >
                  {item.icon}
                </span>
                {!collapsed && <span className="hidden md:inline">{item.label}</span>}
              </Link>
            );
          }

          
          const open = openGroups[item.label] ?? true;
          return (
            <div key={item.label} className="space-y-1">
              <button
                onClick={() => !collapsed && toggleGroup(item.label)}
                title={collapsed ? item.label : undefined}
                className={`flex w-full items-center rounded-xl text-xs font-semibold uppercase tracking-wider text-muted transition-colors ${collapsed
                  ? "justify-center py-2.5 px-0 cursor-default"
                  : "justify-between py-2 px-3 cursor-pointer hover:bg-surface-hover hover:text-foreground"
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="hidden md:inline">{item.label}</span>}
                </span>
                {!collapsed && (
                  <ChevronDown
                    className={`hidden md:block w-3.5 h-3.5 transition-transform duration-200 ${open ? "rotate-180" : "rotate-0"
                      }`}
                  />
                )}
              </button>

              {!collapsed && open && (
                <div className="hidden md:block pl-3 space-y-0.5">
                  {item.children?.map((child) => {
                    const childActive = isActive(child.href);
                    return (
                      <Link
                        key={child.label}
                        href={child.href}
                        className={`group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${childActive
                          ? "bg-primary/10 font-semibold text-primary"
                          : "font-normal text-muted hover:bg-surface-hover hover:text-foreground"
                          }`}
                      >
                        <span
                          className={`shrink-0 transition-colors ${childActive
                            ? "text-primary"
                            : "text-muted group-hover:text-foreground"
                            }`}
                        >
                          {child.icon}
                        </span>
                        <span>{child.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}

              {(
                <div className={`${collapsed ? 'flex' : 'flex md:hidden'} flex-col items-center gap-1 mt-1`}>
                  {item.children?.map((child) => {
                    const childActive = isActive(child.href);
                    return (
                      <Link
                        key={child.label}
                        href={child.href}
                        title={child.label}
                        aria-label={child.label}
                        className={`flex h-9 w-10 items-center justify-center rounded-lg transition-colors ${childActive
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

      <div
        className={`border-t border-border ${collapsed ? "p-2 py-3" : "p-3"
          }`}
      >
        <Link
          href="/superadmin/dashboard/settings"
          aria-label="Settings"
          title={collapsed ? "Settings" : undefined}
          className={`group flex items-center gap-2.5 rounded-xl text-sm font-normal text-muted transition-colors hover:bg-surface-hover hover:text-foreground ${collapsed
            ? "justify-center py-2.5 px-0"
            : "justify-start py-2.5 px-3"
            }`}
        >
          <Settings className="w-[18px] h-[18px] text-muted transition-colors group-hover:text-foreground" />
          {!collapsed && <span className="hidden md:inline">Settings</span>}
        </Link>

        {collapsed && (
          <button
            onClick={onToggle}
            title="Expand sidebar"
            className="mt-2 flex w-full cursor-pointer justify-center rounded-lg py-2 text-muted transition-colors hover:bg-surface-hover hover:text-foreground"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
}

