"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SubMenu from "@/components/layouts/superadmin/SubMenu";
import Card from "@/components/ui/Card";
import { fetchApi } from "@/lib/api";
import { recallTenant } from "@/lib/tenant-onboarding";
import { findTenantSummary } from "@/lib/tenant-details";
import { GraduationCap, Cloud, CheckCircle2, AlertCircle } from "lucide-react";

interface TenantProfile {
  name: string;
  logoUrl: string | null;
  description: string | null;
}

interface AdminData {
  id?: string;
  name: string;
  email: string;
  role: string;
}

interface QuotaData {
  studentsUsed: number;
  studentsLimit: number;
  teachersUsed: number;
  teachersLimit: number;
  storageUsedGb: number;
  storageLimitGb: number;
  storageDocGb: number;
  storageMediaGb: number;
}

/** Shape of each quota item returned by /tenants/:id/detail */
interface TenantQuotaUsage {
  featureCode: string;
  label: string;
  unit: string;
  used: number;
  limit: number | null;
  unlimited: boolean;
  configured: boolean;
  percentUsed: number | null;
  source: string;
}

export default function DetailTenantPage() {
  const tenantId = useSearchParams().get("tenantId");
  if (!tenantId) {
    return (
      <p role="alert" className="p-6 text-sm text-danger">
        No tenant selected.{" "}
        <Link href="/superadmin/dashboard/tenant" className="underline font-semibold">
          Back to Tenants
        </Link>
      </p>
    );
  }
  return <DetailTenantContent key={tenantId} tenantId={tenantId} />;
}

