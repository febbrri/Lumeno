"use client";

import { useEffect, useState } from "react";
import { Building2, CheckCircle2, Users, XCircle } from "lucide-react";
import StatisticCard from "@/components/ui/StatisticCard";
import { TenantTableSection } from "@/components/ui/TableSection"; 
import AddTenantDrawer from "@/components/ui/AddTenantDrawer";
import { fetchApi } from "@/lib/api";

export default function TenantPage() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [statsError, setStatsError] = useState(false);
  const [statsLoading, setStatsLoading] = useState(true);
  const [stats, setStats] = useState({
    totalTenants: 0,
    activeTenants: 0,
    suspendedTenants: 0,
    totalUsers: 0,
  });

  const handleRefresh = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchApi("/dashboard/stats", { signal: controller.signal })
      .then((response) => { if (!controller.signal.aborted) { setStats(response.data); setStatsError(false); } })
      .catch(() => { if (!controller.signal.aborted) setStatsError(true); })
      .finally(() => { if (!controller.signal.aborted) setStatsLoading(false); });
    return () => controller.abort();
  }, [refreshTrigger]);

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
          value={statsLoading ? "..." : statsError ? "—" : stats.totalTenants.toLocaleString("id-ID")}
          icon={<Building2 className="w-5 h-5 text-primary" />}
          iconBgColor="bg-primary/10"
        />
        <StatisticCard
          title="TENANT AKTIF"
          value={statsLoading ? "..." : statsError ? "—" : stats.activeTenants.toLocaleString("id-ID")}
          icon={<CheckCircle2 className="w-5 h-5 text-success" />}
          iconBgColor="bg-success/10"
        />
        <StatisticCard
          title="TENANT SUSPENDED"
          value={statsLoading ? "..." : statsError ? "—" : stats.suspendedTenants.toLocaleString("id-ID")}
          icon={<XCircle className="w-5 h-5 text-danger" />}
          iconBgColor="bg-danger/10"
        />
        <StatisticCard
          title="TOTAL PENGGUNA"
          value={statsLoading ? '...' : statsError ? '—' : stats.totalUsers.toLocaleString("id-ID")}
          icon={<Users className="w-5 h-5 text-primary" />}
          iconBgColor="bg-primary/10"
        />


      </div>

      {}
      {statsError && <p role="alert" className="text-sm text-danger">Statistik gagal dimuat. <button type="button" onClick={handleRefresh} className="underline">Coba lagi</button></p>}
      <TenantTableSection
        onAddTenant={() => setIsDrawerOpen(true)}
        refreshTrigger={refreshTrigger}
        onStatusChanged={handleRefresh}
      />

      <AddTenantDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onSuccess={handleRefresh}
      />
    </div>
  );
}
