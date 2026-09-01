"use client";

import React from 'react'

interface SubMenuProps {
   activeTab: TabValue;
   onTabChange: (tab: TabValue) => void;
}

type TabValue= "info" | "plan" | "pembayaran";

const tabs = [
    {
        label: 'Informasi Tenant',
        value: 'info',
    },
    {
        label: 'Plan & Subscription',
        value: 'plan',
    },
    {
        label: 'Pembayaran',
        value: 'pembayaran',
    }
] as const;

export default function SubMenu({ activeTab, onTabChange }: SubMenuProps) {

    return (
        <div className="w-full mb-6">
            <h1 className="mb-4 text-3xl font-semibold text-gray-900">Detail Tenant</h1>
            <p className='mt-2 text-sm text-slate-500'>Periksa informasi tenant, atur subscription, dan selesaikan pembayaran untuk mengaktifkan tenant.</p>

            <nav className="mt-6 flex gap-8 border-b border-gray-300">
                {tabs.map((tab) => (
                    <button
                        key={tab.value}
                        type="button"
                        onClick={() => onTabChange(tab.value)}
                        className={`whitespace-nowrap border-b-2 px-0 pb-3 text-sm font-medium transition-colors ${
                                activeTab === tab.value
                                    ? "border-blue-500 text-blue-500 font-semibold"
                                    : "border-transparent text-gray-600 hover:text-blue-500"
                            }`}
                       
                    >
                        {tab.label}
                    </button>
                ))}
            </nav>

        </div>  
    )
}