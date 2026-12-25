import { diaryRepository } from '@/repositories/diaryRepository'

/** Coordinates settings-related data operations without coupling the page to persistence. */
export const settingsService = {
  async createExportBlob(userId: string): Promise<Blob> {
    const [entries, allTemplates] = await Promise.all([
      diaryRepository.fetchEntries(userId),
      diaryRepository.fetchTemplates(userId),
    ])
    const payload = {
      exportedAt: new Date().toISOString(),
      version: '0.1.0',
      userId,
      entries,
      templates: allTemplates.filter((template) => template.visibility !== 'built-in'),
    }
    return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
  },

  clearUserData(userId: string): Promise<void> {
    return diaryRepository.clearUserData(userId)
  },
}
