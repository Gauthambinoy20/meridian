import { describe, it, expect } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'
import DataTable from '@/components/ui/DataTable'

interface Row {
  name: string
  score: number
}

const columns = [
  { key: 'name', label: 'Name', render: (r: Row) => r.name },
  { key: 'score', label: 'Score', render: (r: Row) => r.score, sortValue: (r: Row) => r.score },
]

const data: Row[] = [
  { name: 'Alpha', score: 30 },
  { name: 'Bravo', score: 10 },
  { name: 'Charlie', score: 20 },
]

describe('DataTable', () => {
  it('renders column headers', () => {
    render(<DataTable data={data} columns={columns} />)
    expect(screen.getByText('Name')).toBeInTheDocument()
    expect(screen.getByText('Score')).toBeInTheDocument()
  })

  it('renders a row per data item', () => {
    const { container } = render(<DataTable data={data} columns={columns} />)
    const rows = container.querySelectorAll('tbody tr')
    expect(rows.length).toBe(3)
  })

  it('renders cell values via the render fn', () => {
    render(<DataTable data={data} columns={columns} />)
    expect(screen.getByText('Alpha')).toBeInTheDocument()
    expect(screen.getByText('Bravo')).toBeInTheDocument()
  })

  it('renders an empty body for empty data', () => {
    const { container } = render(<DataTable data={[]} columns={columns} />)
    expect(container.querySelectorAll('tbody tr').length).toBe(0)
    // headers still present
    expect(screen.getByText('Name')).toBeInTheDocument()
  })

  it('respects maxRows', () => {
    const many: Row[] = Array.from({ length: 100 }, (_, i) => ({ name: `R${i}`, score: i }))
    const { container } = render(<DataTable data={many} columns={columns} maxRows={5} />)
    expect(container.querySelectorAll('tbody tr').length).toBe(5)
  })

  it('sorts descending then ascending when a sortable header is clicked', () => {
    const { container } = render(<DataTable data={data} columns={columns} />)
    const scoreHeader = screen.getByText('Score')

    // First click -> descending (sortAsc false): 30, 20, 10
    fireEvent.click(scoreHeader)
    let firstRow = container.querySelector('tbody tr') as HTMLElement
    expect(within(firstRow).getByText('30')).toBeInTheDocument()

    // Second click -> ascending: 10, 20, 30
    fireEvent.click(scoreHeader)
    firstRow = container.querySelector('tbody tr') as HTMLElement
    expect(within(firstRow).getByText('10')).toBeInTheDocument()
  })

  it('shows a sort indicator on the active column', () => {
    render(<DataTable data={data} columns={columns} />)
    const scoreHeader = screen.getByText('Score')
    fireEvent.click(scoreHeader)
    // descending indicator
    expect(screen.getByText('▼')).toBeInTheDocument()
    fireEvent.click(scoreHeader)
    expect(screen.getByText('▲')).toBeInTheDocument()
  })

  it('does not sort when clicking a column without sortValue', () => {
    const { container } = render(<DataTable data={data} columns={columns} />)
    fireEvent.click(screen.getByText('Name'))
    // order unchanged; first row still Alpha
    const firstRow = container.querySelector('tbody tr') as HTMLElement
    expect(within(firstRow).getByText('Alpha')).toBeInTheDocument()
    // no indicator rendered
    expect(screen.queryByText('▼')).toBeNull()
    expect(screen.queryByText('▲')).toBeNull()
  })

  it('triggers hover handlers without crashing', () => {
    const { container } = render(<DataTable data={data} columns={columns} />)
    const row = container.querySelector('tbody tr') as HTMLElement
    fireEvent.mouseEnter(row)
    fireEvent.mouseLeave(row)
    expect(row).toBeTruthy()
  })
})
