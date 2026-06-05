import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/news/route'

function makeArticle(overrides = {}) {
  return {
    title: 'Markets rally on rate-cut hopes',
    source: { name: 'Reuters' },
    description: 'Stocks climbed as investors bet on lower rates.',
    url: 'https://example.com/article',
    publishedAt: '2026-06-05T10:00:00Z',
    urlToImage: 'https://example.com/image.jpg',
    // extra upstream fields that should be stripped by the mapper
    content: 'full body text',
    author: 'Jane Doe',
    ...overrides,
  }
}

describe('GET /api/news', () => {
  beforeEach(() => {
    mockFetch.mockReset()
    vi.unstubAllEnvs()
  })

  it('returns mock setup articles with noApiKey flag when NEWS_API_KEY is missing', async () => {
    vi.stubEnv('NEWS_API_KEY', '')

    const response = await GET()
    const data = await response.json()

    expect(data.noApiKey).toBe(true)
    expect(Array.isArray(data.articles)).toBe(true)
    expect(data.articles).toHaveLength(1)
    expect(data.articles[0].title).toContain('Configure your NEWS_API_KEY')
    // Without a key it should never touch the network
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it('fetches and returns live articles when a key is configured', async () => {
    vi.stubEnv('NEWS_API_KEY', 'test-key-123')
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        status: 'ok',
        totalResults: 2,
        articles: [makeArticle(), makeArticle({ title: 'Second story' })],
      }),
    })

    const response = await GET()
    const data = await response.json()

    expect(data.articles).toHaveLength(2)
    expect(data.noApiKey).toBeUndefined()
    expect(data.articles[0].title).toBe('Markets rally on rate-cut hopes')
    expect(data.articles[1].title).toBe('Second story')
  })

  it('strips upstream extra fields down to the NewsArticle shape', async () => {
    vi.stubEnv('NEWS_API_KEY', 'test-key-123')
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ articles: [makeArticle()] }),
    })

    const response = await GET()
    const data = await response.json()

    const article = data.articles[0]
    expect(Object.keys(article).sort()).toEqual(
      ['description', 'publishedAt', 'source', 'title', 'url', 'urlToImage'].sort()
    )
    expect(article).not.toHaveProperty('content')
    expect(article).not.toHaveProperty('author')
  })

  it('calls NewsAPI with the configured key in the URL', async () => {
    vi.stubEnv('NEWS_API_KEY', 'secret-key')
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ articles: [] }),
    })

    await GET()

    const calledUrl = mockFetch.mock.calls[0][0] as string
    expect(calledUrl).toContain('newsapi.org/v2/top-headlines')
    expect(calledUrl).toContain('apiKey=secret-key')
  })

  it('returns an empty articles array when upstream has no articles field', async () => {
    vi.stubEnv('NEWS_API_KEY', 'test-key-123')
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok' }),
    })

    const response = await GET()
    const data = await response.json()

    expect(data.articles).toEqual([])
  })

  it('returns a 500 error payload when NewsAPI responds not ok', async () => {
    vi.stubEnv('NEWS_API_KEY', 'test-key-123')
    mockFetch.mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ message: 'rate limited' }),
    })

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data).toHaveProperty('error', 'NewsAPI error')
    expect(data).toHaveProperty('status', 500)
  })

  it('returns a 500 error payload when the network throws', async () => {
    vi.stubEnv('NEWS_API_KEY', 'test-key-123')
    mockFetch.mockRejectedValue(new Error('Connection reset'))

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data).toHaveProperty('error', 'Connection reset')
  })
})
