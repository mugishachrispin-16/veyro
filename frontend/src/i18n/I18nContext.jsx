import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { setFormatLanguage } from '../utils/format';
import {
  DEFAULT_LANGUAGE, LANGUAGES, STORAGE_KEY, createTranslator, getLocale, normalizeLanguage,
} from './index';

const I18nContext = createContext(null);

function readStoredLanguage() {
  try {
    return normalizeLanguage(localStorage.getItem(STORAGE_KEY) || DEFAULT_LANGUAGE);
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

/**
 * Central language provider.
 *
 * - The active language is kept in localStorage so a refresh keeps it.
 * - Signed-in users also get it stored on their account (`PUT /auth/language`),
 *   so it follows them to another device/browser and survives logout.
 */
export function I18nProvider({ children }) {
  const [language, setLanguageState] = useState(readStoredLanguage);

  const applyLanguage = useCallback((next) => {
    const code = normalizeLanguage(next);
    setLanguageState(code);
    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Storage can be unavailable (private mode); the app still works in-memory
    }
    document.documentElement.setAttribute('lang', code);
    setFormatLanguage(code);
    return code;
  }, []);

  // Apply the initial language to <html lang> and the formatter module
  useEffect(() => {
    applyLanguage(language);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Switch language. When the user is signed in the choice is persisted to
   * their profile; failures are non-fatal because localStorage already has it.
   */
  const setLanguage = useCallback((next, { persist = true } = {}) => {
    const code = applyLanguage(next);
    if (persist && typeof localStorage !== 'undefined' && localStorage.getItem('token')) {
      api.put('/auth/language', { language: code }).catch(() => {});
    }
    return code;
  }, [applyLanguage]);

  const t = useMemo(() => createTranslator(language), [language]);

  const value = useMemo(() => ({
    language,
    locale: getLocale(language),
    languages: LANGUAGES,
    setLanguage,
    t,
    formatNumber: (val, options) => new Intl.NumberFormat(getLocale(language), options).format(Number(val || 0)),
    formatDate: (date, options) => formatDateWith(date, language, options),
    formatDateTime: (date, options) => formatDateWith(date, language, { dateStyle: 'medium', timeStyle: 'short', ...options }),
    formatCurrency: (val, currency = 'RWF') => formatCurrencyWith(val, language, currency),
  }), [language, setLanguage, t]);

  return (
    <I18nContext.Provider value={value}>
      {children}
    </I18nContext.Provider>
  );
}

function toDate(date) {
  if (!date) return null;
  const parsed = date instanceof Date ? date : new Date(date);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDateWith(date, language, options = {}) {
  const parsed = toDate(date);
  if (!parsed) return '—';
  const locale = getLocale(language);
  const hasStyle = options.dateStyle || options.timeStyle;
  return new Intl.DateTimeFormat(locale, hasStyle ? options : { day: '2-digit', month: 'short', year: 'numeric', ...options }).format(parsed);
}

function formatCurrencyWith(val, language, currency) {
  const amount = Number(val || 0);
  const locale = getLocale(language);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(amount)} ${currency}`;
  }
}

// Fallback keeps components renderable in isolation (unit tests, storybooks)
// without wrapping every tree in a provider. The app itself always renders
// inside I18nProvider, so language switching works normally.
const FALLBACK_CONTEXT = {
  language: 'en',
  locale: getLocale('en'),
  languages: LANGUAGES,
  setLanguage: () => 'en',
  t: createTranslator('en'),
  formatNumber: (val, options) => new Intl.NumberFormat('en-GB', options).format(Number(val || 0)),
  formatDate: (date) => formatDateWith(date, 'en'),
  formatDateTime: (date) => formatDateWith(date, 'en', { dateStyle: 'medium', timeStyle: 'short' }),
  formatCurrency: (val, currency = 'RWF') => formatCurrencyWith(val, 'en', currency),
};

export function useI18n() {
  return useContext(I18nContext) || FALLBACK_CONTEXT;
}

/** Convenience hook for components that only need the translator. */
export function useTranslation() {
  return useI18n();
}

export default I18nContext;
