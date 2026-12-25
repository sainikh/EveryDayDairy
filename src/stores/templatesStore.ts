import { create } from 'zustand'
import { diaryRepository } from '@/repositories/diaryRepository'
import { useAuthStore } from '@/stores/authStore'
import type { DiaryTemplate } from '@/domain/template'

interface TemplatesState {
  templates: DiaryTemplate[]
  loadTemplates: () => Promise<void>
  addTemplate: (template: DiaryTemplate) => Promise<void>
  deleteTemplate: (id: string) => Promise<void>
}

export const useTemplatesStore = create<TemplatesState>((set) => ({
  templates: [],
  loadTemplates: async () => {
    const userId = useAuthStore.getState().getActiveUserId()
    set({ templates: await diaryRepository.fetchTemplates(userId) })
  },
  addTemplate: async (template) => {
    const userId = useAuthStore.getState().getActiveUserId()
    await diaryRepository.addTemplate(template, userId)
    set({ templates: await diaryRepository.fetchTemplates(userId) })
  },
  deleteTemplate: async (id) => {
    const userId = useAuthStore.getState().getActiveUserId()
    await diaryRepository.deleteTemplate(id, userId)
    set({ templates: await diaryRepository.fetchTemplates(userId) })
  },
}))
