import postgres from "postgres";
import { buildSchedule, DEFAULT_PATTERN, PLAN_START, type DayType, type PlanSettings, type SectionId, type TimetableEntry, type WeeklyPattern } from "./schedule";

// Supabase Postgres (or any Postgres). On Vercel use Supabase's transaction pooler
// connection string; prepared statements are off because the pooler doesn't support them.
// Tables come from schema.sql, run once when the database is created or updated.
// max_pipeline: 1 stops postgres.js sending a query on a connection that is still busy:
// Supabase's transaction pooler mixes up pipelined queries, and the Today page (5
// parallel queries on 4 connections) hung. Vercel freezes the function between
// requests, so idle connections close after 20 s, and connecting gives up after 10 s.
let client: postgres.Sql | undefined;

function sql() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    client = postgres(url, { prepare: false, max: 4, max_pipeline: 1, idle_timeout: 20, max_lifetime: 60 * 5, connect_timeout: 10, onnotice: () => {} });
  }
  return client;
}

export async function ping() {
  await sql()`SELECT 1 FROM students LIMIT 1`;
}

// ---------- Students ----------

export interface Student {
  id: string;
  username: string;
  display_name: string;
  password_hash: string;
  parent_password_hash: string | null;
  invite_code: string;
  invited_by: string | null;
  is_admin: boolean;
  fixed_timetable: boolean;
  on_leaderboard: boolean;
  disabled: boolean;
  session_version: number;
  created_at: Date;
}

export async function getStudent(id: string): Promise<Student | undefined> {
  const [row] = await sql()<Student[]>`SELECT * FROM students WHERE id = ${id}`;
  return row;
}

export async function studentByUsername(username: string): Promise<Student | undefined> {
  const [row] = await sql()<Student[]>`SELECT * FROM students WHERE username = ${username.toLowerCase()}`;
  return row;
}

export async function studentByInvite(code: string): Promise<Student | undefined> {
  const [row] = await sql()<Student[]>`SELECT * FROM students WHERE invite_code = ${code.toUpperCase()} AND NOT disabled`;
  return row;
}

export async function studentCount(): Promise<number> {
  const [row] = await sql()<{ n: number }[]>`SELECT count(*)::int AS n FROM students`;
  return row.n;
}

export async function listStudents(): Promise<Student[]> {
  return sql()<Student[]>`SELECT * FROM students ORDER BY created_at`;
}

export interface NewStudent {
  username: string;
  displayName: string;
  passwordHash: string;
  parentPasswordHash: string | null;
  inviteCode: string;
  invitedBy: string | null;
  isAdmin: boolean;
  fixedTimetable: boolean;
}

