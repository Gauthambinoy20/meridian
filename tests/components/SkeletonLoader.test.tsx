import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import SkeletonLoader, { SkeletonMorph } from '@/components/ui/SkeletonLoader'

describe('SkeletonLoader', () => {
  it('renders the default variant with the loading message', () => {
    render(<SkeletonLoader />)
    expect(screen.getByText('Loading data...')).toBeInTheDocument()
  })

  it('renders a custom message in the default variant', () => {
    render(<SkeletonLoader message="Fetching..." />)
    expect(screen.getByText('Fetching...')).toBeInTheDocument()
  })

  it('renders 6 skeleton items in the cards variant', () => {
    const { container } = render(<SkeletonLoader variant="cards" />)
    expect(container.querySelectorAll('.skeleton-morph-item').length).toBe(6)
  })

  it('renders 8 bars in the chart variant', () => {
    const { container } = render(<SkeletonLoader variant="chart" />)
    // 8 bars + 1 header shimmer = 9 shimmer elements
    expect(container.querySelectorAll('.skeleton-shimmer-enhanced').length).toBe(9)
  })

  it('renders 5 rows in the table variant', () => {
    const { container } = render(<SkeletonLoader variant="table" />)
    // header shimmer (1) + 4 shimmers per row * 5 rows = 21
    expect(container.querySelectorAll('.skeleton-shimmer-enhanced').length).toBe(21)
  })

  it('applies the height prop to the default variant', () => {
    const { container } = render(<SkeletonLoader height={200} />)
    const wrapper = container.firstChild as HTMLElement
    expect(wrapper.style.height).toBe('200px')
  })
})

describe('SkeletonMorph', () => {
  it('renders the skeleton while loading', () => {
    render(
      <SkeletonMorph loading skeleton={<div>SKELETON</div>}>
        <div>CONTENT</div>
      </SkeletonMorph>
    )
    expect(screen.getByText('SKELETON')).toBeInTheDocument()
    // children are not rendered while loading
    expect(screen.queryByText('CONTENT')).toBeNull()
  })

  it('renders children when not loading', () => {
    render(
      <SkeletonMorph loading={false} skeleton={<div>SKELETON</div>}>
        <div>CONTENT</div>
      </SkeletonMorph>
    )
    expect(screen.getByText('CONTENT')).toBeInTheDocument()
    // skeleton node still in DOM (faded out) but children visible
  })
})
