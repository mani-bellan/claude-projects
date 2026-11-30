# CLAT 2028 Study Planner

Next.js 16 App Router app (read `node_modules/next/dist/docs/` before changing Next APIs). The timetable is generated in code by `src/lib/schedule.ts`; only progress lives in the database.

## Data

Postgres (Supabase in production) at `DATABASE_URL`; tables are defined in `schema.sql`, which is idempotent and is re-run in the Supabase SQL Editor after schema changes:

- `students`: one row per student (scrypt password hashes, optional parent password, `invite_code`, `is_admin`, `fixed_timetable` for the original account, `on_leaderboard`, `disabled`, `session_version` bumped to sign out all devices).
- `timetables(student_id, from_date, week_a, week_b, week_a_start)`: a student's weekly pattern of day types (Sunday first) from a date onward.
- `progress(student_id, date, block, section, minutes, status)`: one row per block the student marked; `status` is `done` or `partial` (counts half). Section and minutes are copied from the plan when marked.
- `day_notes(student_id, date, note)` and `off_days(student_id, date, reason)`.
- `login_attempts(ip, at)`: rate limiting for sign-in and sign-up.
- `settings`: legacy (`firstLongSunday` from before accounts, read once when the first account is created).

Every query in `src/lib/db.ts` is scoped by `student_id`; keep it that way.

## Environment

`DATABASE_URL` and `SESSION_SECRET` are required in production. `KID_PASSWORD` is the invite code for the very first account only. Hosted on Vercel with Supabase (see README). `PLANNER_TODAY=YYYY-MM-DD` overrides today's date for testing.
