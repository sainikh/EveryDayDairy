import { describe, expect, it } from 'vitest'
import { createDefaultProfile, createEntry, hasEntryContent } from '@/types'

describe('diary domain helpers', () => {
  it('creates a complete entry and respects overrides', () => {
    const entry = createEntry({ id: 'entry-1', userId: 'u-1', title: 'Hello' })
    expect(entry).toMatchObject({
      id: 'entry-1',
      userId: 'u-1',
      title: 'Hello',
      content: null,
      deletedAt: null,
      syncStatus: 'pending',
    })
    expect(entry.entryDate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(Number.isNaN(Date.parse(entry.createdAt))).toBe(false)
  })

  it('creates defaults with system timezone and expected preferences', () => {
    expect(createDefaultProfile()).toMatchObject({
      userId: 'local',
      displayName: 'Me',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      reminderTime: '21:00',
      theme: 'system',
      fontSize: 'medium',
    })
  })

  it.each([
    ['title', { title: ' A title ', contentText: '', content: null }, true],
    ['plain text', { title: ' ', contentText: ' words ', content: null }, true],
    ['nested text', { title: '', contentText: '', content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }] } }, true],
    ['structured table', { title: '', contentText: '', content: { type: 'doc', content: [{ type: 'table', content: [] }] } }, true],
    ['blank content', { title: ' ', contentText: '\n ', content: { type: 'doc', content: [{ type: 'paragraph' }] } }, false],
    ['unknown empty node', { title: '', contentText: '', content: { type: 'custom', content: [] } }, false],
    ['invalid content', { title: '', contentText: '', content: null }, false],
  ])('detects %s correctly', (_label, input, expected) => {
    expect(hasEntryContent(input as Parameters<typeof hasEntryContent>[0])).toBe(expected)
  })
})
