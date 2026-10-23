"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAuthStore } from "@/features/auth/store/useAuthStore";
import {
  ActivityList,
  QuickActions,
  SectionHeading,
  StatsRow,
  TenantInfoStrip,
  WelcomeCard,
} from "@/components/tenant/DashboardWidgets";
import {
  LATEST_ACTIVITIES,
  fetchTenantDashboard,
  formatCount,
  formatJoinedDate,
  formatShortId,
  getFirstName,
  getGreeting,
  getInitials,
  type TenantDashboardData,
} from "@/lib/tenant-dashboard";

export default function TenantDashboardPage() {
  const params = useParams<{ tenantSlug: string }>();
  const user = useAuthStore((state) => state.user);
  const tenantId = user?.tenantId ?? null;
  const [data, setData] = useState<TenantDashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tenantId) return;

    const controller = new AbortController();

    fetchTenantDashboard(tenantId, controller.signal)
      .then((result) => {
        setData(result);
        setError(null);
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : "Gagal memuat dashboard");
      });

    return () => controller.abort();
  }, [tenantId]);

  const base = `/${params.tenantSlug}/dashboard`;
  const stats = data?.stats;
  const tenant = data?.tenant;

  return (
    <div className="space-y-6">
      {error && (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      <WelcomeCard
        greeting={getGreeting(new Date().getHours())}
        firstName={getFirstName(user?.name)}
        initials={getInitials(user?.name)}
        tenantName={tenant?.name ?? ""}
      />

      <TenantInfoStrip
        shortId={formatShortId(tenant?.id)}
        slug={tenant?.slug ?? params.tenantSlug}
        joined={formatJoinedDate(tenant?.createdAt)}
        status={tenant?.status}
      />

      <StatsRow
        mentors={formatCount(stats?.activeMentors)}
        students={formatCount(stats?.activeStudents)}
        courses={formatCount(stats?.totalCourses)}
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="lg:col-span-8">
          <SectionHeading>Quick Actions</SectionHeading>
          <QuickActions base={base} />
        </section>

        <section className="lg:col-span-4">
          <SectionHeading>Latest Activities</SectionHeading>
          <ActivityList activities={LATEST_ACTIVITIES} />
        </section>
      </div>
    </div>
  );
}
