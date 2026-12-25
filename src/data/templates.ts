import type { DiaryTemplate } from '@/domain/template'
import { v4 as uuidv4 } from 'uuid'

// ── Helper to build TipTap JSON doc ──

function doc(...nodes: object[]) {
  return { type: 'doc', content: nodes }
}

function heading(level: number, text: string) {
  return {
    type: 'heading',
    attrs: { level },
    content: [{ type: 'text', text }],
  }
}

function paragraph(text = '') {
  if (!text) return { type: 'paragraph' }
  return { type: 'paragraph', content: [{ type: 'text', text }] }
}

function bulletList(...items: string[]) {
  return {
    type: 'bulletList',
    content: items.map((item) => ({
      type: 'listItem',
      content: [paragraph(item)],
    })),
  }
}

function taskList(...items: Array<{ text: string; checked?: boolean }>) {
  return {
    type: 'taskList',
    content: items.map((item) => ({
      type: 'taskItem',
      attrs: { checked: item.checked ?? false },
      content: [paragraph(item.text)],
    })),
  }
}

function table(headers: string[], rows: string[][]) {
  const headerRow = {
    type: 'tableRow',
    content: headers.map((h) => ({
      type: 'tableHeader',
      attrs: { colspan: 1, rowspan: 1 },
      content: [paragraph(h)],
    })),
  }

  const dataRows = rows.map((row) => ({
    type: 'tableRow',
    content: row.map((cell) => ({
      type: 'tableCell',
      attrs: { colspan: 1, rowspan: 1 },
      content: [paragraph(cell)],
    })),
  }))

  return {
    type: 'table',
    content: [headerRow, ...dataRows],
  }
}

function hr() {
  return { type: 'horizontalRule' }
}

// ── Built-in Templates ──

const now = new Date().toISOString()

export const builtInTemplates: DiaryTemplate[] = [
  {
    id: 'tpl-daily-log',
    ownerId: null,
    name: 'Daily Log',
    description: 'A simple daily log to capture your day',
    icon: 'book-open',
    visibility: 'built-in',
    createdAt: now,
    updatedAt: now,
    content: doc(
      heading(1, '📅 Daily Log'),
      paragraph(''),
      heading(2, 'Morning'),
      paragraph('How am I feeling today?'),
      paragraph(''),
      heading(2, 'Highlights'),
      bulletList('', '', ''),
      paragraph(''),
      heading(2, 'Evening Reflection'),
      paragraph('What went well? What would I do differently?'),
    ),
  },
  {
    id: 'tpl-gratitude',
    ownerId: null,
    name: 'Gratitude Journal',
    description: 'Focus on three things you are grateful for',
    icon: 'heart',
    visibility: 'built-in',
    createdAt: now,
    updatedAt: now,
    content: doc(
      heading(1, '🙏 Gratitude'),
      paragraph(''),
      heading(2, 'Three things I am grateful for today'),
      bulletList('', '', ''),
      paragraph(''),
      heading(2, 'Something that made me smile'),
      paragraph(''),
      paragraph(''),
      heading(2, 'Someone I appreciate'),
      paragraph(''),
    ),
  },
  {
    id: 'tpl-study-log',
    ownerId: null,
    name: 'Study Log',
    description: 'Track your learning sessions with a table',
    icon: 'graduation-cap',
    visibility: 'built-in',
    createdAt: now,
    updatedAt: now,
    content: doc(
      heading(1, '📚 Study Log'),
      paragraph(''),
      table(
        ['Subject', 'Topic', 'Duration', 'Notes'],
        [
          ['', '', '', ''],
          ['', '', '', ''],
          ['', '', '', ''],
        ],
      ),
      paragraph(''),
      heading(2, 'Key Takeaways'),
      bulletList('', ''),
      paragraph(''),
      heading(2, 'Questions to Revisit'),
      bulletList(''),
    ),
  },
  {
    id: 'tpl-workout-log',
    ownerId: null,
    name: 'Workout Log',
    description: 'Log your exercises, sets and reps',
    icon: 'dumbbell',
    visibility: 'built-in',
    createdAt: now,
    updatedAt: now,
    content: doc(
      heading(1, '💪 Workout Log'),
      paragraph(''),
      table(
        ['Exercise', 'Sets', 'Reps', 'Weight', 'Notes'],
        [
          ['', '', '', '', ''],
          ['', '', '', '', ''],
          ['', '', '', '', ''],
          ['', '', '', '', ''],
        ],
      ),
      paragraph(''),
      heading(2, 'How I felt'),
      paragraph(''),
    ),
  },
  {
    id: 'tpl-meeting-notes',
    ownerId: null,
    name: 'Meeting Notes',
    description: 'Capture meeting discussions and action items',
    icon: 'users',
    visibility: 'built-in',
    createdAt: now,
    updatedAt: now,
    content: doc(
      heading(1, '📋 Meeting Notes'),
      paragraph(''),
      heading(2, 'Attendees'),
      paragraph(''),
      paragraph(''),
      heading(2, 'Agenda'),
      bulletList('', ''),
      paragraph(''),
      heading(2, 'Discussion'),
      paragraph(''),
      paragraph(''),
      heading(2, 'Action Items'),
      taskList(
        { text: '' },
        { text: '' },
        { text: '' },
      ),
      paragraph(''),
      heading(2, 'Next Meeting'),
      paragraph(''),
    ),
  },
  {
    id: 'tpl-weekly-review',
    ownerId: null,
    name: 'Weekly Review',
    description: 'Reflect on your week and plan the next one',
    icon: 'calendar-check',
    visibility: 'built-in',
    createdAt: now,
    updatedAt: now,
    content: doc(
      heading(1, '📆 Weekly Review'),
      paragraph(''),
      heading(2, 'Wins This Week'),
      bulletList('', '', ''),
      paragraph(''),
      heading(2, 'Challenges'),
      bulletList('', ''),
      paragraph(''),
      heading(2, 'Lessons Learned'),
      paragraph(''),
      paragraph(''),
      hr(),
      heading(2, 'Next Week — Top 3 Priorities'),
      taskList(
        { text: '' },
        { text: '' },
        { text: '' },
      ),
    ),
  },
  {
    id: 'tpl-expense-log',
    ownerId: null,
    name: 'Expense Log',
    description: 'Track your daily spending in a table',
    icon: 'wallet',
    visibility: 'built-in',
    createdAt: now,
    updatedAt: now,
    content: doc(
      heading(1, '💰 Expense Log'),
      paragraph(''),
      table(
        ['Item', 'Category', 'Amount', 'Payment Method', 'Notes'],
        [
          ['', '', '', '', ''],
          ['', '', '', '', ''],
          ['', '', '', '', ''],
        ],
      ),
      paragraph(''),
      heading(2, 'Total'),
      paragraph(''),
      paragraph(''),
      heading(2, 'Reflection'),
      paragraph('Any unnecessary spending? What could I cut?'),
    ),
  },
]

export function getBuiltInTemplate(id: string): DiaryTemplate | undefined {
  return builtInTemplates.find((t) => t.id === id)
}

export function createUserTemplate(
  name: string,
  description: string,
  content: object,
): DiaryTemplate {
  return {
    id: uuidv4(),
    ownerId: 'local',
    name,
    description,
    icon: 'file-text',
    visibility: 'private',
    content,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}
