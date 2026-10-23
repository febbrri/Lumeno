import React from "react";
import Link from "next/link";
import {
  BookOpen,
  CircleCheck,
  GraduationCap,
  Settings,
  SlidersHorizontal,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import type { ActivityKind, TenantActivity } from "@/lib/tenant-dashboard";

export function GroupsIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 12.75c1.63 0 3.07.39 4.24.9 1.08.48 1.76 1.56 1.76 2.73V18H6v-1.61c0-1.18.68-2.26 1.76-2.73 1.17-.52 2.61-.91 4.24-.91zM4 13c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm1.13 1.1c-.37-.06-.74-.1-1.13-.1-.99 0-1.93.21-2.78.58C.48 14.9 0 15.62 0 16.43V18h4.5v-1.61c0-.83.23-1.61.63-2.29zM20 13c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm4 3.43c0-.81-.48-1.53-1.22-1.85-.85-.37-1.79-.58-2.78-.58-.39 0-.76.04-1.13.1.4.68.63 1.46.63 2.29V18H24v-1.57zM12 6c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3z" />
    </svg>
  );
}

const CARD = "rounded-xl border border-lm-card-border bg-lm-surface";

export function WelcomeCard({
  greeting,
  firstName,
  initials,
  tenantName,
}: {
  greeting: string;
  firstName: string;
  initials: string;
  tenantName: string;
}) {
  return (
    <section className={`${CARD} flex items-center gap-4 p-4 sm:gap-6 sm:p-6`}>
      <div className="flex h-[76px] w-[76px] shrink-0 items-center justify-center rounded-full bg-linear-to-br from-blue-700 to-blue-400 text-2xl font-bold text-white ring-2 ring-blue-200">
        {initials}
      </div>
      <div className="min-w-0">
        <h2 className="truncate text-2xl font-semibold leading-8 text-lm-ink">
          {greeting}, {firstName}
        </h2>
        <p className="truncate text-base leading-6 text-lm-ink-2">{tenantName}</p>
      </div>
    </section>
  );
}

function InfoCell({ label, children, divided }: { label: string; children: React.ReactNode; divided: boolean }) {
  return (
    <div className={`px-5 py-5 ${divided ? "border-l border-lm-divider" : ""}`}>
      <p className="text-xs font-semibold uppercase leading-4 tracking-wider text-lm-ink-3">{label}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

export function TenantStatusBadge({ status }: { status: "ACTIVE" | "SUSPENDED" | undefined }) {
  const active = status === "ACTIVE";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
        active
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-red-500"}`} />
      {status ? (active ? "Active" : "Suspended") : "-"}
    </span>
  );
}

export function TenantInfoStrip({
  shortId,
  slug,
  joined,
  status,
}: {
  shortId: string;
  slug: string;
  joined: string;
  status: "ACTIVE" | "SUSPENDED" | undefined;
}) {
  const valueClass = "truncate text-lg font-semibold leading-7 text-lm-ink";
  return (
    <section className={`${CARD} grid grid-cols-2 overflow-hidden lg:grid-cols-[1.086fr_1fr_1fr_1.086fr]`}>
      <InfoCell label="ID" divided={false}>
        <p className={valueClass}>{shortId}</p>
      </InfoCell>
      <InfoCell label="Tenant ID" divided>
        <p className={valueClass}>{slug}</p>
      </InfoCell>
      <InfoCell label="Joined" divided>
        <p className={valueClass}>{joined}</p>
      </InfoCell>
      <InfoCell label="Status" divided>
        <TenantStatusBadge status={status} />
      </InfoCell>
    </section>
  );
}

function StatCard({
  label,
  value,
  tile,
  children,
}: {
  label: string;
  value: string;
  tile: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`${CARD} flex items-center gap-4 px-5 py-[22px]`}>
      <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tile}`}>{children}</div>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase leading-4 tracking-wider text-lm-ink-3">{label}</p>
        <p className="text-2xl font-bold leading-8 text-lm-ink">{value}</p>
      </div>
    </div>
  );
}

export function StatsRow({ mentors, students, courses }: { mentors: string; students: string; courses: string }) {
  return (
    <section className="grid grid-cols-1 gap-6 sm:grid-cols-3">
      <StatCard label="Total Mentors" value={mentors} tile="bg-[#ffefd1] text-[#7a5900]">
        <GraduationCap className="h-6 w-6" />
      </StatCard>
      <StatCard label="Total Students" value={students} tile="bg-[#d1fae5] text-[#065f46]">
        <Users className="h-6 w-6" />
      </StatCard>
      <StatCard label="Total Courses" value={courses} tile="bg-[#d8e2ff] text-[#0058bd]">
        <BookOpen className="h-6 w-6" />
      </StatCard>
    </section>
  );
}

export function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="border-b border-lm-divider pb-2 text-xl font-semibold leading-7 text-lm-ink">{children}</h2>
  );
}

function QuickActionCard({
  href,
  title,
  description,
  tile,
  children,
}: {
  href: string;
  title: string;
  description: string;
  tile: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`${CARD} flex items-start gap-4 p-5 transition-shadow hover:shadow-md`}
    >
      <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tile}`}>
        {children}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold leading-5 text-lm-ink">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-lm-ink-2">{description}</p>
      </div>
    </Link>
  );
}

