import { useI18n } from '../i18n/I18nContext';

/**
 * Compact EN / FR selector.
 * Text-only segmented control that stays reachable at every breakpoint.
 */
export default function LanguageSwitcher({ variant = 'compact', className = '' }) {
  const { language, setLanguage, languages, t } = useI18n();

  const options = Object.values(languages);

  return (
    <div
      role="group"
      aria-label={t('Change language')}
      title={t('Change language')}
      className={`inline-flex items-center rounded-md p-0.5 shrink-0 ${className}`}
      style={{ backgroundColor: 'var(--bg-primary)', border: '1px solid var(--border-color)' }}
    >
      {options.map((option) => {
        const isActive = option.code === language;
        return (
          <button
            key={option.code}
            type="button"
            onClick={() => setLanguage(option.code)}
            aria-pressed={isActive}
            aria-label={`${option.nativeLabel} (${option.short})`}
            title={option.nativeLabel}
            className="rounded px-2 py-1 text-xs font-medium transition-colors duration-150"
            style={{
              backgroundColor: isActive ? 'var(--card-bg)' : 'transparent',
              color: isActive ? 'var(--primary)' : 'var(--text-muted)',
              boxShadow: isActive ? 'var(--shadow-xs)' : 'none',
            }}
          >
            {variant === 'compact' ? option.short : option.nativeLabel}
          </button>
        );
      })}
    </div>
  );
}
