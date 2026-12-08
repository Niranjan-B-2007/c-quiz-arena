-- D1 Migration: Player profiles (device token + unique handle), XP/badges, and Boss question support

CREATE TABLE IF NOT EXISTS players (
  device_token TEXT PRIMARY KEY,
  player_name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  xp INTEGER NOT NULL DEFAULT 0,
  ranked_completed INTEGER NOT NULL DEFAULT 0,
  badges_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_players_name_nocase ON players(player_name COLLATE NOCASE);

ALTER TABLE quiz_sessions ADD COLUMN device_token TEXT;
ALTER TABLE leaderboard ADD COLUMN device_token TEXT;

CREATE TABLE IF NOT EXISTS questions_v2 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  mode TEXT NOT NULL CHECK (mode IN ('ranked', 'practice', 'boss')),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard', 'boss')),
  topic TEXT NOT NULL,
  prompt TEXT NOT NULL,
  code_snippet TEXT,
  options_json TEXT NOT NULL,
  correct_index INTEGER NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  explanation TEXT NOT NULL,
  is_output_verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO questions_v2 (
  id, slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified, created_at
)
SELECT
  id, slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified, created_at
FROM questions;

DROP TABLE questions;
ALTER TABLE questions_v2 RENAME TO questions;
CREATE INDEX IF NOT EXISTS idx_questions_mode_diff ON questions(mode, difficulty);
