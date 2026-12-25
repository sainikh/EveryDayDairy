import { Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import Layout from './components/Layout/Layout'
import AuthScreen from './components/Auth/AuthScreen'
import TodayPage from './pages/TodayPage'
import TimelinePage from './pages/TimelinePage'
import SearchPage from './pages/SearchPage'
import TemplatesPage from './pages/TemplatesPage'
import SettingsPage from './pages/SettingsPage'
import { useEntriesStore, useTemplatesStore } from './stores'
import { useAuthStore } from './stores/authStore'

export default function App() {
  const initializeAuth = useAuthStore((s) => s.initialize)
  const initialized = useAuthStore((s) => s.initialized)
  const user = useAuthStore((s) => s.user)
  const localModeChosen = useAuthStore((s) => s.localModeChosen)

  const loadTemplates = useTemplatesStore((s) => s.loadTemplates)
  const resetEntries = useEntriesStore((s) => s.resetStore)

  useEffect(() => {
    const unsubscribe = initializeAuth()
    return unsubscribe
  }, [initializeAuth])

  const canEnterApp = Boolean(user || localModeChosen)

  useEffect(() => {
    if (!initialized) return
    if (canEnterApp) {
      void loadTemplates()
    } else {
      resetEntries()
    }
  }, [initialized, canEnterApp, user?.id, loadTemplates, resetEntries])

  if (!initialized) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-[var(--color-bg)]">
        <Loader2 size={28} className="animate-spin text-[var(--color-primary)]" />
      </div>
    )
  }

  if (!canEnterApp) {
    return <AuthScreen />
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<TodayPage />} />
        <Route path="/timeline" element={<TimelinePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/entry/:date" element={<TodayPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
