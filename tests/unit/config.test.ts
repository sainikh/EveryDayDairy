import { afterEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ createClient: vi.fn(() => ({ client: true })) }))
vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.createClient }))

describe('environment and Supabase client configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
    mocks.createClient.mockClear()
  })

  it('trims environment values and reports missing configuration', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '  ')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '  public-key  ')
    const { env } = await import('@/infrastructure/env')
    expect(env).toEqual({ supabaseUrl: '', supabaseAnonKey: 'public-key', isSupabaseConfigured: false })
  })

  it('creates a persistent session client when configured', async () => {
    vi.doMock('@/infrastructure/env', () => ({ env: {
      supabaseUrl: 'https://example.supabase.co', supabaseAnonKey: 'public-key', isSupabaseConfigured: true,
    } }))
    const clientModule = await import('@/infrastructure/supabaseClient')
    expect(clientModule.supabase).toEqual({ client: true })
    expect(mocks.createClient).toHaveBeenCalledWith('https://example.supabase.co', 'public-key', {
      auth: { autoRefreshToken: true, persistSession: true, detectSessionInUrl: true },
    })
    expect(clientModule.requireSupabase()).toEqual({ client: true })
  })

  it('returns null and throws a helpful message when not configured', async () => {
    vi.doMock('@/infrastructure/env', () => ({ env: {
      supabaseUrl: '', supabaseAnonKey: '', isSupabaseConfigured: false,
    } }))
    const clientModule = await import('@/infrastructure/supabaseClient')
    expect(clientModule.supabase).toBeNull()
    expect(() => clientModule.requireSupabase()).toThrow(/Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY/)
    expect(mocks.createClient).not.toHaveBeenCalled()
  })

  it('defines the IndexedDB tables and important indexes', async () => {
    vi.doUnmock('@/infrastructure/env')
    const { db } = await import('@/infrastructure/localDatabase')
    expect(db.tables.map((table) => table.name)).toEqual(['entries', 'templates', 'profiles'])
    expect(db.table('entries').schema.indexes.map((index) => index.name)).toEqual([
      'userId', 'entryDate', 'updatedAt', 'syncStatus', 'deletedAt',
    ])
  })
})
