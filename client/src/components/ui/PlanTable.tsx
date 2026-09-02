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
    <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-slate-900 border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="px-6 py-4 text-left">Paket</th>
              <th className="px-6 py-4 text-left">Harga</th>
              <th className="px-6 py-4 text-left">Kuota Murid</th>
              <th className="px-6 py-4 text-left">Tenant Aktif</th>
              <th className="px-6 py-4 text-center">Aksi</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 text-sm">
            {/* Basic Plan */}
            <tr
              onClick={() => onSelectPlan("basic")}
              className={`cursor-pointer transition-colors ${
                selectedPlan === "basic" ? "bg-blue-50/40" : "hover:bg-slate-50/70"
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
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <div>
                    <p className="font-semibold text-slate-900">Basic</p>
                    <p className="text-xs text-slate-500">Solusi awal</p>
                  </div>
                </label>
              </td>
              <td className="px-6 py-4 font-medium text-slate-700">Rp 0</td>
              <td className="px-6 py-4 text-slate-700">50</td>
              <td className="px-6 py-4 text-slate-700">45</td>
              <td className="px-6 py-4 text-center">
                <button
                  type="button"
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors inline-flex items-center justify-center"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </td>
            </tr>

            {/* Pro Plan */}
            <tr
              onClick={() => onSelectPlan("pro")}
              className={`cursor-pointer transition-colors ${
                selectedPlan === "pro" ? "bg-blue-50/40" : "hover:bg-slate-50/70"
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
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <div>
                    <p className="font-semibold text-slate-900">Pro</p>
                    <p className="text-xs text-slate-500">Fitur lengkap</p>
                  </div>
                </label>
              </td>
              <td className="px-6 py-4 font-medium text-slate-700">Rp 500.000</td>
              <td className="px-6 py-4 text-slate-700">500</td>
              <td className="px-6 py-4 text-slate-700">80</td>
              <td className="px-6 py-4 text-center">
                <button
                  type="button"
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors inline-flex items-center justify-center"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </td>
            </tr>

            {/* Enterprise Plan */}
            <tr
              onClick={() => onSelectPlan("enterprise")}
              className={`cursor-pointer transition-colors ${
                selectedPlan === "enterprise" ? "bg-blue-50/40" : "hover:bg-slate-50/70"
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
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <div>
                    <p className="font-semibold text-slate-900">Enterprise</p>
                    <p className="text-xs text-slate-500">Kapasitas maksimal</p>
                  </div>
                </label>
              </td>
              <td className="px-6 py-4 font-medium text-slate-700">Custom</td>
              <td className="px-6 py-4 text-slate-700">Unlimited</td>
              <td className="px-6 py-4 text-slate-700">3</td>
              <td className="px-6 py-4 text-center">
                <button
                  type="button"
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors inline-flex items-center justify-center"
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