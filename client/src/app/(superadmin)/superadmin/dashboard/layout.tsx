import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Super Admin Dashboard | Lumeno",
  description: "Lumeno Super Admin Management Portal",
};

export default function SuperAdminDashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <div className="w-full min-h-screen">{children}</div>;
}

