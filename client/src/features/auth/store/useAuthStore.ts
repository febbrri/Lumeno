import { create } from 'zustand'
import { persist } from 'zustand/middleware'


interface User {
  id: string
  name: string
  email: string
  role: string
  tenantId: string | null
  tenantSlug: string | null
}

interface AuthState {
  user: User | null
  setUser: (userData: User) => void
  logout: () => void
}


export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null, 

      
      setUser: (userData) => set({ user: userData }),

      
      logout: () => set({ user: null }),
    }),
    {
      name: 'lumeno-auth-storage', 
    }
  )
)
