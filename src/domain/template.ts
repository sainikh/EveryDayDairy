export interface DiaryTemplate {
  id: string
  ownerId: string | null
  name: string
  description: string
  icon: string
  content: object
  visibility: 'built-in' | 'private' | 'shared'
  createdAt: string
  updatedAt: string
}
