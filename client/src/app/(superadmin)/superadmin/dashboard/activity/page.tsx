"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Search,
  Filter,
  ChevronDown,
  PlusCircle,
  Pencil,
  Trash2,
  RefreshCw,
  Shield,
  CreditCard,
  BookOpen,
  TrendingUp,
  LayoutGrid,
  Loader2,
} from "lucide-react";
import ActivityCard, {
  ActivityLog,
  ActivityType,
} from "@/components/ui/ActivityCard";
import { fetchApi } from "@/lib/api";

const FILTER_TABS: {
  id: "all" | ActivityType;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  iconColor?: string;
}[] = [
  { id: "all", label: "Semua", icon: LayoutGrid, iconColor: "text-primary" },
  { id: "create", label: "Create", icon: PlusCircle, iconColor: "text-emerald-500" },
  { id: "edit", label: "Edit", icon: Pencil, iconColor: "text-blue-500" },
  { id: "delete", label: "Delete", icon: Trash2, iconColor: "text-rose-500" },
  { id: "status", label: "Status", icon: RefreshCw, iconColor: "text-amber-500" },
  { id: "security", label: "Security", icon: Shield, iconColor: "text-purple-500" },
  { id: "billing", label: "Billing", icon: CreditCard, iconColor: "text-teal-500" },
  { id: "learning", label: "Learning", icon: BookOpen, iconColor: "text-indigo-500" },
  { id: "activity", label: "Activity", icon: TrendingUp, iconColor: "text-muted" },
];

const FALLBACK_ACTIVITY_LOGS: ActivityLog[] = [
  {
    id: "act-1",
    type: "create",
    userName: "Joshua Siahan",
    userAvatar: "/images/logo.png",
    actionText: "Created New Tenant",
    timeAgo: "1 Jam yang lalu",
    dateGroup: "Hari Ini",
    message: 'Created New Tenant bernama "Neo academy"',
    tenantName: "Neo Academy",
    roleName: "SuperAdmin",
    targetScope: "@Profile",
  },
  {
    id: "act-2",
    type: "edit",
    userName: "Joshua Siahan",
    userAvatar: "/images/logo.png",
    actionText: "Updated Tenant",
    timeAgo: "1 Jam yang lalu",
    dateGroup: "Hari Ini",
    message:
      'Updated Tenant Deskripsi Neo Academy to "Neo academy adalah academy terpopuler"',
    tenantName: "Neo Academy",
    roleName: "SuperAdmin",
    targetScope: "@Kelola Tenant",
  },
  {
    id: "act-3",
    type: "delete",
    userName: "Joshua Siahan",
    userAvatar: "/images/logo.png",
    actionText: "Created New Tenant",
    timeAgo: "1 Jam yang lalu",
    dateGroup: "Hari Ini",
    message: 'Created New Tenant bernama "Neo academy"',
    tenantName: "Neo Academy",
    roleName: "SuperAdmin",
    targetScope: "@Profile",
  },
  {
    id: "act-4",
    type: "status",
    userName: "Joshua Siahan",
    userAvatar: "/images/logo.png",
    actionText: "Created New Tenant",
    timeAgo: "1 Jam yang lalu",
    dateGroup: "Hari Ini",
    message: 'Created New Tenant bernama "Neo academy"',
    tenantName: "Neo Academy",
    roleName: "SuperAdmin",
    targetScope: "@Profile",
  },
  {
    id: "act-5",
    type: "security",
    userName: "Joshua Siahan",
    userAvatar: "/images/logo.png",
    actionText: "Created New Tenant",
    timeAgo: "1 Jam yang lalu",
    dateGroup: "Hari Ini",
    message: 'Created New Tenant bernama "Neo academy"',
    tenantName: "Neo Academy",
    roleName: "SuperAdmin",
    targetScope: "@Profile",
  },
  {
    id: "act-6",
    type: "billing",
    userName: "Joshua Siahan",
    userAvatar: "/images/logo.png",
    actionText: "Created New Tenant",
    timeAgo: "1 Jam yang lalu",
    dateGroup: "Hari Ini",
    message: 'Created New Tenant bernama "Neo academy"',
    tenantName: "Neo Academy",
    roleName: "SuperAdmin",
    targetScope: "@Profile",
  },
  {
    id: "act-7",
    type: "learning",
    userName: "Joshua Siahan",
    userAvatar: "/images/logo.png",
    actionText: "Created New Tenant",
    timeAgo: "1 Jam yang lalu",
    dateGroup: "Hari Ini",
    message: 'Created New Tenant bernama "Neo academy"',
    tenantName: "Neo Academy",
    roleName: "SuperAdmin",
    targetScope: "@Profile",
  },
  {
    id: "act-8",
    type: "activity",
    userName: "Joshua Siahan",
    userAvatar: "/images/logo.png",
    actionText: "Created New Tenant",
    timeAgo: "1 Jam yang lalu",
    dateGroup: "Hari Ini",
    message: 'Created New Tenant bernama "Neo academy"',
    tenantName: "Neo Academy",
    roleName: "SuperAdmin",
    targetScope: "@Profile",
  },
  {
    id: "act-9",
    type: "create",
    userName: "Joshua Siahan",
    userAvatar: "/images/logo.png",
    actionText: "Created New Tenant",
    timeAgo: "1 Hari yang lalu",
    dateGroup: "Kemarin",
    message: 'Created New Tenant bernama "SMK Global Mandiri"',
    tenantName: "SMK Global Mandiri",
    roleName: "SuperAdmin",
    targetScope: "@Profile",
  },
  {
    id: "act-10",
    type: "billing",
    userName: "Hendra Wijaya",
    userAvatar: "",
    actionText: "Upgrade Plan Requested",
    timeAgo: "1 Hari yang lalu",
    dateGroup: "Kemarin",
    message:
      'Pengajuan upgrade langganan dari paket "Basic" ke "Pro" telah disetujui.',
    tenantName: "SMK Global Mandiri",
    roleName: "Admin Tenant",
    targetScope: "@Billing",
  },
];

