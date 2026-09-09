"use client";

import React from "react";
import { CheckCircle2 } from "lucide-react";

type PlanValue = "basic" | "pro" | "enterprise";

type PlanSelectedProps = {
  selectedPlan: PlanValue;
};

export default function PlanSelected({ selectedPlan }: PlanSelectedProps) {
  return (
    <div>
      <h2 className="mb-4 text-xl font-bold text-foreground">
        Plan Terpilih untuk Tenant Ini
      </h2>

      <div className="rounded-xl border border-border bg-surface p-6 shadow-2xs">
        <div className="flex items-center gap-3">
          <h3 className="text-xl font-bold text-foreground">
            {selectedPlan === "basic" && "Basic"}
            {selectedPlan === "pro" && "Pro"}
            {selectedPlan === "enterprise" && "Enterprise"}
          </h3>
          <span className="rounded-md bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
            Active Plan
          </span>
        </div>

        <p className="mt-2 text-sm text-muted">
          {selectedPlan === "basic" && "Harga: Rp 0 / bulan | Kuota: Hingga 50 Murid"}
          {selectedPlan === "pro" && "Harga: Rp 500.000 / bulan | Kuota: Hingga 500 Murid"}
          {selectedPlan === "enterprise" && "Harga: Custom | Kuota: Unlimited"}
        </p>

        <div className="my-5 border-t border-border" />

        <p className="mb-4 text-xs font-bold uppercase tracking-wider text-muted">
          FITUR TERMASUK
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3.5">
          {selectedPlan === "basic" && (
            <>
              <div className="flex items-center gap-2.5 text-sm text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span>Fitur dasar LMS</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span>Manajemen Murid</span>
              </div>
            </>
          )}

          {selectedPlan === "pro" && (
            <>
              <div className="flex items-center gap-2.5 text-sm text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span>Semua fitur Basic</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span>Manajemen Nilai &amp; Rapor</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span>Integrasi Ujian Online</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span>Portal Orang Tua</span>
              </div>
            </>
          )}

          {selectedPlan === "enterprise" && (
            <>
              <div className="flex items-center gap-2.5 text-sm text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span>Semua fitur Pro</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span>Kapasitas Unlimited</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span>Integrasi Sistem Khusus</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-foreground">
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                <span>Dedicated Support 24/7</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
