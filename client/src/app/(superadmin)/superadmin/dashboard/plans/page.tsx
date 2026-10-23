"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Check, CheckCircle2, Clock3, MoreVertical, Plus, X } from "lucide-react";
import { fetchApi } from "@/lib/api";

type PlanStatus = "active" | "inactive" | "archived";
type BillingCycle = "monthly" | "yearly";
type FeatureValue = boolean | number | string;
type FeatureType = "boolean" | "quantity" | "custom";
interface Feature { id: string; code: string; name: string; description?: string | null; type: FeatureType; }
interface PlanFeature { featureCode: string; featureName: string; featureType: FeatureType; value: FeatureValue; }
interface Plan { id: string; name: string; price: number; billingCycle: BillingCycle; description: string | null; status: PlanStatus; features: PlanFeature[]; }
interface ApiResponse<T> { data: T; }
interface TenantPage { items: Array<{ planName: string | null }>; pagination?: { totalItems: number }; }
interface PlanForm { name: string; price: string; billingCycle: BillingCycle; description: string; status: PlanStatus; }

const EMPTY_FORM: PlanForm = { name: "", price: "", billingCycle: "monthly", description: "", status: "active" };
const STATUS_LABEL: Record<PlanStatus, string> = { active: "Active", inactive: "Inactive", archived: "Archived" };

function currency(value: number) { return `IDR ${Number(value).toLocaleString("en-US")}`; }
function featureValue(value: FeatureValue, type: FeatureType) {
  if (typeof value === "boolean") return value ? "Enabled" : "Disabled";
  if (type === "quantity" && value === -1) return "Unlimited";
  return String(value);
}
function statusClass(status: PlanStatus) {
  return status === "active" ? "bg-success/10 text-success" : status === "inactive" ? "bg-warning/10 text-warning" : "bg-surface-hover text-muted";
}

