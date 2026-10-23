"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal, ArrowUpDown, Plus, Pencil, PauseCircle, CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import TenantStatusConfirmation from "@/components/ui/TenantStatusConfirmation";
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

interface ApiTenant { id: string; name: string; slug: string; status: string; planName: string | null; createdAt: string | null }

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
  const [sort, setSort] = useState<'created_desc' | 'name_asc' | 'name_desc' | 'created_asc'>('created_desc');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{ tenant: Tenant; status: TenantDisplayStatus } | null>(null);
  const totalPages = Math.max(1, Math.ceil(totalCount / 20));

  const fetchTenants = useCallback((signal?: AbortSignal) => {
      const query = new URLSearchParams({ page: String(page), limit: "20" });
      if (debouncedSearch.trim()) query.set("search", debouncedSearch.trim());
      if (statusFilter) query.set('status', statusFilter);
      query.set('sort', sort);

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
      setError(requestError instanceof Error ? requestError.message : "Failed to load tenants.");
      setTenants([]);
      setTotalCount(0);
    }).finally(() => {
      if (!signal?.aborted) setIsLoading(false);
    });
  }, [page, debouncedSearch, statusFilter, sort]);

  const updateTenantStatus = async (tenant: Tenant, status: TenantDisplayStatus) => {
    if (updatingId || status === tenant.status) return;
    setUpdatingId(tenant.rawId);
    setActionMessage(null);
    try {
      await changeTenantStatus(tenant.rawId, status);
      const label = { ACTIVE: 'Active', SUSPENDED: 'Suspended' }[status];
      setActionMessage(`${tenant.name}'s status was changed to ${label}.`);
    } catch (requestError) {
      setActionMessage(requestError instanceof Error ? requestError.message : 'Failed to update tenant status.');
    } finally {
      // Also reload after a partial failure so the badge reflects the server.
      await fetchTenants();
      onStatusChanged?.();
      setUpdatingId(null);
      setPendingAction(null);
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
            placeholder="Search tenants..."
            value={search}
            disabled={!!updatingId}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-background border border-border rounded-xl text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary transition"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <label className="flex items-center gap-2 px-4 py-2 border border-border rounded-xl text-sm font-medium text-foreground">
            <SlidersHorizontal className="w-4 h-4 text-muted" />
            <select aria-label="Filter by status" disabled={!!updatingId} value={statusFilter} onChange={(event) => { setIsLoading(true); setStatusFilter(event.target.value); setPage(1); }} className="bg-surface text-foreground">
              <option value="">All statuses</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option>
            </select>
          </label>
          <label className="flex items-center gap-2 px-4 py-2 border border-border rounded-xl text-sm font-medium text-foreground">
            <ArrowUpDown className="w-4 h-4 text-muted" />
            <span>Sort</span>
            <select aria-label="Sort tenants" disabled={!!updatingId} value={sort} onChange={(event) => { setIsLoading(true); setSort(event.target.value as typeof sort); setPage(1); }} className="cursor-pointer bg-surface text-foreground">
              <option value="created_desc">Newest first</option><option value="created_asc">Oldest first</option><option value="name_asc">Name (A–Z)</option><option value="name_desc">Name (Z–A)</option>
            </select>
          </label>
          <button
            onClick={onAddTenant}
            className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary-hover text-primary-foreground rounded-xl text-sm font-medium transition shadow-xs cursor-pointer">
            <Plus className="w-4 h-4" />
            <span>Add Tenant</span>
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
              <th className="py-3 px-6">Tenant Name</th>
              <th className="py-3 px-6">Slug</th>
              <th className="py-3 px-6">Status</th>
              <th className="py-3 px-6">Plan</th>
              <th className="py-3 px-6 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-sm">
            {isLoading && (
              <tr>
                <td colSpan={8} className="px-6 py-8 text-center text-muted">
                  Loading tenants...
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
                  No tenants found.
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
                  <StatusBadge status={tenant.status ?? 'Unknown'} type="tenant" />
                  {updatingId === tenant.rawId && <span className="ml-2 text-xs text-muted">Saving...</span>}
                </td>
                <td className="py-4 px-6 text-muted">{tenant.plan}</td>
                <td className="py-4 px-6 text-right">
                  <div className="flex items-center justify-end gap-2" aria-label={`Actions for tenant ${tenant.name}`}>
                    {tenant.status === 'ACTIVE' && (
                      <button type="button" title="Suspend tenant" aria-label={`Suspend tenant ${tenant.name}`} disabled={!!updatingId || search !== debouncedSearch} onClick={() => setPendingAction({ tenant, status: 'SUSPENDED' })} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-danger/30 text-danger hover:bg-danger/10 disabled:opacity-40 disabled:cursor-not-allowed">
                        <PauseCircle aria-hidden="true" className="h-4 w-4" />
                      </button>
                    )}
                    {tenant.status === 'SUSPENDED' && (
                      <button type="button" title="Activate tenant" aria-label={`Activate tenant ${tenant.name}`} disabled={!!updatingId || search !== debouncedSearch} onClick={() => setPendingAction({ tenant, status: 'ACTIVE' })} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-success/30 text-success hover:bg-success/10 disabled:opacity-40 disabled:cursor-not-allowed">
                        <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
                      </button>
                    )}
                    <button type="button" title="Edit tenant" disabled={!!updatingId} onClick={() => router.push(`/superadmin/dashboard/tenant/detailTenant?${new URLSearchParams({ tenantId: tenant.rawId })}`)} aria-label={`Edit tenant ${tenant.name}`} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-primary hover:bg-primary/10 disabled:opacity-40">
                      <Pencil aria-hidden="true" className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pendingAction && (
        <TenantStatusConfirmation
          tenantName={pendingAction.tenant.name}
          status={pendingAction.status}
          busy={!!updatingId}
          onCancel={() => setPendingAction(null)}
          onConfirm={() => void updateTenantStatus(pendingAction.tenant, pendingAction.status)}
        />
      )}

      {/* Pagination Footer */}
      <div className="p-4 px-6 flex items-center justify-between border-t border-border text-xs text-muted">
        <p>Showing {tenants.length > 0 ? (page - 1) * 20 + 1 : 0}–{tenants.length > 0 ? (page - 1) * 20 + tenants.length : 0} of {totalCount} tenants</p>
        <div className="flex items-center gap-1.5">
          <button aria-label="Previous page" disabled={isLoading || !!updatingId || page <= 1} onClick={() => { setIsLoading(true); setPage((current) => current - 1); }} className="p-2 border border-border rounded-lg hover:bg-surface-hover disabled:opacity-40 cursor-pointer">
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-3 py-1.5 bg-primary text-primary-foreground font-semibold rounded-lg shadow-xs">{page} / {totalPages}</span>
          <button aria-label="Next page" disabled={isLoading || !!updatingId || page >= totalPages} onClick={() => { setIsLoading(true); setPage((current) => current + 1); }} className="p-2 border border-border rounded-lg hover:bg-surface-hover disabled:opacity-40 cursor-pointer">
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
