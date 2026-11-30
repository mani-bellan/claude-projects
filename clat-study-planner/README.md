# CLAT 2028 Study Planner

A daily study timetable for CLAT 2028 (expected December 2027), running from **28 Nov 2026 to 30 Nov 2027**, with progress tracking for the student and a read-only view for a parent.

## How the plan works

- **Monday–Friday:** study days. 1 h 30 min for the first two weeks (28 Nov – 11 Dec), then 15 minutes more every 4 weeks, reaching 4 hours on 23 Aug 2027 and staying there.
- **Saturday:** 2 hours of Mock Preparation, not tied to a subject (4-hour class day).
- **Sunday:** alternates between a 4-hour class (rest) and a 2-hour class (1 hour of study: current-affairs recap and weekly revision). A parent picks which Sunday comes first.
- Every study day starts with Current Affairs & GK, then 2–3 of Legal, English, Logical and Quant in a rotation weighted like the exam (Legal 5 : English 4 : Logical 4 : Quant 2).
- **Phases:** Foundation (Dec–Mar), Practice (Apr–Jul), Test (Aug–Sep, a full mock every Wednesday), Mock (Oct–Nov, full mocks every Monday and Thursday).
- A parent can mark days off (exams, holidays); those days drop out of the plan.

The student marks each block **Done**, **Half done** or **Not yet** for today or earlier days, and can write a note. The Calendar and Progress pages show completion, hours, streaks, per-section progress and weekly totals.

## Run locally

Needs a Postgres database (a free Supabase project works, or a local Postgres).

```bash
npm install
DATABASE_URL=postgres://... npm run dev   # http://localhost:3000 — passwords default to "kid" / "parent" in development
```

Create the tables once with `psql "$DATABASE_URL" -f schema.sql`. Set `PLANNER_TODAY=2027-01-20` to preview the app as if it were that date.

## Deploy (free: Vercel + Supabase)

1. **Supabase:** create a free project and run `schema.sql` once in its **SQL Editor**. Under **Connect**, copy the **Transaction pooler** connection string (port 6543) and fill in the database password.
2. **Vercel:** Add New → Project → import this repository, set **Root Directory** to `clat-study-planner`, and add these environment variables:
   - `DATABASE_URL`: the Supabase connection string
   - `KID_PASSWORD`: the student's password
   - `PARENT_PASSWORD`: the parent's password
   - `SESSION_SECRET`: a long random string (for example the output of `openssl rand -hex 32`)
3. Deploy. Functions run in Tokyo (`vercel.json`, `hnd1`) to sit next to the Supabase database; change both together if the database moves.

A free Supabase project pauses after a week without use; resume it from the Supabase dashboard if that happens.