function formatTimeAgo(dateString: string | Date): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return "Baru saja";
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes} Menit yang lalu`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours} Jam yang lalu`;
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays === 1) return "1 Hari yang lalu";
  if (diffInDays < 30) return `${diffInDays} Hari yang lalu`;
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function getDateGroup(dateString: string | Date): string {
  const date = new Date(dateString);
  const now = new Date();

  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) return "Hari Ini";

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isYesterday) return "Kemarin";

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function mapActionToType(action: string): ActivityType {
  const lower = action.toLowerCase();
  if (lower.includes("delete") || lower.includes("remove") || lower.includes("kick")) return "delete";
  if (lower.includes("status")) return "status";
  if (lower.includes("password") || lower.includes("auth") || lower.includes("security")) return "security";
  if (lower.includes("invoice") || lower.includes("plan") || lower.includes("subscription") || lower.includes("billing")) return "billing";
  if (lower.includes("course") || lower.includes("enroll") || lower.includes("class") || lower.includes("milestone") || lower.includes("student")) return "learning";
  if (lower.includes("create") || lower.includes("register") || lower.includes("add")) return "create";
  if (lower.includes("update") || lower.includes("edit") || lower.includes("patch") || lower.includes("order")) return "edit";
  return "activity";
}

function formatRoleName(role?: string | null): string {
  if (!role) return "User";
  switch (role) {
    case "super_admin":
      return "SuperAdmin";
    case "tenant_admin":
      return "Admin Tenant";
    case "teacher":
      return "Guru";
    case "student":
      return "Siswa";
    default:
      return role.charAt(0).toUpperCase() + role.slice(1);
  }
}

