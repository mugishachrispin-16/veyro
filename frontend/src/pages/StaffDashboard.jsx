import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import { useI18n } from '../i18n/I18nContext';
import { formatDate, formatDateOnly } from '../utils/format';

import {
  HiOutlineClipboardCheck, HiOutlinePlus, HiOutlineEye,
  HiOutlineBell, HiOutlineSupport, HiOutlineCube,
  HiOutlineCheckCircle, HiOutlineXCircle, HiOutlineClock,
  HiOutlineChevronRight, HiOutlineInformationCircle,
  HiOutlineExclamation, HiOutlineExclamationCircle
} from 'react-icons/hi';

function getTimeAgo(dateString, t) {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return t('just now');
  if (diffMins < 60) return t('{{count}} min ago', { count: diffMins });
  if (diffHours < 24) return t('{{count}} h ago', { count: diffHours });
  if (diffDays < 7) return t('{{count}} d ago', { count: diffDays });
  return formatDate(date);
}

const NOTIF_STYLES = {
  success: { icon: HiOutlineCheckCircle, color: 'var(--accent-green)', bg: 'rgba(34, 197, 94, 0.12)' },
  warning: { icon: HiOutlineExclamation, color: 'var(--accent-yellow)', bg: 'rgba(245, 158, 11, 0.12)' },
  info: { icon: HiOutlineInformationCircle, color: 'var(--primary)', bg: 'rgba(40, 123, 255, 0.12)' },
  danger: { icon: HiOutlineExclamationCircle, color: 'var(--accent-red)', bg: 'rgba(239, 68, 68, 0.12)' },
};

const MODULE_ROUTES = {
  damage_liabilities: '/damage-liabilities',
  borrowing: '/borrowings',
  borrowings: '/borrowings',
  requests: '/requests',
  inventory: '/inventory',
  notifications: '/notifications',
};

function resolveRoute(notification) {
  if (notification.route) return notification.route;
  return MODULE_ROUTES[notification.module] || '/notifications';
}

