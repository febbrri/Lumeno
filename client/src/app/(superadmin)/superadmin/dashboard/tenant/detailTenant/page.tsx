"use client";

import SubMenu from "@/components/layouts/superadmin/SubMenu";
import Card from "@/components/ui/Card";
import Image from "next/image";
import { useState } from "react";
import PlanTable from "@/components/ui/PlanTable";
import PlanSelected from "@/components/ui/PlanSelected";

type TabValue = "info" | "plan" | "pembayaran";
type PlanValue = "basic" | "pro" | "enterprise";

export default function DetailTenant() {
    const [activeTab, setActiveTab] = useState<TabValue>("info");
    const [selectedPlan, setSelectedPlan] = useState<PlanValue>("basic");

    return (
        <div className="flex w-full flex-col">
            <div className="w-full px-4 py-4">
                <SubMenu 
                activeTab={activeTab}
                onTabChange={setActiveTab}
                />
            </div>
            <div className="w-full px-3 py-4">
                {activeTab === "info" && (
                    <div className="space-y-6">
                    <Card title="Informasi Tenant">
                        <div className="grid grid-cols-[280px_1fr] gap-10 text-slate-900">
                            <div>
                                <p className="text-sm text-slate-700 p-1">Logo</p>
                                <div className="flex h-36 w-36 items-center justify-center rounded-lg border-2 border-slate-200 bg-white p-3">
                                <Image
                                src="/images/logo-asli.png"
                                alt="Logo Tenant"
                                width={120}
                                height={120}
                                className="h-full w-full object-contain"
                            /> 
                            </div>
                            </div>
                            <div className="flex flex-col gap-6">
                                <div className="flex flex-col gap-1">
                                <p className="text-sm text-slate-500">Nama Lembaga</p>
                                <p className="text-base text-slate-900">Neo One Academy</p>
                                </div>

                                <div className="flex flex-col gap-1">
                                <p className="text-sm text-slate-500    ">slug</p>
                                <p className="w-fit rounded-md bg-blue-50 px-2 py-1 text-sm text-slate-900">neo-one-academy</p>
                                </div>

                                <div className="flex flex-col gap-1">
                                <p className="text-sm text-slate-500">Deskripsi</p>
                                <p className="max-w-3xl text-base leading-6 text-slate-900">Sekolah Menengah Kejuruan yang berfokus pada pengembangan teknologi dan
                                inovasi pendidikan digital.</p>
                                </div>
                            </div>
                            </div>            
                    </Card>

                    <Card title="Akun Admin Perdana">
                        <div className="grid grid-cols-2 gap-8">
                            <div>
                                <p className="text-sm text-gray-500">
                                    Nama Lengkap</p>
                                <p className="mt-1 text-base text-gray-900">
                                    Shaka
                                </p>
                            </div>

                            <div>
                                <p className="text-sm text-gray-500">
                                    Email
                                </p>
                                <p className="mt-1 text-base text-gray-900">
                                    admin@smklumeno.sch.id
                                </p>
                            </div>

                            <div>
                                <p className="text-sm text-gray-500">
                                    Role
                                </p>
                                <span className="mt-1 inline-block rounded-md bg-blue-500 px-3 py-1 text-sm text-white">
                                    Admin Tenant
                                </span>
                            </div>
                        </div>
                    </Card>
                    <div className="mt-6 border-t border-slate-300 pt-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    className="rounded-lg border border-slate-400 px-5 py-2.5 text-sm font-medium text-blue-500 transition-colors hover:bg-blue-50">
                                    Kembali
                                </button>
                                <button
                                    type="button"
                                    className="rounded-lg bg-blue-500 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-600">
                                    Ubah Data
                                </button>
                            </div>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("plan")}
                                    className="rounded-lg bg-blue-500 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-600">
                                    Selanjutnya: Plan & Subscription →
                                </button>

                        </div>
                    </div>
                </div>
                )}
                {activeTab === "plan" && (
                    <div className="space-y-6">
                        <div>
                            <h2 className="text-2xl font-semibold text-slate-900">
                                Plan & Subscription
                            </h2>
                            <p className="mt-2 text-sm text-slate-500">
                                Kelola paket subscription yang tersedia untuk tenant Lumeno.
                            </p>
                        </div>
                        <PlanTable 
                            selectedPlan={selectedPlan}
                            onSelectPlan={setSelectedPlan}
                        />

                        <PlanSelected
                            selectedPlan={selectedPlan}
                            onSelectPlan={setSelectedPlan}
                        />
                    </div>
                )}
                {activeTab === "pembayaran" && (
                    <div>
                        pembayaran
                    </div>
                )}
            </div>
        </div>
    )
}

