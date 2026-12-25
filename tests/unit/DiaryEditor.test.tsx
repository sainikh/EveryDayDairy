import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, act } from '@testing-library/react'

const editorState = vi.hoisted(() => ({
  options: null as Record<string, unknown> | null,
  active: false,
  setContent: vi.fn(), clearContent: vi.fn(),
  action: vi.fn(),
  editor: null as Record<string, unknown> | null,
}))

vi.mock('@tiptap/react', async () => {
  const React = await import('react')
  return {
    useEditor: (options: Record<string, unknown>) => { editorState.options = options; return editorState.editor },
    EditorContent: () => React.createElement('div', { 'data-testid': 'editor-content' }),
  }
})

import DiaryEditor from '@/components/Editor/DiaryEditor'

function chain() {
  const value: Record<string, unknown> = {}
  for (const method of ['focus', 'toggleHeading', 'toggleBold', 'toggleItalic', 'toggleUnderline', 'toggleStrike',
    'toggleHighlight', 'toggleBulletList', 'toggleOrderedList', 'toggleTaskList', 'toggleBlockquote',
    'toggleCodeBlock', 'setHorizontalRule', 'insertTable', 'addColumnAfter', 'addRowAfter',
    'deleteColumn', 'deleteRow', 'deleteTable']) value[method] = vi.fn(() => value)
  value.run = vi.fn(() => { editorState.action() })
  return value
}

describe('DiaryEditor', () => {
  beforeEach(() => {
    editorState.active = false
    editorState.options = null
    editorState.setContent.mockReset()
    editorState.clearContent.mockReset()
    editorState.action.mockReset()
    editorState.editor = {
      isActive: vi.fn(() => editorState.active),
      chain,
      commands: { setContent: editorState.setContent, clearContent: editorState.clearContent },
      getJSON: vi.fn(() => ({ type: 'doc', content: [] })),
      getText: vi.fn(() => 'updated text'),
    }
  })

  it('renders a rich text toolbar and sends toolbar actions to the editor', () => {
    render(<DiaryEditor content={null} onUpdate={vi.fn()} autoFocus={false} />)
    expect(screen.getByTestId('editor-content')).toBeInTheDocument()
    expect(screen.getByTitle('Heading 1')).toBeInTheDocument()
    for (const label of ['Bold', 'Italic', 'Underline', 'Strikethrough', 'Highlight', 'Bullet List', 'Numbered List', 'Checklist', 'Quote', 'Code Block', 'Divider', 'Insert Table']) {
      fireEvent.click(screen.getByTitle(label))
    }
    expect(editorState.action).toHaveBeenCalledTimes(12)
    const options = editorState.options as { autofocus: boolean; content?: object }
    expect(options.autofocus).toBe(false)
    expect(options.content).toBeUndefined()
  })

  it('debounces editor changes and returns JSON plus plain text', async () => {
    vi.useFakeTimers()
    const onUpdate = vi.fn()
    render(<DiaryEditor content={null} onUpdate={onUpdate} />)
    const options = editorState.options as { onUpdate: (value: { editor: { getJSON: () => object; getText: () => string } }) => void }
    act(() => options.onUpdate({ editor: editorState.editor as never }))
    expect(onUpdate).not.toHaveBeenCalled()
    await act(async () => { vi.advanceTimersByTime(500) })
    expect(onUpdate).toHaveBeenCalledWith({ type: 'doc', content: [] }, 'updated text')
    vi.useRealTimers()
  })

  it('updates changed content and clears when content becomes empty', () => {
    const initial = { type: 'doc', content: [{ type: 'paragraph' }] }
    const { rerender } = render(<DiaryEditor content={initial} onUpdate={vi.fn()} />)
    const changed = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'changed' }] }] }
    rerender(<DiaryEditor content={changed} onUpdate={vi.fn()} />)
    expect(editorState.setContent).toHaveBeenCalledWith(changed)
    rerender(<DiaryEditor content={null} onUpdate={vi.fn()} />)
    expect(editorState.clearContent).toHaveBeenCalled()
  })

  it('shows table actions while editing a table', () => {
    editorState.active = true
    render(<DiaryEditor content={{ type: 'doc' }} onUpdate={vi.fn()} />)
    for (const label of ['Add Column', 'Add Row', 'Delete Column', 'Delete Row', 'Delete Table']) {
      fireEvent.click(screen.getByTitle(label))
    }
    expect(editorState.action).toHaveBeenCalledTimes(5)
  })
})
