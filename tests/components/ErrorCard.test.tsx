import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import ErrorCard from '@/components/ui/ErrorCard'

describe('ErrorCard', () => {
  it('renders the error message', () => {
    render(<ErrorCard message="Failed to load data" />)
    expect(screen.getByText('Failed to load data')).toBeInTheDocument()
  })

  it('renders the static helper text', () => {
    render(<ErrorCard message="Boom" />)
    expect(screen.getByText('The data source may be temporarily unavailable.')).toBeInTheDocument()
  })

  it('does not render a retry button when onRetry is omitted', () => {
    render(<ErrorCard message="Boom" />)
    expect(screen.queryByRole('button', { name: 'Try Again' })).toBeNull()
  })

  it('renders a retry button when onRetry is provided', () => {
    render(<ErrorCard message="Boom" onRetry={() => {}} />)
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument()
  })

  it('invokes onRetry when the button is clicked', () => {
    const onRetry = vi.fn()
    render(<ErrorCard message="Boom" onRetry={onRetry} />)
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('renders an empty message without crashing', () => {
    const { container } = render(<ErrorCard message="" />)
    expect(container.firstChild).toBeTruthy()
  })
})
