/** Typed environment configuration for EveryDay Diary. */

export interface AppEnv {
  supabaseUrl: string
  supabaseAnonKey: string
  isSupabaseConfigured: boolean
}

const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const rawKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

export const env: AppEnv = {
  supabaseUrl: rawUrl,
  supabaseAnonKey: rawKey,
  isSupabaseConfigured: Boolean(rawUrl && rawKey),
}
