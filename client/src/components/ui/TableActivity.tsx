"use client";

import React from "react";
import { Plus, RefreshCw, AlertCircle, LucideIcon } from "lucide-react";

// 1. Definisi Tipe Data untuk Setiap Item Aktivitas
export type ActivityCategory = "create" | "update" | "suspend";

export interface ActivityItem {
  id: string | number;
  title: string;
  description: string;
  timestamp: string;
  category: ActivityCategory;
}

// 2. Definisi Props untuk Komponen Utama
interface TableActivityProps {
  title?: string;
  buttonText?: string;
  onButtonClick?: () => void;
  activities?: ActivityItem[];
}

// 3. Konfigurasi Visual Berdasarkan Kategori
const CATEGORY_CONFIG: Record<
  ActivityCategory,
  { icon: LucideIcon; bgColor: string; textColor: string }
> = {
  create: {
    icon: Plus,
    bgColor: "bg-blue-500",
    textColor: "text-white",
  },
  update: {
    icon: RefreshCw,
    bgColor: "bg-amber-400",
    textColor: "text-white",
  },
  suspend: {
    icon: AlertCircle,
    bgColor: "bg-rose-400",
    textColor: "text-white",
  },
};

// 4. Data Dummy bawaan jika props activities tidak diberikan
const DEFAULT_ACTIVITIES: ActivityItem[] = [
  {
    id: 1,
    title: "Tenant Baru Dibuat",
    description: "Shaka membuat tenant 'SMK Lumeno' dengan paket Pro.",
    timestamp: "5 menit yang lalu",
    category: "create",
  },
  {
    id: 2,
    title: "Paket Tenant Diubah",
    description: "Paket 'SMA Nusantara' berubah dari Basic menjadi Pro.",
    timestamp: "32 menit yang lalu",
    category: "update",
  },
  {
    id: 3,
    title: "Tenant Disuspend",
    description: "Tenant 'SMK Harapan Bangsa' telah disuspend oleh SuperAdmin.",
    timestamp: "1 jam yang lalu",
    category: "suspend",
  },
];

export default function TableActivity({
  title = "Riwayat Aktivitas",
  buttonText = "Lihat Semua →",
  onButtonClick,
  activities = DEFAULT_ACTIVITIES,
}: TableActivityProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden mt-6">
      {/* Header */}
      <div className="px-6 py-4 flex flex-row justify-between items-center border-b border-slate-100">
        <h2 className="text-lg font-bold text-slate-800">{title}</h2>
        {buttonText && (
          <button
            onClick={onButtonClick}
            className="text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors"
          >
            {buttonText}
          </button>
        )}
      </div>

      {/* List Activity (Timeline) */}
      <div className="p-6">
        <div className="flex flex-col">
          {activities.map((item, index) => {
            const config = CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.create;
            const Icon = config.icon;
            const isLast = index === activities.length - 1;

            return (
              <div key={item.id} className="relative flex gap-4 pb-6 last:pb-0">
                {/* Garis Vertikal Timeline */}
                {!isLast && (
                  <span
                    className="absolute left-3.5 top-8 -bottom-2 w-0.5 bg-slate-200"
                    aria-hidden="true"
                  />
                )}

                {/* Badge Ikon */}
                <div
                  className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${config.bgColor} ${config.textColor}`}
                >
                  <Icon className="h-4 w-4 stroke-[2.5]" />
                </div>

                {/* Konten Activity */}
                <div className="flex flex-1 justify-between gap-4 pt-0.5">
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-900 leading-tight">
                      {item.title}
                    </p>
                    <p className="text-sm text-slate-500 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">
                    {item.timestamp}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}