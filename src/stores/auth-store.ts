import { create } from 'zustand'
import type { DemoRole } from '../demo/fixtures'

interface AuthState {
  isAuthenticated: boolean
  role: DemoRole
  setAuthenticated: (role: DemoRole) => void
  signOut: () => void
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  role: 'comprador',
  setAuthenticated: (role) => set({ isAuthenticated: true, role }),
  signOut: () => set({ isAuthenticated: false }),
}))
