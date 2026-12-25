import { useEffect } from 'react'
import { useTemplatesStore } from '@/stores'
import {
  BookOpen,
  Heart,
  GraduationCap,
  Dumbbell,
  Users,
  CalendarCheck,
  Wallet,
  FileText,
  Trash2,
} from 'lucide-react'
import type { DiaryTemplate } from '@/domain/template'

const iconMap: Record<string, typeof BookOpen> = {
  'book-open': BookOpen,
  heart: Heart,
  'graduation-cap': GraduationCap,
  dumbbell: Dumbbell,
  users: Users,
  'calendar-check': CalendarCheck,
  wallet: Wallet,
  'file-text': FileText,
}

export default function TemplatesPage() {
  const { templates, loadTemplates, deleteTemplate } = useTemplatesStore()

  useEffect(() => {
    loadTemplates()
  }, [loadTemplates])

  const builtIn = templates.filter((t) => t.visibility === 'built-in')
  const custom = templates.filter((t) => t.visibility !== 'built-in')

  return (
    <div className="flex flex-col h-full overflow-y-auto">
      <header className="px-4 py-4 border-b border-[var(--color-border)]">
        <h2 className="font-display text-2xl font-semibold text-[var(--color-text)]">Templates</h2>
        <p className="text-sm text-[var(--color-text-secondary)] mt-1">
          Start each day with a template that fits your style
        </p>
      </header>

      <div className="p-4 max-w-3xl mx-auto w-full">
        {/* ── Built-in Templates ── */}
        <section className="mb-8">
          <h3 className="text-sm font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-3">
            Built-in
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {builtIn.map((template) => (
              <TemplateCard key={template.id} template={template} />
            ))}
          </div>
        </section>

        {/* ── Custom Templates ── */}
        <section>
          <h3 className="text-sm font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-3">
            My Templates
          </h3>
          {custom.length === 0 ? (
            <div className="text-center py-8 border-2 border-dashed border-[var(--color-border)] rounded-xl">
              <FileText size={32} className="mx-auto text-[var(--color-border)] mb-2" />
              <p className="text-sm text-[var(--color-text-secondary)]">
                No custom templates yet
              </p>
              <p className="text-xs text-[var(--color-text-secondary)] mt-1">
                Save any entry as a template to reuse it
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {custom.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  onDelete={() => deleteTemplate(template.id)}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function TemplateCard({
  template,
  onDelete,
}: {
  template: DiaryTemplate
  onDelete?: () => void
}) {
  const Icon = iconMap[template.icon] || FileText

  return (
    <div className="p-4 rounded-xl border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] transition-colors group">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-[var(--color-primary-bg)] text-[var(--color-primary)] flex-shrink-0">
          <Icon size={20} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold truncate">{template.name}</h4>
            {onDelete && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onDelete()
                }}
                className="opacity-0 group-hover:opacity-100 p-1 rounded text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)] transition-all"
                title="Delete template"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
          <p className="text-xs text-[var(--color-text-secondary)] mt-1 line-clamp-2">
            {template.description}
          </p>
        </div>
      </div>
    </div>
  )
}
