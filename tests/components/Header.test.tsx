import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import Header from '@/components/Header'
import { API_COUNT } from '@/lib/api-catalog'

describe('Header', () => {
  beforeEach(() => {
    // Run rAF synchronously so AnimatedNumber settles immediately.
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(performance.now() + 2000)
      return 0
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders the title text', () => {
    render(<Header />)
    expect(screen.getByText('UNIFIED')).toBeInTheDocument()
    expect(screen.getByText('WORLD DATA')).toBeInTheDocument()
  })

  it('renders the LIVE badge', () => {
    render(<Header />)
    expect(screen.getByText('LIVE')).toBeInTheDocument()
  })

  it('renders the API count summary', () => {
    render(<Header />)
    expect(screen.getByText(`${API_COUNT}+ APIs · 15 tabs`)).toBeInTheDocument()
  })

  it('renders the globe emoji marker', () => {
    render(<Header />)
    expect(screen.getByText('🌍')).toBeInTheDocument()
  })

  it('shows live values after mount (effect runs)', () => {
    const { container } = render(<Header />)
    // After mount, the placeholder em-dash UTC block is replaced with " UTC".
    expect(container.textContent).toContain('UTC')
    // The mounted population block is a tabular-nums mono span (AnimatedNumber).
    expect(container.querySelector('.tabular-nums')).toBeTruthy()
  })

  it('cleans up the interval on unmount without crashing', () => {
    const clearSpy = vi.spyOn(window, 'clearInterval')
    const { unmount } = render(<Header />)
    act(() => {
      unmount()
    })
    expect(clearSpy).toHaveBeenCalled()
  })
})