export default function StaffDashboard() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const { notifications, markAsRead, unreadCount } = useNotifications();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const mounted = useRef(true);

  const fetchDashboard = useCallback(async () => {
    try {
      const { data: res } = await api.get('/dashboard');
      if (!mounted.current) return;
      // A staff response always carries the personal counters. If they are
      // missing the user is not being treated as staff by the API, which must
      // never be rendered as a real "0".
      if (!res || res.my_requests_count === undefined) {
        setError(t('Request statistics are unavailable for this account.'));
        return;
      }
      setData(res);
      setError(null);
    } catch (err) {
      if (!mounted.current) return;
      setError(err.response?.data?.message || t('Failed to load your request statistics.'));
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    mounted.current = true;
    fetchDashboard();
    return () => { mounted.current = false; };
  }, [fetchDashboard]);

  // Refresh the counters when the staff member comes back to the tab — they may
  // have created, cancelled or had a request reviewed while they were away.
  useEffect(() => {
    const onFocus = () => { if (document.visibilityState !== 'hidden') fetchDashboard(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [fetchDashboard]);
  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-3">
          <div className="loading-spinner" />
          <p className="text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>{t('Loading your workspace...')}</p>
        </div>
      </div>
    );
  }

  const recentNotifs = notifications.slice(0, 5);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            {t('Welcome back, {{name}}', { name: user?.full_name?.split(' ')[0] || t('User') })}
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            {new Date().toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
        </div>
        <Link
          to="/notifications"
          className="relative flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-150 hover:-translate-y-0.5"
          style={{ backgroundColor: 'var(--primary)', color: '#FFFFFF' }}
        >
          <HiOutlineBell className="w-4 h-4" />
          {t('Notifications')}
          {unreadCount > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold" style={{ backgroundColor: '#ef4444', color: '#FFFFFF' }}>
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>
      </div>

      {/* Stock Requests Section */}
      <div className="card">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl" style={{ backgroundColor: 'rgba(40, 123, 255, 0.12)' }}>
              <HiOutlineClipboardCheck className="w-6 h-6" style={{ color: 'var(--primary)' }} />
            </div>
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{t('Stock Requests')}</h2>
              <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{t('Submit and review inventory requests')}</p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 mt-5">
          <Link to="/requests" className="btn-primary flex items-center gap-2">
            <HiOutlinePlus className="w-4 h-4" />
            {t('New Request')}
          </Link>
          <Link to="/inventory" className="btn-secondary flex items-center gap-2">
            <HiOutlineEye className="w-4 h-4" />
            {t('View Inventory')}
          </Link>
        </div>
      </div>

      {/* My Requests — Status Overview */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <HiOutlineClipboardCheck className="w-5 h-5" style={{ color: 'var(--primary)' }} />
            <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>{t('My Requests')}</h2>
          </div>
          <Link to="/requests" className="text-xs font-semibold flex items-center gap-1 hover:underline" style={{ color: 'var(--primary)' }}>
            {t('View all')} <HiOutlineChevronRight className="w-3 h-3" />
          </Link>
        </div>
        {error && (
          <div
            className="flex items-start justify-between gap-3 px-4 py-3 mb-4 rounded-xl"
            style={{ backgroundColor: 'rgba(239, 68, 68, 0.08)', border: '1px solid rgba(239, 68, 68, 0.25)' }}
            role="alert"
          >
            <div className="flex items-start gap-2">
              <HiOutlineExclamationCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-red)' }} />
              <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                {error} {t('The figures below may be out of date.')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => { setLoading(true); fetchDashboard(); }}
              className="text-xs font-semibold shrink-0 hover:underline"
              style={{ color: 'var(--primary)' }}
            >
              {t('Retry')}
            </button>
          </div>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {/* Pending */}
          <div className="p-4 rounded-xl text-center" style={{ backgroundColor: 'rgba(245, 158, 11, 0.08)' }}>
            <HiOutlineClock className="w-5 h-5 mx-auto mb-1.5" style={{ color: '#f59e0b' }} />
            <p className="text-2xl font-bold" style={{ color: '#f59e0b' }}>{data?.my_pending_requests || 0}</p>
            <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('Pending')}</p>
          </div>
          {/* Approved */}
          <div className="p-4 rounded-xl text-center" style={{ backgroundColor: 'rgba(40, 123, 255, 0.08)' }}>
            <HiOutlineCheckCircle className="w-5 h-5 mx-auto mb-1.5" style={{ color: '#287BFF' }} />
            <p className="text-2xl font-bold" style={{ color: '#287BFF' }}>{data?.my_approved_requests || 0}</p>
            <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('Approved')}</p>
          </div>
          {/* Rejected */}
          <div className="p-4 rounded-xl text-center" style={{ backgroundColor: 'rgba(239, 68, 68, 0.08)' }}>
            <HiOutlineXCircle className="w-5 h-5 mx-auto mb-1.5" style={{ color: '#ef4444' }} />
            <p className="text-2xl font-bold" style={{ color: '#ef4444' }}>{data?.my_rejected_requests || 0}</p>
            <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('Rejected')}</p>
          </div>
          {/* Allocated */}
          <div className="p-4 rounded-xl text-center" style={{ backgroundColor: 'rgba(34, 197, 94, 0.08)' }}>
            <HiOutlineCheckCircle className="w-5 h-5 mx-auto mb-1.5" style={{ color: '#22c55e' }} />
            <p className="text-2xl font-bold" style={{ color: '#22c55e' }}>
              {(data?.my_allocated_requests || 0) + (data?.my_partially_allocated_requests || 0)}
            </p>
            <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('Allocated')}</p>
          </div>
        </div>
      </div>

      {/* Items to Return — due-date visibility for returnable requests */}
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <HiOutlineClock className="w-5 h-5" style={{ color: 'var(--primary)' }} />
            <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>{t('Items to Return')}</h2>
            {Number(data?.my_outstanding_returns_count) > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ backgroundColor: 'rgba(245, 158, 11, 0.15)', color: '#b45309' }}>
                {t('{{count}} outstanding', { count: data.my_outstanding_returns_count })}
              </span>
            )}
          </div>
          <Link to="/requests" className="text-xs font-semibold flex items-center gap-1 hover:underline" style={{ color: 'var(--primary)' }}>
            {t('View all')} <HiOutlineChevronRight className="w-3 h-3" />
          </Link>
        </div>

        {!data?.my_returns?.length ? (
          <div className="flex flex-col items-center py-8 text-center">
            <HiOutlineCheckCircle className="w-9 h-9 mb-2" style={{ color: 'var(--accent-green)' }} />
            <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>{t('Nothing to return')}</p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-disabled)' }}>{t('Items you borrow through requests will appear here.')}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {data.my_returns.map((item) => {
              const daysLeft = Number(item.days_left);
              const overdue = daysLeft < 0;
              const dueToday = daysLeft === 0;
              const label = overdue
                ? t('{{count}} day(s) overdue', { count: Math.abs(daysLeft) })
                : dueToday ? t('Due today') : t('Due in {{count}} day(s)', { count: daysLeft });
              const color = overdue ? 'var(--accent-red)' : dueToday ? '#b45309' : 'var(--text-muted)';
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl"
                  style={{ backgroundColor: overdue ? 'rgba(239, 68, 68, 0.06)' : 'var(--bg-secondary)' }}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{item.item_name}</p>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {t('{{outstanding}} of {{allocated}} outstanding', { outstanding: item.outstanding_quantity, allocated: item.allocated_quantity })} · {t('Request')} #{item.id}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold" style={{ color }}>{label}</p>
                    <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-disabled)' }}>
                      {item.due_date ? formatDateOnly(item.due_date) : t('No due date')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Notifications Panel */}
      <div className="card">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-3">
            <HiOutlineBell className="w-5 h-5" style={{ color: 'var(--primary)' }} />
            <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>{t('Recent Notifications')}</h2>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ backgroundColor: '#ef4444', color: '#FFFFFF' }}>
                {t('{{count}} new', { count: unreadCount })}
              </span>
            )}
          </div>
          <Link to="/notifications" className="text-xs font-semibold flex items-center gap-1 hover:underline" style={{ color: 'var(--primary)' }}>
            {t('View all')} <HiOutlineChevronRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="mt-4 space-y-1">
          {recentNotifs.length === 0 ? (
            <div className="flex flex-col items-center py-10 text-center">
              <HiOutlineBell className="w-10 h-10 mb-2" style={{ color: 'var(--text-disabled)' }} />
              <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>{t('No notifications')}</p>
              <p className="text-xs mt-1" style={{ color: 'var(--text-disabled)' }}>
                {t('Notifications will appear here.')}
              </p>
            </div>
          ) : (            recentNotifs.map((n) => {
              const style = NOTIF_STYLES[n.type] || NOTIF_STYLES.info;
              const Icon = style.icon;
              const route = resolveRoute(n);
              return (
                <Link
                  key={n.id}
                  to={route}
                  onClick={() => { if (!n.is_read) markAsRead(n.id); }}
                  className="flex items-start gap-3 px-4 py-3 rounded-xl transition-all duration-150 hover:bg-gray-50 dark:hover:bg-gray-800/50 group"
                  style={{
                    backgroundColor: !n.is_read ? 'rgba(40, 123, 255, 0.03)' : 'transparent',
                    borderLeft: !n.is_read ? '3px solid var(--primary)' : '3px solid transparent',
                  }}
                >
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: style.bg, color: style.color }}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm truncate ${!n.is_read ? 'font-bold' : 'font-medium'}`} style={{ color: !n.is_read ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                      {n.title}
                    </p>
                    <p className="text-xs mt-0.5 line-clamp-1" style={{ color: 'var(--text-muted)' }}>
                      {n.message}
                    </p>
                    <span className="text-[10px]" style={{ color: 'var(--text-disabled)' }}>
                      {getTimeAgo(n.created_at, t)}
                    </span>
                  </div>
                  <HiOutlineChevronRight className="w-4 h-4 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: 'var(--text-disabled)' }} />
                </Link>
              );
            })
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card">
        <div className="flex items-center gap-3 mb-4">
          <HiOutlineSupport className="w-5 h-5" style={{ color: 'var(--primary)' }} />
          <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>{t('Quick Actions')}</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Link
            to="/requests"
            className="flex items-center gap-3 p-4 rounded-xl transition-all duration-150 hover:-translate-y-0.5"
            style={{ backgroundColor: 'var(--bg-secondary)' }}
          >
            <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'rgba(34, 197, 94, 0.12)' }}>
              <HiOutlinePlus className="w-5 h-5" style={{ color: '#22c55e' }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{t('Request Item')}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('Submit a stock request')}</p>
            </div>
          </Link>
          <Link
            to="/inventory"
            className="flex items-center gap-3 p-4 rounded-xl transition-all duration-150 hover:-translate-y-0.5"
            style={{ backgroundColor: 'var(--bg-secondary)' }}
          >
            <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'rgba(40, 123, 255, 0.12)' }}>
              <HiOutlineCube className="w-5 h-5" style={{ color: '#287BFF' }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{t('Browse Inventory')}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('View available items')}</p>
            </div>
          </Link>
          <Link
            to="/notifications"
            className="flex items-center gap-3 p-4 rounded-xl transition-all duration-150 hover:-translate-y-0.5"
            style={{ backgroundColor: 'var(--bg-secondary)' }}
          >
            <div className="p-2.5 rounded-lg" style={{ backgroundColor: 'rgba(40, 123, 255, 0.12)' }}>
              <HiOutlineBell className="w-5 h-5" style={{ color: '#287BFF' }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{t('View Notifications')}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('Check alerts & updates')}</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
