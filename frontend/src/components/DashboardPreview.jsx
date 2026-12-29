import {
  Boxes, Clock, CheckCircle2, ClipboardList, Activity,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

/**
 * DashboardPreview
 *
 * A purely presentational recreation of the VEYRO Inventory Hub dashboard
 * for the public landing page.
 *
 * Safety guarantees:
 * - no API requests, no authentication, no database access;
 * - no mutation handlers and no links into protected routes;
 * - all figures come from the static, deterministic fixtures below (no Math.random),
 *   so the preview never changes between renders;
 * - everything is labelled as sample data.
 */

// Static sample fixtures modelled on the seeded demo dataset
// (5 departments, 10 item types). Values never change between renders.
const KPIS = [
  { key: 'Total Items', value: '10', icon: Boxes, tone: 'var(--primary-dark)', bg: 'rgba(40, 123, 255, 0.14)' },
  { key: 'In stock', value: '674', unit: 'units', icon: Activity, tone: 'var(--accent-green)', bg: 'rgba(34, 197, 94, 0.12)' },
  { key: 'Pending requests', value: '2', icon: ClipboardList, tone: 'var(--accent-yellow)', bg: 'rgba(245, 158, 11, 0.12)' },
  { key: 'Overdue borrowings', value: '1', icon: Clock, tone: 'var(--accent-red)', bg: 'rgba(239, 68, 68, 0.12)' },
];

// Units received vs issued per week (sample)
const STOCK_ACTIVITY = [
  { label: 'W1', in: 300, out: 40 },
  { label: 'W2', in: 100, out: 20 },
  { label: 'W3', in: 50, out: 25 },
  { label: 'W4', in: 30, out: 5 },
  { label: 'W5', in: 95, out: 65 },
  { label: 'W6', in: 37, out: 45 },
  { label: 'W7', in: 12, out: 5 },
  { label: 'W8', in: 8, out: 5 },
];

// Item share per department (10 seeded item types)
const DEPARTMENTS = [
  { name: 'IT Department', items: 3 },
  { name: 'Finance', items: 3 },
  { name: 'General Store', items: 2 },
  { name: 'Operations', items: 2 },
  { name: 'Human Resources', items: 0 },
];

// Recent activity, described without personal names
const RECENT_ACTIVITY = [
  { tag: 'Stock In', text: '300 reams of A4 copy paper received', tone: 'var(--accent-green)' },
  { tag: 'Stock Out', text: '5 laptops issued to IT Department', tone: 'var(--primary-dark)' },
  { tag: 'Request', text: '10 reams of A4 paper awaiting approval', tone: 'var(--accent-yellow)' },
  { tag: 'Borrowing', text: 'Whiteboard overdue for return', tone: 'var(--accent-red)' },
];

const MAX_UNITS = Math.max(...STOCK_ACTIVITY.flatMap((w) => [w.in, w.out]));

function pct(value) {
  // Keep the smallest bar visible while staying deterministic.
  return Math.max(6, Math.round((value / MAX_UNITS) * 100));
}

export default function DashboardPreview({ className = '' }) {
  const { t } = useI18n();

  return (
    <div
      className={`rounded-2xl overflow-hidden border ${className}`}
      style={{
        backgroundColor: 'var(--card-bg)',
        borderColor: 'var(--border-color)',
        boxShadow: 'var(--shadow-xl)',
      }}
      aria-label={t('Dashboard preview (sample data)')}
    >
      {/* Window chrome */}
      <div
        className="flex items-center justify-between gap-3 px-4 py-2.5"
        style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}
      >
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#F87171' }} />
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#FBBF24' }} />
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#34D399' }} />
        </div>
        <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--text-disabled)' }}>
          VEYRO Inventory Hub
        </span>
        <span
          className="shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
          style={{ backgroundColor: 'var(--badge-bg)', color: 'var(--primary-dark)' }}
        >
          {t('Sample data')}
        </span>
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        {/* Page heading */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{t('Dashboard')}</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {t('Overview of your inventory system')}
            </p>
          </div>
          <span
            className="hidden sm:inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-1 rounded-md"
            style={{ backgroundColor: 'var(--subtle-bg)', color: 'var(--text-muted)' }}
          >
            <Clock className="w-3 h-3" aria-hidden="true" />
            {t('This demo dataset')}
          </span>
        </div>

        {/* KPI cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {KPIS.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.key}
                className="rounded-xl border p-3"
                style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
              >
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center mb-2"
                  style={{ backgroundColor: kpi.bg }}
                  aria-hidden="true"
                >
                  <Icon className="w-4 h-4" style={{ color: kpi.tone }} />
                </div>
                <p className="text-lg font-extrabold leading-none tracking-tight" style={{ color: 'var(--text-primary)' }}>
                  {kpi.value}
                  {kpi.unit && (
                    <span className="text-[10px] font-semibold ml-1" style={{ color: 'var(--text-disabled)' }}>
                      {t(kpi.unit)}
                    </span>
                  )}
                </p>
                <p className="text-[10px] font-semibold mt-1.5 leading-tight" style={{ color: 'var(--text-muted)' }}>
                  {t(kpi.key)}
                </p>
              </div>
            );
          })}
        </div>

        {/* Stock activity chart */}
        <div
          className="rounded-xl border p-3.5"
          style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
        >
          <div className="flex items-center justify-between mb-3">
            <p className="text-[11px] font-bold" style={{ color: 'var(--text-primary)' }}>{t('Stock activity')}</p>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-[9px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: 'var(--accent-green)' }} aria-hidden="true" />
                {t('Stock In')}
              </span>
              <span className="flex items-center gap-1 text-[9px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: 'var(--accent-red)' }} aria-hidden="true" />
                {t('Stock Out')}
              </span>
            </div>
          </div>
          <div className="flex items-end justify-between gap-1.5 h-24" aria-hidden="true">
            {STOCK_ACTIVITY.map((week) => (
              <div key={week.label} className="flex-1 flex items-end justify-center gap-[3px] h-full">
                <div
                  className="w-full max-w-[10px] rounded-t-sm"
                  style={{ height: `${pct(week.in)}%`, backgroundColor: 'var(--accent-green)', opacity: 0.85 }}
                />
                <div
                  className="w-full max-w-[10px] rounded-t-sm"
                  style={{ height: `${pct(week.out)}%`, backgroundColor: 'var(--accent-red)', opacity: 0.8 }}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between gap-1.5 mt-2" aria-hidden="true">
            {STOCK_ACTIVITY.map((week) => (
              <span key={week.label} className="flex-1 text-center text-[9px] font-medium" style={{ color: 'var(--text-disabled)' }}>
                {week.label}
              </span>
            ))}
          </div>
        </div>

        {/* Department overview + recent activity */}
        <div className="grid sm:grid-cols-2 gap-2.5">
          <div
            className="rounded-xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
          >
            <p className="text-[11px] font-bold mb-3" style={{ color: 'var(--text-primary)' }}>{t('By department')}</p>
            <ul className="space-y-2.5">
              {DEPARTMENTS.map((dept) => (
                <li key={dept.name}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[10px] font-semibold truncate" style={{ color: 'var(--text-secondary)' }}>
                      {t(dept.name)}
                    </span>
                    <span className="text-[10px] font-bold shrink-0" style={{ color: 'var(--text-disabled)' }}>
                      {dept.items}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-tertiary)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${(dept.items / 10) * 100}%`,
                        background: 'var(--primary)',
                        opacity: dept.items === 0 ? 0 : 1,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div
            className="rounded-xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
          >
            <p className="text-[11px] font-bold mb-3" style={{ color: 'var(--text-primary)' }}>{t('Recent Activity')}</p>
            <ul className="space-y-2">
              {RECENT_ACTIVITY.map((item) => (
                <li key={item.text} className="flex items-start gap-2">
                  <span
                    className="mt-1 w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.tone }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-[9px] font-bold uppercase tracking-wide" style={{ color: item.tone }}>
                      {t(item.tag)}
                    </p>
                    <p className="text-[10px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                      {t(item.text)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Stock health */}
        <div
          className="flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5"
          style={{ backgroundColor: 'rgba(34, 197, 94, 0.06)', borderColor: 'rgba(34, 197, 94, 0.22)' }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-green)' }} aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-[10px] font-bold" style={{ color: 'var(--text-primary)' }}>{t('Stock health')}</p>
            <p className="text-[10px] leading-snug" style={{ color: 'var(--text-muted)' }}>
              {t('All sample items are above their minimum stock level.')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

