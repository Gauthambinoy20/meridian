import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/solar/route'

function makeWindData(overrides = {}) {
  return {
    WindSpeed: '412.3',
    TimeStamp: '2026-06-05 12:00:00',
    ...overrides,
  }
}

// NOAA planetary K-index payload: array of rows, first row is the header.
function makeKpData() {
  return [
    ['time_tag', 'Kp', 'a_running', 'station_count'],
    ['2026-06-05 03:00:00', '2', '4', '8'],
    ['2026-06-05 06:00:00', '3.67', '6', '8'],
  ]
}

function okResponse(json: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => json })
}

describe('GET /api/solar', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns solarWind and kpIndex when both APIs succeed', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('solar-wind-speed')) return okResponse(makeWindData())
      if (url.includes('planetary-k-index')) return okResponse(makeKpData())
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.solarWind).toEqual({ speed: 412.3, timestamp: '2026-06-05 12:00:00' })
    // kpIndex is the [1] field of the last row, parsed as float
    expect(data.kpIndex).toBe(3.67)
  })

  it('solarWind has numeric speed and string timestamp', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('solar-wind-speed')) return okResponse(makeWindData())
      if (url.includes('planetary-k-index')) return okResponse(makeKpData())
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) })
    })

    const response = await GET()
    const data = await response.json()

    expect(typeof data.solarWind.speed).toBe('number')
    expect(typeof data.solarWind.timestamp).toBe('string')
    expect(typeof data.kpIndex).toBe('number')
  })

  it('defaults missing wind fields gracefully', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('solar-wind-speed')) return okResponse({}) // no WindSpeed / TimeStamp
      if (url.includes('planetary-k-index')) return okResponse(makeKpData())
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) })
    })

    const response = await GET()
    const data = await response.json()

    // parseFloat("0") => 0, timestamp falls back to ""
    expect(data.solarWind).toEqual({ speed: 0, timestamp: '' })
  })

  it('returns null solarWind when wind API is not ok', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('solar-wind-speed')) {
        return Promise.resolve({ ok: false, status: 503, json: async () => ({}) })
      }
      if (url.includes('planetary-k-index')) return okResponse(makeKpData())
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.solarWind).toBeNull()
    expect(data.kpIndex).toBe(3.67)
  })

  it('returns null kpIndex when kp API is not ok', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('solar-wind-speed')) return okResponse(makeWindData())
      if (url.includes('planetary-k-index')) {
        return Promise.resolve({ ok: false, status: 500, json: async () => ({}) })
      }
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.solarWind).not.toBeNull()
    expect(data.kpIndex).toBeNull()
  })

  it('returns null kpIndex when kp payload has only the header row', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('solar-wind-speed')) return okResponse(makeWindData())
      // length <= 1 => kpIndex stays null (no usable data row)
      if (url.includes('planetary-k-index')) return okResponse([['time_tag', 'Kp']])
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.kpIndex).toBeNull()
  })

  it('returns null kpIndex when kp payload is not an array', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('solar-wind-speed')) return okResponse(makeWindData())
      if (url.includes('planetary-k-index')) return okResponse({ unexpected: 'shape' })
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.kpIndex).toBeNull()
  })

  it('returns null for both when both upstreams reject (network error)', async () => {
    mockFetch.mockRejectedValue(new Error('Network down'))

    const response = await GET()
    const data = await response.json()

    // Promise.allSettled means rejections become "rejected" settlements,
    // so both stay null and the route still responds 200.
    expect(response.status).toBe(200)
    expect(data.solarWind).toBeNull()
    expect(data.kpIndex).toBeNull()
  })
})
