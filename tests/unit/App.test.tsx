import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const state = vi.hoisted(() => ({
  initialized: true, user: null as { id: string } | null, localModeChosen: false,
  initialize: vi.fn(() => vi.fn()), loadEntries: vi.fn(), loadTemplates: vi.fn(), resetStore: vi.fn(),
}))
vi.mock('@/stores/authStore', () => ({ useAuthStore: (selector: (value: unknown) => unknown) => selector({
  initialize: state.initialize, initialized: state.initialized, user: state.user, localModeChosen: state.localModeChosen,
}) }))
vi.mock('@/stores', () => ({
  useEntriesStore: (selector: (value: unknown) => unknown) => selector({ loadEntries: state.loadEntries, resetStore: state.resetStore }),
  useTemplatesStore: (selector: (value: unknown) => unknown) => selector({ loadTemplates: state.loadTemplates }),
}))
vi.mock('@/components/Layout/Layout', async () => {
  const React = await import('react')
  const Router = await import('react-router-dom')
  return { default: () => React.createElement('main', null, React.createElement(Router.Outlet)) }
})
vi.mock('@/components/Auth/AuthScreen', () => ({ default: () => 'AUTH SCREEN' }))
vi.mock('@/pages/TodayPage', () => ({ default: () => 'TODAY PAGE' }))
vi.mock('@/pages/TimelinePage', () => ({ default: () => 'TIMELINE PAGE' }))
vi.mock('@/pages/SearchPage', () => ({ default: () => 'SEARCH PAGE' }))
vi.mock('@/pages/TemplatesPage', () => ({ default: () => 'TEMPLATES PAGE' }))
vi.mock('@/pages/SettingsPage', () => ({ default: () => 'SETTINGS PAGE' }))

import App from '@/App'

describe('App route and auth gate', () => {
  beforeEach(() => {
    state.initialized = true
    state.user = null
    state.localModeChosen = false
    state.initialize.mockClear()
    state.loadEntries.mockClear()
    state.loadTemplates.mockClear()
    state.resetStore.mockClear()
  })

  it('shows auth screen before the user enters local or account mode', () => {
    render(<MemoryRouter><App /></MemoryRouter>)
    expect(screen.getByText('AUTH SCREEN')).toBeInTheDocument()
    expect(state.resetStore).toHaveBeenCalled()
  })

  it('shows a loading state before auth initialization completes', () => {
    state.initialized = false
    const { container } = render(<MemoryRouter><App /></MemoryRouter>)
    expect(container.querySelector('.animate-spin')).toBeInTheDocument()
    expect(state.initialize).toHaveBeenCalled()
  })

  it('loads data and shows the requested page for local mode and signed-in users', async () => {
    state.localModeChosen = true
    render(<MemoryRouter initialEntries={['/timeline']}><App /></MemoryRouter>)
    expect(screen.getByText('TIMELINE PAGE')).toBeInTheDocument()
    expect(state.loadEntries).not.toHaveBeenCalled()
    expect(state.loadTemplates).toHaveBeenCalled()

    state.user = { id: 'u1' }
    const { unmount } = render(<MemoryRouter initialEntries={['/settings']}><App /></MemoryRouter>)
    expect(screen.getByText('SETTINGS PAGE')).toBeInTheDocument()
    expect(state.loadEntries).not.toHaveBeenCalled()
    unmount()
  })

  it.each(['/search', '/templates', '/entry/2025-01-02'])('routes %s to the matching page', (route) => {
    state.localModeChosen = true
    render(<MemoryRouter initialEntries={[route]}><App /></MemoryRouter>)
    const expected = route === '/search' ? 'SEARCH PAGE' : route === '/templates' ? 'TEMPLATES PAGE' : 'TODAY PAGE'
    expect(screen.getByText(expected)).toBeInTheDocument()
  })

  it('redirects unknown routes to Today', async () => {
    state.localModeChosen = true
    render(<MemoryRouter initialEntries={['/missing']}><App /></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('TODAY PAGE')).toBeInTheDocument())
  })
})
