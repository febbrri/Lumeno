"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import SubMenu from "@/components/layouts/superadmin/SubMenu";
import PlanTable, { PlanOption } from "@/components/ui/PlanTable";
import PlanSelected from "@/components/ui/PlanSelected";
import { fetchApi } from "@/lib/api";
import { getTenantInvoices, hasOutstandingInvoice } from "@/lib/tenant-invoices";
import { formatPaymentDate } from "@/lib/tenant-invoices";
import Card from "@/components/ui/Card";

interface SubscriptionDetail {
  id: string;
  tenantId: string;
  planId: string;
  status: string;
  planName: string;
  startDate: string;
  endDate: string;
}

interface PlanFeature {
  featureCode: string;
  featureName: string;
  value: boolean | number | string;
}

export default function PlanAndSubscriptionPage() {
  const tenantId = useSearchParams().get('tenantId');
  if (!tenantId) return <p role="alert">No tenant selected. <Link href="/superadmin/dashboard/tenant">Back to Tenants</Link></p>;
  return <PlanAndSubscriptionContent key={tenantId} tenantId={tenantId} />;
}

function PlanAndSubscriptionContent({ tenantId }: { tenantId: string }) {
  const router = useRouter();
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [subscription, setSubscription] = useState<SubscriptionDetail | null>(null);
  const [featureResult, setFeatureResult] = useState<{ planId: string; items: PlanFeature[]; error?: string }>({ planId: '', items: [] });
  const features = featureResult.planId === selectedPlanId ? featureResult.items : [];
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [hasInvoice, setHasInvoice] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const dirty = !!subscription && selectedPlanId !== subscription.planId;

  useEffect(() => {
    const controller = new AbortController();
    const fetchData = async () => {
      try {
        const [plansResponse, subscriptionResponse, invoices] = await Promise.all([
          fetchApi("/plans", { signal: controller.signal }),
          fetchApi(`/subscriptions/${tenantId}`, { signal: controller.signal }),
          getTenantInvoices(tenantId, controller.signal),
        ]);
        if (controller.signal.aborted) return;

        const availablePlans = plansResponse.data ?? [];
        const currentSubscription = subscriptionResponse.data;
        setPlans(availablePlans);
        setSubscription(currentSubscription);
        setSelectedPlanId(currentSubscription.planId);
        setHasInvoice(hasOutstandingInvoice(invoices));
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : "Failed to load plan and subscription.");
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    fetchData();
    return () => controller.abort();
  }, [tenantId]);

  useEffect(() => {
    if (!selectedPlanId) {
      return;
    }

    const controller = new AbortController();
    fetchApi(`/plans/${selectedPlanId}`, { signal: controller.signal })
      .then((response) => { if (!controller.signal.aborted) setFeatureResult({ planId: selectedPlanId, items: response.data.features ?? [] }); })
      .catch(() => { if (!controller.signal.aborted) setFeatureResult({ planId: selectedPlanId, items: [], error: 'Failed to load plan features. Select the plan again to retry.' }); });
    return () => controller.abort();
  }, [selectedPlanId]);

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.id === selectedPlanId) ?? null,
    [plans, selectedPlanId]
  );

  const handleSavePlan = async (continueToPayment = false) => {
    if (!tenantId || !selectedPlanId || !subscription || isSaving || isLoading) return;
    setIsSaving(true);
    setError(null);
    setFeedback(null);

    try {
      if (dirty) {
        if (hasOutstandingInvoice(await getTenantInvoices(tenantId))) {
          setHasInvoice(true);
          setSelectedPlanId(subscription.planId);
          throw new Error("Settle the unpaid invoice before changing the plan.");
        }
        const response = await fetchApi(`/subscriptions/${tenantId}/plan`, {
          method: "PATCH",
          body: JSON.stringify({ planId: selectedPlanId }),
        });
        setSubscription({ ...subscription, ...response.data, planName: selectedPlan?.name ?? subscription.planName });
        setFeedback("Subscription plan updated.");
      }
      if (continueToPayment) router.push(`/superadmin/dashboard/tenant/detailTenant/pembayaran?${new URLSearchParams({ tenantId })}`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Failed to update the plan.");
    } finally {
      setIsSaving(false);
    }
  };

  const updateSubscriptionStatus = async (status: 'active' | 'canceled') => {
    if (!subscription || isSaving || dirty) return;
    setIsSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const response = await fetchApi(`/subscriptions/${tenantId}/status`, {
        method: 'PATCH', body: JSON.stringify({ status }),
      });
      setSubscription({ ...subscription, ...response.data });
      setConfirmCancel(false);
      setFeedback(status === 'canceled' ? 'Subscription canceled. Billing history is retained.' : 'Subscription activated. You can create invoices in the Payments tab.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Failed to update subscription status.');
    } finally { setIsSaving(false); }
  };

  return (
    <div className="flex w-full flex-col">
      <SubMenu blocked={dirty || isSaving} />

      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            Plan &amp; Subscription
          </h2>
          <p className="mt-1 text-sm text-muted">
            Select a plan, review subscription features and dates, or cancel this tenant subscription.
          </p>
        </div>

        {isLoading && <p className="text-sm text-muted">Loading plan and subscription...</p>}
        {error && <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
        {feedback && <p className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">{feedback}</p>}
        {dirty && <p className="text-sm text-muted">Your selection has not been saved. Select Save Plan or Continue to save it.</p>}
        {hasInvoice && <p className="text-sm text-muted">An unpaid invoice exists. The plan cannot be changed until it is settled.</p>}
        {subscription && (
          <Card title="Tenant Subscription">
            <dl className="grid gap-4 text-sm sm:grid-cols-3">
              <div><dt className="text-muted">Current Plan</dt><dd className="mt-1 font-semibold">{subscription.planName}</dd></div>
              <div><dt className="text-muted">Subscription Status</dt><dd className="mt-1 font-semibold">{({ active: 'Active', trial: 'Trial', canceled: 'Canceled', past_due: 'Past due' } as Record<string, string>)[subscription.status] ?? subscription.status}</dd></div>
              <div><dt className="text-muted">Subscription Period</dt><dd className="mt-1 font-semibold">{formatPaymentDate(subscription.startDate)} – {formatPaymentDate(subscription.endDate)}</dd></div>
            </dl>
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-4">
              {subscription.status !== 'active' && <button type="button" disabled={isSaving || dirty} onClick={() => updateSubscriptionStatus('active')} className="rounded-lg border border-success/30 px-4 py-2 text-sm text-success disabled:opacity-50">Activate Subscription</button>}
              {subscription.status !== 'canceled' && <button type="button" disabled={isSaving || dirty} onClick={() => setConfirmCancel(true)} className="rounded-lg border border-danger/30 px-4 py-2 text-sm text-danger disabled:opacity-50">Cancel Subscription</button>}
            </div>
            {confirmCancel && <div role="group" aria-label="Confirm subscription cancellation" className="mt-4 space-y-3 text-sm">
              <p>Cancel the {subscription.planName} subscription? Previously issued invoices will be retained.</p>
              <button type="button" disabled={isSaving} onClick={() => updateSubscriptionStatus('canceled')} className="mr-3 rounded-lg bg-danger px-4 py-2 text-white disabled:opacity-50">Yes, Cancel</button>
              <button type="button" disabled={isSaving} onClick={() => setConfirmCancel(false)}>Keep Subscription</button>
            </div>}
          </Card>
        )}

        <PlanTable
          plans={plans}
          selectedPlanId={selectedPlanId}
          currentPlanId={subscription?.planId}
          disabled={isLoading || isSaving || hasInvoice || !subscription}
          onSelectPlan={(id) => { if (!isLoading && !isSaving && !hasInvoice && subscription) setSelectedPlanId(id); }}
        />

        <div className="mt-8">
          <PlanSelected selectedPlan={selectedPlan} features={features} isCurrentPlan={selectedPlanId === subscription?.planId} loading={!!selectedPlanId && featureResult.planId !== selectedPlanId} error={featureResult.planId === selectedPlanId ? featureResult.error : null} />
        </div>

        <div className="mt-8 border-t border-border pt-5">
          <div className="flex items-center justify-between gap-3">
            <Link
              href={`/superadmin/dashboard/tenant/detailTenant${tenantId ? `?tenantId=${tenantId}` : ""}`}
              className="rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
            >
              Back
            </Link>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleSavePlan()}
                disabled={isSaving || isLoading || !subscription || hasInvoice || !dirty}
                className="rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving ? "Saving..." : "Save Plan"}
              </button>
              <button
                type="button"
                onClick={() => handleSavePlan(true)}
                disabled={isSaving || isLoading || !subscription || !selectedPlanId}
                className="rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover inline-flex items-center gap-1.5"
              >
                <span>Continue</span>
                <span>-&gt;</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
