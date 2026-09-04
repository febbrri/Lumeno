"use client";

import React, { useState, useEffect } from 'react';
import { useAuthStore } from '@/features/auth/store/useAuthStore'; 
import { useRouter, useParams } from 'next/navigation';
import Cookies from 'js-cookie';

export default function TenantDashboardPage() {
  const router = useRouter();
  const params = useParams<{ tenantSlug: string }>();
  const [isMounted, setIsMounted] = useState(false);

  
  const { user, logout } = useAuthStore();

  
  useEffect(() => {
    setIsMounted(true);
  }, []);

  
  
  
  useEffect(() => {
    if (!isMounted || !user) return;
    if (user.role === 'super_admin') return;

    if (!user.tenantSlug || user.tenantSlug !== params.tenantSlug) {
      router.replace(user.tenantSlug ? `/${user.tenantSlug}/dashboard` : '/login');
    }
  }, [isMounted, user, params.tenantSlug, router]);

  const handleLogout = () => {
    logout(); 
    Cookies.remove('token'); 
    Cookies.remove('user'); 
    router.push('/login'); 
  };

  if (!isMounted) return null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="p-8 bg-white rounded-2xl shadow-sm border border-slate-200 text-center max-w-md w-full">
        <h1 className="text-2xl font-bold text-slate-800 mb-2">Tenant Dashboard</h1>

        {user ? (
          <div className="mt-4 text-left bg-slate-50 rounded-xl p-4 text-sm text-slate-700 space-y-1">
            <p><span className="font-semibold">Nama:</span> {user.name}</p>
            <p><span className="font-semibold">Email:</span> {user.email}</p>
            <p><span className="font-semibold">Role:</span> {user.role}</p>
          </div>
        ) : (
          <p className="text-slate-500 text-sm mt-2">Memuat data pengguna...</p>
        )}

        <button
          onClick={handleLogout}
          className="mt-6 w-full py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-medium rounded-xl transition cursor-pointer"
        >
          Logout
        </button>
      </div>
    </div>
  );
}
