import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import BrandLogo from '../components/BrandLogo';
import DashboardPreview from '../components/DashboardPreview';
import {
  Menu, X, ChevronRight, ArrowRight, Database, BarChart3, FileText,
  Bell, Shield, Activity, TrendingUp, Layers, Download, Package,
  RefreshCw, AlertTriangle, PieChart, GraduationCap, Building2,
  MapPin, ExternalLink, Sun, Moon, CheckCircle, ClipboardList,
  DollarSign, Clock, Inbox, Send, Loader2, Mail, ArrowLeftRight,
  Users, Lock, Languages, FileSpreadsheet, Check,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

// ─────────────────────────────────────────────────────────────────────────────
// Static content
// ─────────────────────────────────────────────────────────────────────────────

const NAV_ITEMS = [
  { label: 'Features', href: '#features' },
  { label: 'Departments', href: '#departments' },
  { label: 'Reports', href: '#reports' },
  { label: 'Workflow', href: '#analytics' },
  { label: 'About', href: '#about' },
  { label: 'Contact', href: '#contact' },
];

// The five departments that exist in the application's seeded data.
const DEPARTMENTS = [
  { name: 'General Store', desc: 'Office supplies and furniture held in the central store.', icon: Package, tone: '#287BFF' },
  { name: 'IT Department', desc: 'ICT equipment, devices and consumables for technical support.', icon: Database, tone: '#5A9CFF' },
  { name: 'Human Resources', desc: 'Administration and HR supplies for staff onboarding and records.', icon: Users, tone: '#287BFF' },
  { name: 'Finance', desc: 'Finance and accounting department inventory and allocations.', icon: DollarSign, tone: '#1B5FE0' },
  { name: 'Operations', desc: 'Operations, logistics and facilities supplies.', icon: Layers, tone: '#8996AA' },
];

const FEATURES = [
  { icon: Package, title: 'Inventory Management', desc: 'Track every item across departments with real-time stock levels, automated alerts, and intelligent categorization.' },
  { icon: Building2, title: 'Department Intelligence', desc: 'Independent inventory intelligence per department with dedicated budgeting, reporting, and analytics.' },
  { icon: DollarSign, title: 'Budget Tracking', desc: 'Monitor allocations, expenditure, and variance in real-time with proactive budget alerts.' },
  { icon: ClipboardList, title: 'Borrowing & Returns', desc: 'End-to-end checkout flow with full accountability trails and automated reminders.' },
  { icon: FileText, title: 'PDF Reports', desc: 'One-click professional reports for any timeframe — inventory, budget, department, and audit reports.' },
  { icon: Activity, title: 'Activity Logs', desc: 'Complete audit trail of every action, change, and transaction across the entire system.' },
  { icon: Bell, title: 'Smart Notifications', desc: 'Intelligent alerts for low stock, pending approvals, return deadlines, and budget thresholds.' },
  { icon: BarChart3, title: 'Analytics Dashboard', desc: 'Visual KPIs that surface what matters most — trends, anomalies, and actionable insights.' },
  { icon: AlertTriangle, title: 'Low Stock Monitoring', desc: 'Automatic threshold-based alerts prevent shortages before they impact operations.' },
  { icon: Download, title: 'CSV Import/Export', desc: 'Seamlessly migrate and back up your data with bulk import/export capabilities.' },
];

// Reports that the application actually produces.
const REPORTS = [
  { icon: Building2, title: 'Department inventory', desc: 'Per-department holdings, quantities and values.' },
  { icon: Package, title: 'Inventory status', desc: 'Current stock, minimum levels and low-stock items.' },
  { icon: ArrowLeftRight, title: 'Stock in & stock out', desc: 'Every receipt and issue, with supplier and recipient.' },
  { icon: ClipboardList, title: 'Borrowings & returns', desc: 'Outstanding assets, due dates and returned condition.' },
  { icon: Database, title: 'Requests & adjustments', desc: 'Staff requests, approvals and stock corrections.' },
  { icon: PieChart, title: 'Budget & damage liabilities', desc: 'Department budget usage and loss or damage records.' },
];

const WORKFLOW_STEPS = [
  { title: 'Receive stock', icon: Inbox, desc: 'Log deliveries with supplier, quantity and unit cost.' },
  { title: 'Track inventory', icon: Package, desc: 'Keep live quantities per item and department against a minimum level.' },
  { title: 'Issue to departments', icon: Layers, desc: 'Record each issue with recipient, department and reason.' },
  { title: 'Borrow and return', icon: RefreshCw, desc: 'Follow non-consumable assets through due dates and return condition.' },
  { title: 'Monitor budget', icon: DollarSign, desc: 'See allocation and expenditure for each department as it is used.' },
  { title: 'Review and report', icon: FileText, desc: 'Produce PDF reports and audit trails for management review.' },
];

const IMPACT_ITEMS = [
  { icon: TrendingUp, title: 'Digital transformation', desc: 'Replace paper registers with one reliable digital record of institutional inventory.' },
  { icon: Shield, title: 'Accountability', desc: 'Every movement is logged with a who, what and when, so each item can be traced.' },
  { icon: PieChart, title: 'Budget visibility', desc: 'See what each department holds and consumes, and spot pressure before it becomes a shortage.' },
  { icon: Building2, title: 'Department autonomy', desc: 'Each department keeps its own inventory, requests and reports, while leadership keeps the full picture.' },
  { icon: Clock, title: 'Time saved', desc: 'Routine stock counts, reports and approvals stop consuming staff hours.' },
  { icon: Layers, title: 'Modern operations', desc: 'Built around how real teams handle stores, supplies and assets.' },
];

const CAPABILITIES = [
  { icon: FileText, label: 'PDF exports' },
  { icon: FileSpreadsheet, label: 'CSV import / export' },
  { icon: Languages, label: 'English & French' },
  { icon: Lock, label: 'Role-based access' },
];

const MODULES = [
  'Inventory', 'Stock In', 'Stock Out', 'Adjustments', 'Borrowings', 'Returns',
  'Requests', 'Suppliers', 'Budget', 'Reports', 'Departments', 'Users',
];

// ─────────────────────────────────────────────────────────────────────────────
// Shared primitives
// ─────────────────────────────────────────────────────────────────────────────

function SectionHeading({ badge, title, subtitle, align = 'center' }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.45 }}
      className={`mb-12 sm:mb-14 ${align === 'center' ? 'text-center' : ''}`}
    >
      {badge && (
        <span
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider mb-5"
          style={{ backgroundColor: 'var(--badge-bg)', color: 'var(--primary-dark)' }}
        >
          {badge}
        </span>
      )}
      <h2
        className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight mb-4"
        style={{ color: 'var(--text-primary)' }}
      >
        {title}
      </h2>
      {subtitle && (
        <p
          className={`text-base md:text-lg leading-relaxed ${align === 'center' ? 'max-w-2xl mx-auto' : 'max-w-xl'}`}
          style={{ color: 'var(--text-muted)' }}
        >
          {subtitle}
        </p>
      )}
    </motion.div>
  );
}

