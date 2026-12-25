import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ fetchEntries: vi.fn(), fetchTemplates: vi.fn(), clearUserData: vi.fn() }))
vi.mock('@/repositories/diaryRepository', () => ({ diaryRepository: {
  fetchEntries: mocks.fetchEntries, fetchTemplates: mocks.fetchTemplates, clearUserData: mocks.clearUserData,
} }))

import { settingsService } from '@/services/settingsService'

describe('settingsService', () => {
  beforeEach(() => {
    mocks.fetchEntries.mockReset().mockResolvedValue([{ id: 'entry-1' }])
    mocks.fetchTemplates.mockReset().mockResolvedValue([
      { id: 'built-in', visibility: 'built-in' },
      { id: 'custom', visibility: 'private' },
    ])
    mocks.clearUserData.mockReset().mockResolvedValue(undefined)
  })

  it('builds an export with entries and only user-owned templates', async () => {
    const blob = await settingsService.createExportBlob('user-1')
    expect(blob.type).toBe('application/json')
    const payload = JSON.parse(await blob.text())
    expect(payload).toMatchObject({
      version: '0.1.0', userId: 'user-1', entries: [{ id: 'entry-1' }],
      templates: [{ id: 'custom', visibility: 'private' }],
    })
    expect(Date.parse(payload.exportedAt)).not.toBeNaN()
    expect(mocks.fetchEntries).toHaveBeenCalledWith('user-1')
    expect(mocks.fetchTemplates).toHaveBeenCalledWith('user-1')
  })

  it('forwards data clearing to the repository', async () => {
    await expect(settingsService.clearUserData('user-1')).resolves.toBeUndefined()
    expect(mocks.clearUserData).toHaveBeenCalledWith('user-1')
  })
})
