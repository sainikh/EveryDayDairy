import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  subscriptionUnsubscribe: vi.fn(),
  client: { auth: {} as Record<string, unknown> },
  configured: true,
}))

vi.mock('@/infrastructure/supabaseClient', () => ({
  requireSupabase: () => {
    if (!mocks.configured) throw new Error('Supabase is not configured')
    return mocks.client
  },
  get supabase() {
    return mocks.configured ? mocks.client : null
  },
}))

import { authService, getAuthUserMeta } from '@/services/authService'

const testUser = (user_metadata: Record<string, unknown> = {}, email: string | null = 'a@example.com') => ({
  id: 'user-1', user_metadata, email,
}) as never

describe('authService', () => {
  beforeEach(() => {
    mocks.configured = true
    mocks.signInWithOAuth.mockReset().mockResolvedValue({ error: null })
    mocks.signInWithPassword.mockReset().mockResolvedValue({ data: { session: { access_token: 'token' } }, error: null })
    mocks.signUp.mockReset().mockResolvedValue({ data: { user: { id: 'u1' }, session: null }, error: null })
    mocks.signOut.mockReset().mockResolvedValue({ error: null })
    mocks.getSession.mockReset().mockResolvedValue({ data: { session: null }, error: null })
    mocks.onAuthStateChange.mockReset().mockReturnValue({ data: { subscription: { unsubscribe: mocks.subscriptionUnsubscribe } } })
    mocks.subscriptionUnsubscribe.mockReset()
    mocks.client.auth = {
      signInWithOAuth: mocks.signInWithOAuth,
      signInWithPassword: mocks.signInWithPassword,
      signUp: mocks.signUp,
      signOut: mocks.signOut,
      getSession: mocks.getSession,
      onAuthStateChange: mocks.onAuthStateChange,
    }
    vi.stubGlobal('window', { location: { origin: 'http://localhost:5173' } })
  })

  it('starts Google OAuth with account chooser and current origin', async () => {
    await authService.signInWithGoogle()
    expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'http://localhost:5173', queryParams: { prompt: 'select_account' } },
    })
  })

  it('propagates OAuth errors', async () => {
    mocks.signInWithOAuth.mockResolvedValue({ error: new Error('Google disabled') })
    await expect(authService.signInWithGoogle()).rejects.toThrow('Google disabled')
  })

  it('trims email for password sign-in and returns its session', async () => {
    await expect(authService.signInWithEmail('  me@example.com ', 'pw')).resolves.toEqual({ access_token: 'token' })
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({ email: 'me@example.com', password: 'pw' })
  })

  it('propagates password sign-in errors', async () => {
    mocks.signInWithPassword.mockResolvedValue({ data: { session: null }, error: new Error('bad credentials') })
    await expect(authService.signInWithEmail('a@example.com', 'pw')).rejects.toThrow('bad credentials')
  })

  it('trims sign-up values and returns confirmation state', async () => {
    await expect(authService.signUpWithEmail(' x@y.com ', 'pw', '  Name  ')).resolves.toEqual({
      session: null, needsEmailConfirmation: true,
    })
    expect(mocks.signUp).toHaveBeenCalledWith({
      email: 'x@y.com', password: 'pw', options: {
        emailRedirectTo: 'http://localhost:5173', data: { full_name: 'Name' },
      },
    })
  })

  it('does not request display metadata for blank optional names', async () => {
    mocks.signUp.mockResolvedValue({ data: { user: null, session: { access_token: 't' } }, error: null })
    await expect(authService.signUpWithEmail('x@y.com', 'pw', '  ')).resolves.toEqual({
      session: { access_token: 't' }, needsEmailConfirmation: false,
    })
    expect(mocks.signUp.mock.calls[0][0].options.data).toBeUndefined()
  })

  it('propagates signup errors', async () => {
    mocks.signUp.mockResolvedValue({ data: {}, error: new Error('signup failed') })
    await expect(authService.signUpWithEmail('a@b.com', 'pw')).rejects.toThrow('signup failed')
  })

  it('signs out and reports session errors', async () => {
    await authService.signOut()
    expect(mocks.signOut).toHaveBeenCalledOnce()
    mocks.signOut.mockResolvedValue({ error: new Error('signout failed') })
    await expect(authService.signOut()).rejects.toThrow('signout failed')
    mocks.getSession.mockResolvedValue({ data: {}, error: new Error('session failed') })
    await expect(authService.getSession()).rejects.toThrow('session failed')
  })

  it('returns current session and unsubscribes auth listeners', async () => {
    const session = { access_token: 'x' }
    mocks.getSession.mockResolvedValue({ data: { session }, error: null })
    await expect(authService.getSession()).resolves.toBe(session)
    const callback = vi.fn()
    const unsubscribe = authService.onAuthStateChange(callback)
    expect(mocks.onAuthStateChange).toHaveBeenCalledWith(callback)
    unsubscribe()
    expect(mocks.subscriptionUnsubscribe).toHaveBeenCalledOnce()
  })

  it('supports an unconfigured Supabase client safely', async () => {
    mocks.configured = false
    await authService.signOut()
    await expect(authService.getSession()).resolves.toBeNull()
    expect(authService.onAuthStateChange(vi.fn())).toBeTypeOf('function')
    expect(() => authService.onAuthStateChange(vi.fn())()).not.toThrow()
    await expect(authService.signInWithGoogle()).rejects.toThrow('Supabase is not configured')
  })
})

describe('getAuthUserMeta', () => {
  it('prefers full name and Google avatar metadata', () => {
    expect(getAuthUserMeta(testUser({ full_name: 'Full', name: 'Name', avatar_url: 'avatar', picture: 'pic' }))).toEqual({
      displayName: 'Full', email: 'a@example.com', avatarUrl: 'avatar',
    })
  })

  it('uses fallback metadata and handles absent email', () => {
    expect(getAuthUserMeta(testUser({ name: 'Name', picture: 'pic' }, 'abc@host'))).toEqual({
      displayName: 'Name', email: 'abc@host', avatarUrl: 'pic',
    })
    expect(getAuthUserMeta(testUser({}, null))).toEqual({ displayName: 'Me', email: null, avatarUrl: null })
  })
})
