import postgres from "postgres";
import { buildSchedule, type PlanSettings, type SectionId } from "./schedule";

// Supabase Postgres (or any Postgres). On Vercel use Supabase's transaction pooler
// connection string; prepared statements are off because the pooler doesn't support them.
let client: postgres.Sql | undefined;
let ready: Promise<unknown> | undefined;

async function sql() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    client = postgres(url, { prepare: false, max: 4, onnotice: () => {} });
    // Tables are created on first use, so a fresh database needs no setup step.
    ready = client.unsafe(`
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
    `);
  }
  const current = client;
  try {
    await ready;
  } catch (error) {
    // Don't keep a failed connection around; the next request tries again.
    if (client === current) {
      client = undefined;
      ready = undefined;
      current.end({ timeout: 0 }).catch(() => {});
    }
    throw error;
  }
  return current;
}

export async function ping() {
  const db = await sql();
  await db`SELECT 1`;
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
  const db = await sql();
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
  const db = await sql();
  await db`INSERT INTO settings (key, value) VALUES ('firstLongSunday', ${date}) ON CONFLICT (key) DO UPDATE SET value = excluded.value`;
}

export async function setOffDays(dates: string[], reason: string | null) {
  const db = await sql();
  if (reason === null) await db`DELETE FROM off_days WHERE date IN ${db(dates)}`;
  else await db`INSERT INTO off_days ${db(dates.map((date) => ({ date, reason })))} ON CONFLICT (date) DO UPDATE SET reason = excluded.reason`;
}

export async function allProgress(): Promise<ProgressRow[]> {
  const db = await sql();
  return db<ProgressRow[]>`SELECT date, block, section, minutes, status FROM progress ORDER BY date, block`;
}

export async function dayProgress(date: string): Promise<ProgressRow[]> {
  const db = await sql();
  return db<ProgressRow[]>`SELECT date, block, section, minutes, status FROM progress WHERE date = ${date}`;
}

export async function setProgress(date: string, block: number, section: SectionId, minutes: number, status: Status | null) {
  const db = await sql();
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
  const db = await sql();
  const [row] = await db<{ note: string }[]>`SELECT note FROM day_notes WHERE date = ${date}`;
  return row?.note ?? "";
}

export async function recentNotes(limit: number): Promise<{ date: string; note: string }[]> {
  const db = await sql();
  return db<{ date: string; note: string }[]>`SELECT date, note FROM day_notes ORDER BY date DESC LIMIT ${limit}`;
}

export async function setNote(date: string, note: string) {
  const db = await sql();
  if (!note.trim()) await db`DELETE FROM day_notes WHERE date = ${date}`;
  else
    await db`INSERT INTO day_notes (date, note) VALUES (${date}, ${note.trim()})
      ON CONFLICT (date) DO UPDATE SET note = excluded.note, updated_at = now()`;
}
