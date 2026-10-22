"use client";

import React from "react";
import {
  PlusCircle,
  Pencil,
  Trash2,
  RefreshCw,
  Shield,
  CreditCard,
  BookOpen,
  TrendingUp,
  MoreVertical,
  LucideIcon,
} from "lucide-react";

export type ActivityType =
  | "create"
  | "edit"
  | "delete"
  | "status"
  | "security"
  | "billing"
  | "learning"
  | "activity";

export interface ActivityLog {
  id: string | number;
  type: ActivityType;
  userName: string;
  userAvatar?: string;
  actionText: string;
  timeAgo: string;
  dateGroup?: string;
  message: string;
  tenantName: string;
  roleName: string;
  targetScope?: string;
}

export interface ActivityStyleConfig {
  icon: LucideIcon;
  label: string;
  markerColor: string;
  cardBg: string;
  cardBorder: string;
  badgeBg: string;
  badgeText: string;
}

export const ACTIVITY_TYPE_CONFIG: Record<ActivityType, ActivityStyleConfig> = {
  create: {
    icon: PlusCircle,
    label: "Create",
    markerColor: "text-[#22C55E]",
    cardBg: "bg-[#22C55E]/10 hover:bg-[#22C55E]/15 border-[#22C55E]/20 dark:bg-[#22C55E]/15 dark:hover:bg-[#22C55E]/25 dark:border-[#22C55E]/30",
    cardBorder: "border-[#22C55E]/20 dark:border-[#22C55E]/30",
    badgeBg: "bg-white text-[#22C55E] border-[#22C55E] dark:bg-[#0B1120] dark:text-[#4ADE80] dark:border-[#4ADE80]",
    badgeText: "text-[#22C55E] dark:text-[#4ADE80]",
  },
  edit: {
    icon: Pencil,
    label: "Edit",
    markerColor: "text-[#3B82F6]",
    cardBg: "bg-[#3B82F6]/10 hover:bg-[#3B82F6]/15 border-[#3B82F6]/20 dark:bg-[#3B82F6]/15 dark:hover:bg-[#3B82F6]/25 dark:border-[#3B82F6]/30",
    cardBorder: "border-[#3B82F6]/20 dark:border-[#3B82F6]/30",
    badgeBg: "bg-white text-[#3B82F6] border-[#3B82F6] dark:bg-[#0B1120] dark:text-[#60A5FA] dark:border-[#60A5FA]",
    badgeText: "text-[#3B82F6] dark:text-[#60A5FA]",
  },
  delete: {
    icon: Trash2,
    label: "Delete",
    markerColor: "text-[#EF4444]",
    cardBg: "bg-[#EF4444]/10 hover:bg-[#EF4444]/15 border-[#EF4444]/20 dark:bg-[#EF4444]/15 dark:hover:bg-[#EF4444]/25 dark:border-[#EF4444]/30",
    cardBorder: "border-[#EF4444]/20 dark:border-[#EF4444]/30",
    badgeBg: "bg-white text-[#EF4444] border-[#EF4444] dark:bg-[#0B1120] dark:text-[#F87171] dark:border-[#F87171]",
    badgeText: "text-[#EF4444] dark:text-[#F87171]",
  },
  status: {
    icon: RefreshCw,
    label: "Status",
    markerColor: "text-[#F59E0B]",
    cardBg: "bg-[#F59E0B]/10 hover:bg-[#F59E0B]/15 border-[#F59E0B]/20 dark:bg-[#F59E0B]/15 dark:hover:bg-[#F59E0B]/25 dark:border-[#F59E0B]/30",
    cardBorder: "border-[#F59E0B]/20 dark:border-[#F59E0B]/30",
    badgeBg: "bg-white text-[#F59E0B] border-[#F59E0B] dark:bg-[#0B1120] dark:text-[#FBBF24] dark:border-[#FBBF24]",
    badgeText: "text-[#F59E0B] dark:text-[#FBBF24]",
  },
  security: {
    icon: Shield,
    label: "Security",
    markerColor: "text-[#8B5CF6]",
    cardBg: "bg-[#8B5CF6]/10 hover:bg-[#8B5CF6]/15 border-[#8B5CF6]/20 dark:bg-[#8B5CF6]/15 dark:hover:bg-[#8B5CF6]/25 dark:border-[#8B5CF6]/30",
    cardBorder: "border-[#8B5CF6]/20 dark:border-[#8B5CF6]/30",
    badgeBg: "bg-white text-[#8B5CF6] border-[#8B5CF6] dark:bg-[#0B1120] dark:text-[#A78BFA] dark:border-[#A78BFA]",
    badgeText: "text-[#8B5CF6] dark:text-[#A78BFA]",
  },
  billing: {
    icon: CreditCard,
    label: "Billing",
    markerColor: "text-[#14B8A6]",
    cardBg: "bg-[#14B8A6]/10 hover:bg-[#14B8A6]/15 border-[#14B8A6]/20 dark:bg-[#14B8A6]/15 dark:hover:bg-[#14B8A6]/25 dark:border-[#14B8A6]/30",
    cardBorder: "border-[#14B8A6]/20 dark:border-[#14B8A6]/30",
    badgeBg: "bg-white text-[#14B8A6] border-[#14B8A6] dark:bg-[#0B1120] dark:text-[#2DD4BF] dark:border-[#2DD4BF]",
    badgeText: "text-[#14B8A6] dark:text-[#2DD4BF]",
  },
  learning: {
    icon: BookOpen,
    label: "Learning",
    markerColor: "text-[#6366F1]",
    cardBg: "bg-[#6366F1]/10 hover:bg-[#6366F1]/15 border-[#6366F1]/20 dark:bg-[#6366F1]/15 dark:hover:bg-[#6366F1]/25 dark:border-[#6366F1]/30",
    cardBorder: "border-[#6366F1]/20 dark:border-[#6366F1]/30",
    badgeBg: "bg-white text-[#6366F1] border-[#6366F1] dark:bg-[#0B1120] dark:text-[#818CF8] dark:border-[#818CF8]",
    badgeText: "text-[#6366F1] dark:text-[#818CF8]",
  },
  activity: {
    icon: TrendingUp,
    label: "Activity",
    markerColor: "text-[#64748B]",
    cardBg: "bg-[#64748B]/10 hover:bg-[#64748B]/15 border-[#64748B]/20 dark:bg-[#64748B]/15 dark:hover:bg-[#64748B]/25 dark:border-[#64748B]/30",
    cardBorder: "border-[#64748B]/20 dark:border-[#64748B]/30",
    badgeBg: "bg-white text-[#64748B] border-[#64748B] dark:bg-[#0B1120] dark:text-[#94A3B8] dark:border-[#94A3B8]",
    badgeText: "text-[#64748B] dark:text-[#94A3B8]",
  },
};

