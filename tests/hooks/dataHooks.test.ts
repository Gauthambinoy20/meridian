import { describe, it, expect, vi, beforeEach } from 'vitest'

// Capture the args SWR is called with and let each test control the return value.
const swrCalls: Array<{ key: unknown; fetcher: unknown; config: unknown }> = []
let swrReturn: { data?: unknown; error?: unknown; isLoading?: boolean } = {}
const mutate = vi.fn()

vi.mock('swr', () => ({
  default: (key: unknown, fetcher: unknown, config: unknown) => {
    swrCalls.push({ key, fetcher, config })
    return { ...swrReturn, mutate }
  },
}))

import { useEarthquakes } from '@/hooks/useEarthquakes'
import { useEnergy } from '@/hooks/useEnergy'
import { useForex } from '@/hooks/useForex'
import { useHealth } from '@/hooks/useHealth'
import { useMarkets } from '@/hooks/useMarkets'
import { useWeather } from '@/hooks/useWeather'

function lastCall() {
  return swrCalls[swrCalls.length - 1]
}

beforeEach(() => {
  swrCalls.length = 0
  swrReturn = {}
  mutate.mockReset()
})

describe('useEarthquakes', () => {
  it('requests /api/quakes with a 120s refresh interval', () => {
    useEarthquakes()
    expect(lastCall().key).toBe('/api/quakes')
    expect((lastCall().config as { refreshInterval: number }).refreshInterval).toBe(120_000)
  })

  it('maps data.quakes and exposes refresh = mutate', () => {
    swrReturn = { data: { quakes: [{ id: 'q1' }] }, isLoading: false }
    const r = useEarthquakes()
    expect(r.quakes).toEqual([{ id: 'q1' }])
    expect(r.error).toBeNull()
    expect(r.isLoading).toBe(false)
    expect(r.refresh).toBe(mutate)
  })

  it('returns null quakes and loading flag while fetching', () => {
    swrReturn = { isLoading: true }
    const r = useEarthquakes()
    expect(r.quakes).toBeNull()
    expect(r.isLoading).toBe(true)
  })

  it('surfaces a friendly error on SWR error', () => {
    swrReturn = { error: new Error('boom') }
    expect(useEarthquakes().error).toBe('Failed to load earthquakes')
  })

  it('surfaces a friendly error when the payload contains an error field', () => {
    swrReturn = { data: { error: 'upstream down' } }
    expect(useEarthquakes().error).toBe('Failed to load earthquakes')
  })
})

describe('useEnergy', () => {
  it('requests /api/energy with a 300s refresh interval', () => {
    useEnergy()
    expect(lastCall().key).toBe('/api/energy')
    expect((lastCall().config as { refreshInterval: number }).refreshInterval).toBe(300_000)
  })

  it('returns the raw payload when there is no error field', () => {
    const payload = { sources: [{ name: 'solar' }] }
    swrReturn = { data: payload, isLoading: false }
    const r = useEnergy()
    expect(r.energy).toBe(payload)
    expect(r.error).toBeUndefined()
  })

  it('returns undefined energy when the payload has an error field', () => {
    swrReturn = { data: { error: 'nope' } }
    expect(useEnergy().energy).toBeUndefined()
  })

  it('passes the raw SWR error through unchanged', () => {
    const err = new Error('network')
    swrReturn = { error: err }
    expect(useEnergy().error).toBe(err)
  })
})

describe('useForex', () => {
  it('requests /api/forex with a 300s refresh interval', () => {
    useForex()
    expect(lastCall().key).toBe('/api/forex')
    expect((lastCall().config as { refreshInterval: number }).refreshInterval).toBe(300_000)
  })

  it('returns the whole payload as forex', () => {
    const payload = { base: 'USD', rates: { EUR: 0.9 } }
    swrReturn = { data: payload }
    const r = useForex()
    expect(r.forex).toBe(payload)
    expect(r.error).toBeNull()
  })

  it('returns null forex before data loads', () => {
    expect(useForex().forex).toBeNull()
  })

  it('surfaces a friendly error when payload has an error field', () => {
    swrReturn = { data: { error: 'bad' } }
    expect(useForex().error).toBe('Failed to load forex')
  })
})

describe('useHealth', () => {
  it('requests /api/health with a 1h refresh interval', () => {
    useHealth()
    expect(lastCall().key).toBe('/api/health')
    expect((lastCall().config as { refreshInterval: number }).refreshInterval).toBe(3_600_000)
  })

  it('maps global and countries from the payload', () => {
    swrReturn = { data: { global: { pop: 8e9 }, countries: [{ code: 'IE' }] } }
    const r = useHealth()
    expect(r.global).toEqual({ pop: 8e9 })
    expect(r.countries).toEqual([{ code: 'IE' }])
    expect(r.error).toBeNull()
  })

  it('returns null global/countries before data loads', () => {
    const r = useHealth()
    expect(r.global).toBeNull()
    expect(r.countries).toBeNull()
  })

  it('surfaces a friendly error when payload has an error field', () => {
    swrReturn = { data: { error: 'x' } }
    expect(useHealth().error).toBe('Failed to load health data')
  })
})

describe('useMarkets', () => {
  it('requests /api/markets with a 60s refresh interval', () => {
    useMarkets()
    expect(lastCall().key).toBe('/api/markets')
    expect((lastCall().config as { refreshInterval: number }).refreshInterval).toBe(60_000)
  })

  it('maps data.coins to markets', () => {
    swrReturn = { data: { coins: [{ id: 'btc' }] } }
    const r = useMarkets()
    expect(r.markets).toEqual([{ id: 'btc' }])
    expect(r.error).toBeNull()
  })

  it('returns null markets before data loads', () => {
    expect(useMarkets().markets).toBeNull()
  })

  it('surfaces a friendly error on SWR error', () => {
    swrReturn = { error: new Error('e') }
    expect(useMarkets().error).toBe('Failed to load markets')
  })
})

describe('useWeather', () => {
  it('requests /api/weather with a 300s refresh interval', () => {
    useWeather()
    expect(lastCall().key).toBe('/api/weather')
    expect((lastCall().config as { refreshInterval: number }).refreshInterval).toBe(300_000)
  })

  it('maps data.cities to weather', () => {
    swrReturn = { data: { cities: [{ name: 'Dublin' }] } }
    const r = useWeather()
    expect(r.weather).toEqual([{ name: 'Dublin' }])
    expect(r.error).toBeNull()
  })

  it('returns null weather before data loads', () => {
    expect(useWeather().weather).toBeNull()
  })

  it('surfaces a friendly error when payload has an error field', () => {
    swrReturn = { data: { error: 'x' } }
    expect(useWeather().error).toBe('Failed to load weather')
  })
})

describe('shared fetcher behaviour', () => {
  it('the fetcher passed to SWR calls fetch(url) and returns parsed JSON', async () => {
    const json = vi.fn().mockResolvedValue({ ok: true })
    const fetchMock = vi.fn().mockResolvedValue({ json })
    vi.stubGlobal('fetch', fetchMock)

    useEarthquakes()
    const fetcher = lastCall().fetcher as (url: string) => Promise<unknown>
    const result = await fetcher('/api/quakes')

    expect(fetchMock).toHaveBeenCalledWith('/api/quakes')
    expect(result).toEqual({ ok: true })
    vi.unstubAllGlobals()
  })
})
