import { describe, expect, it } from 'vitest'
import { builtInTemplates, createUserTemplate, getBuiltInTemplate } from '@/data/templates'

describe('templates', () => {
  it('provides unique built-in templates with structured documents', () => {
    expect(builtInTemplates.length).toBeGreaterThan(0)
    expect(new Set(builtInTemplates.map((template) => template.id)).size).toBe(builtInTemplates.length)
    for (const template of builtInTemplates) {
      expect(template.ownerId).toBeNull()
      expect(template.visibility).toBe('built-in')
      expect(template.content).toMatchObject({ type: 'doc' })
    }
  })

  it('looks up templates by ID and returns undefined for unknown IDs', () => {
    expect(getBuiltInTemplate('tpl-daily-log')).toBe(builtInTemplates[0])
    expect(getBuiltInTemplate('missing')).toBeUndefined()
  })

  it('creates a private local template with supplied content', () => {
    const content = { type: 'doc', content: [] }
    const template = createUserTemplate('My Template', 'Notes', content)
    expect(template).toMatchObject({
      ownerId: 'local', name: 'My Template', description: 'Notes', icon: 'file-text',
      visibility: 'private', content,
    })
    expect(template.id).toBeTruthy()
    expect(Number.isNaN(Date.parse(template.createdAt))).toBe(false)
    expect(Number.isNaN(Date.parse(template.updatedAt))).toBe(false)
  })
})
