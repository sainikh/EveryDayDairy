export type TabId = 'today' | 'timeline' | 'search' | 'templates' | 'settings'

export interface TabItem {
  id: TabId
  label: string
  icon: string
  path: string
}
