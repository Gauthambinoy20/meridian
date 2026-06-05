import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/quakes/route'

function makeFeature(overrides: { mag?: number; place?: string; time?: number; coords?: number[] } = {}) {
  const { mag = 4.2, place = 'Somewhere', time = 1_700_000_000_000, coords = [-120.5, 35.1, 8.3] } = overrides
  return {
    properties: { mag, place, time },
    geometry: { coordinates: coords },
  }
}

function okJson(payload: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => payload })
}

describe('GET /api/quakes', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('maps USGS features into the Earthquake shape on success', async () => {
    mockFetch.mockImplementation(() =>
      okJson({ features: [makeFeature({ mag: 5.5, place: 'Chile', time: 1700, coords: [-71.0, -33.0, 12.0] })] })
    )

    const response = await GET()
    const data = await response.json()

    expect(data).toHaveProperty('quakes')
    expect(data.quakes.length).toBe(1)
    expect(data.quakes[0]).toEqual({
      mag: 5.5,
      place: 'Chile',
      time: 1700,
      depth: 12.0, // coordinates[2]
      lat: -33.0, // coordinates[1]
      lon: -71.0, // coordinates[0]
    })
  })

  it('filters out quakes with magnitude below 2.5', async () => {
    mockFetch.mockImplementation(() =>
      okJson({
        features: [
          makeFeature({ mag: 1.0, time: 3 }),
          makeFeature({ mag: 2.49, time: 2 }),
          makeFeature({ mag: 2.5, time: 1 }),
          makeFeature({ mag: 6.0, time: 4 }),
        ],
      })
    )

    const response = await GET()
    const data = await response.json()

    expect(data.quakes.length).toBe(2)
    expect(data.quakes.every((q: { mag: number }) => q.mag >= 2.5)).toBe(true)
  })

  it('sorts results by time descending (newest first)', async () => {
    mockFetch.mockImplementation(() =>
      okJson({
        features: [
          makeFeature({ mag: 3, time: 100 }),
          makeFeature({ mag: 3, time: 300 }),
          makeFeature({ mag: 3, time: 200 }),
        ],
      })
    )

    const response = await GET()
    const data = await response.json()

    expect(data.quakes.map((q: { time: number }) => q.time)).toEqual([300, 200, 100])
  })

  it('slices the result to a maximum of 500 quakes', async () => {
    const features = Array.from({ length: 600 }, (_, i) =>
      makeFeature({ mag: 3, time: i })
    )
    mockFetch.mockImplementation(() => okJson({ features }))

    const response = await GET()
    const data = await response.json()

    expect(data.quakes.length).toBe(500)
  })

  it('returns an empty array when features is missing', async () => {
    mockFetch.mockImplementation(() => okJson({}))

    const response = await GET()
    const data = await response.json()

    expect(data.quakes).toEqual([])
  })

  it('returns a 500 error object when the USGS API is !ok', async () => {
    mockFetch.mockImplementation(() =>
      Promise.resolve({ ok: false, status: 503, json: async () => ({}) })
    )

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('USGS API error')
    expect(data.status).toBe(500)
  })

  it('returns a 500 error object on a network rejection (does not crash)', async () => {
    mockFetch.mockRejectedValue(new Error('Network down'))

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Network down')
    expect(data.status).toBe(500)
  })
})
