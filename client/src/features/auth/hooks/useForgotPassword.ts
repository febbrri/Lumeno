'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { fetchApi } from '@/lib/api';

export type ForgotPasswordStep = 'email' | 'otp' | 'password' | 'success';
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function useForgotPassword(messages: { invalidEmail: string; invalidPassword: string }, onSuccess?: () => void) {
  const [step, setStep] = useState<ForgotPasswordStep>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const passwordValid = newPassword.length >= 8 && /[A-Za-z]/.test(newPassword) && /\d/.test(newPassword) && new TextEncoder().encode(newPassword).length <= 72;

  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const requestOtp = async (resend = false) => {
    setError(''); setNotice('');
    const normalizedEmail = email.trim().toLowerCase();
    if (!emailPattern.test(normalizedEmail)) { setError(messages.invalidEmail); return; }
    setLoading(true);
    try {
      await fetchApi('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email: normalizedEmail }) });
      setEmail(normalizedEmail); setOtp(''); setStep('otp'); setCooldown(60); setFailedAttempts(0);
      setNotice(`${resend ? 'Jika email terdaftar, OTP baru telah dikirim.' : 'Jika email terdaftar, OTP telah dikirim.'} Periksa Inbox maupun Spam.`);
    } catch (err) { setError(err instanceof Error ? err.message : 'Tidak dapat mengirim OTP. Coba lagi.'); }
    finally { setLoading(false); }
  };

  const verifyOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('');
    if (!/^\d{6}$/.test(otp)) { setError('Kode OTP harus terdiri dari 6 angka.'); return; }
    setLoading(true);
    try {
      await fetchApi('/auth/verify-otp', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase(), otp }) });
      setFailedAttempts(0); setStep('password');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Kode OTP tidak valid atau sudah kedaluwarsa.';
      const attempts = failedAttempts + 1;
      setFailedAttempts(attempts);
      if (attempts >= 5 || /too many|terlalu banyak|locked/i.test(message)) {
        setError('Terlalu banyak percobaan gagal. Silakan minta kode OTP baru.');
        setStep('email'); setOtp(''); setNewPassword(''); setConfirmPassword(''); setNotice(''); setCooldown(0); setFailedAttempts(0);
      } else { setError(message); setOtp(''); }
    } finally { setLoading(false); }
  };

  const changeEmail = () => { setStep('email'); setOtp(''); setError(''); setNotice(''); };
  const resetPassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(''); setNotice('');
    if (!passwordValid) { setError(messages.invalidPassword); return; }
    if (newPassword !== confirmPassword) { setError('Konfirmasi password tidak sama dengan password baru.'); return; }
    setLoading(true);
    try {
      await fetchApi('/auth/reset-password', { method: 'POST', body: JSON.stringify({ email: email.trim().toLowerCase(), otp, newPassword, confirmPassword }) });
      setStep('success');
      onSuccess?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mengubah password. Coba lagi.';
      const otpFailure = /otp|kode.{0,12}(salah|tidak valid|kedaluwarsa)|expired|invalid.{0,12}code|attempt|percobaan|terlalu banyak|locked|limit/i.test(message);
      if (!otpFailure) { setError(message); return; }
      const attempts = failedAttempts + 1;
      setFailedAttempts(attempts);
      if (/attempt|percobaan|terlalu banyak|locked|limit/i.test(message) || attempts >= 5) {
        setError('Terlalu banyak percobaan gagal. Silakan minta kode OTP baru.');
        setStep('email'); setOtp(''); setNewPassword(''); setConfirmPassword(''); setNotice(''); setCooldown(0); setFailedAttempts(0);
      } else {
        setError(/invalid|expired/i.test(message) ? 'Kode OTP tidak valid atau sudah kedaluwarsa.' : message);
        setOtp(''); setStep('otp');
      }
    } finally { setLoading(false); }
  };

  return { step, setStep, email, setEmail, otp, setOtp, newPassword, setNewPassword, confirmPassword, setConfirmPassword, loading, error, setError, notice, setNotice, cooldown, failedAttempts, passwordValid, requestOtp, verifyOtp, resetPassword, changeEmail };
}
