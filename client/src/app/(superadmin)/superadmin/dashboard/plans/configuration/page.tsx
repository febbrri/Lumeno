"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Layers, Loader2 } from "lucide-react";
import { fetchApi } from "@/lib/api";

interface Plan { id: string; name: string; price: number; billingCycle: string; description: string | null; status: "active" | "inactive" | "archived"; }
interface ApiResponse<T> { data: T; }

export default function PlanConfigurationIndexPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    try {
      const response = await fetchApi("/plans", { signal }) as ApiResponse<Plan[]>;
      if (!signal.aborted) { setPlans(response.data ?? []); setError(null); }
    } catch (requestError) {
      if (!signal.aborted) setError(requestError instanceof Error ? requestError.message : "Failed to load daftar plan.");
    } finally { if (!signal.aborted) setLoading(false); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);

  return <div className="space-y-7">
    <header><h1 className="text-3xl font-extrabold tracking-tight text-foreground">Plan Configuration</h1><p className="mt-1 text-sm text-muted">Select a plan to update its information, status, and included features.</p></header>
    {error && <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
    {loading ? <div className="flex items-center gap-2 py-10 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" />Loading plans...</div> : plans.length === 0 ? <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center text-sm text-muted">No plans available. Create a plan in Master Plans first.</div> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{plans.map((plan) => <Link key={plan.id} href={`/superadmin/dashboard/plans/${encodeURIComponent(plan.id)}/configuration`} className="group rounded-2xl border border-border bg-surface p-5 transition-colors hover:border-primary/40 hover:bg-surface-hover"><div className="flex items-start justify-between gap-3"><span className="rounded-lg bg-primary/10 p-2 text-primary"><Layers className="h-5 w-5" /></span><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${plan.status === "active" ? "bg-success/10 text-success" : plan.status === "inactive" ? "bg-warning/10 text-warning" : "bg-surface-hover text-muted"}`}>{plan.status}</span></div><h2 className="mt-4 text-lg font-bold text-foreground">{plan.name}</h2><p className="mt-1 text-sm text-muted">IDR {Number(plan.price).toLocaleString("en-US")} / {plan.billingCycle === "monthly" ? "month" : "year"}</p><p className="mt-3 line-clamp-2 min-h-10 text-sm text-muted">{plan.description || "No description provided."}</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary">Configure Plan <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" /></span></Link>)}</div>}
  </div>;
}
