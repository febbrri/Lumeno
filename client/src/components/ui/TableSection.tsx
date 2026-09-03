"use client";

import { useState, useEffect } from "react";
import { Search, SlidersHorizontal, ArrowUpDown, Plus, MoreVertical, ChevronLeft, ChevronRight } from "lucide-react";
import { fetchApi } from "@/lib/api";

interface Tenant {
  no: number;
  initial: string;
  id: string;
  name: string;
  owner: string;
  status: "Aktif" | "Masa Percobaan" | "Berakhir";
  plan: string;
}

interface TenantTableSectionProps {
  onAddTenant: () => void;
  refreshTrigger?: number;
}

const dummyTenants: Tenant[] = [
  { no: 1, initial: "AN", id: "TN-2023-001", name: "Akademi Nusantara", owner: "Budi Santoso", status: "Aktif", plan: "Premium" },
  { no: 2, initial: "GT", id: "TN-2023-089", name: "Global Tech Institute", owner: "Siti Aminah", status: "Masa Percobaan", plan: "Basic" },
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
            status: item.status === 'ACTIVE' ? 'Aktif' : 'Berakhir',
            plan: item.planName || 'Basic',
          }));
          setTenants(mapped);
          if (response.data.pagination?.totalItems) {
            setTotalCount(response.data.pagination.totalItems);
          }
        }
      }
    } catch {
      // Fallback ke dummy data jika belum terotentikasi / mode offline
    }
  };

  useEffect(() => {
    fetchTenants();
  }, [refreshTrigger]);

  const filteredTenants = tenants.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase()) || t.id.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden mt-6">
      {/* Toolbar: Search & Action Buttons */}
      <div className="p-5 flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-100">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Cari Tenant..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm placeholder:text-slate-400 focus:outline-none focus:border-blue-600 transition"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <button className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer">
            <SlidersHorizontal className="w-4 h-4 text-slate-500" />
            <span>Filter Status</span>
          </button>
          <button className="flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer">
            <ArrowUpDown className="w-4 h-4 text-slate-500" />
            <span>Urutkan</span>
          </button>
          <button
            onClick={onAddTenant}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition shadow-xs cursor-pointer">
            <Plus className="w-4 h-4" />
            <span>Tambah Tenant</span>
          </button>
        </div>
      </div>

      {/* Table Section */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/50 border-b border-slate-100 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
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
          <tbody className="divide-y divide-slate-100 text-sm">
            {filteredTenants.map((tenant) => (
              <tr key={tenant.id} className="hover:bg-slate-50/60 transition">
                <td className="py-4 px-6 text-slate-500 font-medium">{tenant.no}</td>
                <td className="py-4 px-6">
                  <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center text-xs">
                    {tenant.initial}
                  </div>
                </td>
                <td className="py-4 px-6 text-slate-500 text-xs font-mono">{tenant.id}</td>
                <td className="py-4 px-6 font-semibold text-slate-900">{tenant.name}</td>
                <td className="py-4 px-6 text-slate-600">{tenant.owner}</td>
                <td className="py-4 px-6">
                  <span
                    className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${tenant.status === "Aktif"
                      ? "bg-emerald-50 text-emerald-600 border border-emerald-200/60"
                      : "bg-amber-100/70 text-amber-800 border border-amber-200"
                      }`}
                  >
                    {tenant.status}
                  </span>
                </td>
                <td className="py-4 px-6 text-slate-600">{tenant.plan}</td>
                <td className="py-4 px-6 text-right">
                  <button className="p-1.5 hover:bg-slate-200/60 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer">
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-4 px-6 flex items-center justify-between border-t border-slate-100 text-xs text-slate-500">
        <p>Menampilkan 1-{filteredTenants.length} dari {totalCount} tenant</p>
        <div className="flex items-center gap-1.5">
          <button className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer">
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button className="px-3 py-1.5 bg-blue-600 text-white font-semibold rounded-lg shadow-xs">1</button>
          <button className="px-3 py-1.5 hover:bg-slate-100 rounded-lg font-medium text-slate-600">2</button>
          <button className="px-3 py-1.5 hover:bg-slate-100 rounded-lg font-medium text-slate-600">3</button>
          <span className="px-1 text-slate-400">...</span>
          <button className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer">
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}