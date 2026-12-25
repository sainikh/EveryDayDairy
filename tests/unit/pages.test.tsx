import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { createEntry, type DiaryTemplate } from '@/types'

const state = vi.hoisted(() => ({
  entries: [] as ReturnType<typeof createEntry>[],
  currentEntry: null as ReturnType<typeof createEntry> | null,
  templates: [] as DiaryTemplate[],
  loadEntries: vi.fn(), loadEntriesForMonth: vi.fn(), loadEntryForDate: vi.fn(), saveEntry: vi.fn(), searchEntries: vi.fn(),
  loadTemplates: vi.fn(), addTemplate: vi.fn(), deleteTemplate: vi.fn(),
  theme: 'system' as 'light' | 'dark' | 'system', setTheme: vi.fn(),
  user: null as { id: string; email?: string; user_metadata?: Record<string, string> } | null,
  exitLocalMode: vi.fn(), signOut: vi.fn(), getActiveUserId: vi.fn(() => 'local'),
  createExportBlob: vi.fn(), clearUserData: vi.fn(),
}))

vi.mock('@/stores', () => ({
  useEntriesStore: (selector?: (value: unknown) => unknown) => selector
    ? selector({ entries: state.entries, currentEntry: state.currentEntry, loadEntries: state.loadEntries,
      loadEntriesForMonth: state.loadEntriesForMonth, loadEntryForDate: state.loadEntryForDate,
      saveEntry: state.saveEntry, searchEntries: state.searchEntries })
    : { entries: state.entries, currentEntry: state.currentEntry, loadEntries: state.loadEntries,
      loadEntriesForMonth: state.loadEntriesForMonth, loadEntryForDate: state.loadEntryForDate,
      saveEntry: state.saveEntry, searchEntries: state.searchEntries },
  useTemplatesStore: (selector?: (value: unknown) => unknown) => selector
    ? selector({ templates: state.templates, loadTemplates: state.loadTemplates, addTemplate: state.addTemplate, deleteTemplate: state.deleteTemplate })
    : { templates: state.templates, loadTemplates: state.loadTemplates, addTemplate: state.addTemplate, deleteTemplate: state.deleteTemplate },
}))
vi.mock('@/stores/authStore', () => ({ useAuthStore: (selector: (value: unknown) => unknown) => selector({
  user: state.user, getActiveUserId: state.getActiveUserId, signOut: state.signOut, exitLocalMode: state.exitLocalMode,
}) }))
vi.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ theme: state.theme, setTheme: state.setTheme, resolved: 'light' }) }))
vi.mock('@/services/authService', () => ({ getAuthUserMeta: (user: { email?: string; user_metadata?: Record<string, string> }) => ({
  displayName: user.user_metadata?.full_name ?? 'Test User', email: user.email ?? null, avatarUrl: user.user_metadata?.avatar_url ?? null,
}) }))
vi.mock('@/services/settingsService', () => ({ settingsService: {
  createExportBlob: state.createExportBlob, clearUserData: state.clearUserData,
} }))
vi.mock('@/components/Editor/DiaryEditor', async () => {
  const React = await import('react')
  return { default: (props: { onUpdate: (json: object, text: string) => void }) => React.createElement('button', {
    onClick: () => props.onUpdate({ type: 'doc', content: [] }, 'written text'),
  }, 'EDITOR') }
})
vi.mock('@/components/Templates/TemplatePicker', async () => {
  const React = await import('react')
  return { default: (props: { onSelect: (template: { id: string; content: object }) => void; onBlank: () => void }) => React.createElement('div', null,
    React.createElement('button', { onClick: () => props.onSelect({ id: 'tpl-1', content: { type: 'doc' } }) }, 'Use template'),
    React.createElement('button', { onClick: props.onBlank }, 'Blank'),
  ) }
})

import TodayPage from '@/pages/TodayPage'
import TimelinePage from '@/pages/TimelinePage'
import SearchPage from '@/pages/SearchPage'
import TemplatesPage from '@/pages/TemplatesPage'
import SettingsPage from '@/pages/SettingsPage'

