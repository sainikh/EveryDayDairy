import { db } from '@/infrastructure/localDatabase'
import { supabase } from '@/infrastructure/supabaseClient'
import { builtInTemplates } from '@/data/templates'
import { createEntry, hasEntryContent } from '@/domain/entry'
import type { DiaryEntry } from '@/domain/entry'
import type { DiaryTemplate } from '@/domain/template'
import { createDefaultProfile, type UserProfile } from '@/domain/profile'

export const LOCAL_USER_ID = 'local'

export function isCloudUser(userId: string): boolean {
  return userId !== LOCAL_USER_ID && supabase !== null
}

// ── Row Mappers (Postgres snake_case <-> Domain camelCase) ──

interface DbEntryRow {
  id: string
  user_id: string
  entry_date: string
  title: string
  content: object | null
  content_text: string
  template_id: string | null
  version?: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

interface DbTemplateRow {
  id: string
  owner_id: string | null
  name: string
  description: string
  icon: string
  content: object
  visibility: 'built-in' | 'private' | 'shared'
  created_at: string
  updated_at: string
}

interface DbProfileRow {
  user_id: string
  display_name: string
  timezone: string
  default_template_id: string | null
  reminder_time: string | null
  created_at: string
}

function toDomainEntry(row: DbEntryRow): DiaryEntry {
  return {
    id: row.id,
    userId: row.user_id,
    entryDate: row.entry_date,
    title: row.title ?? '',
    content: row.content,
    contentText: row.content_text ?? '',
    templateId: row.template_id,
    version: row.version ?? 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
    syncStatus: 'synced',
  }
}

function toDbEntry(entry: DiaryEntry, userId: string): DbEntryRow {
  return {
    id: entry.id,
    user_id: userId,
    entry_date: entry.entryDate,
    title: entry.title,
    content: entry.content,
    content_text: entry.contentText,
    template_id: entry.templateId,
    version: entry.version ?? 1,
    created_at: entry.createdAt,
    updated_at: entry.updatedAt,
    deleted_at: entry.deletedAt,
  }
}

function toDomainTemplate(row: DbTemplateRow): DiaryTemplate {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    description: row.description ?? '',
    icon: row.icon ?? 'file-text',
    content: row.content,
    visibility: row.visibility,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function toDbTemplate(template: DiaryTemplate, ownerId: string): DbTemplateRow {
  return {
    id: template.id,
    owner_id: ownerId,
    name: template.name,
    description: template.description,
    icon: template.icon,
    content: template.content,
    visibility: template.visibility === 'built-in' ? 'private' : template.visibility,
    created_at: template.createdAt,
    updated_at: template.updatedAt,
  }
}

function toDomainProfile(row: DbProfileRow): UserProfile {
  return {
    ...createDefaultProfile(),
    userId: row.user_id,
    displayName: row.display_name,
    timezone: row.timezone,
    defaultTemplateId: row.default_template_id,
    reminderTime: row.reminder_time,
    createdAt: row.created_at,
  }
}

// ── Local Dexie Queries (strictly scoped by userId) ──

async function getLocalEntriesForUser(userId: string): Promise<DiaryEntry[]> {
  return (await db.entries.where('userId').equals(userId).toArray())
    .filter((e) => !e.deletedAt && hasEntryContent(e))
    .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
}

async function getLocalEntriesForMonth(
  userId: string,
  startDate: string,
  endDate: string,
): Promise<DiaryEntry[]> {
  return (await db.entries.where('entryDate').between(startDate, endDate, true, true).toArray())
    .filter((entry) => entry.userId === userId && !entry.deletedAt && hasEntryContent(entry))
    .sort((a, b) => b.entryDate.localeCompare(a.entryDate))
}

async function getLocalTemplatesForUser(userId: string): Promise<DiaryTemplate[]> {
  return (await db.templates.toArray()).filter((t) => t.ownerId === userId)
}

// ── Public Repository API ──

export const diaryRepository = {
  /** Ensures a user profile exists in Supabase & local Dexie cache. */
  async ensureProfile(userId: string, displayName: string): Promise<UserProfile> {
    if (!isCloudUser(userId) || !supabase) {
      const existing = await db.profiles.get(LOCAL_USER_ID)
      if (existing) return existing
      const profile = createDefaultProfile()
      await db.profiles.put(profile)
      return profile
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('user_id, display_name, timezone, default_template_id, reminder_time, created_at')
      .eq('user_id', userId)
      .maybeSingle()

    if (error) {
      throw new Error(`Could not read your Supabase profile: ${error.message}`)
    }

    if (!error && data) {
      const profile = toDomainProfile(data as DbProfileRow)
      await db.profiles.put(profile)
      return profile
    }

    const fallback = {
      ...createDefaultProfile(),
      userId,
      displayName: displayName || 'Me',
    }

    const { data: inserted, error: insertError } = await supabase
      .from('profiles')
      .upsert(
        {
          user_id: userId,
          display_name: fallback.displayName,
          timezone: fallback.timezone,
          default_template_id: fallback.defaultTemplateId,
          reminder_time: fallback.reminderTime,
        },
        { onConflict: 'user_id' },
      )
      .select('user_id, display_name, timezone, default_template_id, reminder_time, created_at')
      .single()

    if (insertError) {
      throw new Error(`Could not create your Supabase profile: ${insertError.message}`)
    }

    if (!inserted) {
      throw new Error('Supabase did not return the profile after creating it.')
    }

    const profile = toDomainProfile(inserted as DbProfileRow)
    await db.profiles.put(profile)
    return profile
  },

  /** Returns locally cached entries for the given user without hitting the network. */
  async getCachedEntries(userId: string): Promise<DiaryEntry[]> {
    return getLocalEntriesForUser(userId)
  },

  /** Fetches all active entries for the given user (cloud-first with offline fallback). */
  async fetchEntries(userId: string): Promise<DiaryEntry[]> {
    if (!isCloudUser(userId) || !supabase) {
      return getLocalEntriesForUser(userId)
    }

    // Flush any pending local writes for this user first
    await this.flushPendingEntries(userId)

    const { data, error } = await supabase
      .from('entries')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .order('entry_date', { ascending: false })

    if (error) {
      return getLocalEntriesForUser(userId)
    }

    const remoteEntries = (data as DbEntryRow[]).map(toDomainEntry)
    const remoteIds = new Set(remoteEntries.map((e) => e.id))

    await db.transaction('rw', db.entries, async () => {
      const localForUser = await db.entries.where('userId').equals(userId).toArray()
      for (const local of localForUser) {
        if (local.syncStatus === 'synced' && !remoteIds.has(local.id)) {
          await db.entries.delete(local.id)
        }
      }
      if (remoteEntries.length > 0) {
        await db.entries.bulkPut(remoteEntries)
      }
    })

    return getLocalEntriesForUser(userId)
  },

  /** Fetches and caches entries for one calendar month only. */
  async fetchEntriesForMonth(
    userId: string,
    startDate: string,
    endDate: string,
  ): Promise<DiaryEntry[]> {
    if (!isCloudUser(userId) || !supabase) {
      return getLocalEntriesForMonth(userId, startDate, endDate)
    }

    await this.flushPendingEntries(userId)
    const { data, error } = await supabase
      .from('entries')
      .select('*')
      .eq('user_id', userId)
      .is('deleted_at', null)
      .gte('entry_date', startDate)
      .lte('entry_date', endDate)
      .order('entry_date', { ascending: false })

    if (error) {
      return getLocalEntriesForMonth(userId, startDate, endDate)
    }

    const remoteEntries = (data as DbEntryRow[]).map(toDomainEntry)
    const remoteIds = new Set(remoteEntries.map((entry) => entry.id))
    await db.transaction('rw', db.entries, async () => {
      const cachedForMonth = await db.entries
        .where('entryDate')
        .between(startDate, endDate, true, true)
        .filter((entry) => entry.userId === userId)
        .toArray()

      for (const cached of cachedForMonth) {
        if (cached.syncStatus === 'synced' && !remoteIds.has(cached.id)) {
          await db.entries.delete(cached.id)
        }
      }
      if (remoteEntries.length > 0) await db.entries.bulkPut(remoteEntries)
    })

    return getLocalEntriesForMonth(userId, startDate, endDate)
  },

  /** Loads or initializes a single day's entry for the given user. */
  async loadEntryForDate(date: string, userId: string): Promise<DiaryEntry> {
    const localMatch = await db.entries
      .where('entryDate')
      .equals(date)
      .filter((e) => e.userId === userId && !e.deletedAt)
      .first()

    // Pending entries may contain edits made offline, so keep those locally
    // until they can be synced. Synced cache entries must not shadow the
    // account's current remote version.
    if (localMatch?.syncStatus === 'pending') {
      return localMatch
    }

    if (isCloudUser(userId) && supabase) {
      const { data, error } = await supabase
        .from('entries')
        .select('*')
        .eq('user_id', userId)
        .eq('entry_date', date)
        .is('deleted_at', null)
        .maybeSingle()

      if (!error && data) {
        const entry = toDomainEntry(data as DbEntryRow)
        await db.entries.put(entry)
        return entry
      }

      // Keep a cached entry available when the remote request failed. A
      // successful empty response means this account has no remote entry for
      // this date, so don't display an old synced cache as if it were current.
      if (error && localMatch) {
        return localMatch
      }
    } else if (localMatch) {
      return localMatch
    }

    return createEntry({ userId, entryDate: date })
  },

  /** Saves an entry locally and syncs to Supabase when authenticated. */
  async saveEntry(entry: DiaryEntry, userId: string): Promise<DiaryEntry> {
    if (!hasEntryContent(entry)) {
      await db.entries.delete(entry.id)
      if (isCloudUser(userId) && supabase) {
        await supabase
          .from('entries')
          .delete()
          .eq('id', entry.id)
          .eq('user_id', userId)
      }
      return { ...entry, userId }
    }

    const updated: DiaryEntry = {
      ...entry,
      userId,
      version: (entry.version ?? 0) + 1,
      updatedAt: new Date().toISOString(),
      syncStatus: isCloudUser(userId) ? 'pending' : 'synced',
    }

    await db.entries.put(updated)

    if (isCloudUser(userId) && supabase) {
      const { error } = await supabase
        .from('entries')
        .upsert(toDbEntry(updated, userId), { onConflict: 'id' })

      if (!error) {
        const synced: DiaryEntry = { ...updated, syncStatus: 'synced' }
        await db.entries.put(synced)
        return synced
      }
    }

    return updated
  },

  /** Soft-deletes an entry locally and in Supabase. */
  async deleteEntry(id: string, userId: string): Promise<void> {
    const deletedAt = new Date().toISOString()
    await db.entries.update(id, {
      deletedAt,
      syncStatus: isCloudUser(userId) ? 'pending' : 'synced',
    })

    if (isCloudUser(userId) && supabase) {
      const { error } = await supabase
        .from('entries')
        .update({ deleted_at: deletedAt })
        .eq('id', id)
        .eq('user_id', userId)

      if (!error) {
        await db.entries.update(id, { syncStatus: 'synced' })
      }
    }
  },

  /**
   * Searches active entries for the given user.
   * Uses Postgres GIN full-text search when online, falling back to Dexie offline.
   */
  async searchEntries(query: string, userId: string): Promise<DiaryEntry[]> {
    const trimmed = query.trim()
    if (!trimmed) return []

    if (isCloudUser(userId) && supabase) {
      const { data, error } = await supabase
        .from('entries')
        .select('*')
        .eq('user_id', userId)
        .is('deleted_at', null)
        .textSearch('search_vector', trimmed, {
          type: 'websearch',
          config: 'english',
        })
        .order('entry_date', { ascending: false })
        .limit(50)

      if (!error && data) {
        return (data as DbEntryRow[]).map(toDomainEntry)
      }
    }

    const q = trimmed.toLowerCase()
    const entries = await getLocalEntriesForUser(userId)
    return entries.filter(
      (e) =>
        e.contentText.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q),
    )
  },

  /** Pushes any pending local entries for the user to Supabase. */
  async flushPendingEntries(userId: string): Promise<void> {
    if (!isCloudUser(userId) || !supabase) return

    const pending = await db.entries
      .where('userId')
      .equals(userId)
      .filter((e) => e.syncStatus === 'pending')
      .toArray()

    for (const entry of pending) {
      const { error } = await supabase
        .from('entries')
        .upsert(toDbEntry(entry, userId), { onConflict: 'id' })
      if (!error) {
        await db.entries.update(entry.id, { syncStatus: 'synced' })
      }
    }
  },

  /**
   * Migrates any entries/templates created in Local Mode before sign-in
   * to the authenticated user's account without overwriting existing cloud dates.
   */
  async migrateLocalDataToUser(userId: string): Promise<void> {
    if (!isCloudUser(userId) || !supabase) return

    const localEntries = (await db.entries.where('userId').equals(LOCAL_USER_ID).toArray())
      .filter((e) => !e.deletedAt && hasEntryContent(e))

    if (localEntries.length > 0) {
      const { data: existingRemote } = await supabase
        .from('entries')
        .select('entry_date')
        .eq('user_id', userId)
        .is('deleted_at', null)

      const occupiedDates = new Set(
        (existingRemote ?? []).map((r: { entry_date: string }) => r.entry_date),
      )

      for (const entry of localEntries) {
        if (occupiedDates.has(entry.entryDate)) continue
        const migrated: DiaryEntry = {
          ...entry,
          userId,
          syncStatus: 'pending',
        }
        await this.saveEntry(migrated, userId)
        await db.entries.delete(entry.id)
      }
    }

    const localTemplates = await getLocalTemplatesForUser(LOCAL_USER_ID)
    for (const tpl of localTemplates) {
      await this.addTemplate({ ...tpl, ownerId: userId }, userId)
    }
  },

  // ── Templates ──

  async fetchTemplates(userId: string): Promise<DiaryTemplate[]> {
    if (!isCloudUser(userId) || !supabase) {
      const local = await getLocalTemplatesForUser(userId)
      return [...builtInTemplates, ...local]
    }

    const { data, error } = await supabase
      .from('templates')
      .select('*')
      .eq('owner_id', userId)
      .order('created_at', { ascending: false })

    if (error) {
      const local = await getLocalTemplatesForUser(userId)
      return [...builtInTemplates, ...local]
    }

    const remoteTemplates = (data as DbTemplateRow[]).map(toDomainTemplate)
    await db.transaction('rw', db.templates, async () => {
      const existing = await getLocalTemplatesForUser(userId)
      for (const item of existing) {
        await db.templates.delete(item.id)
      }
      if (remoteTemplates.length > 0) {
        await db.templates.bulkPut(remoteTemplates)
      }
    })

    return [...builtInTemplates, ...remoteTemplates]
  },

  async addTemplate(template: DiaryTemplate, userId: string): Promise<void> {
    const scoped: DiaryTemplate = { ...template, ownerId: userId }
    await db.templates.put(scoped)

    if (isCloudUser(userId) && supabase) {
      await supabase
        .from('templates')
        .upsert(toDbTemplate(scoped, userId), { onConflict: 'id' })
    }
  },

  async deleteTemplate(id: string, userId: string): Promise<void> {
    await db.templates.delete(id)
    if (isCloudUser(userId) && supabase) {
      await supabase
        .from('templates')
        .delete()
        .eq('id', id)
        .eq('owner_id', userId)
    }
  },

  /** Clears all local data for a given userId (used in Danger Zone). */
  async clearUserData(userId: string): Promise<void> {
    const entries = await db.entries.where('userId').equals(userId).toArray()
    await db.entries.bulkDelete(entries.map((e) => e.id))

    const templates = await getLocalTemplatesForUser(userId)
    await db.templates.bulkDelete(templates.map((t) => t.id))

    if (isCloudUser(userId) && supabase) {
      await supabase.from('entries').delete().eq('user_id', userId)
      await supabase.from('templates').delete().eq('owner_id', userId)
    }
  },
}
