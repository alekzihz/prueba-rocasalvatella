import { create } from 'zustand'
import { changePassword, getCurrentUser, login, logout } from '../services/auth-api'
import type { AuthUser } from '../types/auth'

type AuthStatus = 'anonymous' | 'loading' | 'authenticated'

interface AuthState {
  accessToken: string | null
  status: AuthStatus
  user: AuthUser | null
  signIn: (email: string, password: string) => Promise<AuthUser>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  signOut: () => void
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  status: 'anonymous',
  user: null,
  signIn: async (email, password) => {
    set({ status: 'loading' })

    try {
      const session = await login(email, password)
      const user = await getCurrentUser(session.accessToken)
      set({ accessToken: session.accessToken, status: 'authenticated', user })
      return user
    } catch (error) {
      set({ accessToken: null, status: 'anonymous', user: null })
      throw error
    }
  },
  changePassword: async (currentPassword, newPassword) => {
    const accessToken = get().accessToken
    if (!accessToken) {
      throw new Error('No hay una sesión activa.')
    }

    await changePassword(accessToken, currentPassword, newPassword)
    set({ accessToken: null, status: 'anonymous', user: null })
  },
  signOut: () => {
    const accessToken = get().accessToken
    set({ accessToken: null, status: 'anonymous', user: null })

    if (accessToken) {
      void logout(accessToken).catch(() => undefined)
    }
  },
}))
