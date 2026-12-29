import { useState, useCallback, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, ChartPie, FileText, Package, ArrowDownToLine, ArrowUpFromLine,
  SlidersHorizontal, Truck, ClipboardList, Undo2, ClipboardCheck, RotateCcw,
  ShieldAlert, Wallet, Building2, Users, Bell, Activity, Menu, X, ChevronDown,
  LogOut, User, Sun, Moon, PanelLeftClose, PanelLeftOpen,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import NotificationBell from '../components/NotificationBell';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n/I18nContext';

const MENU_GROUPS = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['super_admin', 'admin', 'stock_manager', 'staff'] },
      { label: 'Analytics', path: '/analytics', icon: ChartPie, roles: ['super_admin', 'admin', 'stock_manager'] },
      { label: 'Reports', path: '/reports', icon: FileText, roles: ['super_admin', 'admin', 'stock_manager'] },
    ]
  },
  {
    label: 'Inventory',
    items: [
      { label: 'Inventory', path: '/inventory', icon: Package, roles: ['super_admin', 'admin', 'stock_manager', 'staff'] },
      { label: 'Stock In', path: '/stock-in', icon: ArrowDownToLine, roles: ['super_admin', 'admin', 'stock_manager'] },
      { label: 'Stock Out', path: '/stock-out', icon: ArrowUpFromLine, roles: ['super_admin', 'admin', 'stock_manager'] },
      { label: 'Adjustments', path: '/adjustments', icon: SlidersHorizontal, roles: ['super_admin', 'admin', 'stock_manager'] },
      { label: 'Suppliers', path: '/suppliers', icon: Truck, roles: ['super_admin', 'admin', 'stock_manager'] },
    ]
  },
  {
    label: 'Operations',
    items: [
      { label: 'Borrowings', path: '/borrowings', icon: ClipboardList, roles: ['super_admin', 'admin', 'stock_manager'] },
      { label: 'Returns', path: '/returns', icon: Undo2, roles: ['super_admin', 'admin', 'stock_manager'] },
      { label: 'Requests', path: '/requests', icon: ClipboardCheck, roles: ['super_admin', 'admin', 'stock_manager', 'staff'] },
      { label: 'Leftovers', path: '/leftovers', icon: RotateCcw, roles: ['super_admin', 'admin', 'stock_manager'] },
      { label: 'Damage & Loss', path: '/damage-liabilities', icon: ShieldAlert, roles: ['super_admin', 'admin', 'stock_manager'] },
    ]
  },
  {
    label: 'Finance',
    items: [
      { label: 'Budget', path: '/budget', icon: Wallet, roles: ['super_admin', 'admin'] },
    ]
  },
  {
    label: 'Organization',
    items: [
      { label: 'Departments', path: '/departments', icon: Building2, roles: ['super_admin', 'admin'] },
      { label: 'Users', path: '/users', icon: Users, roles: ['super_admin', 'admin'] },
    ]
  },
  {
    label: 'Monitoring',
    items: [
      { label: 'Notifications', path: '/notifications', icon: Bell, roles: ['super_admin', 'admin', 'stock_manager', 'staff'] },
      { label: 'Activity Logs', path: '/activity-logs', icon: Activity, roles: ['super_admin', 'admin', 'stock_manager'] },
    ]
  },
];

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/analytics': 'Analytics',
  '/reports': 'Reports',
  '/inventory': 'Inventory',
  '/stock-in': 'Stock In',
  '/stock-out': 'Stock Out',
  '/adjustments': 'Adjustments',
  '/suppliers': 'Suppliers',
  '/borrowings': 'Borrowings',
  '/returns': 'Returns',
  '/requests': 'Requests',
  '/leftovers': 'Leftovers',
  '/damage-liabilities': 'Damage & Loss',
  '/budget': 'Budget',
  '/departments': 'Departments',
  '/users': 'Users',
  '/notifications': 'Notifications',
  '/activity-logs': 'Activity Logs',
  '/profile': 'Profile',
};

