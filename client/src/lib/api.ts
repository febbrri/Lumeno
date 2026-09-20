import Cookies from 'js-cookie';
import { useAuthStore } from '@/features/auth/store/useAuthStore';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api').replace(/\/$/, '');


function clearSessionAndRedirectToLogin() {
  Cookies.remove('token');
  Cookies.remove('user');
  useAuthStore.getState().logout();

  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
}

export const fetchApi = async (endpoint: string, options: RequestInit = {}) => {
  const token = Cookies.get('token');
  const isFormData = options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearSessionAndRedirectToLogin();
    }

    if (Array.isArray(data?.errors)) {
      const messages = data.errors
        .filter((issue: unknown): issue is { message: string } => !!issue && typeof issue === 'object' && 'message' in issue && typeof issue.message === 'string')
        .map((issue: { message: string }) => issue.message);
      throw new Error(messages.join('. ') || data.message || 'Data tidak valid');
    } else if (data?.message) {
      throw new Error(data.message);
    } else {
      throw new Error('Terjadi kesalahan pada server');
    }
  }

  return data;
};