export function QuickActions({ base }: { base: string }) {
  return (
    <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
      <QuickActionCard
        href={`${base}/users`}
        title="Manage Users"
        description="Manage students, mentors, and staff"
        tile="bg-[#eff3ff] text-[#0058bd]"
      >
        <UserCog className="h-5 w-5" />
      </QuickActionCard>
      <QuickActionCard
        href={`${base}/classes`}
        title="Manage Group Classes"
        description="Manage regular classes and student groups"
        tile="bg-[#ffefd1] text-[#7a5900]"
      >
        <GroupsIcon className="h-5 w-5" />
      </QuickActionCard>
      <QuickActionCard
        href={`${base}/enrollments`}
        title="Individual Enrollments"
        description="Manage private student enrollments"
        tile="bg-[#d1fae5] text-[#065f46]"
      >
        <UserCheck className="h-5 w-5" />
      </QuickActionCard>
      <QuickActionCard
        href={`${base}/settings`}
        title="Workspace Settings"
        description="Manage institution profile and usage"
        tile="bg-[#e8eeff] text-[#0058bd]"
      >
        <SlidersHorizontal className="h-5 w-5" />
      </QuickActionCard>
    </div>
  );
}

const ACTIVITY_STYLES: Record<ActivityKind, { tile: string; icon: React.ReactNode }> = {
  student: { tile: "bg-[#d1fae5] text-[#065f46]", icon: <UserPlus className="h-[18px] w-[18px]" /> },
  class: { tile: "bg-[#ffefd1] text-[#7a5900]", icon: <GroupsIcon className="h-[18px] w-[18px]" /> },
  mentor: { tile: "bg-[#e8eeff] text-[#0058bd]", icon: <UserCheck className="h-[18px] w-[18px]" /> },
  enrollment: { tile: "bg-[#eff3ff] text-[#0058bd]", icon: <CircleCheck className="h-[18px] w-[18px]" /> },
  profile: { tile: "bg-[#e7e8e9] text-[#424753]", icon: <Settings className="h-[18px] w-[18px]" /> },
};

export function ActivityList({ activities }: { activities: TenantActivity[] }) {
  return (
    <ul className={`${CARD} mt-2 overflow-hidden pt-4`}>
      {activities.map((activity, index) => {
        const style = ACTIVITY_STYLES[activity.kind];
        return (
          <li
            key={activity.id}
            className={`flex items-start gap-3 px-3.5 py-4 ${index > 0 ? "border-t border-lm-divider" : ""}`}
          >
            <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.tile}`}>
              {style.icon}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold leading-[15px] text-lm-ink">{activity.title}</p>
              <p className="mt-0.5 text-[11px] leading-4 text-lm-ink-3">{activity.time}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
