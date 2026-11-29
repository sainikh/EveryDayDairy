import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { Check, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import DiaryEditor from '@/components/Editor/DiaryEditor'
import TemplatePicker from '@/components/Templates/TemplatePicker'
import { useEntriesStore, useTemplatesStore } from '@/stores'

export default function TodayPage() {
  const { date: dateParam } = useParams<{ date: string }>()
  const [currentDate, setCurrentDate] = useState(() => {
    return dateParam || new Date().toLocaleDateString('en-CA')
  })
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [showTemplatePicker, setShowTemplatePicker] = useState(false)

  const { currentEntry, loadEntryForDate, saveEntry } = useEntriesStore()
  const { templates } = useTemplatesStore()

  // Load entry for the current date
  useEffect(() => {
    loadEntryForDate(currentDate)
  }, [currentDate, loadEntryForDate])

  // Show template picker for new empty entries
  useEffect(() => {
    if (currentEntry && !currentEntry.content && !currentEntry.contentText) {
      setShowTemplatePicker(true)
    } else {
      setShowTemplatePicker(false)
    }
  }, [currentEntry?.id]) // only when entry id changes

  const handleEditorUpdate = useCallback(
    (json: object, text: string) => {
      if (!currentEntry) return
      setSaveStatus('saving')
      saveEntry({
        ...currentEntry,
        content: json,
        contentText: text,
      }).then(() => {
        setSaveStatus('saved')
        setTimeout(() => setSaveStatus('idle'), 2000)
      })
    },
    [currentEntry, saveEntry],
  )

  const handleTemplateSelect = useCallback(
    (template: { content: object }) => {
      if (!currentEntry) return
      setShowTemplatePicker(false)
      setSaveStatus('saving')
      saveEntry({
        ...currentEntry,
        content: template.content,
        contentText: '',
        templateId: (template as { id?: string }).id || null,
      }).then(() => {
        setSaveStatus('saved')
        setTimeout(() => setSaveStatus('idle'), 2000)
      })
    },
    [currentEntry, saveEntry],
  )

  const goToDate = (offset: number) => {
    const d = new Date(currentDate + 'T12:00:00')
    d.setDate(d.getDate() + offset)
    setCurrentDate(d.toLocaleDateString('en-CA'))
  }

  const isToday = currentDate === new Date().toLocaleDateString('en-CA')
  const displayDate = format(new Date(currentDate + 'T12:00:00'), 'EEEE, MMMM d, yyyy')

  return (
    <div className="flex flex-col h-full">
      {/* ── Date Header ── */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] flex-shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={() => goToDate(-1)}
            className="p-2 rounded-lg hover:bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)] transition-colors"
            title="Previous day"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="text-center">
            <h2 className="text-sm font-semibold text-[var(--color-text)]">
              {isToday ? 'Today' : format(new Date(currentDate + 'T12:00:00'), 'EEEE')}
            </h2>
            <p className="text-xs text-[var(--color-text-secondary)]">{displayDate}</p>
          </div>
          <button
            onClick={() => goToDate(1)}
            className="p-2 rounded-lg hover:bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)] transition-colors"
            title="Next day"
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="flex items-center gap-3">
          {/* Save status */}
          <div className="flex items-center gap-1 text-xs">
            {saveStatus === 'saving' && (
              <>
                <Loader2 size={14} className="animate-spin text-[var(--color-text-secondary)]" />
                <span className="text-[var(--color-text-secondary)]">Saving…</span>
              </>
            )}
            {saveStatus === 'saved' && (
              <>
                <Check size={14} className="text-[var(--color-success)]" />
                <span className="text-[var(--color-success)]">Saved</span>
              </>
            )}
          </div>

          {/* Today button */}
          {!isToday && (
            <button
              onClick={() => setCurrentDate(new Date().toLocaleDateString('en-CA'))}
              className="px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--color-primary)] text-white hover:opacity-90 transition-opacity"
            >
              Today
            </button>
          )}
        </div>
      </header>

      {/* ── Template Picker or Editor ── */}
      {showTemplatePicker ? (
        <TemplatePicker
          templates={templates}
          onSelect={handleTemplateSelect}
          onBlank={() => setShowTemplatePicker(false)}
        />
      ) : (
        currentEntry && (
          <DiaryEditor
            key={currentEntry.id}
            content={currentEntry.content}
            onUpdate={handleEditorUpdate}
          />
        )
      )}
    </div>
  )
}
