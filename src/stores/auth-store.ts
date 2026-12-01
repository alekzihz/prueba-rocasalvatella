import { create } from 'zustand'
import { changePassword, getCurrentUser, login, logout } from '../services/auth-api'
import type { AuthUser } from '../types/auth'

type AuthStatus = 'anonymous' | 'loading' | 'restoring' | 'authenticated'

const SESSION_STORAGE_KEY = 'brezo.workspace.access-token'
const storedAccessToken = readStoredAccessToken()
let restorePromise: Promise<void> | null = null

interface AuthState {
  accessToken: string | null
  status: AuthStatus
  user: AuthUser | null
  restoreSession: () => Promise<void>
  signIn: (email: string, password: string) => Promise<AuthUser>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  signOut: () => void
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: storedAccessToken,
  status: storedAccessToken ? 'restoring' : 'anonymous',
  user: null,
  restoreSession: async () => {
    if (restorePromise) return restorePromise

    const accessToken = get().accessToken
    if (!accessToken) {
      set({ status: 'anonymous' })
      return
    }

    restorePromise = (async () => {
      try {
        const user = await getCurrentUser(accessToken)
        set({ status: 'authenticated', user })
      } catch {
        clearStoredAccessToken()
        set({ accessToken: null, status: 'anonymous', user: null })
      } finally {
        restorePromise = null
      }
    })()

    return restorePromise
  },
  signIn: async (email, password) => {
    set({ status: 'loading' })

    try {
      const session = await login(email, password)
      const user = await getCurrentUser(session.accessToken)
      storeAccessToken(session.accessToken)
      set({ accessToken: session.accessToken, status: 'authenticated', user })
      return user
    } catch (error) {
      clearStoredAccessToken()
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
    clearStoredAccessToken()
    set({ accessToken: null, status: 'anonymous', user: null })
  },
  signOut: () => {
    const accessToken = get().accessToken
    clearStoredAccessToken()
    set({ accessToken: null, status: 'anonymous', user: null })

    if (accessToken) {
      void logout(accessToken).catch(() => undefined)
    }
  },
}))

function readStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null

  try {
    return window.sessionStorage.getItem(SESSION_STORAGE_KEY)
  } catch {
    return null
  }
}

function storeAccessToken(accessToken: string): void {
  if (typeof window === 'undefined') return

  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, accessToken)
  } catch {
    // La sesión en memoria sigue funcionando si el navegador bloquea storage.
  }
}

function clearStoredAccessToken(): void {
  if (typeof window === 'undefined') return

  try {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY)
  } catch {
    // No hay nada más que limpiar si storage no está disponible.
  }
}