interface ActivityCardProps {
  activity: ActivityLog;
  onMenuClick?: (activity: ActivityLog) => void;
  showTimelineIcon?: boolean;
}

export default function ActivityCard({
  activity,
  onMenuClick,
  showTimelineIcon = true,
}: ActivityCardProps) {
  const config = ACTIVITY_TYPE_CONFIG[activity.type] || ACTIVITY_TYPE_CONFIG.activity;
  const MarkerIcon = config.icon;

  return (
    <div className="group relative flex items-start gap-3 sm:gap-4.5 w-full">
      {/* Sisi Kiri: Indikator Bulat */}
      {showTimelineIcon && (
        <div className="shrink-0 pt-3.5 pl-0.5">
          <div
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full border border-current flex items-center justify-center transition-transform duration-200 group-hover:scale-110 ${config.markerColor}`}
            title={`Jenis Aktivitas: ${config.label}`}
          >
            <MarkerIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2]" />
          </div>
        </div>
      )}

      {/* Konten Card Utama: Dinamis Light / Dark Mode */}
      <div
        className={`flex-1 rounded-2xl border p-4 sm:p-5 transition-all duration-200 ${config.cardBg} ${config.cardBorder}`}
      >
        {/* BAGIAN ATAS */}
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {activity.userAvatar ? (
              <img
                src={activity.userAvatar}
                alt={activity.userName}
                className="w-5 h-5 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-sky-500 to-emerald-400 flex items-center justify-center text-white text-[10px] font-bold shrink-0 shadow-xs">
                {activity.userName.charAt(0).toUpperCase()}
              </div>
            )}

            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs sm:text-sm">
              <span className="font-bold text-[#131B2E] dark:text-white truncate">
                {activity.userName}
              </span>
              <span className="text-[#64748B] dark:text-[#94A3B8] font-normal">
                {activity.actionText}
              </span>
              <span className="text-[#64748B] dark:text-[#94A3B8] text-xs">
                - {activity.timeAgo}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onMenuClick?.(activity)}
            className="p-1 text-[#64748B] hover:text-[#000000] dark:text-[#94A3B8] dark:hover:text-white rounded-lg transition-colors shrink-0 cursor-pointer"
            aria-label="Detail opsi"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>

        {/* BAGIAN TENGAH: Pesan Template Aktivitas */}
        <div className="bg-white dark:bg-[#0B1120] rounded-xl px-4 py-3 border border-transparent dark:border-[#1E293B] shadow-[0_1px_2px_rgba(0,0,0,0.02)] mb-3.5">
          <p className="text-xs sm:text-[13px] text-[#131B2E] dark:text-[#F8FAFC] leading-relaxed font-normal">
            {activity.message}
          </p>
        </div>

        {/* BAGIAN BAWAH */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-medium shadow-2xs ${config.badgeBg}`}
          >
            {config.label}
          </span>

          <span className="text-[#E5E7EB] dark:text-[#334155] select-none">-</span>

          <span className="font-medium text-[#131B2E] dark:text-white">
            #{activity.roleName}
          </span>

          <span className="text-[#E5E7EB] dark:text-[#334155] select-none">-</span>

          <span className="text-[#64748B] dark:text-[#94A3B8] font-medium">
            {activity.tenantName}
          </span>

          {activity.targetScope && (
            <>
              <span className="text-[#E5E7EB] dark:text-[#334155] select-none">-</span>
              <span className="text-[#64748B] dark:text-[#94A3B8] font-normal">
                {activity.targetScope}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
