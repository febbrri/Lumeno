"use client";

import React, { useEffect, useSyncExternalStore, useState } from 'react';
import { useRouter } from 'next/navigation';
import StatisticCard from '@/components/ui/StatisticCard';
import { Building2, Banknote } from 'lucide-react';
import TableActivity from '@/components/ui/TableActivity';
import { fetchApi } from '@/lib/api';

const subscribe = () => () => {};
const getSnapshot = () => true;
const getServerSnapshot = () => false;

export default function SuperadminDashboardPage() {
  const router = useRouter();
  const isMounted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [stats, setStats] = useState({
    totalTenants: 0,
    activeTenants: 0,
    suspendedTenants: 0,
    totalUsers: 0,
    mrr: 0,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isMounted) return;

    const fetchStats = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetchApi('/dashboard/stats');
        setStats(response.data);
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : 'Gagal memuat statistik dashboard');
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, [isMounted]);

  const formatNumber = (value: number) => value.toLocaleString('id-ID');
  const formatCurrency = (value: number) => `Rp ${value.toLocaleString('id-ID')}`;

  if (!isMounted) {
    return <div className="p-8 text-muted">Memuat halaman...</div>;
  }

  return (
    <div className="flex min-h-screen">
      <main className="flex-1 flex flex-col">
        <h1 className="text-4xl font-bold text-slate-800 mb-1">Super Admin Dashboard</h1>
        <p className="text-slate-500 text-sm">Pantau performa dan aktivitas platform Lumeno secara keseluruhan.</p>

        {error && (
          <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-6">
          <StatisticCard
            title="TOTAL TENANT AKTIF"
            value={isLoading ? "..." : formatNumber(stats.activeTenants)}
            icon={<Building2 className="w-5 h-5 text-primary" />}
            iconBgColor="bg-primary/10"
          />

          <StatisticCard
            title="TOTAL PENDAPATAN (MRR)"
            value={isLoading ? "..." : formatCurrency(stats.mrr)}
            icon={<Banknote className="w-5 h-5 text-success" />}
            iconBgColor="bg-success/10"
          />

          <StatisticCard
            title="TOTAL PENGGUNA"
            value={isLoading ? "..." : formatNumber(stats.totalUsers)}
            icon={<Building2 className="w-5 h-5 text-primary" />}
            iconBgColor="bg-primary/10"
          />
        </div>

        <div className="mt-6">
          <TableActivity
            title="Tenant Baru Dibuat"
            buttonText="Lihat Semua"
            onButtonClick={() => router.push('/superadmin/dashboard/activity')}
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

