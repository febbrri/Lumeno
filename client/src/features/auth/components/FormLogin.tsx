import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff } from 'lucide-react';
import Image from 'next/image';
import Cookies from 'js-cookie';
import { loginSchema } from '@/lib/schemas/auth';
import { fetchApi } from '@/lib/api';
import { useAuthStore } from '@/features/auth/store/useAuthStore'; // 👈 1. Import Zustand store lu

export default function LoginForm({
  onLoginSuccess,
}: {
  onLoginSuccess: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // 👈 2. Ambil fungsi 'setUser' dari Zustand
  const setUser = useAuthStore((state) => state.setUser);

  const bgLogin = "/images/bg-login.png";
  const logo = "/images/logo.png";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const validation = loginSchema.safeParse({ email, password });
    if (!validation.success) {
      setErrorMsg(validation.error.issues[0]?.message || 'Format input tidak valid');
      return;
    }

    setLoading(true);

    try {
      const response = await fetchApi('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      if (response.success && response.data?.token) {
        // Simpan token di cookies (buat Satpam Middleware)
        Cookies.set('token', response.data.token, { expires: 7 });

        if (response.data.user) {
          // (Opsional kalau masih mau pakai cookie user)
          Cookies.set('user', JSON.stringify(response.data.user), { expires: 7 });

          // 🔥 3. SIHIR ZUSTAND: Masukin data user ke brankas global & localStorage!
          setUser(response.data.user);
        }

        onLoginSuccess();
      } else {
        setErrorMsg('Gagal login: Respons tidak valid dari server');
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Terjadi kesalahan saat login');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#f4f5f8] flex flex-col lg:flex-row relative font-sans selection:bg-blue-100 selection:text-blue-900 overflow-hidden">
      {/* Background Image Container spanning full screen */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <Image
          src={bgLogin}
          alt="Background Login"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center lg:object-bottom-left"
        />
        <div className="absolute inset-0 bg-linear-to-tr from-blue-500/20 to-amber-500/10 pointer-events-none" />
      </div>

      {/* Left Panel */}
      <div className="relative w-full lg:w-8/12 min-h-145 lg:min-h-screen p-8 sm:p-12 lg:p-16 flex flex-col justify-between overflow-hidden bg-transparent z-10">
        <div className={`relative z-10 flex items-center space-x-2 `}>
          <Image
            src={logo}
            alt="Lumeno Logo"
            width={24}
            height={24}
          />
          <span className="text-xl font-bold tracking-tight text-[#131b2e] font-sans">
            Lumeno
          </span>
        </div>

        <div className="relative z-10 max-w-xl pb-2 sm:pb-6">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-[#131b2e] tracking-tight leading-[1.12] mb-3">
            Temukan arahmu.<br />
            Terus bertumbuh.
          </h1>
          <p className="text-[#334155] text-sm sm:text-base font-medium leading-relaxed max-w-md">
            Lumeno membantu setiap perjalanan belajar menjadi lebih terarah.
          </p>
        </div>
      </div>

      {/* Right Panel */}
      <div className="w-full lg:w-4/12 bg-white/90 backdrop-blur-md flex flex-col justify-center px-6 sm:px-12 lg:px-16 py-12 sm:py-16 lg:rounded-l-[40px] shadow-2xl relative z-20">
        <div className="w-full max-w-md mx-auto">

          <div className="mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#131b2e] tracking-tight mb-2">
              Selamat datang kembali
            </h2>
            <p className="text-[#424753] text-sm sm:text-base font-normal">
              Masuk untuk melanjutkan perjalanan belajarmu.
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl flex items-center justify-between">
              <span>{errorMsg}</span>
              <button onClick={() => setErrorMsg('')} className="text-red-400 font-bold ml-2">✕</button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-[#131b2e] mb-1.5">
                Email
              </label>
              <div className="relative flex items-center">
                <Mail className="absolute left-3.5 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Masukkan email Anda"
                  className="w-full pl-10 pr-3 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-[#131b2e]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => alert('Fitur lupa password belum tersedia.')}
                  className="text-xs font-normal text-[#0058bd] hover:text-blue-700 hover:underline cursor-pointer transition"
                >
                  Lupa password?
                </button>
              </div>
              <div className="relative flex items-center">
                <Lock className="absolute left-3.5 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password Anda"
                  className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 text-slate-400 hover:text-slate-600 focus:outline-none cursor-pointer p-0.5"
                  title={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#0f172a] hover:bg-[#1e293b] text-white font-medium text-sm rounded-full transition shadow-sm active:scale-[0.99] flex items-center justify-center gap-2 mt-2 cursor-pointer disabled:opacity-75"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Memproses...</span>
                </div>
              ) : (
                <span>Masuk</span>
              )}
            </button>
          </form>


        </div>
      </div>
    </div>
  );
}
