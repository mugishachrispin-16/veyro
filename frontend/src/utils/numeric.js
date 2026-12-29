// ---------------------------------------------------------------------------
// Numeric form-input helpers
// ---------------------------------------------------------------------------
// Numeric form state is kept as a STRING so that an untouched field stays empty
// instead of rendering a "0" that the browser then keeps in front of whatever
// the user types ("0123"). Values are converted to numbers only when building
// the API payload, and only after the browser's own `required` / `min` / `max`
// validation has run.
// ---------------------------------------------------------------------------

/** Empty value for a numeric form field. */
export const EMPTY_NUMBER = '';

/**
 * Convert a numeric form value to a finite number for an API payload.
 * Blank / invalid input falls back to `fallback`.
 */
export const toNumber = (value, fallback = 0) => {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

/**
 * Convert a numeric form value to a whole number for an API payload.
 * Blank / invalid input falls back to `fallback`.
 */
export const toInt = (value, fallback = 0) => {
  if (value === '' || value === null || value === undefined) return fallback;
  const n = parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};
