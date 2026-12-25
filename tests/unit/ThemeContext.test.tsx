import { beforeEach, describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext'

function ThemeProbe() {
  const { theme, resolved, setTheme } = useTheme()
  return <div><span>{theme}</span><span>{resolved}</span><button onClick={() => setTheme('dark')}>Set dark</button><button onClick={() => setTheme('light')}>Set light</button></div>
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.classList.remove('dark')
  })

  it('defaults to the warm dark theme and persists explicit preference changes', () => {
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>)
    expect(screen.getAllByText('dark')).toHaveLength(2)
    expect(localStorage.getItem('diary-theme')).toBe('dark')
    expect(document.documentElement).toHaveClass('dark')
    act(() => screen.getByRole('button', { name: 'Set light' }).click())
    expect(localStorage.getItem('diary-theme')).toBe('light')
    expect(document.documentElement).not.toHaveClass('dark')
    act(() => screen.getByRole('button', { name: 'Set dark' }).click())
    expect(localStorage.getItem('diary-theme')).toBe('dark')
    expect(document.documentElement).toHaveClass('dark')
  })

  it('reads a saved theme and can resolve explicit light', () => {
    localStorage.setItem('diary-theme', 'dark')
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>)
    expect(screen.getAllByText('dark')).toHaveLength(2)
    expect(document.documentElement).toHaveClass('dark')
    act(() => screen.getByRole('button', { name: 'Set light' }).click())
    expect(document.documentElement).not.toHaveClass('dark')
    expect(localStorage.getItem('diary-theme')).toBe('light')
  })
})
