import { Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import Layout from './components/Layout/Layout'
import TodayPage from './pages/TodayPage'
import TimelinePage from './pages/TimelinePage'
import SearchPage from './pages/SearchPage'
import TemplatesPage from './pages/TemplatesPage'
import SettingsPage from './pages/SettingsPage'
import { useEntriesStore, useTemplatesStore } from './stores'

export default function App() {
  const loadEntries = useEntriesStore((s) => s.loadEntries)
  const loadTemplates = useTemplatesStore((s) => s.loadTemplates)

  useEffect(() => {
    loadEntries()
    loadTemplates()
  }, [loadEntries, loadTemplates])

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
