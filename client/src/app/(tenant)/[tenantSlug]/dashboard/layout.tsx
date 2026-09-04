import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard | Lumeno",
  description: "Lumeno Tenant Portal",
};

export default function TenantLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <div className="w-full min-h-screen">{children}</div>;
}

