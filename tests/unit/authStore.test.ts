import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(), onAuthStateChange: vi.fn(), signInWithGoogle: vi.fn(),
  signInWithEmail: vi.fn(), signUpWithEmail: vi.fn(), signOut: vi.fn(),
  ensureProfile: vi.fn(), migrateLocalDataToUser: vi.fn(), clearUserData: vi.fn(),
  unsubscribe: vi.fn(), authCallback: undefined as ((event: string, session: unknown) => void) | undefined,
}))

vi.mock('@/infrastructure/env', () => ({ env: { isSupabaseConfigured: true, supabaseUrl: 'x', supabaseAnonKey: 'x' } }))
vi.mock('@/services/authService', () => ({
  authService: {
    getSession: mocks.getSession,
    onAuthStateChange: mocks.onAuthStateChange,
    signInWithGoogle: mocks.signInWithGoogle,
    signInWithEmail: mocks.signInWithEmail,
    signUpWithEmail: mocks.signUpWithEmail,
    signOut: mocks.signOut,
  },
  getAuthUserMeta: (user: { email?: string; user_metadata?: { full_name?: string } }) => ({
    displayName: user.user_metadata?.full_name ?? user.email?.split('@')[0] ?? 'Me',
  }),
}))
vi.mock('@/repositories/diaryRepository', () => ({
  LOCAL_USER_ID: 'local',
  diaryRepository: {
    ensureProfile: mocks.ensureProfile,
    migrateLocalDataToUser: mocks.migrateLocalDataToUser,
    clearUserData: mocks.clearUserData,
  },
}))

import { useAuthStore } from '@/stores/authStore'

const user = { id: 'user-1', email: 'alice@example.com', user_metadata: { full_name: 'Alice' } }
const session = { user, access_token: 'token' } as never

