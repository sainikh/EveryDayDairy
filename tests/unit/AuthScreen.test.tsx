import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'

const auth = vi.hoisted(() => ({
  loading: false, error: null as string | null, configured: true,
  signInWithGoogle: vi.fn(), signInWithEmail: vi.fn(), signUpWithEmail: vi.fn(),
  continueInLocalMode: vi.fn(), clearError: vi.fn(),
}))

vi.mock('@/stores/authStore', () => ({ useAuthStore: () => ({
  loading: auth.loading, error: auth.error, isConfigured: () => auth.configured,
  signInWithGoogle: auth.signInWithGoogle, signInWithEmail: auth.signInWithEmail,
  signUpWithEmail: auth.signUpWithEmail, continueInLocalMode: auth.continueInLocalMode,
  clearError: auth.clearError,
}) }))

import AuthScreen from '@/components/Auth/AuthScreen'

describe('AuthScreen', () => {
  beforeEach(() => {
    auth.loading = false
    auth.error = null
    auth.configured = true
    auth.signInWithGoogle.mockReset().mockResolvedValue(undefined)
    auth.signInWithEmail.mockReset().mockResolvedValue(undefined)
    auth.signUpWithEmail.mockReset().mockResolvedValue(false)
    auth.continueInLocalMode.mockReset()
    auth.clearError.mockReset()
  })

  it('shows Google and email sign-in and invokes Google login', () => {
    render(<AuthScreen />)
    fireEvent.click(screen.getByRole('button', { name: /continue with google/i }))
    expect(auth.signInWithGoogle).toHaveBeenCalledOnce()
    expect(screen.getByText(/your private daily journal/i)).toBeInTheDocument()
  })

  it('disables remote sign-in and explains missing Supabase configuration', () => {
    auth.configured = false
    render(<AuthScreen />)
    expect(screen.getByText(/supabase environment variables/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /continue with google/i })).toBeDisabled()
    expect(screen.getByRole('button', { name: /^sign in$/i })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /continue locally/i }))
    expect(auth.continueInLocalMode).toHaveBeenCalledOnce()
  })

  it('submits email sign-in with entered values', async () => {
    render(<AuthScreen />)
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'a@example.com' } })
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'secret' } })
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }))
    await waitFor(() => expect(auth.signInWithEmail).toHaveBeenCalledWith('a@example.com', 'secret'))
  })

  it('switches to signup and presents email confirmation', async () => {
    auth.signUpWithEmail.mockResolvedValue(true)
    render(<AuthScreen />)
    fireEvent.click(screen.getByRole('button', { name: /sign up/i }))
    fireEvent.change(screen.getByLabelText(/name/i), { target: { value: 'Alice' } })
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'a@example.com' } })
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'secret' } })
    fireEvent.click(screen.getByRole('button', { name: /create account/i }))
    await waitFor(() => expect(auth.signUpWithEmail).toHaveBeenCalledWith('a@example.com', 'secret', 'Alice'))
    expect(await screen.findByText(/check your inbox/i)).toBeInTheDocument()
  })

  it('renders auth errors and clears them on input', () => {
    auth.error = 'Provider disabled'
    render(<AuthScreen />)
    expect(screen.getByText('Provider disabled')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'x' } })
    expect(auth.clearError).toHaveBeenCalled()
  })
})
