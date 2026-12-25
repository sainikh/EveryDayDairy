import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isToday, subMonths, addMonths } from 'date-fns'
import { ChevronLeft, ChevronRight, FileText } from 'lucide-react'
import { useEntriesStore } from '@/stores'

const noteColors = [
  { paper: '#e5effb', ink: '#315f98', border: '#b9cce4' },
  { paper: '#fae6e9', ink: '#a84f67', border: '#e6bdc6' },
  { paper: '#e6f1e5', ink: '#4f7651', border: '#bfd5bc' },
  { paper: '#fff0cf', ink: '#946521', border: '#e8d09a' },
  { paper: '#eee8f8', ink: '#6f5a99', border: '#d0c4e5' },
  { paper: '#f9e8d8', ink: '#a15f3f', border: '#e4c4a8' },
]

export default function TimelinePage() {
  const navigate = useNavigate()
  const { entries, loading, loadEntriesForMonth } = useEntriesStore()
  const [currentMonth, setCurrentMonth] = useState(new Date())

  const monthStart = startOfMonth(currentMonth)
  const monthEnd = endOfMonth(currentMonth)
  const startDate = format(monthStart, 'yyyy-MM-dd')
  const endDate = format(monthEnd, 'yyyy-MM-dd')
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd })

  useEffect(() => {
    void loadEntriesForMonth(startDate, endDate)
  }, [loadEntriesForMonth, startDate, endDate])

  // Pad to start on Sunday
  const startDay = monthStart.getDay()
  const paddedDays: Array<Date | null> = [
    ...Array(startDay).fill(null),
    ...days,
  ]
  const calendarWeeks = Math.ceil(paddedDays.length / 7)

  const entriesByDate = new Map(entries.map((entry) => [entry.entryDate, entry]))

  const monthLabel = format(currentMonth, 'MMMM yyyy')

  return (
    <div className="flex flex-col h-full">
      {/* ── Month Header ── */}
      <header className="flex items-center justify-between px-4 py-4 border-b border-[var(--color-border)]">
        <button
          onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
          className="p-2 rounded-lg hover:bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)]"
        >
          <ChevronLeft size={18} />
        </button>
        <h2 className="font-display text-2xl font-semibold">{monthLabel}</h2>
        <button
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          className="p-2 rounded-lg hover:bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)]"
        >
          <ChevronRight size={18} />
        </button>
      </header>

      {/* ── Calendar Grid ── */}
      <div className="p-3 sm:p-4 flex-1 min-h-0 overflow-y-auto">
        <section className="calendar-board" aria-label={`${monthLabel} calendar`}>
          <div className="calendar-binding" aria-hidden="true">
            {Array.from({ length: 7 }, (_, index) => <span key={index} />)}
          </div>
          <div className="calendar-weekdays">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="text-center text-xs font-semibold py-1">{d}</div>
            ))}
          </div>
          <div
            className="timeline-calendar-days"
            style={{ gridTemplateRows: `repeat(${calendarWeeks}, minmax(0, 1fr))` }}
          >
            {paddedDays.map((day, i) => {
              if (!day) return <div key={`pad-${i}`} />
              const dateStr = format(day, 'yyyy-MM-dd')
              const entry = entriesByDate.get(dateStr)
              const today = isToday(day)
              const noteColor = noteColors[day.getDate() % noteColors.length]

              return (
                <button
                  key={dateStr}
                  onClick={() => navigate(`/entry/${dateStr}`)}
                  className={`
                    calendar-day min-w-0 rounded-lg border text-left transition-all
                    ${today ? 'calendar-day-today ring-2 ring-[var(--color-primary)] ring-offset-1 ring-offset-[var(--color-bg)]' : ''}
                  `}
                  style={entry ? { backgroundColor: noteColor.paper, borderColor: noteColor.border } : undefined}
                  aria-label={`${format(day, 'EEEE, MMMM d')}${entry ? `, entry: ${entry.title || entry.contentText.slice(0, 80)}` : ''}`}
                >
                  <span className="calendar-day-number" style={entry ? { color: noteColor.ink } : undefined}>
                    {format(day, 'd')}
                  </span>
                  {entry && (
                    <span className="calendar-entry-note" style={{ color: noteColor.ink }}>
                      {entry.title || entry.contentText || 'Diary entry'}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </section>

        {/* ── Recent Entries List ── */}
        <div className="mt-6">
          <h3 className="text-sm font-semibold text-[var(--color-text-secondary)] mb-3 uppercase tracking-wider">
            Recent Entries
          </h3>
          <div className="space-y-2">
            {entries
              .filter((e) => {
                const d = new Date(e.entryDate + 'T12:00:00')
                return isSameMonth(d, currentMonth)
              })
              .map((entry) => (
                <button
                  key={entry.id}
                  onClick={() => navigate(`/entry/${entry.entryDate}`)}
                  className="w-full text-left p-3 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <FileText size={16} className="text-[var(--color-primary)] flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {entry.title ||
                          format(
                            new Date(entry.entryDate + 'T12:00:00'),
                            'EEEE, MMMM d',
                          )}
                      </p>
                      <p className="text-xs text-[var(--color-text-secondary)] truncate mt-0.5">
                        {entry.contentText?.slice(0, 100) || 'Empty entry'}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            {loading ? (
              <p className="text-sm text-[var(--color-text-secondary)] text-center py-8">
                Loading entries…
              </p>
            ) : entries.filter((e) => {
              const d = new Date(e.entryDate + 'T12:00:00')
              return isSameMonth(d, currentMonth)
            }).length === 0 && (
              <p className="text-sm text-[var(--color-text-secondary)] text-center py-8">
                No entries this month yet
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
