-- CLAT study planner tables. Run in the Supabase SQL Editor: once when creating the
-- database, and again after updates (every statement is safe to re-run).

-- One row per student. password_hash and parent_password_hash are scrypt hashes
-- ("salt:hash", hex). fixed_timetable students (the original account) keep the original
-- plan and can only choose which Sunday is the long class; others edit their own week.
CREATE TABLE IF NOT EXISTS students (
  id BIGSERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  parent_password_hash TEXT,
  invite_code TEXT NOT NULL UNIQUE,
  invited_by BIGINT REFERENCES students (id),
  is_admin BOOLEAN NOT NULL DEFAULT false,
  fixed_timetable BOOLEAN NOT NULL DEFAULT false,
  on_leaderboard BOOLEAN NOT NULL DEFAULT true,
  disabled BOOLEAN NOT NULL DEFAULT false,
  session_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A student's weekly pattern from a date onward (see WeeklyPattern in src/lib/schedule.ts).
-- week_a/week_b: 7 day types, Sunday first.
CREATE TABLE IF NOT EXISTS timetables (
  student_id BIGINT NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  from_date TEXT NOT NULL,
  week_a TEXT[] NOT NULL,
  week_b TEXT[] NOT NULL,
  week_a_start TEXT NOT NULL,
  PRIMARY KEY (student_id, from_date)
);

-- One row per block the student marked. Section and minutes are copied from the plan
-- at marking time, so later plan changes (off days, timetable) don't rewrite history.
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

-- Per-student data: progress, notes and off days gain a student_id. Rows from before
-- accounts existed have NULL and are claimed by the first account (see claimLegacyData).
ALTER TABLE progress ADD COLUMN IF NOT EXISTS student_id BIGINT REFERENCES students (id) ON DELETE CASCADE;
ALTER TABLE day_notes ADD COLUMN IF NOT EXISTS student_id BIGINT REFERENCES students (id) ON DELETE CASCADE;
ALTER TABLE off_days ADD COLUMN IF NOT EXISTS student_id BIGINT REFERENCES students (id) ON DELETE CASCADE;
ALTER TABLE progress DROP CONSTRAINT IF EXISTS progress_pkey;
ALTER TABLE day_notes DROP CONSTRAINT IF EXISTS day_notes_pkey;
ALTER TABLE off_days DROP CONSTRAINT IF EXISTS off_days_pkey;
-- NULLS NOT DISTINCT so unclaimed rows stay unique too.
CREATE UNIQUE INDEX IF NOT EXISTS progress_student_date_block ON progress (student_id, date, block) NULLS NOT DISTINCT;
CREATE UNIQUE INDEX IF NOT EXISTS day_notes_student_date ON day_notes (student_id, date) NULLS NOT DISTINCT;
CREATE UNIQUE INDEX IF NOT EXISTS off_days_student_date ON off_days (student_id, date) NULLS NOT DISTINCT;

-- Sign-ups and logins are rate-limited per IP address.
CREATE TABLE IF NOT EXISTS login_attempts (
  ip TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS login_attempts_ip_at ON login_attempts (ip, at);

-- The app connects as the database owner; turn on row level security with no policies
-- so Supabase's public API (anon key) can't read these tables.
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetables ENABLE ROW LEVEL SECURITY;
ALTER TABLE progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE day_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE off_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;
