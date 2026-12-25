import Dexie, { type EntityTable } from 'dexie'
import type { DiaryEntry } from '@/domain/entry'
import type { DiaryTemplate } from '@/domain/template'
import type { UserProfile } from '@/domain/profile'

const db = new Dexie('EveryDayDiary') as Dexie & {
  entries: EntityTable<DiaryEntry, 'id'>
  templates: EntityTable<DiaryTemplate, 'id'>
  profiles: EntityTable<UserProfile, 'userId'>
}

db.version(1).stores({
  entries: 'id, userId, entryDate, updatedAt, syncStatus, deletedAt',
  templates: 'id, ownerId, visibility',
  profiles: 'userId',
})

export { db }
