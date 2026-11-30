# CLAT 2028 Study Planner

A daily study timetable for CLAT 2028 (expected December 2027), running from **28 Nov 2026 to 30 Nov 2027**, for a group of friends: each student has their own account, timetable and progress, plus a friends leaderboard. A parent can sign in to view their own child's progress.

## How it works

- **Accounts:** students sign up at `/signup` with a friend's **invite code** (every student has one under Settings), a display name, username and password, and optionally a parent password. Parents sign in with their child's username and the parent password and can view progress, set days off and change the timetable, but not tick blocks.
- **Timetable:** each student chooses a day type for every weekday — *Study day* (full plan), *Light day* (1 h), *Mock Preparation* (2 h) or *Rest* — optionally different in alternating weeks A and B (for classes every other week). Changes apply from the next day, so past days never change. The first account (the original family) keeps the fixed original plan: study Monday–Friday, Mock Preparation on Saturday, Sundays alternating rest and light.
- **Study days:** 1 h 30 min for the first two weeks (28 Nov – 11 Dec), then 15 minutes more every 4 weeks, reaching 4 hours on 23 Aug 2027. Each starts with Current Affairs & GK, then 2–3 of Legal, English, Logical and Quant in a rotation weighted like the exam. Phases: Foundation (to Mar), Practice (Apr–Jul), Test (Aug–Sep, full mock every Wednesday), Mock (Oct–Nov, full mocks Monday and Thursday).
- **Tracking:** students mark each block **Done**, **Half done** or **Not yet** for today or earlier days and can write a note; Calendar and Progress show completion, hours, streaks and per-section totals.
- **Leaderboard:** friends ranked by how much of this week's own plan they completed (fair across timetables), with streaks, total hours and streak badges (7, 30, 100 days). Students can hide themselves.
- **Admin:** the first account can reset passwords and disable accounts at `/admin`.

## Run locally

Needs a Postgres database (a free Supabase project works, or a local Postgres).

```bash
npm install
DATABASE_URL=postgres://... npm run dev   # http://localhost:3000 — passwords default to "kid" / "parent" in development
```

Create or update the tables with `psql "$DATABASE_URL" -f schema.sql` (safe to re-run). Set `PLANNER_TODAY=2027-01-20` to preview the app as if it were that date.

## Deploy (free: Vercel + Supabase)

1. **Supabase:** create a free project and run `schema.sql` in its **SQL Editor** (again after updates; it is safe to re-run). Under **Connect**, copy the **Transaction pooler** connection string (port 6543) and fill in the database password.
2. **Vercel:** Add New → Project → import this repository, set **Root Directory** to `clat-study-planner`, and add these environment variables:
   - `DATABASE_URL`: the Supabase connection string
   - `KID_PASSWORD`: only used once, as the invite code for the very first account (which takes over data from before accounts existed and becomes the admin)
   - `SESSION_SECRET`: a long random string (for example the output of `openssl rand -hex 32`)
3. Deploy. Functions run in Tokyo (`vercel.json`, `hnd1`) to sit next to the Supabase database; change both together if the database moves.

A free Supabase project pauses after a week without use; resume it from the Supabase dashboard if that happens.
