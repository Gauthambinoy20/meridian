import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/space/route'

function makeApod(overrides = {}) {
  return {
    title: 'A Spiral Galaxy',
    explanation: 'A lovely spiral galaxy.',
    url: 'https://apod.example.com/img.jpg',
    media_type: 'image',
    date: '2026-06-05',
    ...overrides,
  }
}

function makeNeoFeed() {
  return {
    element_count: 3,
    near_earth_objects: {
      '2026-06-05': [
        {
          is_potentially_hazardous_asteroid: true,
          close_approach_data: [{ miss_distance: { kilometers: '750000.5' } }],
        },
        {
          is_potentially_hazardous_asteroid: false,
          close_approach_data: [{ miss_distance: { kilometers: '4200000.0' } }],
        },
      ],
      '2026-06-06': [
        {
          is_potentially_hazardous_asteroid: false,
          close_approach_data: [{ miss_distance: { kilometers: '120000.9' } }],
        },
      ],
    },
  }
}

function makeIss(overrides = {}) {
  return {
    iss_position: { latitude: '12.34', longitude: '-56.78' },
    timestamp: 1780000000,
    ...overrides,
  }
}

function makeAstros() {
  return {
    people: [
      { name: 'Jane Cosmo', craft: 'ISS' },
      { name: 'Yuri Star', craft: 'ISS' },
    ],
    number: 2,
  }
}

function makeWindData() {
  return { WindSpeed: '388.2', TimeStamp: '2026-06-05 12:00:00' }
}

function makeKpData() {
  return [
    ['time_tag', 'Kp'],
    ['2026-06-05 06:00:00', '4.33'],
  ]
}

function okResponse(json: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => json })
}

function notOk(status = 500) {
  return Promise.resolve({ ok: false, status, json: async () => ({}) })
}

function allHappy(url: string) {
  if (url.includes('apod')) return okResponse(makeApod())
  if (url.includes('neo/rest')) return okResponse(makeNeoFeed())
  if (url.includes('iss-now')) return okResponse(makeIss())
  if (url.includes('astros')) return okResponse(makeAstros())
  if (url.includes('solar-wind-speed')) return okResponse(makeWindData())
  if (url.includes('planetary-k-index')) return okResponse(makeKpData())
  return notOk(404)
}

describe('GET /api/space', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns the full aggregated shape when all APIs succeed', async () => {
    mockFetch.mockImplementation(allHappy)

    const response = await GET()
    const data = await response.json()

    expect(data).toHaveProperty('apod')
    expect(data).toHaveProperty('neoCount')
    expect(data).toHaveProperty('hazardousCount')
    expect(data).toHaveProperty('closestApproachKm')
    expect(data).toHaveProperty('iss')
    expect(data).toHaveProperty('astronauts')
    expect(data).toHaveProperty('solarWind')
    expect(data).toHaveProperty('kpIndex')
  })

  it('computes neo aggregates correctly', async () => {
    mockFetch.mockImplementation(allHappy)

    const response = await GET()
    const data = await response.json()

    expect(data.neoCount).toBe(3)
    expect(data.hazardousCount).toBe(1)
    // Closest across all approaches: 120000.9 -> rounded
    expect(data.closestApproachKm).toBe(120001)
  })

  it('maps iss position and astronauts correctly', async () => {
    mockFetch.mockImplementation(allHappy)

    const response = await GET()
    const data = await response.json()

    expect(data.iss).toEqual({ latitude: 12.34, longitude: -56.78, timestamp: 1780000000 })
    expect(data.astronauts).toEqual([
      { name: 'Jane Cosmo', craft: 'ISS' },
      { name: 'Yuri Star', craft: 'ISS' },
    ])
    expect(data.solarWind).toEqual({ speed: 388.2, timestamp: '2026-06-05 12:00:00' })
    expect(data.kpIndex).toBe(4.33)
  })

  it('uses DEMO_KEY in the NASA URL when NASA_API_KEY is unset', async () => {
    const original = process.env.NASA_API_KEY
    delete process.env.NASA_API_KEY
    mockFetch.mockImplementation(allHappy)

    await GET()

    const apodCall = mockFetch.mock.calls.find((c) => String(c[0]).includes('apod'))
    expect(apodCall).toBeDefined()
    expect(String(apodCall![0])).toContain('api_key=DEMO_KEY')

    if (original !== undefined) process.env.NASA_API_KEY = original
  })

  it('falls back to defaults when NEO and APOD APIs are not ok', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('apod')) return notOk(503)
      if (url.includes('neo/rest')) return notOk(429)
      if (url.includes('iss-now')) return okResponse(makeIss())
      if (url.includes('astros')) return okResponse(makeAstros())
      if (url.includes('solar-wind-speed')) return okResponse(makeWindData())
      if (url.includes('planetary-k-index')) return okResponse(makeKpData())
      return notOk(404)
    })

    const response = await GET()
    const data = await response.json()

    expect(data.apod).toBeNull()
    expect(data.neoCount).toBe(0)
    expect(data.hazardousCount).toBe(0)
    expect(data.closestApproachKm).toBe(0)
    // unaffected sources still populated
    expect(data.iss).not.toBeNull()
    expect(data.astronauts.length).toBe(2)
  })

  it('returns empty astronauts and null iss when those upstreams are not ok', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('apod')) return okResponse(makeApod())
      if (url.includes('neo/rest')) return okResponse(makeNeoFeed())
      if (url.includes('iss-now')) return notOk(500)
      if (url.includes('astros')) return notOk(500)
      if (url.includes('solar-wind-speed')) return okResponse(makeWindData())
      if (url.includes('planetary-k-index')) return okResponse(makeKpData())
      return notOk(404)
    })

    const response = await GET()
    const data = await response.json()

    expect(data.iss).toBeNull()
    expect(data.astronauts).toEqual([])
  })

  it('handles empty near_earth_objects without crashing', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('neo/rest')) {
        return okResponse({ element_count: 0, near_earth_objects: {} })
      }
      return allHappy(url)
    })

    const response = await GET()
    const data = await response.json()

    expect(data.neoCount).toBe(0)
    expect(data.hazardousCount).toBe(0)
    expect(data.closestApproachKm).toBe(0)
  })

  it('returns a 200 with safe fallbacks when every upstream rejects (network error)', async () => {
    mockFetch.mockRejectedValue(new Error('Network down'))

    const response = await GET()
    const data = await response.json()

    // Promise.allSettled keeps the route alive even when all fetches reject.
    expect(response.status).toBe(200)
    expect(data.apod).toBeNull()
    expect(data.neoCount).toBe(0)
    expect(data.hazardousCount).toBe(0)
    expect(data.closestApproachKm).toBe(0)
    expect(data.iss).toBeNull()
    expect(data.astronauts).toEqual([])
    expect(data.solarWind).toBeNull()
    expect(data.kpIndex).toBeNull()
  })
})
