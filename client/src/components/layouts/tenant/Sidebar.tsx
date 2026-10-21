"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ChevronDown, Layers, LayoutDashboard, Settings, UserPlus, Users } from "lucide-react";
import { GroupsIcon } from "@/components/tenant/DashboardWidgets";

interface SidebarProps {
  tenantSlug: string;
  open: boolean;
  onClose: () => void;
}

type SidebarMode = "drawer" | "rail" | "full";

const MD_QUERY = "(min-width: 768px)";
const LG_QUERY = "(min-width: 1024px)";

function subscribeViewport(callback: () => void) {
  const queries = [window.matchMedia(MD_QUERY), window.matchMedia(LG_QUERY)];
  queries.forEach((query) => query.addEventListener("change", callback));
  return () => queries.forEach((query) => query.removeEventListener("change", callback));
}

function getViewportMode(): SidebarMode {
  if (window.matchMedia(LG_QUERY).matches) return "full";
  if (window.matchMedia(MD_QUERY).matches) return "rail";
  return "drawer";
}

function getServerMode(): SidebarMode {
  return "full";
}

const GROUP_ITEMS = [
  { label: "Group Classes", path: "classes" },
  { label: "Individual Enrollments", path: "enrollments" },
] as const;

export default function Sidebar({ tenantSlug, open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const mode = useSidebarMode();
  const rail = mode === "rail";
  const drawer = mode === "drawer";
  const base = `/${tenantSlug}/dashboard`;
  const [groupOpen, setGroupOpen] = useState(true);

  const isExact = (href: string) => pathname === href || pathname === `${href}/`;
  const isWithin = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const dashboardActive = isExact(base);
  const usersActive = isWithin(`${base}/users`);
  const coursesActive = isWithin(`${base}/courses`);
  const settingsActive = isWithin(`${base}/settings`);
  const groupActive = GROUP_ITEMS.some((item) => isWithin(`${base}/${item.path}`));

  const linkClass = (active: boolean) =>
    rail
      ? `flex h-11 w-11 items-center justify-center rounded-lg transition-colors ${
          active ? "bg-lm-nav-rail-active" : "hover:bg-lm-nav-active-soft"
        }`
      : `flex h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-medium transition-colors ${
          active ? "bg-lm-nav-active-soft text-lm-nav-accent" : "text-lm-nav-text hover:bg-lm-nav-active-soft"
        }`;

  const iconClass = (active: boolean) =>
    `h-5 w-5 shrink-0 ${active ? (rail ? "text-lm-nav-accent-strong" : "text-lm-nav-accent") : "text-lm-nav-icon"}`;

  const renderLink = (href: string, label: string, active: boolean, icon: React.ReactNode) => (
    <Link
      href={href}
      onClick={onClose}
      title={rail ? label : undefined}
      aria-label={rail ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={linkClass(active)}
    >
      {icon}
      {!rail && <span>{label}</span>}
    </Link>
  );

  const placement = drawer
    ? `fixed inset-y-3 left-3 z-50 w-64 transition-transform duration-200 ${
        open ? "translate-x-0" : "-translate-x-[120%]"
      }`
    : `sticky top-0 h-screen shrink-0 self-start py-4 ${rail ? "w-[72px]" : "w-64"}`;

  return (
    <>
      {drawer && (
        <div
          onClick={onClose}
          aria-hidden="true"
          className={`fixed inset-0 z-40 bg-black/40 transition-opacity ${
            open ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        />
      )}

      <div className={`${placement} ${drawer ? "" : "z-30"}`}>
        <aside className="flex h-full flex-col overflow-hidden rounded-2xl border border-lm-nav-border bg-lm-nav-surface shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
          <div
            className={`flex h-16 shrink-0 items-center border-b border-lm-nav-divider ${
              rail ? "justify-center" : "gap-3 px-5"
            }`}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-lm-nav-logo text-sm font-bold text-white">
              L
            </div>
            {!rail && <span className="text-base font-semibold text-lm-nav-brand">Lumeno</span>}
          </div>

          <nav
            className={`flex-1 overflow-y-auto py-4 ${
              rail ? "flex flex-col items-center gap-2.5 px-3" : "space-y-1.5 px-3"
            }`}
          >
            {renderLink(base, "Dashboard", dashboardActive, <LayoutDashboard className={iconClass(dashboardActive)} />)}
            {renderLink(`${base}/users`, "Users", usersActive, <Users className={iconClass(usersActive)} />)}
            {renderLink(`${base}/courses`, "Courses", coursesActive, <BookOpen className={iconClass(coursesActive)} />)}

            {rail ? (
              renderLink(`${base}/classes`, "Enrollments & Classes", groupActive, <Layers className={iconClass(groupActive)} />)
            ) : (
              <div>
                <button
                  type="button"
                  onClick={() => setGroupOpen((value) => !value)}
                  aria-expanded={groupOpen}
                  className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium text-lm-nav-text transition-colors hover:bg-lm-nav-active-soft"
                >
                  <Layers className="h-5 w-5 shrink-0 text-lm-nav-icon" />
                  <span className="flex-1">Enrollments &amp; Classes</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                      groupOpen ? "rotate-180 text-lm-nav-accent-strong" : "rotate-0 text-lm-nav-icon"
                    }`}
                  />
                </button>

                {groupOpen && (
                  <div className="mb-0.5 ml-7 mr-1 mt-2 space-y-1">
                    {GROUP_ITEMS.map((item) => {
                      const href = `${base}/${item.path}`;
                      const active = isWithin(href);
                      const Icon = item.path === "classes" ? GroupsIcon : UserPlus;
                      return (
                        <Link
                          key={item.path}
                          href={href}
                          onClick={onClose}
                          aria-current={active ? "page" : undefined}
                          className={`flex h-8 items-center gap-2.5 rounded-lg px-3 text-xs transition-colors ${
                            active
                              ? "bg-lm-nav-active-soft font-semibold text-lm-nav-accent"
                              : "font-medium text-lm-nav-text hover:bg-lm-nav-active-soft"
                          }`}
                        >
                          <Icon
                            className={`h-[18px] w-[18px] shrink-0 ${active ? "text-lm-nav-accent" : "text-lm-nav-icon"}`}
                          />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </nav>

          <div className={`shrink-0 border-t border-lm-nav-divider px-3 py-3 ${rail ? "flex justify-center" : ""}`}>
            {renderLink(`${base}/settings`, "Settings", settingsActive, <Settings className={iconClass(settingsActive)} />)}
          </div>
        </aside>
      </div>
    </>
  );
}

function useSidebarMode(): SidebarMode {
  return useSyncExternalStore(subscribeViewport, getViewportMode, getServerMode);
}
