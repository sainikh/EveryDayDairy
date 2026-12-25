import { useState } from 'react'
import { useTheme } from '@/contexts/ThemeContext'
import { settingsService } from '@/services/settingsService'
import { getAuthUserMeta } from '@/services/authService'
import { useEntriesStore, useTemplatesStore } from '@/stores'
import { useAuthStore } from '@/stores/authStore'
import { Sun, Moon, Monitor, ChevronRight, Check, LogOut, LogIn } from 'lucide-react'

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const loadEntries = useEntriesStore((s) => s.loadEntries)
  const loadTemplates = useTemplatesStore((s) => s.loadTemplates)
  const user = useAuthStore((s) => s.user)
  const getActiveUserId = useAuthStore((s) => s.getActiveUserId)
  const signOut = useAuthStore((s) => s.signOut)
  const exitLocalMode = useAuthStore((s) => s.exitLocalMode)

  const [exported, setExported] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const userMeta = user ? getAuthUserMeta(user) : null

  const handleExportJson = async () => {
    const userId = getActiveUserId()
    const blob = await settingsService.createExportBlob(userId)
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
    const userId = getActiveUserId()
    await settingsService.clearUserData(userId)
    await loadEntries()
    await loadTemplates()
    setConfirmDelete(false)
  }

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <header className="px-4 py-4 border-b border-[var(--color-border)]">
        <h2 className="font-display text-2xl font-semibold text-[var(--color-text)]">Settings</h2>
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
              <div className="flex items-center justify-between gap-3">
                {userMeta ? (
                  <div className="flex items-center gap-3 min-w-0">
                    {userMeta.avatarUrl ? (
                      <img
                        src={userMeta.avatarUrl}
                        alt={userMeta.displayName}
                        className="w-9 h-9 rounded-full object-cover flex-shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[var(--color-primary-bg)] text-[var(--color-primary)] flex items-center justify-center text-sm font-bold flex-shrink-0">
                        {userMeta.displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-medium truncate">{userMeta.displayName}</p>
                      <p className="text-xs text-[var(--color-text-secondary)] truncate">
                        {userMeta.email}
                      </p>
                    </div>
                  </div>
                ) : (
                  <span>Status</span>
                )}

                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${
                    userMeta
                      ? 'bg-[var(--color-primary-bg)] text-[var(--color-primary)]'
                      : 'bg-[var(--color-success-bg)] text-[var(--color-success)]'
                  }`}
                >
                  {userMeta ? 'Cloud Synced' : 'Local Mode'}
                </span>
              </div>
              {!userMeta && (
                <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                  Your diary is saved locally. Sign in with Google to sync across devices.
                </p>
              )}
            </div>

            {userMeta ? (
              <button
                onClick={() => void signOut()}
                className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-[var(--color-surface-hover)] transition-colors border-b border-[var(--color-border)]"
              >
                <span className="flex items-center gap-2">
                  <LogOut size={16} />
                  Sign out
                </span>
                <ChevronRight size={16} className="text-[var(--color-text-secondary)]" />
              </button>
            ) : (
              <button
                onClick={exitLocalMode}
                className="w-full flex items-center justify-between px-4 py-3 text-sm text-[var(--color-primary)] font-medium hover:bg-[var(--color-surface-hover)] transition-colors border-b border-[var(--color-border)]"
              >
                <span className="flex items-center gap-2">
                  <LogIn size={16} />
                  Sign in with Google / Account
                </span>
                <ChevronRight size={16} />
              </button>
            )}

            <button
              onClick={handleExportJson}
              className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-[var(--color-surface-hover)] transition-colors"
            >
              <span>{exported ? 'Exported JSON!' : 'Export Data (JSON)'}</span>
              {exported ? (
                <Check size={16} className="text-[var(--color-success)]" />
              ) : (
                <ChevronRight size={16} className="text-[var(--color-text-secondary)]" />
              )}
            </button>
          </div>
        </section>

        {/* ── Danger Zone ── */}
        <section>
          <h3 className="text-sm font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-3">
            Danger Zone
          </h3>
          <div className="rounded-xl border border-[var(--color-danger)]/40 overflow-hidden">
            <button
              onClick={handleDeleteAll}
              className="w-full flex items-center justify-between px-4 py-3 text-sm text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)] transition-colors"
            >
              <span>
                {confirmDelete
                  ? 'Click again to permanently delete all your data'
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
