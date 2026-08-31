"use client";

import Link from 'next/link';
import React from 'react'

export default function SubMenu() {
    return (
        <div className="p-5 fixed ">
            <h1 className="mb-4 text-3xl font-semibold text-gray-900">Detail Tenant</h1>
            <p className='text-slate-500 text-sm'>Periksa informasi tenant, atur subscription, dan selesaikan pembayaran untuk mengaktifkan tenant.</p>

            <nav className="flex space-x-4 mt-5 mb-5">
                <Link href="/superadmin/dashboard/tenant/detailTenant" className='text-gray-700 hover:text-gray-900 hover:font-medium active:border-b-3 active:border-blue-500 border-transparent active:text-blue-500'
                >Informasi tenant</Link>
                <Link href="/superadmin/dashboard/tenant/detailTenant" className='text-gray-700 hover:text-gray-900 hover:font-medium active:border-b-3 active:border-blue-500 border-transparent active:text-blue-500'
                >Plan & Subscription</Link>
                <Link href="/superadmin/dashboard/tenant/detailTenant" className='text-gray-700 hover:text-gray-900 hover:font-medium active:border-b-3 active:border-blue-500 border-transparent active:text-blue-500'
                >Pembayaran</Link>
            </nav>

        </div>
    )
}