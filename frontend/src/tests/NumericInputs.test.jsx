import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Requests from '../pages/Requests'
import { toInt, toNumber } from '../utils/numeric'

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }))

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 4, full_name: 'Staff User', role: 'staff', role_name: 'staff' },
    loading: false,
    hasRole: vi.fn((...roles) => roles.includes('staff')),
    getUserDepartments: vi.fn(() => [1]),
    login: vi.fn(),
    logout: vi.fn(),
  }),
}))

vi.mock('../services/api', () => ({
  default: {
    get: mockGet,
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}))

const renderRequests = () =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Requests />
    </MemoryRouter>
  )

describe('Numeric form inputs', () => {
  beforeEach(() => {
    mockGet.mockReset()
    mockGet.mockImplementation((url) => {
      if (url === '/requests') {
        return Promise.resolve({ data: { records: [], pagination: { page: 1, pages: 1, total: 0, limit: 20 } } })
      }
      if (url === '/departments') return Promise.resolve({ data: [{ id: 1, name: 'IT' }] })
      if (url === '/items') return Promise.resolve({ data: { items: [] } })
      return Promise.resolve({ data: [] })
    })
  })

  it('starts empty and never prefixes typed digits with a zero', async () => {
    renderRequests()

    fireEvent.click(await screen.findByText('New Request'))

    const quantity = await screen.findByPlaceholderText('e.g. 5')
    expect(quantity).toHaveValue(null)
    expect(quantity.value).toBe('')

    fireEvent.change(quantity, { target: { value: '1' } })
    expect(quantity.value).toBe('1')

    fireEvent.change(quantity, { target: { value: '12' } })
    expect(quantity.value).toBe('12')

    fireEvent.change(quantity, { target: { value: '123' } })
    expect(quantity.value).toBe('123')

    // Clearing and re-entering works normally
    fireEvent.change(quantity, { target: { value: '' } })
    expect(quantity.value).toBe('')
    fireEvent.change(quantity, { target: { value: '7' } })
    expect(quantity.value).toBe('7')
  })

  it('rejects an empty quantity on submit (required)', async () => {
    renderRequests()

    fireEvent.click(await screen.findByText('New Request'))

    const quantity = await screen.findByPlaceholderText('e.g. 5')
    expect(quantity).toBeRequired()
    expect(quantity).toHaveAttribute('min', '1')
    expect(quantity.validity.valid).toBe(false)
  })
})

describe('numeric helpers', () => {
  it('converts form strings to numbers for API payloads', () => {
    expect(toInt('123')).toBe(123)
    expect(toInt('')).toBe(0)
    expect(toInt(null)).toBe(0)
    expect(toInt('abc')).toBe(0)
    expect(toNumber('12.5')).toBe(12.5)
    expect(toNumber('', 0)).toBe(0)
  })
})
