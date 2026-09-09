"use client";

import { useState } from "react";
import { Building2, CheckCircle2, Clock, XCircle } from "lucide-react";
import StatisticCard from "@/components/ui/StatisticCard";
import { TenantTableSection } from "@/components/ui/TableSection"; 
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
      {}
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-foreground tracking-tight mb-2">Kelola Tenant</h1>
        <p className="text-muted text-sm sm:text-base">Kelola seluruh tenant yang terdaftar pada platform Lumeno.</p>
      </div>

      {}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <StatisticCard
          title="TOTAL TENANT"
          value="1,248"
          icon={<Building2 className="w-5 h-5 text-primary" />}
          iconBgColor="bg-primary/10"
        />
        <StatisticCard
          title="TENANT AKTIF"
          value="1,102"
          icon={<CheckCircle2 className="w-5 h-5 text-success" />}
          iconBgColor="bg-success/10"
        />
        <StatisticCard
          title="TENANT MASA PERCOBAAN"
          value="98"
          icon={<Clock className="w-5 h-5 text-warning" />}
          iconBgColor="bg-warning/10"
        />
        <StatisticCard
          title="TENANT BERAKHIR"
          value="48"
          icon={<XCircle className="w-5 h-5 text-danger" />}
          iconBgColor="bg-danger/10"
        />


      </div>

      {}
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