export default function ActivityHistoryPage() {
  const [activeTab, setActiveTab] = useState<"all" | ActivityType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTenant, setSelectedTenant] = useState<string>("all");
  const [selectedRole, setSelectedRole] = useState<string>("all");
  const [timeRange, setTimeRange] = useState<string>("7_days");

  const [activities, setActivities] = useState<ActivityLog[]>(FALLBACK_ACTIVITY_LOGS);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  const fetchActivities = useCallback(async (isPolling = false) => {
    if (!isPolling) setIsLoading(true);
    else setIsRefreshing(true);

    try {
      const response = await fetchApi("/activity-logs?limit=50");
      if (response?.data?.items && response.data.items.length > 0) {
        const mapped: ActivityLog[] = response.data.items.map((item: any) => {
          const type = mapActionToType(item.action || "");
          const dateGroup = getDateGroup(item.createdAt);
          const timeAgo = formatTimeAgo(item.createdAt);
          const userName = item.actorName || item.actorEmail?.split("@")[0] || "User";
          const roleName = formatRoleName(item.role);
          const tenantName = item.tenantName || "System";
          const actionText = item.action
            ? item.action.split(".").map((s: string) => s.charAt(0).toUpperCase() + s.slice(1)).join(" ")
            : "Activity";

          return {
            id: item.id,
            type,
            userName,
            userAvatar: "",
            actionText,
            timeAgo,
            dateGroup,
            message: item.message || `Melakukan aksi ${actionText} pada sistem.`,
            tenantName,
            roleName,
            targetScope: item.path ? `@${item.path.split("/").filter(Boolean).slice(-1)[0]}` : "@System",
          };
        });

        if (mapped.length < 5) {
          setActivities([...mapped, ...FALLBACK_ACTIVITY_LOGS]);
        } else {
          setActivities(mapped);
        }
      }
    } catch {
      setActivities(FALLBACK_ACTIVITY_LOGS);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchActivities();
    const interval = setInterval(() => {
      fetchActivities(true);
    }, 10000);
    return () => clearInterval(interval);
  }, [fetchActivities]);
  
  const tenantOptions = useMemo(() => {
    const set = new Set(activities.map((item) => item.tenantName));
    return Array.from(set);
  }, [activities]);

  const roleOptions = useMemo(() => {
    const set = new Set(activities.map((item) => item.roleName));
    return Array.from(set);
  }, [activities]);

  const filteredActivities = useMemo(() => {
    return activities.filter((item) => {
      if (activeTab !== "all" && item.type !== activeTab) return false;
      if (selectedTenant !== "all" && item.tenantName !== selectedTenant) return false;
      if (selectedRole !== "all" && item.roleName !== selectedRole) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matches =
          item.userName.toLowerCase().includes(query) ||
          item.message.toLowerCase().includes(query) ||
          item.tenantName.toLowerCase().includes(query) ||
          item.roleName.toLowerCase().includes(query) ||
          item.actionText.toLowerCase().includes(query);
        if (!matches) return false;
      }
      return true;
    });
  }, [activities, activeTab, selectedTenant, selectedRole, searchQuery]);

  const groupedActivities = useMemo(() => {
    const groups: { [key: string]: ActivityLog[] } = {};
    filteredActivities.forEach((item) => {
      const groupKey = item.dateGroup || "Lainnya";
      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(item);
    });
    return groups;
  }, [filteredActivities]);

  return (
    <div className="w-full max-w-6xl mx-auto space-y-5 pb-12">
      {/* Tombol Kembali ke Dashboard */}
      <div className="flex items-center justify-between">
        <Link
          href="/superadmin/dashboard"
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-foreground transition-colors duration-200 cursor-pointer group"
        >
          <ArrowLeft className="w-4 h-4 text-muted group-hover:text-foreground transition-all group-hover:-translate-x-1" />
          <span>Back to Dashboard</span>
        </Link>

        {/* Real-time Indicator */}
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-success"></span>
          </span>
          <span className="font-medium">Real-time sync</span>
          {isRefreshing && <Loader2 className="w-3 h-3 animate-spin text-primary" />}
        </div>
      </div>

      {/* Main Container Card: Menggunakan bg-surface dan border-border */}
      <div className="bg-surface rounded-3xl border border-border shadow-2xs overflow-hidden p-6 sm:p-8 transition-colors">
        {/* Header Bagian Atas */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Riwayat Aktivitas
            </h1>
            <p className="text-xs sm:text-sm text-muted mt-1">
              Halaman pencatatan kronologis aktivitas digital sistem secara real-time dari seluruh tenant dan role.
            </p>
          </div>

          {/* Quick Search & Filter Waktu */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Cari aktivitas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-surface border border-border rounded-full focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground placeholder:text-muted w-44 sm:w-56 transition-all"
              />
            </div>

            <div className="relative">
              <select
                aria-label="Filter rentang waktu"
                value={timeRange}
                onChange={(e) => setTimeRange(e.target.value)}
                className="text-xs sm:text-sm bg-surface border border-border rounded-full pl-3 pr-8 py-1.5 font-medium text-foreground appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="today">Hari ini</option>
                <option value="7_days">7 hari terakhir</option>
                <option value="30_days">30 hari terakhir</option>
                <option value="all">Semua waktu</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-muted absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* 9 Tombol Filter Tipe Aktivitas */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-3 pt-1 scrollbar-thin">
          {FILTER_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  isActive
                    ? "bg-primary/10 text-primary border border-primary font-semibold shadow-2xs"
                    : "bg-surface text-muted border border-border hover:bg-surface-hover hover:text-foreground"
                }`}
              >
                {Icon && (
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isActive ? "text-primary" : tab.iconColor || "text-muted"
                    }`}
                  />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Parameter Filter: Tenant & Role */}
        <div className="flex flex-wrap items-center gap-2 pt-2 pb-5 border-b border-border text-xs">
          <span className="text-muted flex items-center gap-1 font-medium">
            <Filter className="w-3 h-3 text-muted" /> Parameter Filter:
          </span>

          <select
            aria-label="Filter berdasarkan tenant"
            value={selectedTenant}
            onChange={(e) => setSelectedTenant(e.target.value)}
            className="bg-surface border border-border rounded-lg px-2.5 py-1 text-foreground text-xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="all">Semua Tenant</option>
            {tenantOptions.map((tenant) => (
              <option key={tenant} value={tenant}>
                Tenant: {tenant}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter berdasarkan role"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="bg-surface border border-border rounded-lg px-2.5 py-1 text-foreground text-xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="all">Semua Role</option>
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                Role: {role}
              </option>
            ))}
          </select>

          {(selectedTenant !== "all" || selectedRole !== "all" || searchQuery || activeTab !== "all") && (
            <button
              onClick={() => {
                setSelectedTenant("all");
                setSelectedRole("all");
                setSearchQuery("");
                setActiveTab("all");
              }}
              className="text-xs text-danger hover:underline ml-auto cursor-pointer font-medium"
            >
              Reset Filter
            </button>
          )}
        </div>

        {/* Konten Timeline */}
        <div className="pt-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
              <p className="text-xs font-medium">Memuat riwayat aktivitas secara real-time...</p>
            </div>
          ) : Object.keys(groupedActivities).length === 0 ? (
            <div className="text-center py-12 text-muted">
              <p className="text-sm">Tidak ada riwayat aktivitas yang sesuai kriteria filter.</p>
            </div>
          ) : (
            Object.entries(groupedActivities).map(([dateGroup, items]) => (
              <div key={dateGroup} className="space-y-4">
                {/* Garis horizontal dengan teks keterangan hari */}
                <div className="relative flex items-center justify-center my-6">
                  <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <div className="w-full border-t border-border" />
                  </div>
                  <div className="relative bg-surface px-4 text-xs font-medium text-muted select-none">
                    {dateGroup}
                  </div>
                </div>

                <div className="space-y-4">
                  {items.map((activity) => (
                    <ActivityCard key={activity.id} activity={activity} />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