function PathProbe() { return <output data-testid="path">{useLocation().pathname}</output> }
function renderRoute(route: string, page: React.ReactNode) {
  return render(<MemoryRouter initialEntries={[route]}><Routes>
    <Route path="/entry/:date" element={<>{page}<PathProbe /></>} />
    <Route path="*" element={<>{page}<PathProbe /></>} />
  </Routes></MemoryRouter>)
}
const sampleTemplate = (overrides: Partial<DiaryTemplate> = {}): DiaryTemplate => ({
  id: 't1', ownerId: 'user-1', name: 'Custom template', description: 'A custom one', icon: 'unknown-icon',
  content: { type: 'doc' }, visibility: 'private', createdAt: '', updatedAt: '', ...overrides,
})

describe('application pages', () => {
  beforeEach(() => {
    state.entries = []
    state.currentEntry = null
    state.templates = []
    state.theme = 'system'
    state.user = null
    for (const fn of [state.loadEntries, state.loadEntriesForMonth, state.loadEntryForDate, state.saveEntry, state.searchEntries,
      state.loadTemplates, state.addTemplate, state.deleteTemplate, state.setTheme, state.exitLocalMode,
      state.signOut, state.createExportBlob, state.clearUserData]) fn.mockReset()
    state.saveEntry.mockResolvedValue(undefined)
    state.searchEntries.mockResolvedValue([])
    state.createExportBlob.mockResolvedValue(new Blob(['{}'], { type: 'application/json' }))
    state.clearUserData.mockResolvedValue(undefined)
  })

  it('loads a day entry, navigates dates, uses a template, and saves it', async () => {
    const entry = createEntry({ id: 'e1', userId: 'local', entryDate: '2025-04-12' })
    state.currentEntry = entry
    state.templates = [sampleTemplate()]
    renderRoute('/entry/2025-04-12', <TodayPage />)
    expect(state.loadEntryForDate).toHaveBeenCalledWith('2025-04-12')
    expect(screen.getByRole('button', { name: 'Use template' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Use template' }))
    await waitFor(() => expect(state.saveEntry).toHaveBeenCalledWith(expect.objectContaining({
      id: 'e1', templateId: 'tpl-1', content: { type: 'doc' }, contentText: '',
    })))
    expect(screen.getByText(/Saturday, April 12, 2025/)).toBeInTheDocument()
    fireEvent.click(screen.getByTitle('Next day'))
    expect(state.loadEntryForDate).toHaveBeenLastCalledWith('2025-04-13')
  })

  it('lets a new day start blank and shows editor for existing content', () => {
    const entry = createEntry({ id: 'new', userId: 'local', entryDate: '2025-04-12' })
    state.currentEntry = entry
    const { rerender } = renderRoute('/entry/2025-04-12', <TodayPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Blank' }))
    expect(screen.getByText('EDITOR')).toBeInTheDocument()
    state.currentEntry = { ...entry, content: { type: 'doc' }, contentText: 'filled' }
    rerender(<MemoryRouter initialEntries={['/entry/2025-04-12']}><Routes><Route path="*" element={<TodayPage />} /></Routes></MemoryRouter>)
    expect(screen.getByText('EDITOR')).toBeInTheDocument()
  })

  it('saves editor updates for an active entry', async () => {
    state.currentEntry = createEntry({ id: 'edit', userId: 'local', entryDate: '2025-04-12', title: 'Draft', content: { type: 'doc' } })
    renderRoute('/entry/2025-04-12', <TodayPage />)
    fireEvent.click(screen.getByRole('button', { name: 'EDITOR' }))
    await waitFor(() => expect(state.saveEntry).toHaveBeenCalledWith(expect.objectContaining({
      id: 'edit', contentText: 'written text', content: { type: 'doc', content: [] },
    })))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
  })

  it('searches only after two characters, shows results, clears, and navigates to a result', async () => {
    const match = createEntry({ id: 'e1', userId: 'local', entryDate: '2025-01-02', title: 'Trip', contentText: 'A trip to the lake' })
    state.searchEntries.mockResolvedValue([match])
    renderRoute('/search', <SearchPage />)
    expect(screen.getByText(/type at least 2 characters/i)).toBeInTheDocument()
    const input = screen.getByPlaceholderText(/search your diary/i)
    fireEvent.change(input, { target: { value: 'a' } })
    expect(state.searchEntries).not.toHaveBeenCalled()
    fireEvent.change(input, { target: { value: ' lake ' } })
    await waitFor(() => expect(state.searchEntries).toHaveBeenCalledWith('lake'))
    expect(await screen.findByText('Trip')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Trip').closest('button')!)
    expect(screen.getByTestId('path')).toHaveTextContent('/entry/2025-01-02')
  })

  it('shows timeline entry markers/list and navigates month and entry', async () => {
    const today = new Date()
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-02`
    state.entries = [createEntry({ id: 'e1', userId: 'local', entryDate: date, title: 'Calendar note', contentText: 'Body' })]
    const { container } = renderRoute('/timeline', <TimelinePage />)
    expect(state.loadEntriesForMonth).toHaveBeenCalledWith(
      `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`,
      expect.stringMatching(new RegExp(`^${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-`)),
    )
    expect(container.querySelectorAll('.calendar-day')).toHaveLength(
      new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate(),
    )
    expect(container.querySelector('.calendar-board')).toBeInTheDocument()
    expect(container.querySelectorAll('.calendar-binding span')).toHaveLength(7)
    expect(container.querySelector('.timeline-calendar-days')).toHaveStyle({ height: 'clamp(320px, 58vh, 620px)' })
    expect(screen.getAllByText('Calendar note')).toHaveLength(2)
    expect(container.querySelector('.calendar-entry-note')).toHaveTextContent('Calendar note')
    fireEvent.click(container.querySelector('.calendar-entry-note')!.closest('button')!)
    expect(screen.getByTestId('path')).toHaveTextContent(`/entry/${date}`)
  })

  it('loads built-in and custom templates and deletes custom ones', async () => {
    state.templates = [sampleTemplate({ visibility: 'built-in', ownerId: null, name: 'Built In' }), sampleTemplate()]
    renderRoute('/templates', <TemplatesPage />)
    expect(state.loadTemplates).toHaveBeenCalled()
    expect(screen.getByText('Built In')).toBeInTheDocument()
    expect(screen.getByText('Custom template')).toBeInTheDocument()
    fireEvent.click(screen.getByTitle('Delete template'))
    expect(state.deleteTemplate).toHaveBeenCalledWith('t1')
  })

  it('shows local account options, switches theme, and asks twice before deleting data', async () => {
    state.theme = 'system'
    renderRoute('/settings', <SettingsPage />)
    expect(screen.getByText('Local Mode')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /dark/i }))
    expect(state.setTheme).toHaveBeenCalledWith('dark')
    fireEvent.click(screen.getByRole('button', { name: /sign in with google \/ account/i }))
    expect(state.exitLocalMode).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Delete All Data' }))
    fireEvent.click(screen.getByRole('button', { name: /click again to permanently delete/i }))
    await waitFor(() => expect(state.clearUserData).toHaveBeenCalledWith('local'))
    expect(state.loadEntries).toHaveBeenCalled()
    expect(state.loadTemplates).toHaveBeenCalled()
  })

  it('shows cloud profile and signs out', () => {
    state.user = { id: 'user-1', email: 'alice@example.com', user_metadata: { full_name: 'Alice' } }
    renderRoute('/settings', <SettingsPage />)
    expect(screen.getByText('Cloud Synced')).toBeInTheDocument()
    expect(screen.getByText('Alice')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }))
    expect(state.signOut).toHaveBeenCalled()
  })

  it('exports user entries and custom templates as JSON', async () => {
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:test') })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    renderRoute('/settings', <SettingsPage />)
    fireEvent.click(screen.getByRole('button', { name: /export data/i }))
    expect(await screen.findByText('Exported JSON!')).toBeInTheDocument()
    expect(state.createExportBlob).toHaveBeenCalledWith('local')
    expect(URL.createObjectURL).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledOnce()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test')
  })
})
