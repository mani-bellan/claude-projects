import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { allProgress, getSchedule, recentNotes } from "@/lib/db";
import { computeStats } from "@/lib/stats";
import { formatDate, formatMinutes, PLAN_START, SECTIONS, todayIST, type SectionId } from "@/lib/schedule";

export const metadata = { title: "Progress · CLAT 2028 Planner" };

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-navy">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

export default async function ProgressPage() {
  const { student } = await requireSession();
  const today = todayIST();
  const [schedule, progress, notes] = await Promise.all([getSchedule(student.id), allProgress(student.id), recentNotes(student.id, 8)]);
  const stats = computeStats(schedule, progress, today);
  const sections = (Object.keys(SECTIONS) as SectionId[]).filter((s) => stats.sectionPlanned.has(s));
  const maxWeek = Math.max(1, ...stats.weeks.map((w) => w.planned));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-navy">Progress</h1>

      {today < PLAN_START && (
        <div className="rounded-lg border border-gold/40 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Nothing to show yet: the plan starts on <strong>{formatDate(PLAN_START)}</strong>.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Completion" value={`${Math.round(stats.completion * 100)}%`} sub="of planned study time so far" />
        <Stat label="Time studied" value={formatMinutes(stats.doneMinutes)} sub={`of ${formatMinutes(stats.plannedMinutes)} planned`} />
        <Stat label="Days fully done" value={`${stats.fullDays} / ${stats.studyDays}`} sub="study days so far" />
        <Stat label="Streak" value={`${stats.currentStreak} 🔥`} sub={`best: ${stats.bestStreak} days`} />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy">By section</h2>
        <div className="mt-4 space-y-3">
          {sections.length === 0 && <p className="text-sm text-slate-500">No study days yet.</p>}
          {sections.map((s) => {
            const planned = stats.sectionPlanned.get(s) ?? 0;
            const done = stats.sectionDone.get(s) ?? 0;
            const pct = planned ? Math.min(100, Math.round((100 * done) / planned)) : 0;
            return (
              <div key={s}>
                <div className="flex justify-between text-sm">
                  <span className="font-medium" style={{ color: SECTIONS[s].color }}>
                    {SECTIONS[s].name}
                  </span>
                  <span className="text-slate-500">
                    {formatMinutes(done)} / {formatMinutes(planned)} · {pct}%
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: SECTIONS[s].color }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy">Last 12 weeks</h2>
        <p className="text-xs text-slate-500">Grey = planned, green = studied. Weeks start on Monday.</p>
        {stats.weeks.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No weeks yet.</p>
        ) : (
          <div className="mt-4 flex h-44 items-end gap-2">
            {stats.weeks.map((w) => (
              <div key={w.start} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`Week of ${formatDate(w.start)}: ${formatMinutes(w.done)} of ${formatMinutes(w.planned)}`}>
                <div className="relative w-full max-w-10 rounded-t bg-slate-200" style={{ height: `${(100 * w.planned) / maxWeek}%` }}>
                  <div className="absolute bottom-0 w-full rounded-t bg-emerald-500" style={{ height: `${w.planned ? (100 * w.done) / w.planned : 0}%` }} />
                </div>
                <span className="text-[10px] text-slate-500">{formatDate(w.start, { day: "numeric", month: "short" })}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-semibold text-navy">Recent notes</h2>
        {notes.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No notes yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {notes.map((n) => (
              <li key={n.date} className="py-2 text-sm">
                <Link href={`/?date=${n.date}`} className="font-medium text-navy hover:underline">
                  {formatDate(n.date)}
                </Link>
                <p className="whitespace-pre-wrap text-slate-700">{n.note}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
