import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const runtimeEnv = (globalThis as typeof globalThis & {
  process?: { env?: Record<string, string | undefined> }
}).process?.env ?? {}

const enabled = runtimeEnv.RUN_SUPABASE_INTEGRATION === 'true'
const email = runtimeEnv.SUPABASE_TEST_EMAIL
const password = runtimeEnv.SUPABASE_TEST_PASSWORD
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

describe.skipIf(!enabled)('Supabase entries integration (real remote database)', () => {
  let client: SupabaseClient
  let userId: string

  beforeAll(async () => {
    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be configured.')
    }
    if (!email || !password) {
      throw new Error('Set SUPABASE_TEST_EMAIL and SUPABASE_TEST_PASSWORD for the dedicated test account.')
    }

    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data, error } = await client.auth.signInWithPassword({ email, password })
    if (error || !data.user) {
      throw new Error(`Could not authenticate the Supabase integration test user: ${error?.message ?? 'no user returned'}`)
    }
    userId = data.user.id
  })

  afterAll(async () => {
    if (client) await client.auth.signOut()
  })

  it('writes an entry, reads it back remotely by date and month, updates it, then removes only the test row', async () => {
    // Choose a future date and confirm it is unused for this account, so the
    // app's per-user/per-date unique index cannot collide with real diary data.
    let entryDate = ''
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const dayOffset = 120 + Math.floor(Math.random() * 3000) + attempt
      entryDate = new Date(Date.now() + dayOffset * 86_400_000).toISOString().slice(0, 10)
      const { data, error } = await client
        .from('entries')
        .select('id')
        .eq('user_id', userId)
        .eq('entry_date', entryDate)
        .is('deleted_at', null)
        .maybeSingle()
      if (error) throw new Error(`Could not check test date availability: ${error.message}`)
      if (!data) break
      entryDate = ''
    }
    if (!entryDate) throw new Error('Could not find an unused date for the integration test.')

    const id = crypto.randomUUID()
    const testTitle = `Supabase integration check ${id}`
    let inserted = false
    let cleanupErrorMessage: string | undefined

    try {
      const { data: created, error: insertError } = await client
        .from('entries')
        .insert({
          id,
          user_id: userId,
          entry_date: entryDate,
          title: testTitle,
          content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Remote round-trip verification' }] }] },
          content_text: 'Remote round-trip verification',
          template_id: null,
          version: 1,
        })
        .select('id, user_id, entry_date, title, content_text')
        .single()
      if (insertError) throw new Error(`Remote insert failed: ${insertError.message}`)
      inserted = true
      expect(created).toMatchObject({ id, user_id: userId, entry_date: entryDate, title: testTitle })

      const { data: byDate, error: dateError } = await client
        .from('entries')
        .select('id, user_id, entry_date, title, content_text')
        .eq('user_id', userId)
        .eq('id', id)
        .eq('entry_date', entryDate)
        .is('deleted_at', null)
        .single()
      if (dateError) throw new Error(`Remote date read failed: ${dateError.message}`)
      expect(byDate).toMatchObject({ id, user_id: userId, entry_date: entryDate, title: testTitle })

      const monthStart = `${entryDate.slice(0, 7)}-01`
      const monthEnd = new Date(Date.UTC(
        Number(entryDate.slice(0, 4)),
        Number(entryDate.slice(5, 7)),
        0,
      )).toISOString().slice(0, 10)
      const { data: monthRows, error: monthError } = await client
        .from('entries')
        .select('id, entry_date')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .gte('entry_date', monthStart)
        .lte('entry_date', monthEnd)
      if (monthError) throw new Error(`Remote month read failed: ${monthError.message}`)
      expect(monthRows?.some((row) => row.id === id && row.entry_date === entryDate)).toBe(true)

      const updatedTitle = `${testTitle} updated`
      const { error: updateError } = await client
        .from('entries')
        .update({ title: updatedTitle })
        .eq('id', id)
        .eq('user_id', userId)
      if (updateError) throw new Error(`Remote update failed: ${updateError.message}`)

      const { data: updated, error: updatedReadError } = await client
        .from('entries')
        .select('title')
        .eq('id', id)
        .eq('user_id', userId)
        .single()
      if (updatedReadError) throw new Error(`Could not verify remote update: ${updatedReadError.message}`)
      expect(updated.title).toBe(updatedTitle)
    } finally {
      if (inserted) {
        const { error: cleanupError } = await client
          .from('entries')
          .delete()
          .eq('id', id)
          .eq('user_id', userId)
        if (cleanupError) cleanupErrorMessage = cleanupError.message
      }
    }

    if (cleanupErrorMessage) {
      throw new Error(`Test row cleanup failed for id ${id}: ${cleanupErrorMessage}`)
    }
  })
})
