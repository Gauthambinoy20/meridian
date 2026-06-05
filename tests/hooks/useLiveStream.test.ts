import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'

// Minimal EventSource stand-in that records instances and lets tests drive events.
class MockEventSource {
  static instances: MockEventSource[] = []
  url: string
  listeners: Record<string, ((e: { data: string }) => void)[]> = {}
  onerror: (() => void) | null = null
  closed = false

  constructor(url: string) {
    this.url = url
    MockEventSource.instances.push(this)
  }

  addEventListener(type: string, cb: (e: { data: string }) => void) {
    ;(this.listeners[type] ||= []).push(cb)
  }

  emit(type: string, data?: unknown) {
    for (const cb of this.listeners[type] ?? []) {
      cb({ data: JSON.stringify(data) })
    }
  }

  fail() {
    this.onerror?.()
  }

  close() {
    this.closed = true
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  MockEventSource.instances = []
  vi.stubGlobal('EventSource', MockEventSource as unknown as typeof EventSource)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function importHook() {
  return (await import('@/hooks/useLiveStream')).useLiveStream
}

describe('useLiveStream', () => {
  it('opens an EventSource against /api/stream and starts disconnected', async () => {
    const useLiveStream = await importHook()
    const { result } = renderHook(() => useLiveStream())
    expect(MockEventSource.instances).toHaveLength(1)
    expect(MockEventSource.instances[0].url).toBe('/api/stream')
    expect(result.current).toEqual({ iss: null, population: 0, connected: false })
  })

  it('marks connected when the "connected" event fires', async () => {
    const useLiveStream = await importHook()
    const { result } = renderHook(() => useLiveStream())
    act(() => MockEventSource.instances[0].emit('connected'))
    expect(result.current.connected).toBe(true)
  })

  it('updates iss position from the "iss" event', async () => {
    const useLiveStream = await importHook()
    const { result } = renderHook(() => useLiveStream())
    const iss = { latitude: 1.5, longitude: -2.5, timestamp: 123 }
    act(() => MockEventSource.instances[0].emit('iss', iss))
    expect(result.current.iss).toEqual(iss)
  })

  it('updates population count from the "population" event', async () => {
    const useLiveStream = await importHook()
    const { result } = renderHook(() => useLiveStream())
    act(() => MockEventSource.instances[0].emit('population', { count: 8_100_000_000 }))
    expect(result.current.population).toBe(8_100_000_000)
  })

  it('ignores malformed event payloads without crashing', async () => {
    const useLiveStream = await importHook()
    const { result } = renderHook(() => useLiveStream())
    act(() => {
      MockEventSource.instances[0].listeners['iss'][0]({ data: 'not-json{' })
    })
    expect(result.current.iss).toBeNull()
  })

  it('reconnects with exponential backoff on error', async () => {
    const useLiveStream = await importHook()
    const { result } = renderHook(() => useLiveStream())

    act(() => {
      MockEventSource.instances[0].fail()
    })
    expect(result.current.connected).toBe(false)
    expect(MockEventSource.instances[0].closed).toBe(true)

    // First retry uses a 1000ms delay (2^0 * 1000).
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(MockEventSource.instances).toHaveLength(2)

    // Second failure -> 2000ms (2^1 * 1000).
    act(() => {
      MockEventSource.instances[1].fail()
    })
    act(() => {
      vi.advanceTimersByTime(1999)
    })
    expect(MockEventSource.instances).toHaveLength(2)
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(MockEventSource.instances).toHaveLength(3)
  })

  it('closes the EventSource on unmount', async () => {
    const useLiveStream = await importHook()
    const { unmount } = renderHook(() => useLiveStream())
    const es = MockEventSource.instances[0]
    unmount()
    expect(es.closed).toBe(true)
  })
})
