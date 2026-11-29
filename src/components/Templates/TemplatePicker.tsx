import {
  BookOpen,
  Heart,
  GraduationCap,
  Dumbbell,
  Users,
  CalendarCheck,
  Wallet,
  FileText,
  PenLine,
} from 'lucide-react'
import type { DiaryTemplate } from '@/types'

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

interface TemplatePickerProps {
  templates: DiaryTemplate[]
  onSelect: (template: DiaryTemplate) => void
  onBlank: () => void
}

export default function TemplatePicker({
  templates,
  onSelect,
  onBlank,
}: TemplatePickerProps) {
  return (
    <div className="flex-1 overflow-y-auto p-4 fade-in">
      <div className="max-w-lg mx-auto">
        <div className="text-center mb-6">
          <h2 className="text-lg font-semibold mb-1">Start your entry</h2>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Pick a template or start with a blank page
          </p>
        </div>

        {/* ── Blank Page ── */}
        <button
          onClick={onBlank}
          className="w-full p-4 rounded-xl border-2 border-dashed border-[var(--color-border)]
            hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-bg)]
            transition-all mb-4 group"
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-[var(--color-surface)] group-hover:bg-[var(--color-primary-bg)] text-[var(--color-text-secondary)] group-hover:text-[var(--color-primary)] transition-colors">
              <PenLine size={20} />
            </div>
            <div className="text-left">
              <h4 className="text-sm font-semibold">Blank Page</h4>
              <p className="text-xs text-[var(--color-text-secondary)]">
                Just start writing freely
              </p>
            </div>
          </div>
        </button>

        {/* ── Template Grid ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {templates.map((template) => {
            const Icon = iconMap[template.icon] || FileText
            return (
              <button
                key={template.id}
                onClick={() => onSelect(template)}
                className="p-4 rounded-xl border border-[var(--color-border)]
                  hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-bg)]
                  transition-all text-left group"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-[var(--color-primary-bg)] text-[var(--color-primary)] flex-shrink-0">
                    <Icon size={20} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-semibold truncate">
                      {template.name}
                    </h4>
                    <p className="text-xs text-[var(--color-text-secondary)] mt-1 line-clamp-2">
                      {template.description}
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
