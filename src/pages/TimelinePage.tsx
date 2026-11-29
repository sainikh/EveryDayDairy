import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isToday, subMonths, addMonths } from 'date-fns'
import { ChevronLeft, ChevronRight, FileText } from 'lucide-react'
import { useEntriesStore } from '@/stores'

export default function TimelinePage() {
  const navigate = useNavigate()
  const { entries, loadEntries } = useEntriesStore()
  const [currentMonth, setCurrentMonth] = useState(new Date())

  useEffect(() => {
    loadEntries()
  }, [loadEntries])

  const monthStart = startOfMonth(currentMonth)
  const monthEnd = endOfMonth(currentMonth)
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd })

  // Pad to start on Sunday
  const startDay = monthStart.getDay()
  const paddedDays: Array<Date | null> = [
    ...Array(startDay).fill(null),
    ...days,
  ]

  // Dates that have entries
  const entryDates = new Set(entries.map((e) => e.entryDate))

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
        <h2 className="text-lg font-semibold">{monthLabel}</h2>
        <button
          onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
          className="p-2 rounded-lg hover:bg-[var(--color-surface-hover)] text-[var(--color-text-secondary)]"
        >
          <ChevronRight size={18} />
        </button>
      </header>

      {/* ── Calendar Grid ── */}
      <div className="p-4 flex-1 overflow-y-auto">
        <div className="grid grid-cols-7 gap-1 mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div
              key={d}
              className="text-center text-xs font-medium text-[var(--color-text-secondary)] py-1"
            >
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {paddedDays.map((day, i) => {
            if (!day) return <div key={`pad-${i}`} />
            const dateStr = format(day, 'yyyy-MM-dd')
            const hasEntry = entryDates.has(dateStr)
            const today = isToday(day)

            return (
              <button
                key={dateStr}
                onClick={() => navigate(`/entry/${dateStr}`)}
                className={`
                  aspect-square flex flex-col items-center justify-center rounded-lg
                  text-sm font-medium transition-all relative
                  ${today ? 'ring-2 ring-[var(--color-primary)] ring-offset-1' : ''}
                  ${hasEntry ? 'bg-[var(--color-primary-bg)] text-[var(--color-primary)]' : 'hover:bg-[var(--color-surface-hover)]'}
                `}
              >
                {format(day, 'd')}
                {hasEntry && (
                  <div className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />
                )}
              </button>
            )
          })}
        </div>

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
            {entries.filter((e) => {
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
