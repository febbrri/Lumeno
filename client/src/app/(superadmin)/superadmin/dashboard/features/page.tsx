"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, Flag, Loader2, Pencil, Plus, Search, X } from "lucide-react";
import { fetchApi } from "@/lib/api";

type FeatureType = "boolean" | "quantity" | "custom";
interface Feature { id: string; code: string; name: string; type: FeatureType; description: string | null; }
interface PlanFeature { featureCode: string; }
interface Plan { id: string; name: string; status: string; features: PlanFeature[]; }
interface ApiResponse<T> { data: T; }
interface FeatureForm { name: string; code: string; type: FeatureType; description: string; }
const initialForm: FeatureForm = { name: "", code: "", type: "boolean", description: "" };

function badge(type: FeatureType) {
  return type === "boolean" ? "border-primary/30 bg-primary/10 text-primary" : type === "quantity" ? "border-warning/40 bg-warning/10 text-warning" : "border-secondary/30 bg-secondary/10 text-secondary";
}

export default function MasterFeaturesPage() {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | FeatureType>("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<FeatureForm>(initialForm);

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
      setError(null);
    } catch (requestError) {
      if (!signal?.aborted) setError(requestError instanceof Error ? requestError.message : "Failed to load feature catalog.");
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);

  const filtered = useMemo(() => features.filter((feature) => {
    const matches = `${feature.name} ${feature.code} ${feature.description ?? ""}`.toLowerCase().includes(query.trim().toLowerCase());
    return matches && (typeFilter === "all" || feature.type === typeFilter);
  }), [features, query, typeFilter]);
  const attachedCount = (code: string) => plans.filter((plan) => plan.features?.some((item) => item.featureCode === code)).length;
  const totals = { all: features.length, boolean: features.filter((item) => item.type === "boolean").length, quantity: features.filter((item) => item.type === "quantity").length, custom: features.filter((item) => item.type === "custom").length };

  const createFeature = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = form.code.trim();
    if (form.name.trim().length < 2 || !/^[a-z][a-z0-9_]{1,254}$/.test(code)) { setError("Name must be at least 2 characters. Code must use lowercase snake_case and start with a letter."); return; }
    setSaving(true); setError(null); setNotice(null);
    try {
      await fetchApi("/features", { method: "POST", body: JSON.stringify({ code, name: form.name.trim(), type: form.type, description: form.description.trim() || null }) });
      setCreateOpen(false); setForm(initialForm); setNotice("New feature flag created."); await load();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Failed to create feature."); }
    finally { setSaving(false); }
  };

  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-3xl font-extrabold tracking-tight text-foreground">Feature Flags</h1><p className="mt-1 text-sm text-muted">Manage global platform feature definitions used by Lumeno subscription plans and tenant capabilities.</p></div><button type="button" onClick={() => { setForm(initialForm); setError(null); setCreateOpen(true); }} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-hover"><Plus className="h-4 w-4" />Create Feature</button></header>

    {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"><span className="flex items-center gap-2"><AlertCircle className="h-4 w-4" />{error}</span><button type="button" onClick={() => setError(null)} aria-label="Close"><X className="h-4 w-4" /></button></div>}
    {notice && <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"><span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" />{notice}</span><button type="button" onClick={() => setNotice(null)} aria-label="Close"><X className="h-4 w-4" /></button></div>}

    <nav aria-label="Feature flag views" className="flex gap-6 border-b border-border"><Link href="/superadmin/dashboard/features" className="border-b-2 border-primary px-1 pb-3 text-sm font-semibold text-primary">Master Feature Flags</Link><Link href="/superadmin/dashboard/feature-mapping" className="border-b-2 border-transparent px-1 pb-3 text-sm font-medium text-muted hover:text-primary">Plan-Feature Mapping</Link></nav>

    <div className="grid gap-4 md:grid-cols-3"><div className="rounded-2xl border border-border bg-surface p-5"><p className="text-xs font-bold uppercase tracking-wide text-muted">Total Features</p><div className="mt-2 flex items-baseline gap-2"><strong className="text-3xl text-foreground">{loading ? "—" : totals.all}</strong><span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">Catalog</span></div><p className="mt-2 text-sm text-muted">Registered platform capabilities</p></div><div className="rounded-2xl border border-border bg-surface p-5"><p className="text-xs font-bold uppercase tracking-wide text-muted">Boolean Toggles</p><div className="mt-2 flex items-baseline gap-2"><strong className="text-3xl text-foreground">{loading ? "—" : totals.boolean}</strong><span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">{totals.all ? Math.round(totals.boolean / totals.all * 100) : 0}%</span></div><p className="mt-2 text-sm text-muted">Binary on/off system modules</p></div><div className="rounded-2xl border border-border bg-surface p-5"><p className="text-xs font-bold uppercase tracking-wide text-muted">Limit &amp; Config</p><div className="mt-2 flex items-baseline gap-2"><strong className="text-3xl text-foreground">{loading ? "—" : totals.quantity + totals.custom}</strong><span className="rounded-full bg-warning/10 px-2 py-1 text-xs font-semibold text-warning">{totals.quantity} limits · {totals.custom} custom</span></div><p className="mt-2 text-sm text-muted">Quantity gates and dynamic setups</p></div></div>

    <section className="overflow-hidden rounded-2xl border border-border bg-surface"><div className="flex flex-wrap items-center gap-3 border-b border-border p-4"><label className="relative min-w-60 flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search features or system code..." className="w-full rounded-lg border border-border bg-background py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary" /></label><div className="flex flex-wrap gap-1 rounded-lg bg-surface-hover p-1">{(["all", "boolean", "quantity", "custom"] as const).map((type) => <button key={type} type="button" onClick={() => setTypeFilter(type)} className={`rounded-md px-3 py-1.5 text-xs font-semibold ${typeFilter === type ? "bg-surface text-primary shadow-sm" : "text-muted hover:text-foreground"}`}>{type === "all" ? `All Types (${totals.all})` : `${type[0].toUpperCase()}${type.slice(1)} (${totals[type]})`}</button>)}</div><span className="text-xs text-muted">Showing {filtered.length} of {features.length} feature flags</span></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[850px] border-collapse text-left text-sm"><thead className="bg-surface-hover text-xs font-bold uppercase tracking-wide text-muted"><tr>{["Feature", "System Code", "Type", "Short Description", "Usage", "Actions"].map((heading) => <th key={heading} className="px-4 py-3.5">{heading}</th>)}</tr></thead><tbody>{loading ? Array.from({ length: 6 }, (_, index) => <tr key={index} className="border-t border-border"><td colSpan={6} className="px-4 py-5"><div className="h-5 animate-pulse rounded bg-surface-hover" /></td></tr>) : filtered.length === 0 ? <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">No features match this filter.</td></tr> : filtered.map((feature) => <tr key={feature.id} className="border-t border-border hover:bg-background/70"><td className="px-4 py-4"><div className="flex items-center gap-3"><span className="rounded-lg bg-primary/10 p-2 text-primary"><Flag className="h-4 w-4" /></span><span><strong className="block text-foreground">{feature.name}</strong><small className="text-muted">Platform feature</small></span></div></td><td className="px-4 py-4"><code className="rounded-md border border-border bg-background px-2 py-1 text-xs text-muted">{feature.code}</code></td><td className="px-4 py-4"><span className={`rounded-full border px-3 py-1 text-xs font-semibold ${badge(feature.type)}`}>{feature.type[0].toUpperCase()}{feature.type.slice(1)}</span></td><td className="max-w-sm truncate px-4 py-4 text-muted" title={feature.description ?? ""}>{feature.description || "—"}</td><td className="px-4 py-4"><span className="rounded-md bg-surface-hover px-2.5 py-1 text-xs font-medium text-muted">{attachedCount(feature.code) === plans.length && plans.length > 0 ? "All Plans" : attachedCount(feature.code) === 0 ? "Unused" : `${attachedCount(feature.code)} Plans`}</span></td><td className="px-4 py-4"><div className="flex items-center gap-1"><Link href={`/superadmin/dashboard/feature-mapping?feature=${encodeURIComponent(feature.code)}`} title="View mappings" aria-label={`View mappings for ${feature.name}`} className="rounded-md p-1.5 text-muted hover:bg-primary/10 hover:text-primary"><Eye className="h-4 w-4" /></Link><span className="rounded-md p-1.5 text-muted/50" aria-label="Feature definitions are immutable"><Pencil className="h-4 w-4" /></span></div></td></tr>)}</tbody></table></div>
      <footer className="border-t border-border px-4 py-3 text-xs text-muted">Feature catalog definitions are used by plan configuration and tenant entitlements.</footer>
    </section>

    {createOpen && <div className="fixed inset-0 z-50 flex justify-end bg-black/45" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setCreateOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="create-feature-title" className="flex h-full w-full max-w-[450px] flex-col bg-surface shadow-2xl"><header className="border-b border-border bg-background px-7 py-6"><div className="flex items-start justify-between gap-4"><div><h2 id="create-feature-title" className="text-2xl font-bold text-foreground">Create Feature Flag</h2><p className="mt-1 text-sm text-muted">Register a new capability in the Lumeno core catalog.</p></div><button type="button" disabled={saving} onClick={() => setCreateOpen(false)} aria-label="Close" className="rounded-lg p-1 text-muted hover:bg-surface-hover"><X className="h-5 w-5" /></button></div></header><form onSubmit={createFeature} className="flex min-h-0 flex-1 flex-col"><div className="flex-1 space-y-6 overflow-y-auto px-7 py-6"><label className="block text-sm font-bold uppercase text-foreground">Feature Name<input required minLength={2} maxLength={255} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Advanced Attendance Tracking" className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 text-base font-normal normal-case text-foreground outline-none focus:border-primary" /></label><label className="block text-sm font-bold uppercase text-foreground">System Identifier Code<input required minLength={2} maxLength={255} pattern="[a-z][a-z0-9_]*" value={form.code} onChange={(event) => setForm((current) => ({ ...current, code: event.target.value.toLowerCase() }))} placeholder="attendance_tracking" className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 font-mono text-base font-normal normal-case text-foreground outline-none focus:border-primary" /><small className="mt-2 block font-normal normal-case text-muted">Unique key referenced in code. Lowercase and underscores only.</small></label><label className="block text-sm font-bold uppercase text-foreground">Value Type<select value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value as FeatureType }))} className="mt-2 w-full cursor-pointer appearance-none rounded-xl border border-border bg-surface px-4 py-3 text-base font-normal normal-case text-foreground shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"><option value="boolean">Boolean (Enabled / Disabled toggle)</option><option value="quantity">Quantity (Numeric limit)</option><option value="custom">Custom (Text value)</option></select></label><label className="block text-sm font-bold uppercase text-foreground">Commercial Summary<textarea maxLength={1000} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Brief technical and customer-facing summary of this capability..." className="mt-2 min-h-28 w-full resize-y rounded-xl border border-border bg-background px-4 py-3 text-base font-normal normal-case text-foreground outline-none focus:border-primary" /></label></div><footer className="flex justify-end gap-3 border-t border-border bg-background px-7 py-5"><button type="button" disabled={saving} onClick={() => setCreateOpen(false)} className="rounded-xl border border-border bg-surface px-5 py-3 font-medium text-foreground">Cancel</button><button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground disabled:opacity-50">{saving && <Loader2 className="h-4 w-4 animate-spin" />}{saving ? "Saving..." : "Save Feature"}</button></footer></form></section></div>}
  </div>;
}
