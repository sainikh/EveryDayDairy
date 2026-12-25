import { beforeEach, describe, expect, it, vi } from 'vitest'

function makeTable() {
  let rows: Array<Record<string, unknown>> = []
  const table = {
    where: (field: string) => ({ equals: (value: unknown) => {
      let result = rows.filter((row) => row[field] === value)
      const chain = {
        filter(predicate: (row: Record<string, unknown>) => boolean) { result = result.filter(predicate); return chain },
        async toArray() { return [...result] },
        async first() { return result[0] },
      }
      return chain
    } }),
    async toArray() { return [...rows] },
    async get(id: string) { return rows.find((row) => row.id === id || row.userId === id) },
    async put(row: Record<string, unknown>) {
      const key = row.id ?? row.userId
      rows = [...rows.filter((item) => (item.id ?? item.userId) !== key), row]
      return key
    },
    async bulkPut(items: Array<Record<string, unknown>>) { for (const item of items) await table.put(item) },
    async delete(id: string) { rows = rows.filter((row) => row.id !== id && row.userId !== id) },
    async update(id: string, patch: Record<string, unknown>) { rows = rows.map((row) => row.id === id ? { ...row, ...patch } : row) },
    async bulkDelete(ids: string[]) { rows = rows.filter((row) => !ids.includes(String(row.id ?? row.userId))) },
    reset(items: Array<Record<string, unknown>> = []) { rows = [...items] },
  }
  return table
}

const mocks = vi.hoisted(() => {
  const state = {
    entries: null as ReturnType<typeof makeTable> | null,
    templates: null as ReturnType<typeof makeTable> | null,
    profiles: null as ReturnType<typeof makeTable> | null,
    reply: () => ({ data: [], error: null } as { data: unknown; error: { message: string } | null }),
    calls: [] as Array<{ table: string; operation: string; args: unknown[] }>,
  }
  const builder = (table: string) => {
    let operation = 'select'
    const query: Record<string, unknown> = {}
    const chain = {
      select: (...args: unknown[]) => { state.calls.push({ table, operation: 'select', args }); return chain },
      eq: (...args: unknown[]) => { state.calls.push({ table, operation: 'eq', args }); return chain },
      is: (...args: unknown[]) => { state.calls.push({ table, operation: 'is', args }); return chain },
      order: (...args: unknown[]) => { state.calls.push({ table, operation: 'order', args }); return chain },
      limit: (...args: unknown[]) => { state.calls.push({ table, operation: 'limit', args }); return chain },
      textSearch: (...args: unknown[]) => { state.calls.push({ table, operation: 'textSearch', args }); return chain },
      maybeSingle: () => Promise.resolve(state.reply(table, operation)),
      single: () => Promise.resolve(state.reply(table, operation)),
      upsert: (...args: unknown[]) => { operation = 'upsert'; state.calls.push({ table, operation, args }); return chain },
      insert: (...args: unknown[]) => { operation = 'insert'; state.calls.push({ table, operation, args }); return chain },
      update: (...args: unknown[]) => { operation = 'update'; state.calls.push({ table, operation, args }); return chain },
      delete: (...args: unknown[]) => { operation = 'delete'; state.calls.push({ table, operation, args }); return chain },
      then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve(state.reply(table, operation)).then(resolve, reject),
    }
    Object.assign(query, chain)
    return query
  }
  return {
    get entries() { return state.entries }, set entries(value) { state.entries = value },
    get templates() { return state.templates }, set templates(value) { state.templates = value },
    get profiles() { return state.profiles }, set profiles(value) { state.profiles = value },
    get reply() { return state.reply }, set reply(value) { state.reply = value },
    calls: state.calls,
    builder,
  }
})

vi.mock('@/infrastructure/localDatabase', () => ({
  db: {
    get entries() { return mocks.entries },
    get templates() { return mocks.templates },
    get profiles() { return mocks.profiles },
    transaction: async (_mode: string, _table: unknown, callback: () => unknown) => callback(),
  },
}))
vi.mock('@/infrastructure/supabaseClient', () => ({ supabase: { from: (table: string) => mocks.builder(table) } }))

import { diaryRepository, isCloudUser } from '@/repositories/diaryRepository'
import { createEntry } from '@/types'
import { createUserTemplate } from '@/data/templates'

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 'entry-1', user_id: 'user-1', entry_date: '2025-02-03', title: 'Cloud note',
  content: { type: 'doc', content: [] }, content_text: 'Cloud body', template_id: null,
  version: 2, created_at: '2025-02-03T00:00:00.000Z', updated_at: '2025-02-03T01:00:00.000Z',
  deleted_at: null, ...overrides,
})
const profileRow = { user_id: 'user-1', display_name: 'Alice', timezone: 'UTC', default_template_id: null, reminder_time: '20:00', created_at: '2025-01-01T00:00:00.000Z' }

