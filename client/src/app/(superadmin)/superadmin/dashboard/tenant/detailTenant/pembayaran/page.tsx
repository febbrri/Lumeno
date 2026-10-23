"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Loader2, Pencil, Search, ShieldCheck } from "lucide-react";
import SubMenu from "@/components/layouts/superadmin/SubMenu";
import Card from "@/components/ui/Card";
import { fetchApi } from "@/lib/api";

type FeatureValue = string | boolean | number;
type FeatureType = "boolean" | "quantity" | "custom";

interface Feature {
  id: string;
  code: string;
  name: string;
  type: FeatureType;
  description?: string | null;
}

interface PlanFeature {
  featureCode: string;
  featureName?: string;
  value: FeatureValue;
}

interface Subscription {
  tenantId: string;
  planId: string;
  planName: string;
  status: string;
  overrides?: SubscriptionOverride[];
}

interface SubscriptionOverride {
  featureCode: string;
  value: FeatureValue;
}

interface TenantProfile { name: string; slug?: string; subdomain?: string; }
type ApiResponse<T> = { data: T };

function normalizeFeatures(value: unknown): Feature[] {
  const data = Array.isArray(value) ? value : [];
  return data.flatMap((item): Feature[] => {
    if (!item || typeof item !== "object") return [];
    const feature = item as Partial<Feature>;
    if (typeof feature.code !== "string") return [];
    return [{
      id: feature.id ?? feature.code,
      code: feature.code,
      name: feature.name ?? feature.code,
      type: feature.type === "quantity" || feature.type === "custom" ? feature.type : "boolean",
      description: feature.description,
    }];
  });
}

function normalizeOverrides(value: unknown): SubscriptionOverride[] {
  const data = Array.isArray(value) ? value : [];
  return data.flatMap((item): SubscriptionOverride[] => {
    if (!item || typeof item !== "object") return [];
    const override = item as Partial<SubscriptionOverride>;
    return typeof override.featureCode === "string" && override.value !== undefined
      ? [{ featureCode: override.featureCode, value: override.value }]
      : [];
  });
}

function displayValue(value: FeatureValue | undefined, type?: FeatureType): string {
  if (value === undefined || value === null) return "Not set";
  if (typeof value === "boolean") return value ? "Active" : "Inactive";
  if (type === "quantity") return Number(value).toLocaleString("en-US");
  return String(value);
}

export default function PembayaranPage() {
  const tenantId = useSearchParams().get("tenantId");
  if (!tenantId) return <p role="alert">No tenant selected. <Link href="/superadmin/dashboard/tenant">Back to Tenants</Link></p>;
  return <OverridesContent key={tenantId} tenantId={tenantId} />;
}

