import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/weather/route'
import { CITIES } from '@/lib/constants'

function makeWeatherData(overrides: Record<string, unknown> = {}) {
  return {
    current: {
      temperature_2m: 12.4,
      apparent_temperature: 10.8,
      windspeed_10m: 18.6,
      weathercode: 3,
    },
    hourly: {
      temperature_2m: [11.2, 11.9, 12.4, 13.1],
    },
    ...overrides,
  }
}

function okJson(payload: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => payload })
}

describe('GET /api/weather', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns one city per CITIES entry when every fetch succeeds', async () => {
    mockFetch.mockImplementation(() => okJson(makeWeatherData()))

    const response = await GET()
    const data = await response.json()

    expect(data).toHaveProperty('cities')
    expect(Array.isArray(data.cities)).toBe(true)
    expect(data.cities.length).toBe(CITIES.length)
    // one fetch per city
    expect(mockFetch).toHaveBeenCalledTimes(CITIES.length)
  })

  it('maps and rounds upstream fields into the WeatherCity shape', async () => {
    mockFetch.mockImplementation(() => okJson(makeWeatherData()))

    const response = await GET()
    const data = await response.json()

    const city = data.cities[0]
    expect(city.name).toBe(CITIES[0].name)
    expect(city.lat).toBe(CITIES[0].lat)
    expect(city.lon).toBe(CITIES[0].lon)
    expect(city.flag).toBe(CITIES[0].flag)
    expect(city.temp).toBe(12) // round(12.4)
    expect(city.feels).toBe(11) // round(10.8)
    expect(city.wind).toBe(19) // round(18.6)
    expect(city.code).toBe(3)
    expect(city.hourly).toEqual([
      { h: 0, t: 11 },
      { h: 1, t: 12 },
      { h: 2, t: 12 },
      { h: 3, t: 13 },
    ])
  })

  it('defaults missing current/hourly fields to zero / empty', async () => {
    mockFetch.mockImplementation(() => okJson({}))

    const response = await GET()
    const data = await response.json()

    expect(data.cities.length).toBe(CITIES.length)
    const city = data.cities[0]
    expect(city.temp).toBe(0)
    expect(city.feels).toBe(0)
    expect(city.wind).toBe(0)
    expect(city.code).toBe(0)
    expect(city.hourly).toEqual([])
  })

  it('drops only the failing city when one upstream is !ok (allSettled per city)', async () => {
    let call = 0
    mockFetch.mockImplementation(() => {
      call += 1
      // second city's request fails
      if (call === 2) {
        return Promise.resolve({ ok: false, status: 503, json: async () => ({}) })
      }
      return okJson(makeWeatherData())
    })

    const response = await GET()
    const data = await response.json()

    // one city dropped, the rest survive
    expect(data.cities.length).toBe(CITIES.length - 1)
    expect(data.cities.find((c: { name: string }) => c.name === CITIES[1].name)).toBeUndefined()
  })

  it('returns an empty cities array when every city fails (not a crash)', async () => {
    mockFetch.mockImplementation(() =>
      Promise.resolve({ ok: false, status: 500, json: async () => ({}) })
    )

    const response = await GET()
    const data = await response.json()

    expect(data.cities).toEqual([])
  })

  it('survives network rejection per city via allSettled and returns empty cities', async () => {
    mockFetch.mockRejectedValue(new Error('Network error'))

    const response = await GET()
    const data = await response.json()

    // Per-city rejections are swallowed by allSettled; no top-level throw.
    expect(data.cities).toEqual([])
    expect(response.status).toBe(200)
  })

  it('keeps surviving cities when a mix of rejection and success occurs', async () => {
    let call = 0
    mockFetch.mockImplementation(() => {
      call += 1
      if (call % 2 === 0) return Promise.reject(new Error('flaky'))
      return okJson(makeWeatherData())
    })

    const response = await GET()
    const data = await response.json()

    // roughly half survive; exact count depends on CITIES length parity
    const expected = Math.ceil(CITIES.length / 2)
    expect(data.cities.length).toBe(expected)
  })
})
