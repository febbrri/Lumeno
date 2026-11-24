'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, X } from 'lucide-react';
import { useForgotPassword } from '@/features/auth/hooks/useForgotPassword';


export default function ForgotPasswordModal({ onClose }: { onClose: () => void }) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const recovery = useForgotPassword({ invalidEmail: 'Masukkan alamat email yang valid.', invalidPassword: 'Password minimal 8 karakter, mengandung huruf dan angka, serta maksimal 72 byte.' });
  const { step, setStep, email, setEmail, otp, setOtp, newPassword, setNewPassword, confirmPassword, setConfirmPassword, loading, error, setError, notice, cooldown, requestOtp, verifyOtp, resetPassword, changeEmail } = recovery;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loading, onClose]);

  const heading = step === 'email' ? 'Temukan Akun Anda' : step === 'otp' ? 'Cek Surel Kamu' : step === 'password' ? 'Ganti Password' : 'Password berhasil diubah';
  const fieldClass = 'h-[54px] w-full rounded-xl border border-[#c2c6d5] bg-white px-4 text-base text-[#191c1d] outline-none transition placeholder:text-[#858b99] focus:border-[#4285f4] focus:ring-2 focus:ring-[#4285f4]/15';
  const primaryClass = 'flex min-h-[54px] w-full items-center justify-center gap-2 rounded-xl bg-[#4285f4] px-4 py-3 text-base font-medium text-white shadow-sm transition hover:bg-[#3478eb] disabled:cursor-wait disabled:opacity-70';
  const secondaryClass = 'min-h-[54px] w-full rounded-xl border border-[#d7d9e0] bg-white px-4 py-3 text-base font-medium text-[#424753] shadow-sm transition hover:bg-slate-50';
  const message = (text: string, kind: 'error' | 'notice' = 'error') => <p role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-3 py-2.5 text-sm ${kind === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-blue-100 bg-blue-50 text-blue-800'}`}>{text}</p>;

  return <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/65 p-4 backdrop-blur-[3px] sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !loading) onClose(); }}>
    <section role="dialog" aria-modal="true" aria-labelledby="forgot-password-title" className="relative my-auto max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-[28px] border border-[#e6e8ef] bg-white px-6 py-8 shadow-[0_28px_90px_rgba(15,23,42,0.3)] sm:px-10 sm:py-10">
      {step !== 'success' && <button type="button" onClick={onClose} aria-label="Tutup" className="absolute right-4 top-4 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X className="h-5 w-5" /></button>}

      {step === 'success' ? <div className="py-3 text-center">
        <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#e5eaff]"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#4285f4] text-white"><Check className="h-6 w-6" strokeWidth={3} /></span></div>
        <h2 id="forgot-password-title" className="text-2xl font-semibold tracking-tight text-[#141b2e] sm:text-[30px]">{heading}</h2>
        <p className="mx-auto mt-3 max-w-sm text-base leading-6 text-[#555b69]">Password telah berhasil diubah dan diperbarui</p>
        <button type="button" onClick={onClose} className={`${secondaryClass} mt-8`}>Kembali ke Halaman Login</button>
      </div> : <>
        <header className="mb-8 pr-7 text-center">
          <h2 id="forgot-password-title" className="text-[28px] font-semibold tracking-tight text-[#141b2e] sm:text-[32px]">{heading}</h2>
          <p className="mt-2 text-base leading-6 text-[#555b69]">{step === 'email' ? 'Masukkan Email anda untuk pemulihan' : step === 'otp' ? <>Masukkan kode OTP yang kami kirim ke <span className="font-medium">{email}</span></> : 'Masukkan password baru yang kuat.'}</p>
        </header>

        {step === 'email' && <form onSubmit={(event) => { event.preventDefault(); void requestOtp(); }} className="space-y-5">
          <div><label htmlFor="recovery-email" className="mb-2 block text-center text-base font-medium text-[#171e32]">Email</label><input id="recovery-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Masukkan email Anda" className={fieldClass} /></div>
          {error && message(error)}<button type="submit" disabled={loading} className={primaryClass}>{loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}{loading ? 'Mengirim kode...' : 'Berikutnya'}</button>
          <button type="button" onClick={onClose} className={secondaryClass}>Kembali</button>
        </form>}

        {step === 'otp' && <form onSubmit={verifyOtp} className="space-y-5">
          <div><label htmlFor="recovery-otp" className="mb-2 block text-center text-base font-medium text-[#171e32]">Kode</label><input id="recovery-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Masukkan 6 digit kode" className={`${fieldClass} text-center text-lg tracking-[0.4em]`} /></div>
          {notice && message(notice, 'notice')}{error && message(error)}
          <button type="submit" className={primaryClass}>Berikutnya</button>
          <div className="flex items-center justify-between gap-3 text-sm"><button type="button" onClick={changeEmail} className="font-medium text-[#424753] hover:underline">Ganti Email</button><button type="button" disabled={cooldown > 0 || loading} onClick={() => void requestOtp(true)} className="font-medium text-[#2563d9] hover:underline disabled:text-slate-400 disabled:no-underline">{cooldown > 0 ? `Kirim Ulang (${cooldown} dtk)` : 'Kirim Ulang'}</button></div>
        </form>}

        {step === 'password' && <form onSubmit={resetPassword} className="space-y-4">
          <div><label htmlFor="new-password" className="mb-2 block text-center text-base font-medium text-[#171e32]">Password Baru</label><div className="relative"><input id="new-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Masukkan password baru anda" className={`${fieldClass} pr-12`} /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400">{showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button></div>
            <ul className="mt-3 space-y-1 pl-5 text-sm text-[#424753]"><li className={newPassword.length >= 8 ? 'text-green-700' : ''}>• Minimal 8 karakter</li><li className={/[A-Za-z]/.test(newPassword) ? 'text-green-700' : ''}>• Mengandung huruf</li><li className={/\d/.test(newPassword) ? 'text-green-700' : ''}>• Mengandung angka</li></ul>
          </div>
          <div><label htmlFor="confirm-password" className="mb-2 block text-center text-base font-medium text-[#171e32]">Konfirmasi Password Baru</label><div className="relative"><input id="confirm-password" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Masukkan konfirmasi password" className={`${fieldClass} pr-12 ${confirmPassword && confirmPassword !== newPassword ? 'border-red-400' : ''}`} /><button type="button" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? 'Sembunyikan password' : 'Tampilkan password'} className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400">{showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button></div>{confirmPassword && confirmPassword !== newPassword && <p className="mt-1 text-xs text-red-600">Konfirmasi password belum cocok.</p>}</div>
          {error && <div className="space-y-2">{message(error)}{error.includes('OTP') && <div className="flex justify-between text-sm"><button type="button" onClick={() => { setStep('otp'); setError(''); }} className="font-medium text-[#2563d9] hover:underline">Kembali ke OTP</button><button type="button" onClick={changeEmail} className="font-medium text-[#2563d9] hover:underline">Ganti Email</button></div>}</div>}
          <button type="submit" disabled={loading} className={primaryClass}>{loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}{loading ? 'Menyimpan...' : 'Simpan'}</button>
          <button type="button" onClick={() => { setStep('otp'); setError(''); }} className="inline-flex items-center gap-2 text-sm font-medium text-[#424753] hover:underline"><ArrowLeft className="h-4 w-4" />Kembali ke OTP</button>
        </form>}
      </>}
    </section>
  </div>;
}
