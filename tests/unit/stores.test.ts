import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createEntry, type DiaryTemplate } from '@/types'

const mocks = vi.hoisted(() => ({
  activeUserId: 'user-1', fetchEntries: vi.fn(), loadEntryForDate: vi.fn(), saveEntry: vi.fn(),
  deleteEntry: vi.fn(), getCachedEntries: vi.fn(), searchEntries: vi.fn(),
  fetchTemplates: vi.fn(), addTemplate: vi.fn(), deleteTemplate: vi.fn(),
}))

vi.mock('@/repositories/diaryRepository', () => ({ diaryRepository: {
  fetchEntries: mocks.fetchEntries, loadEntryForDate: mocks.loadEntryForDate,
  saveEntry: mocks.saveEntry, deleteEntry: mocks.deleteEntry,
  getCachedEntries: mocks.getCachedEntries, searchEntries: mocks.searchEntries,
  fetchTemplates: mocks.fetchTemplates, addTemplate: mocks.addTemplate,
  deleteTemplate: mocks.deleteTemplate,
} }))
vi.mock('@/stores/authStore', () => ({ useAuthStore: { getState: () => ({ getActiveUserId: () => mocks.activeUserId }) } }))

import { useEntriesStore, useTemplatesStore } from '@/stores'

describe('Zustand diary stores', () => {
  beforeEach(() => {
    useEntriesStore.getState().resetStore()
    useTemplatesStore.setState({ templates: [] })
    for (const fn of [mocks.fetchEntries, mocks.loadEntryForDate, mocks.saveEntry, mocks.deleteEntry,
      mocks.getCachedEntries, mocks.searchEntries, mocks.fetchTemplates, mocks.addTemplate, mocks.deleteTemplate]) fn.mockReset()
    mocks.fetchEntries.mockResolvedValue([])
    mocks.getCachedEntries.mockResolvedValue([])
    mocks.fetchTemplates.mockResolvedValue([])
    mocks.activeUserId = 'user-1'
  })

  it('loads and resets entries', async () => {
    const rows = [createEntry({ id: 'e1', userId: 'user-1', title: 'one' })]
    mocks.fetchEntries.mockResolvedValue(rows)
    await useEntriesStore.getState().loadEntries()
    expect(mocks.fetchEntries).toHaveBeenCalledWith('user-1')
    expect(useEntriesStore.getState()).toMatchObject({ entries: rows, loading: false })
    useEntriesStore.getState().resetStore()
    expect(useEntriesStore.getState()).toMatchObject({ entries: [], currentEntry: null, loading: false })
  })

  it('loads a day, saves it, refreshes cache, deletes, and searches', async () => {
    const entry = createEntry({ id: 'e1', userId: 'user-1', title: 'Diary' })
    mocks.loadEntryForDate.mockResolvedValue(entry)
    await expect(useEntriesStore.getState().loadEntryForDate(entry.entryDate)).resolves.toBe(entry)
    expect(useEntriesStore.getState().currentEntry).toBe(entry)

    const saved = { ...entry, version: 2 }
    mocks.saveEntry.mockResolvedValue(saved)
    mocks.getCachedEntries.mockResolvedValue([saved])
    await useEntriesStore.getState().saveEntry(entry)
    expect(mocks.saveEntry).toHaveBeenCalledWith(entry, 'user-1')
    expect(useEntriesStore.getState()).toMatchObject({ currentEntry: saved, entries: [saved] })

    mocks.getCachedEntries.mockResolvedValue([])
    await useEntriesStore.getState().deleteEntry(entry.id)
    expect(mocks.deleteEntry).toHaveBeenCalledWith(entry.id, 'user-1')
    expect(useEntriesStore.getState()).toMatchObject({ currentEntry: null, entries: [] })
    mocks.searchEntries.mockResolvedValue([saved])
    await expect(useEntriesStore.getState().searchEntries('Diary')).resolves.toEqual([saved])
  })

  it('loads, adds, and deletes templates for the active user', async () => {
    const template = {
      id: 't1', ownerId: 'user-1', name: 'Test', description: '', icon: 'file-text',
      content: {}, visibility: 'private', createdAt: '', updatedAt: '',
    } as DiaryTemplate
    mocks.fetchTemplates.mockResolvedValue([template])
    await useTemplatesStore.getState().loadTemplates()
    expect(useTemplatesStore.getState().templates).toEqual([template])
    await useTemplatesStore.getState().addTemplate(template)
    expect(mocks.addTemplate).toHaveBeenCalledWith(template, 'user-1')
    expect(useTemplatesStore.getState().templates).toEqual([template])
    await useTemplatesStore.getState().deleteTemplate(template.id)
    expect(mocks.deleteTemplate).toHaveBeenCalledWith('t1', 'user-1')
  })
})
