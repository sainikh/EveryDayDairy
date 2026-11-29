import { v4 as uuidv4 } from 'uuid'

// ── Entry Types ──

export interface DiaryEntry {
  id: string
  userId: string
  entryDate: string        // YYYY-MM-DD in user's local tz
  title: string
  content: object | null   // TipTap JSON (source of truth)
  contentText: string      // Plain text for search + AI
  templateId: string | null
  createdAt: string        // ISO UTC
  updatedAt: string        // ISO UTC
  deletedAt: string | null // soft delete
  syncStatus: SyncStatus
}

export type SyncStatus = 'synced' | 'pending' | 'conflict'

export function createEntry(overrides: Partial<DiaryEntry> = {}): DiaryEntry {
  const now = new Date().toISOString()
  const today = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD
  return {
    id: uuidv4(),
    userId: 'local',
    entryDate: today,
    title: '',
    content: null,
    contentText: '',
    templateId: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
    ...overrides,
  }
}

const STRUCTURED_NODE_TYPES = new Set([
  'table',
  'taskList',
  'horizontalRule',
  'codeBlock',
  'bulletList',
  'orderedList',
  'blockquote',
  'image',
])

function nodeHasContent(node: unknown): boolean {
  if (!node || typeof node !== 'object') return false
  const n = node as { type?: string; text?: string; content?: unknown[] }
  if (typeof n.text === 'string' && n.text.trim().length > 0) return true
  if (n.type && STRUCTURED_NODE_TYPES.has(n.type)) return true
  if (Array.isArray(n.content)) {
    return n.content.some(nodeHasContent)
  }
  return false
}

/** Returns true when a diary entry has user-visible text, title, or structured blocks. */
export function hasEntryContent(entry: Pick<DiaryEntry, 'title' | 'contentText' | 'content'>): boolean {
  if (entry.title.trim().length > 0) return true
  if (entry.contentText.trim().length > 0) return true
  return nodeHasContent(entry.content)
}

// ── Template Types ──

export interface DiaryTemplate {
  id: string
  ownerId: string | null   // null = built-in
  name: string
  description: string
  icon: string             // lucide icon name
  content: object          // TipTap JSON
  visibility: 'built-in' | 'private' | 'shared'
  createdAt: string
  updatedAt: string
}

// ── User Profile ──

export interface UserProfile {
  userId: string
  displayName: string
  timezone: string
  defaultTemplateId: string | null
  reminderTime: string | null    // HH:mm
  theme: 'light' | 'dark' | 'system'
  fontSize: 'small' | 'medium' | 'large'
  createdAt: string
}

export function createDefaultProfile(): UserProfile {
  return {
    userId: 'local',
    displayName: 'Me',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    defaultTemplateId: null,
    reminderTime: '21:00',
    theme: 'system',
    fontSize: 'medium',
    createdAt: new Date().toISOString(),
  }
}

// ── Navigation ──

export type TabId = 'today' | 'timeline' | 'search' | 'templates' | 'settings'

export interface TabItem {
  id: TabId
  label: string
  icon: string
  path: string
}