// Creates the student and their starting timetable. The first account also takes over
// the data recorded before accounts existed (rows with no student) and the old Sunday
// setting, in the same transaction. Returns undefined if the username is taken.
export async function createStudent(s: NewStudent, opts: { claimLegacy: boolean; pattern: WeeklyPattern }): Promise<string | undefined> {
  return sql().begin(async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      INSERT INTO students (username, display_name, password_hash, parent_password_hash, invite_code, invited_by, is_admin, fixed_timetable)
      VALUES (${s.username.toLowerCase()}, ${s.displayName}, ${s.passwordHash}, ${s.parentPasswordHash}, ${s.inviteCode}, ${s.invitedBy}, ${s.isAdmin}, ${s.fixedTimetable})
      ON CONFLICT (username) DO NOTHING
      RETURNING id`;
    if (!row) return undefined;
    let pattern = opts.pattern;
    if (opts.claimLegacy) {
      await tx`UPDATE progress SET student_id = ${row.id} WHERE student_id IS NULL`;
      await tx`UPDATE day_notes SET student_id = ${row.id} WHERE student_id IS NULL`;
      await tx`UPDATE off_days SET student_id = ${row.id} WHERE student_id IS NULL`;
      const [old] = await tx<{ value: string }[]>`SELECT value FROM settings WHERE key = 'firstLongSunday'`;
      if (old) pattern = { ...pattern, weekAStart: mondayBefore(old.value) };
    }
    await tx`
      INSERT INTO timetables (student_id, from_date, week_a, week_b, week_a_start)
      VALUES (${row.id}, ${PLAN_START}, ${pattern.weekA}, ${pattern.weekB}, ${pattern.weekAStart})`;
    return row.id;
  });
}

function mondayBefore(sunday: string) {
  return new Date(Date.parse(sunday + "T00:00:00Z") - 6 * 86_400_000).toISOString().slice(0, 10);
}

export async function updateStudent(
  id: string,
  fields: Partial<{ display_name: string; password_hash: string; parent_password_hash: string | null; on_leaderboard: boolean; disabled: boolean }>,
  opts: { signOut?: boolean } = {},
) {
  const db = sql();
  const keys = Object.keys(fields) as (keyof typeof fields)[];
  if (!keys.length && !opts.signOut) return;
  await db`
    UPDATE students SET ${keys.length ? db(fields, keys) : db`id = id`}
    ${opts.signOut ? db`, session_version = session_version + 1` : db``}
    WHERE id = ${id}`;
}

// ---------- Rate limiting ----------

// Records an attempt and returns how many this IP made in the last 15 minutes.
export async function recordAttempt(ip: string): Promise<number> {
  const db = sql();
  await db`DELETE FROM login_attempts WHERE at < now() - interval '1 day'`;
  await db`INSERT INTO login_attempts (ip) VALUES (${ip})`;
  const [row] = await db<{ n: number }[]>`SELECT count(*)::int AS n FROM login_attempts WHERE ip = ${ip} AND at > now() - interval '15 minutes'`;
  return row.n;
}

// ---------- Timetable and plan ----------

interface TimetableRow {
  from_date: string;
  week_a: DayType[];
  week_b: DayType[];
  week_a_start: string;
}

export async function getTimetable(studentId: string): Promise<TimetableEntry[]> {
  const rows = await sql()<TimetableRow[]>`SELECT from_date, week_a, week_b, week_a_start FROM timetables WHERE student_id = ${studentId} ORDER BY from_date`;
  if (!rows.length) return [{ from: PLAN_START, ...DEFAULT_PATTERN }];
  return rows.map((r) => ({ from: r.from_date, weekA: r.week_a, weekB: r.week_b, weekAStart: r.week_a_start }));
}

// Sets the pattern from a date onward; later entries are replaced by this one.
export async function setTimetableFrom(studentId: string, from: string, p: WeeklyPattern) {
  await sql().begin(async (tx) => {
    await tx`DELETE FROM timetables WHERE student_id = ${studentId} AND from_date >= ${from}`;
    await tx`
      INSERT INTO timetables (student_id, from_date, week_a, week_b, week_a_start)
      VALUES (${studentId}, ${from}, ${p.weekA}, ${p.weekB}, ${p.weekAStart})`;
  });
}

// Fixed-timetable students only choose which week is week A (the long-class Sunday);
// that applies to the whole plan, as the original Sunday setting did.
export async function setWeekAStart(studentId: string, weekAStart: string) {
  await sql()`UPDATE timetables SET week_a_start = ${weekAStart} WHERE student_id = ${studentId}`;
}

export async function getSettings(studentId: string): Promise<PlanSettings> {
  const db = sql();
  const [timetable, off] = await Promise.all([
    getTimetable(studentId),
    db<{ date: string; reason: string }[]>`SELECT date, reason FROM off_days WHERE student_id = ${studentId}`,
  ]);
  return { timetable, offDays: new Map(off.map((r) => [r.date, r.reason])) };
}

export async function getSchedule(studentId: string) {
  return buildSchedule(await getSettings(studentId));
}

export async function setOffDays(studentId: string, dates: string[], reason: string | null) {
  const db = sql();
  if (reason === null) await db`DELETE FROM off_days WHERE student_id = ${studentId} AND date IN ${db(dates)}`;
  else
    await db`
      INSERT INTO off_days ${db(dates.map((date) => ({ student_id: studentId, date, reason })))}
      ON CONFLICT (student_id, date) DO UPDATE SET reason = excluded.reason`;
}

// ---------- Progress and notes ----------

export type Status = "done" | "partial";
export interface ProgressRow {
  date: string;
  block: number;
  section: SectionId;
  minutes: number;
  status: Status;
}

export async function allProgress(studentId: string): Promise<ProgressRow[]> {
  return sql()<ProgressRow[]>`SELECT date, block, section, minutes, status FROM progress WHERE student_id = ${studentId} ORDER BY date, block`;
}

export async function dayProgress(studentId: string, date: string): Promise<ProgressRow[]> {
  return sql()<ProgressRow[]>`SELECT date, block, section, minutes, status FROM progress WHERE student_id = ${studentId} AND date = ${date}`;
}

export async function setProgress(studentId: string, date: string, block: number, section: SectionId, minutes: number, status: Status | null) {
  const db = sql();
  if (status === null) {
    await db`DELETE FROM progress WHERE student_id = ${studentId} AND date = ${date} AND block = ${block}`;
    return;
  }
  await db`
    INSERT INTO progress (student_id, date, block, section, minutes, status) VALUES (${studentId}, ${date}, ${block}, ${section}, ${minutes}, ${status})
    ON CONFLICT (student_id, date, block) DO UPDATE SET section = excluded.section, minutes = excluded.minutes,
      status = excluded.status, updated_at = now()`;
}

export async function getNote(studentId: string, date: string): Promise<string> {
  const [row] = await sql()<{ note: string }[]>`SELECT note FROM day_notes WHERE student_id = ${studentId} AND date = ${date}`;
  return row?.note ?? "";
}

export async function recentNotes(studentId: string, limit: number): Promise<{ date: string; note: string }[]> {
  return sql()<{ date: string; note: string }[]>`SELECT date, note FROM day_notes WHERE student_id = ${studentId} ORDER BY date DESC LIMIT ${limit}`;
}

export async function setNote(studentId: string, date: string, note: string) {
  const db = sql();
  if (!note.trim()) await db`DELETE FROM day_notes WHERE student_id = ${studentId} AND date = ${date}`;
  else
    await db`INSERT INTO day_notes (student_id, date, note) VALUES (${studentId}, ${date}, ${note.trim()})
      ON CONFLICT (student_id, date) DO UPDATE SET note = excluded.note, updated_at = now()`;
}

// ---------- Leaderboard ----------

export interface LeaderboardInput {
  student: Pick<Student, "id" | "display_name">;
  settings: PlanSettings;
  progress: ProgressRow[];
}

// Everything the leaderboard needs for all opted-in students, in three queries.
export async function leaderboardData(): Promise<LeaderboardInput[]> {
  const db = sql();
  const [students, timetables, offDays, progress] = await Promise.all([
    db<Pick<Student, "id" | "display_name">[]>`SELECT id, display_name FROM students WHERE on_leaderboard AND NOT disabled ORDER BY id`,
    db<(TimetableRow & { student_id: string })[]>`SELECT student_id, from_date, week_a, week_b, week_a_start FROM timetables ORDER BY from_date`,
    db<{ student_id: string; date: string; reason: string }[]>`SELECT student_id, date, reason FROM off_days`,
    db<(ProgressRow & { student_id: string })[]>`SELECT student_id, date, block, section, minutes, status FROM progress WHERE student_id IS NOT NULL`,
  ]);
  return students.map((s) => {
    const tt = timetables.filter((t) => t.student_id === s.id).map((r) => ({ from: r.from_date, weekA: r.week_a, weekB: r.week_b, weekAStart: r.week_a_start }));
    return {
      student: s,
      settings: {
        timetable: tt.length ? tt : [{ from: PLAN_START, ...DEFAULT_PATTERN }],
        offDays: new Map(offDays.filter((o) => o.student_id === s.id).map((o) => [o.date, o.reason])),
      },
      progress: progress.filter((p) => p.student_id === s.id),
    };
  });
}
