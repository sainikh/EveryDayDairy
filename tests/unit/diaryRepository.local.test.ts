import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>
function makeTable() {
  let rows: Row[] = []
  const table = {
    where: (field: string) => ({
      equals: (value: unknown) => {
        let result = rows.filter((row) => row[field] === value)
        const chain = {
          filter(predicate: (row: Row) => boolean) { result = result.filter(predicate); return chain },
          async toArray() { return [...result] },
          async first() { return result[0] },
        }
        return chain
      },
    }),
    async toArray() { return [...rows] },
    async get(id: string) { return rows.find((row) => row.id === id || row.userId === id) },
    async put(row: Row) {
      const key = row.id ?? row.userId
      rows = [...rows.filter((item) => (item.id ?? item.userId) !== key), row]
      return key
    },
    async bulkPut(items: Row[]) { for (const item of items) await table.put(item) },
    async delete(id: string) { rows = rows.filter((row) => row.id !== id && row.userId !== id) },
    async update(id: string, changes: Row) {
      rows = rows.map((row) => row.id === id ? { ...row, ...changes } : row)
    },
    async bulkDelete(ids: string[]) { rows = rows.filter((row) => !ids.includes(String(row.id ?? row.userId))) },
    reset(items: Row[] = []) { rows = [...items] },
    rows: () => rows,
  }
  return table
}

const dbMock = vi.hoisted(() => ({ entries: null as ReturnType<typeof makeTable> | null, templates: null as ReturnType<typeof makeTable> | null, profiles: null as ReturnType<typeof makeTable> | null }))
vi.mock('@/infrastructure/localDatabase', () => ({
  db: {
    get entries() { return dbMock.entries },
    get templates() { return dbMock.templates },
    get profiles() { return dbMock.profiles },
    transaction: async (_mode: string, _table: unknown, callback: () => unknown) => callback(),
  },
}))
vi.mock('@/infrastructure/supabaseClient', () => ({ supabase: null }))

import { diaryRepository, isCloudUser, LOCAL_USER_ID } from '@/repositories/diaryRepository'
import { builtInTemplates, createUserTemplate } from '@/data/templates'
import { createEntry } from '@/types'

