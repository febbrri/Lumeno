"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SubMenu from "@/components/layouts/superadmin/SubMenu";
import Card from "@/components/ui/Card";
import { fetchApi } from "@/lib/api";
<<<<<<< HEAD
import { recallTenant, type TenantOnboardingInfo } from "@/lib/tenant-onboarding";
import { findTenantSummary } from "@/lib/tenant-details";
=======
import { recallTenant } from "@/lib/tenant-onboarding";
import { findTenantSummary } from "@/lib/tenant-details";
import { GraduationCap, Cloud, CheckCircle2, AlertCircle } from "lucide-react";
>>>>>>> development

interface TenantProfile {
  name: string;
  logoUrl: string | null;
  description: string | null;
}
<<<<<<< HEAD

export default function DetailTenantPage() {
  const tenantId = useSearchParams().get('tenantId');
  if (!tenantId) return <p role="alert">Tenant tidak dipilih. <Link href="/superadmin/dashboard/tenant">Kembali ke Kelola Tenant</Link></p>;
=======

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

export default function DetailTenantPage() {
  const tenantId = useSearchParams().get("tenantId");
  if (!tenantId) {
    return (
      <p role="alert" className="p-6 text-sm text-danger">
        Tenant tidak dipilih.{" "}
        <Link href="/superadmin/dashboard/tenant" className="underline font-semibold">
          Kembali ke Kelola Tenant
        </Link>
      </p>
    );
  }
>>>>>>> development
  return <DetailTenantContent key={tenantId} tenantId={tenantId} />;
}

function DetailTenantContent({ tenantId }: { tenantId: string }) {
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
<<<<<<< HEAD
  const [onboarding, setOnboarding] = useState<TenantOnboardingInfo | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: '', description: '' });

  useEffect(() => {
    const controller = new AbortController();
    const fetchProfile = async () => {
      try {
        const response = await fetchApi(`/tenants/${tenantId}/profile`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setProfile(response.data);
        const registration = recallTenant(tenantId);
        setOnboarding(registration);
        setSlug(registration?.tenant.slug ?? null);
        try {
          const tenant = await findTenantSummary(tenantId, response.data.name, controller.signal);
          if (controller.signal.aborted) return;
          if (tenant) setSlug(tenant.slug);
          else setSlugError('Slug tenant tidak ditemukan pada daftar tenant.');
        } catch (requestError) {
          if (controller.signal.aborted) return;
          setSlugError(requestError instanceof Error ? requestError.message : 'Gagal memuat slug tenant.');
=======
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

  // Data Kuota & Kapasitas Sesuai Desain Figma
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
            const rawQuotas = detailResponse.data.quotas;
            const studentsQ = rawQuotas.find((q: any) => q.featureCode?.includes("student"));
            const staffQ = rawQuotas.find((q: any) => q.featureCode?.includes("admin") || q.featureCode?.includes("staff"));
            const storageQ = rawQuotas.find((q: any) => q.featureCode?.includes("storage"));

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
>>>>>>> development
        }
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : "Gagal memuat detail tenant");
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

<<<<<<< HEAD
    fetchProfile();
    return () => controller.abort();
  }, [tenantId]);

  const saveProfile = async () => {
    if (!tenantId || isSaving) return;
    if (draft.name.trim().length < 3 || draft.description.length > 1000) {
      setError('Nama minimal 3 karakter dan deskripsi maksimal 1000 karakter.');
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      const response = await fetchApi(`/tenants/${tenantId}`, {
        method: 'PATCH', body: JSON.stringify({ name: draft.name.trim(), description: draft.description || null }),
      });
      setProfile(response.data);
      setIsEditing(false);
      setFeedback('Informasi tenant berhasil diperbarui.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Gagal memperbarui tenant');
=======
    fetchDetail();
    return () => controller.abort();
  }, [tenantId]);

  const handleSaveData = async () => {
    if (!tenantId || isSaving) return;

    if (draftProfile.name.trim().length < 3) {
      setError("Nama lembaga minimal 3 karakter.");
      return;
    }
    if (!draftAdmin.name.trim() || draftAdmin.name.trim().length < 3) {
      setError("Nama lengkap admin minimal 3 karakter.");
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
      setError(requestError instanceof Error ? requestError.message : "Gagal memperbarui data");
>>>>>>> development
    } finally {
      setIsSaving(false);
    }
  };

<<<<<<< HEAD
  return (
    <div className="flex w-full flex-col">
      {}
=======
  const studentPercent = Math.min(100, Math.round((quotas.studentsUsed / quotas.studentsLimit) * 100));
  const teacherPercent = Math.min(100, Math.round((quotas.teachersUsed / quotas.teachersLimit) * 100));
  const storagePercent = Math.min(100, Math.round((quotas.storageUsedGb / quotas.storageLimitGb) * 100));

  const studentRemaining = Math.max(0, quotas.studentsLimit - quotas.studentsUsed);
  const teacherRemaining = Math.max(0, quotas.teachersLimit - quotas.teachersUsed);
  const storageRemaining = Math.max(0, +(quotas.storageLimitGb - quotas.storageUsedGb).toFixed(1));

  return (
    <div className="flex w-full flex-col">
>>>>>>> development
      <SubMenu blocked={isEditing || isSaving} />

      <div className="space-y-6">
<<<<<<< HEAD
        {feedback && <p role="status" className="text-sm text-success">{feedback}</p>}
        {isLoading && (
          <Card title="Informasi Tenant">
            <p className="text-sm text-muted">Memuat detail tenant...</p>
          </Card>
        )}

        {error && (
          <Card title="Informasi Tenant">
            <p className="text-sm text-danger">{error}</p>
          </Card>
        )}

        {!isLoading && profile && (
        <Card title="Informasi Tenant">
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-8 text-foreground">
            <div>
              <p className="text-sm font-medium text-muted mb-2">Logo</p>
              <div className="flex h-36 w-36 items-center justify-center rounded-lg border-2 border-border bg-surface p-3">
                <img
                  src={profile.logoUrl || "/images/logo-asli.png"}
                  alt="Logo Tenant"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted font-medium">Nama Lembaga</p>
                {isEditing ? <input aria-label="Nama lembaga" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className="rounded-lg border border-border bg-background p-2" /> : <p className="text-base font-semibold text-foreground">{profile.name}</p>}
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted font-medium">slug</p>
                <p className="w-fit rounded-md bg-primary/10 px-2.5 py-1 text-sm font-mono text-primary">
                  {slug ?? "—"}
                </p>
                {slugError && <p className="text-xs text-danger">{slugError}{slug ? ' Menampilkan slug dari hasil pendaftaran.' : ''}</p>}
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted font-medium">Deskripsi</p>
                {isEditing ? <textarea aria-label="Deskripsi lembaga" value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="rounded-lg border border-border bg-background p-2" /> : <p className="max-w-3xl text-sm leading-relaxed text-foreground">
                  {profile.description || "-"}
                </p>}
              </div>
=======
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
          <Card title="Informasi Tenant">
            <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-8">
              <div>
                <p className="text-xs font-semibold text-muted mb-2">Logo</p>
                <div className="flex h-36 w-36 items-center justify-center rounded-2xl border border-border bg-surface p-3 shadow-2xs">
                  <img
                    src={profile.logoUrl || "/images/logo-asli.png"}
                    alt="Logo Tenant"
                    className="h-full w-full object-contain"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <p className="text-xs text-muted font-semibold">Nama Lembaga</p>
                  {isEditing ? (
                    <input
                      aria-label="Nama lembaga"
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
                  <p className="text-xs text-muted font-semibold">Deskripsi</p>
                  {isEditing ? (
                    <textarea
                      aria-label="Deskripsi lembaga"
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
        <Card title="Akun Admin Perdana">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            <div>
              <p className="text-xs text-muted font-semibold">Nama Lengkap</p>
              {isEditing ? (
                <input
                  aria-label="Nama lengkap admin"
                  value={draftAdmin.name}
                  onChange={(e) => setDraftAdmin({ ...draftAdmin, name: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
                  placeholder="Nama Lengkap Admin"
                />
              ) : (
                <p className="mt-1 text-base font-bold text-foreground">
                  {isLoading ? "Memuat..." : adminData.name}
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
                  {isLoading ? "Memuat..." : adminData.email}
                </p>
              )}
            </div>

            <div>
              <p className="text-xs text-muted font-semibold">Role</p>
              <span className="mt-1.5 inline-block rounded-lg bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground shadow-2xs">
                {adminData.role}
              </span>
>>>>>>> development
            </div>
          </div>
        </Card>
        )}

<<<<<<< HEAD
        <Card title="Akun Admin Perdana">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            <div className="py-4">
              <div>
                <p className="text-sm text-muted font-medium">Nama Lengkap</p>
                <p className="mt-1 text-base font-semibold text-foreground">{isLoading ? 'Memuat...' : onboarding?.admin.name ?? '—'}</p>
=======
        {/* 3. CARD BATAS KUOTA DAN KAPASITAS */}
        <div className="rounded-2xl border border-border bg-surface shadow-2xs overflow-hidden">
          {/* Header Card */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border px-6 py-4.5 gap-2">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Batas Kuota dan Kapasitas
              </h2>
              <p className="text-xs text-muted mt-0.5">
                memantau kapasitas penggunaan sumber daya sistem oleh institusi secara real-time.
              </p>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-success/10 border border-success/30 text-[11px] font-semibold text-success w-fit shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-success"></span>
              <span>Status Kuota Normal</span>
            </div>
          </div>

          <div className="p-6 space-y-5">
            {/* Grid 2 Card Atas: Kuota Siswa & Kuota Guru */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Card Kuota Siswa */}
              <div className="rounded-2xl border border-border bg-surface-hover p-5 space-y-3.5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted font-medium">Kuota Siswa</p>
                    <p className="text-xl font-bold text-foreground mt-1">
                      {quotas.studentsUsed}{" "}
                      <span className="text-sm font-normal text-muted">
                        / {quotas.studentsLimit} Siswa Terdaftar
                      </span>
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                </div>

                {/* Progress Bar Siswa */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-muted">
                    <span>Terpakai {quotas.studentsUsed} dari {quotas.studentsLimit} batas siswa</span>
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
                    Tersisa: <strong className="text-foreground">{studentRemaining} slot siswa</strong>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md bg-warning/10 border border-warning/30 text-warning text-[11px] font-semibold">
                    Kapasitas Sedikit
                  </span>
                </div>
>>>>>>> development
              </div>

              {/* Card Kuota Guru */}
              <div className="rounded-2xl border border-border bg-surface-hover p-5 space-y-3.5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-muted font-medium">Kuota Guru</p>
                    <p className="text-xl font-bold text-foreground mt-1">
                      {quotas.teachersUsed}{" "}
                      <span className="text-sm font-normal text-muted">
                        / {quotas.teachersLimit} Guru Terdaftar
                      </span>
                    </p>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                </div>

                {/* Progress Bar Guru */}
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-muted">
                    <span>Terpakai {quotas.teachersUsed} dari {quotas.teachersLimit} batas guru</span>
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
                    Tersisa: <strong className="text-foreground">{teacherRemaining} slot guru</strong>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md bg-success/10 border border-success/30 text-success text-[11px] font-semibold">
                    Kapasitas Cukup
                  </span>
                </div>
              </div>
            </div>

            {/* Card Bawah: Kapasitas Storage */}
            <div className="rounded-2xl border border-border bg-surface-hover p-5 space-y-3.5 max-w-lg">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-muted font-medium">Kapasitas Storage</p>
                  <p className="text-xl font-bold text-foreground mt-1">
                    {quotas.storageUsedGb} GB{" "}
                    <span className="text-sm font-normal text-muted">
                      / {quotas.storageLimitGb} GB Batas Penyimpanan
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
                  <span>Terpakai {quotas.storageUsedGb} GB dari {quotas.storageLimitGb} GB batas penyimpanan</span>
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
                  Detail: <strong>Berkas {quotas.storageDocGb} GB</strong> • <strong>Media {quotas.storageMediaGb} GB</strong>
                </span>
                <span className="font-medium">
                  Tersisa: <strong className="text-foreground">{storageRemaining} GB</strong>
                </span>
              </div>
            </div>
<<<<<<< HEAD
            <div>
              <p className="text-sm text-muted font-medium">Email</p>
              <p className="mt-1 text-base font-semibold text-foreground">
                {isLoading ? 'Memuat...' : onboarding?.admin.email ?? '—'}
              </p>
            </div>
          </div>
          {!isLoading && profile && <p className="text-xs text-muted">{onboarding
            ? 'Identitas admin sesuai hasil pendaftaran tenant yang tersimpan di browser ini. Password tidak disimpan atau ditampilkan kembali.'
            : 'Hasil pendaftaran admin tenant ini tidak tersimpan di browser ini. Nama dan email admin belum tersedia untuk diambil ulang dari server.'}</p>}
        </Card>
=======
          </div>
        </div>
>>>>>>> development

        {/* BOTTOM ACTION BUTTONS */}
        <div className="mt-8 border-t border-border pt-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link
                href="/superadmin/dashboard/tenant"
                className="rounded-xl border border-border bg-surface px-6 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-hover cursor-pointer shadow-2xs"
              >
                Kembali
              </Link>
              <button
                type="button"
<<<<<<< HEAD
                disabled={!profile || isLoading || isSaving}
                onClick={() => {
                  if (isEditing) { void saveProfile(); return; }
                  if (profile) { setDraft({ name: profile.name, description: profile.description ?? '' }); setIsEditing(true); setFeedback(null); }
                }}
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover cursor-pointer"
              >{isSaving ? 'Menyimpan...' : isEditing ? 'Simpan Data' : 'Ubah Data'}</button>
              {isEditing && <button type="button" disabled={isSaving} onClick={() => setIsEditing(false)}>Batal</button>}
=======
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
                {isSaving ? "Menyimpan..." : isEditing ? "Simpan Perubahan" : "Ubah Data"}
              </button>
              {isEditing && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsEditing(false)}
                  className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-muted hover:text-foreground cursor-pointer"
                >
                  Batal
                </button>
              )}
>>>>>>> development
            </div>

            <Link
              href={`/superadmin/dashboard/tenant/detailTenant/plan${tenantId ? `?tenantId=${tenantId}` : ""}`}
<<<<<<< HEAD
              aria-disabled={!profile || isLoading || isEditing || isSaving}
              onNavigate={(event) => { if (!profile || isLoading || isEditing || isSaving) event.preventDefault(); }}
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
=======
              className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground transition-all hover:bg-primary-hover shadow-sm cursor-pointer"
>>>>>>> development
            >
              Selanjutnya: Plan &amp; Subscription →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
