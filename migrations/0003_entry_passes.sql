-- D1 Migration: Verified entry passes issued after passing the opening Entry Gate

CREATE TABLE IF NOT EXISTS entry_passes (
  token TEXT PRIMARY KEY,
  player_name TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_entry_passes_expires ON entry_passes(expires_at);
