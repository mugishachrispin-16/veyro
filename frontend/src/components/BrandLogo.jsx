/**
 * VEYRO brand logo.
 * Centralizes the geometric V mark and the VEYRO wordmark for every screen.
 * The mark carries its own electric-blue identity; the wordmark inherits the
 * surrounding text colour so it works on both light and dark surfaces.
 */
export default function BrandLogo({
  variant = 'horizontal',
  size = 'md',
  className = '',
  showTagline = false,
  inverted = false,
}) {
  const wordColor = inverted ? 'text-[color:var(--sidebar-text)]' : 'text-[color:var(--text-primary)]';
  const subColor = inverted ? 'text-[color:var(--sidebar-muted)]' : 'text-[color:var(--text-muted)]';
  const markSizes = { sm: 24, md: 32, lg: 44, xl: 64, hero: 76 };
  const markPx = markSizes[size] || markSizes.md;
  const wordSizes = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-2xl',
    xl: 'text-3xl',
    hero: 'text-4xl',
  };
  const subSizes = {
    sm: 'text-[8px]',
    md: 'text-[9px]',
    lg: 'text-[10px]',
    xl: 'text-[11px]',
    hero: 'text-xs',
  };

  const Mark = (
    <svg
      width={markPx}
      height={markPx}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M12 14H22L32 37V50H27L12 14Z" fill="#287BFF" />
      <path d="M32 37L42 14H52L37 50H32V37Z" fill="#5A9CFF" />
    </svg>
  );

  if (variant === 'mark') {
    return (
      <span className={`inline-flex items-center ${className}`} role="img" aria-label="VEYRO">
        {Mark}
      </span>
    );
  }

  if (variant === 'stacked') {
    return (
      <span className={`inline-flex flex-col items-center text-center ${className}`}>
        {Mark}
        <span
          className={`font-display font-bold tracking-[0.24em] leading-none mt-4 ${wordColor} ${wordSizes[size]}`}
        >
          VEYRO
        </span>
        <span
          className={`font-semibold uppercase tracking-[0.28em] ${subColor} mt-2 ${subSizes[size]}`}
        >
          Inventory Hub
        </span>
        {showTagline && (
          <span className={`font-display text-sm mt-4 ${inverted ? 'text-[color:var(--sidebar-muted)]' : 'text-[color:var(--text-secondary)]'}`}>
            Everything. Under control.
          </span>
        )}
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
      {Mark}
      <span className="flex flex-col leading-none min-w-0">
        <span
          className={`font-display font-bold tracking-[0.2em] leading-none ${wordColor} ${wordSizes[size]}`}
        >
          VEYRO
        </span>
        <span
          className={`font-semibold uppercase tracking-[0.22em] leading-none mt-1.5 ${subColor} whitespace-nowrap ${subSizes[size]}`}
        >
          Inventory Hub
        </span>
      </span>
    </span>
  );
}
