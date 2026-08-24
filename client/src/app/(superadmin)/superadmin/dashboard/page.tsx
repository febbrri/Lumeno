"use client";

import React, { useState, useEffect } from 'react';
import { useAuthStore } from '@/features/auth/store/useAuthStore';
import { useRouter } from 'next/navigation';
import Cookies from 'js-cookie';

export default function SuperadminDashboardPage() {
  const router = useRouter();
  const [isMounted, setIsMounted] = useState(false); // 👈 1. State buat ngecek mount

  const { user, logout } = useAuthStore();

  // 👈 2. Pastikan komponen cuma render data setelah di client (browser)
  useEffect(() => {
    setIsMounted(true);
  }, []);

  const handleLogout = () => {
    logout();
    Cookies.remove('token');
    router.push('/login');
  };

  // 👈 3. Selama belum mounted di browser, jangan render apa-apa / kasih loading skeleton
  if (!isMounted) {
    return <div className="p-8 text-slate-500">Memuat halaman...</div>;
  }

  return (
    <div className="flex min-h-screen">
      <main className="flex-1 flex flex-col">
        <div className="p-8 bg-white">
          <h1 className="text-2xl font-bold text-slate-800 mb-2">Super Admin Dashboard</h1>
          
          {user ? (
            <div className="mt-4 text-left bg-amber-50 rounded-xl p-4 text-sm text-slate-700 space-y-1">
              <p><span className="font-semibold">Nama:</span> {user.name}</p>
              <p><span className="font-semibold">Email:</span> {user.email}</p>
              <p><span className="font-semibold">Role:</span> {user.role}</p>
            </div>
          ) : (
            <p className="text-slate-500 text-sm mt-2">Belum ada sesi login.</p>
          )}

          <button
            onClick={handleLogout}
            className="mt-6 w-full py-2.5 bg-red-500 hover:bg-red-600 text-white text-sm font-medium rounded-xl transition cursor-pointer"
          >
            Logout
          </button>
        </div>
      </main>
    </div>
  );
}