import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { HiOutlineExclamationCircle } from 'react-icons/hi';
import { ArrowLeft, ShieldCheck, Activity, Layers } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { useI18n } from '../i18n/I18nContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();

  /**
   * Turn a failed login into a message the user can act on.
   * A 401 always shows the generic invalid-credentials text: the server must not
   * reveal (and the UI must not repeat) whether the email exists or how many
   * attempts are left on that account.
   */
  const describeLoginError = (err) => {
    if (!err?.response) {
      return t('Unable to reach the server. Check your connection and try again.');
    }

    const { status, data } = err.response;

    if (status === 401) return t('Invalid email or password. Please check your credentials and try again.');
    if (status === 429) return t(data?.message || 'Too many login attempts. Please try again later.');
    if (status === 403) return t(data?.message || 'Account is deactivated. Contact administrator.');
    if (status >= 500) return t('The server could not complete the sign-in. Please try again shortly.');
    return t(data?.message || 'Login failed. Please check your credentials.');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Guard against a second submit landing before React re-renders the
    // disabled button (double-click / Enter key repeat).
    if (submittingRef.current) return;

    if (!email.trim() || !password) {
      setError(t('Please enter both your email and password.'));
      return;
    }

    submittingRef.current = true;
    setError('');
    setLoading(true);
    try {
      const data = await login(email.trim(), password);
      toast.success(t('Login successful'));
      if (data.must_change_password || data.user?.must_change_password) {
        navigate('/force-password-change');
      } else {
        navigate('/dashboard');
      }
    } catch (error) {
      setError(describeLoginError(error));
      // Shake animation trigger — brief class toggle on the card
      const card = document.getElementById('login-card');
      if (card) {
        card.classList.remove('animate-slide-up');
        // Force reflow
        void card.offsetWidth;
        card.classList.add('animate-head-shake');
        setTimeout(() => card.classList.remove('animate-head-shake'), 500);
      }
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const highlights = [
    { icon: Activity, label: t('Real-time stock visibility') },
    { icon: Layers, label: t('Department-level control') },
    { icon: ShieldCheck, label: t('Role-based access') },
  ];

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: 'var(--bg-primary)' }}>
      {/* Brand panel — desktop */}
      <aside
        className="hidden lg:flex lg:w-[46%] xl:w-1/2 flex-col justify-between p-12 xl:p-16 relative"
        style={{ backgroundColor: '#080B12', borderRight: '1px solid rgba(255, 255, 255, 0.06)' }}
      >
        <Link to="/" className="inline-flex w-fit focus:outline-none focus-visible:ring-2 focus-visible:ring-[#287BFF] rounded-md" aria-label={t('Go to home page')}>
          <BrandLogo size="md" inverted />
        </Link>

        <div className="max-w-lg">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] mb-5" style={{ color: '#287BFF' }}>
            {t('Inventory Intelligence Platform')}
          </p>
          <h1 className="font-display text-5xl xl:text-6xl font-semibold leading-[1.05] tracking-tight" style={{ color: '#F4F7FC' }}>
            Everything.
            <span className="block" style={{ color: '#8996AA' }}>Under control.</span>
          </h1>
          <p className="mt-7 text-base leading-relaxed max-w-md" style={{ color: '#8996AA' }}>
            {t('One clear view of your stock, departments, budgets, and reports — built for teams that need every item accounted for.')}
          </p>

          <ul className="mt-10 space-y-3.5">
            {highlights.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3 text-sm" style={{ color: '#D2DAE6' }}>
                <span
                  className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'rgba(40, 123, 255, 0.14)', color: '#5A9CFF' }}
                >
                  <Icon className="w-4 h-4" strokeWidth={1.8} />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs" style={{ color: '#8996AA' }}>
          VEYRO Inventory Hub · {t('Everything. Under control.')}
        </p>
      </aside>

      {/* Authentication panel */}
      <div className="flex-1 flex flex-col min-h-screen">
        <div className="flex items-center justify-between gap-3 p-4 sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium transition-colors text-[var(--text-muted)] hover:text-[var(--primary)]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('Back to Home')}</span>
          </Link>
          <LanguageSwitcher />
        </div>

        <div className="flex-1 flex items-center justify-center px-4 pb-10">
          <div className="w-full max-w-md animate-slide-up">
            {/* Mobile brand */}
            <div className="text-center mb-8 lg:hidden">
              <div className="inline-flex justify-center mb-4">
                <BrandLogo variant="mark" size="lg" />
              </div>
              <p className="font-display text-xl font-bold tracking-[0.24em]" style={{ color: 'var(--text-primary)' }}>
                VEYRO
              </p>
            </div>

            <div className="mb-7">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight leading-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                VEYRO Inventory Hub
              </h2>
              <p className="mt-2 text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
                {t('Inventory Management System')}
              </p>
            </div>

            {/* Login Card */}
            <div
              id="login-card"
              className="card p-6 sm:p-8"
              style={{ boxShadow: 'var(--shadow-sm)' }}
            >
              <h3 className="text-lg font-semibold mb-6" style={{ color: 'var(--text-primary)' }}>{t('Sign In')}</h3>

              {/* Inline Error */}
              <div className={`overflow-hidden transition-all duration-300 ease-in-out ${
                error ? 'max-h-24 opacity-100 mb-5' : 'max-h-0 opacity-0 mb-0'
              }`} aria-live="polite">
                <div className="flex items-start gap-2.5 p-3 rounded-lg text-sm font-medium animate-slide-down"
                  role={error ? 'alert' : undefined}
                  style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', color: 'var(--accent-red)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                  <HiOutlineExclamationCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="form-label" htmlFor="email">{t('Email')}</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    className="form-input focus-ring"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (error) setError(''); }}
                    placeholder={t('Enter your email')}
                    autoComplete="email"
                    autoFocus
                    required
                    disabled={loading}
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="password">{t('Password')}</label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    className="form-input focus-ring"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (error) setError(''); }}
                    placeholder={t('Enter your password')}
                    autoComplete="current-password"
                    required
                    disabled={loading}
                  />
                </div>

                <button
                  type="submit"
                  className="btn-primary w-full py-2.5 flex items-center justify-center gap-2.5 text-sm font-semibold"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>{t('Signing in...')}</span>
                    </>
                  ) : (
                    t('Sign In')
                  )}
                </button>
              </form>

              <div className="mt-6 pt-4 border-t text-center" style={{ borderColor: 'var(--border-color)' }}>
                <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>{t('secure login')}</span>
              </div>
            </div>

            <p className="text-center text-xs mt-6" style={{ color: 'var(--text-disabled)' }}>
              VEYRO Inventory Hub v1.0
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