describe('diaryRepository in local/offline mode', () => {
  beforeEach(() => {
    dbMock.entries = makeTable()
    dbMock.templates = makeTable()
    dbMock.profiles = makeTable()
  })

  it('recognizes local users and creates/returns the local profile', async () => {
    expect(isCloudUser(LOCAL_USER_ID)).toBe(false)
    const first = await diaryRepository.ensureProfile(LOCAL_USER_ID, 'Ignored')
    expect(first).toMatchObject({ userId: 'local', displayName: 'Me' })
    await dbMock.profiles!.put({ ...first, displayName: 'Saved' })
    expect((await diaryRepository.ensureProfile('local', 'Ignored')).displayName).toBe('Saved')
  })

  it('returns cached active entries for only the requested user, newest first', async () => {
    dbMock.entries!.reset([
      createEntry({ id: 'old', userId: 'local', entryDate: '2024-01-01', title: 'old' }),
      createEntry({ id: 'new', userId: 'local', entryDate: '2024-02-01', title: 'new' }),
      createEntry({ id: 'blank', userId: 'local', entryDate: '2024-03-01' }),
      createEntry({ id: 'deleted', userId: 'local', entryDate: '2024-04-01', title: 'deleted', deletedAt: 'now' }),
      createEntry({ id: 'other', userId: 'other', entryDate: '2024-05-01', title: 'other' }),
    ])
    expect((await diaryRepository.getCachedEntries('local')).map((item) => item.id)).toEqual(['new', 'old'])
    expect((await diaryRepository.fetchEntries('local')).map((item) => item.id)).toEqual(['new', 'old'])
  })

  it('loads an existing day entry or creates a blank entry for that day', async () => {
    const existing = createEntry({ id: 'known', userId: 'local', entryDate: '2024-04-05', title: 'Existing' })
    await dbMock.entries!.put(existing)
    await expect(diaryRepository.loadEntryForDate('2024-04-05', 'local')).resolves.toEqual(existing)
    const created = await diaryRepository.loadEntryForDate('2024-04-06', 'local')
    expect(created).toMatchObject({ userId: 'local', entryDate: '2024-04-06', title: '' })
  })

  it('deletes blank saves and persists content with incremented version', async () => {
    const blank = createEntry({ id: 'blank', userId: 'local' })
    await dbMock.entries!.put(blank)
    await diaryRepository.saveEntry(blank, 'local')
    expect(await dbMock.entries!.get('blank')).toBeUndefined()

    const entry = createEntry({ id: 'filled', userId: 'local', title: 'Filled', version: 4 })
    const saved = await diaryRepository.saveEntry(entry, 'local')
    expect(saved).toMatchObject({ id: 'filled', userId: 'local', version: 5, syncStatus: 'synced' })
    expect(Date.parse(saved.updatedAt)).not.toBeNaN()
    expect(await dbMock.entries!.get('filled')).toEqual(saved)
  })

  it('soft deletes entries and supports local title/body search', async () => {
    await dbMock.entries!.put(createEntry({ id: 'a', userId: 'local', title: 'Morning plan' }))
    await dbMock.entries!.put(createEntry({ id: 'b', userId: 'local', contentText: 'A quiet walk' }))
    await dbMock.entries!.put(createEntry({ id: 'c', userId: 'local', title: 'Another day' }))
    expect(await diaryRepository.searchEntries('   ', 'local')).toEqual([])
    expect((await diaryRepository.searchEntries('WALK', 'local')).map((entry) => entry.id)).toEqual(['b'])
    expect((await diaryRepository.searchEntries('morning', 'local')).map((entry) => entry.id)).toEqual(['a'])
    await diaryRepository.deleteEntry('a', 'local')
    expect((await dbMock.entries!.get('a'))?.deletedAt).toBeTruthy()
    expect((await diaryRepository.getCachedEntries('local')).map((entry) => entry.id)).not.toContain('a')
  })

  it('keeps pending flush and migration safe without cloud configuration', async () => {
    await expect(diaryRepository.flushPendingEntries('local')).resolves.toBeUndefined()
    await expect(diaryRepository.migrateLocalDataToUser('user-1')).resolves.toBeUndefined()
  })

  it('combines built-ins with user templates and scopes create/delete operations', async () => {
    const local = createUserTemplate('Local', 'description', { type: 'doc', content: [] })
    await dbMock.templates!.put(local)
    expect(await diaryRepository.fetchTemplates('local')).toEqual([...builtInTemplates, local])

    const added = createUserTemplate('Added', '', { type: 'doc', content: [] })
    await diaryRepository.addTemplate(added, 'local')
    expect(await dbMock.templates!.get(added.id)).toMatchObject({ ownerId: 'local' })
    await diaryRepository.deleteTemplate(added.id, 'local')
    expect(await dbMock.templates!.get(added.id)).toBeUndefined()
  })

  it('clears local user entries and templates while preserving other users', async () => {
    await dbMock.entries!.put(createEntry({ id: 'mine', userId: 'local', title: 'Mine' }))
    await dbMock.entries!.put(createEntry({ id: 'theirs', userId: 'other', title: 'Theirs' }))
    await dbMock.templates!.put(createUserTemplate('Mine', '', { type: 'doc' }))
    await dbMock.templates!.put({ ...createUserTemplate('Other', '', { type: 'doc' }), id: 'other-t', ownerId: 'other' })
    await diaryRepository.clearUserData('local')
    expect(await dbMock.entries!.get('mine')).toBeUndefined()
    expect(await dbMock.entries!.get('theirs')).toBeDefined()
    expect((await dbMock.templates!.toArray()).map((row) => row.ownerId)).toEqual(['other'])
  })
})
