import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/hackernews/route'

function makeStory(id: number, overrides = {}) {
  return {
    id,
    title: `Story ${id}`,
    url: `https://example.com/${id}`,
    score: 100 + id,
    by: `author${id}`,
    time: 1700000000 + id,
    descendants: id,
    ...overrides,
  }
}

function jsonOk(body: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: async () => body })
}

describe('GET /api/hackernews', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns mapped top stories on success', async () => {
    const ids = Array.from({ length: 25 }, (_, i) => i + 1)
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('topstories.json')) return jsonOk(ids)
      const id = Number(url.match(/item\/(\d+)\.json/)?.[1])
      return jsonOk(makeStory(id))
    })

    const response = await GET()
    const data = await response.json()

    expect(data).toHaveProperty('stories')
    // Only top 20 are fetched
    expect(data.stories.length).toBe(20)
    expect(data.stories[0].id).toBe(1)
    expect(data.stories[0].title).toBe('Story 1')
  })

  it('maps each story to the expected shape', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('topstories.json')) return jsonOk([42])
      return jsonOk(makeStory(42))
    })

    const response = await GET()
    const data = await response.json()
    const story = data.stories[0]

    expect(story).toEqual({
      id: 42,
      title: 'Story 42',
      url: 'https://example.com/42',
      score: 142,
      by: 'author42',
      time: 1700000042,
      descendants: 42,
    })
  })

  it('applies defaults for missing story fields', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('topstories.json')) return jsonOk([7])
      return jsonOk({ id: 7 })
    })

    const response = await GET()
    const data = await response.json()

    expect(data.stories[0]).toEqual({
      id: 7,
      title: '',
      url: null,
      score: 0,
      by: '',
      time: 0,
      descendants: 0,
    })
  })

  it('filters out stories whose item fetch returns not-ok', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('topstories.json')) return jsonOk([1, 2, 3])
      const id = Number(url.match(/item\/(\d+)\.json/)?.[1])
      if (id === 2) return Promise.resolve({ ok: false, status: 500, json: async () => ({}) })
      return jsonOk(makeStory(id))
    })

    const response = await GET()
    const data = await response.json()

    expect(data.stories.length).toBe(2)
    expect(data.stories.map((s: { id: number }) => s.id)).toEqual([1, 3])
  })

  it('filters out stories whose item fetch throws', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('topstories.json')) return jsonOk([1, 2])
      const id = Number(url.match(/item\/(\d+)\.json/)?.[1])
      if (id === 1) return Promise.reject(new Error('item failed'))
      return jsonOk(makeStory(id))
    })

    const response = await GET()
    const data = await response.json()

    expect(data.stories.length).toBe(1)
    expect(data.stories[0].id).toBe(2)
  })

  it('returns empty stories array when there are no ids', async () => {
    mockFetch.mockImplementation((url: string) => {
      if (url.includes('topstories.json')) return jsonOk([])
      return jsonOk(makeStory(1))
    })

    const response = await GET()
    const data = await response.json()

    expect(data.stories).toEqual([])
  })

  it('returns 500 error when topstories fetch is not ok', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 503, json: async () => ({}) })

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('HN API error')
  })

  it('returns 500 error and does not crash on network failure', async () => {
    mockFetch.mockRejectedValue(new Error('Network down'))

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Network down')
  })
})
