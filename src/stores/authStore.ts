import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { env } from '@/infrastructure/env'
import { authService, getAuthUserMeta } from '@/services/authService'
import { diaryRepository, LOCAL_USER_ID } from '@/repositories/diaryRepository'
import type { UserProfile } from '@/domain/profile'

interface AuthState {
  user: User | null
  session: Session | null
  profile: UserProfile | null
  initialized: boolean
  loading: boolean
  error: string | null
  localModeChosen: boolean

  isConfigured: () => boolean
  getActiveUserId: () => string
  initialize: () => () => void
  signInWithGoogle: () => Promise<void>
  signInWithEmail: (email: string, password: string) => Promise<void>
  signUpWithEmail: (email: string, password: string, displayName?: string) => Promise<boolean>
  signOut: () => Promise<void>
  continueInLocalMode: () => void
  exitLocalMode: () => void
  clearError: () => void
}

function formatAuthError(err: unknown): string {
  if (err instanceof Error) return err.message
  return 'Authentication failed. Please try again.'
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  profile: null,
  initialized: false,
  loading: false,
  error: null,
  localModeChosen: false,

  isConfigured: () => env.isSupabaseConfigured,

  getActiveUserId: () => get().user?.id ?? LOCAL_USER_ID,

  initialize: () => {
    let active = true

    const applySession = async (session: Session | null) => {
      if (!active) return
      const user = session?.user ?? null

      if (user) {
        const meta = getAuthUserMeta(user)
        const profile = await diaryRepository.ensureProfile(user.id, meta.displayName)
        await diaryRepository.migrateLocalDataToUser(user.id)
        if (!active) return
        set({
          session,
          user,
          profile,
          initialized: true,
          loading: false,
          error: null,
        })
      } else {
        set({
          session: null,
          user: null,
          profile: null,
          initialized: true,
          loading: false,
        })
      }
    }

    authService
      .getSession()
      .then(applySession)
      .catch((err) => {
        if (!active) return
        set({ initialized: true, loading: false, error: formatAuthError(err) })
      })

    const unsubscribe = authService.onAuthStateChange((_event, session) => {
      void applySession(session).catch((err) => {
        if (!active) return
        set({ initialized: true, loading: false, error: formatAuthError(err) })
      })
    })

    return () => {
      active = false
      unsubscribe()
    }
  },

  signInWithGoogle: async () => {
    set({ loading: true, error: null })
    try {
      await authService.signInWithGoogle()
    } catch (err) {
      set({ loading: false, error: formatAuthError(err) })
    }
  },

  signInWithEmail: async (email, password) => {
    set({ loading: true, error: null })
    try {
      await authService.signInWithEmail(email, password)
      set({ loading: false })
    } catch (err) {
      set({ loading: false, error: formatAuthError(err) })
    }
  },

  signUpWithEmail: async (email, password, displayName) => {
    set({ loading: true, error: null })
    try {
      const { needsEmailConfirmation } = await authService.signUpWithEmail(
        email,
        password,
        displayName,
      )
      set({ loading: false })
      return needsEmailConfirmation
    } catch (err) {
      set({ loading: false, error: formatAuthError(err) })
      return false
    }
  },

  signOut: async () => {
    set({ loading: true, error: null })
    try {
      await authService.signOut()
      set({
        user: null,
        session: null,
        profile: null,
        loading: false,
        localModeChosen: false,
      })
    } catch (err) {
      set({ loading: false, error: formatAuthError(err) })
    }
  },

  continueInLocalMode: () => set({ localModeChosen: true, error: null }),
  exitLocalMode: () => set({ localModeChosen: false, error: null }),
  clearError: () => set({ error: null }),
}))
