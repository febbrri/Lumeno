"use client";

import { useState, useEffect } from "react";
import { Search, SlidersHorizontal, ArrowUpDown, Plus, MoreVertical, ChevronLeft, ChevronRight } from "lucide-react";
import { fetchApi } from "@/lib/api";
import StatusBadge from "@/components/ui/StatusBadge";

interface Tenant {
  no: number;
  initial: string;
  id: string;
  name: string;
  owner: string;
  status: "Aktif" | "Masa Percobaan" | "Berakhir" | string;
  plan: string;
}

interface TenantTableSectionProps {
  onAddTenant: () => void;
  refreshTrigger?: number;
}

const dummyTenants: Tenant[] = [
  { no: 1, initial: "AN", id: "TN-2023-001", name: "Akademi Nusantara", owner: "Budi Santoso", status: "Aktif", plan: "Premium" },
  { no: 2, initial: "GT", id: "TN-2023-089", name: "Global Tech Institute", owner: "Siti Aminah", status: "Masa Percobaan", plan: "Basic" },
  { no: 3, initial: "SE", id: "TN-2023-104", name: "Surabaya Edukasi", owner: "Rizky Ramadhan", status: "Berakhir", plan: "Pro" },
];

export function TenantTableSection({ onAddTenant, refreshTrigger }: TenantTableSectionProps) {
  const [search, setSearch] = useState("");
  const [tenants, setTenants] = useState<Tenant[]>(dummyTenants);
  const [totalCount, setTotalCount] = useState<number>(1248);

  const fetchTenants = async () => {
    try {
      const response = await fetchApi('/tenants');
      if (response?.success && response.data?.items) {
        if (response.data.items.length > 0) {
          const mapped: Tenant[] = response.data.items.map((item: any, idx: number) => ({
            no: idx + 1,
            initial: item.name ? item.name.substring(0, 2).toUpperCase() : 'TN',
            id: item.id?.substring(0, 11) || `TN-${idx + 1}`,
            name: item.name,
            owner: item.slug || 'Admin',
            status: item.status === 'ACTIVE' ? 'Aktif' : item.status === 'TRIAL' ? 'Masa Percobaan' : 'Berakhir',
            plan: item.planName || 'Basic',
          }));
          setTenants(mapped);
          if (response.data.pagination?.totalItems) {
            setTotalCount(response.data.pagination.totalItems);
          }
        }
      }
    } catch {
      
    }
  };

  useEffect(() => {
    fetchTenants();
  }, [refreshTrigger]);

  const filteredTenants = tenants.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase()) || t.id.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden mt-6">
      {/* Toolbar: Search & Action Buttons */}
      <div className="p-5 flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-border">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-muted" />
          <input
            type="text"
            placeholder="Cari Tenant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-xl text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary transition"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <button className="flex items-center gap-2 px-4 py-2 border border-border rounded-xl text-sm font-medium text-foreground hover:bg-surface-hover transition cursor-pointer">
            <SlidersHorizontal className="w-4 h-4 text-muted" />
            <span>Filter Status</span>
          </button>
          <button className="flex items-center gap-2 px-4 py-2 border border-border rounded-xl text-sm font-medium text-foreground hover:bg-surface-hover transition cursor-pointer">
            <ArrowUpDown className="w-4 h-4 text-muted" />
            <span>Urutkan</span>
          </button>
          <button
            onClick={onAddTenant}
            className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary-hover text-primary-foreground rounded-xl text-sm font-medium transition shadow-xs cursor-pointer">
            <Plus className="w-4 h-4" />
            <span>Tambah Tenant</span>
          </button>
        </div>
      </div>

      {}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-background border-b border-border text-[11px] font-semibold text-muted uppercase tracking-wider">
              <th className="py-3 px-6">No</th>
              <th className="py-3 px-6">Logo</th>
              <th className="py-3 px-6">ID</th>
              <th className="py-3 px-6">Nama Tenant</th>
              <th className="py-3 px-6">Pemilik</th>
              <th className="py-3 px-6">Status</th>
              <th className="py-3 px-6">Paket</th>
              <th className="py-3 px-6 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-sm">
            {filteredTenants.map((tenant) => (
              <tr key={tenant.id} className="hover:bg-surface-hover transition">
                <td className="py-4 px-6 text-muted font-medium">{tenant.no}</td>
                <td className="py-4 px-6">
                  <div className="w-9 h-9 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-xs">
                    {tenant.initial}
                  </div>
                </td>
                <td className="py-4 px-6 text-muted text-xs font-mono">{tenant.id}</td>
                <td className="py-4 px-6 font-semibold text-foreground">{tenant.name}</td>
                <td className="py-4 px-6 text-muted">{tenant.owner}</td>
                <td className="py-4 px-6">
                  <StatusBadge status={tenant.status} type="tenant" />
                </td>
                <td className="py-4 px-6 text-muted">{tenant.plan}</td>
                <td className="py-4 px-6 text-right">
                  <button className="p-1.5 hover:bg-surface-hover rounded-lg text-muted hover:text-foreground transition cursor-pointer">
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

<<<<<<< HEAD
      {/* Pagination Footer */}
      <div className="p-4 px-6 flex items-center justify-between border-t border-border text-xs text-muted">
=======
      {}
      <div className="p-4 px-6 flex items-center justify-between border-t border-slate-100 text-xs text-slate-500">
>>>>>>> development
        <p>Menampilkan 1-{filteredTenants.length} dari {totalCount} tenant</p>
        <div className="flex items-center gap-1.5">
          <button className="p-2 border border-border rounded-lg hover:bg-surface-hover disabled:opacity-40 cursor-pointer">
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button className="px-3 py-1.5 bg-primary text-primary-foreground font-semibold rounded-lg shadow-xs">1</button>
          <button className="px-3 py-1.5 hover:bg-surface-hover rounded-lg font-medium text-foreground">2</button>
          <button className="px-3 py-1.5 hover:bg-surface-hover rounded-lg font-medium text-foreground">3</button>
          <span className="px-1 text-muted">...</span>
          <button className="p-2 border border-border rounded-lg hover:bg-surface-hover cursor-pointer">
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
