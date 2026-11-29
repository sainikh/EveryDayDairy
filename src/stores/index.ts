import { create } from 'zustand'
import { db } from '@/lib/db'
import { builtInTemplates } from '@/lib/templates'
import { createEntry, hasEntryContent, type DiaryEntry, type DiaryTemplate } from '@/types'

// ── Entries Store ──

interface EntriesState {
  entries: DiaryEntry[]
  currentEntry: DiaryEntry | null
  loading: boolean

  loadEntries: () => Promise<void>
  loadEntryForDate: (date: string) => Promise<DiaryEntry>
  saveEntry: (entry: DiaryEntry) => Promise<void>
  deleteEntry: (id: string) => Promise<void>
  searchEntries: (query: string) => Promise<DiaryEntry[]>
}

async function getActiveEntries(): Promise<DiaryEntry[]> {
  return (await db.entries.toArray())
    .filter((e) => !e.deletedAt && hasEntryContent(e))
    .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
}

export const useEntriesStore = create<EntriesState>((set) => ({
  entries: [],
  currentEntry: null,
  loading: false,

  loadEntries: async () => {
    set({ loading: true })
    const active = await getActiveEntries()
    set({ entries: active, loading: false })
  },

  loadEntryForDate: async (date: string) => {
    const existing = await db.entries
      .where('entryDate')
      .equals(date)
      .first()

    if (existing && !existing.deletedAt) {
      set({ currentEntry: existing })
      return existing
    }

    // Keep new blank dates in memory until the user actually writes or picks a template
    const newEntry = createEntry({ entryDate: date })
    set({ currentEntry: newEntry })
    return newEntry
  },

  saveEntry: async (entry: DiaryEntry) => {
    if (!hasEntryContent(entry)) {
      await db.entries.delete(entry.id)
      set({ currentEntry: entry, entries: await getActiveEntries() })
      return
    }

    const updated: DiaryEntry = {
      ...entry,
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    }
    await db.entries.put(updated)
    set({ currentEntry: updated, entries: await getActiveEntries() })
  },

  deleteEntry: async (id: string) => {
    await db.entries.update(id, {
      deletedAt: new Date().toISOString(),
      syncStatus: 'pending',
    })
    set({ entries: await getActiveEntries(), currentEntry: null })
  },

  searchEntries: async (query: string) => {
    const q = query.toLowerCase()
    const all = await db.entries.toArray()
    return all
      .filter(
        (e) =>
          !e.deletedAt &&
          (e.contentText.toLowerCase().includes(q) ||
            e.title.toLowerCase().includes(q)),
      )
      .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
  },
}))

// ── Templates Store ──

interface TemplatesState {
  templates: DiaryTemplate[]
  loadTemplates: () => Promise<void>
  addTemplate: (template: DiaryTemplate) => Promise<void>
  deleteTemplate: (id: string) => Promise<void>
}

export const useTemplatesStore = create<TemplatesState>((set) => ({
  templates: [],

  loadTemplates: async () => {
    const userTemplates = await db.templates.toArray()
    set({ templates: [...builtInTemplates, ...userTemplates] })
  },

  addTemplate: async (template: DiaryTemplate) => {
    await db.templates.add(template)
    const userTemplates = await db.templates.toArray()
    set({ templates: [...builtInTemplates, ...userTemplates] })
  },

  deleteTemplate: async (id: string) => {
    await db.templates.delete(id)
    const userTemplates = await db.templates.toArray()
    set({ templates: [...builtInTemplates, ...userTemplates] })
  },
}))
