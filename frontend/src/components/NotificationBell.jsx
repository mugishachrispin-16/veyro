import { useState, useRef, useEffect, memo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useNotifications } from '../context/NotificationContext';
import {
  HiOutlineBell, HiOutlineCheckCircle, HiOutlineChevronRight,
  HiOutlineExclamationCircle, HiOutlineCheck, HiOutlineInformationCircle,
  HiOutlineExclamation, HiOutlineClock, HiOutlineTrash
} from 'react-icons/hi';
import { useI18n } from '../i18n/I18nContext';
import { formatDate } from '../utils/format';

/**
 * Route map — maps notification module to frontend route
 */
const MODULE_ROUTES = {
  damage_liabilities: '/damage-liabilities',
  stock_in: '/stock-in',
  stock_out: '/stock-out',
  borrowing: '/borrowings',
  borrowings: '/borrowings',
  returns: '/returns',
  requests: '/requests',
  adjustments: '/adjustments',
  inventory: '/inventory',
  suppliers: '/suppliers',
  users: '/users',
  analytics: '/analytics',
  dashboard: '/dashboard',
  notifications: '/notifications',
};

/**
 * Notification type icons and colors
 */
const NOTIF_STYLES = {
  success: {
    icon: HiOutlineCheckCircle,
    bg: 'rgba(34, 197, 94, 0.12)',
    color: 'var(--accent-green)',
    border: 'rgba(34, 197, 94, 0.2)',
  },
  warning: {
    icon: HiOutlineExclamation,
    bg: 'rgba(245, 158, 11, 0.12)',
    color: 'var(--accent-yellow)',
    border: 'rgba(245, 158, 11, 0.2)',
  },
  info: {
    icon: HiOutlineInformationCircle,
    bg: '#EAF2FF',
    color: 'var(--primary)',
    border: '#E6F0FF',
  },
  danger: {
    icon: HiOutlineExclamationCircle,
    bg: 'rgba(239, 68, 68, 0.12)',
    color: 'var(--accent-red)',
    border: 'rgba(239, 68, 68, 0.2)',
  },
};

function getTimeAgo(dateString, t) {
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return t('Just now');
  if (diffMins < 60) return t('{{count}}m ago', { count: diffMins });
  if (diffHours < 24) return t('{{count}}h ago', { count: diffHours });
  if (diffDays < 7) return t('{{count}}d ago', { count: diffDays });
  return formatDate(date);
}

/**
 * Resolve the frontend route for a notification.
 * Priority: notification.route > module route map > /notifications
 */
function resolveRoute(notification) {
  if (notification.route) return notification.route;
  return MODULE_ROUTES[notification.module] || '/notifications';
}