function DetailTenantContent({ tenantId }: { tenantId: string }) {
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);

  // Mode Edit & Data Form
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Field Akun Admin yang bisa diedit
  const [adminData, setAdminData] = useState<AdminData>({
    name: "Shaka",
    email: "admin@smklumeno.sch.id",
    role: "Admin Tenant",
  });

  // Draft nilai saat mode ubah data
  const [draftProfile, setDraftProfile] = useState({ name: "", description: "" });
  const [draftAdmin, setDraftAdmin] = useState({ name: "", email: "" });

  // Tenant quota and capacity data.
  const [quotas, setQuotas] = useState<QuotaData>({
    studentsUsed: 80,
    studentsLimit: 100,
    teachersUsed: 50,
    teachersLimit: 100,
    storageUsedGb: 14.2,
    storageLimitGb: 20,
    storageDocGb: 8.5,
    storageMediaGb: 5.7,
  });

  useEffect(() => {
    const controller = new AbortController();
    const fetchDetail = async () => {
      try {
        setIsLoading(true);
        const profileResponse = await fetchApi(`/tenants/${tenantId}/profile`, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setProfile(profileResponse.data);

        try {
          const detailResponse = await fetchApi(`/tenants/${tenantId}/detail`, {
            signal: controller.signal,
          });
          if (detailResponse?.data?.admin) {
            setAdminData({
              id: detailResponse.data.admin.id,
              name: detailResponse.data.admin.name || "Shaka",
              email: detailResponse.data.admin.email || "admin@smklumeno.sch.id",
              role: "Admin Tenant",
            });
          }
          if (detailResponse?.data?.quotas) {
            const rawQuotas: TenantQuotaUsage[] = detailResponse.data.quotas;
            const studentsQ = rawQuotas.find((q) => q.featureCode?.includes("student"));
            const staffQ = rawQuotas.find((q) => q.featureCode?.includes("admin") || q.featureCode?.includes("staff"));
            const storageQ = rawQuotas.find((q) => q.featureCode?.includes("storage"));

            setQuotas((prev) => ({
              ...prev,
              studentsUsed: studentsQ?.used ?? prev.studentsUsed,
              studentsLimit: studentsQ?.limit ?? prev.studentsLimit,
              teachersUsed: staffQ?.used ?? prev.teachersUsed,
              teachersLimit: staffQ?.limit ?? prev.teachersLimit,
              storageUsedGb: storageQ?.used ?? prev.storageUsedGb,
              storageLimitGb: storageQ?.limit ?? prev.storageLimitGb,
            }));
          }
        } catch {
          const registration = recallTenant(tenantId);
          if (registration?.admin) {
            setAdminData({
              name: registration.admin.name,
              email: registration.admin.email,
              role: "Admin Tenant",
            });
          }
        }

        try {
          const tenant = await findTenantSummary(tenantId, profileResponse.data.name, controller.signal);
          if (tenant) setSlug(tenant.slug);
        } catch {
          const registration = recallTenant(tenantId);
          if (registration?.tenant?.slug) setSlug(registration.tenant.slug);
        }
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : "Failed to load tenant details.");
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    fetchDetail();
    return () => controller.abort();
  }, [tenantId]);

  const handleSaveData = async () => {
    if (!tenantId || isSaving) return;

    if (draftProfile.name.trim().length < 3) {
      setError("Organization name must be at least 3 characters.");
      return;
    }
    if (!draftAdmin.name.trim() || draftAdmin.name.trim().length < 3) {
      setError("Admin full name must be at least 3 characters.");
      return;
    }
    if (!draftAdmin.email.trim() || !draftAdmin.email.includes("@")) {
      setError("Format email admin tidak valid.");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const responseTenant = await fetchApi(`/tenants/${tenantId}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: draftProfile.name.trim(),
          description: draftProfile.description || null,
        }),
      });
      setProfile(responseTenant.data);

      if (adminData.id) {
        await fetchApi(`/tenants/${tenantId}/users/${adminData.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: draftAdmin.name.trim(),
            email: draftAdmin.email.trim(),
          }),
        });
      }

      setAdminData((prev) => ({
        ...prev,
        name: draftAdmin.name.trim(),
        email: draftAdmin.email.trim(),
      }));

      setIsEditing(false);
      setFeedback("Data lembaga dan akun admin berhasil diperbarui.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Failed to update tenant details.");
    } finally {
      setIsSaving(false);
    }
  };

  const studentPercent = Math.min(100, Math.round((quotas.studentsUsed / quotas.studentsLimit) * 100));
  const teacherPercent = Math.min(100, Math.round((quotas.teachersUsed / quotas.teachersLimit) * 100));
  const storagePercent = Math.min(100, Math.round((quotas.storageUsedGb / quotas.storageLimitGb) * 100));

  const studentRemaining = Math.max(0, quotas.studentsLimit - quotas.studentsUsed);
  const teacherRemaining = Math.max(0, quotas.teachersLimit - quotas.teachersUsed);
  const storageRemaining = Math.max(0, +(quotas.storageLimitGb - quotas.storageUsedGb).toFixed(1));

  return (
    <div className="flex w-full flex-col">
      <SubMenu blocked={isEditing || isSaving} />

      <div className="space-y-6">
        {feedback && (
          <div className="p-3.5 rounded-xl bg-success/10 border border-success/30 text-sm text-success flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-success" />
            <span>{feedback}</span>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-danger/10 border border-danger/30 text-sm text-danger flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-danger" />
            <span>{error}</span>
          </div>
        )}

        {/* 1. INFORMASI TENANT CARD */}
        {!isLoading && profile && (
          <Card title="Tenant Information">
            <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-8">
              <div>
                <p className="text-xs font-semibold text-muted mb-2">Logo</p>
                <div className="flex h-36 w-36 items-center justify-center rounded-2xl border border-border bg-surface p-3 shadow-2xs">
                  <img
                    src={profile.logoUrl || "/images/logo-asli.png"}
                    alt="Tenant logo"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <p className="text-xs text-muted font-semibold">Organization Name</p>
                  {isEditing ? (
                    <input
                      aria-label="Organization name"
                      value={draftProfile.name}
                      onChange={(e) => setDraftProfile({ ...draftProfile, name: e.target.value })}
                      className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  ) : (
                    <p className="text-base font-bold text-foreground">{profile.name}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <p className="text-xs text-muted font-semibold">Slug</p>
                  <p className="w-fit rounded-lg bg-primary/10 border border-primary/20 px-3 py-1 text-sm font-mono font-medium text-primary">
                    {slug ?? "—"}
                  </p>
                </div>

                <div className="flex flex-col gap-1">
                  <p className="text-xs text-muted font-semibold">Description</p>
                  {isEditing ? (
                    <textarea
                      aria-label="Organization description"
                      rows={3}
                      value={draftProfile.description}
                      onChange={(e) => setDraftProfile({ ...draftProfile, description: e.target.value })}
                      className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  ) : (
                    <p className="max-w-3xl text-sm leading-relaxed text-muted">
                      {profile.description || "-"}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* 2. AKUN ADMIN PERDANA CARD */}
        <Card title="Initial Admin Account">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            <div>
                  <p className="text-xs text-muted font-semibold">Full Name</p>
              {isEditing ? (
                <input
                  aria-label="Admin full name"
                  value={draftAdmin.name}
                  onChange={(e) => setDraftAdmin({ ...draftAdmin, name: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                  placeholder="Admin full name"
                />
              ) : (
                <p className="mt-1 text-base font-bold text-foreground">
                  {isLoading ? "Loading..." : adminData.name}
                </p>
              )}
            </div>

            <div>
              <p className="text-xs text-muted font-semibold">Email</p>
              {isEditing ? (
                <input
                  aria-label="Email admin"
                  type="email"
                  value={draftAdmin.email}
                  onChange={(e) => setDraftAdmin({ ...draftAdmin, email: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                  placeholder="admin@lembaga.sch.id"
                />
              ) : (
                <p className="mt-1 text-base font-medium text-foreground">
                  {isLoading ? "Loading..." : adminData.email}
                </p>
              )}
            </div>

            <div>
              <p className="text-xs text-muted font-semibold">Role</p>
              <span className="mt-1.5 inline-block rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground shadow-2xs">
                {adminData.role}
              </span>
            </div>
          </div>
        </Card>

        {/* 3. CARD BATAS KUOTA DAN KAPASITAS */}
        <div className="rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden">
          {/* Header Card */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border px-6 py-4.5 gap-2">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Quota and Capacity Limits
              </h2>
              <p className="text-xs text-muted mt-0.5">
                Monitor the organization&apos;s resource usage in real time.
              </p>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Student and teacher quota cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Student quota card */}
              <div className="rounded-2xl border border-border bg-surface-hover p-5 space-y-3.5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted font-medium">Student Quota</p>
                    <p className="text-xl font-bold text-foreground mt-1">
                      {quotas.studentsUsed}{" "}
                      <span className="text-sm font-normal text-muted">
                        / {quotas.studentsLimit} students
                      </span>
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                </div>

                {/* Student quota progress */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-muted">
                    <span>{quotas.studentsUsed} of {quotas.studentsLimit} students used</span>
                    <span className="font-semibold text-primary">{studentPercent}%</span>
                  </div>
                  <div className="h-2 w-full bg-border rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${studentPercent}%` }}
                    />
                  </div>
                </div>

                {/* Footer Slot */}
                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="text-muted font-medium">
                    Remaining: <strong className="text-foreground">{studentRemaining} student slots</strong>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md bg-warning/10 border border-warning/30 text-warning text-[11px] font-semibold">
                    Low capacity
                  </span>
                </div>
              </div>

              {/* Teacher quota card */}
              <div className="rounded-2xl border border-border bg-surface-hover p-5 space-y-3.5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted font-medium">Teacher Quota</p>
                    <p className="text-xl font-bold text-foreground mt-1">
                      {quotas.teachersUsed}{" "}
                      <span className="text-sm font-normal text-muted">
                        / {quotas.teachersLimit} teachers
                      </span>
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                </div>

                {/* Teacher quota progress */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-muted">
                    <span>{quotas.teachersUsed} of {quotas.teachersLimit} teachers used</span>
                    <span className="font-semibold text-primary">{teacherPercent}%</span>
                  </div>
                  <div className="h-2 w-full bg-border rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary rounded-full transition-all duration-300"
                      style={{ width: `${teacherPercent}%` }}
                    />
                  </div>
                </div>

                {/* Footer Slot */}
                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="text-muted font-medium">
                    Remaining: <strong className="text-foreground">{teacherRemaining} teacher slots</strong>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md bg-success/10 border border-success/30 text-success text-[11px] font-semibold">
                    Sufficient capacity
                  </span>
                </div>
              </div>
            </div>

            {/* Storage capacity card */}
            <div className="rounded-2xl border border-border bg-surface-hover p-5 space-y-3.5 max-w-lg">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-muted font-medium">Storage Capacity</p>
                  <p className="text-xl font-bold text-foreground mt-1">
                    {quotas.storageUsedGb} GB{" "}
                    <span className="text-sm font-normal text-muted">
                      / {quotas.storageLimitGb} GB storage limit
                    </span>
                  </p>
                </div>
                <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <Cloud className="w-5 h-5" />
                </div>
              </div>

              {/* Progress Bar Storage */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-muted">
                  <span>{quotas.storageUsedGb} GB of {quotas.storageLimitGb} GB used</span>
                  <span className="font-semibold text-primary">{storagePercent}%</span>
                </div>
                <div className="h-2 w-full bg-border rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{ width: `${storagePercent}%` }}
                  />
                </div>
              </div>

              {/* Detail Storage */}
              <div className="flex flex-wrap items-center justify-between pt-1 text-xs text-muted">
                <span>
                  Breakdown: <strong>Documents {quotas.storageDocGb} GB</strong> • <strong>Media {quotas.storageMediaGb} GB</strong>
                </span>
                <span className="font-medium">
                  Remaining: <strong className="text-foreground">{storageRemaining} GB</strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM ACTION BUTTONS */}
        <div className="mt-8 border-t border-border pt-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link
                href="/superadmin/dashboard/tenant"
                className="rounded-xl border border-border bg-surface px-6 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-hover cursor-pointer shadow-2xs"
              >
                Back
              </Link>
              <button
                type="button"
                disabled={isLoading || isSaving}
                onClick={() => {
                  if (isEditing) {
                    void handleSaveData();
                    return;
                  }
                  if (profile) {
                    setDraftProfile({ name: profile.name, description: profile.description ?? "" });
                    setDraftAdmin({ name: adminData.name, email: adminData.email });
                    setIsEditing(true);
                    setFeedback(null);
                  }
                }}
                className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary-hover cursor-pointer shadow-sm active:scale-95 disabled:opacity-50"
              >
                {isSaving ? "Saving..." : isEditing ? "Save Changes" : "Edit Details"}
              </button>
              {isEditing && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsEditing(false)}
                  className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-muted hover:text-foreground cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            <Link
              href={`/superadmin/dashboard/tenant/detailTenant/plan${tenantId ? `?tenantId=${tenantId}` : ""}`}
              className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary-hover shadow-sm cursor-pointer"
            >
              Continue: Plan &amp; Subscription →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
