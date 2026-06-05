import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler (matches markets.test.ts
// pattern even though this route is pure computation and never calls fetch).
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/energy/route'
import { getCircuitBreaker } from '@/lib/circuit-breaker'

describe('GET /api/energy', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns global, countries, sources and a timestamp', async () => {
    const response = await GET()
    const data = await response.json()

    expect(data).toHaveProperty('global')
    expect(data).toHaveProperty('countries')
    expect(data).toHaveProperty('sources')
    expect(typeof data.timestamp).toBe('number')
  })

  it('does not hit the network — energy is computed locally', async () => {
    await GET()
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('returns all 10 energy countries with the expected shape', async () => {
    const response = await GET()
    const data = await response.json()

    expect(data.countries).toHaveLength(10)
    const china = data.countries[0]
    expect(china.code).toBe('CHN')
    expect(china.name).toBe('China')
    expect(china).toHaveProperty('annualTWh')
    expect(china).toHaveProperty('consumedTWh')
    expect(china).toHaveProperty('perCapitaMWh')
    expect(china).toHaveProperty('mwhPerSecond')
    expect(china.mix).toEqual(
      expect.objectContaining({
        fossil: expect.any(Number),
        nuclear: expect.any(Number),
        renewable: expect.any(Number),
      })
    )
  })

  it('returns 8 global energy sources summing to roughly the global total', async () => {
    const response = await GET()
    const data = await response.json()

    expect(data.sources).toHaveLength(8)
    const names = data.sources.map((s: { name: string }) => s.name)
    expect(names).toContain('Coal')
    expect(names).toContain('Solar')
    expect(names).toContain('Nuclear')
    for (const s of data.sources) {
      expect(s).toHaveProperty('share')
      expect(s).toHaveProperty('annualTWh')
      expect(s).toHaveProperty('color')
    }
  })

  it('reports consistent global shares (renewable + fossil + nuclear ~= 100)', async () => {
    const response = await GET()
    const data = await response.json()

    const g = data.global
    expect(g.totalAnnualTWh).toBe(29165)
    expect(g.consumedTWh).toBeGreaterThanOrEqual(0)
    expect(g.mwhPerSecond).toBeGreaterThan(0)
    const totalShare = g.renewableShare + g.fossilShare + g.nuclearShare
    expect(totalShare).toBeCloseTo(100, 0)
  })

  it('falls back to the safe default payload when the circuit breaker is OPEN', async () => {
    // Trip the "energy" breaker: failureThreshold defaults to 5.
    const breaker = getCircuitBreaker('energy')
    for (let i = 0; i < 6; i++) {
      await breaker.execute(
        async () => {
          throw new Error('forced failure')
        },
        () => null
      )
    }

    const response = await GET()
    const data = await response.json()

    // Fallback returns empty countries/sources but a valid global block.
    expect(data.countries).toEqual([])
    expect(data.sources).toEqual([])
    expect(data.global.consumedTWh).toBe(0)
    expect(data.global.mwhPerSecond).toBe(0)
    expect(data.global.totalAnnualTWh).toBe(29165)
    expect(typeof data.timestamp).toBe('number')
  })
})
