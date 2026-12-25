import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'
import { requireSupabase, supabase } from '@/infrastructure/supabaseClient'

export interface AuthUserMeta {
  displayName: string
  email: string | null
  avatarUrl: string | null
}

/** Extracts normalized profile metadata from a Supabase User (supports Google OAuth & email). */
export function getAuthUserMeta(user: User): AuthUserMeta {
  const meta = user.user_metadata ?? {}
  const displayName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    (user.email ? user.email.split('@')[0] : 'Me')

  const avatarUrl =
    (typeof meta.avatar_url === 'string' && meta.avatar_url) ||
    (typeof meta.picture === 'string' && meta.picture) ||
    null

  return {
    displayName,
    email: user.email ?? null,
    avatarUrl,
  }
}

export const authService = {
  /** Initiates Google OAuth sign-in flow and redirects back to the app origin. */
  async signInWithGoogle(): Promise<void> {
    const client = requireSupabase()
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
        queryParams: {
          prompt: 'select_account',
        },
      },
    })
    if (error) throw error
  },

  /** Signs in an existing user with email and password. */
  async signInWithEmail(email: string, password: string): Promise<Session | null> {
    const client = requireSupabase()
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) throw error
    return data.session
  },

  /** Registers a new user with email and password. */
  async signUpWithEmail(
    email: string,
    password: string,
    displayName?: string,
  ): Promise<{ session: Session | null; needsEmailConfirmation: boolean }> {
    const client = requireSupabase()
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: displayName?.trim() ? { full_name: displayName.trim() } : undefined,
      },
    })
    if (error) throw error
    return {
      session: data.session,
      needsEmailConfirmation: Boolean(data.user && !data.session),
    }
  },

  /** Signs out the current user. */
  async signOut(): Promise<void> {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  },

  /** Retrieves the active session, or null if unauthenticated / unconfigured. */
  async getSession(): Promise<Session | null> {
    if (!supabase) return null
    const { data, error } = await supabase.auth.getSession()
    if (error) throw error
    return data.session
  },

  /** Subscribes to authentication state changes. Returns an unsubscribe function. */
  onAuthStateChange(
    callback: (event: AuthChangeEvent, session: Session | null) => void,
  ): () => void {
    if (!supabase) return () => {}
    const { data } = supabase.auth.onAuthStateChange(callback)
    return () => data.subscription.unsubscribe()
  },
}
