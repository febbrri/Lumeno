"use client";

type PlanValue = "basic" | "pro" | "enterprise";

type PlanSelectedProps = {
    selectedPlan: PlanValue;
    onSelectPlan: (plan: PlanValue) => void;
};

export default function Planselected({ selectedPlan, onSelectPlan }: PlanSelectedProps) {
    return (
        <div>
            <h2 className="mb-4 text-xl font-semibold text-slate-900">
                Plan Terpilih untuk Tenant Ini
            </h2>

            <div className="rounded-xl border border-slate-300 bg-white p-6">
                <div className="flex items-center gap-3">
                    <h3 className="text-xl font-semibold text-slate-900">
                        {selectedPlan === "basic" && "Basic"}
                        {selectedPlan === "pro" && "Pro"}
                        {selectedPlan === "enterprise" && "Enterprise"}
                    </h3>
                    <span className="rounded-md bg-blue-100 px-3 py-1 text-sm font-medium text-blue-600">
                        Active Plan
                    </span>
                </div>

                <p className="mt-2 text-sm text-slate-600">
                    {selectedPlan === "basic" && "Harga: Rp 0 / bulan | Kuota: Hingga 50 Murid"}
                    {selectedPlan === "pro" && "Harga: Rp 500.000 / bulan | Kuota: Hingga 500 Murid"}
                    {selectedPlan === "enterprise" && "Harga: Custom | Kuota: Unlimited"}
                </p>

                <div className="my-6 border-t border-slate-300" />

                <p className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Fitur Termasuk
                </p>

                <div className="grid grid-cols-2 gap-x-8 gap-y-4">
                    {selectedPlan === "basic" && (
                        <>
                            <p className="text-sm text-slate-700">
                                ✓ Fitur dasar LMS
                            </p>

                            <p className="text-sm text-slate-700">
                                ✓ Manajemen Murid
                            </p>
                        </>
                    )}

                    {selectedPlan === "pro" && (
                        <>
                            <p className="text-sm text-slate-700">
                                ✓ Semua fitur Basic
                            </p>

                            <p className="text-sm text-slate-700">
                                ✓ Manajemen Nilai & Rapor
                            </p>

                            <p className="text-sm text-slate-700">
                                ✓ Integrasi Ujian Online
                            </p>

                            <p className="text-sm text-slate-700">
                                ✓ Portal Orang Tua
                            </p>
                        </>
                    )}

                    {selectedPlan === "enterprise" && (
                        <>
                            <p className="text-sm text-slate-700">
                                ✓ Semua fitur Pro
                            </p>

                            <p className="text-sm text-slate-700">
                                ✓ Kapasitas Unlimited
                            </p>
                        </>
                    )}
                        
                    
                </div>
            </div>
        </div>
    );
}