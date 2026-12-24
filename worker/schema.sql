CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  marketing_opt_in INTEGER NOT NULL DEFAULT 0,
  addon_unlocked INTEGER NOT NULL DEFAULT 0,
  realm_id TEXT NOT NULL DEFAULT 'default',
  save_json TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS leaderboard_runs (
  id INTEGER PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  champion_id INTEGER NOT NULL,
  plane_id TEXT NOT NULL,
  depth INTEGER NOT NULL,
  score INTEGER NOT NULL,
  survival_sec INTEGER NOT NULL,
  bosses_slain INTEGER NOT NULL,
  puzzle_chests INTEGER NOT NULL,
  player_level INTEGER NOT NULL,
  reign_sec INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  build_version TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_runs_user ON leaderboard_runs(user_id, plane_id);
CREATE INDEX IF NOT EXISTS idx_runs_depth ON leaderboard_runs(depth DESC, id);
CREATE INDEX IF NOT EXISTS idx_runs_plane_depth ON leaderboard_runs(plane_id, depth DESC, id);
CREATE INDEX IF NOT EXISTS idx_runs_score ON leaderboard_runs(score DESC, id);
CREATE INDEX IF NOT EXISTS idx_runs_plane_score ON leaderboard_runs(plane_id, score DESC, id);
CREATE INDEX IF NOT EXISTS idx_runs_survival_sec ON leaderboard_runs(survival_sec DESC, id);
CREATE INDEX IF NOT EXISTS idx_runs_plane_survival_sec ON leaderboard_runs(plane_id, survival_sec DESC, id);
CREATE INDEX IF NOT EXISTS idx_runs_bosses_slain ON leaderboard_runs(bosses_slain DESC, id);
CREATE INDEX IF NOT EXISTS idx_runs_plane_bosses_slain ON leaderboard_runs(plane_id, bosses_slain DESC, id);
