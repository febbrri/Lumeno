"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SubMenu from "@/components/layouts/superadmin/SubMenu";
import Card from "@/components/ui/Card";
import { fetchApi } from "@/lib/api";
import { recallTenant, type TenantOnboardingInfo } from "@/lib/tenant-onboarding";
import { findTenantSummary } from "@/lib/tenant-details";

interface TenantProfile {
  name: string;
  logoUrl: string | null;
  description: string | null;
}

export default function DetailTenantPage() {
  const tenantId = useSearchParams().get('tenantId');
  if (!tenantId) return <p role="alert">Tenant tidak dipilih. <Link href="/superadmin/dashboard/tenant">Kembali ke Kelola Tenant</Link></p>;
  return <DetailTenantContent key={tenantId} tenantId={tenantId} />;
}

function DetailTenantContent({ tenantId }: { tenantId: string }) {
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
        }
      } catch (requestError) {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : "Gagal memuat detail tenant");
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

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
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex w-full flex-col">
      {}
      <SubMenu blocked={isEditing || isSaving} />

      {}
      <div className="space-y-6">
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
            </div>
          </div>
        </Card>
        )}

        <Card title="Akun Admin Perdana">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            <div className="py-4">
              <div>
                <p className="text-sm text-muted font-medium">Nama Lengkap</p>
                <p className="mt-1 text-base font-semibold text-foreground">{isLoading ? 'Memuat...' : onboarding?.admin.name ?? '—'}</p>
              </div>

              <div className="py-4">
                <p className="text-sm text-muted font-medium">Role</p>
                <span className="mt-1 inline-block rounded-md bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">
                  Admin Tenant
                </span>
              </div>
            </div>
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

        {}
        <div className="mt-8 border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link
                href="/superadmin/dashboard/tenant"
                className="rounded-lg border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-hover"
              >Kembali
              </Link>
              <button
                type="button"
                disabled={!profile || isLoading || isSaving}
                onClick={() => {
                  if (isEditing) { void saveProfile(); return; }
                  if (profile) { setDraft({ name: profile.name, description: profile.description ?? '' }); setIsEditing(true); setFeedback(null); }
                }}
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover cursor-pointer"
              >{isSaving ? 'Menyimpan...' : isEditing ? 'Simpan Data' : 'Ubah Data'}</button>
              {isEditing && <button type="button" disabled={isSaving} onClick={() => setIsEditing(false)}>Batal</button>}
            </div>

            <Link
              href={`/superadmin/dashboard/tenant/detailTenant/plan${tenantId ? `?tenantId=${tenantId}` : ""}`}
              aria-disabled={!profile || isLoading || isEditing || isSaving}
              onNavigate={(event) => { if (!profile || isLoading || isEditing || isSaving) event.preventDefault(); }}
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              Selanjutnya: Plan &amp; Subscription →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}


