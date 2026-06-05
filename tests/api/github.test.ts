import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock global fetch before importing the route handler
const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

import { GET } from '@/app/api/github/route'

function makeRepo(overrides = {}) {
  return {
    id: 1,
    name: 'cool-repo',
    full_name: 'octocat/cool-repo',
    description: 'A cool repo',
    html_url: 'https://github.com/octocat/cool-repo',
    stargazers_count: 1234,
    forks_count: 56,
    language: 'TypeScript',
    owner: { avatar_url: 'https://example.com/avatar.png', login: 'octocat' },
    created_at: '2026-06-01T00:00:00Z',
    ...overrides,
  }
}

describe('GET /api/github', () => {
  beforeEach(() => {
    mockFetch.mockReset()
  })

  it('returns trending repos and language breakdown on success', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          makeRepo(),
          makeRepo({ id: 2, name: 'py-repo', full_name: 'octocat/py-repo', language: 'Python' }),
        ],
      }),
    })

    const response = await GET()
    const data = await response.json()

    expect(data).toHaveProperty('trending')
    expect(data).toHaveProperty('languageBreakdown')
    expect(Array.isArray(data.trending)).toBe(true)
    expect(data.trending.length).toBe(2)
    expect(data.trending[0].id).toBe(1)
    expect(data.trending[0].full_name).toBe('octocat/cool-repo')
  })

  it('maps repo fields to the expected shape', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [makeRepo()] }),
    })

    const response = await GET()
    const data = await response.json()
    const repo = data.trending[0]

    expect(repo).toHaveProperty('id')
    expect(repo).toHaveProperty('name')
    expect(repo).toHaveProperty('full_name')
    expect(repo).toHaveProperty('description')
    expect(repo).toHaveProperty('html_url')
    expect(repo).toHaveProperty('stargazers_count')
    expect(repo).toHaveProperty('forks_count')
    expect(repo).toHaveProperty('language')
    expect(repo).toHaveProperty('created_at')
    expect(repo.owner).toEqual({ avatar_url: 'https://example.com/avatar.png', login: 'octocat' })
    expect(typeof repo.stargazers_count).toBe('number')
  })

  it('computes language breakdown sorted by count desc', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        items: [
          makeRepo({ id: 1, language: 'TypeScript' }),
          makeRepo({ id: 2, language: 'TypeScript' }),
          makeRepo({ id: 3, language: 'Python' }),
        ],
      }),
    })

    const response = await GET()
    const data = await response.json()

    expect(data.languageBreakdown[0]).toEqual({ name: 'TypeScript', count: 2 })
    expect(data.languageBreakdown[1]).toEqual({ name: 'Python', count: 1 })
  })

  it('buckets null language under "Unknown"', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ items: [makeRepo({ language: null })] }),
    })

    const response = await GET()
    const data = await response.json()

    expect(data.languageBreakdown).toEqual([{ name: 'Unknown', count: 1 }])
  })

  it('returns empty arrays when items is missing', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
    })

    const response = await GET()
    const data = await response.json()

    expect(data.trending).toEqual([])
    expect(data.languageBreakdown).toEqual([])
  })

  it('returns 500 error when GitHub API is not ok', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ message: 'rate limited' }),
    })

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('GitHub API error')
    expect(data.status).toBe(500)
  })

  it('returns 500 error and does not crash on network failure', async () => {
    mockFetch.mockRejectedValue(new Error('Network down'))

    const response = await GET()
    const data = await response.json()

    expect(response.status).toBe(500)
    expect(data.error).toBe('Network down')
  })
})
