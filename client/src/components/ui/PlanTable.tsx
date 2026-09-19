"use client";

import React from "react";

export interface PlanOption {
  id: string;
  name: string;
  price: number;
  billingCycle: string;
  description: string | null;
}

type PlanTableProps = {
  plans: PlanOption[];
  selectedPlanId: string;
  onSelectPlan: (planId: string) => void;
  disabled?: boolean;
  currentPlanId?: string;
};

export default function PlanTable({ plans, selectedPlanId, onSelectPlan, disabled = false, currentPlanId }: PlanTableProps) {
  const formatPrice = (price: number, billingCycle: string) => {
    const suffix = billingCycle ? ` / ${billingCycle === 'monthly' ? 'bulan' : billingCycle === 'yearly' ? 'tahun' : billingCycle}` : "";
    return `Rp ${price.toLocaleString("id-ID")}${suffix}`;
  };

  return (
    <div className="w-full overflow-hidden rounded-xl border border-border bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-foreground border-collapse">
          <thead>
            <tr className="bg-background border-b border-border text-xs font-semibold text-muted">
              <th className="px-6 py-4 text-left">Paket</th>
              <th className="px-6 py-4 text-left">Harga</th>
              <th className="px-6 py-4 text-left">Billing</th>
              <th className="px-6 py-4 text-left">Deskripsi</th>
              <th className="px-6 py-4 text-center">Aksi</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border text-sm">
            {plans.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-muted">
                  Belum ada plan tersedia.
                </td>
              </tr>
            ) : (
              plans.map((plan) => (
                <tr
                  key={plan.id}
                  onClick={() => { if (!disabled) onSelectPlan(plan.id); }}
                  className={`cursor-pointer transition-colors ${
                    selectedPlanId === plan.id ? "bg-primary/10" : "hover:bg-surface-hover"
                  }`}
                >
                  <td className="px-6 py-4">
                    <label className="flex cursor-pointer items-center gap-3.5">
                      <input
                        type="radio"
                        disabled={disabled}
                        name="plan"
                        value={plan.id}
                        checked={selectedPlanId === plan.id}
                        onChange={() => onSelectPlan(plan.id)}
                        className="h-4 w-4 text-primary focus:ring-primary cursor-pointer"
                      />
                      <div>
                        <p className="font-semibold text-foreground">{plan.name}{currentPlanId === plan.id && <span className="ml-2 text-xs text-primary">Paket saat ini</span>}</p>
                        <p className="text-xs text-muted">{plan.id.substring(0, 8)}</p>
                      </div>
                    </label>
                  </td>
                  <td className="px-6 py-4 font-medium text-foreground">{formatPrice(plan.price, plan.billingCycle)}</td>
                  <td className="px-6 py-4 text-foreground">{plan.billingCycle === 'monthly' ? 'Bulanan' : plan.billingCycle === 'yearly' ? 'Tahunan' : plan.billingCycle}</td>
                  <td className="px-6 py-4 text-foreground">{plan.description || "-"}</td>
                  <td className="px-6 py-4 text-center">
                    <button
                      type="button"
                      disabled={disabled || selectedPlanId === plan.id}
                      onClick={(event) => { event.stopPropagation(); onSelectPlan(plan.id); }}
                      aria-label={`Pilih paket ${plan.name} ${plan.id.substring(0, 8)}`}
                      className="rounded-lg border border-primary/30 px-3 py-2 text-xs font-semibold text-primary hover:bg-primary/10 disabled:opacity-50"
                    >
                      {selectedPlanId === plan.id ? 'Terpilih' : 'Pilih Paket'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
