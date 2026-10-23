"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Search, X } from "lucide-react";
import { fetchApi } from "@/lib/api";

type FeatureType = "boolean" | "quantity" | "custom";
type FeatureValue = boolean | number | string;
interface Feature { id: string; code: string; name: string; type: FeatureType; description: string | null; }
interface PlanFeature { featureCode: string; value: FeatureValue; }
interface Plan { id: string; name: string; status: string; features: PlanFeature[]; }
interface ApiResponse<T> { data: T; }

function typeClass(type: FeatureType) {
  return type === "boolean" ? "border-primary/30 bg-primary/10 text-primary" : type === "quantity" ? "border-warning/40 bg-warning/10 text-warning" : "border-secondary/30 bg-secondary/10 text-secondary";
}

export default function PlanFeatureMappingPage() {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyCell, setBusyCell] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const [featureResponse, planResponse] = await Promise.all([
        fetchApi("/features", { signal }) as Promise<ApiResponse<Feature[]>>,
        fetchApi("/plans", { signal }) as Promise<ApiResponse<Plan[]>>,
      ]);
      if (signal?.aborted) return;
      setFeatures(featureResponse.data ?? []);
      setPlans(planResponse.data ?? []);
      const nextDrafts: Record<string, string> = {};
      for (const plan of planResponse.data ?? []) for (const item of plan.features ?? []) nextDrafts[`${plan.id}:${item.featureCode}`] = String(item.value);
      setDrafts(nextDrafts);
      setError(null);
    } catch (requestError) {
      if (!signal?.aborted) setError(requestError instanceof Error ? requestError.message : "Failed to load the feature-plan matrix.");
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);

  const visibleFeatures = useMemo(() => features.filter((feature) => `${feature.name} ${feature.code} ${feature.description ?? ""}`.toLowerCase().includes(query.trim().toLowerCase())), [features, query]);
  const findValue = (plan: Plan, code: string) => plan.features?.find((item) => item.featureCode === code)?.value;

  const mutateCell = async (plan: Plan, feature: Feature, value: FeatureValue | null) => {
    const key = `${plan.id}:${feature.code}`;
    if (busyCell) return;
    setBusyCell(key); setError(null); setNotice(null);
    const previousPlans = plans;
    if (value === null) setPlans((current) => current.map((item) => item.id === plan.id ? { ...item, features: item.features.filter((entry) => entry.featureCode !== feature.code) } : item));
    else setPlans((current) => current.map((item) => {
      if (item.id !== plan.id) return item;
      const exists = item.features.some((entry) => entry.featureCode === feature.code);
      return { ...item, features: exists ? item.features.map((entry) => entry.featureCode === feature.code ? { ...entry, value } : entry) : [...item.features, { featureCode: feature.code, value }] };
    }));
    try {
      const endpoint = `/plans/${encodeURIComponent(plan.id)}/features/${encodeURIComponent(feature.code)}`;
      if (value === null) await fetchApi(endpoint, { method: "DELETE" });
      else await fetchApi(endpoint, { method: "PUT", body: JSON.stringify({ value }) });
      setNotice(`${feature.name} → ${plan.name} updated.`);
    } catch (requestError) {
      setPlans(previousPlans);
      setError(requestError instanceof Error ? requestError.message : "Failed to update the plan feature.");
    } finally { setBusyCell(null); }
  };

  const toggleBoolean = (plan: Plan, feature: Feature) => {
    const current = findValue(plan, feature.code);
    if (current === true) void mutateCell(plan, feature, null);
    else void mutateCell(plan, feature, true);
  };

  const saveValue = (plan: Plan, feature: Feature) => {
    const text = drafts[`${plan.id}:${feature.code}`] ?? "";
    if (feature.type === "quantity") {
      const value = Number(text);
      if (!Number.isInteger(value) || (value < 0 && value !== -1)) { setError("Quantity must be a whole number of zero or more, or -1 for unlimited."); return; }
      void mutateCell(plan, feature, value);
    } else {
      if (!text.trim()) { setError("Custom values cannot be empty."); return; }
      void mutateCell(plan, feature, text);
    }
  };

  const attachFeature = (plan: Plan, feature: Feature) => {
    if (feature.type === "boolean") void mutateCell(plan, feature, true);
    else if (feature.type === "quantity") { setDrafts((current) => ({ ...current, [`${plan.id}:${feature.code}`]: "0" })); void mutateCell(plan, feature, 0); }
    else { setDrafts((current) => ({ ...current, [`${plan.id}:${feature.code}`]: "Standard" })); void mutateCell(plan, feature, "Standard"); }
  };

  return <div className="space-y-6">
    <header><h1 className="text-3xl font-extrabold tracking-tight text-foreground">Feature Flags</h1><p className="mt-1 text-sm text-muted">Configure feature access and limits across subscription plans.</p></header>
    {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"><span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span><button type="button" onClick={() => setError(null)} aria-label="Close"><X className="h-4 w-4" /></button></div>}
    {notice && <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"><span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" />{notice}</span><button type="button" onClick={() => setNotice(null)} aria-label="Close"><X className="h-4 w-4" /></button></div>}
    <nav aria-label="Feature flag views" className="flex gap-6 border-b border-border"><Link href="/superadmin/dashboard/features" className="border-b-2 border-transparent px-1 pb-3 text-sm font-medium text-muted hover:text-primary">Master Feature Flags</Link><Link href="/superadmin/dashboard/feature-mapping" className="border-b-2 border-primary px-1 pb-3 text-sm font-semibold text-primary">Plan-Feature Mapping</Link></nav>
    <section className="overflow-hidden rounded-2xl border border-border bg-surface"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4"><label className="relative block w-full max-w-md"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search features or system code..." className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary" /></label><span className="text-sm text-muted">{visibleFeatures.length} features · {plans.length} plans</span></div>
      {loading ? <div className="space-y-3 p-5">{[0, 1, 2, 3].map((item) => <div key={item} className="h-12 animate-pulse rounded-lg bg-surface-hover" />)}</div> : plans.length === 0 ? <p className="p-10 text-center text-sm text-muted">No plans are available to map.</p> : <div className="overflow-auto"><table className="w-full min-w-[900px] border-collapse text-sm"><thead className="sticky top-0 bg-surface-hover"><tr><th className="sticky left-0 z-10 min-w-64 border-b border-border bg-surface-hover px-4 py-4 text-left text-xs font-bold uppercase tracking-wide text-muted">Feature</th>{plans.map((plan) => <th key={plan.id} className="min-w-52 border-b border-border px-4 py-4 text-left"><span className="block font-bold text-foreground">{plan.name}</span><span className="mt-1 block text-xs font-normal capitalize text-muted">{plan.status}</span></th>)}</tr></thead><tbody>{visibleFeatures.map((feature) => <tr key={feature.id} className="border-b border-border last:border-0"><td className="sticky left-0 z-[1] bg-surface px-4 py-4"><strong className="block text-foreground">{feature.name}</strong><code className="mt-1 inline-block rounded bg-surface-hover px-1.5 py-0.5 text-xs text-muted">{feature.code}</code><span className={`mt-2 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${typeClass(feature.type)}`}>{feature.type}</span></td>{plans.map((plan) => {
        const value = findValue(plan, feature.code);
        const attached = value !== undefined;
        const key = `${plan.id}:${feature.code}`;
        const busy = busyCell === key;
        return <td key={plan.id} className="px-4 py-3"><div className="flex min-h-10 items-center gap-2">{feature.type === "boolean" ? <><button type="button" role="switch" aria-checked={value === true} aria-label={`${feature.name} on ${plan.name}`} disabled={busyCell !== null} onClick={() => toggleBoolean(plan, feature)} className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${value === true ? "bg-primary" : "bg-border"}`}><span className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${value === true ? "translate-x-6" : "translate-x-1"}`} /></button><span className={`text-xs ${value === true ? "font-semibold text-primary" : "text-muted"}`}>{value === true ? "Enabled" : "Not included"}</span></> : attached ? <><input type={feature.type === "quantity" ? "number" : "text"} min={feature.type === "quantity" ? -1 : undefined} step={feature.type === "quantity" ? 1 : undefined} value={drafts[key] ?? String(value)} onChange={(event) => setDrafts((current) => ({ ...current, [key]: event.target.value }))} aria-label={`${feature.name} on ${plan.name}`} className="w-28 rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground" /><button type="button" disabled={busyCell !== null} onClick={() => saveValue(plan, feature)} className="rounded-md bg-primary/10 px-2 py-1.5 text-xs font-semibold text-primary disabled:opacity-50">Save</button><button type="button" disabled={busyCell !== null} onClick={() => void mutateCell(plan, feature, null)} aria-label={`Remove ${feature.name} from ${plan.name}`} title="Remove mapping" className="rounded p-1 text-muted hover:bg-danger/10 hover:text-danger disabled:opacity-50"><X className="h-3.5 w-3.5" /></button></> : <button type="button" disabled={busyCell !== null} onClick={() => attachFeature(plan, feature)} className="rounded-md border border-dashed border-border px-2.5 py-1.5 text-xs font-medium text-muted hover:border-primary hover:text-primary disabled:opacity-50">+ Attach</button>}{busy && <Loader2 className="h-4 w-4 animate-spin text-primary" />}</div></td>;
      })}</tr>)}</tbody></table></div>}
      <footer className="border-t border-border px-4 py-3 text-xs text-muted">Changes apply to plan defaults. Tenant-specific overrides remain higher priority.</footer>
    </section>
  </div>;
}
