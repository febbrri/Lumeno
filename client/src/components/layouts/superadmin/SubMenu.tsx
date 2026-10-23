"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const tabs = [
  {
    label: "Tenant Information",
    href: "/superadmin/dashboard/tenant/detailTenant",
  },
  {
    label: "Plan & Subscription",
    href: "/superadmin/dashboard/tenant/detailTenant/plan",
  },
  {
    label: "Custom Overrides",
    href: "/superadmin/dashboard/tenant/detailTenant/pembayaran",
  },
] as const;

export default function SubMenu({ blocked = false }: { blocked?: boolean }) {
  const pathname = usePathname();
  const tenantId = useSearchParams().get("tenantId");

  return (
    <div className="w-full mb-6">
      <h1 className="text-3xl font-extrabold text-foreground tracking-tight">Tenant Details</h1>
      <p className="mt-2 text-sm text-muted">
        Manage tenant information, plans, subscriptions, and feature overrides.
      </p>

      <nav className="mt-6 flex gap-8 overflow-x-auto border-b border-border">
        {tabs.map((tab) => {
          const normalizedPathname = pathname?.replace(/\/$/, "") || "";
          const normalizedHref = tab.href.replace(/\/$/, "");
          const isActive = normalizedPathname === normalizedHref;

          return (
            <Link
              key={tab.href}
              href={tenantId ? `${tab.href}?${new URLSearchParams({ tenantId })}` : tab.href}
              aria-disabled={blocked || !tenantId}
              onNavigate={(event) => { if (blocked || !tenantId) event.preventDefault(); }}
              className={`whitespace-nowrap border-b-2 px-0 pb-3 text-sm font-medium transition-colors ${
                isActive
                  ? "border-primary text-primary font-semibold"
                  : "border-transparent text-muted hover:text-primary"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
