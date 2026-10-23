import type { Metadata } from "next";
import { Inter } from "next/font/google";
import TenantShell from "@/components/layouts/tenant/TenantShell";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Dashboard | Lumeno",
  description: "Lumeno Tenant Portal",
};

export default function TenantLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className={`${inter.className} w-full min-h-screen`}>
      <TenantShell>{children}</TenantShell>
    </div>
  );
}
