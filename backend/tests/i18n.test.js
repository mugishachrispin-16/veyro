const {
  renderNotification,
  translate,
  titlesFor,
  normalizeLanguage,
  isTemplate,
} = require('../utils/i18n');

describe('🌐 Backend notification translations', () => {
  test('renders the allocation message in English and French', () => {
    const params = { quantity: 5, item: 'Projector', partial: '', due: '' };

    const english = renderNotification('en', 'request.allocated', params);
    expect(english.title).toBe('Request Allocated');
    expect(english.message).toBe('5 of Projector has been issued to you.');

    const french = renderNotification('fr', 'request.allocated', params);
    expect(french.title).toBe('Demande attribuée');
    expect(french.message).toBe('5 × Projector vous a été attribué.');
  });

  test('renders the due-date reminder in the recipient language', () => {
    const params = { quantity: 2, item: 'Laptop', requestId: 42, date: '2026-11-20', days: 2 };

    expect(renderNotification('en', 'request.due_soon', params).message).toContain('is due back on');
    expect(renderNotification('fr', 'request.due_soon', params).message).toContain('doit être retourné le');
  });

  test('resolves nested localized fragments (partial allocation + due date)', () => {
    const params = {
      quantity: 3,
      item: 'Chair',
      partial: { tKey: 'request.partial', tParams: { remaining: 2, requested: 5 } },
      due: { tKey: 'request.expected_return', tParams: { date: '2026-12-01' } },
    };

    const french = renderNotification('fr', 'request.allocated', params);
    expect(french.message).toContain('2 sur 5 restent à attribuer.');
    expect(french.message).toContain('Retour prévu : 2026-12-01.');
  });

  test('translates return conditions', () => {
    const params = {
      quantity: 1,
      item: 'Drill',
      condition: { tKey: 'condition.damaged' },
      outstanding: { tKey: 'request.all_returned' },
    };

    const french = renderNotification('fr', 'request.return_recorded', params);
    expect(french.message).toContain('état endommagé');
    expect(french.message).toContain('Tous les articles ont été retournés.');
  });

  test('falls back to English for an unknown language', () => {
    const english = renderNotification('en', 'request.approved', { quantity: 1, item: 'Pen' });
    const fallback = renderNotification('de', 'request.approved', { quantity: 1, item: 'Pen' });
    expect(fallback).toEqual(english);
  });

  test('duplicate detection looks at both language variants of a title', () => {
    const titles = titlesFor('request.overdue', { quantity: 1, item: 'x', requestId: 1, date: '2026-01-01', days: 3 });
    expect(titles).toEqual(['Overdue Return', 'Retour en retard']);
  });

  test('every known template has both languages filled in', () => {
    const keys = [
      'request.approved', 'request.rejected', 'request.allocated', 'request.cancelled',
      'request.return_recorded', 'request.item_returned', 'request.due_soon',
      'request.due_today', 'request.overdue', 'borrowing.overdue_detected',
      'borrowing.created', 'borrowing.returned', 'stock_in.recorded',
      'stock_out.recorded', 'low_stock.alert', 'low_stock.alert_in_department',
    ];

    for (const key of keys) {
      expect(isTemplate(key)).toBe(true);
      const en = renderNotification('en', key, {});
      const fr = renderNotification('fr', key, {});
      expect(en.title.length).toBeGreaterThan(0);
      expect(fr.title.length).toBeGreaterThan(0);
      expect(en.message).not.toBe(fr.message);
    }
  });

  test('rejects unknown templates instead of storing an empty notification', () => {
    expect(() => renderNotification('en', 'does.not.exist', {})).toThrow(/Unknown notification template/);
  });

  test('normalizes language codes', () => {
    expect(normalizeLanguage('fr-FR')).toBe('fr');
    expect(normalizeLanguage('EN')).toBe('en');
    expect(normalizeLanguage(null)).toBe('en');
    expect(translate('fr', 'condition.good')).toBe('bon état');
  });
});
