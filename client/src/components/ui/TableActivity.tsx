"use client";

import React from "react";
import { Plus, RefreshCw, AlertCircle, LucideIcon } from "lucide-react";


export type ActivityCategory = "create" | "update" | "suspend";

export interface ActivityItem {
  id: string | number;
  title: string;
  description: string;
  timestamp: string;
  category: ActivityCategory;
}


interface TableActivityProps {
  title?: string;
  buttonText?: string;
  onButtonClick?: () => void;
  activities?: ActivityItem[];
}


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
    <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden mt-6">
      {/* Header */}
      <div className="px-6 py-4 flex flex-row justify-between items-center border-b border-border">
        <h2 className="text-lg font-bold text-foreground">{title}</h2>
        {buttonText && (
          <button
            onClick={onButtonClick}
            className="text-sm font-semibold text-primary hover:text-primary-hover hover:underline focus:outline-none focus:ring-2 focus:ring-primary/20 rounded-md px-1.5 py-0.5 cursor-pointer transition-all duration-150"
          >
            {buttonText}
          </button>
        )}
      </div>

      {}
      <div className="p-6">
        <div className="flex flex-col">
          {activities.map((item, index) => {
            const config = CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.create;
            const Icon = config.icon;
            const isLast = index === activities.length - 1;

            return (
              <div key={item.id} className="relative flex gap-4 pb-6 last:pb-0">
                {}
                {!isLast && (
                  <span
                    className="absolute left-3.5 top-8 -bottom-2 w-0.5 bg-border"
                    aria-hidden="true"
                  />
                )}

                {}
                <div
                  className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${config.bgColor} ${config.textColor}`}
                >
                  <Icon className="h-4 w-4 stroke-[2.5]" />
                </div>

                {}
                <div className="flex flex-1 justify-between gap-4 pt-0.5">
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-foreground leading-tight">
                      {item.title}
                    </p>
                    <p className="text-sm text-muted leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-muted">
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
