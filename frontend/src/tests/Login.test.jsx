import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import Login from '../pages/Login'
import { I18nProvider } from '../i18n/I18nContext'

// Controllable auth mock — tests decide what `login()` resolves/rejects with.
const { loginMock, navigateMock } = vi.hoisted(() => ({
  loginMock: vi.fn(),
  navigateMock: vi.fn(),
}))

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    login: loginMock,
    logout: vi.fn(),
    hasRole: vi.fn(() => false),
    getUserDepartments: vi.fn(() => []),
  }),
}))

// Partial mock: keep Link/MemoryRouter real, observe navigation calls.
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, useNavigate: () => navigateMock }
})

const renderLogin = () =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <I18nProvider>
        <Login />
      </I18nProvider>
    </MemoryRouter>
  )

const typeCredentials = (email = 'user@mizero.rw', password = 'WrongPass1!') => {
  fireEvent.change(screen.getByPlaceholderText('Enter your email'), { target: { value: email } })
  fireEvent.change(screen.getByPlaceholderText('Enter your password'), { target: { value: password } })
}

// fireEvent.submit bypasses the browser's native `required` bubbles so the
// component's own validation path can be exercised.
const submitForm = () => fireEvent.submit(document.querySelector('form'))

describe('Login Page', () => {
  beforeEach(() => {
    loginMock.mockReset()
    navigateMock.mockReset()
    localStorage.clear()
  })

  it('renders the login form with all core elements', () => {
    renderLogin()

    expect(screen.getByText('VEYRO Inventory Hub')).toBeInTheDocument()
    expect(screen.getByText('Inventory Management System')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter your email')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter your password')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
    expect(screen.getByText(/veyro inventory hub v1\.0/i)).toBeInTheDocument()
  })

  it('has required email and password fields', () => {
    renderLogin()

    const emailInput = screen.getByPlaceholderText('Enter your email')
    const passwordInput = screen.getByPlaceholderText('Enter your password')

    expect(emailInput).toHaveAttribute('type', 'email')
    expect(emailInput).toBeRequired()
    expect(passwordInput).toHaveAttribute('type', 'password')
    expect(passwordInput).toBeRequired()
  })

  it('shows a clear error on 401 and stays on the login page', async () => {
    loginMock.mockRejectedValue({
      response: { status: 401, data: { message: 'Invalid email or password. 4 attempt(s) remaining before lockout.' } },
    })

    renderLogin()
    typeCredentials()
    submitForm()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Invalid email or password. Please check your credentials and try again.')
    // Must not echo the server's attempt counter — that would reveal the account exists.
    expect(screen.queryByText(/attempt\(s\) remaining/i)).not.toBeInTheDocument()
    expect(navigateMock).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeEnabled()
  })

  it('distinguishes a network error from bad credentials', async () => {
    loginMock.mockRejectedValue(new Error('Network Error'))

    renderLogin()
    typeCredentials()
    submitForm()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Unable to reach the server. Check your connection and try again.')
    expect(navigateMock).not.toHaveBeenCalled()
  })

  it('shows a server-side message for 5xx failures', async () => {
    loginMock.mockRejectedValue({ response: { status: 500, data: { message: 'Server error during login.' } } })

    renderLogin()
    typeCredentials()
    submitForm()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The server could not complete the sign-in. Please try again shortly.')
    expect(navigateMock).not.toHaveBeenCalled()
  })

  it('shows the lockout message on 429', async () => {
    loginMock.mockRejectedValue({
      response: { status: 429, data: { message: 'Too many login attempts. Please try again after 15 minutes.' } },
    })

    renderLogin()
    typeCredentials()
    submitForm()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Too many login attempts. Please try again after 15 minutes.')
    expect(navigateMock).not.toHaveBeenCalled()
  })

  it('validates empty fields without calling the API', async () => {
    renderLogin()
    submitForm()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Please enter both your email and password.')
    expect(loginMock).not.toHaveBeenCalled()
    expect(navigateMock).not.toHaveBeenCalled()
  })

  it('ignores a second submit while the first is still in flight', async () => {
    loginMock.mockReturnValue(new Promise(() => {})) // never settles

    renderLogin()
    typeCredentials()

    submitForm()
    submitForm()
    submitForm()

    expect(loginMock).toHaveBeenCalledTimes(1)
    expect(loginMock).toHaveBeenCalledWith('user@mizero.rw', 'WrongPass1!')

    const button = screen.getByRole('button', { name: /signing in/i })
    expect(button).toBeDisabled()
  })

  it('redirects to the dashboard on success with no error shown', async () => {
    loginMock.mockResolvedValue({ user: { role: 'admin', must_change_password: false } })

    renderLogin()
    typeCredentials()
    submitForm()

    expect(await screen.findByRole('button', { name: /sign in/i })).toBeEnabled()
    expect(navigateMock).toHaveBeenCalledWith('/dashboard')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('clears the previous error when the user edits a field, then logs in', async () => {
    loginMock.mockRejectedValueOnce({ response: { status: 401, data: { message: 'Invalid email or password.' } } })

    renderLogin()
    typeCredentials()
    submitForm()
    expect(await screen.findByRole('alert')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Enter your password'), { target: { value: 'CorrectPass1!' } })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    loginMock.mockResolvedValueOnce({ user: { role: 'admin', must_change_password: false } })
    submitForm()

    expect(await screen.findByRole('button', { name: /sign in/i })).toBeEnabled()
    expect(navigateMock).toHaveBeenCalledWith('/dashboard')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
