import { Suspense } from 'react';

export default function TenantDetailLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<p className="text-sm text-muted">Loading tenant...</p>}>{children}</Suspense>;
}