const NotificationBell = memo(function NotificationBell() {
  const {
    unreadCount,
    notifications,
    hasNewNotif,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    fetchNotifications,
  } = useNotifications();
  const navigate = useNavigate();
  const { t } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const bellRef = useRef(null);

  // Fetch fresh notifications when dropdown opens
  useEffect(() => {
    if (isOpen) {
      fetchNotifications();
    }
  }, [isOpen, fetchNotifications]);

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target) &&
        bellRef.current &&
        !bellRef.current.contains(e.target)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close on Escape
  useEffect(() => {
    function handleEscape(e) {
      if (e.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, []);

  /**
   * Handle clicking a notification card:
   * 1. Mark as read (if unread)
   * 2. Navigate to the relevant module page
   * 3. Close the dropdown
   */
  const handleNotifClick = (notification) => {
    if (!notification.is_read) {
      markAsRead(notification.id);
    }
    const route = resolveRoute(notification);
    setIsOpen(false);
    navigate(route);
  };

  /**
   * Handle delete/clear button click — stop propagation so the
   * card's main click handler doesn't fire.
   */
  const handleDelete = (e, id) => {
    e.stopPropagation();
    deleteNotification(id);
  };

  /**
   * Handle Mark all as read + stop propagation so dropdown stays open
   * until the user dismisses it.
   */
  const handleMarkAllRead = (e) => {
    e.stopPropagation();
    markAllAsRead();
  };

  const displayCount = unreadCount > 99 ? '99+' : unreadCount;
  const recentNotifs = notifications.slice(0, 5);

  return (
    <div className="relative">
      {/* Bell Button */}
      <button
        ref={bellRef}
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 rounded-lg transition-all duration-200 ${
          unreadCount > 0
            ? 'bell-active'
            : 'hover:bg-gray-100 dark:hover:bg-gray-800'
        }`}
        style={{
          color: unreadCount > 0 ? 'var(--primary)' : 'var(--text-muted)',
          backgroundColor: unreadCount > 0 ? '#EAF2FF' : 'transparent',
        }}
        title={t('Notifications')}
        aria-label={`${t('Notifications')}${unreadCount > 0 ? ` (${t('{{count}} unread', { count: unreadCount })})` : ''}`}
      >
        <HiOutlineBell
          className={`w-5 h-5 transition-transform duration-300 ${
            hasNewNotif ? 'bell-ring' : ''
          }`}
        />

        {/* Badge — 99+ for large values */}
        {unreadCount > 0 && (
          <span
            className="notification-badge"
            key={unreadCount}
          >
            {displayCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div
          ref={dropdownRef}
          className="notification-dropdown"
          style={{
            backgroundColor: 'var(--card-bg)',
            border: '1px solid var(--border-color)',
            boxShadow: '0 8px 24px rgba(15,23,42,0.12)',
          }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3 border-b"
            style={{ borderColor: 'var(--border-color)' }}
          >
            <div>
              <h3
                className="text-sm font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {t('Notifications')}
              </h3>
              {unreadCount > 0 && (
                <p
                  className="text-xs mt-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {t('{{count}} unread', { count: unreadCount })}
                </p>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 hover:bg-gray-100 dark:hover:bg-gray-800"
                  style={{ color: 'var(--primary)' }}
                >
                  {t('Mark all read')}
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                style={{ color: 'var(--text-muted)' }}
              >
                <HiOutlineChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Notification List */}
          <div className="max-h-80 overflow-y-auto">
            {recentNotifs.length === 0 ? (
              <div
                className="flex flex-col items-center justify-center py-10 px-4"
                style={{ color: 'var(--text-muted)' }}
              >
                <HiOutlineBell className="w-8 h-8 mb-2 opacity-50" />
                <p className="text-xs font-medium">{t('No notifications yet')}</p>
              </div>
            ) : (
              recentNotifs.map((n) => {
                const style = NOTIF_STYLES[n.type] || NOTIF_STYLES.info;
                const Icon = style.icon;
                const route = resolveRoute(n);

                return (
                  <div
                    key={n.id}
                    onClick={() => handleNotifClick(n)}
                    className="w-full text-left px-4 py-3 transition-all duration-150 hover:bg-gray-50 dark:hover:bg-gray-800/50 border-b last:border-b-0 cursor-pointer group"
                    style={{
                      borderColor: 'var(--border-color)',
                      backgroundColor: !n.is_read
                        ? 'rgba(40, 123, 255, 0.05)'
                        : 'transparent',
                      borderLeft: !n.is_read
                        ? '2px solid var(--primary)'
                        : '2px solid transparent',
                    }}
                  >
                    <div className="flex items-start gap-3">
                      {/* Type Icon */}
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                        style={{
                          backgroundColor: style.bg,
                          color: style.color,
                        }}
                      >
                        <Icon className="w-4 h-4" />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p
                            className={`text-sm truncate ${
                              !n.is_read ? 'font-bold' : 'font-medium'
                            }`}
                            style={{
                              color: !n.is_read
                                ? 'var(--text-primary)'
                                : 'var(--text-secondary)',
                            }}
                          >
                            {n.title}
                          </p>
                          {!n.is_read && (
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--primary)' }}
                            />
                          )}
                        </div>
                        <p
                          className="text-xs mt-0.5 line-clamp-2"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {n.message}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span
                            className="text-[10px] font-medium capitalize px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor: style.bg,
                              color: style.color,
                            }}
                          >
                            {n.module}
                          </span>
                          <span
                            className="text-[10px] flex items-center gap-1"
                            style={{ color: 'var(--text-disabled)' }}
                          >
                            <HiOutlineClock className="w-3 h-3" />
                            {getTimeAgo(n.created_at, t)}
                          </span>
                          {/* Route indicator */}
                          {route !== '/notifications' && (
                            <span
                              className="text-[10px] flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                              style={{ color: 'var(--primary)' }}
                            >
                              <HiOutlineChevronRight className="w-2.5 h-2.5" />
                              {t('Navigate')}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Delete/Clear button */}
                      <button
                        onClick={(e) => handleDelete(e, n.id)}
                        className="shrink-0 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-150 hover:bg-red-50 dark:hover:bg-red-900/20"
                        style={{ color: 'var(--text-disabled)' }}
                        title={t('Clear notification')}
                        onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--accent-red)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--text-disabled)'; }}
                      >
                        <HiOutlineTrash className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <Link
            to="/notifications"
            onClick={() => setIsOpen(false)}
            className="flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-semibold transition-all duration-150 rounded-b-lg hover:bg-gray-50 dark:hover:bg-gray-800/50 border-t"
            style={{
              borderColor: 'var(--border-color)',
              color: 'var(--primary)',
            }}
          >
            {t('View all notifications')}
            <HiOutlineChevronRight className="w-3 h-3" />
          </Link>
        </div>
      )}
    </div>
  );
});

export default NotificationBell;
