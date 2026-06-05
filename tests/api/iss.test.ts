import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/iss/route'

function makePosition(overrides = {}) {
  return {
    iss_position: { latitude: '12.3456', longitude: '-65.4321' },
    timestamp: 1700000000,
    message: 'success',
    ...overrides,
  }
}

function makeAstros(overrides = {}) {
  return {
    message: 'success',
    number: 2,
    people: [
      { name: 'Jane Doe', craft: 'ISS' },
      { name: 'John Smith', craft: 'ISS' },
    ],
    ...overrides,
  }
}

function okJson(body: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => body })
}

describe('GET /api/iss', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns position and astronauts when both APIs succeed', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('iss-now')) return okJson(makePosition())
      if (url.includes('astros')) return okJson(makeAstros())
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.position).toEqual({
      latitude: 12.3456,
      longitude: -65.4321,
      timestamp: 1700000000,
    })
    expect(data.astronauts).toEqual([
      { name: 'Jane Doe', craft: 'ISS' },
      { name: 'John Smith', craft: 'ISS' },
    ])
  })

  it('parses lat/long as numbers via parseFloat', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('iss-now')) return okJson(makePosition())
      if (url.includes('astros')) return okJson(makeAstros())
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(typeof data.position.latitude).toBe('number')
    expect(typeof data.position.longitude).toBe('number')
  })

  it('defaults missing iss_position fields to 0', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('iss-now')) return okJson({ timestamp: 1700000000 })
      if (url.includes('astros')) return okJson(makeAstros())
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.position.latitude).toBe(0)
    expect(data.position.longitude).toBe(0)
    expect(data.position.timestamp).toBe(1700000000)
  })

  it('returns null position when position API is not ok but keeps astronauts', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('iss-now')) return Promise.resolve({ ok: false, status: 500, json: async () => ({}) })
      if (url.includes('astros')) return okJson(makeAstros())
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.position).toBeNull()
    expect(data.astronauts.length).toBe(2)
  })

  it('returns empty astronauts when astros API is not ok but keeps position', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('iss-now')) return okJson(makePosition())
      if (url.includes('astros')) return Promise.resolve({ ok: false, status: 503, json: async () => ({}) })
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.position).not.toBeNull()
    expect(data.astronauts).toEqual([])
  })

  it('handles partial failure via Promise.allSettled (one fetch rejects)', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('iss-now')) return Promise.reject(new Error('position down'))
      if (url.includes('astros')) return okJson(makeAstros())
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    // Rejected position settles to null; astronauts still come through
    expect(data.position).toBeNull()
    expect(data.astronauts.length).toBe(2)
  })

  it('defaults astronauts to empty array when people field is missing', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('iss-now')) return okJson(makePosition())
      if (url.includes('astros')) return okJson({ message: 'success', number: 0 })
      return Promise.resolve({ ok: false, status: 404 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.astronauts).toEqual([])
  })

  it('returns null position and empty astronauts when both fetches reject', async () => {
    mockFetch.mockRejectedValue(new Error('Network error'))

    const response = await GET()
    const data = await response.json()

    expect(data.position).toBeNull()
    expect(data.astronauts).toEqual([])
  })
})
