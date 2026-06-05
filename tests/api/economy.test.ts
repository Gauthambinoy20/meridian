import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/economy/route'

// World Bank API responds with [metadata, dataArray]
function makeWBResponse(entries: Array<Record<string, unknown>> = []) {
  return [
    { page: 1, pages: 1, per_page: 100, total: entries.length },
    entries,
  ]
}

function makeWBEntry(overrides = {}) {
  return {
    country: { value: 'United States', id: 'USA' },
    date: '2023',
    value: 27360935000000,
    ...overrides,
  }
}

describe('GET /api/economy', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns all six indicators when every upstream call succeeds', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => makeWBResponse([makeWBEntry()]),
    })

    const response = await GET()
    const data = await response.json()

    expect(data).toHaveProperty('gdp')
    expect(data).toHaveProperty('population')
    expect(data).toHaveProperty('inflation')
    expect(data).toHaveProperty('lifeExpectancy')
    expect(data).toHaveProperty('unemployment')
    expect(data).toHaveProperty('co2')
    // 6 indicators fetched in parallel
    expect(mockFetch).toHaveBeenCalledTimes(6)
  })

  it('maps World Bank entries into the simplified shape', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () =>
        makeWBResponse([
          makeWBEntry({ date: '2023', value: 12345 }),
        ]),
    })

    const response = await GET()
    const data = await response.json()

    const row = data.gdp[0]
    expect(row).toEqual({
      country: 'United States',
      countryCode: 'USA',
      year: '2023',
      value: 12345,
    })
  })

  it('preserves null values from upstream', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => makeWBResponse([makeWBEntry({ value: null })]),
    })

    const response = await GET()
    const data = await response.json()

    expect(data.gdp[0].value).toBeNull()
  })

  it('returns empty arrays for indicators whose upstream call is not ok', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({}),
    })

    const response = await GET()
    const data = await response.json()

    expect(data.gdp).toEqual([])
    expect(data.population).toEqual([])
    expect(data.co2).toEqual([])
  })

  it('returns empty array when upstream payload is not the expected [meta, data] tuple', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ message: 'no data available' }),
    })

    const response = await GET()
    const data = await response.json()

    // data is not an array of length >= 2 -> fetchIndicator returns []
    expect(data.gdp).toEqual([])
    expect(data.inflation).toEqual([])
  })

  it('falls back to empty fields when a country or date is missing', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () =>
        makeWBResponse([{ value: 100 }]),
    })

    const response = await GET()
    const data = await response.json()

    expect(data.gdp[0]).toEqual({
      country: '',
      countryCode: '',
      year: '',
      value: 100,
    })
  })

  it('returns a 500 error payload when the network throws', async () => {
    mockFetch.mockRejectedValue(new Error('Network down'))

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data).toHaveProperty('error', 'Network down')
    expect(data).toHaveProperty('status', 500)
  })
})
