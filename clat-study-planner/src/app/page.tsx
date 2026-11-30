import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { allProgress, dayProgress, getNote, getSchedule } from "@/lib/db";
import { computeStats, credit } from "@/lib/stats";
import { addDays, formatDate, formatMinutes, PLAN_END, PLAN_START, SECTIONS, todayIST } from "@/lib/schedule";
import { markBlock, saveNote } from "./actions";

const STATUS_OPTIONS = [
  { value: "done", label: "Done", on: "bg-emerald-600 text-white border-emerald-600" },
  { value: "partial", label: "Half done", on: "bg-amber-500 text-white border-amber-500" },
  { value: "", label: "Not yet", on: "bg-slate-700 text-white border-slate-700" },
] as const;

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { student, role } = await requireSession();
  const today = todayIST();
  const requested = (await searchParams).date;
  const fallback = today < PLAN_START ? PLAN_START : today > PLAN_END ? PLAN_END : today;
  const date = requested && requested >= PLAN_START && requested <= PLAN_END ? requested : fallback;

  const [schedule, dayRows, note, progress] = await Promise.all([getSchedule(student.id), dayProgress(student.id, date), getNote(student.id, date), allProgress(student.id)]);
  const day = schedule.find((d) => d.date === date)!;
  const marks = new Map(dayRows.map((r) => [r.block, r]));
  const stats = computeStats(schedule, progress, today);
  const doneMinutes = [...marks.values()].reduce((a, r) => a + credit(r), 0);
  const pct = day.totalMinutes ? Math.round((100 * doneMinutes) / day.totalMinutes) : 0;
  const canEdit = role === "kid" && date <= today;
  const isFuture = date > today;

  return (
    <div className="space-y-5">
      {today < PLAN_START && (
        <div className="rounded-lg border border-gold/40 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          The plan starts on <strong>{formatDate(PLAN_START)}</strong>. Below is a preview; days can be ticked off once they arrive.
        </div>
      )}

      <div className="flex items-center gap-2 text-sm">
        {date > PLAN_START && (
          <Link href={`/?date=${addDays(date, -1)}`} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50">
            ← Prev
          </Link>
        )}
        {date < PLAN_END && (
          <Link href={`/?date=${addDays(date, 1)}`} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 hover:bg-slate-50">
            Next →
          </Link>
        )}
        {date !== fallback && (
          <Link href="/" className="rounded-md px-3 py-1.5 text-navy hover:underline">
            Back to today
          </Link>
        )}
        <div className="ml-auto rounded-full bg-white px-3 py-1 text-slate-600 shadow-sm ring-1 ring-slate-200">
          🔥 Streak: <strong className="text-navy">{stats.currentStreak}</strong> {stats.currentStreak === 1 ? "day" : "days"}
        </div>
      </div>

      <section className="rounded-xl bg-navy p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-2xl font-semibold">{formatDate(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h1>
          <span className="rounded-full bg-gold/90 px-2.5 py-0.5 text-xs font-semibold text-navy">{day.phase.name} phase</span>
        </div>
        <p className="mt-1 text-white/75">
          {day.label}
          {day.totalMinutes > 0 && <> · Planned {formatMinutes(day.totalMinutes)}</>}
          {date === today && " · Today"}
        </p>
        {day.totalMinutes > 0 && (
          <div className="mt-4">
            <div className="flex justify-between text-sm text-white/80">
              <span>{formatMinutes(doneMinutes)} done</span>
              <span>{pct}%</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/15">
              <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </section>

      {day.blocks.length === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-6 text-center">
          <div className="text-3xl">🌿</div>
          <p className="mt-2 font-medium text-navy">{day.kind === "off" ? day.label : "No self-study today"}</p>
          <p className="mt-1 text-sm text-slate-500">
            {day.kind === "off" ? "This day is marked as a day off." : "No self-study planned today. Rest well."}
          </p>
        </section>
      ) : (
        <section className="space-y-3">
          {day.blocks.map((b) => {
            const mark = marks.get(b.index);
            const s = SECTIONS[b.section];
            return (
              <article key={b.index} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm" style={{ borderLeft: `5px solid ${s.color}` }}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-semibold" style={{ color: s.color }}>
                    {s.name}
                  </h2>
                  <span className="text-sm font-medium text-slate-600">{formatMinutes(b.minutes)}</span>
                </div>
                <p className="mt-1 text-sm text-slate-700">{b.task}</p>
                {canEdit ? (
                  <form action={markBlock} className="mt-3 flex flex-wrap gap-2">
                    <input type="hidden" name="date" value={date} />
                    <input type="hidden" name="block" value={b.index} />
                    {STATUS_OPTIONS.map((o) => {
                      const active = (mark?.status ?? "") === o.value;
                      return (
                        <button
                          key={o.value}
                          name="status"
                          value={o.value}
                          className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${active ? o.on : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}
                        >
                          {o.label}
                        </button>
                      );
                    })}
                  </form>
                ) : (
                  <p className="mt-3 text-sm">
                    {mark ? (
                      <span className={`rounded-full px-2.5 py-0.5 font-medium ${mark.status === "done" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
                        {mark.status === "done" ? "Done" : "Half done"}
                      </span>
                    ) : (
                      <span className="text-slate-400">{isFuture ? "Upcoming" : "Not marked"}</span>
                    )}
                  </p>
                )}
              </article>
            );
          })}
        </section>
      )}

      {day.blocks.length > 0 && (canEdit || note) && (
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="font-semibold text-navy">Note for the day</h2>
          {canEdit ? (
            <form action={saveNote} className="mt-2 space-y-2">
              <input type="hidden" name="date" value={date} />
              <textarea
                name="note"
                defaultValue={note}
                rows={3}
                maxLength={1000}
                placeholder="What went well? What was hard? Any doubts to ask?"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-navy focus:ring-2 focus:ring-navy/20"
              />
              <button className="rounded-lg bg-navy px-4 py-1.5 text-sm font-medium text-white hover:bg-navy-light">Save note</button>
            </form>
          ) : (
            <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{note}</p>
          )}
        </section>
      )}
    </div>
  );
}
