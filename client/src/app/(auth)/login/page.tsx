"use client";

import React from 'react';
import LoginForm from '@/features/auth/components/FormLogin';
import Cookies from 'js-cookie';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();

  const handleLoginSuccess = () => {
    const userCookie = Cookies.get('user');
    if (userCookie) {
      try {
        const user = JSON.parse(userCookie);
        if (user.role === 'super_admin') {
          router.push("/superadmin/dashboard");
          return;
        }
        if (user.tenantSlug) {
          router.push(`/${user.tenantSlug}/dashboard`);
          return;
        }
      } catch (e) {
        console.error(e);
      }
    }
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans antialiased">
      <LoginForm onLoginSuccess={handleLoginSuccess} />
    </div>
  );
}


