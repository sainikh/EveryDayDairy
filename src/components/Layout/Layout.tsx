import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  CalendarDays,
  Search,
  LayoutTemplate,
  Settings,
} from 'lucide-react'
import type { TabId } from '@/types'

const tabs: Array<{ id: TabId; label: string; icon: typeof BookOpen; path: string }> = [
  { id: 'today', label: 'Today', icon: BookOpen, path: '/' },
  { id: 'timeline', label: 'Timeline', icon: CalendarDays, path: '/timeline' },
  { id: 'search', label: 'Search', icon: Search, path: '/search' },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate, path: '/templates' },
  { id: 'settings', label: 'Settings', icon: Settings, path: '/settings' },
]

export default function Layout() {
  const location = useLocation()
  const navigate = useNavigate()

  const activeTab = tabs.find(
    (t) =>
      t.path === location.pathname ||
      (t.path === '/' && location.pathname.startsWith('/entry/')),
  )

  return (
    <div className="flex h-full w-full">
      {/* ── Desktop Sidebar ── */}
      <aside className="hidden md:flex flex-col w-64 border-r border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="p-6">
          <h1 className="text-xl font-bold text-[var(--color-primary)] flex items-center gap-2">
            <BookOpen size={24} />
            EveryDay Diary
          </h1>
        </div>
        <nav className="flex-1 px-3">
          {tabs.map((tab) => {
            const isActive = activeTab?.id === tab.id
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => navigate(tab.path)}
                className={`
                  w-full flex items-center gap-3 px-4 py-3 rounded-lg mb-1
                  text-sm font-medium transition-colors
                  ${
                    isActive
                      ? 'bg-[var(--color-primary-bg)] text-[var(--color-primary)]'
                      : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]'
                  }
                `}
              >
                <Icon size={20} />
                {tab.label}
              </button>
            )
          })}
        </nav>
        <div className="p-4 border-t border-[var(--color-border)]">
          <p className="text-xs text-[var(--color-text-secondary)]">
            EveryDay Diary v0.1.0
          </p>
        </div>
      </aside>

      {/* ── Main Content ── */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto">
          <Outlet />
        </div>

        {/* ── Mobile Bottom Tab Bar ── */}
        <nav className="md:hidden flex border-t border-[var(--color-border)] bg-[var(--color-surface)] safe-area-pb">
          {tabs.map((tab) => {
            const isActive = activeTab?.id === tab.id
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => navigate(tab.path)}
                className={`
                  flex-1 flex flex-col items-center gap-1 py-2 pt-3
                  text-[10px] font-medium transition-colors
                  ${
                    isActive
                      ? 'text-[var(--color-primary)]'
                      : 'text-[var(--color-text-secondary)]'
                  }
                `}
              >
                <Icon size={20} />
                {tab.label}
              </button>
            )
          })}
        </nav>
      </main>
    </div>
  )
}
