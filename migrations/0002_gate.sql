-- D1 Migration: Arena Entry Gate one-time challenges

CREATE TABLE IF NOT EXISTS gate_challenges (
  id TEXT PRIMARY KEY,
  question_index INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gate_expires ON gate_challenges(expires_at);
