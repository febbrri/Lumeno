"use client";

import React, { useState } from "react";
import Link from "next/link";
import SubMenu from "@/components/layouts/superadmin/SubMenu";
import PlanTable from "@/components/ui/PlanTable";
import PlanSelected from "@/components/ui/PlanSelected";

type PlanValue = "basic" | "pro" | "enterprise";

export default function PlanAndSubscriptionPage() {
  const [selectedPlan, setSelectedPlan] = useState<PlanValue>("pro");

  return (
    <div className="flex w-full flex-col">
      {/* SubMenu Navigation */}
      <SubMenu />

      <div className="space-y-6">
        {/* Section Header */}
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Plan & Subscription
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Kelola paket subscription yang tersedia untuk tenant Lumeno.
          </p>
        </div>

        {/* Plan Table */}
        <PlanTable
          selectedPlan={selectedPlan}
          onSelectPlan={setSelectedPlan}
        />

        {/* Selected Plan Details */}
        <div className="mt-8">
          <PlanSelected selectedPlan={selectedPlan} />
        </div>

        {/* Footer Navigation */}
        <div className="mt-8 border-t border-slate-200 pt-5">
          <div className="flex items-center justify-between">
            <Link
              href="/superadmin/dashboard/tenant/detailTenant"
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Kembali
            </Link>

            <Link
              href="/superadmin/dashboard/tenant/detailTenant/pembayaran"
              className="rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 inline-flex items-center gap-1.5"
            >
              <span>Selanjutnya</span>
              <span>→</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
