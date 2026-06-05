import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/countries/route'

function makeCountry(name: string, population: number, overrides = {}) {
  return {
    name: { common: name, official: `Republic of ${name}` },
    population,
    area: 100000,
    region: 'Test',
    flags: { png: `https://example.com/${name}.png` },
    capital: [`${name} City`],
    continents: ['TestContinent'],
    languages: { eng: 'English' },
    currencies: { USD: { name: 'Dollar', symbol: '$' } },
    ...overrides,
  }
}

function okJson(body: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => body })
}

describe('GET /api/countries', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns an array of countries when upstream succeeds', async () => {
    mockFetch.mockImplementation(() =>
      okJson([makeCountry('Alpha', 1000), makeCountry('Beta', 2000)])
    )

    const response = await GET()
    const data = await response.json()

    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(2)
  })

  it('sorts countries by population descending', async () => {
    mockFetch.mockImplementation(() =>
      okJson([
        makeCountry('Small', 100),
        makeCountry('Big', 9000),
        makeCountry('Mid', 5000),
      ])
    )

    const response = await GET()
    const data = await response.json()

    expect(data.map((c: { population: number }) => c.population)).toEqual([9000, 5000, 100])
    expect(data[0].name.common).toBe('Big')
  })

  it('treats missing population as 0 for sorting', async () => {
    mockFetch.mockImplementation(() =>
      okJson([
        makeCountry('Known', 500),
        { name: { common: 'Unknown' } },
      ])
    )

    const response = await GET()
    const data = await response.json()

    expect(data[0].name.common).toBe('Known')
    expect(data[1].name.common).toBe('Unknown')
  })

  it('preserves the full country shape', async () => {
    mockFetch.mockImplementation(() => okJson([makeCountry('Alpha', 1000)]))

    const response = await GET()
    const data = await response.json()

    const c = data[0]
    expect(c).toHaveProperty('name')
    expect(c).toHaveProperty('population')
    expect(c).toHaveProperty('flags')
    expect(c).toHaveProperty('capital')
    expect(c).toHaveProperty('currencies')
  })

  it('returns [] when upstream payload is not an array', async () => {
    mockFetch.mockImplementation(() => okJson({ error: 'unexpected object' }))

    const response = await GET()
    const data = await response.json()

    expect(data).toEqual([])
  })

  it('returns an error object with status 500 when upstream is not ok', async () => {
    mockFetch.mockImplementation(() =>
      Promise.resolve({ ok: false, status: 503, json: async () => ({}) })
    )

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data).toHaveProperty('error')
    expect(data.error).toBe('REST Countries API error')
    expect(data.status).toBe(500)
  })

  it('returns an error object with status 500 on network error', async () => {
    mockFetch.mockRejectedValue(new Error('Network error'))

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Network error')
  })

  it('handles an empty array from upstream', async () => {
    mockFetch.mockImplementation(() => okJson([]))

    const response = await GET()
    const data = await response.json()

    expect(data).toEqual([])
  })
})
