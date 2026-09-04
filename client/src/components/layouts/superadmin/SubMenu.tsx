"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  {
    label: "Informasi Tenant",
    href: "/superadmin/dashboard/tenant/detailTenant",
  },
  {
    label: "Plan & Subscription",
    href: "/superadmin/dashboard/tenant/detailTenant/plan",
  },
  {
    label: "Pembayaran",
    href: "/superadmin/dashboard/tenant/detailTenant/pembayaran",
  },
] as const;

export default function SubMenu() {
  const pathname = usePathname();

  return (
    <div className="w-full mb-6">
      <h1 className="text-3xl font-extrabold text-[#131b2e] tracking-tight">Detail Tenant</h1>
      <p className="mt-2 text-sm text-slate-500">
        Periksa informasi tenant, atur subscription, dan selesaikan pembayaran untuk mengaktifkan tenant.
      </p>

      <nav className="mt-6 flex gap-8 border-b border-slate-200">
        {tabs.map((tab) => {
          const normalizedPathname = pathname?.replace(/\/$/, "") || "";
          const normalizedHref = tab.href.replace(/\/$/, "");
          const isActive = normalizedPathname === normalizedHref;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`whitespace-nowrap border-b-2 px-0 pb-3 text-sm font-medium transition-colors ${
                isActive
                  ? "border-blue-600 text-blue-600 font-semibold"
                  : "border-transparent text-slate-500 hover:text-blue-600"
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
