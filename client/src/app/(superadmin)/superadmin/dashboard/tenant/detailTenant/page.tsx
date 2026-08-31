"use client";

import SubMenu from "@/components/layouts/superadmin/SubMenu";
import Card from "@/components/ui/Card";
import Image from "next/image";

export default function DetailTenant() {
    return (
        <div className="flex w-full">
            <div className="">
                <SubMenu />
            </div>
            <div className="w-full px-3 mt-40">
                <Card title="Informasi Tenant">
                    <div className="grid grid-cols-[220px_1fr] gap-8 text-slate-900">
                        <div>
                            <p className="text-sm text-slate-700 p-1">Logo</p>
                             <Image
                            src="/images/logo-asli.png"
                            alt="Logo Tenant"
                            width={120}
                            height={120}
                            className="rounded-lg border-2 border-slate-200 p-2"
                        /> 
                        </div>
                        <div className="space-y-4">
                            <div className="flex flex-col gap-2">
                            <p >Nama Lembaga</p>
                            <p>Neo One Academy</p>
                            </div>

                            <div className="flex flex-col gap-2">
                            <p>slug</p>
                            <p>neo-one-academy</p>
                            </div>
                            <p>Deskripsi</p>
                            <p>Sekolah Menengah Kejuruan yang berfokus pada pengembangan teknologi dan
                            inovasi pendidikan digital.</p>
                        </div>
                        </div>            
                </Card>
            </div>
        </div>
    )
}