function OverridesContent({ tenantId }: { tenantId: string }) {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [overrides, setOverrides] = useState<Record<string, FeatureValue>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [planFeatures, setPlanFeatures] = useState<PlanFeature[]>([]);
  const [typeFilter, setTypeFilter] = useState<"all" | FeatureType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "override" | "plan">("all");
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const [featureResponse, subscriptionResponse, overrideResponse, profileResponse] = await Promise.all([
        fetchApi("/features", { signal }) as Promise<ApiResponse<unknown>>,
        fetchApi(`/subscriptions/${encodeURIComponent(tenantId)}`, { signal }) as Promise<ApiResponse<Subscription>>,
        fetchApi(`/subscriptions/${encodeURIComponent(tenantId)}/overrides`, { signal }) as Promise<ApiResponse<unknown>>,
        fetchApi(`/tenants/${encodeURIComponent(tenantId)}/profile`, { signal }) as Promise<ApiResponse<TenantProfile>>,
      ]);
      if (signal?.aborted) return;
      const currentSubscription = subscriptionResponse.data;
      const planResponse = await fetchApi(`/plans/${encodeURIComponent(currentSubscription.planId)}`, { signal }) as ApiResponse<{ features?: PlanFeature[] }>;
      if (signal?.aborted) return;
      const nextFeatures = normalizeFeatures(featureResponse.data);
      const nextOverrides = normalizeOverrides(overrideResponse.data).reduce<Record<string, FeatureValue>>((result, item) => {
        result[item.featureCode] = item.value;
        return result;
      }, {});
      setFeatures(nextFeatures);
      setSubscription(currentSubscription);
      setPlanFeatures(planResponse.data?.features ?? []);
      setProfile(profileResponse.data);
      setOverrides(nextOverrides);
      setDrafts(Object.fromEntries(Object.entries(nextOverrides).map(([code, value]) => [code, String(value)])));
      setError(null);
    } catch (requestError) {
      if (!signal?.aborted) setError(requestError instanceof Error ? requestError.message : "Failed to load tenant overrides.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const planValues = useMemo(() => Object.fromEntries(planFeatures.map((item) => [item.featureCode, item.value])), [planFeatures]);
  const filteredFeatures = features.filter((feature) => {
    const matchesQuery = `${feature.name} ${feature.code}`.toLowerCase().includes(query.trim().toLowerCase());
    const matchesType = typeFilter === "all" || feature.type === typeFilter;
    const matchesStatus = statusFilter === "all" || (statusFilter === "override" ? overrides[feature.code] !== undefined : overrides[feature.code] === undefined);
    return matchesQuery && matchesType && matchesStatus;
  });
  const saveOverride = async (feature: Feature, value: FeatureValue, optimistic = false) => {
    if (busyCode) return;
    const previous = overrides[feature.code];
    setBusyCode(feature.code);
    setError(null);
    setFeedback(null);
    if (optimistic) setOverrides((current) => ({ ...current, [feature.code]: value }));
    try {
      await fetchApi(`/subscriptions/${encodeURIComponent(tenantId)}/overrides/${encodeURIComponent(feature.code)}`, {
        method: "PUT",
        body: JSON.stringify({ value }),
      });
      setOverrides((current) => ({ ...current, [feature.code]: value }));
      setDrafts((current) => ({ ...current, [feature.code]: String(value) }));
      setFeedback(`Override for ${feature.name} applied.`);
    } catch (requestError) {
      setOverrides((current) => {
        const next = { ...current };
        if (previous === undefined) delete next[feature.code];
        else next[feature.code] = previous;
        return next;
      });
      setError(requestError instanceof Error ? requestError.message : `Failed to save override for ${feature.name}.`);
    } finally {
      setBusyCode(null);
    }
  };

  const resetOverride = async (feature: Feature) => {
    if (busyCode || overrides[feature.code] === undefined) return;
    const previous = overrides[feature.code];
    setBusyCode(feature.code);
    setError(null);
    setFeedback(null);
    try {
      await fetchApi(`/subscriptions/${encodeURIComponent(tenantId)}/overrides/${encodeURIComponent(feature.code)}`, { method: "DELETE" });
      setOverrides((current) => { const next = { ...current }; delete next[feature.code]; return next; });
      setDrafts((current) => { const next = { ...current }; delete next[feature.code]; return next; });
      setFeedback(`Override for ${feature.name} removed; the plan default is now applied.`);
    } catch (requestError) {
      setOverrides((current) => ({ ...current, [feature.code]: previous }));
      setError(requestError instanceof Error ? requestError.message : `Failed to remove override for ${feature.name}.`);
    } finally {
      setBusyCode(null);
    }
  };

  const getValueInput = (feature: Feature, isOverridden: boolean) => {
    const value = isOverridden ? overrides[feature.code] : planValues[feature.code];
    const commonClass = "rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-60";
    if (feature.type === "boolean") {
      if (!isEditing) return <span className={`text-sm font-semibold ${isOverridden ? "text-primary" : "text-muted"}`}>{isOverridden ? displayValue(value, feature.type) : "—"}</span>;
      const enabled = isOverridden ? Boolean(value) : false;
      return <button type="button" role="switch" aria-checked={enabled} aria-label={`Override ${feature.name}`} disabled={busyCode !== null || planValues[feature.code] === undefined} onClick={() => void saveOverride(feature, !enabled, true)} className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${enabled ? "bg-primary" : "bg-border"}`}><span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${enabled ? "translate-x-6" : "translate-x-1"}`} /></button>;
    }
    if (!isEditing) return <span className={`text-sm font-semibold ${isOverridden ? "text-primary" : "text-muted"}`}>{isOverridden ? displayValue(value, feature.type) : "—"}</span>;
    const draft = drafts[feature.code] ?? (value === undefined ? "" : String(value));
    return <div className="flex min-w-0 items-center gap-2">
      <input aria-label={`Override value for ${feature.name}`} type={feature.type === "quantity" ? "number" : "text"} min={feature.type === "quantity" ? 0 : undefined} step={feature.type === "quantity" ? 1 : undefined} value={draft} onChange={(event) => setDrafts((current) => ({ ...current, [feature.code]: event.target.value }))} placeholder={value === undefined ? "Enter a value" : String(value)} disabled={busyCode !== null} className={`${commonClass} w-full max-w-48`} />
      <button type="button" disabled={busyCode !== null || draft.trim() === "" || (feature.type === "quantity" && (!Number.isFinite(Number(draft)) || Number(draft) < 0)) || String(value ?? "") === draft} onClick={() => void saveOverride(feature, feature.type === "quantity" ? Number(draft) : draft)} className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"><Check className="h-3.5 w-3.5" /> Save</button>
    </div>;
  };

  return <div className="flex w-full flex-col">
    <SubMenu blocked={busyCode !== null} />
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">Custom Overrides</h2>
        <p className="mt-1 text-sm text-muted">Manage tenant-specific feature values.</p>
      </div>

      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"><span>{error}</span><button type="button" disabled={busyCode !== null} onClick={() => void load()} className="underline">Reload</button></div>}
      {feedback && <p role="status" className="rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">{feedback}</p>}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
        <label className="relative block w-full max-w-lg"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search feature name or code..." className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-sm text-foreground outline-none focus:border-primary" /></label>
        <div className="flex flex-wrap items-center gap-2 text-sm"><label className="text-muted" htmlFor="override-type">Type:</label><select id="override-type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as typeof typeFilter)} className="cursor-pointer rounded-lg border border-border bg-surface px-3 py-2 text-foreground shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"><option value="all">All Types</option><option value="quantity">Quantity</option><option value="boolean">Boolean</option><option value="custom">Custom</option></select><label className="ml-2 text-muted" htmlFor="override-status">Status:</label><select id="override-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className="cursor-pointer rounded-lg border border-border bg-surface px-3 py-2 text-foreground shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"><option value="all">All Statuses</option><option value="override">Overridden</option><option value="plan">Plan Default</option></select></div>
      </div>
      <Card title="">
        {loading ? <div className="space-y-3" aria-label="Loading features">{[0, 1, 2].map((item) => <div key={item} className="h-14 animate-pulse rounded-lg bg-surface-hover" />)}</div> : features.length === 0 ? <div className="rounded-xl border border-dashed border-border p-8 text-center"><ShieldCheck className="mx-auto h-8 w-8 text-muted" /><p className="mt-3 text-sm font-semibold text-foreground">No features registered</p><p className="mt-1 text-xs text-muted">Registered system features will appear here.</p></div> : filteredFeatures.length === 0 ? <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted">No features match this filter.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[920px] border-collapse text-left text-sm"><thead className="bg-surface"><tr className="border-b border-border text-xs uppercase tracking-wide text-muted">{["Feature Name", "Feature Code", "Type", "Plan Default", "Override Value", "Source Status", "Actions"].map((label) => <th key={label} className="px-4 py-4 font-semibold">{label}</th>)}</tr></thead><tbody>{filteredFeatures.map((feature) => {
          const isOverridden = overrides[feature.code] !== undefined;
          const planValue = planValues[feature.code];
          const busy = busyCode === feature.code;
          return <tr key={feature.id} className="border-b border-border last:border-0"><td className="px-4 py-4 font-semibold text-foreground">{feature.name}</td><td className="px-4 py-4"><code className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-muted">{feature.code}</code></td><td className="px-4 py-4"><span className={`rounded-md border px-2 py-1 text-xs font-medium ${feature.type === "quantity" ? "border-warning/40 bg-warning/10 text-warning" : feature.type === "boolean" ? "border-primary/30 bg-primary/10 text-primary" : "border-secondary/30 bg-secondary/10 text-secondary"}`}>{feature.type === "quantity" ? "Quantity" : feature.type === "boolean" ? "Boolean" : "Custom"}</span></td><td className="px-4 py-4 text-muted">{displayValue(planValue, feature.type)}</td><td className="px-4 py-4">{getValueInput(feature, isOverridden)}</td><td className="px-4 py-4"><span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${isOverridden ? "border border-primary/20 bg-primary/10 text-primary" : "bg-surface-hover text-muted"}`}>{isOverridden ? "Overridden" : "Plan Default"}</span></td><td className="px-4 py-4"><div className="flex items-center gap-2">{busy && <Loader2 className="h-4 w-4 animate-spin text-primary" />}{isEditing && <button type="button" title="Reset to plan default" aria-label={`Reset ${feature.name} to plan default`} disabled={!isOverridden || busyCode !== null} onClick={() => void resetOverride(feature)} className="text-xs font-medium text-muted underline disabled:opacity-40">Reset</button>}{feature.type === "boolean" && !isEditing && getValueInput(feature, isOverridden)}</div></td></tr>;
        })}</tbody></table></div>}
      </Card>

      <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-4">
        <Link href={`/superadmin/dashboard/tenant/detailTenant/plan?${new URLSearchParams({ tenantId })}`} className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-hover"><ArrowLeft className="h-4 w-4" />Back</Link>
        <button type="button" disabled={busyCode !== null} onClick={() => setIsEditing((value) => !value)} className="inline-flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-5 py-2 text-sm font-semibold text-primary hover:bg-primary/10 disabled:opacity-50"><Pencil className="h-4 w-4" />{isEditing ? "Done" : "Edit"}</button>
      </div>
    </div>
  </div>;
}
