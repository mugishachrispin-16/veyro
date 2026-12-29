import { useState, useEffect, useMemo, lazy, Suspense, useRef } from 'react';
import api from '../services/api';
import { Link } from 'react-router-dom';
import {
  HiOutlineCube, HiOutlineArrowSmRight, HiOutlineExclamationCircle, HiOutlineClipboardCheck,
  HiOutlineTrendingUp, HiOutlineSwitchHorizontal, HiOutlineOfficeBuilding,
  HiOutlineCurrencyDollar, HiOutlineChartBar, HiOutlineClock, HiOutlineXCircle
} from 'react-icons/hi';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { formatDateTime } from '../utils/format';

// Lazy load chart components — 50KB+ savings on initial load
const ChartLoader = lazy(() => import('../components/ChartLoader'));

const CACHE_TTL = 30000; // 30 seconds

function SkeletonDashboard() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="h-8 w-48 rounded skeleton" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 rounded-xl skeleton" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="h-[420px] rounded-xl skeleton" />
        ))}
      </div>
      <div className="h-64 rounded-xl skeleton" />
      <div className="h-48 rounded-xl skeleton" />
    </div>
  );
}

export default function AdminDashboard() {
  const { dark } = useTheme();
  const { t, locale } = useI18n();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const cacheRef = useRef(null);
  const cachePromiseRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchDashboardData() {
      // Check useRef-based cache first (component-scoped, resets on unmount)
      if (cacheRef.current) {
        return cacheRef.current;
      }
      if (cachePromiseRef.current) {
        return cachePromiseRef.current;
      }
      cachePromiseRef.current = api.get('/dashboard').then(({ data }) => {
        cacheRef.current = data;
        cachePromiseRef.current = null;
        setTimeout(() => { cacheRef.current = null; }, CACHE_TTL);
        return data;
      }).catch((err) => {
        cachePromiseRef.current = null;
        throw err;
      });
      return cachePromiseRef.current;
    }

    fetchDashboardData().then((result) => {
      if (!cancelled) setData(result);
    }).catch(() => {
      // Error handled silently
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  // ── Format helper: compact currency in the active locale ──
  const formatCompact = (val) => {
    if (!val && val !== 0) return '-';
    const num = Number(val);
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toLocaleString(locale);
  };

  // Memoize chart-dependent values
  const gridColor = useMemo(() =>
    dark ? 'rgba(137, 150, 170, 0.14)' : 'rgba(137, 150, 170, 0.18)',
  [dark]);

  const textColor = useMemo(() =>
    dark ? '#8996AA' : '#3A4658',
  [dark]);

  // Memoize chart options to prevent recreation on every render
  const barOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: { color: textColor, usePointStyle: true, padding: 16, font: { size: 12, weight: '600' } }
      },
      tooltip: {
          backgroundColor: dark ? '#171E2B' : '#FFFFFF',
          titleColor: dark ? '#F4F7FC' : '#080B12',
          bodyColor: dark ? '#D2DAE6' : '#3A4658',
          borderColor: dark ? '#232D3F' : '#E1E8F2',
          borderWidth: 1,
          padding: 12,
          cornerRadius: 8,
          callbacks: {
            title: (items) => {
              if (!items?.length) return '';
              const date = new Date(items[0].label);
              return isNaN(date.getTime())
                ? items[0].label
                : date.toLocaleDateString(locale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
            }
          }
        }
    },
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: {
          color: textColor,
          font: { size: 11, weight: '600' },
          // Category axes pass the tick index as `value`, so read the real label
          // from the scale instead of parsing the index (which yields 1 Jan 1970).
          callback: function (value) {
            const raw = this.getLabelForValue(value);
            const date = new Date(raw);
            return isNaN(date.getTime())
              ? raw
              : date.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
          }
        }
      },
      y: {
        grid: { color: gridColor },
        ticks: { color: textColor, font: { size: 11, weight: '600' } },
        beginAtZero: true
      }
    }
  }), [dark, gridColor, textColor, locale]);

  const doughnutOptions = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    cutout: '65%',
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: textColor, usePointStyle: true, padding: 16, font: { size: 11, weight: '600' } }
      },
      tooltip: {
        backgroundColor: dark ? '#171E2B' : '#FFFFFF',
        titleColor: dark ? '#F4F7FC' : '#080B12',
        bodyColor: dark ? '#D2DAE6' : '#3A4658',
        borderColor: dark ? '#232D3F' : '#E1E8F2',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
      }
    }
  }), [dark, gridColor, textColor]);

  // Memoize chart data
  const stockChartData = useMemo(() => {
    if (!data?.stock_in_out_chart) return { labels: [], datasets: [] };
    return {
      labels: data.stock_in_out_chart.map(d => d.date) || [],
      datasets: [
        {
          label: t('Stock In'),
          data: data.stock_in_out_chart.map(d => d.stock_in) || [],
          backgroundColor: '#287BFF',
          borderRadius: 4,
        },
        {
          label: t('Stock Out'),
          data: data.stock_in_out_chart.map(d => d.stock_out) || [],
          backgroundColor: '#8996AA',
          borderRadius: 4,
        }
      ]
    };
  }, [data?.stock_in_out_chart, t]);

  const categoryChartData = useMemo(() => {
    if (!data?.category_chart) return { labels: [], datasets: [] };
    return {
      labels: data.category_chart.map(c => c.category) || [],
      datasets: [{
        data: data.category_chart.map(c => c.count) || [],
        backgroundColor: ['#287BFF', '#5A9CFF', '#89B8FF', '#1B5FE0', '#8996AA', '#64748B', '#C9DEFF'],
      }]
    };
  }, [data?.category_chart]);

  if (loading) {
    return <SkeletonDashboard />;
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1>{t('Dashboard')}</h1>
          <p>{t('Overview of your inventory system')}</p>
        </div>
        <p className="text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
          {new Date().toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
        </p>
      </div>

      {/* Primary KPI Row — compact institutional overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Link to="/inventory" className="metric-card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="metric-label">{t('Total Items')}</p>
              <p className="metric-value">{data?.total_items || 0}</p>
            </div>
            <span className="metric-icon metric-icon-blue"><HiOutlineCube className="w-[18px] h-[18px]" /></span>
          </div>
        </Link>

        <Link to="/inventory" className="metric-card">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="metric-label">{t('Total Inventory Value')}</p>
              <p className="metric-value truncate" title={`${data?.currency || 'RWF'} ${Number(data?.total_inventory_value || 0).toLocaleString(locale)}`}>
                <span className="text-sm font-semibold mr-1" style={{ color: 'var(--text-muted)' }}>{data?.currency || 'RWF'}</span>
                {formatCompact(data?.total_inventory_value)}
              </p>
            </div>
            <span className="metric-icon metric-icon-blue"><HiOutlineCurrencyDollar className="w-[18px] h-[18px]" /></span>
          </div>
        </Link>

        <Link to="/inventory" className="metric-card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="metric-label">{t('Available Stock')}</p>
              <p className="metric-value">{data?.total_stock_quantity || 0}</p>
            </div>
            <span className="metric-icon metric-icon-green"><HiOutlineTrendingUp className="w-[18px] h-[18px]" /></span>
          </div>
        </Link>

        <Link to="/inventory?filter=low-stock" className="metric-card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="metric-label">{t('Low Stock Items')}</p>
              <p className="metric-value">{data?.low_stock_items || 0}</p>
            </div>
            <span className="metric-icon metric-icon-amber"><HiOutlineExclamationCircle className="w-[18px] h-[18px]" /></span>
          </div>
        </Link>

        <Link to="/inventory" className="metric-card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="metric-label">{t('Out of Stock')}</p>
              <p className="metric-value">{data?.out_of_stock_items || 0}</p>
            </div>
            <span className="metric-icon metric-icon-red"><HiOutlineXCircle className="w-[18px] h-[18px]" /></span>
          </div>
        </Link>

        <Link to="/borrowings" className="metric-card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="metric-label">{t('Borrowed Items')}</p>
              <p className="metric-value">{data?.borrowed_items || 0}</p>
            </div>
            <span className="metric-icon metric-icon-amber"><HiOutlineArrowSmRight className="w-[18px] h-[18px]" /></span>
          </div>
        </Link>

        <Link to="/requests" className="metric-card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="metric-label">{t('Pending Requests')}</p>
              <p className="metric-value">{data?.pending_requests || 0}</p>
            </div>
            <span className="metric-icon metric-icon-blue"><HiOutlineClipboardCheck className="w-[18px] h-[18px]" /></span>
          </div>
        </Link>

        <Link to="/departments" className="metric-card">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="metric-label">{t('Total Departments')}</p>
              <p className="metric-value">{data?.department_summary?.length || 0}</p>
            </div>
            <span className="metric-icon metric-icon-blue"><HiOutlineOfficeBuilding className="w-[18px] h-[18px]" /></span>
          </div>
        </Link>
      </div>

      {/* ── Request & Return Workflow ── */}
      <div className="card">
        <div className="section-header">
          <div className="flex items-center gap-2">
            <HiOutlineClipboardCheck className="w-5 h-5" style={{ color: 'var(--primary)' }} />
            <h3>{t('Request & Return Workflow')}</h3>
          </div>
          <Link to="/requests" className="text-xs font-semibold hover:underline" style={{ color: 'var(--primary)' }}>
            {t('Open Requests')}
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Link to="/requests" className="p-4 rounded-xl border transition-all duration-150 hover:-translate-y-0.5" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}>
            <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('Awaiting Allocation')}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>{data?.requests_awaiting_allocation || 0}</p>
          </Link>
          <Link to="/requests" className="p-4 rounded-xl border transition-all duration-150 hover:-translate-y-0.5" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}>
            <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('Awaiting Return')}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>{data?.requests_awaiting_return || 0}</p>
            <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{t('{{count}} unit(s) outstanding', { count: data?.outstanding_return_quantity || 0 })}</p>
          </Link>
          <Link to="/requests" className="p-4 rounded-xl border transition-all duration-150 hover:-translate-y-0.5" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}>
            <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('Upcoming Returns')}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: '#b45309' }}>{data?.returns_upcoming || 0}</p>
            <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{t('Due in the next 3 days')}</p>
          </Link>
          <Link to="/requests" className="p-4 rounded-xl border transition-all duration-150 hover:-translate-y-0.5" style={{ backgroundColor: 'var(--card-bg)', borderColor: data?.returns_overdue > 0 ? 'rgba(239,68,68,0.4)' : 'var(--border-color)' }}>
            <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('Overdue Returns')}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: data?.returns_overdue > 0 ? 'var(--accent-red)' : 'var(--text-primary)' }}>{data?.returns_overdue || 0}</p>
            <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{t('Past their due date')}</p>
          </Link>
        </div>

        {data?.returns_due?.length > 0 && (
          <div className="mt-5 space-y-2">
            <div className="flex items-center gap-2 mb-1">
              <HiOutlineClock className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('Next Returns')}</p>
            </div>
            {data.returns_due.slice(0, 5).map((item) => {
              const daysLeft = Number(item.days_left);
              const overdue = daysLeft < 0;
              return (
                <div key={item.id} className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg" style={{ backgroundColor: overdue ? 'rgba(239, 68, 68, 0.06)' : 'var(--bg-secondary)' }}>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                      {item.item_name} <span className="font-normal text-xs" style={{ color: 'var(--text-muted)' }}>· {item.requester_name}</span>
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {t('{{count}} outstanding', { count: item.outstanding_quantity })} · {t('due')} {String(item.due_date).slice(0, 10)}
                    </p>
                  </div>
                  <span className="text-[11px] font-bold shrink-0" style={{ color: overdue ? 'var(--accent-red)' : daysLeft === 0 ? '#b45309' : 'var(--text-muted)' }}>
                    {overdue
                      ? t('{{count}}d overdue', { count: Math.abs(daysLeft) })
                      : daysLeft === 0 ? t('Due today') : t('{{count}}d left', { count: daysLeft })}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Charts — Lazy loaded */}
      <Suspense fallback={
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="chart-container" style={{ height: '420px' }}>
              <div className="animate-pulse h-full flex items-center justify-center">
                <p className="text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>{t('Loading chart...')}</p>
              </div>
            </div>
          ))}
        </div>
      }>
        <ChartLoader
          stockChartData={stockChartData}
          categoryChartData={categoryChartData}
          barOptions={barOptions}
          doughnutOptions={doughnutOptions}
          data={data}
        />
      </Suspense>

      {/* ── Department Analytics ── */}
      {data?.department_summary?.length > 0 && (
        <div className="card">
          <div className="section-header">
            <div className="flex items-center gap-2">
              <HiOutlineOfficeBuilding className="w-5 h-5" style={{ color: 'var(--primary)' }} />
              <h3>{t('Department Overview')}</h3>
            </div>
            <HiOutlineChartBar className="section-icon" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.department_summary.map((dept) => {
              const budgetPct = dept.budget?.usage_pct || 0;
              const lowStock = Number(dept.low_stock_count) || 0;
              return (
                <Link
                  key={dept.id}
                  to={`/inventory?department_id=${dept.id}`}
                  className="p-4 rounded-xl border transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
                  style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}
                >
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>{dept.name}</h4>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ backgroundColor: 'rgba(40, 123, 255, 0.1)', color: 'var(--primary)' }}>
                      {t('{{count}} items', { count: dept.items })}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('Total Qty')}</p>
                      <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{dept.total_quantity || 0}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('Value')}</p>
                      <p className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{formatCompact(dept.total_value)}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('Low stock')}</p>
                      <p className="text-lg font-bold" style={{ color: lowStock > 0 ? 'var(--accent-red)' : 'var(--text-muted)' }}>{lowStock}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>{t('Budget')}</p>
                      <div className="flex items-center gap-1.5">
                        <div className="flex-1 h-1.5 rounded-full" style={{ backgroundColor: 'var(--bg-secondary)' }}>
                          <div
                            className="h-1.5 rounded-full transition-all"
                            style={{
                              width: `${Math.min(budgetPct, 100)}%`,
                              backgroundColor: budgetPct > 90 ? '#ef4444' : budgetPct > 70 ? '#f59e0b' : '#22c55e'
                            }}
                          />
                        </div>
                        <span className="text-xs font-bold" style={{ color: budgetPct > 90 ? 'var(--accent-red)' : 'var(--text-secondary)' }}>
                          {budgetPct}%
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div className="card">
        <div className="section-header">
          <h3>{t('Recent Activity')}</h3>
          <HiOutlineTrendingUp className="section-icon" />
        </div>
        <div className="space-y-3">
          {data?.recent_activities?.length > 0 ? (
            data.recent_activities.map((activity, index) => (
              <div key={activity?.id ?? `activity-${index}`} className="flex items-start gap-3 pb-3 border-b last:border-0" style={{ borderColor: 'var(--border-light)' }}>
                <div className="w-2.5 h-2.5 mt-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--primary)', boxShadow: 'none' }} />
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>{activity.description}</p>
                  <p className="text-xs font-medium mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {activity.user_name} • {formatDateTime(activity.created_at)}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <p className="text-center py-4 text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>{t('No recent activity')}</p>
          )}
        </div>
      </div>


    </div>
  );
}
