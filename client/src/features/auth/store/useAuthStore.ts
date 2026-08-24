import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// 1. Definisikan bentuk data (Type) user lu
interface User {
  id: string
  name: string
  email: string
  role: string
}

interface AuthState {
  user: User | null
  setUser: (userData: User) => void
  logout: () => void
}

// 2. Bikin store Zustand-nya
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null, // Data awal kosong sebelum login

      // Fungsi buat nyimpen data user pas login sukses
      setUser: (userData) => set({ user: userData }),

      // Fungsi buat ngapus data pas user logout
      logout: () => set({ user: null }),
    }),
    {
      name: 'lumeno-auth-storage', // Nama kunci unik di localStorage browser
    }
  )
)