const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#287BFF] px-6 py-3 text-sm font-bold text-white ' +
  'transition-colors duration-200 hover:bg-[#1B5FE0] focus:outline-none focus-visible:ring-2 ' +
  'focus-visible:ring-[#287BFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--bg-primary)]';

const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold ' +
  'transition-colors duration-200 focus:outline-none focus-visible:ring-2 ' +
  'focus-visible:ring-[#287BFF] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--bg-primary)]';

// ─────────────────────────────────────────────────────────────────────────────
// Navbar
// ─────────────────────────────────────────────────────────────────────────────

function Navbar({ dark, toggleTheme, scrolled, mobileOpen, setMobileOpen }) {
  const { t } = useI18n();
  const navigate = useNavigate();

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-200 ${
        scrolled ? 'shadow-sm' : ''
      }`}
      style={{
        backgroundColor: scrolled ? (dark ? 'rgba(8, 11, 18, 0.96)' : 'rgba(244, 247, 252, 0.96)') : 'transparent',
        borderBottom: scrolled ? '1px solid var(--border-color)' : '1px solid transparent',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#287BFF] rounded-md" aria-label="VEYRO Inventory Hub">
            <BrandLogo size="sm" />
          </Link>

          {/* Center nav */}
          <nav className="hidden lg:flex items-center gap-1" aria-label={t('Main navigation')}>
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#287BFF]"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t(item.label)}
              </a>
            ))}
          </nav>

          {/* Right */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2.5 rounded-lg transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#287BFF]"
              style={{ color: 'var(--text-muted)' }}
              title={dark ? t('Switch to light mode') : t('Switch to dark mode')}
              aria-label={dark ? t('Switch to light mode') : t('Switch to dark mode')}
            >
              {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>

            <div className="hidden md:flex items-center gap-2">
              <button
                onClick={() => navigate('/login')}
                className="px-4 py-2 rounded-lg text-sm font-bold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#287BFF]"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t('Login')}
              </button>
              <button onClick={() => navigate('/login')} className={primaryButtonClass}>
                {t('Launch System')}
              </button>
            </div>

            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2.5 rounded-lg transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#287BFF]"
              style={{ color: 'var(--text-secondary)' }}
              aria-label={mobileOpen ? t('Close') : t('Menu')}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden overflow-hidden border-t"
            style={{ backgroundColor: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
          >
            <nav className="px-4 py-5 space-y-1" aria-label={t('Mobile navigation')}>
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block px-4 py-3 rounded-lg text-sm font-semibold transition-colors duration-150"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {t(item.label)}
                </a>
              ))}
              <hr className="my-3" style={{ borderColor: 'var(--border-color)' }} />
              <button
                onClick={() => { setMobileOpen(false); navigate('/login'); }}
                className={`${secondaryButtonClass} w-full`}
                style={{ color: 'var(--text-secondary)' }}
              >
                {t('Login')}
              </button>
              <button
                onClick={() => { setMobileOpen(false); navigate('/login'); }}
                className={`${primaryButtonClass} w-full`}
              >
                {t('Launch System')}
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Hero
// ─────────────────────────────────────────────────────────────────────────────

function HeroSection({ dark }) {
  const { t } = useI18n();
  const navigate = useNavigate();

  const trustBadges = [
    { icon: BarChart3, label: 'Department Analytics' },
    { icon: Clock, label: 'Real-Time Reporting' },
    { icon: DollarSign, label: 'Budget Intelligence' },
  ];

  return (
    <section className="relative overflow-hidden pt-28 pb-16 sm:pt-32 lg:pt-36 lg:pb-24">

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-[1.02fr_1fr] gap-12 lg:gap-14 items-center">
          {/* Copy */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <span
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider mb-6"
              style={{ backgroundColor: 'var(--badge-bg)', color: 'var(--primary-dark)' }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--primary)' }} aria-hidden="true" />
              {t('Everything. Under control.')}
            </span>

            <h1
              className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight leading-[1.1] mb-5"
              style={{ color: 'var(--text-primary)' }}
            >
              {t('Every item accounted for.')}
              <span className="block mt-1.5">{t('Every department in view.')}</span>
            </h1>

            <p
              className="text-base sm:text-lg leading-relaxed mb-8 max-w-xl"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('VEYRO Inventory Hub gives you one reliable record of what you own — stock levels, departments, budgets, borrowing and reports, in a single system.')}
            </p>

            <div className="flex flex-col sm:flex-row gap-3 mb-9">
              <button onClick={() => navigate('/login')} className={primaryButtonClass}>
                {t('Launch System')}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <a
                href="#features"
                className={secondaryButtonClass}
                style={{
                  backgroundColor: 'var(--card-bg)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-color)',
                }}
              >
                {t('Explore Features')}
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>

            <ul className="flex flex-wrap items-center gap-x-6 gap-y-3">
              {trustBadges.map((badge) => {
                const Icon = badge.icon;
                return (
                  <li key={badge.label} className="flex items-center gap-2">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--badge-bg)' }}
                      aria-hidden="true"
                    >
                      <Icon className="w-4 h-4" style={{ color: 'var(--primary-dark)' }} />
                    </span>
                    <span className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      {t(badge.label)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </motion.div>

          {/* Product preview */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="w-full max-w-xl mx-auto lg:max-w-none"
          >
            <DashboardPreview />
            <p className="mt-3 text-center text-[11px]" style={{ color: 'var(--text-disabled)' }}>
              {t('Illustrative preview built with the demo dataset — no live institution data.')}
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// System showcase
// ─────────────────────────────────────────────────────────────────────────────

function SystemShowcase() {
  const { t } = useI18n();
  return (
    <section id="features" className="relative py-20 sm:py-24 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge={t('Live System')}
          title={t('Built for Real Operations')}
          subtitle={t('A complete toolkit purpose-built for modern operations and department intelligence.')}
        />

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="rounded-xl border p-5 sm:p-6 transition-colors duration-200 hover:border-[#287BFF]"
                style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}
              >
                <div
                  className="w-11 h-11 rounded-lg flex items-center justify-center mb-4"
                  style={{ backgroundColor: 'var(--badge-bg)' }}
                  aria-hidden="true"
                >
                  <Icon className="w-5 h-5" style={{ color: 'var(--primary-dark)' }} />
                </div>
                <h3 className="text-base font-bold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  {t(feature.title)}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {t(feature.desc)}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Department intelligence
// ─────────────────────────────────────────────────────────────────────────────

function DepartmentIntelligence() {
  const { t } = useI18n();

  return (
    <section id="departments" className="relative py-20 sm:py-24 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge={t('Department Intelligence')}
          title={t('Each Department, Fully Autonomous')}
          subtitle={t('Each department operates independently with dedicated inventory intelligence, budgeting, and reporting.')}
        />

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {DEPARTMENTS.map((dept) => {
            const Icon = dept.icon;
            return (
              <div
                key={dept.name}
                className="rounded-xl border p-5 sm:p-6 transition-colors duration-200 hover:border-[#287BFF]"
                style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}
              >
                <div className="flex items-center gap-3 mb-3">
                  <span
                    className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${dept.tone}18` }}
                    aria-hidden="true"
                  >
                    <Icon className="w-5 h-5" style={{ color: dept.tone }} />
                  </span>
                  <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                    {t(dept.name)}
                  </h3>
                </div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {t(dept.desc)}
                </p>
              </div>
            );
          })}

          {/* Statement card */}
          <div
            className="rounded-xl border p-5 sm:p-6 flex flex-col justify-center"
            style={{ backgroundColor: 'var(--subtle-bg)', borderColor: 'var(--subtle-border)' }}
          >
            <p className="text-sm font-semibold leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t('Each department operates independently with intelligent inventory tracking, budgeting, reporting, and analytics.')}
            </p>
            <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
              {t('The five departments above are the ones included in the demo dataset.')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Reports
// ─────────────────────────────────────────────────────────────────────────────

const SAMPLE_REPORT_ROWS = [
  { item: 'A4 Copy Paper 80gsm', unit: 'ream', onHand: 260, min: 40 },
  { item: 'Dell Latitude 3420 Laptop', unit: 'pcs', onHand: 24, min: 5 },
  { item: 'Magnetic Whiteboard 120x90cm', unit: 'pcs', onHand: 11, min: 3 },
  { item: 'Sulfo Detergent 5L', unit: 'bottle', onHand: 55, min: 12 },
];

function ReportsSection() {
  const { t } = useI18n();

  return (
    <section id="reports" className="relative py-20 sm:py-24 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge={t('Reporting Suite')}
          title={t('Professional Reporting & Business Intelligence')}
          subtitle={t('Decision-grade insights, PDF exports, and live dashboards across every dimension of your operations.')}
        />

        <div className="grid lg:grid-cols-2 gap-5 lg:gap-6 mb-10">
          {/* Report catalogue */}
          <div className="grid sm:grid-cols-2 gap-3">
            {REPORTS.map((report) => {
              const Icon = report.icon;
              return (
                <div
                  key={report.title}
                  className="flex items-start gap-3 rounded-xl border p-4"
                  style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}
                >
                  <span
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--badge-bg)' }}
                    aria-hidden="true"
                  >
                    <Icon className="w-4 h-4" style={{ color: 'var(--primary-dark)' }} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{t(report.title)}</p>
                    <p className="text-xs leading-snug mt-0.5" style={{ color: 'var(--text-muted)' }}>{t(report.desc)}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sample report preview */}
          <div
            className="rounded-xl border overflow-hidden"
            style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}
          >
            <div
              className="flex items-center justify-between gap-3 px-5 py-3"
              style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}
            >
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4" style={{ color: 'var(--primary-dark)' }} aria-hidden="true" />
                <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  {t('Inventory status report')}
                </p>
              </div>
              <span
                className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={{ backgroundColor: 'var(--badge-bg)', color: 'var(--primary-dark)' }}
              >
                {t('Sample data')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[380px] text-left">
                <thead>
                  <tr>
                    {['Item', 'Unit', 'On hand', 'Minimum'].map((head) => (
                      <th
                        key={head}
                        className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider"
                        style={{ color: 'var(--text-disabled)', borderBottom: '1px solid var(--border-color)' }}
                      >
                        {t(head)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SAMPLE_REPORT_ROWS.map((row) => (
                    <tr key={row.item}>
                      <td className="px-4 py-2.5 text-xs font-semibold" style={{ color: 'var(--text-primary)', borderBottom: '1px solid var(--border-light)' }}>
                        {row.item}
                      </td>
                      <td className="px-4 py-2.5 text-xs" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-light)' }}>
                        {t(row.unit)}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-bold" style={{ color: 'var(--accent-green)', borderBottom: '1px solid var(--border-light)' }}>
                        {row.onHand}
                      </td>
                      <td className="px-4 py-2.5 text-xs" style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-light)' }}>
                        {row.min}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3">
              <p className="text-[11px]" style={{ color: 'var(--text-disabled)' }}>
                {t('Every report can be filtered by department, date range or status, then exported as a PDF.')}
              </p>
            </div>
          </div>
        </div>

        {/* Capabilities */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {CAPABILITIES.map((capability) => {
            const Icon = capability.icon;
            return (
              <div
                key={capability.label}
                className="flex items-center gap-3 rounded-xl border px-4 py-3"
                style={{ backgroundColor: 'var(--subtle-bg)', borderColor: 'var(--subtle-border)' }}
              >
                <Icon className="w-4 h-4 shrink-0" style={{ color: 'var(--primary-dark)' }} aria-hidden="true" />
                <span className="text-xs sm:text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  {t(capability.label)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Workflow
// ─────────────────────────────────────────────────────────────────────────────

function WorkflowSection() {
  const { t } = useI18n();

  return (
    <section id="analytics" className="relative py-20 sm:py-24 scroll-mt-20">
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge={t('Workflow')}
          title={t('From Stock In to Analytics')}
          subtitle={t('A seamless, intelligent workflow connecting every aspect of inventory management.')}
        />

        <ol className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {WORKFLOW_STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <li
                key={step.title}
                className="relative rounded-xl border p-5"
                style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}
              >
                <div className="flex items-center gap-3 mb-3">
                  <span
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-sm font-bold text-white"
                    style={{ backgroundColor: 'var(--primary-dark)' }}
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <Icon className="w-4 h-4" style={{ color: 'var(--text-disabled)' }} aria-hidden="true" />
                  <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{t(step.title)}</h3>
                </div>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>{t(step.desc)}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// About / brand approach
// ─────────────────────────────────────────────────────────────────────────────

function StudentInnovation() {
  const { t } = useI18n();

  return (
    <section id="about" className="relative py-20 sm:py-24 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-14 items-start">
          <div>
            <SectionHeading
              badge={t('About VEYRO')}
              title={t('Clarity by design. Control by default.')}
              align="left"
            />
            <p className="text-base leading-relaxed mb-4" style={{ color: 'var(--text-muted)' }}>
              {t('VEYRO Inventory Hub is built around a simple idea: every item, movement and budget should be visible, traceable and easy to act on.')}
            </p>
            <p className="text-base leading-relaxed mb-4" style={{ color: 'var(--text-muted)' }}>
              {t('The system removes paper registers and disconnected spreadsheets from daily operations, so your team works from one accurate, shared record.')}
            </p>
            <p className="text-base leading-relaxed mb-8" style={{ color: 'var(--text-muted)' }}>
              {t('Every module is part of the working platform — no mock data, no decorative controls.')}
            </p>

            <a
              href="#features"
              className={secondaryButtonClass}
              style={{
                backgroundColor: 'var(--badge-bg)',
                color: 'var(--primary-dark)',
                border: '1px solid var(--subtle-border)',
              }}
            >
              <Layers className="w-4 h-4" aria-hidden="true" />
              {t('Explore the platform')}
            </a>
          </div>

          {/* Genuine system overview instead of invented engineering metrics */}
          <div
            className="rounded-xl border p-5 sm:p-7"
            style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}
          >
            <h3 className="text-base font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
              {t('What the system covers')}
            </h3>
            <p className="text-sm mb-5" style={{ color: 'var(--text-muted)' }}>
              {t('Every module below is part of the working application.')}
            </p>

            <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 mb-6">
              {MODULES.map((module) => (
                <li key={module} className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-green)' }} aria-hidden="true" />
                  <span className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t(module)}</span>
                </li>
              ))}
            </ul>

            <div className="pt-5" style={{ borderTop: '1px solid var(--border-color)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-3" style={{ color: 'var(--text-disabled)' }}>
                {t('Built with')}
              </p>
              <div className="flex flex-wrap gap-2">
                {['React', 'Node.js', 'MySQL'].map((tech) => (
                  <span
                    key={tech}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold"
                    style={{ backgroundColor: 'var(--subtle-bg)', color: 'var(--text-secondary)' }}
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Impact
// ─────────────────────────────────────────────────────────────────────────────

function ImpactSection() {
  const { t } = useI18n();

  return (
    <section className="relative py-20 sm:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge={t('Why This Matters')}
          title={t('Beyond Features — A Quiet Shift')}
          subtitle={t('How your organization works and accounts for what it owns.')}
        />

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {IMPACT_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border p-5 sm:p-6"
                style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}
              >
                <span
                  className="w-11 h-11 rounded-lg flex items-center justify-center mb-4"
                  style={{ backgroundColor: 'var(--badge-bg)' }}
                  aria-hidden="true"
                >
                  <Icon className="w-5 h-5" style={{ color: 'var(--primary-dark)' }} />
                </span>
                <h3 className="text-base font-bold mb-2" style={{ color: 'var(--text-primary)' }}>{t(item.title)}</h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>{t(item.desc)}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Contact — form logic and API integration preserved unchanged
// ─────────────────────────────────────────────────────────────────────────────

function ContactSection() {
  const { t } = useI18n();
  const [formData, setFormData] = useState({ name: '', email: '', subject: '', message: '' });
  const [status, setStatus] = useState('idle'); // idle | sending | success | error
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const validate = () => {
    const errors = {};
    if (!formData.name.trim() || formData.name.trim().length < 2) errors.name = 'Name is required (min 2 characters)';
    if (!formData.email.trim()) errors.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) errors.email = 'Please enter a valid email';
    if (!formData.subject.trim() || formData.subject.trim().length < 3) errors.subject = 'Subject is required (min 3 characters)';
    if (!formData.message.trim() || formData.message.trim().length < 10) errors.message = 'Message is required (min 10 characters)';
    return errors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    // Clear field error on change
    if (fieldErrors[name]) {
      setFieldErrors(prev => ({ ...prev, [name]: '' }));
    }
    if (errorMsg) setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setStatus('sending');

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus('success');
        setFormData({ name: '', email: '', subject: '', message: '' });
        // Reset success state after 6 seconds
        setTimeout(() => setStatus('idle'), 6000);
      } else {
        setStatus('error');
        setErrorMsg(data.message || 'Something went wrong. Please try again.');
        if (data.errors) {
          const fieldErrs = {};
          data.errors.forEach(err => { fieldErrs[err.field] = err.message; });
          setFieldErrors(fieldErrs);
        }
      }
    } catch (err) {
      setStatus('error');
      setErrorMsg('Network error. Please check your connection and try again.');
    }
  };

  const inputClass = (field) => `
    w-full px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 outline-none
    ${fieldErrors[field] ? 'ring-2 ring-red-500/50' : 'focus:ring-2 focus:ring-[#287BFF]/50'}
  `;

  return (
    <section id="contact" className="relative py-20 sm:py-24 scroll-mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SectionHeading
          badge={t('Get in Touch')}
          title={t("Let's Start a Conversation")}
          subtitle={t("Have questions about VEYRO Inventory Hub? Want a demo or partnership inquiry? We'd love to hear from you.")}
        />

        <div className="max-w-3xl mx-auto">
          <div
            className="rounded-2xl border p-6 sm:p-9"
            style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--border-color)' }}
          >
            {/* Success state */}
            {status === 'success' ? (
              <div className="text-center py-8">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
                  style={{ backgroundColor: 'rgba(34, 197, 94, 0.12)' }}
                >
                  <CheckCircle className="w-8 h-8 text-green-500" aria-hidden="true" />
                </div>
                <h3 className="text-xl font-extrabold mb-2" style={{ color: 'var(--text-primary)' }}>
                  {t('Message Sent Successfully!')}
                </h3>
                <p className="text-sm max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {t('Thank you for reaching out! We have received your message and will get back to you as soon as possible. A confirmation has been sent to your email.')}
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {status === 'error' && errorMsg && (
                  <div
                    className="p-4 rounded-lg text-sm font-semibold"
                    style={{
                      backgroundColor: 'rgba(239, 68, 68, 0.08)',
                      color: '#EF4444',
                      border: '1px solid rgba(239, 68, 68, 0.2)',
                    }}
                  >
                    {errorMsg}
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-5">
                  <div>
                    <label htmlFor="contact-name" className="block text-sm font-bold mb-2" style={{ color: 'var(--text-secondary)' }}>
                      {t('Full Name')}
                    </label>
                    <input
                      id="contact-name"
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder={t('Enter your name')}
                      className={inputClass('name')}
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        color: 'var(--text-primary)',
                        border: fieldErrors.name ? '' : '1.5px solid var(--border-color)',
                      }}
                    />
                    {fieldErrors.name && (
                      <p className="text-xs mt-1.5 font-medium" style={{ color: '#EF4444' }}>{fieldErrors.name}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="block text-sm font-bold mb-2" style={{ color: 'var(--text-secondary)' }}>
                      {t('Email Address')}
                    </label>
                    <input
                      id="contact-email"
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder={t('Enter your email')}
                      className={inputClass('email')}
                      style={{
                        backgroundColor: 'var(--bg-secondary)',
                        color: 'var(--text-primary)',
                        border: fieldErrors.email ? '' : '1.5px solid var(--border-color)',
                      }}
                    />
                    {fieldErrors.email && (
                      <p className="text-xs mt-1.5 font-medium" style={{ color: '#EF4444' }}>{fieldErrors.email}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-subject" className="block text-sm font-bold mb-2" style={{ color: 'var(--text-secondary)' }}>
                    {t('Subject')}
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    name="subject"
                    value={formData.subject}
                    onChange={handleChange}
                    placeholder={t('What is this regarding?')}
                    className={inputClass('subject')}
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      color: 'var(--text-primary)',
                      border: fieldErrors.subject ? '' : '1.5px solid var(--border-color)',
                    }}
                  />
                  {fieldErrors.subject && (
                    <p className="text-xs mt-1.5 font-medium" style={{ color: '#EF4444' }}>{fieldErrors.subject}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-sm font-bold mb-2" style={{ color: 'var(--text-secondary)' }}>
                    {t('Message')}
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    placeholder={t('Tell us more about your inquiry...')}
                    rows="5"
                    className={inputClass('message')}
                    style={{
                      backgroundColor: 'var(--bg-secondary)',
                      color: 'var(--text-primary)',
                      border: fieldErrors.message ? '' : '1.5px solid var(--border-color)',
                      resize: 'vertical',
                      minHeight: '120px',
                    }}
                  />
                  {fieldErrors.message && (
                    <p className="text-xs mt-1.5 font-medium" style={{ color: '#EF4444' }}>{fieldErrors.message}</p>
                  )}
                  <p className="text-xs mt-2" style={{ color: 'var(--text-disabled)' }}>
                    {formData.message.length}{t('/2000 characters')}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={status === 'sending'}
                  className={`${primaryButtonClass} w-full py-3.5 text-base disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:bg-[#287BFF]`}
                >
                  {status === 'sending' ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                      {t('Sending...')}
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" aria-hidden="true" />
                      {t('Send Message')}
                    </>
                  )}
                </button>

                <p className="text-xs text-center" style={{ color: 'var(--text-disabled)' }}>
                  {t('We typically respond within 24 hours. Your information is kept private.')}
                </p>
              </form>
            )}
          </div>

          {/* Contact info */}
          <div className="grid sm:grid-cols-2 gap-4 mt-6">
            <div
              className="flex items-center gap-4 p-5 rounded-xl border"
              style={{ backgroundColor: 'var(--subtle-bg)', borderColor: 'var(--subtle-border)' }}
            >
              <div
                className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--badge-bg)' }}
              >
                <Mail className="w-5 h-5" style={{ color: 'var(--primary-dark)' }} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{t('Contact form')}</p>
                <p className="text-xs mt-0.5 break-words" style={{ color: 'var(--text-muted)' }}>{t('Send us a message directly.')}</p>
              </div>
            </div>

            <div
              className="flex items-center gap-4 p-5 rounded-xl border"
              style={{ backgroundColor: 'var(--subtle-bg)', borderColor: 'var(--subtle-border)' }}
            >
              <div
                className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--badge-bg)' }}
              >
                <Clock className="w-5 h-5" style={{ color: 'var(--primary-dark)' }} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{t('Response time')}</p>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{t('Within 24 hours')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Footer
// ─────────────────────────────────────────────────────────────────────────────

function FooterSection({ dark }) {
  const { t } = useI18n();

  const quickLinks = [
    { label: 'Features', href: '#features' },
    { label: 'Departments', href: '#departments' },
    { label: 'Reports', href: '#reports' },
    { label: 'Workflow', href: '#analytics' },
    { label: 'About', href: '#about' },
  ];

  return (
    <footer className="relative py-16 sm:py-20 border-t" style={{ backgroundColor: '#080B12', color: '#F4F7FC', borderColor: 'rgba(255, 255, 255, 0.08)' }}>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-12">
          <div className="lg:col-span-2">
            <div className="mb-5">
              <BrandLogo size="md" inverted />
            </div>
            <p className="text-sm leading-relaxed max-w-md mb-4" style={{ color: '#8996AA' }}>
              {t('VEYRO Inventory Hub is a premium operations platform for stock, departments, budgets, reporting and analytics.')}
            </p>
            <p className="font-display text-sm font-medium" style={{ color: '#F4F7FC' }}>
              {t('Everything. Under control.')}
            </p>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider mb-4" style={{ color: '#8996AA' }}>{t('Quick Links')}</h4>
            <ul className="space-y-2.5">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="text-sm hover:text-white transition-colors duration-200 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#287BFF]" style={{ color: '#8996AA' }}
                  >
                    {t(link.label)}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider mb-4" style={{ color: '#8996AA' }}>{t('Get Started')}</h4>
            <ul className="space-y-2.5">
              <li>
                <Link
                  to="/login"
                  className="text-sm hover:text-white transition-colors duration-200 inline-flex items-center gap-1.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#287BFF]"
                  style={{ color: '#8996AA' }}
                >
                  {t('Login')}
                </Link>
              </li>
              <li>
                <a
                  href="#about"
                  className="text-sm hover:text-white transition-colors duration-200 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#287BFF]"
                  style={{ color: '#8996AA' }}
                >
                  {t('About VEYRO')}
                </a>
              </li>
              <li>
                <a
                  href="#contact"
                  className="text-sm hover:text-white transition-colors duration-200 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#287BFF]"
                  style={{ color: '#8996AA' }}
                >
                  {t('Contact')}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="my-10 h-px" style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)' }} />

        <div className="flex flex-col md:flex-row items-center justify-between gap-3">
          <p className="text-sm text-center md:text-left" style={{ color: '#8996AA' }}>
            © {new Date().getFullYear()} VEYRO Inventory Hub
          </p>
          <p className="text-xs text-center md:text-right" style={{ color: '#8996AA' }}>
            {t('Everything. Under control.')}
          </p>
        </div>
      </div>
    </footer>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Scroll to top
// ─────────────────────────────────────────────────────────────────────────────

function ScrollToTop() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => setVisible(window.scrollY > 400);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-6 right-6 z-40 w-11 h-11 rounded-lg flex items-center justify-center bg-[#287BFF] text-white shadow-lg transition-colors duration-200 hover:bg-[#1B5FE0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#287BFF] focus-visible:ring-offset-2"
          aria-label={t('Back to top')}
        >
          <ArrowRight className="w-5 h-5 -rotate-90" aria-hidden="true" />
        </motion.button>
      )}
    </AnimatePresence>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main landing page
// ─────────────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Sync with ThemeContext (existing behaviour preserved)
  const localDark = document.documentElement.classList.contains('dark');
  const [dark, setDark] = useState(localDark);

  const toggleTheme = useCallback(() => {
    setDark(prev => {
      const next = !prev;
      localStorage.setItem('theme', next ? 'dark' : 'light');
      document.documentElement.classList.toggle('dark', next);
      return next;
    });
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Landing page needs body scroll (the app layout manages its own overflow)
  useEffect(() => {
    document.body.style.overflowY = 'auto';
    document.body.style.overflowX = 'hidden';
    return () => {
      document.body.style.overflowY = '';
      document.body.style.overflowX = '';
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen" style={{ backgroundColor: 'var(--bg-primary)' }}>
        <Navbar
          dark={dark}
          toggleTheme={toggleTheme}
          scrolled={scrolled}
          mobileOpen={mobileOpen}
          setMobileOpen={setMobileOpen}
        />

        <main>
          <HeroSection dark={dark} />
          <SystemShowcase />
          <DepartmentIntelligence />
          <ReportsSection />
          <WorkflowSection />
          <StudentInnovation />
          <ImpactSection />
          <ContactSection />
        </main>

        <FooterSection dark={dark} />
        <ScrollToTop />
      </div>
    </MotionConfig>
  );
}