describe('diaryRepository with cloud user', () => {
  beforeEach(() => {
    mocks.entries = makeTable()
    mocks.templates = makeTable()
    mocks.profiles = makeTable()
    mocks.calls.length = 0
    mocks.reply = () => ({ data: [], error: null })
  })

  it('recognizes cloud users and loads/caches an existing profile', async () => {
    expect(isCloudUser('user-1')).toBe(true)
    expect(isCloudUser('local')).toBe(false)
    mocks.reply = (table, operation) => table === 'profiles' && operation === 'select'
      ? { data: profileRow, error: null } : { data: [], error: null }
    await expect(diaryRepository.ensureProfile('user-1', 'Fallback')).resolves.toMatchObject({
      userId: 'user-1', displayName: 'Alice', timezone: 'UTC', reminderTime: '20:00',
    })
    expect(await mocks.profiles!.get('user-1')).toMatchObject({ displayName: 'Alice' })
  })

  it('creates a cloud profile when missing and rejects an empty upsert response', async () => {
    mocks.reply = (table, operation) => table === 'profiles' && operation === 'upsert'
      ? { data: null, error: null } : { data: null, error: null }
    await expect(diaryRepository.ensureProfile('user-1', 'Alice')).rejects.toThrow('Supabase did not return the profile')
    expect(mocks.calls.some((call) => call.table === 'profiles' && call.operation === 'upsert')).toBe(true)
  })

  it('surfaces profile permission errors instead of silently falling back to local data', async () => {
    mocks.reply = (table, operation) => table === 'profiles' && operation === 'select'
      ? { data: null, error: { message: 'permission denied for table profiles' } }
      : { data: null, error: null }
    await expect(diaryRepository.ensureProfile('user-1', 'Alice')).rejects.toThrow(
      'Could not read your Supabase profile: permission denied for table profiles',
    )
    expect(mocks.calls.some((call) => call.table === 'profiles' && call.operation === 'upsert')).toBe(false)
  })

  it('fetches remote entries, maps fields, and caches them after flushing pending writes', async () => {
    mocks.reply = (table, operation) => table === 'entries' && operation === 'select'
      ? { data: [row()], error: null } : { data: [], error: null }
    const entries = await diaryRepository.fetchEntries('user-1')
    expect(entries).toMatchObject([{ id: 'entry-1', userId: 'user-1', entryDate: '2025-02-03', version: 2, syncStatus: 'synced' }])
    expect(await mocks.entries!.get('entry-1')).toMatchObject({ contentText: 'Cloud body' })
  })

  it('falls back to cache when cloud entry listing fails', async () => {
    const cached = createEntry({ id: 'cached', userId: 'user-1', title: 'Cached' })
    await mocks.entries!.put(cached)
    mocks.reply = (table) => table === 'entries' ? { data: null, error: { message: 'offline' } } : { data: [], error: null }
    await expect(diaryRepository.fetchEntries('user-1')).resolves.toEqual([cached])
  })

  it('loads a remote day entry and creates a blank entry when it is absent', async () => {
    mocks.reply = (table, operation) => table === 'entries' && operation === 'select'
      ? { data: row(), error: null } : { data: [], error: null }
    await expect(diaryRepository.loadEntryForDate('2025-02-03', 'user-1')).resolves.toMatchObject({ id: 'entry-1', title: 'Cloud note' })
    mocks.reply = () => ({ data: null, error: null })
    await expect(diaryRepository.loadEntryForDate('2025-02-04', 'user-1')).resolves.toMatchObject({ userId: 'user-1', entryDate: '2025-02-04' })
  })

  it('syncs nonempty saves, keeps failed saves pending, and deletes empty entries remotely', async () => {
    mocks.reply = () => ({ data: null, error: null })
    const entry = createEntry({ id: 'entry-1', userId: 'user-1', title: 'Updated', version: 3 })
    await expect(diaryRepository.saveEntry(entry, 'user-1')).resolves.toMatchObject({ version: 4, syncStatus: 'synced' })
    expect(mocks.calls.some((call) => call.operation === 'upsert')).toBe(true)
    mocks.reply = (_table, operation) => operation === 'upsert' ? { data: null, error: { message: 'offline' } } : { data: [], error: null }
    await expect(diaryRepository.saveEntry(entry, 'user-1')).resolves.toMatchObject({ syncStatus: 'pending' })
    const empty = createEntry({ id: 'empty', userId: 'user-1' })
    await mocks.entries!.put(empty)
    await diaryRepository.saveEntry(empty, 'user-1')
    expect(await mocks.entries!.get('empty')).toBeUndefined()
    expect(mocks.calls.some((call) => call.operation === 'delete')).toBe(true)
  })

  it('soft-deletes remotely and marks sync complete when the update succeeds', async () => {
    const entry = createEntry({ id: 'e', userId: 'user-1', title: 'Delete me' })
    await mocks.entries!.put(entry)
    mocks.reply = () => ({ data: null, error: null })
    await diaryRepository.deleteEntry('e', 'user-1')
    expect(await mocks.entries!.get('e')).toMatchObject({ syncStatus: 'synced', deletedAt: expect.any(String) })
  })

  it('uses full-text search online and cached search on an error', async () => {
    mocks.reply = (table, operation) => table === 'entries' && operation === 'select'
      ? { data: [row()], error: null } : { data: [], error: null }
    await expect(diaryRepository.searchEntries('cloud', 'user-1')).resolves.toMatchObject([{ id: 'entry-1', contentText: 'Cloud body' }])
    await expect(diaryRepository.searchEntries('  ', 'user-1')).resolves.toEqual([])
    await mocks.entries!.put(createEntry({ id: 'cached', userId: 'user-1', title: 'Needle' }))
    mocks.reply = () => ({ data: null, error: { message: 'offline' } })
    await expect(diaryRepository.searchEntries('needle', 'user-1')).resolves.toMatchObject([{ id: 'cached' }])
  })

  it('flushes pending entries and leaves failures pending', async () => {
    await mocks.entries!.put(createEntry({ id: 'pending-ok', userId: 'user-1', title: 'Ok', syncStatus: 'pending' }))
    await mocks.entries!.put(createEntry({ id: 'pending-fail', userId: 'user-1', title: 'Fail', syncStatus: 'pending' }))
    mocks.reply = (_table, operation) => operation === 'upsert' && mocks.calls.some((call) => call.args[0] && (call.args[0] as { id?: string }).id === 'pending-fail')
      ? { data: null, error: { message: 'offline' } } : { data: null, error: null }
    await diaryRepository.flushPendingEntries('user-1')
    expect(await mocks.entries!.get('pending-ok')).toMatchObject({ syncStatus: 'synced' })
    expect(await mocks.entries!.get('pending-fail')).toMatchObject({ syncStatus: 'pending' })
  })

  it('migrates local entries without overwriting occupied dates and migrates templates', async () => {
    await mocks.entries!.put(createEntry({ id: 'old-day', userId: 'local', entryDate: '2025-01-01', title: 'Move me' }))
    await mocks.entries!.put(createEntry({ id: 'occupied', userId: 'local', entryDate: '2025-01-02', title: 'Keep local' }))
    const template = createUserTemplate('Local template', '', { type: 'doc', content: [] })
    await mocks.templates!.put(template)
    mocks.reply = (table, operation) => table === 'entries' && operation === 'select'
      ? { data: [{ entry_date: '2025-01-02' }], error: null } : { data: null, error: null }
    await diaryRepository.migrateLocalDataToUser('user-1')
    expect(await mocks.entries!.get('old-day')).toBeUndefined()
    expect(await mocks.entries!.get('occupied')).toBeDefined()
    expect(await mocks.templates!.get(template.id)).toMatchObject({ ownerId: 'user-1' })
  })

  it('loads and caches templates from cloud; falls back to local on error', async () => {
    const templateRow = { id: 't1', owner_id: 'user-1', name: 'Cloud tpl', description: '', icon: 'book', content: { type: 'doc' }, visibility: 'private', created_at: 'a', updated_at: 'b' }
    mocks.reply = (table, operation) => table === 'templates' && operation === 'select'
      ? { data: [templateRow], error: null } : { data: [], error: null }
    await expect(diaryRepository.fetchTemplates('user-1')).resolves.toContainEqual(expect.objectContaining({ id: 't1', ownerId: 'user-1' }))
    expect(await mocks.templates!.get('t1')).toMatchObject({ name: 'Cloud tpl' })

    await mocks.templates!.put({ ...createUserTemplate('Cached', '', {}), id: 'cached-t', ownerId: 'user-1' })
    mocks.reply = () => ({ data: null, error: { message: 'offline' } })
    await expect(diaryRepository.fetchTemplates('user-1')).resolves.toContainEqual(expect.objectContaining({ id: 'cached-t' }))
  })

  it('adds/deletes cloud templates and clears cloud-owned data', async () => {
    mocks.reply = () => ({ data: null, error: null })
    const template = createUserTemplate('Cloud template', '', { type: 'doc' })
    await diaryRepository.addTemplate(template, 'user-1')
    expect(mocks.calls.some((call) => call.table === 'templates' && call.operation === 'upsert')).toBe(true)
    await diaryRepository.deleteTemplate(template.id, 'user-1')
    await mocks.entries!.put(createEntry({ id: 'e', userId: 'user-1', title: 'data' }))
    await mocks.templates!.put({ ...template, ownerId: 'user-1' })
    await diaryRepository.clearUserData('user-1')
    expect(await mocks.entries!.get('e')).toBeUndefined()
    expect(await mocks.templates!.get(template.id)).toBeUndefined()
    expect(mocks.calls.filter((call) => call.operation === 'delete').length).toBeGreaterThanOrEqual(3)
  })
})
