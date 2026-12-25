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
  Sparkles,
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

const templateColors = [
  { paper: '#e5effb', ink: '#315f98', edge: '#bfd0e7' },
  { paper: '#fae6e9', ink: '#a84f67', edge: '#e6bdc6' },
  { paper: '#e6f1e5', ink: '#4f7651', edge: '#bfd5bc' },
  { paper: '#fff0cf', ink: '#946521', edge: '#e8d09a' },
  { paper: '#eee8f8', ink: '#6f5a99', edge: '#d0c4e5' },
  { paper: '#f9e8d8', ink: '#a15f3f', edge: '#e4c4a8' },
]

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
      <div className="journal-spread max-w-5xl mx-auto">
        <div className="journal-coils" aria-hidden="true">
          {Array.from({ length: 9 }, (_, index) => <span key={index} />)}
        </div>
        <section className="journal-page journal-left-page">
          <div className="journal-kicker">A NOTE TO SELF</div>
          <h2 className="journal-handwriting">Every day leaves a story.</h2>
          <div className="journal-rule" />
          <p className="journal-copy">
            Start with one little moment, one thought, or one thing you want to remember.
          </p>
          <div className="journal-sticky-note">
            <Sparkles size={18} />
            <span>There is no perfect way to begin.</span>
            <Heart size={16} />
          </div>
          <div className="journal-bottom-note">collect moments, not things</div>
        </section>

        <section className="journal-page journal-right-page">
          <div className="journal-kicker">TODAY'S PAGE</div>
          <h2 className="font-display text-2xl font-semibold mb-1">Choose how to begin</h2>
          <p className="text-sm text-[var(--color-text-secondary)] mb-5">
            Pick a page that fits the story you want to tell.
          </p>

          <button onClick={onBlank} className="journal-blank-choice group">
            <span className="journal-choice-icon"><PenLine size={20} /></span>
            <span className="min-w-0 text-left">
              <span className="block text-sm font-semibold">Blank page</span>
              <span className="block text-xs opacity-75">Write freely, your way</span>
            </span>
          </button>

          <div className="journal-template-list">
            {templates.map((template, index) => {
              const Icon = iconMap[template.icon] || FileText
              const color = templateColors[index % templateColors.length]
              return (
                <button
                  key={template.id}
                  onClick={() => onSelect(template)}
                  className="journal-template-card group"
                  style={{ backgroundColor: color.paper, borderColor: color.edge, color: color.ink }}
                >
                  <span className="journal-choice-icon" style={{ backgroundColor: `${color.ink}18`, color: color.ink }}>
                    <Icon size={19} />
                  </span>
                  <span className="min-w-0 text-left">
                    <span className="block text-sm font-semibold truncate">{template.name}</span>
                    <span className="block text-xs opacity-75 line-clamp-2 mt-0.5">{template.description}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </div>
  )
}
