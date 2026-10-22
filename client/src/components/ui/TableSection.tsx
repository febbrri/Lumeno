"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, ArrowUpDown, Plus, Pencil, PauseCircle, CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
<<<<<<< HEAD
=======
import TenantStatusConfirmation from "@/components/ui/TenantStatusConfirmation";
>>>>>>> development
import StatusBadge from "@/components/ui/StatusBadge";
import { fetchApi } from "@/lib/api";
import { changeTenantStatus, tenantDisplayStatus, type TenantDisplayStatus } from "@/lib/tenant-status";

interface Tenant {
  no: number;
  initial: string;
  id: string;
  rawId: string;
  name: string;
  owner: string;
  status: TenantDisplayStatus | null;
  plan: string;
}

interface TenantTableSectionProps {
  onAddTenant: () => void;
  refreshTrigger?: number;
  onStatusChanged?: () => void;
}

interface ApiTenant { id: string; name: string; slug: string; status: string; planName: string | null }

export function TenantTableSection({ onAddTenant, refreshTrigger, onStatusChanged }: TenantTableSectionProps) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
<<<<<<< HEAD
=======
  const [pendingAction, setPendingAction] = useState<{ tenant: Tenant; status: TenantDisplayStatus } | null>(null);
>>>>>>> development
  const totalPages = Math.max(1, Math.ceil(totalCount / 20));

  const fetchTenants = useCallback((signal?: AbortSignal) => {
      const query = new URLSearchParams({ page: String(page), limit: "20" });
      if (debouncedSearch.trim()) query.set("search", debouncedSearch.trim());
      if (statusFilter) query.set('status', statusFilter);

      return fetchApi(`/tenants?${query.toString()}`, { signal }).then(async (response) => {
      if (signal?.aborted) return;
      if (response?.success && response.data?.items) {
        const items: ApiTenant[] = response.data.items;
        const mapped: Tenant[] = items.map((item, idx) => ({
          no: (page - 1) * 20 + idx + 1,
          initial: item.name ? item.name.substring(0, 2).toUpperCase() : "TN",
          id: item.id?.substring(0, 11) || `TN-${idx + 1}`,
          rawId: item.id,
          name: item.name,
          owner: item.slug || "-",
          status: tenantDisplayStatus(item.status),
          plan: item.planName || "-",
        }));
        setTenants(mapped);
        setTotalCount(response.data.pagination?.totalItems ?? mapped.length);
        setError(null);
      }
    }).catch((requestError: unknown) => {
      if (signal?.aborted) return;
      setError(requestError instanceof Error ? requestError.message : "Gagal memuat tenant");
      setTenants([]);
      setTotalCount(0);
    }).finally(() => {
      if (!signal?.aborted) setIsLoading(false);
    });
  }, [page, debouncedSearch, statusFilter]);

  const updateTenantStatus = async (tenant: Tenant, status: TenantDisplayStatus) => {
    if (updatingId || status === tenant.status) return;
    setUpdatingId(tenant.rawId);
    setActionMessage(null);
    try {
      await changeTenantStatus(tenant.rawId, status);
      const label = { ACTIVE: 'Aktif', SUSPENDED: 'Suspend' }[status];
      setActionMessage(`Status ${tenant.name} berhasil diubah menjadi ${label}.`);
    } catch (requestError) {
      setActionMessage(requestError instanceof Error ? requestError.message : 'Gagal mengubah status tenant');
    } finally {
      // Also reload after a partial failure so the badge reflects the server.
      await fetchTenants();
      onStatusChanged?.();
      setUpdatingId(null);
<<<<<<< HEAD
=======
      setPendingAction(null);
>>>>>>> development
    }
  };

  useEffect(() => {
    if (search === debouncedSearch) return;
    const timer = window.setTimeout(() => { setIsLoading(true); setDebouncedSearch(search); setPage(1); }, 350);
    return () => window.clearTimeout(timer);
  }, [search, debouncedSearch]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchTenants(controller.signal);
    return () => controller.abort();
  }, [refreshTrigger, fetchTenants]);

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
            disabled={!!updatingId}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-xl text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary transition"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <label className="flex items-center gap-2 px-4 py-2 border border-border rounded-xl text-sm font-medium text-foreground">
            <SlidersHorizontal className="w-4 h-4 text-muted" />
            <select aria-label="Filter Status" disabled={!!updatingId} value={statusFilter} onChange={(event) => { setIsLoading(true); setStatusFilter(event.target.value); setPage(1); }} className="bg-surface">
              <option value="">Semua Status</option><option value="ACTIVE">Aktif</option><option value="SUSPENDED">Suspend</option>
            </select>
          </label>
          <button disabled title="Pengurutan belum tersedia" className="flex items-center gap-2 px-4 py-2 border border-border rounded-xl text-sm font-medium text-foreground opacity-50">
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

      {actionMessage && <p role="status" className="px-6 py-3 text-sm text-foreground">{actionMessage}</p>}

      {}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-background border-b border-border text-[11px] font-semibold text-muted uppercase tracking-wider">
              <th className="py-3 px-6">No</th>
              <th className="py-3 px-6">Logo</th>
              <th className="py-3 px-6">ID</th>
              <th className="py-3 px-6">Nama Tenant</th>
              <th className="py-3 px-6">Slug</th>
              <th className="py-3 px-6">Status</th>
              <th className="py-3 px-6">Paket</th>
              <th className="py-3 px-6 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-sm">
            {isLoading && (
              <tr>
                <td colSpan={8} className="px-6 py-8 text-center text-muted">
                  Memuat tenant...
                </td>
              </tr>
            )}

            {!isLoading && error && (
              <tr>
                <td colSpan={8} className="px-6 py-8 text-center text-danger">
                  {error}
                </td>
              </tr>
            )}

            {!isLoading && !error && tenants.length === 0 && (
              <tr>
                <td colSpan={8} className="px-6 py-8 text-center text-muted">
                  Tidak ada tenant yang ditemukan.
                </td>
              </tr>
            )}

            {!isLoading && !error && tenants.map((tenant) => (
              <tr key={tenant.rawId} className="hover:bg-surface-hover transition">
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
                  <StatusBadge status={tenant.status ?? 'Tidak diketahui'} type="tenant" />
                  {updatingId === tenant.rawId && <span className="ml-2 text-xs text-muted">Menyimpan...</span>}
                </td>
                <td className="py-4 px-6 text-muted">{tenant.plan}</td>
                <td className="py-4 px-6 text-right">
                  <div className="flex items-center justify-end gap-2" aria-label={`Aksi tenant ${tenant.name}`}>
<<<<<<< HEAD
                    <button type="button" aria-label={`Suspend ${tenant.name}`} disabled={!!updatingId || tenant.status === 'SUSPENDED' || search !== debouncedSearch} onClick={() => updateTenantStatus(tenant, 'SUSPENDED')} className="inline-flex items-center gap-1 rounded-lg border border-danger/30 px-2.5 py-2 text-xs font-semibold text-danger hover:bg-danger/10 disabled:opacity-40 disabled:cursor-not-allowed">
                      <PauseCircle className="h-4 w-4" />Suspend
                    </button>
                    <button type="button" aria-label={`Aktifkan ${tenant.name}`} disabled={!!updatingId || tenant.status === 'ACTIVE' || search !== debouncedSearch} onClick={() => updateTenantStatus(tenant, 'ACTIVE')} className="inline-flex items-center gap-1 rounded-lg border border-success/30 px-2.5 py-2 text-xs font-semibold text-success hover:bg-success/10 disabled:opacity-40 disabled:cursor-not-allowed">
                      <CheckCircle2 className="h-4 w-4" />Aktif
                    </button>
                    <button type="button" disabled={!!updatingId} onClick={() => router.push(`/superadmin/dashboard/tenant/detailTenant?${new URLSearchParams({ tenantId: tenant.rawId })}`)} aria-label={`Edit ${tenant.name}`} className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-2 text-xs font-semibold text-primary hover:bg-primary/10 disabled:opacity-40">
                      <Pencil className="h-4 w-4" />Edit
=======
                    {tenant.status === 'ACTIVE' && (
                      <button type="button" title="Suspend tenant" aria-label={`Suspend tenant ${tenant.name}`} disabled={!!updatingId || search !== debouncedSearch} onClick={() => setPendingAction({ tenant, status: 'SUSPENDED' })} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-danger/30 text-danger hover:bg-danger/10 disabled:opacity-40 disabled:cursor-not-allowed">
                        <PauseCircle aria-hidden="true" className="h-4 w-4" />
                      </button>
                    )}
                    {tenant.status === 'SUSPENDED' && (
                      <button type="button" title="Aktifkan tenant" aria-label={`Aktifkan tenant ${tenant.name}`} disabled={!!updatingId || search !== debouncedSearch} onClick={() => setPendingAction({ tenant, status: 'ACTIVE' })} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-success/30 text-success hover:bg-success/10 disabled:opacity-40 disabled:cursor-not-allowed">
                        <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                      </button>
                    )}
                    <button type="button" title="Edit tenant" disabled={!!updatingId} onClick={() => router.push(`/superadmin/dashboard/tenant/detailTenant?${new URLSearchParams({ tenantId: tenant.rawId })}`)} aria-label={`Edit tenant ${tenant.name}`} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-primary hover:bg-primary/10 disabled:opacity-40">
                      <Pencil aria-hidden="true" className="h-4 w-4" />
>>>>>>> development
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

<<<<<<< HEAD
=======
      {pendingAction && (
        <TenantStatusConfirmation
          tenantName={pendingAction.tenant.name}
          status={pendingAction.status}
          busy={!!updatingId}
          onCancel={() => setPendingAction(null)}
          onConfirm={() => void updateTenantStatus(pendingAction.tenant, pendingAction.status)}
        />
      )}

>>>>>>> development
      {/* Pagination Footer */}
      <div className="p-4 px-6 flex items-center justify-between border-t border-border text-xs text-muted">
        <p>Menampilkan {tenants.length > 0 ? (page - 1) * 20 + 1 : 0}-{tenants.length > 0 ? (page - 1) * 20 + tenants.length : 0} dari {totalCount} tenant</p>
        <div className="flex items-center gap-1.5">
          <button aria-label="Halaman sebelumnya" disabled={isLoading || !!updatingId || page <= 1} onClick={() => { setIsLoading(true); setPage((current) => current - 1); }} className="p-2 border border-border rounded-lg hover:bg-surface-hover disabled:opacity-40 cursor-pointer">
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-3 py-1.5 bg-primary text-primary-foreground font-semibold rounded-lg shadow-xs">{page} / {totalPages}</span>
          <button aria-label="Halaman berikutnya" disabled={isLoading || !!updatingId || page >= totalPages} onClick={() => { setIsLoading(true); setPage((current) => current + 1); }} className="p-2 border border-border rounded-lg hover:bg-surface-hover disabled:opacity-40 cursor-pointer">
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
