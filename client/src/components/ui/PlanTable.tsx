"use client";

import { useState } from "react";

type PlanTableProps = {
    selectedPlan: PlanValue;
    onSelectPlan: (plan: PlanValue) => void;
};

type PlanValue = "basic" | "pro" | "enterprise";

export default function PlanTable({ selectedPlan, onSelectPlan }: PlanTableProps) {

    return (
        <div>
             <div className="w-full overflow-hidden rounded-xl border border-slate-300">
            <table className="w-full bg-white text-slate-900">
                <thead>
                    <tr className="bg-slate-50">
                        <th className="px-6 py-4 text-left text-sm font-semibold text-slate-600">
                            Paket
                        </th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-slate-600">
                            Harga
                        </th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-slate-600">
                            Kuota Murid
                        </th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-slate-600">
                            Tenant Aktif
                        </th>
                        <th className="px-6 py-4 text-left text-sm font-semibold text-slate-600">
                            Aksi
                        </th>
                    </tr>
                </thead>

                <tbody>
                    <tr className="border-t border-slate-300">
                        <td className="px-6 py-4">
                            <label className="flex cursor-pointer items-center gap-3">
                            <input 
                            type="radio"
                            name="plan"
                            value="basic"
                            checked={selectedPlan === "basic"}
                            onChange={() => onSelectPlan("basic")}
                            />

                            <div>
                                <p className="font-semibold text-slate-900">Basic</p>
                                <p className="text-sm text-slate-500">Solusi Awal</p>
                            </div> 
                            </label>
                        </td>
                        <td className="px-6 py-4">
                            Rp 0
                        </td>
                        <td className="px-6 py-4">
                            50
                        </td>
                        <td className="px-6 py-4">
                            45
                        </td>
                        <td className="px-6 py-4">
                            ⋮
                        </td>
                    </tr>
                    <tr className="border-t border-slate-300">
                         <td className="px-6 py-4">
                            <label className="flex cursor-pointer items-center gap-3">
                                <input
                                    type="radio"
                                    name="plan"
                                    value="pro"
                                    checked={selectedPlan === "pro"}
                                    onChange={() => onSelectPlan("pro")}
                                />

                                <div>
                                    <p className="font-semibold text-slate-900">
                                        Pro
                                    </p>

                                    <p className="text-sm text-slate-500">
                                        Fitur lengkap
                                    </p>
                                </div>
                            </label>
                        </td>
                        <td className="px-6 py-4">
                            Rp 500.000
                        </td>
                        <td className="px-6 py-4">
                            500
                        </td>
                        <td className="px-6 py-4">
                            80
                        </td>
                        <td className="px-6 py-4">
                            ⋮
                        </td>
                    </tr>
                    <tr className="border-t border-slate-300">
                         <td className="px-6 py-4">
                            <label className="flex cursor-pointer items-center gap-3">
                                <input
                                    type="radio"
                                    name="plan"
                                    value="enterprise"
                                    checked={selectedPlan === "enterprise"}
                                    onChange={() => onSelectPlan("enterprise")}
                                />

                                <div>
                                    <p className="font-semibold text-slate-900">
                                        Enterprise
                                    </p>

                                    <p className="text-sm text-slate-500">
                                        Kapasitas maksimal
                                    </p>
                                </div>
                            </label>
                        </td>
                        <td className="px-6 py-4">
                            Custom
                        </td>
                        <td className="px-6 py-4">
                            Unlimited
                        </td>
                        <td className="px-6 py-4">
                            3
                        </td>
                        <td className="px-6 py-4">
                            ⋮
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
        </div>
    );
}