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
        <h1 className="text-3xl font-extrabold text-foreground tracking-tight mb-2">Manage Tenants</h1>
        <p className="text-muted text-sm sm:text-base">Manage all tenants registered on the Lumeno platform.</p>
      </div>

      {}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <StatisticCard
          title="TOTAL TENANTS"
          value={statsLoading ? "..." : statsError ? "—" : stats.totalTenants.toLocaleString("en-US")}
          icon={<Building2 className="w-5 h-5 text-primary" />}
          iconBgColor="bg-primary/10"
        />
        <StatisticCard
          title="ACTIVE TENANTS"
          value={statsLoading ? "..." : statsError ? "—" : stats.activeTenants.toLocaleString("en-US")}
          icon={<CheckCircle2 className="w-5 h-5 text-success" />}
          iconBgColor="bg-success/10"
        />
        <StatisticCard
          title="SUSPENDED TENANTS"
          value={statsLoading ? "..." : statsError ? "—" : stats.suspendedTenants.toLocaleString("en-US")}
          icon={<XCircle className="w-5 h-5 text-danger" />}
          iconBgColor="bg-danger/10"
        />
        <StatisticCard
          title="TOTAL USERS"
          value={statsLoading ? '...' : statsError ? '—' : stats.totalUsers.toLocaleString("en-US")}
          icon={<Users className="w-5 h-5 text-primary" />}
          iconBgColor="bg-primary/10"
        />


      </div>

      {}
      {statsError && <p role="alert" className="text-sm text-danger">Failed to load statistics. <button type="button" onClick={handleRefresh} className="underline">Try again</button></p>}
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
