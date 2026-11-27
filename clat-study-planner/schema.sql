-- CLAT study planner tables. Run once in the Supabase SQL Editor when creating the database.

-- One row per block the student marked. Section and minutes are copied from the plan
-- at marking time, so later plan changes (off days, Sunday setting) don't rewrite history.
CREATE TABLE IF NOT EXISTS progress (
  date TEXT NOT NULL,
  block INTEGER NOT NULL,
  section TEXT NOT NULL,
  minutes INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('done', 'partial')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (date, block)
);
CREATE TABLE IF NOT EXISTS day_notes (date TEXT PRIMARY KEY, note TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS off_days (date TEXT PRIMARY KEY, reason TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
