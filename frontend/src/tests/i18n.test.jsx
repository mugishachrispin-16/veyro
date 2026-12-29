import { render, screen, fireEvent, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { I18nProvider, useI18n } from '../i18n/I18nContext'
import { createTranslator, normalizeLanguage } from '../i18n'
import en from '../i18n/dictionaries/en'
import fr from '../i18n/dictionaries/fr'

vi.mock('../services/api', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}))

function Probe() {
  const { t, language, setLanguage, formatDate, formatCurrency } = useI18n()
  return (
    <div>
      <span data-testid="language">{language}</span>
      <span data-testid="translated">{t('Dashboard')}</span>
      <span data-testid="generic">{t('Total Items')}</span>
      <span data-testid="missing">{t('A string with no French translation')}</span>
      <span data-testid="date">{formatDate('2026-11-10')}</span>
      <span data-testid="currency">{formatCurrency(1234.5, 'RWF')}</span>
      <button onClick={() => setLanguage('fr')}>to-fr</button>
      <button onClick={() => setLanguage('en')}>to-en</button>
    </div>
  )
}

const renderProbe = () =>
  render(
    <I18nProvider>
      <Probe />
    </I18nProvider>
  )

describe('i18n — language switching', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('lang')
  })

  it('defaults to English', () => {
    renderProbe()
    expect(screen.getByTestId('language')).toHaveTextContent('en')
    expect(screen.getByTestId('translated')).toHaveTextContent('Dashboard')
    expect(document.documentElement.getAttribute('lang')).toBe('en')
  })

  it('switches English → French and translates labels', () => {
    renderProbe()
    fireEvent.click(screen.getByText('to-fr'))

    expect(screen.getByTestId('language')).toHaveTextContent('fr')
    expect(screen.getByTestId('translated')).toHaveTextContent('Tableau de bord')
    expect(screen.getByTestId('generic')).toHaveTextContent('Total des articles')
    expect(document.documentElement.getAttribute('lang')).toBe('fr')
    expect(localStorage.getItem('mizero_language')).toBe('fr')
  })

  it('switches French → English again', () => {
    renderProbe()
    fireEvent.click(screen.getByText('to-fr'))
    fireEvent.click(screen.getByText('to-en'))

    expect(screen.getByTestId('language')).toHaveTextContent('en')
    expect(screen.getByTestId('translated')).toHaveTextContent('Dashboard')
  })

  it('restores the stored language after a reload (fresh mount)', () => {
    localStorage.setItem('mizero_language', 'fr')
    renderProbe()
    expect(screen.getByTestId('language')).toHaveTextContent('fr')
    expect(screen.getByTestId('translated')).toHaveTextContent('Tableau de bord')
  })

  it('falls back to English for a missing French translation', () => {
    localStorage.setItem('mizero_language', 'fr')
    renderProbe()
    expect(screen.getByTestId('missing')).toHaveTextContent('A string with no French translation')
  })
})

describe('i18n — locale formatting', () => {
  beforeEach(() => localStorage.clear())

  it('formats dates per locale', () => {
    renderProbe()
    const englishDate = screen.getByTestId('date').textContent
    act(() => screen.getByText('to-fr').click())
    const frenchDate = screen.getByTestId('date').textContent

    expect(englishDate).toMatch(/2026/)
    expect(frenchDate).toMatch(/2026/)
    expect(frenchDate).not.toBe(englishDate)
    // French dates use the French month abbreviation for November
    expect(frenchDate.toLowerCase()).toContain('nov')
  })

  it('keeps the same numeric value while switching locale', () => {
    renderProbe()
    const english = screen.getByTestId('currency').textContent
    act(() => screen.getByText('to-fr').click())
    const french = screen.getByTestId('currency').textContent

    const digits = (value) => value.replace(/[^0-9]/g, '')
    expect(digits(french)).toBe(digits(english))
    expect(french).not.toBe(english)
  })
})

describe('i18n — dictionaries', () => {
  it('uses the same keys in both dictionaries', () => {
    expect(Object.keys(fr).sort()).toEqual(Object.keys(en).sort())
  })

  it('has no French value left identical to an English sentence by accident', () => {
    // Single words, brand names and technical tokens can legitimately be
    // identical in French; full sentences must not be.
    const brandNames = new Set([
      'VEYRO Inventory Hub',
      'Inventory Hub',
      'VEYRO INVENTORY HUB',
    ])
    const identicalSentences = Object.keys(fr).filter(
      (key) => key === fr[key] && key.includes(' ') && key.length > 12 && !brandNames.has(key)
    )
    expect(identicalSentences).toEqual([])
  })

  it('normalizes unknown or regional locales', () => {
    expect(normalizeLanguage('fr-FR')).toBe('fr')
    expect(normalizeLanguage('de')).toBe('en')
    expect(normalizeLanguage(undefined)).toBe('en')
  })

  it('interpolates dynamic values', () => {
    const t = createTranslator('en')
    expect(t('{{count}} selected', { count: 3 })).toBe('3 selected')
    expect(createTranslator('fr')('{{count}} selected', { count: 3 })).toBe('3 sélectionné(s)')
  })
})
