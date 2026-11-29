import { useState } from 'react'
import { useTheme } from '@/contexts/ThemeContext'
import { db } from '@/lib/db'
import { useEntriesStore } from '@/stores'
import { Sun, Moon, Monitor, ChevronRight, Check } from 'lucide-react'

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const loadEntries = useEntriesStore((s) => s.loadEntries)
  const [exported, setExported] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const handleExportJson = async () => {
    const entries = (await db.entries.toArray()).filter((e) => !e.deletedAt)
    const templates = await db.templates.toArray()
    const payload = {
      exportedAt: new Date().toISOString(),
      version: '0.1.0',
      entries,
      templates,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `everyday-diary-export-${new Date().toLocaleDateString('en-CA')}.json`
    a.click()
    URL.revokeObjectURL(url)
    setExported(true)
    setTimeout(() => setExported(false), 2500)
  }

  const handleDeleteAll = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true)
      setTimeout(() => setConfirmDelete(false), 4000)
      return
    }
    await db.entries.clear()
    await db.templates.clear()
    await loadEntries()
    setConfirmDelete(false)
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <header className="px-4 py-4 border-b border-[var(--color-border)]">
        <h2 className="text-lg font-semibold">Settings</h2>
      </header>

      <div className="p-4 max-w-xl mx-auto w-full space-y-6">
        {/* ── Appearance ── */}
        <section>
          <h3 className="text-sm font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-3">
            Appearance
          </h3>
          <div className="rounded-xl border border-[var(--color-border)] overflow-hidden">
            {(
              [
                { value: 'light', label: 'Light', icon: Sun },
                { value: 'dark', label: 'Dark', icon: Moon },
                { value: 'system', label: 'System', icon: Monitor },
              ] as const
            ).map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                onClick={() => setTheme(value)}
                className={`
                  w-full flex items-center gap-3 px-4 py-3 text-sm
                  border-b last:border-b-0 border-[var(--color-border)]
                  transition-colors
                  ${
                    theme === value
                      ? 'bg-[var(--color-primary-bg)] text-[var(--color-primary)]'
                      : 'hover:bg-[var(--color-surface-hover)]'
                  }
                `}
              >
                <Icon size={18} />
                <span className="flex-1 text-left">{label}</span>
                {theme === value && (
                  <div className="w-2 h-2 rounded-full bg-[var(--color-primary)]" />
                )}
              </button>
            ))}
          </div>
        </section>

        {/* ── Account ── */}
        <section>
          <h3 className="text-sm font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-3">
            Account
          </h3>
          <div className="rounded-xl border border-[var(--color-border)] overflow-hidden">
            <div className="px-4 py-3 text-sm border-b border-[var(--color-border)]">
              <div className="flex items-center justify-between">
                <span>Status</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 font-medium">
                  Local Mode
                </span>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                Your diary is saved locally. Sign up to sync across devices.
              </p>
            </div>
            <button className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-[var(--color-surface-hover)] transition-colors border-b border-[var(--color-border)]">
              <span>Sign up / Log in</span>
              <ChevronRight size={16} className="text-[var(--color-text-secondary)]" />
            </button>
            <button
              onClick={handleExportJson}
              className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-[var(--color-surface-hover)] transition-colors border-b border-[var(--color-border)]"
            >
              <span>{exported ? 'Exported JSON!' : 'Export Data (JSON)'}</span>
              {exported ? (
                <Check size={16} className="text-[var(--color-success)]" />
              ) : (
                <ChevronRight size={16} className="text-[var(--color-text-secondary)]" />
              )}
            </button>
            <button className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-[var(--color-surface-hover)] transition-colors">
              <span>Reminders</span>
              <ChevronRight size={16} className="text-[var(--color-text-secondary)]" />
            </button>
          </div>
        </section>

        {/* ── Danger Zone ── */}
        <section>
          <h3 className="text-sm font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-3">
            Danger Zone
          </h3>
          <div className="rounded-xl border border-red-200 dark:border-red-900 overflow-hidden">
            <button
              onClick={handleDeleteAll}
              className="w-full flex items-center justify-between px-4 py-3 text-sm text-[var(--color-danger)] hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
            >
              <span>
                {confirmDelete
                  ? 'Click again to permanently delete all local data'
                  : 'Delete All Data'}
              </span>
              <ChevronRight size={16} />
            </button>
          </div>
        </section>

        {/* ── About ── */}
        <section className="text-center pb-8">
          <p className="text-xs text-[var(--color-text-secondary)]">
            EveryDay Diary v0.1.0
          </p>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1">
            Your thoughts, every day.
          </p>
        </section>
      </div>
    </div>
  )
}
