"use client";

import { useState } from "react";
import { Building2, CheckCircle2, Clock, XCircle } from "lucide-react";
import StatisticCard from "@/components/ui/StatisticCard";
import { TenantTableSection } from "@/components/ui/TableSection"; // 👈 Import komponen tabel
import AddTenantDrawer from "@/components/ui/AddTenantDrawer";

interface MainContentProps {
  isDark: boolean;
}

export default function TenantPage({ isDark }: MainContentProps) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const handleRefresh = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  return (
    <div className="">
      {/* Header Halaman */}
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-[#131b2e] tracking-tight mb-2">Kelola Tenant</h1>
        <p className="text-slate-500 text-sm sm:text-base">Kelola seluruh tenant yang terdaftar pada platform Lumeno.</p>
      </div>

      {/* 4 Kartu Statistik (Sesuai Referensi Gambar) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <StatisticCard
          title="TOTAL TENANT"
          value="1,248"
          icon={<Building2 className="w-5 h-5 text-[#0058BD]" />}
          iconBgColor="bg-blue-50"
          iconTextColor="text-[#131b2e]"
        />
        <StatisticCard
          title="TENANT AKTIF"
          value="1,102"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
          iconBgColor="bg-emerald-50"
          iconTextColor="text-[#131b2e]"
        />
        <StatisticCard
          title="TENANT MASA PERCOBAAN"
          value="98"
          icon={<Clock className="w-5 h-5 text-amber-600" />}
          iconBgColor="bg-amber-50"
          iconTextColor="text-[#131b2e]"
        />
        <StatisticCard
          title="TENANT BERAKHIR"
          value="48"
          icon={<XCircle className="w-5 h-5 text-red-500" />}
          iconBgColor="bg-red-50"
          iconTextColor="text-[#131b2e]"
        />


      </div>

      {/* Tabel & Search Bar Terpisah */}
      <TenantTableSection
        onAddTenant={() => setIsDrawerOpen(true)}
        refreshTrigger={refreshTrigger}
      />

      <AddTenantDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onSuccess={handleRefresh}
      />
    </div>
  );
}