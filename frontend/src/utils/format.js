/**
 * Locale-aware formatting helpers.
 *
 * The active language is registered by the I18nProvider through
 * `setFormatLanguage`, so existing `formatCurrency(value)` / `formatNumber(value)`
 * call sites automatically follow the language selected in the UI.
 */

let currentLanguage = 'en';

export function setFormatLanguage(language) {
  currentLanguage = language === 'fr' ? 'fr' : 'en';
}

export function getFormatLocale(language = currentLanguage) {
  return language === 'fr' ? 'fr-FR' : 'en-GB';
}

/**
 * Format a number as currency with 2 decimal places
 */
export function formatCurrency(val, language = currentLanguage) {
  return new Intl.NumberFormat(getFormatLocale(language), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(val || 0));
}

/**
 * Format a number with locale-aware separators (no decimals for integers)
 */
export function formatNumber(val, language = currentLanguage) {
  return new Intl.NumberFormat(getFormatLocale(language)).format(Number(val || 0));
}

/**
 * Format a large currency value in human-readable scale,
 * e.g. 2322901731.72 → "2.32 billion" / « 2,32 milliards ».
 * Values below 1,000 fall back to full currency formatting.
 */
export function formatCurrencyCompact(val, language = currentLanguage) {
  const num = Number(val || 0);
  const abs = Math.abs(num);
  const fmt = (value, digits) =>
    new Intl.NumberFormat(getFormatLocale(language), {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);

  if (abs >= 999.5e6) {
    return language === 'fr'
      ? `${fmt(num / 1e9, 2)} milliards`
      : `${fmt(num / 1e9, 2)} billion`;
  }
  if (abs >= 999.5e3) {
    return language === 'fr'
      ? `${fmt(num / 1e6, 2)} millions`
      : `${fmt(num / 1e6, 2)} million`;
  }
  if (abs >= 999.5) {
    return language === 'fr'
      ? `${fmt(num / 1e3, 1)} mille`
      : `${fmt(num / 1e3, 1)} thousand`;
  }
  return formatCurrency(num, language);
}

/**
 * Format a date using the active locale, e.g. 12 Nov 2026 / 12 nov. 2026.
 */
export function formatDate(date, options = {}, language = currentLanguage) {
  if (!date) return '—';
  const parsed = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsed.getTime())) return '—';
  const hasStyle = options.dateStyle || options.timeStyle;
  return new Intl.DateTimeFormat(
    getFormatLocale(language),
    hasStyle ? options : { day: '2-digit', month: 'short', year: 'numeric', ...options }
  ).format(parsed);
}

/**
 * Format a date and time using the active locale.
 */
export function formatDateTime(date, language = currentLanguage) {
  return formatDate(date, { dateStyle: 'medium', timeStyle: 'short' }, language);
}

/**
 * Format a numeric date string (YYYY-MM-DD) without timezone shifts.
 */
export function formatDateOnly(value, language = currentLanguage) {
  if (!value) return '—';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const [year, month, day] = value.slice(0, 10).split('-').map(Number);
    return formatDate(new Date(year, month - 1, day), {}, language);
  }
  return formatDate(value, {}, language);
}
