CREATE TABLE IF NOT EXISTS greetings (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  card_id TEXT NOT NULL,
  category TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  sender_name TEXT,
  message TEXT NOT NULL,
  media_json TEXT NOT NULL DEFAULT '[]',
  theme_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_greetings_code ON greetings(code);
