import postgres from "postgres";
import { buildSchedule, type PlanSettings, type SectionId } from "./schedule";

// Supabase Postgres (or any Postgres). On Vercel use Supabase's transaction pooler
// connection string; prepared statements are off because the pooler doesn't support them.
// Tables come from schema.sql, run once when the database is created.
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
  await sql()`SELECT 1 FROM settings LIMIT 1`;
}

export type Status = "done" | "partial";
export interface ProgressRow {
  date: string;
  block: number;
  section: SectionId;
  minutes: number;
  status: Status;
}

export async function getSettings(): Promise<PlanSettings> {
  const db = sql();
  const [[setting], off] = await Promise.all([
    db<{ value: string }[]>`SELECT value FROM settings WHERE key = 'firstLongSunday'`,
    db<{ date: string; reason: string }[]>`SELECT date, reason FROM off_days`,
  ]);
  return { firstLongSunday: setting?.value ?? "2026-12-06", offDays: new Map(off.map((r) => [r.date, r.reason])) };
}

export async function getSchedule() {
  return buildSchedule(await getSettings());
}

export async function setFirstLongSunday(date: string) {
  const db = sql();
  await db`INSERT INTO settings (key, value) VALUES ('firstLongSunday', ${date}) ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
}

export async function setOffDays(dates: string[], reason: string | null) {
  const db = sql();
  if (reason === null) await db`DELETE FROM off_days WHERE date IN ${db(dates)}`;
  else await db`INSERT INTO off_days ${db(dates.map((date) => ({ date, reason })))} ON CONFLICT (date) DO UPDATE SET reason = excluded.reason`;
}

export async function allProgress(): Promise<ProgressRow[]> {
  const db = sql();
  return db<ProgressRow[]>`SELECT date, block, section, minutes, status FROM progress ORDER BY date, block`;
}

export async function dayProgress(date: string): Promise<ProgressRow[]> {
  const db = sql();
  return db<ProgressRow[]>`SELECT date, block, section, minutes, status FROM progress WHERE date = ${date}`;
}

export async function setProgress(date: string, block: number, section: SectionId, minutes: number, status: Status | null) {
  const db = sql();
  if (status === null) {
    await db`DELETE FROM progress WHERE date = ${date} AND block = ${block}`;
    return;
  }
  await db`
    INSERT INTO progress (date, block, section, minutes, status) VALUES (${date}, ${block}, ${section}, ${minutes}, ${status})
    ON CONFLICT (date, block) DO UPDATE SET section = excluded.section, minutes = excluded.minutes,
      status = excluded.status, updated_at = now()`;
}

export async function getNote(date: string): Promise<string> {
  const db = sql();
  const [row] = await db<{ note: string }[]>`SELECT note FROM day_notes WHERE date = ${date}`;
  return row?.note ?? "";
}

export async function recentNotes(limit: number): Promise<{ date: string; note: string }[]> {
  const db = sql();
  return db<{ date: string; note: string }[]>`SELECT date, note FROM day_notes ORDER BY date DESC LIMIT ${limit}`;
}

export async function setNote(date: string, note: string) {
  const db = sql();
  if (!note.trim()) await db`DELETE FROM day_notes WHERE date = ${date}`;
  else
    await db`INSERT INTO day_notes (date, note) VALUES (${date}, ${note.trim()})
      ON CONFLICT (date) DO UPDATE SET note = excluded.note, updated_at = now()`;
}
