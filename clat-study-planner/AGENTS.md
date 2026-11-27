# CLAT 2028 Study Planner

Next.js 16 App Router app (read `node_modules/next/dist/docs/` before changing Next APIs). The timetable is generated in code by `src/lib/schedule.ts`; only progress lives in the database.

## Data

Postgres (Supabase in production) at `DATABASE_URL`; tables are defined in `schema.sql` (run once per database):

- `progress(date, block, section, minutes, status)`: one row per block the student marked; `status` is `done` or `partial` (counts half). Section and minutes are copied from the plan when marked.
- `day_notes(date, note)`: the student's note for a day.
- `off_days(date, reason)`: days a parent marked off (no study planned).
- `settings(key, value)`: `firstLongSunday`, the first Sunday with the 4-hour class (default `2026-12-06`).

## Environment

`DATABASE_URL`, `KID_PASSWORD`, `PARENT_PASSWORD` and `SESSION_SECRET` are required in production. Hosted on Vercel with Supabase (see README). `PLANNER_TODAY=YYYY-MM-DD` overrides today's date for testing.
