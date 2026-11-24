'use client';

import { useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useForgotPassword } from '@/features/auth/hooks/useForgotPassword';


export default function ForgotPasswordPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const recovery = useForgotPassword({ invalidEmail: 'Masukkan alamat email dengan format yang valid.', invalidPassword: 'Password harus minimal 8 karakter dan mengandung huruf serta angka, maksimal 72 byte.' }, () => router.replace('/login'));
  const { email, setEmail, otp, setOtp, newPassword, setNewPassword, confirmPassword, setConfirmPassword, loading, error, setError, notice, cooldown, requestOtp, verifyOtp, resetPassword, changeEmail } = recovery;
  const step = recovery.step === 'email' ? 1 : recovery.step === 'otp' ? 2 : recovery.step === 'password' ? 3 : 'success';
  const setStep = (value: 1 | 2 | 3 | 'success') => recovery.setStep(value === 1 ? 'email' : value === 2 ? 'otp' : value === 3 ? 'password' : 'success');

  const inputClass = 'h-16 w-full rounded-2xl border border-[#c2c6d5] bg-white px-5 text-lg text-[#191c1d] outline-none transition placeholder:text-[#858b99] focus:border-[#4285f4] focus:ring-2 focus:ring-[#4285f4]/15';
  const primaryClass = 'flex h-20 w-full items-center justify-center gap-3 rounded-[18px] bg-[#4285f4] px-5 text-lg font-medium text-white shadow-sm transition hover:bg-[#3478eb] disabled:cursor-wait disabled:opacity-70';
  const secondaryClass = 'h-20 w-full rounded-[18px] border border-[#d7d9e0] bg-white px-5 text-lg font-medium text-[#424753] shadow-sm transition hover:bg-slate-50';
  const heading = step === 1 ? 'Temukan Akun Anda' : step === 2 ? 'Cek Surel Kamu' : step === 3 ? 'Ganti Password' : 'Password berhasil diubah';

  return <main className="flex min-h-screen items-center justify-center bg-white px-4 py-8 font-sans antialiased sm:px-8">
    <section aria-labelledby="recovery-title" className="w-full max-w-[980px] rounded-[28px] bg-white px-6 py-10 sm:px-16 sm:py-16">
      {step === 'success' ? <div className="py-5 text-center sm:py-8">
        <div className="mx-auto mb-7 flex h-24 w-24 items-center justify-center rounded-full bg-[#e5eaff]"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#4285f4] text-white"><Check className="h-7 w-7" strokeWidth={3} /></span></div>
        <h1 id="recovery-title" className="text-3xl font-semibold tracking-tight text-[#141b2e] sm:text-5xl">{heading}</h1>
        <p className="mx-auto mt-5 max-w-lg text-xl leading-relaxed text-[#555b69] sm:text-[28px]">Password telah berhasil diubah dan diperbarui</p>
        <button type="button" onClick={() => router.push('/login')} className="mt-16 h-24 w-full rounded-[28px] border-2 border-[#c2c6d5] text-xl font-medium text-[#424753] transition hover:bg-slate-50 sm:text-[28px]">Kembali ke Halaman Login</button>
      </div> : <>
        <header className="mb-12 text-center sm:mb-16">
          <h1 id="recovery-title" className="text-4xl font-semibold tracking-tight text-[#141b2e] sm:text-[60px]">{heading}</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-[#555b69] sm:text-[30px]">{step === 1 ? 'Masukkan Email anda untuk pemulihan' : step === 2 ? <>Masukkan kode OTP yang kami kirim ke<br className="hidden sm:block" /> {email}</> : 'Masukkan password baru yang kuat.'}</p>
        </header>

        {step === 1 && <form onSubmit={(event) => { event.preventDefault(); void requestOtp(); }} className="space-y-8">
          <div><label htmlFor="recovery-email" className="mb-2 block text-center text-xl font-medium text-[#171e32] sm:text-[30px]">Email</label><input id="recovery-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} /></div>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={loading} className={primaryClass}>{loading && <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}{loading ? 'Mengirim kode...' : 'Berikutnya'}</button>
          <button type="button" onClick={() => router.push('/login')} className={secondaryClass}>Kembali</button>
        </form>}

        {step === 2 && <form onSubmit={verifyOtp} className="space-y-8">
          <div><label htmlFor="recovery-otp" className="mb-2 block text-center text-xl font-medium text-[#171e32] sm:text-[30px]">Kode</label><input id="recovery-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} className={`${inputClass} text-center text-2xl tracking-[0.5em]`} /></div>
          {notice && <p role="status" className="text-center text-sm text-blue-800">{notice}</p>}{error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={loading} className={primaryClass}>{loading && <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}{loading ? 'Memverifikasi...' : 'Verifikasi & Lanjutkan'}</button>
          <div className="flex flex-wrap items-center justify-between gap-4 text-base"><button type="button" onClick={changeEmail} className="font-medium text-[#424753] hover:underline">Ganti Email</button><button type="button" disabled={cooldown > 0 || loading} onClick={() => void requestOtp(true)} className="font-medium text-[#2563d9] hover:underline disabled:text-slate-400 disabled:no-underline">{cooldown > 0 ? `Kirim Ulang (${cooldown} dtk)` : 'Kirim Ulang'}</button></div>
        </form>}

        {step === 3 && <form onSubmit={resetPassword} className="space-y-7">
          <div><label htmlFor="new-password" className="mb-2 block text-center text-xl font-medium text-[#171e32] sm:text-[30px]">Password Baru</label><div className="relative"><input id="new-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Masukkan password baru anda" className={`${inputClass} pr-14`} /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400">{showPassword ? <EyeOff /> : <Eye />}</button></div>
            <ul className="mt-4 space-y-1 pl-8 text-base text-[#424753] sm:text-xl"><li className={newPassword.length >= 8 ? 'text-green-700' : ''}>• Minimal 8 karakter</li><li className={/[A-Za-z]/.test(newPassword) ? 'text-green-700' : ''}>• Mengandung huruf</li><li className={/\d/.test(newPassword) ? 'text-green-700' : ''}>• Mengandung angka</li></ul>
          </div>
          <div><label htmlFor="confirm-password" className="mb-2 block text-center text-xl font-medium text-[#171e32] sm:text-[30px]">Konfirmasi Password Baru</label><div className="relative"><input id="confirm-password" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Masukkan konfirmasi password baru anda" className={`${inputClass} pr-14 ${confirmPassword && confirmPassword !== newPassword ? 'border-red-400' : ''}`} /><button type="button" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? 'Sembunyikan password' : 'Tampilkan password'} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400">{showConfirmPassword ? <EyeOff /> : <Eye />}</button></div>{confirmPassword && confirmPassword !== newPassword && <p className="mt-2 text-sm text-red-600">Konfirmasi password belum cocok.</p>}</div>
          {error && <div role="alert" className="space-y-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><p>{error}</p>{error.includes('OTP') && <div className="flex gap-4"><button type="button" onClick={() => { setStep(2); setError(''); }} className="font-medium underline">Kembali ke OTP</button><button type="button" onClick={changeEmail} className="font-medium underline">Ganti Email</button></div>}</div>}
          <button type="submit" disabled={loading} className={primaryClass}>{loading && <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}{loading ? 'Menyimpan...' : 'Reset Password'}</button>
          <button type="button" onClick={() => { setStep(2); setError(''); }} className="inline-flex items-center gap-2 text-base font-medium text-[#424753] hover:underline"><ArrowLeft className="h-4 w-4" />Kembali ke OTP</button>
        </form>}
      </>}
    </section>
  </main>;
}
