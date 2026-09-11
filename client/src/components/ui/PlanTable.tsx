"use client";

import React from "react";
import { MoreVertical } from "lucide-react";

type PlanValue = "basic" | "pro" | "enterprise";

type PlanTableProps = {
  selectedPlan: PlanValue;
  onSelectPlan: (plan: PlanValue) => void;
};

export default function PlanTable({ selectedPlan, onSelectPlan }: PlanTableProps) {
  return (
    <div className="w-full overflow-hidden rounded-xl border border-border bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-foreground border-collapse">
          <thead>
            <tr className="bg-background border-b border-border text-xs font-semibold text-muted">
              <th className="px-6 py-4 text-left">Paket</th>
              <th className="px-6 py-4 text-left">Harga</th>
              <th className="px-6 py-4 text-left">Kuota Murid</th>
              <th className="px-6 py-4 text-left">Tenant Aktif</th>
              <th className="px-6 py-4 text-center">Aksi</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border text-sm">
            {/* Basic Plan */}
            <tr
              onClick={() => onSelectPlan("basic")}
              className={`cursor-pointer transition-colors ${
                selectedPlan === "basic" ? "bg-primary/10" : "hover:bg-surface-hover"
              }`}
            >
              <td className="px-6 py-4">
                <label className="flex cursor-pointer items-center gap-3.5">
                  <input
                    type="radio"
                    name="plan"
                    value="basic"
                    checked={selectedPlan === "basic"}
                    onChange={() => onSelectPlan("basic")}
                    className="h-4 w-4 text-primary focus:ring-primary cursor-pointer"
                  />
                  <div>
                    <p className="font-semibold text-foreground">Basic</p>
                    <p className="text-xs text-muted">Solusi awal</p>
                  </div>
                </label>
              </td>
              <td className="px-6 py-4 font-medium text-foreground">Rp 0</td>
              <td className="px-6 py-4 text-foreground">50</td>
              <td className="px-6 py-4 text-foreground">45</td>
              <td className="px-6 py-4 text-center">
                <button
                  type="button"
                  className="p-1 rounded-md text-muted hover:text-foreground hover:bg-surface-hover transition-colors inline-flex items-center justify-center"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </td>
            </tr>

            {}
            <tr
              onClick={() => onSelectPlan("pro")}
              className={`cursor-pointer transition-colors ${
                selectedPlan === "pro" ? "bg-primary/10" : "hover:bg-surface-hover"
              }`}
            >
              <td className="px-6 py-4">
                <label className="flex cursor-pointer items-center gap-3.5">
                  <input
                    type="radio"
                    name="plan"
                    value="pro"
                    checked={selectedPlan === "pro"}
                    onChange={() => onSelectPlan("pro")}
                    className="h-4 w-4 text-primary focus:ring-primary cursor-pointer"
                  />
                  <div>
                    <p className="font-semibold text-foreground">Pro</p>
                    <p className="text-xs text-muted">Fitur lengkap</p>
                  </div>
                </label>
              </td>
              <td className="px-6 py-4 font-medium text-foreground">Rp 500.000</td>
              <td className="px-6 py-4 text-foreground">500</td>
              <td className="px-6 py-4 text-foreground">80</td>
              <td className="px-6 py-4 text-center">
                <button
                  type="button"
                  className="p-1 rounded-md text-muted hover:text-foreground hover:bg-surface-hover transition-colors inline-flex items-center justify-center"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </td>
            </tr>

            {}
            <tr
              onClick={() => onSelectPlan("enterprise")}
              className={`cursor-pointer transition-colors ${
                selectedPlan === "enterprise" ? "bg-primary/10" : "hover:bg-surface-hover"
              }`}
            >
              <td className="px-6 py-4">
                <label className="flex cursor-pointer items-center gap-3.5">
                  <input
                    type="radio"
                    name="plan"
                    value="enterprise"
                    checked={selectedPlan === "enterprise"}
                    onChange={() => onSelectPlan("enterprise")}
                    className="h-4 w-4 text-primary focus:ring-primary cursor-pointer"
                  />
                  <div>
                    <p className="font-semibold text-foreground">Enterprise</p>
                    <p className="text-xs text-muted">Kapasitas maksimal</p>
                  </div>
                </label>
              </td>
              <td className="px-6 py-4 font-medium text-foreground">Custom</td>
              <td className="px-6 py-4 text-foreground">Unlimited</td>
              <td className="px-6 py-4 text-foreground">3</td>
              <td className="px-6 py-4 text-center">
                <button
                  type="button"
                  className="p-1 rounded-md text-muted hover:text-foreground hover:bg-surface-hover transition-colors inline-flex items-center justify-center"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
