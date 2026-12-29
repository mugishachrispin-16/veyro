/**
 * Backend message catalog for user-facing notifications.
 *
 * Notifications are stored per recipient, so the title and message are rendered
 * in that user's `preferred_language` at creation time. Adding a new message
 * means adding one entry here; call sites reference the key and parameters.
 */
const pool = require('../config/db');

const DEFAULT_LANGUAGE = 'en';
const SUPPORTED = ['en', 'fr'];

const MESSAGES = {
  'request.approved': {
    title: { en: 'Request Approved', fr: 'Demande approuvée' },
    message: {
      en: 'Your request for {{quantity}} of {{item}} has been approved.',
      fr: 'Votre demande de {{quantity}} × {{item}} a été approuvée.',
    },
  },
  'request.rejected': {
    title: { en: 'Request Rejected', fr: 'Demande rejetée' },
    message: {
      en: 'Your request for {{quantity}} of {{item}} has been rejected.',
      fr: 'Votre demande de {{quantity}} × {{item}} a été rejetée.',
    },
  },
  'request.allocated': {
    title: { en: 'Request Allocated', fr: 'Demande attribuée' },
    message: {
      en: '{{quantity}} of {{item}} has been issued to you.{{partial}}{{due}}',
      fr: '{{quantity}} × {{item}} vous a été attribué.{{partial}}{{due}}',
    },
  },
  'request.partial': {
    title: { en: 'Partially allocated', fr: 'Partiellement attribuée' },
    message: {
      en: ' {{remaining}} of {{requested}} still awaiting allocation.',
      fr: ' {{remaining}} sur {{requested}} restent à attribuer.',
    },
  },
  'request.expected_return': {
    title: { en: 'Expected return', fr: 'Retour prévu' },
    message: {
      en: ' Expected return: {{date}}.',
      fr: ' Retour prévu : {{date}}.',
    },
  },
  'request.cancelled': {
    title: { en: 'Request Cancelled', fr: 'Demande annulée' },
    message: {
      en: 'Your request for {{quantity}} of {{item}} was cancelled by {{actor}}.',
      fr: 'Votre demande de {{quantity}} × {{item}} a été annulée par {{actor}}.',
    },
  },
  'condition.good': {
    title: { en: 'Good condition', fr: 'Bon état' },
    message: { en: 'good condition', fr: 'bon état' },
  },
  'condition.damaged': {
    title: { en: 'Damaged', fr: 'Endommagé' },
    message: { en: 'damaged condition', fr: 'état endommagé' },
  },
  'condition.lost': {
    title: { en: 'Lost', fr: 'Perdu' },
    message: { en: 'lost', fr: 'perdu' },
  },
  'request.return_recorded': {
    title: { en: 'Return Recorded', fr: 'Retour enregistré' },
    message: {
      en: '{{quantity}} of {{item}} returned in {{condition}}.{{outstanding}}',
      fr: '{{quantity}} × {{item}} retourné(s) en {{condition}}.{{outstanding}}',
    },
  },
  'request.all_returned': {
    title: { en: 'All returned', fr: 'Tout est retourné' },
    message: { en: ' All items returned.', fr: ' Tous les articles ont été retournés.' },
  },
  'request.still_outstanding': {
    title: { en: 'Still outstanding', fr: 'Encore en attente' },
    message: {
      en: ' {{count}} still outstanding.',
      fr: ' {{count}} encore en attente.',
    },
  },
  'request.item_returned': {
    title: { en: 'Item Returned', fr: 'Article retourné' },
    message: {
      en: '{{requester}} returned {{quantity}} of {{item}} ({{condition}}) against request #{{requestId}}.{{outstanding}}',
      fr: '{{requester}} a retourné {{quantity}} × {{item}} ({{condition}}) pour la demande n° {{requestId}}.{{outstanding}}',
    },
  },
  'request.due_soon': {
    title: { en: 'Return Due Soon', fr: 'Retour imminent' },
    message: {
      en: '{{quantity}} of {{item}} from request #{{requestId}} is due back on {{date}} ({{days}} day(s) left).',
      fr: '{{quantity}} × {{item}} de la demande n° {{requestId}} doit être retourné le {{date}} ({{days}} jour(s) restant(s)).',
    },
  },
  'request.due_today': {
    title: { en: 'Return Due Today', fr: 'Retour dû aujourd\'hui' },
    message: {
      en: '{{quantity}} of {{item}} from request #{{requestId}} is due back today ({{date}}).',
      fr: '{{quantity}} × {{item}} de la demande n° {{requestId}} doit être retourné aujourd\'hui ({{date}}).',
    },
  },
  'request.overdue': {
    title: { en: 'Overdue Return', fr: 'Retour en retard' },
    message: {
      en: '{{quantity}} of {{item}} from request #{{requestId}} was due on {{date}} and is now {{days}} day(s) overdue. Please return it as soon as possible.',
      fr: '{{quantity}} × {{item}} de la demande n° {{requestId}} était dû le {{date}} et est en retard de {{days}} jour(s). Veuillez le retourner dès que possible.',
    },
  },
  'overdue.more': {
    title: { en: 'More', fr: 'Plus' },
    message: { en: ' and {{count}} more', fr: ' et {{count}} de plus' },
  },
  'borrowing.overdue_detected': {
    title: { en: 'Overdue Borrowings Detected', fr: 'Emprunts en retard détectés' },
    message: {
      en: '{{count}} borrowing(s) marked overdue. Overdue borrowers: {{borrowers}}{{more}}. Immediate action required.',
      fr: '{{count}} emprunt(s) marqué(s) en retard. Emprunteurs en retard : {{borrowers}}{{more}}. Une action immédiate est requise.',
    },
  },
  'borrowing.created': {
    title: { en: 'New Borrowing', fr: 'Nouvel emprunt' },
    message: {
      en: '{{quantity}} of {{item}} borrowed by {{borrower}}. Due: {{due}}.',
      fr: '{{quantity}} × {{item}} emprunté(s) par {{borrower}}. Échéance : {{due}}.',
    },
  },
  'borrowing.returned': {
    title: { en: 'Borrowing Returned', fr: 'Emprunt retourné' },
    message: {
      en: '{{quantity}} of {{item}} returned by {{borrower}} in good condition. Inventory restored.',
      fr: '{{quantity}} × {{item}} retourné(s) par {{borrower}} en bon état. Inventaire réapprovisionné.',
    },
  },
  'stock_in.recorded': {
    title: { en: 'Stock In Recorded', fr: 'Entrée de stock enregistrée' },
    message: {
      en: '{{quantity}} of {{item}} added to inventory by {{actor}}.',
      fr: '{{quantity}} × {{item}} ajouté(s) à l\'inventaire par {{actor}}.',
    },
  },
  'stock_out.recorded': {
    title: { en: 'Stock Out Recorded', fr: 'Sortie de stock enregistrée' },
    message: {
      en: '{{quantity}} of {{item}} issued by {{actor}}.',
      fr: '{{quantity}} × {{item}} émis par {{actor}}.',
    },
  },
  'low_stock.alert': {
    title: { en: 'Low Stock Alert', fr: 'Alerte de stock faible' },
    message: {
      en: 'Item "{{item}}" (SKU: {{sku}}){{department}} has low stock. Current quantity: {{quantity}}, Minimum: {{minimum}}.',
      fr: 'L\'article « {{item}} » (SKU : {{sku}}){{department}} est en stock faible. Quantité actuelle : {{quantity}}, minimum : {{minimum}}.',
    },
  },
  'low_stock.alert_in_department': {
    title: { en: 'Low Stock Alert', fr: 'Alerte de stock faible' },
    message: {
      en: 'Item "{{item}}" (SKU: {{sku}}) in {{department}} has low stock. Current quantity: {{quantity}}, Minimum: {{minimum}}.',
      fr: 'L\'article « {{item}} » (SKU : {{sku}}) du département {{department}} est en stock faible. Quantité actuelle : {{quantity}}, minimum : {{minimum}}.',
    },
  },
};

