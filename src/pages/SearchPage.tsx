import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import { Search, FileText, X } from 'lucide-react'
import { useEntriesStore } from '@/stores'
import type { DiaryEntry } from '@/domain/entry'

export default function SearchPage() {
  const navigate = useNavigate()
  const { searchEntries } = useEntriesStore()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<DiaryEntry[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [searching, setSearching] = useState(false)

  const handleSearch = useCallback(
    async (q: string) => {
      setQuery(q)
      if (q.trim().length < 2) {
        setResults([])
        setHasSearched(false)
        return
      }
      setSearching(true)
      setHasSearched(true)
      const found = await searchEntries(q.trim())
      setResults(found)
      setSearching(false)
    },
    [searchEntries],
  )

  return (
    <div className="flex flex-col h-full">
      {/* ── Search Bar ── */}
      <header className="px-4 py-4 border-b border-[var(--color-border)]">
        <div className="relative max-w-xl mx-auto">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)]"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder="Search your diary…"
            autoFocus
            className="w-full pl-10 pr-10 py-3 rounded-xl border border-[var(--color-border)]
              bg-[var(--color-bg)] text-[var(--color-text)]
              placeholder:text-[var(--color-text-secondary)]
              focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:border-transparent
              text-sm"
          />
          {query && (
            <button
              onClick={() => handleSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </header>

      {/* ── Results ── */}
      <div className="flex-1 overflow-y-auto p-4">
        {searching && (
          <p className="text-center text-sm text-[var(--color-text-secondary)] py-8">
            Searching…
          </p>
        )}

        {!searching && hasSearched && results.length === 0 && (
          <div className="text-center py-12">
            <Search size={40} className="mx-auto text-[var(--color-border)] mb-3" />
            <p className="text-sm text-[var(--color-text-secondary)]">
              No entries found for "{query}"
            </p>
          </div>
        )}

        {!searching && !hasSearched && (
          <div className="text-center py-12">
            <Search size={40} className="mx-auto text-[var(--color-border)] mb-3" />
            <p className="text-sm text-[var(--color-text-secondary)]">
              Search across all your diary entries
            </p>
            <p className="text-xs text-[var(--color-text-secondary)] mt-1">
              Type at least 2 characters to search
            </p>
          </div>
        )}

        <div className="space-y-2 max-w-xl mx-auto">
          {results.map((entry) => {
            // Highlight the matching text
            const idx = entry.contentText
              .toLowerCase()
              .indexOf(query.toLowerCase())
            const snippet =
              idx >= 0
                ? '…' +
                  entry.contentText.slice(
                    Math.max(0, idx - 40),
                    Math.min(entry.contentText.length, idx + 80),
                  ) +
                  '…'
                : entry.contentText.slice(0, 120) + '…'

            return (
              <button
                key={entry.id}
                onClick={() => navigate(`/entry/${entry.entryDate}`)}
                className="w-full text-left p-4 rounded-lg border border-[var(--color-border)]
                  hover:bg-[var(--color-surface-hover)] transition-colors"
              >
                <div className="flex items-start gap-3">
                  <FileText
                    size={16}
                    className="text-[var(--color-primary)] mt-0.5 flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium truncate">
                        {entry.title ||
                          format(
                            new Date(entry.entryDate + 'T12:00:00'),
                            'EEEE, MMMM d',
                          )}
                      </p>
                      <span className="text-xs text-[var(--color-text-secondary)] whitespace-nowrap">
                        {format(
                          new Date(entry.entryDate + 'T12:00:00'),
                          'MMM d, yyyy',
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-text-secondary)] mt-1 line-clamp-2">
                      {snippet}
                    </p>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
