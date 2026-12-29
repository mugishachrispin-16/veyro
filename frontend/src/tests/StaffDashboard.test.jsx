import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import StaffDashboard from '../pages/StaffDashboard'

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }))

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 4, email: 'staff@mizero.com', full_name: 'Staff User', role: 'staff', role_name: 'staff' },
    loading: false,
    hasRole: vi.fn((...roles) => roles.includes('staff')),
    getUserDepartments: vi.fn(() => [1]),
    login: vi.fn(),
    logout: vi.fn(),
  }),
}))

vi.mock('../context/NotificationContext', () => ({
  useNotifications: () => ({ notifications: [], markAsRead: vi.fn(), unreadCount: 0 }),
}))

vi.mock('../services/api', () => ({
  default: { get: mockGet },
}))

const dashboardResponse = {
  my_requests_count: 9,
  my_pending_requests: 7,
  my_approved_requests: 2,
  my_rejected_requests: 5,
  my_allocated_requests: 1,
  my_partially_allocated_requests: 2,
  my_cancelled_requests: 0,
  my_outstanding_returns_count: 0,
  my_returns: [],
  total_inventory_value: 0,
}

const renderDashboard = () =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <StaffDashboard />
    </MemoryRouter>
  )

describe('StaffDashboard — My Requests counters', () => {
  beforeEach(() => {
    mockGet.mockReset()
  })

  it('renders the counters returned by the API instead of zeros', async () => {
    mockGet.mockResolvedValue({ data: dashboardResponse })

    renderDashboard()

    // Pending, Approved, Rejected and Allocated (allocated + partially allocated)
    expect(await screen.findByText('7')).toBeInTheDocument()
    expect(screen.getByText('2')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()

    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(screen.getByText('Approved')).toBeInTheDocument()
    expect(screen.getByText('Rejected')).toBeInTheDocument()
    expect(screen.getByText('Allocated')).toBeInTheDocument()
    expect(mockGet).toHaveBeenCalledWith('/dashboard')
  })

  it('shows an error instead of silently presenting zeros when the request fails', async () => {
    mockGet.mockRejectedValue({ response: { data: { message: 'Server error.' } } })

    renderDashboard()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Server error.')
    expect(screen.getByText('Retry')).toBeInTheDocument()
  })

  it('flags a response that does not contain staff statistics', async () => {
    mockGet.mockResolvedValue({ data: { total_items: 12 } })

    renderDashboard()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/statistics are unavailable/i)
  })
})
