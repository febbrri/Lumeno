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
      <h2 className="mb-4 text-xl font-bold text-slate-900">
        Plan Terpilih untuk Tenant Ini
      </h2>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex items-center gap-3">
          <h3 className="text-xl font-bold text-slate-900">
            {selectedPlan === "basic" && "Basic"}
            {selectedPlan === "pro" && "Pro"}
            {selectedPlan === "enterprise" && "Enterprise"}
          </h3>
          <span className="rounded-md bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-600">
            Active Plan
          </span>
        </div>

        <p className="mt-2 text-sm text-slate-500">
          {selectedPlan === "basic" && "Harga: Rp 0 / bulan | Kuota: Hingga 50 Murid"}
          {selectedPlan === "pro" && "Harga: Rp 500.000 / bulan | Kuota: Hingga 500 Murid"}
          {selectedPlan === "enterprise" && "Harga: Custom | Kuota: Unlimited"}
        </p>

        <div className="my-5 border-t border-slate-200" />

        <p className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-500">
          FITUR TERMASUK
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3.5">
          {selectedPlan === "basic" && (
            <>
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Fitur dasar LMS</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Manajemen Murid</span>
              </div>
            </>
          )}

          {selectedPlan === "pro" && (
            <>
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Semua fitur Basic</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Manajemen Nilai & Rapor</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Integrasi Ujian Online</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Portal Orang Tua</span>
              </div>
            </>
          )}

          {selectedPlan === "enterprise" && (
            <>
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Semua fitur Pro</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Kapasitas Unlimited</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Integrasi Sistem Khusus</span>
              </div>
              <div className="flex items-center gap-2.5 text-sm text-slate-800">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                <span>Dedicated Support 24/7</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
