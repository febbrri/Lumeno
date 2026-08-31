"use client";

import React, { useState, useEffect } from 'react';
import { useAuthStore } from '@/features/auth/store/useAuthStore';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';
import StatisticCard from '@/components/ui/StatisticCard';
import { Building2, Banknote } from 'lucide-react';
import TableActivity from '@/components/ui/TableActivity';

export default function SuperadminDashboardPage() {
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false); // 👈 1. State buat ngecek mount
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const { user, logout } = useAuthStore();

  // 👈 2. Pastikan komponen cuma render data setelah di client (browser)
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const handleLogout = () => {
    logout();
    Cookies.remove('token');
    router.push('/login');
  };

  // 👈 3. Selama belum mounted di browser, jangan render apa-apa / kasih loading skeleton
  if (!isMounted) {
    return <div className="p-8 text-slate-500">Memuat halaman...</div>;
  }

  return (
    <div className="flex min-h-screen">
      <main className="flex-1 flex flex-col">

        {/* header */}
        <h1 className="text-4xl font-bold text-slate-800 mb-1">Super Admin Dashboard</h1>
        <p className="text-slate-500 text-smS">Pantau performa dan aktivitas platform Lumeno secara keseluruhan.</p>

        {/* card statistic */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-6">
          <div className="mt-6">
            <StatisticCard
              title="TOTAL TENANT AKTIF"
              value="1,248"
              icon={<Building2 className="w-5 h-5 text-[#0058BD]" />}
              iconBgColor="bg-blue-50"
              iconTextColor="text-[#131b2e]"
            />
          </div>

          <div className="mt-6">
            <StatisticCard
              title="TOTAL PENDAPATAN (MRR)"
              value="Rp 3M"
              icon={<Banknote className="w-5 h-5 text-[#166534]" />}
              iconBgColor="bg-blue-50"
              iconTextColor="text-[#131b2e]"
            />
          </div>

          <div className="mt-6">
            <StatisticCard
              title="TOTAL PENGGUNA"
              value="15.234"
              icon={<Building2 className="w-5 h-5 text-[#0058BD]" />}
              iconBgColor="bg-blue-50"
              iconTextColor="text-[#131b2e]"
            />
          </div>
        </div>

        {/* activity table */}
        <div className="mt-6">
          <TableActivity
            title="Tenant Baru Dibuat"
            buttonText="Lihat Semua"
            onButtonClick={() => router.push('#')}
            activities={[
              {
                id: 1,
                title: "Tenant Baru Dibuat",
                description: "Shaka membuat tenant 'SMK Lumeno' dengan paket Pro.",
                timestamp: "5 menit yang lalu",
                category: "create",
              },
              {
                id: 2,
                title: "Paket Tenant Diubah",
                description: "Paket 'SMA Nusantara' berubah dari Basic menjadi Pro.",
                timestamp: "32 menit yang lalu",
                category: "update",
              },
              {
                id: 3,
                title: "Tenant Disuspend",
                description: "Tenant 'SMK Harapan Bangsa' telah disuspend oleh SuperAdmin.",
                timestamp: "1 jam yang lalu",
                category: "suspend",
              },
            ]}
          />
        </div>

      </main>
    </div>
  );
}