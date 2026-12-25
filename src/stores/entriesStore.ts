import { create } from 'zustand'
import { diaryRepository } from '@/repositories/diaryRepository'
import { useAuthStore } from '@/stores/authStore'
import { hasEntryContent, type DiaryEntry } from '@/domain/entry'

interface EntriesState {
  entries: DiaryEntry[]
  currentEntry: DiaryEntry | null
  loading: boolean
  loadEntries: () => Promise<void>
  loadEntriesForMonth: (startDate: string, endDate: string) => Promise<void>
  loadEntryForDate: (date: string) => Promise<DiaryEntry>
  saveEntry: (entry: DiaryEntry) => Promise<void>
  deleteEntry: (id: string) => Promise<void>
  searchEntries: (query: string) => Promise<DiaryEntry[]>
  resetStore: () => void
}

function activeUserId(): string {
  return useAuthStore.getState().getActiveUserId()
}

let monthLoadSequence = 0

export const useEntriesStore = create<EntriesState>((set) => ({
  entries: [],
  currentEntry: null,
  loading: false,
  loadEntries: async () => {
    set({ loading: true })
    const entries = await diaryRepository.fetchEntries(activeUserId())
    set({ entries, loading: false })
  },
  loadEntriesForMonth: async (startDate, endDate) => {
    const requestId = ++monthLoadSequence
    set({ loading: true })
    const entries = await diaryRepository.fetchEntriesForMonth(activeUserId(), startDate, endDate)
    if (requestId === monthLoadSequence) set({ entries, loading: false })
  },
  loadEntryForDate: async (date) => {
    const entry = await diaryRepository.loadEntryForDate(date, activeUserId())
    set({ currentEntry: entry })
    return entry
  },
  saveEntry: async (entry) => {
    const userId = activeUserId()
    const saved = await diaryRepository.saveEntry(entry, userId)
    set((state) => {
      const entries = state.entries.filter((item) => item.id !== saved.id)
      if (hasEntryContent(saved)) entries.push(saved)
      entries.sort((a, b) => b.entryDate.localeCompare(a.entryDate))
      return { currentEntry: saved, entries }
    })
  },
  deleteEntry: async (id) => {
    const userId = activeUserId()
    await diaryRepository.deleteEntry(id, userId)
    set((state) => ({
      entries: state.entries.filter((entry) => entry.id !== id),
      currentEntry: null,
    }))
  },
  searchEntries: (query) => diaryRepository.searchEntries(query, activeUserId()),
  resetStore: () => set({ entries: [], currentEntry: null, loading: false }),
}))
