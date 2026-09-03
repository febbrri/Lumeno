"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import SubMenu from "@/components/layouts/superadmin/SubMenu";
import Card from "@/components/ui/Card";

export default function DetailTenantPage() {
  return (
    <div className="flex w-full flex-col">
      {/* SubMenu Navigation */}
      <SubMenu />

      {/* Main Content: Informasi Tenant */}
      <div className="space-y-6">
        <Card title="Informasi Tenant">
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-8 text-slate-900">
            <div>
              <p className="text-sm font-medium text-slate-700 mb-2">Logo</p>
              <div className="flex h-36 w-36 items-center justify-center rounded-lg border-2 border-slate-200 bg-white p-3">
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
                <p className="text-sm text-slate-500 font-medium">Nama Lembaga</p>
                <p className="text-base font-semibold text-slate-900">Neo One Academy</p>
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-sm text-slate-500 font-medium">slug</p>
                <p className="w-fit rounded-md bg-blue-50 px-2.5 py-1 text-sm font-mono text-blue-700">
                  neo-one-academy
                </p>
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-sm text-slate-500 font-medium">Deskripsi</p>
                <p className="max-w-3xl text-sm leading-relaxed text-slate-700">
                  Sekolah Menengah Kejuruan yang berfokus pada pengembangan teknologi dan inovasi pendidikan digital.
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card title="Akun Admin Perdana">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            <div>
              <p className="text-sm text-slate-500 font-medium">Nama Lengkap</p>
              <p className="mt-1 text-base font-semibold text-slate-900">Shaka</p>
            </div>

            <div>
              <p className="text-sm text-slate-500 font-medium">Email</p>
              <p className="mt-1 text-base font-semibold text-slate-900">
                admin@smklumeno.sch.id
              </p>
            </div>

            <div>
              <p className="text-sm text-slate-500 font-medium">Role</p>
              <span className="mt-1 inline-block rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white">
                Admin Tenant
              </span>
            </div>
          </div>
        </Card>

        {/* Footer Navigation */}
        <div className="mt-8 border-t border-slate-200 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link
                href="/superadmin/dashboard/tenant"
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Kembali
              </Link>
              <button
                type="button"
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 cursor-pointer"
              >
                Ubah Data
              </button>
            </div>

            <Link
              href="/superadmin/dashboard/tenant/detailTenant/plan"
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700"
            >
              Selanjutnya: Plan & Subscription →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
