export interface UserProfile {
  userId: string
  displayName: string
  timezone: string
  defaultTemplateId: string | null
  reminderTime: string | null
  theme: 'light' | 'dark' | 'system'
  fontSize: 'small' | 'medium' | 'large'
  createdAt: string
}

export function createDefaultProfile(): UserProfile {
  return {
    userId: 'local', displayName: 'Me',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    defaultTemplateId: null, reminderTime: '21:00', theme: 'system',
    fontSize: 'medium', createdAt: new Date().toISOString(),
  }
}
