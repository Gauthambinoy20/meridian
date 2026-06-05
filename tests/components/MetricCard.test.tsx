import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import MetricCard from '@/components/ui/MetricCard'

describe('MetricCard', () => {
  it('renders the label', () => {
    render(<MetricCard label="Test Metric" value="1,234" />)
    expect(screen.getByText('Test Metric')).toBeInTheDocument()
  })

  it('renders the string value when no numeric prop', () => {
    render(<MetricCard label="Countries" value="195" />)
    expect(screen.getByText('195')).toBeInTheDocument()
  })

  it('renders AnimatedNumber when numeric prop is provided', () => {
    const { container } = render(
      <MetricCard label="Market Cap" value="$1.2T" numeric={1200000000000} />
    )
    // AnimatedNumber renders inside the value container
    const valueContainer = container.querySelector('.text-2xl')
    expect(valueContainer).toBeTruthy()
  })

  it('renders sub text when provided', () => {
    render(<MetricCard label="APIs" value="205" sub="103 free" />)
    expect(screen.getByText('103 free')).toBeInTheDocument()
  })

  it('applies custom accent color', () => {
    const { container } = render(
      <MetricCard label="Test" value="100" accent="#ef4444" />
    )
    const valueEl = container.querySelector('.text-2xl')
    expect(valueEl).toBeTruthy()
    // JSDOM converts hex to rgb
    const style = valueEl?.getAttribute('style') ?? ''
    expect(style).toContain('color')
  })

  it('renders glow effect when glow prop is true', () => {
    const { container } = render(
      <MetricCard label="Glow" value="42" glow accent="#10b981" />
    )
    // The glow line is a div with h-[2px]
    const glowLine = container.querySelector('.h-\\[2px\\]')
    expect(glowLine).toBeTruthy()
  })

  it('does not render glow by default', () => {
    const { container } = render(
      <MetricCard label="No Glow" value="42" />
    )
    const glowLine = container.querySelector('.h-\\[2px\\]')
    expect(glowLine).toBeNull()
  })

  it('renders consistently (snapshot)', () => {
    const { container } = render(
      <MetricCard label="Earthquakes" value="2,345" accent="#eab308" />
    )
    expect(container.innerHTML).toMatchSnapshot()
  })

  describe('additional branches', () => {
    beforeEach(() => {
      // settle AnimatedNumber synchronously for format-based tests
      vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
        cb(performance.now() + 2000)
        return 0
      })
    })

    it('applies a custom format function to the numeric value', () => {
      const { container } = render(
        <MetricCard
          label="Cap"
          value="fallback"
          numeric={42}
          format={(n) => `$${n}`}
        />
      )
      // string fallback must NOT be rendered when numeric is provided
      expect(container.textContent).not.toContain('fallback')
      expect(container.textContent).toContain('$')
    })

    it('does not render the insight tooltip by default', () => {
      render(<MetricCard label="L" value="1" insight="Trending up" />)
      expect(screen.queryByText('Trending up')).toBeNull()
    })

    it('shows the insight tooltip on mouse enter', () => {
      const { container } = render(
        <MetricCard label="L" value="1" insight="Trending up" />
      )
      fireEvent.mouseEnter(container.firstChild as HTMLElement)
      expect(screen.getByText('Trending up')).toBeInTheDocument()
    })

    it('does not show a tooltip on hover when no insight is given', () => {
      const { container } = render(<MetricCard label="L" value="1" />)
      fireEvent.mouseEnter(container.firstChild as HTMLElement)
      // brain emoji marker only appears with an insight
      expect(screen.queryByText('🧠')).toBeNull()
    })

    it('hides the insight again on mouse leave', () => {
      const { container } = render(
        <MetricCard label="L" value="1" insight="Trending up" />
      )
      const card = container.firstChild as HTMLElement
      fireEvent.mouseEnter(card)
      expect(screen.getByText('Trending up')).toBeInTheDocument()
      fireEvent.mouseLeave(card)
      expect(screen.queryByText('Trending up')).toBeNull()
    })

    it('updates tilt on mouse move without crashing', () => {
      const { container } = render(<MetricCard label="L" value="1" />)
      const card = container.firstChild as HTMLElement
      fireEvent.mouseMove(card, { clientX: 5, clientY: 5 })
      expect(card.style.transform).toContain('perspective')
    })
  })
})
