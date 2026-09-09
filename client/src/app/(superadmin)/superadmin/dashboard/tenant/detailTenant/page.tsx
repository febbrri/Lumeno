"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import SubMenu from "@/components/layouts/superadmin/SubMenu";
import Card from "@/components/ui/Card";

export default function DetailTenantPage() {
  return (
    <div className="flex w-full flex-col">
      {}
      <SubMenu />

      {}
      <div className="space-y-6">
        <Card title="Informasi Tenant">
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-8 text-foreground">
            <div>
              <p className="text-sm font-medium text-muted mb-2">Logo</p>
              <div className="flex h-36 w-36 items-center justify-center rounded-lg border-2 border-border bg-surface p-3">
                <Image
                  src="/images/logo-asli.png"
                  alt="Logo Tenant"
                  width={120}
                  height={120}
                  className="h-full w-full object-contain"
                />
              </div>
            </div>
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted font-medium">Nama Lembaga</p>
                <p className="text-base font-semibold text-foreground">Neo One Academy</p>
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted font-medium">slug</p>
                <p className="w-fit rounded-md bg-primary/10 px-2.5 py-1 text-sm font-mono text-primary">
                  neo-one-academy
                </p>
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-sm text-muted font-medium">Deskripsi</p>
                <p className="max-w-3xl text-sm leading-relaxed text-foreground">
                  Sekolah Menengah Kejuruan yang berfokus pada pengembangan teknologi dan inovasi pendidikan digital.
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card title="Akun Admin Perdana">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            <div className="py-4">
              <div>
                <p className="text-sm text-muted font-medium">Nama Lengkap</p>
                <p className="mt-1 text-base font-semibold text-foreground">Shaka</p>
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
                admin@smklumeno.sch.id
              </p>
            </div>
          </div>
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
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover cursor-pointer"
              >Ubah Data</button>
            </div>

            <Link
              href="/superadmin/dashboard/tenant/detailTenant/plan"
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


