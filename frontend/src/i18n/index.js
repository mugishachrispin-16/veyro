import en from './dictionaries/en';
import fr from './dictionaries/fr';

/**
 * Supported languages. `en` is the source language, so its dictionary is an
 * identity map generated from the French dictionary keys; anything missing
 * from `fr` falls back to English through `en` and finally to the key itself.
 */
export const LANGUAGES = {
  en: { code: 'en', short: 'EN', label: 'English', nativeLabel: 'English', flag: '🇬🇧', locale: 'en-GB' },
  fr: { code: 'fr', short: 'FR', label: 'French', nativeLabel: 'Français', flag: '🇫🇷', locale: 'fr-FR' },
};

export const DEFAULT_LANGUAGE = 'en';
export const STORAGE_KEY = 'mizero_language';

const DICTIONARIES = { en, fr };

export function isSupportedLanguage(language) {
  return Object.prototype.hasOwnProperty.call(DICTIONARIES, language);
}

export function normalizeLanguage(language) {
  if (!language || typeof language !== 'string') return DEFAULT_LANGUAGE;
  const code = language.toLowerCase().split('-')[0];
  return isSupportedLanguage(code) ? code : DEFAULT_LANGUAGE;
}

/**
 * Replace `{{name}}` placeholders with the given values.
 */
export function interpolate(template, params) {
  if (!params) return template;
  return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
  );
}

/**
 * Build a translation function for a language.
 * Lookup order: selected language → English → the English key itself.
 */
export function createTranslator(language) {
  const code = normalizeLanguage(language);
  const dictionary = DICTIONARIES[code] || en;
  return function translate(key, params) {
    if (typeof key !== 'string') return key;
    const value = dictionary[key] ?? en[key] ?? key;
    return interpolate(value, params);
  };
}

/**
 * Translate outside React (PDF generators, module-level helpers).
 * Reads the language the provider persists, so it always matches the UI.
 */
export function translateNow(key, params) {
  let code = DEFAULT_LANGUAGE;
  try {
    code = normalizeLanguage(localStorage.getItem(STORAGE_KEY) || DEFAULT_LANGUAGE);
  } catch {
    // storage unavailable — fall back to English
  }
  return createTranslator(code)(key, params);
}

export function getLocale(language) {
  return (LANGUAGES[normalizeLanguage(language)] || LANGUAGES[DEFAULT_LANGUAGE]).locale;
}

export default DICTIONARIES;
