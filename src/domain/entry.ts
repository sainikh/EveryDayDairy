import { v4 as uuidv4 } from 'uuid'

export type SyncStatus = 'synced' | 'pending' | 'conflict'

export interface DiaryEntry {
  id: string
  userId: string
  entryDate: string
  title: string
  content: object | null
  contentText: string
  templateId: string | null
  version?: number
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  syncStatus: SyncStatus
}

export interface DiaryAttachment {
  id: string
  userId: string
  entryId: string
  bucketId: string
  storagePath: string
  fileName: string
  mimeType: string
  sizeBytes: number
  createdAt: string
}

export function createEntry(overrides: Partial<DiaryEntry> = {}): DiaryEntry {
  const now = new Date().toISOString()
  const today = new Date().toLocaleDateString('en-CA')
  return {
    id: uuidv4(), userId: 'local', entryDate: today, title: '', content: null,
    contentText: '', templateId: null, createdAt: now, updatedAt: now,
    deletedAt: null, syncStatus: 'pending', ...overrides,
  }
}

const STRUCTURED_NODE_TYPES = new Set([
  'table', 'taskList', 'horizontalRule', 'codeBlock', 'bulletList', 'orderedList', 'blockquote', 'image',
])

function nodeHasContent(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false
  const value = node as { type?: string; text?: string; content?: unknown[] }
  if (typeof value.text === 'string' && value.text.trim().length > 0) return true
  if (value.type && STRUCTURED_NODE_TYPES.has(value.type)) return true
  return Array.isArray(value.content) && value.content.some(nodeHasContent)
}

export function hasEntryContent(entry: Pick<DiaryEntry, 'title' | 'contentText' | 'content'>): boolean {
  return entry.title.trim().length > 0 || entry.contentText.trim().length > 0 || nodeHasContent(entry.content)
}