describe('authStore', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null, session: null, profile: null, initialized: false, loading: false,
      error: null, localModeChosen: false,
    })
    mocks.getSession.mockReset().mockResolvedValue(null)
    mocks.onAuthStateChange.mockReset().mockImplementation((callback) => {
      mocks.authCallback = callback
      return mocks.unsubscribe
    })
    mocks.unsubscribe.mockReset()
    mocks.signInWithGoogle.mockReset().mockResolvedValue(undefined)
    mocks.signInWithEmail.mockReset().mockResolvedValue(null)
    mocks.signUpWithEmail.mockReset().mockResolvedValue({ session: null, needsEmailConfirmation: true })
    mocks.signOut.mockReset().mockResolvedValue(undefined)
    mocks.ensureProfile.mockReset().mockResolvedValue({ userId: user.id, displayName: 'Alice' })
    mocks.migrateLocalDataToUser.mockReset().mockResolvedValue(undefined)
    mocks.clearUserData.mockReset().mockResolvedValue(undefined)
  })

  it('starts as local unauthenticated state and exposes config/user ID', () => {
    expect(useAuthStore.getState().isConfigured()).toBe(true)
    expect(useAuthStore.getState().getActiveUserId()).toBe('local')
  })

  it('initializes guest session and registers/unregisters listener', async () => {
    const cleanup = useAuthStore.getState().initialize()
    await vi.waitFor(() => expect(useAuthStore.getState().initialized).toBe(true))
    expect(useAuthStore.getState().user).toBeNull()
    cleanup()
    expect(mocks.unsubscribe).toHaveBeenCalledOnce()
  })

  it('loads profile and migrates local data for an authenticated session', async () => {
    mocks.getSession.mockResolvedValue(session)
    const cleanup = useAuthStore.getState().initialize()
    await vi.waitFor(() => expect(useAuthStore.getState().user?.id).toBe(user.id))
    expect(mocks.ensureProfile).toHaveBeenCalledWith(user.id, 'Alice')
    expect(mocks.migrateLocalDataToUser).toHaveBeenCalledWith(user.id)
    expect(useAuthStore.getState().getActiveUserId()).toBe(user.id)
    cleanup()
  })

  it('handles auth-state callbacks after initialization', async () => {
    const cleanup = useAuthStore.getState().initialize()
    await vi.waitFor(() => expect(useAuthStore.getState().initialized).toBe(true))
    mocks.authCallback?.('SIGNED_IN', session)
    await vi.waitFor(() => expect(useAuthStore.getState().session).toBe(session))
    mocks.authCallback?.('SIGNED_OUT', null)
    await vi.waitFor(() => expect(useAuthStore.getState().user).toBeNull())
    cleanup()
  })

  it('ignores async profile resolution after cleanup', async () => {
    let resolveProfile!: (profile: { userId: string }) => void
    mocks.getSession.mockResolvedValue(session)
    mocks.ensureProfile.mockReturnValue(new Promise((resolve) => { resolveProfile = resolve }))
    const cleanup = useAuthStore.getState().initialize()
    await vi.waitFor(() => expect(resolveProfile).toBeTypeOf('function'))
    cleanup()
    resolveProfile({ userId: user.id })
    await Promise.resolve()
    expect(useAuthStore.getState().user).toBeNull()
  })

  it('surfaces initialization errors', async () => {
    mocks.getSession.mockRejectedValue(new Error('network down'))
    useAuthStore.getState().initialize()
    await vi.waitFor(() => expect(useAuthStore.getState().error).toBe('network down'))
    expect(useAuthStore.getState().initialized).toBe(true)
  })

  it('runs Google and email sign-in and handles failures', async () => {
    await useAuthStore.getState().signInWithGoogle()
    expect(mocks.signInWithGoogle).toHaveBeenCalledOnce()
    mocks.signInWithGoogle.mockRejectedValueOnce(new Error('OAuth failed'))
    await useAuthStore.getState().signInWithGoogle()
    expect(useAuthStore.getState()).toMatchObject({ loading: false, error: 'OAuth failed' })

    await useAuthStore.getState().signInWithEmail('a@example.com', 'pw')
    expect(useAuthStore.getState().loading).toBe(false)
    mocks.signInWithEmail.mockRejectedValueOnce(new Error('bad login'))
    await useAuthStore.getState().signInWithEmail('a@example.com', 'pw')
    expect(useAuthStore.getState().error).toBe('bad login')
  })

  it('reports signup confirmation, signed-in state, and failures', async () => {
    await expect(useAuthStore.getState().signUpWithEmail('a@example.com', 'pw', 'Alice')).resolves.toBe(true)
    mocks.signUpWithEmail.mockResolvedValueOnce({ session, needsEmailConfirmation: false })
    await expect(useAuthStore.getState().signUpWithEmail('a@example.com', 'pw')).resolves.toBe(false)
    mocks.signUpWithEmail.mockRejectedValueOnce(new Error('signup failed'))
    await expect(useAuthStore.getState().signUpWithEmail('a@example.com', 'pw')).resolves.toBe(false)
    expect(useAuthStore.getState().error).toBe('signup failed')
  })

  it('clears authenticated and local state after sign-out', async () => {
    useAuthStore.setState({ user: user as never, session, localModeChosen: true })
    await useAuthStore.getState().signOut()
    expect(useAuthStore.getState()).toMatchObject({ user: null, session: null, profile: null, localModeChosen: false, loading: false })
    expect(mocks.clearUserData).not.toHaveBeenCalled()
    mocks.signOut.mockRejectedValueOnce(new Error('signout failed'))
    await useAuthStore.getState().signOut()
    expect(useAuthStore.getState().error).toBe('signout failed')
  })

  it('supports local-mode and error controls', () => {
    useAuthStore.getState().continueInLocalMode()
    expect(useAuthStore.getState().localModeChosen).toBe(true)
    useAuthStore.setState({ error: 'x' })
    useAuthStore.getState().clearError()
    expect(useAuthStore.getState().error).toBeNull()
    useAuthStore.getState().exitLocalMode()
    expect(useAuthStore.getState().localModeChosen).toBe(false)
  })
})