export default function MainLayout({ children }) {
  const { user, logout, hasRole } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const { t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('mizero_sidebar_collapsed') === '1'; } catch { return false; }
  });
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try { localStorage.setItem('mizero_sidebar_collapsed', next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const handleLogout = useCallback(() => {
    setUserMenuOpen(false);
    logout();
    navigate('/');
  }, [logout, navigate]);

  useEffect(() => {
    setUserMenuOpen(false);
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function onClickOutside(e) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    }
    function onEscape(e) {
      if (e.key === 'Escape') { setUserMenuOpen(false); setSidebarOpen(false); }
    }
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onEscape);
    };
  }, []);

  const roleLabel = t((user?.role || user?.role_name || 'staff').replace(/_/g, ' '));
  const pageTitle = t(PAGE_TITLES[location.pathname] || 'Dashboard');
  const sidebarWidth = collapsed ? 'lg:w-[72px]' : 'lg:w-64';

  return (
    <div className="flex h-screen" style={{ backgroundColor: 'var(--bg-primary)' }}>
      {/* Mobile overlay */}
      <div
        className={`fixed inset-0 z-20 lg:hidden ${sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        style={{ backgroundColor: 'rgba(8, 11, 18, 0.7)', transition: 'opacity 0.2s ease' }}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-30 w-64 ${sidebarWidth} flex flex-col shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        style={{
          backgroundColor: 'var(--sidebar-bg)',
          borderRight: '1px solid var(--sidebar-border)',
          transition: 'transform 0.2s ease, width 0.2s ease',
        }}
      >
        {/* Brand */}
        <div className={`flex items-center h-16 shrink-0 ${collapsed ? 'lg:justify-center lg:px-2' : 'justify-between px-4'}`}
          style={{ borderBottom: '1px solid var(--sidebar-border)' }}>
          <Link to="/dashboard" className="flex items-center min-w-0" title="VEYRO Inventory Hub">
            <span className={collapsed ? 'lg:hidden' : ''}>
              <BrandLogo size="sm" inverted />
            </span>
            <span className={collapsed ? 'hidden lg:inline-flex' : 'hidden'}>
              <BrandLogo variant="mark" size="md" />
            </span>
          </Link>
          <button
            className="lg:hidden p-1.5 rounded-md"
            style={{ color: 'var(--sidebar-muted)' }}
            onClick={() => setSidebarOpen(false)}
            aria-label={t('Close')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-4 space-y-5 min-h-0">
          {MENU_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => item.roles.some((role) => hasRole(role)));
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.label}>
                <p
                  className={`px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${collapsed ? 'lg:px-0 lg:mb-2' : ''}`}
                  style={{ color: 'var(--sidebar-muted)', opacity: 0.75 }}
                >
                  <span className={collapsed ? 'lg:hidden' : ''}>{t(group.label)}</span>
                  {collapsed && <span className="hidden lg:block h-px w-6 mx-auto" style={{ backgroundColor: 'var(--sidebar-border)' }} aria-hidden="true" />}
                </p>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setSidebarOpen(false)}
                        title={collapsed ? t(item.label) : undefined}
                        className={`sidebar-link ${isActive ? 'active' : ''} ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
                      >
                        <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.8} />
                        <span className={`truncate ${collapsed ? 'lg:hidden' : ''}`}>{t(item.label)}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Sidebar footer: collapse control */}
        <div className="p-2 shrink-0 hidden lg:block" style={{ borderTop: '1px solid var(--sidebar-border)' }}>
          <button
            type="button"
            onClick={toggleCollapsed}
            className={`sidebar-link w-full ${collapsed ? 'justify-center px-0' : ''}`}
            title={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}
            aria-label={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}
          >
            {collapsed
              ? <PanelLeftOpen className="w-[18px] h-[18px] shrink-0" strokeWidth={1.8} />
              : <PanelLeftClose className="w-[18px] h-[18px] shrink-0" strokeWidth={1.8} />}
            <span className={collapsed ? 'hidden' : ''}>{t('Collapse sidebar')}</span>
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0 h-screen">
        {/* Top bar */}
        <header
          className="h-16 flex items-center justify-between gap-3 px-4 lg:px-6 shrink-0"
          style={{ backgroundColor: 'var(--card-bg)', borderBottom: '1px solid var(--border-color)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="lg:hidden p-2 rounded-md"
              style={{ color: 'var(--text-secondary)' }}
              onClick={() => setSidebarOpen(true)}
              aria-label={t('Open navigation')}
            >
              <Menu className="w-5 h-5" strokeWidth={1.8} />
            </button>
            <div className="min-w-0">
              <nav className="hidden sm:flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }} aria-label="Breadcrumb">
                <Link to="/dashboard" className="hover:underline">{t('Dashboard')}</Link>
                {location.pathname !== '/dashboard' && (
                  <>
                    <span aria-hidden="true">/</span>
                    <span style={{ color: 'var(--text-secondary)' }}>{pageTitle}</span>
                  </>
                )}
              </nav>
              <h2 className="text-sm font-semibold truncate font-display" style={{ color: 'var(--text-primary)' }}>
                {pageTitle}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 ml-auto shrink-0">
            <div className="hidden sm:block"><LanguageSwitcher /></div>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-md transition-colors"
              style={{ color: 'var(--text-muted)' }}
              title={dark ? t('Switch to light mode') : t('Switch to dark mode')}
              aria-label={dark ? t('Switch to light mode') : t('Switch to dark mode')}
            >
              {dark ? <Sun className="w-5 h-5" strokeWidth={1.8} /> : <Moon className="w-5 h-5" strokeWidth={1.8} />}
            </button>
            <NotificationBell />

            {/* User menu */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                className="flex items-center gap-2.5 pl-2 pr-2 py-1.5 rounded-md transition-colors"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                title={t('Account menu')}
              >
                <span
                  className="w-8 h-8 rounded-md flex items-center justify-center text-white text-xs font-semibold shrink-0"
                  style={{ backgroundColor: 'var(--primary)' }}
                >
                  {user?.full_name?.charAt(0)?.toUpperCase() || 'U'}
                </span>
                <span className="hidden md:block text-left leading-tight">
                  <span className="block text-sm font-medium max-w-[140px] truncate" style={{ color: 'var(--text-primary)' }}>
                    {user?.full_name || t('User')}
                  </span>
                  <span className="block text-[11px] capitalize truncate" style={{ color: 'var(--text-muted)' }}>
                    {roleLabel}
                  </span>
                </span>
                <ChevronDown className="w-4 h-4 hidden md:block" style={{ color: 'var(--text-muted)' }} />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-lg border py-1 z-50"
                  style={{
                    backgroundColor: 'var(--card-bg)',
                    borderColor: 'var(--border-color)',
                    boxShadow: 'var(--shadow-lg)',
                  }}
                >
                  <div className="px-3 py-2.5 border-b" style={{ borderColor: 'var(--border-color)' }}>
                    <p className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                      {user?.full_name || t('User')}
                    </p>
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                      {user?.email}
                    </p>
                    <p className="text-[11px] mt-1 capitalize font-medium" style={{ color: 'var(--primary)' }}>
                      {roleLabel}
                    </p>
                  </div>
                  <Link
                    to="/profile"
                    role="menuitem"
                    className="flex items-center gap-2.5 px-3 py-2 text-sm transition-colors"
                    style={{ color: 'var(--text-secondary)' }}
                    onClick={() => setUserMenuOpen(false)}
                  >
                    <User className="w-4 h-4" />
                    {t('Profile')}
                  </Link>
                  <div className="px-3 py-2 sm:hidden border-t" style={{ borderColor: 'var(--border-color)' }}>
                    <LanguageSwitcher />
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm transition-colors"
                    style={{ color: 'var(--accent-red)' }}
                  >
                    <LogOut className="w-4 h-4" />
                    {t('Logout')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="app-main flex-1 overflow-y-auto p-4 sm:p-6" style={{ backgroundColor: 'var(--bg-primary)' }}>
          <div className="mx-auto w-full max-w-[1440px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
