-- ============================================
-- Migration 028: User language preference
-- ============================================
-- Stores each user's interface language so it can be restored after login and
-- so backend notifications are generated in the recipient's language.
--
-- 'en' is the default for every existing and new account; users switch to
-- French from the header switcher in the UI.

ALTER TABLE users
  ADD COLUMN preferred_language VARCHAR(5) NOT NULL DEFAULT 'en'
  AFTER status;

CREATE INDEX idx_users_preferred_language ON users (preferred_language);
