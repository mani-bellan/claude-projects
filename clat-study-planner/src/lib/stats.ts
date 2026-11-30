import type { ProgressRow } from "./db";
import { addDays, weekday, type DayPlan, type SectionId } from "./schedule";

// A partly done block counts as half its minutes.
export const credit = (r: Pick<ProgressRow, "minutes" | "status">) => (r.status === "done" ? r.minutes : r.minutes / 2);

export function doneByDate(progress: ProgressRow[]) {
  const map = new Map<string, number>();
  for (const r of progress) map.set(r.date, (map.get(r.date) ?? 0) + credit(r));
  return map;
}

export function dayFraction(day: DayPlan, done: Map<string, number>) {
  if (!day.totalMinutes) return null;
  return Math.min(1, (done.get(day.date) ?? 0) / day.totalMinutes);
}

export const BADGES = [
  { days: 100, label: "100-day streak", icon: "🏆" },
  { days: 30, label: "30-day streak", icon: "🥇" },
  { days: 7, label: "7-day streak", icon: "⭐" },
];

// One leaderboard row. Ranked by this week's completion (Monday to today), which is fair
// across different timetables; hours are shown but not ranked on.
export function leaderboardRow(schedule: DayPlan[], progress: ProgressRow[], today: string) {
  const stats = computeStats(schedule, progress, today);
  const monday = addDays(today, -((weekday(today) + 6) % 7));
  const week = schedule.filter((d) => d.date >= monday && d.date <= today && d.totalMinutes > 0);
  const weekPlanned = week.reduce((a, d) => a + d.totalMinutes, 0);
  const weekDone = week.reduce((a, d) => a + Math.min(d.totalMinutes, stats.done.get(d.date) ?? 0), 0);
  return {
    weekCompletion: weekPlanned ? weekDone / weekPlanned : 0,
    weekPlanned,
    weekDone,
    totalDone: stats.doneMinutes,
    currentStreak: stats.currentStreak,
    bestStreak: stats.bestStreak,
    badge: BADGES.find((b) => stats.bestStreak >= b.days),
  };
}

export function computeStats(schedule: DayPlan[], progress: ProgressRow[], today: string) {
  const done = doneByDate(progress);
  const past = schedule.filter((d) => d.date <= today && d.totalMinutes > 0);

  const plannedMinutes = past.reduce((a, d) => a + d.totalMinutes, 0);
  const doneMinutes = progress.filter((r) => r.date <= today).reduce((a, r) => a + credit(r), 0);
  const fullDays = past.filter((d) => dayFraction(d, done) === 1).length;

  // Streak of fully completed study days; rest days don't break it, and an unfinished
  // today doesn't break it yet.
  let current = 0;
  for (let i = past.length - 1; i >= 0; i--) {
    const f = dayFraction(past[i], done);
    if (f === 1) current++;
    else if (past[i].date === today) continue;
    else break;
  }
  let best = 0;
  let run = 0;
  for (const d of past) {
    run = dayFraction(d, done) === 1 ? run + 1 : 0;
    best = Math.max(best, run);
  }

  const sectionPlanned = new Map<SectionId, number>();
  for (const d of past) for (const b of d.blocks) sectionPlanned.set(b.section, (sectionPlanned.get(b.section) ?? 0) + b.minutes);
  const sectionDone = new Map<SectionId, number>();
  for (const r of progress) if (r.date <= today) sectionDone.set(r.section, (sectionDone.get(r.section) ?? 0) + credit(r));

  // Weeks start on Monday; last 12 weeks up to the current one.
  const weeks: { start: string; planned: number; done: number }[] = [];
  const byWeek = new Map<string, { start: string; planned: number; done: number }>();
  for (const d of past) {
    const start = addDays(d.date, -((weekday(d.date) + 6) % 7));
    let w = byWeek.get(start);
    if (!w) {
      w = { start, planned: 0, done: 0 };
      byWeek.set(start, w);
      weeks.push(w);
    }
    w.planned += d.totalMinutes;
    w.done += done.get(d.date) ?? 0;
  }

  return {
    plannedMinutes,
    doneMinutes,
    completion: plannedMinutes ? doneMinutes / plannedMinutes : 0,
    studyDays: past.length,
    fullDays,
    currentStreak: current,
    bestStreak: best,
    sectionPlanned,
    sectionDone,
    weeks: weeks.slice(-12),
    done,
  };
}
