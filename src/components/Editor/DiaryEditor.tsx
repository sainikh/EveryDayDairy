import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Table from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import Underline from '@tiptap/extension-underline'
import Highlight from '@tiptap/extension-highlight'
import TextStyle from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import { useCallback, useEffect, useRef } from 'react'

interface DiaryEditorProps {
  content: object | null
  onUpdate: (json: object, text: string) => void
  placeholder?: string
  autoFocus?: boolean
}

export default function DiaryEditor({
  content,
  onUpdate,
  placeholder = "What's on your mind today?",
  autoFocus = true,
}: DiaryEditorProps) {
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Placeholder.configure({ placeholder }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({
        resizable: true,
        HTMLAttributes: { class: 'diary-table' },
      }),
      TableRow,
      TableCell,
      TableHeader,
      Underline,
      Highlight.configure({ multicolor: true }),
      TextStyle,
      Color,
    ],
    content: content || undefined,
    autofocus: autoFocus ? 'end' : false,
    editorProps: {
      attributes: {
        class: 'tiptap',
      },
    },
    onUpdate: ({ editor }) => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        const json = editor.getJSON()
        const text = editor.getText()
        onUpdate(json, text)
      }, 500)
    },
  })

  // Update editor content when prop changes (e.g. switching dates)
  useEffect(() => {
    if (editor && content) {
      const currentJSON = JSON.stringify(editor.getJSON())
      const newJSON = JSON.stringify(content)
      if (currentJSON !== newJSON) {
        editor.commands.setContent(content)
      }
    } else if (editor && !content) {
      editor.commands.clearContent()
    }
  }, [editor, content])

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  if (!editor) return null

  return (
    <div className="paper-sheet m-3 flex flex-col flex-1 overflow-hidden rounded-xl">
      <EditorToolbar editor={editor} />
      <div className="editor-scroll-container">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}

// ── Toolbar ──

function EditorToolbar({ editor }: { editor: Editor }) {
  const btn = useCallback(
    (
      active: boolean,
      onClick: () => void,
      children: React.ReactNode,
      title: string,
    ) => (
      <button
        type="button"
        onClick={onClick}
        title={title}
        className={`
          p-2 rounded-md text-sm transition-colors
          ${
            active
              ? 'bg-[var(--color-primary-bg)] text-[var(--color-primary)]'
              : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]'
          }
        `}
      >
        {children}
      </button>
    ),
    [],
  )

  return (
    <div className="editor-toolbar flex items-center gap-0.5 px-3 py-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] overflow-x-auto flex-shrink-0">
      {/* Headings */}
      {btn(
        editor.isActive('heading', { level: 1 }),
        () => editor.chain().focus().toggleHeading({ level: 1 }).run(),
        <span className="font-bold text-base">H1</span>,
        'Heading 1',
      )}
      {btn(
        editor.isActive('heading', { level: 2 }),
        () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
        <span className="font-bold text-sm">H2</span>,
        'Heading 2',
      )}
      {btn(
        editor.isActive('heading', { level: 3 }),
        () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
        <span className="font-semibold text-sm">H3</span>,
        'Heading 3',
      )}

      <div className="w-px h-5 bg-[var(--color-border)] mx-1" />

      {/* Formatting */}
      {btn(
        editor.isActive('bold'),
        () => editor.chain().focus().toggleBold().run(),
        <span className="font-bold">B</span>,
        'Bold',
      )}
      {btn(
        editor.isActive('italic'),
        () => editor.chain().focus().toggleItalic().run(),
        <span className="italic">I</span>,
        'Italic',
      )}
      {btn(
        editor.isActive('underline'),
        () => editor.chain().focus().toggleUnderline().run(),
        <span className="underline">U</span>,
        'Underline',
      )}
      {btn(
        editor.isActive('strike'),
        () => editor.chain().focus().toggleStrike().run(),
        <span className="line-through">S</span>,
        'Strikethrough',
      )}
      {btn(
        editor.isActive('highlight'),
        () => editor.chain().focus().toggleHighlight().run(),
        <span className="editor-highlight-chip px-1 rounded">H</span>,
        'Highlight',
      )}

      <div className="w-px h-5 bg-[var(--color-border)] mx-1" />

      {/* Lists */}
      {btn(
        editor.isActive('bulletList'),
        () => editor.chain().focus().toggleBulletList().run(),
        '•',
        'Bullet List',
      )}
      {btn(
        editor.isActive('orderedList'),
        () => editor.chain().focus().toggleOrderedList().run(),
        '1.',
        'Numbered List',
      )}
      {btn(
        editor.isActive('taskList'),
        () => editor.chain().focus().toggleTaskList().run(),
        '☑',
        'Checklist',
      )}

      <div className="w-px h-5 bg-[var(--color-border)] mx-1" />

      {/* Block */}
      {btn(
        editor.isActive('blockquote'),
        () => editor.chain().focus().toggleBlockquote().run(),
        '❝',
        'Quote',
      )}
      {btn(
        editor.isActive('codeBlock'),
        () => editor.chain().focus().toggleCodeBlock().run(),
        '</>',
        'Code Block',
      )}
      {btn(
        false,
        () => editor.chain().focus().setHorizontalRule().run(),
        '—',
        'Divider',
      )}

      <div className="w-px h-5 bg-[var(--color-border)] mx-1" />

      {/* Table */}
      {btn(
        false,
        () =>
          editor
            .chain()
            .focus()
            .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
            .run(),
        '⊞',
        'Insert Table',
      )}

      {editor.isActive('table') && (
        <>
          {btn(
            false,
            () => editor.chain().focus().addColumnAfter().run(),
            '+Col',
            'Add Column',
          )}
          {btn(
            false,
            () => editor.chain().focus().addRowAfter().run(),
            '+Row',
            'Add Row',
          )}
          {btn(
            false,
            () => editor.chain().focus().deleteColumn().run(),
            '-Col',
            'Delete Column',
          )}
          {btn(
            false,
            () => editor.chain().focus().deleteRow().run(),
            '-Row',
            'Delete Row',
          )}
          {btn(
            false,
            () => editor.chain().focus().deleteTable().run(),
            '✕Tbl',
            'Delete Table',
          )}
        </>
      )}
    </div>
  )
}
