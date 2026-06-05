import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/forex/route'

function makeLatest(overrides: Record<string, unknown> = {}) {
  return {
    rates: { EUR: 0.92, GBP: 0.79, JPY: 149.5 },
    time_last_update_utc: 'Mon, 01 Jan 2024 00:00:00 +0000',
    ...overrides,
  }
}

function makeHistorical(dates: string[] = ['2024-01-01', '2024-01-02']) {
  const rates: Record<string, Record<string, number>> = {}
  for (const d of dates) {
    rates[d] = { EUR: 0.91, GBP: 0.78, JPY: 148.0 }
  }
  return { rates }
}

function okJson(payload: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => payload })
}

describe('GET /api/forex', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns latest and historical when both upstreams succeed', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('er-api.com')) return okJson(makeLatest())
      if (url.includes('frankfurter')) return okJson(makeHistorical())
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data).toHaveProperty('latest')
    expect(data).toHaveProperty('historical')
    expect(data.latest.base).toBe('USD')
    expect(data.latest.rates).toEqual({ EUR: 0.92, GBP: 0.79, JPY: 149.5 })
    expect(data.latest.timestamp).toBe('Mon, 01 Jan 2024 00:00:00 +0000')
    expect(data.historical.length).toBe(2)
  })

  it('shapes each historical row as { date, ...rates }', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('er-api.com')) return okJson(makeLatest())
      if (url.includes('frankfurter')) return okJson(makeHistorical(['2024-01-01']))
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.historical[0]).toEqual({ date: '2024-01-01', EUR: 0.91, GBP: 0.78, JPY: 148.0 })
  })

  it('keeps only the last 90 historical entries', async () => {
    const dates = Array.from({ length: 120 }, (_, i) => `2024-${String(i).padStart(3, '0')}`)
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('er-api.com')) return okJson(makeLatest())
      if (url.includes('frankfurter')) return okJson(makeHistorical(dates))
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.historical.length).toBe(90)
    // last-90 slice keeps the tail, so the final date is preserved
    expect(data.historical[data.historical.length - 1].date).toBe(dates[dates.length - 1])
  })

  it('falls back latest to null when the latest upstream is !ok', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('er-api.com')) return Promise.resolve({ ok: false, status: 429, json: async () => ({}) })
      if (url.includes('frankfurter')) return okJson(makeHistorical())
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.latest).toBeNull()
    expect(data.historical.length).toBe(2) // historical still present
  })

  it('falls back historical to empty array when the historical upstream is !ok', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('er-api.com')) return okJson(makeLatest())
      if (url.includes('frankfurter')) return Promise.resolve({ ok: false, status: 500, json: async () => ({}) })
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.latest.base).toBe('USD')
    expect(data.historical).toEqual([])
  })

  it('defaults latest.rates to {} when the payload has no rates', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('er-api.com')) return okJson({ time_last_update_utc: 'x' })
      if (url.includes('frankfurter')) return okJson({}) // no rates -> historical stays []
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.latest.rates).toEqual({})
    expect(data.latest.timestamp).toBe('x')
    expect(data.historical).toEqual([])
  })

  it('returns latest null and historical empty when both upstreams reject (allSettled)', async () => {
    mockFetch.mockRejectedValue(new Error('Network error'))

    const response = await GET()
    const data = await response.json()

    // Both promises rejected -> allSettled marks them as rejected, code uses fallbacks.
    expect(data.latest).toBeNull()
    expect(data.historical).toEqual([])
    expect(response.status).toBe(200)
  })
})