function interpolate(template, params = {}) {
  return String(template).replace(/\{\{\s*(\w+)\s*\}\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match
  );
}

function normalizeLanguage(language) {
  const code = String(language || DEFAULT_LANGUAGE).toLowerCase().slice(0, 2);
  return SUPPORTED.includes(code) ? code : DEFAULT_LANGUAGE;
}

/** Render a catalog entry (title + message) in one language. */
function renderNotification(language, key, params = {}) {
  const entry = MESSAGES[key];
  if (!entry) {
    throw new Error(`Unknown notification template: ${key}`);
  }
  const lang = normalizeLanguage(language);
  const values = resolveParams(lang, params);
  return {
    title: interpolate(entry.title[lang] ?? entry.title.en, values),
    message: interpolate(entry.message[lang] ?? entry.message.en, values),
  };
}

/** Localized label for a return condition (good / damaged / lost). */
function conditionLabel(language, condition) {
  const lang = normalizeLanguage(language);
  const label = CONDITION_LABELS[condition] || CONDITION_LABELS.good;
  return label[lang] ?? label.en;
}

const CONDITION_LABELS = {
  good: { en: 'good condition', fr: 'bon état' },
  damaged: { en: 'damaged condition', fr: 'endommagé' },
  lost: { en: 'lost', fr: 'perdu' },
};

/**
 * Resolve params whose value is a nested fragment:
 *   { count: 2, outstanding: { tKey: 'request.still_outstanding', tParams: { count: 2 } } }
 * This lets optional clauses be grammatical in every language.
 */
function resolveParams(language, params = {}) {
  const resolved = {};
  for (const [key, value] of Object.entries(params)) {
    if (value && typeof value === 'object' && typeof value.tKey === 'string') {
      resolved[key] = translate(language, value.tKey, value.tParams || {});
    } else {
      resolved[key] = value;
    }
  }
  return resolved;
}

/** Translate a single message fragment (used to build optional clauses). */
function translate(language, key, params = {}) {
  const entry = MESSAGES[key];
  if (!entry) return key;
  const lang = normalizeLanguage(language);
  return interpolate(entry.message[lang] ?? entry.message.en, params);
}

function isTemplate(key) {
  return Object.prototype.hasOwnProperty.call(MESSAGES, key);
}

/** Both language variants of a title, used for duplicate detection. */
function titlesFor(key, params = {}) {
  return SUPPORTED.map((lang) => renderNotification(lang, key, params).title);
}

async function getUserLanguage(userId) {
  try {
    const [rows] = await pool.query('SELECT preferred_language FROM users WHERE id = ?', [userId]);
    return normalizeLanguage(rows[0]?.preferred_language);
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

module.exports = {
  MESSAGES,
  DEFAULT_LANGUAGE,
  SUPPORTED,
  normalizeLanguage,
  renderNotification,
  conditionLabel,
  resolveParams,
  translate,
  isTemplate,
  titlesFor,
  getUserLanguage,
};
