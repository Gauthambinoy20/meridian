import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useAmbientLight } from '@/hooks/useAmbientLight'

// Render the hook at a fixed clock hour and return its result + the CSS vars set on :root.
function renderAtHour(hour: number) {
  const base = new Date(2026, 5, 5, hour, 0, 0)
  vi.setSystemTime(base)
  return renderHook(() => useAmbientLight())
}

beforeEach(() => {
  vi.useFakeTimers()
  document.documentElement.removeAttribute('style')
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useAmbientLight phase selection', () => {
  const cases: Array<[number, string]> = [
    [6, 'dawn'],
    [9, 'morning'],
    [14, 'afternoon'],
    [17, 'sunset'],
    [20, 'evening'],
    [23, 'night'],
    [3, 'night'],
  ]

  for (const [hour, phase] of cases) {
    it(`returns the "${phase}" phase at hour ${hour}`, () => {
      const { result } = renderAtHour(hour)
      expect(result.current.phase).toBe(phase)
    })
  }

  it('exposes the full colour palette for the active phase', () => {
    const { result } = renderAtHour(6)
    expect(result.current).toMatchObject({
      phase: 'dawn',
      accent: '#F59E0B',
      auroraFrom: '#FDE68A',
      auroraTo: '#F59E0B',
    })
  })

  it('writes the ambient CSS custom properties onto :root', () => {
    renderAtHour(9)
    const root = document.documentElement
    expect(root.style.getPropertyValue('--ambient-accent')).toBe('#C96442')
    expect(root.style.getPropertyValue('--ambient-from')).toBe('#C96442')
    expect(root.style.getPropertyValue('--ambient-to')).toBe('#D9A574')
  })

  it('re-evaluates the phase on the 60s interval as time advances', () => {
    const { result } = renderAtHour(11) // morning
    expect(result.current.phase).toBe('morning')

    // Jump the clock to the afternoon, then fire the interval tick.
    vi.setSystemTime(new Date(2026, 5, 5, 13, 0, 0))
    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(result.current.phase).toBe('afternoon')
  })

  it('clears its interval on unmount', () => {
    const clearSpy = vi.spyOn(globalThis, 'clearInterval')
    const { unmount } = renderAtHour(12)
    unmount()
    expect(clearSpy).toHaveBeenCalled()
  })
})
