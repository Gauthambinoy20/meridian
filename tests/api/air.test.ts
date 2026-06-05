import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/air/route'

function makeAirResponse(overrides: Record<string, unknown> = {}) {
  return {
    current: {
      time: '2026-06-05T12:00',
      pm2_5: 8.1,
      pm10: 14.2,
      european_aqi: 22,
      us_aqi: 35,
    },
    current_units: {
      pm2_5: 'µg/m³',
      pm10: 'µg/m³',
      european_aqi: 'EAQI',
      us_aqi: 'USAQI',
    },
    ...overrides,
  }
}

function okJson(body: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => body })
}

describe('GET /api/air', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns one station per city when all succeed (6 cities)', async () => {
    mockFetch.mockImplementation(() => okJson(makeAirResponse()))

    const response = await GET()
    const data = await response.json()

    expect(data).toHaveProperty('stations')
    expect(Array.isArray(data.stations)).toBe(true)
    expect(data.stations.length).toBe(6)
  })

  it('prefers us_aqi for value/parameter/unit when present', async () => {
    mockFetch.mockImplementation(() => okJson(makeAirResponse()))

    const response = await GET()
    const data = await response.json()

    const station = data.stations[0]
    expect(station.value).toBe(35)
    expect(station.parameter).toBe('us_aqi')
    expect(station.unit).toBe('AQI')
    expect(station).toHaveProperty('city')
    expect(station).toHaveProperty('location')
    expect(station.lastUpdated).toBe('2026-06-05T12:00')
  })

  it('falls back to european_aqi when us_aqi is absent', async () => {
    mockFetch.mockImplementation(() =>
      okJson(makeAirResponse({ current: { time: 't', european_aqi: 18, pm2_5: 5 } }))
    )

    const response = await GET()
    const data = await response.json()

    const station = data.stations[0]
    expect(station.value).toBe(18)
    expect(station.parameter).toBe('european_aqi')
    expect(station.unit).toBe('EAQI')
  })

  it('falls back to pm2_5 (with its unit) when both AQIs absent', async () => {
    mockFetch.mockImplementation(() =>
      okJson(makeAirResponse({ current: { time: 't', pm2_5: 7.7 }, current_units: { pm2_5: 'µg/m³' } }))
    )

    const response = await GET()
    const data = await response.json()

    const station = data.stations[0]
    expect(station.value).toBe(7.7)
    expect(station.parameter).toBe('pm2_5')
    expect(station.unit).toBe('µg/m³')
  })

  it('uses value 0 and "µg/m³" unit fallback when current has no readings', async () => {
    mockFetch.mockImplementation(() => okJson(makeAirResponse({ current: {}, current_units: {} })))

    const response = await GET()
    const data = await response.json()

    const station = data.stations[0]
    expect(station.value).toBe(0)
    expect(station.parameter).toBe('pm2_5')
    expect(station.unit).toBe('µg/m³')
    expect(station.lastUpdated).toBe('')
  })

  it('drops stations whose upstream is not ok', async () => {
    let n = 0
    mockFetch.mockImplementation(() => {
      n += 1
      // first 2 cities fail, rest succeed
      if (n <= 2) return Promise.resolve({ ok: false, status: 500, json: async () => ({}) })
      return okJson(makeAirResponse())
    })

    const response = await GET()
    const data = await response.json()

    expect(data.stations.length).toBe(4)
  })

  it('drops stations whose response has no current field', async () => {
    mockFetch.mockImplementation(() => okJson({ current_units: {} }))

    const response = await GET()
    const data = await response.json()

    expect(data.stations).toEqual([])
  })

  it('returns empty stations when every fetch rejects (allSettled, no crash)', async () => {
    mockFetch.mockRejectedValue(new Error('Network error'))

    const response = await GET()
    const data = await response.json()

    expect(data.stations).toEqual([])
  })
})
