import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { GlassCard, SmartTooltip, LiquidContainer } from '@/components/ui/PremiumCards'

describe('GlassCard', () => {
  it('renders its children', () => {
    render(<GlassCard><span>Inner</span></GlassCard>)
    expect(screen.getByText('Inner')).toBeInTheDocument()
  })

  it('applies custom className alongside base classes', () => {
    const { container } = render(<GlassCard className="my-extra">x</GlassCard>)
    const el = container.firstChild as HTMLElement
    expect(el.className).toContain('my-extra')
    expect(el.className).toContain('glass-card-premium')
  })

  it('uses card-glow class when aurora is false (default)', () => {
    const { container } = render(<GlassCard>x</GlassCard>)
    expect((container.firstChild as HTMLElement).className).toContain('card-glow')
  })

  it('uses card-aurora class when aurora is true', () => {
    const { container } = render(<GlassCard aurora>x</GlassCard>)
    expect((container.firstChild as HTMLElement).className).toContain('card-aurora')
  })

  it('handles mouse move and leave without crashing', () => {
    const { container } = render(<GlassCard>x</GlassCard>)
    const el = container.firstChild as HTMLElement
    fireEvent.mouseMove(el, { clientX: 10, clientY: 10 })
    fireEvent.mouseLeave(el)
    expect(el.style.transform).toContain('perspective')
  })
})

describe('SmartTooltip', () => {
  it('renders its children', () => {
    render(<SmartTooltip content="Tip">trigger</SmartTooltip>)
    expect(screen.getByText('trigger')).toBeInTheDocument()
  })

  it('does not show tooltip content by default', () => {
    render(<SmartTooltip content="Tip text">trigger</SmartTooltip>)
    expect(screen.queryByText('Tip text')).toBeNull()
  })

  it('shows tooltip content on hover', () => {
    render(<SmartTooltip content="Tip text">trigger</SmartTooltip>)
    fireEvent.mouseEnter(screen.getByText('trigger'))
    expect(screen.getByText('Tip text')).toBeInTheDocument()
  })

  it('shows the insight when provided and hovered', () => {
    render(<SmartTooltip content="Tip" insight="Helpful insight">trigger</SmartTooltip>)
    fireEvent.mouseEnter(screen.getByText('trigger'))
    expect(screen.getByText('Helpful insight')).toBeInTheDocument()
  })

  it('hides tooltip again on mouse leave', () => {
    render(<SmartTooltip content="Tip text">trigger</SmartTooltip>)
    const trigger = screen.getByText('trigger')
    fireEvent.mouseEnter(trigger)
    expect(screen.getByText('Tip text')).toBeInTheDocument()
    fireEvent.mouseLeave(trigger)
    expect(screen.queryByText('Tip text')).toBeNull()
  })

  it('supports bottom position without crashing', () => {
    render(<SmartTooltip content="Tip text" position="bottom">trigger</SmartTooltip>)
    fireEvent.mouseEnter(screen.getByText('trigger'))
    expect(screen.getByText('Tip text')).toBeInTheDocument()
  })
})

describe('LiquidContainer', () => {
  it('renders children with the liquid-morph class', () => {
    const { container } = render(<LiquidContainer>body</LiquidContainer>)
    const el = container.firstChild as HTMLElement
    expect(el.className).toContain('liquid-morph')
    expect(screen.getByText('body')).toBeInTheDocument()
  })

  it('appends custom className', () => {
    const { container } = render(<LiquidContainer className="extra">x</LiquidContainer>)
    expect((container.firstChild as HTMLElement).className).toContain('extra')
  })
})
