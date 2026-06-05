import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/health/route'

function makeGlobal(overrides = {}) {
  return {
    cases: 700000000,
    deaths: 7000000,
    recovered: 690000000,
    active: 3000000,
    updated: 1700000000000,
    ...overrides,
  }
}

function makeCountry(name: string, cases: number) {
  return {
    country: name,
    cases,
    deaths: Math.floor(cases / 100),
    recovered: Math.floor(cases * 0.9),
    countryInfo: { flag: `https://example.com/${name}.png` },
  }
}

function jsonOk(body: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => body })
}

describe('GET /api/health', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns global stats and countries on success', async () => {
    const countries = Array.from({ length: 30 }, (_, i) =>
      makeCountry(`Country${i}`, 1000000 - i)
    )
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('covid-19/all')) return jsonOk(makeGlobal())
      if (url.includes('covid-19/countries')) return jsonOk(countries)
      return Promise.resolve({ ok: false, status: 404, json: async () => ({}) })
    })

    const response = await GET()
    const data = await response.json()

    expect(data).toHaveProperty('global')
    expect(data).toHaveProperty('countries')
    expect(data.global.cases).toBe(700000000)
    expect(Array.isArray(data.countries)).toBe(true)
  })

  it('slices countries to a maximum of 20', async () => {
    const countries = Array.from({ length: 30 }, (_, i) =>
      makeCountry(`Country${i}`, 1000000 - i)
    )
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('covid-19/all')) return jsonOk(makeGlobal())
      return jsonOk(countries)
    })

    const response = await GET()
    const data = await response.json()

    expect(data.countries.length).toBe(20)
    expect(data.countries[0].country).toBe('Country0')
  })

  it('passes through the full global payload shape', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('covid-19/all')) return jsonOk(makeGlobal())
      return jsonOk([makeCountry('Testland', 5)])
    })

    const response = await GET()
    const data = await response.json()

    expect(data.global).toHaveProperty('cases')
    expect(data.global).toHaveProperty('deaths')
    expect(data.global).toHaveProperty('recovered')
    expect(data.countries[0].country).toBe('Testland')
  })

  it('returns empty countries array when countries payload is not an array', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('covid-19/all')) return jsonOk(makeGlobal())
      return jsonOk({ message: 'unexpected object' })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.countries).toEqual([])
    expect(data.global.cases).toBe(700000000)
  })

  it('returns 500 error when global API is not ok', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('covid-19/all')) {
        return Promise.resolve({ ok: false, status: 502, json: async () => ({}) })
      }
      return jsonOk([makeCountry('A', 1)])
    })

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('disease.sh global API error')
  })

  it('returns 500 error when countries API is not ok', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('covid-19/all')) return jsonOk(makeGlobal())
      return Promise.resolve({ ok: false, status: 502, json: async () => ({}) })
    })

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('disease.sh countries API error')
  })

  it('returns 500 error and does not crash on network failure', async () => {
    mockFetch.mockRejectedValue(new Error('Network down'))

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Network down')
  })
})
