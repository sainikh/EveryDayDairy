import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { DiaryTemplate } from '@/types'

const state = vi.hoisted(() => ({ user: null as { id: string; email?: string; user_metadata?: Record<string, string> } | null, exitLocalMode: vi.fn() }))
vi.mock('@/stores/authStore', () => ({ useAuthStore: (selector: (value: unknown) => unknown) => selector({
  user: state.user, exitLocalMode: state.exitLocalMode,
}) }))
vi.mock('@/services/authService', () => ({ getAuthUserMeta: (user: { email?: string; user_metadata?: Record<string, string> }) => ({
  displayName: user.user_metadata?.full_name ?? 'Me', email: user.email ?? null,
  avatarUrl: user.user_metadata?.picture ?? null,
}) }))

import Layout from '@/components/Layout/Layout'
import TemplatePicker from '@/components/Templates/TemplatePicker'

const template = (icon: string, id = 't1'): DiaryTemplate => ({
  id, ownerId: 'local', name: `Template ${icon}`, description: 'Description', icon,
  content: { type: 'doc' }, visibility: 'private', createdAt: '', updatedAt: '',
})

describe('Layout', () => {
  beforeEach(() => { state.user = null; state.exitLocalMode.mockReset() })

  it('renders navigation, outlet content and local sign-in control', () => {
    render(<MemoryRouter initialEntries={['/']}><Routes><Route element={<Layout />}><Route index element={<div>Today content</div>} /></Route></Routes></MemoryRouter>)
    expect(screen.getByText('EveryDay Diary')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Today' }).length).toBeGreaterThan(0)
    expect(screen.getByText('Today content')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: /sign in with google/i })[0])
    expect(state.exitLocalMode).toHaveBeenCalled()
  })

  it('renders profile name/email/avatar and supports settings navigation', () => {
    state.user = { id: 'u1', email: 'a@example.com', user_metadata: { full_name: 'Alice', picture: 'https://img.test/a.png' } }
    render(<MemoryRouter initialEntries={['/timeline']}><Routes><Route element={<Layout />}>
      <Route path="/timeline" element={<div>Timeline outlet</div>} /><Route path="/settings" element={<div>Settings outlet</div>} />
    </Route></Routes></MemoryRouter>)
    expect(screen.getAllByAltText('Alice')).toHaveLength(1)
    expect(screen.getByText('a@example.com')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /alice a@example.com/i }))
    expect(screen.getByText('Settings outlet')).toBeInTheDocument()
  })
})

describe('TemplatePicker', () => {
  it('renders template cards, falls back to a generic icon, and calls selection callbacks', () => {
    const onSelect = vi.fn()
    const onBlank = vi.fn()
    const known = template('heart')
    const unknown = template('unmapped', 't2')
    const { container } = render(<TemplatePicker templates={[known, unknown]} onSelect={onSelect} onBlank={onBlank} />)
    expect(container.querySelector('.journal-spread')).toBeInTheDocument()
    expect(container.querySelectorAll('.journal-spread .journal-page')).toHaveLength(2)
    expect(container.querySelectorAll('.journal-spread .journal-coils span')).toHaveLength(9)
    fireEvent.click(screen.getByRole('button', { name: /template heart/i }))
    expect(onSelect).toHaveBeenCalledWith(known)
    fireEvent.click(screen.getByRole('button', { name: /template unmapped/i }))
    expect(onSelect).toHaveBeenCalledWith(unknown)
    fireEvent.click(screen.getByRole('button', { name: /blank page/i }))
    expect(onBlank).toHaveBeenCalled()
  })
})