export default function MasterPlansPage() {
  const router = useRouter();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [features, setFeatures] = useState<Feature[]>([]);
  const [tenantCounts, setTenantCounts] = useState<Record<string, number>>({});
  const [tenantTotal, setTenantTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState<"all" | PlanStatus>("all");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Plan | null>(null);
  const [form, setForm] = useState<PlanForm>(EMPTY_FORM);
  const [draftValues, setDraftValues] = useState<Record<string, string | boolean | number>>({});
  const [confirmStatus, setConfirmStatus] = useState<PlanStatus | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const [plansResponse, featureResponse, tenantResponse] = await Promise.all([
        fetchApi("/plans", { signal }) as Promise<ApiResponse<Plan[]>>,
        fetchApi("/features", { signal }) as Promise<ApiResponse<Feature[]>>,
        fetchApi("/tenants?page=1&limit=100", { signal }) as Promise<ApiResponse<TenantPage>>,
      ]);
      if (signal?.aborted) return;
      const nextPlans = plansResponse.data ?? [];
      setPlans(nextPlans);
      setFeatures(featureResponse.data ?? []);
      setTenantTotal(tenantResponse.data?.pagination?.totalItems ?? tenantResponse.data?.items?.length ?? 0);
      setTenantCounts((tenantResponse.data?.items ?? []).reduce<Record<string, number>>((result, tenant) => {
        if (tenant.planName) result[tenant.planName] = (result[tenant.planName] ?? 0) + 1;
        return result;
      }, {}));
      setError(null);
    } catch (requestError) {
      if (!signal?.aborted) setError(requestError instanceof Error ? requestError.message : "Failed to load data plan.");
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);

  const visiblePlans = useMemo(() => statusFilter === "all" ? plans : plans.filter((plan) => plan.status === statusFilter), [plans, statusFilter]);
  const activePlans = plans.filter((plan) => plan.status === "active");
  const openCreate = () => { setForm(EMPTY_FORM); setError(null); setCreateOpen(true); };
  const openEdit = async (plan: Plan) => {
    setBusy(true); setError(null);
    try {
      const response = await fetchApi(`/plans/${encodeURIComponent(plan.id)}`) as ApiResponse<Plan>;
      const detail = response.data;
      setEditing(detail);
      setForm({ name: detail.name, price: String(detail.price), billingCycle: detail.billingCycle, description: detail.description ?? "", status: detail.status });
      setDraftValues(Object.fromEntries((detail.features ?? []).map((item) => [item.featureCode, item.value])));
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Failed to load plan configuration."); }
    finally { setBusy(false); }
  };

  const createPlan = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim() || Number(form.price) < 0 || !Number.isFinite(Number(form.price))) { setError("Enter a plan name and a price of zero or more."); return; }
    setBusy(true); setError(null);
    try {
      const response = await fetchApi("/plans", { method: "POST", body: JSON.stringify({ name: form.name.trim(), price: Number(form.price), billingCycle: form.billingCycle, description: form.description.trim() || null }) }) as ApiResponse<Plan>;
      setCreateOpen(false);
      setNotice(`Plan ${response.data.name} created. Add features from plan configuration.`);
      await load();
      await openEdit(response.data);
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Failed to create plan."); }
    finally { setBusy(false); }
  };

  const updateMeta = async () => {
    if (!editing) return;
    if (!form.name.trim() || !Number.isFinite(Number(form.price)) || Number(form.price) < 0) { setError("Enter a plan name and a price of zero or more."); return; }
    setBusy(true); setError(null);
    try {
      await fetchApi(`/plans/${encodeURIComponent(editing.id)}`, { method: "PATCH", body: JSON.stringify({ name: form.name.trim(), price: Number(form.price), billingCycle: form.billingCycle, description: form.description.trim() || null }) });
      setNotice("Plan information updated."); await load();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Failed to update plan information."); }
    finally { setBusy(false); }
  };

  const saveFeature = async (feature: Feature) => {
    if (!editing) return;
    const draft = draftValues[feature.code];
    let value: FeatureValue;
    if (feature.type === "boolean") value = Boolean(draft);
    else if (feature.type === "quantity") {
      value = draft === "-1" ? -1 : Number(draft);
      if (!Number.isInteger(value) || (value < 0 && value !== -1)) { setError("Quantity must be a whole number of zero or more, or -1 for unlimited."); return; }
    } else {
      value = String(draft ?? "").trim();
      if (!value) { setError("Custom values cannot be empty."); return; }
    }
    setBusy(true); setError(null);
    try {
      await fetchApi(`/plans/${encodeURIComponent(editing.id)}/features/${encodeURIComponent(feature.code)}`, { method: "PUT", body: JSON.stringify({ value }) });
      setNotice(`Feature ${feature.name} saved.`); await openEdit(editing); await load();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Failed to save feature."); }
    finally { setBusy(false); }
  };

  const removeFeature = async (feature: Feature) => {
    if (!editing) return;
    setBusy(true); setError(null);
    try {
      await fetchApi(`/plans/${encodeURIComponent(editing.id)}/features/${encodeURIComponent(feature.code)}`, { method: "DELETE" });
      setNotice(`Feature ${feature.name} removed from the plan.`); await openEdit(editing); await load();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Failed to remove feature."); }
    finally { setBusy(false); }
  };

  const changeStatus = async (status: PlanStatus) => {
    if (!editing) return;
    setBusy(true); setError(null);
    try {
      await fetchApi(`/plans/${encodeURIComponent(editing.id)}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      setNotice(`Status ${editing.name} diubah to ${STATUS_LABEL[status]}.`); setConfirmStatus(null); setEditing(null); await load();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : "Failed to update plan status diperbarui."); }
    finally { setBusy(false); }
  };

  const distributionTotal = Math.max(tenantTotal, Object.values(tenantCounts).reduce((sum, count) => sum + count, 0));

  return <div className="space-y-8">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h1 className="text-3xl font-extrabold tracking-tight text-foreground">Plans</h1><p className="mt-1 text-muted">Manage subscription plans available for Lumeno tenants.</p></div><button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground shadow-sm hover:bg-primary-hover"><Plus className="h-5 w-5" />Create Plan</button></header>

    {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"><span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{error}</span><button type="button" onClick={() => setError(null)} aria-label="Close" className="p-1"><X className="h-4 w-4" /></button></div>}
    {notice && <div role="status" className="flex items-center justify-between gap-3 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success"><span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4" />{notice}</span><button type="button" onClick={() => setNotice(null)} aria-label="Close" className="p-1"><X className="h-4 w-4" /></button></div>}

    <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8"><h2 className="text-xl font-bold text-foreground">Tenant Plan Distribution</h2>{loading ? <div className="mt-6 h-32 animate-pulse rounded-xl bg-surface-hover" /> : activePlans.length === 0 ? <p className="mt-5 text-sm text-muted">No active plans available.</p> : <div className="mt-6 space-y-5">{[...activePlans].sort((a, b) => (tenantCounts[b.name] ?? 0) - (tenantCounts[a.name] ?? 0)).map((plan, index) => {
      const count = tenantCounts[plan.name] ?? 0; const percent = distributionTotal ? Math.round(count / distributionTotal * 1000) / 10 : 0;
      return <div key={plan.id}><div className="mb-2 flex items-center justify-between gap-3 text-sm"><span className="font-medium text-foreground">{plan.name}</span><span className="text-muted">{count} tenants ({percent}%)</span></div><div className="h-2.5 overflow-hidden rounded-full bg-surface-hover"><div className={`h-full rounded-full ${index === 0 ? "bg-primary" : index === 1 ? "bg-primary/80" : "bg-warning"}`} style={{ width: `${percent}%` }} /></div></div>;
    })}</div>}</section>

    <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex flex-wrap gap-2">{(["all", "active", "inactive", "archived"] as const).map((status) => <button key={status} type="button" onClick={() => setStatusFilter(status)} className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${statusFilter === status ? "bg-primary text-primary-foreground" : "border border-border bg-surface text-muted hover:text-foreground"}`}>{status === "all" ? "All Plans" : STATUS_LABEL[status]}</button>)}</div><span className="text-sm text-muted">{visiblePlans.length} plans</span></div>

    {loading ? <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((item) => <div key={item} className="h-[440px] animate-pulse rounded-2xl border border-border bg-surface" />)}</div> : visiblePlans.length === 0 ? <div className="rounded-2xl border border-dashed border-border bg-surface px-6 py-16 text-center"><p className="font-semibold text-foreground">No plans found</p><p className="mt-1 text-sm text-muted">No plans with this status.</p></div> : <div className="grid items-start gap-6 md:grid-cols-2 xl:grid-cols-4">{visiblePlans.map((plan) => {
      const attached = plan.features ?? [];
      const count = tenantCounts[plan.name] ?? 0;
      return <article key={plan.id} className={`flex min-h-[440px] flex-col rounded-2xl border bg-surface p-6 shadow-2xs ${plan.status === "archived" ? "border-dashed border-border text-muted" : "border-border"}`}>
        <div className="flex items-center justify-between gap-2"><span className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass(plan.status)}`}>{plan.status === "archived" ? "Archived / Inactive" : STATUS_LABEL[plan.status]}</span><button type="button" onClick={() => router.push(`/superadmin/dashboard/plans/${encodeURIComponent(plan.id)}/configuration`)} aria-label={`Options for ${plan.name}`} className="rounded-lg p-1.5 text-muted hover:bg-surface-hover hover:text-foreground"><MoreVertical className="h-5 w-5" /></button></div>
        <h3 className="mt-5 text-xl font-extrabold text-foreground">{plan.name}</h3>
        <div className="mt-3"><span className="text-3xl font-extrabold text-foreground">{plan.price === 0 ? "Free" : currency(plan.price)}</span><span className="ml-1 text-sm text-muted">/ {plan.billingCycle === "monthly" ? "mo" : "yr"}</span></div>
        <p className="mt-1 text-xs text-muted">{plan.billingCycle === "monthly" ? "Monthly billing" : "Yearly billing"}</p>
        <p className="mt-4 min-h-12 text-sm leading-relaxed text-muted">{plan.description || "No description provided."}</p>
        <div className="my-4 border-t border-border" /><h4 className="text-xs font-bold uppercase tracking-wide text-muted">Included Modules</h4>
        <ul className="mt-3 flex-1 space-y-3">{attached.slice(0, 4).map((feature) => <li key={feature.featureCode} className="flex items-start gap-2 text-sm text-foreground"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>{feature.featureName}: {featureValue(feature.value, feature.featureType)}</span></li>)}</ul>
        {attached.length > 4 && <span className="mt-3 w-fit rounded-md bg-primary/5 px-2.5 py-1.5 text-xs font-semibold text-primary">+ {attached.length - 4} more features</span>}
        {attached.length === 0 && <p className="mt-3 flex-1 text-sm text-muted">No features configured.</p>}
        <div className="my-5 border-t border-border" />
        {plan.status === "archived" ? <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs text-muted"><span>{count} tenant{count === 1 ? "" : "s"}</span><span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />View History</span></div> : <button type="button" onClick={() => router.push(`/superadmin/dashboard/plans/${encodeURIComponent(plan.id)}/configuration`)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-primary px-4 py-3 text-sm font-semibold text-primary hover:bg-primary/5">View Configuration <ArrowRight className="h-4 w-4" /></button>}
      </article>;
    })}</div>}

    {(createOpen || editing) && <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) { setCreateOpen(false); setEditing(null); } }}>
      <section role="dialog" aria-modal="true" aria-labelledby="plan-dialog-title" className="flex h-full w-full max-w-[450px] flex-col bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-7 py-5"><h2 id="plan-dialog-title" className="text-2xl font-bold text-foreground">{createOpen ? "Create Plan" : `Configure ${editing?.name ?? "Plan"}`}</h2><button type="button" disabled={busy} onClick={() => { setCreateOpen(false); setEditing(null); }} aria-label="Close" className="rounded-lg p-2 text-muted hover:bg-surface-hover"><X className="h-5 w-5" /></button></div>
        {createOpen ? <form onSubmit={createPlan} className="flex min-h-0 flex-1 flex-col"><div className="flex-1 space-y-6 overflow-y-auto px-7 py-6">
          <h3 className="text-sm font-bold uppercase tracking-wide text-primary">Section 1 — Basic Information</h3>
          <label className="block text-sm font-medium text-foreground">Plan Name <span className="text-danger">*</span><input required minLength={2} maxLength={255} value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} placeholder="e.g. Pro Tier Plus" className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none focus:border-primary" /></label>
          <label className="block text-sm font-medium text-foreground">Description<textarea maxLength={1000} value={form.description} onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))} placeholder="Brief commercial and pedagogical summary of this plan..." className="mt-2 min-h-28 w-full resize-y rounded-xl border border-border bg-background px-4 py-3 text-foreground outline-none focus:border-primary" /></label>
          <label className="flex items-center justify-between gap-4 border-b border-border pb-6"><span className="text-sm font-medium text-foreground">Initial Status<small className="mt-1 block text-muted">Available immediately for tenant selection</small></span><input aria-label="Initial status active" type="checkbox" checked={form.status === "active"} onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.checked ? "active" : "inactive" }))} className="h-5 w-5 accent-primary" /></label>
          <h3 className="text-sm font-bold uppercase tracking-wide text-primary">Section 2 — Pricing &amp; Commercial Terms</h3>
          <label className="block text-sm font-medium text-foreground">Price Currency &amp; Value (Rp)<div className="mt-2 flex items-center rounded-xl border border-border bg-background px-4"><span className="text-muted">Rp</span><input required type="number" min="0" max="99999999.99" step="0.01" value={form.price} onChange={(event) => setForm((prev) => ({ ...prev, price: event.target.value }))} placeholder="299.000" className="w-full bg-transparent px-3 py-3 text-foreground outline-none" /></div></label>
          <label className="block text-sm font-medium text-foreground">Billing Cycle Model<select value={form.billingCycle} onChange={(event) => setForm((prev) => ({ ...prev, billingCycle: event.target.value as BillingCycle }))} className="mt-2 w-full cursor-pointer appearance-none rounded-xl border border-border bg-surface px-4 py-3 text-foreground shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
        </div><footer className="flex justify-end gap-3 border-t border-border px-7 py-5"><button type="button" disabled={busy} onClick={() => setCreateOpen(false)} className="rounded-xl border border-border px-5 py-3 font-medium text-foreground">Cancel</button><button type="submit" disabled={busy} className="rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Saving..." : "Save & Configure Features"}</button></footer></form> : editing && <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-7 overflow-y-auto px-7 py-6"><section className="space-y-4"><h3 className="text-sm font-bold uppercase tracking-wide text-primary">General Config</h3>
            <label className="block text-sm font-medium">Plan Name<input value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary" /></label>
            <label className="block text-sm font-medium">Price (Rp)<input type="number" min="0" step="0.01" value={form.price} onChange={(event) => setForm((prev) => ({ ...prev, price: event.target.value }))} className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary" /></label>
            <label className="block text-sm font-medium">Billing Cycle<select value={form.billingCycle} onChange={(event) => setForm((prev) => ({ ...prev, billingCycle: event.target.value as BillingCycle }))} className="mt-2 w-full cursor-pointer appearance-none rounded-xl border border-border bg-surface px-4 py-3 text-foreground shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
            <label className="block text-sm font-medium">Description<textarea value={form.description} onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))} className="mt-2 min-h-20 w-full rounded-xl border border-border bg-background px-4 py-3" /></label>
            <button type="button" disabled={busy} onClick={() => void updateMeta()} className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">Save General Config</button>
          </section>
          <section className="space-y-4 border-t border-border pt-6"><h3 className="text-sm font-bold uppercase tracking-wide text-primary">Features &amp; Limits</h3>{features.length === 0 ? <p className="text-sm text-muted">No master features available.</p> : features.map((feature) => {
            const attached = editing.features?.some((item) => item.featureCode === feature.code) ?? false;
            const val = draftValues[feature.code];
            return <div key={feature.code} className="rounded-xl border border-border p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-foreground">{feature.name}</p><code className="text-xs text-muted">{feature.code} · {feature.type}</code></div>{attached && <button type="button" disabled={busy} onClick={() => void removeFeature(feature)} className="text-xs font-medium text-danger underline">Remove</button>}</div>
              <div className="mt-3 flex items-center gap-3">{feature.type === "boolean" ? <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(val)} onChange={(event) => setDraftValues((prev) => ({ ...prev, [feature.code]: event.target.checked }))} className="h-4 w-4 accent-primary" />Enabled</label> : <input type={feature.type === "quantity" ? "number" : "text"} min={feature.type === "quantity" ? -1 : undefined} step={feature.type === "quantity" ? 1 : undefined} value={String(val ?? "")} onChange={(event) => setDraftValues((prev) => ({ ...prev, [feature.code]: event.target.value }))} placeholder={feature.type === "quantity" ? "Quantity (or -1 unlimited)" : "Custom value"} className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" />}<button type="button" disabled={busy} onClick={() => void saveFeature(feature)} className="rounded-lg border border-primary/30 px-3 py-2 text-xs font-semibold text-primary disabled:opacity-50">{attached ? "Update" : "Add feature"}</button></div>
            </div>;
          })}</section>
          <section className="space-y-3 border-t border-border pt-6"><h3 className="text-sm font-bold uppercase tracking-wide text-primary">Availability</h3><p className="text-sm text-muted">Changing status affects whether new tenants can select this plan. Existing subscribers keep their access.</p><button type="button" onClick={() => setConfirmStatus("active")} disabled={form.status === "active" || busy} className="mr-2 rounded-lg border border-success/30 px-3 py-2 text-sm text-success disabled:opacity-40">Set Active</button><button type="button" onClick={() => setConfirmStatus("inactive")} disabled={form.status === "inactive" || busy} className="mr-2 rounded-lg border border-warning/30 px-3 py-2 text-sm text-warning disabled:opacity-40">Set Inactive</button><button type="button" onClick={() => setConfirmStatus("archived")} disabled={form.status === "archived" || busy} className="rounded-lg border border-border px-3 py-2 text-sm text-muted disabled:opacity-40">Archive Plan</button></section>
          </div><footer className="flex justify-end border-t border-border px-7 py-5"><button type="button" disabled={busy} onClick={() => setEditing(null)} className="rounded-xl border border-border px-5 py-3 font-medium text-foreground">Done</button></footer>
        </div>}
        {confirmStatus && editing && <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/40 p-5"><div role="alertdialog" aria-modal="true" className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-2xl"><h3 className="text-lg font-bold text-foreground">{confirmStatus === "archived" ? "Archive this plan?" : `Set plan ${STATUS_LABEL[confirmStatus]}?`}</h3><p className="mt-3 text-sm leading-relaxed text-muted">{confirmStatus === "archived" ? "Archiving prevents new tenant sign-ups for this plan. Existing subscribers retain access and subscription history." : "This changes whether new tenants can select the plan. Existing subscribers retain their current subscription."}</p><div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setConfirmStatus(null)} className="rounded-lg border border-border px-4 py-2 text-sm">Cancel</button><button type="button" disabled={busy} onClick={() => void changeStatus(confirmStatus)} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Updating..." : "Confirm"}</button></div></div></div>}
      </section>
    </div>}
  </div>;
}
