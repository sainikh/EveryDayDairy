import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { env } from './env'

/**
 * Singleton Supabase client.
 * Returns `null` when `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are not configured,
 * allowing the app to run in offline/local-only mode without crashing.
 */
export const supabase: SupabaseClient | null = env.isSupabaseConfigured
  ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null

/** Returns the configured Supabase client or throws a descriptive error. */
export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment.',
    )
  }
  return supabase
}
