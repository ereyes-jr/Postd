-- Cloudflare D1 schema for persistent shared greeting cards
CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  recipient TEXT NOT NULL DEFAULT '',
  theme_id TEXT NOT NULL DEFAULT 'default',
  envelope_theme_id TEXT NOT NULL DEFAULT 'match',
  payload_json TEXT NOT NULL,
  passcode_salt TEXT,
  passcode_hash TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cards_created_at ON cards (created_at);

CREATE TABLE IF NOT EXISTS drafts (
  id TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
