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
      {}
      <SubMenu />

      <div className="space-y-6">
        {}
        <div>
          <h2 className="text-xl font-bold text-foreground">
            Plan &amp; Subscription
          </h2>
          <p className="mt-1 text-sm text-muted">
            Kelola paket subscription yang tersedia untuk tenant Lumeno.
          </p>
        </div>

        {}
        <PlanTable
          selectedPlan={selectedPlan}
          onSelectPlan={setSelectedPlan}
        />

        {}
        <div className="mt-8">
          <PlanSelected selectedPlan={selectedPlan} />
        </div>

        {/* Footer Navigation */}
        <div className="mt-8 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <Link
              href="/superadmin/dashboard/tenant/detailTenant"
              className="rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
            >
              Kembali
            </Link>

            <Link
              href="/superadmin/dashboard/tenant/detailTenant/pembayaran"
              className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover inline-flex items-center gap-1.5"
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


