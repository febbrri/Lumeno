"use client";

import React from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import type { PlanOption } from "@/components/ui/PlanTable";

type PlanSelectedProps = {
  selectedPlan: PlanOption | null;
  features?: Array<{ featureCode: string; featureName: string; value: boolean | number | string }>;
  isCurrentPlan?: boolean;
  loading?: boolean;
  error?: string | null;
};

export default function PlanSelected({ selectedPlan, features = [], isCurrentPlan, loading, error }: PlanSelectedProps) {
  return (
    <div>
      <h2 className="mb-4 text-xl font-bold text-foreground">
        Plan Terpilih untuk Tenant Ini
      </h2>

      <div className="rounded-xl border border-border bg-surface p-6 shadow-2xs">
        {!selectedPlan ? (
          <p className="text-sm text-muted">Belum ada plan yang dipilih.</p>
        ) : (
          <>
        <div className="flex items-center gap-3">
          <h3 className="text-xl font-bold text-foreground">
            {selectedPlan.name}
          </h3>
          <span className="rounded-md bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
            {isCurrentPlan ? 'Paket saat ini' : 'Pilihan belum disimpan'}
          </span>
        </div>

        <p className="mt-2 text-sm text-muted">
          Harga: Rp {selectedPlan.price.toLocaleString("id-ID")} / {selectedPlan.billingCycle === 'monthly' ? 'bulan' : selectedPlan.billingCycle === 'yearly' ? 'tahun' : selectedPlan.billingCycle}
          {selectedPlan.description ? ` | ${selectedPlan.description}` : ""}
        </p>

        <div className="my-5 border-t border-border" />

        <p className="mb-4 text-xs font-bold uppercase tracking-wider text-muted">
          FITUR TERMASUK
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3.5">
          {loading ? <p className="text-sm text-muted">Memuat fitur paket...</p> : error ? <p role="alert" className="text-sm text-danger">{error}</p> : features.length === 0 ? (
            <p className="text-sm text-muted">Detail fitur plan belum tersedia untuk pilihan ini.</p>
          ) : (
            features.map((feature) => (
              <div key={feature.featureCode} className="flex items-center gap-2.5 text-sm text-foreground">
                {feature.value === false ? <XCircle className="w-4 h-4 text-muted shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
                <span>{feature.featureName}: {feature.value === true ? 'Termasuk' : feature.value === false ? 'Tidak termasuk' : String(feature.value)}</span>
              </div>
            ))
          )}
        </div>
        </>
        )}
      </div>
    </div>
  );
}
