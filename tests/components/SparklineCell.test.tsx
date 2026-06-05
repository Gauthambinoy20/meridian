import { describe, it, expect, beforeAll } from 'vitest'
import { render } from '@testing-library/react'
import SparklineCell from '@/components/ui/SparklineCell'

// recharts' ResponsiveContainer relies on ResizeObserver, which jsdom lacks.
beforeAll(() => {
  if (!('ResizeObserver' in globalThis)) {
    // @ts-expect-error - jsdom missing
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
})

describe('SparklineCell', () => {
  it('returns null for empty data', () => {
    const { container } = render(<SparklineCell data={[]} isUp />)
    expect(container.firstChild).toBeNull()
  })

  it('returns null when data is undefined', () => {
    const { container } = render(
      <SparklineCell data={undefined as unknown as number[]} isUp />
    )
    expect(container.firstChild).toBeNull()
  })

  it('renders a sized container for non-empty data', () => {
    const { container } = render(
      <SparklineCell data={[1, 2, 3, 4, 5]} isUp />
    )
    const wrapper = container.firstChild as HTMLElement
    expect(wrapper).toBeTruthy()
    expect(wrapper.style.width).toBe('80px')
    expect(wrapper.style.height).toBe('32px')
  })

  it('honors custom width and height', () => {
    const { container } = render(
      <SparklineCell data={[1, 2, 3]} isUp width={120} height={40} />
    )
    const wrapper = container.firstChild as HTMLElement
    expect(wrapper.style.width).toBe('120px')
    expect(wrapper.style.height).toBe('40px')
  })

  it('renders for a down trend without crashing', () => {
    const { container } = render(
      <SparklineCell data={[5, 4, 3, 2, 1]} isUp={false} />
    )
    expect(container.firstChild).toBeTruthy()
  })

  it('handles a large data set (sampling branch) without crashing', () => {
    const big = Array.from({ length: 200 }, (_, i) => i)
    const { container } = render(<SparklineCell data={big} isUp />)
    expect(container.firstChild).toBeTruthy()
  })
})
